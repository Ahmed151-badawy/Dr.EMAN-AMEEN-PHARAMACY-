"""
A small pharmacy to test against, always through the real API.

    TEST_DATABASE_URL=postgresql+psycopg2://... pytest

The URL names a PostgreSQL database kept for tests only: ITS DATA IS DELETED. The name must contain "test".
SQLite is not offered: it ignores row locks, which is where stock used to go wrong.
"""
import os
import sys
import threading
import uuid
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

URL = os.environ.get("TEST_DATABASE_URL")
if URL:
    os.environ["DATABASE_URL"] = URL
os.environ.setdefault("SECRET_KEY", "a-secret-used-only-by-the-tests-0123456789")
os.environ["ENV"] = "test"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker

from app.core.database import Base, get_db
from app.core.security import hash_password, pwd_context
from app.main import app
from app.modules.stock.models import InventoryMovement, MovementReason
from app.modules.catalogue.models import Medicine, MedicineBatch
from app.modules.users.models import User, UserRole

pwd_context.update(bcrypt__rounds=4)  # fast on purpose, tests only
PASSWORD = "a-test-password"
PASSWORD_HASH = hash_password(PASSWORD)
# Filled by the migrations, so they stay between tests
REFERENCE = {"alembic_version", "dosage_forms", "drug_families", "product_categories", "product_subcategories", "expense_categories"}


@pytest.fixture(scope="session")
def engine():
    if not URL:
        pytest.fail("Set TEST_DATABASE_URL to an empty PostgreSQL database (see tests/conftest.py)")
    assert "test" in make_url(URL).database, "TEST_DATABASE_URL must name a test database"
    from alembic import command
    from alembic.config import Config

    config = Config(str(ROOT / "alembic.ini"))
    config.set_main_option("script_location", str(ROOT / "alembic"))
    config.attributes["keep_logging"] = True
    command.upgrade(config, "head")
    engine = create_engine(URL)
    yield engine
    engine.dispose()


@pytest.fixture
def shop(engine):
    """An empty pharmacy with an owner who is logged in."""
    tables = ", ".join(t for t in Base.metadata.tables if t not in REFERENCE)
    with engine.begin() as connection:
        connection.execute(text(f"TRUNCATE {tables} CASCADE"))
    sessions = sessionmaker(autocommit=False, autoflush=False, bind=engine)

    def use_test_db():
        db = sessions()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = use_test_db
    db = sessions()
    try:
        yield Shop(db)
    finally:
        db.close()
        app.dependency_overrides.clear()


class Shop:
    def __init__(self, db):
        self.db = db
        self.client = self.staff("owner", UserRole.ADMIN, primary=True)

    # --- people
    def staff(self, username, role=UserRole.CASHIER, primary=False):
        """Create an employee and return a client logged in as that person."""
        self.db.add(
            User(username=username, full_name=username.title(), password_hash=PASSWORD_HASH, role=role, is_active=True, is_primary_admin=primary)
        )
        self.db.commit()
        return self.login(username)

    def login(self, username, password=PASSWORD):
        client = TestClient(app, raise_server_exceptions=False)
        r = client.post("/auth/login", data={"username": username, "password": password})
        assert r.status_code == 200, r.text
        client.headers["Authorization"] = f"Bearer {r.json()['access_token']}"
        return client

    # --- calls that must work
    def post(self, url, json=None, client=None):
        r = (client or self.client).post(url, json=json or {})
        assert r.status_code in (200, 201, 204), f"{url}: {r.status_code} {r.text}"
        return r.json() if r.content else None

    def get(self, url, client=None, **params):
        r = (client or self.client).get(url, params=params)
        assert r.status_code == 200, f"{url}: {r.status_code} {r.text}"
        return r.json()

    # --- stock
    def medicine(self, *batches, name="Paracetamol", price="10", cost="6", minimum=0, **fields):
        """A medicine sold in single units, with batches given as (name, expiry date, quantity)."""
        fields.setdefault("barcode", "6221000000011" if name == "Paracetamol" else None)
        med = Medicine(name=name, selling_price=Decimal(price), purchase_price=Decimal(cost), minimum_stock=minimum, **fields)
        self.db.add(med)
        self.db.flush()
        for number, expiry, quantity in batches:
            self.db.add(MedicineBatch(medicine_id=med.id, batch_number=number, expiry_date=expiry, quantity=quantity, purchase_price=Decimal(cost)))
        self.db.commit()
        return str(med.id)

    def boxed(self, *quantities, name="Boxed", per_box=30, box_price="30", cost="0.50"):
        """A medicine sold by the box or the tablet. Each quantity is a batch, in tablets, oldest first."""
        units = [
            {"unit_name_en": "Tablet", "unit_name_ar": "قرص", "conversion_factor": 1, "selling_price": str(Decimal(box_price) / per_box), "is_base_unit": True},
            {"unit_name_en": "Box", "unit_name_ar": "علبة", "conversion_factor": per_box, "selling_price": box_price, "is_default_dispense": True},
        ]
        med = self.post("/medicines", {"name": name, "selling_price": box_price, "purchase_price": cost, "base_unit_name": "Tablet", "package_units": units})
        for i, quantity in enumerate(quantities):
            self.post(
                f"/medicines/{med['id']}/batches",
                {"batch_number": f"B{i + 1}", "expiry_date": str(date.today() + timedelta(days=100 + i)), "quantity": quantity, "purchase_price": cost},
            )
        return med["id"], {u["unit_name_en"]: u["id"] for u in med["package_units"]}

    def sell(self, medicine_id, quantity, unit=None, client=None, **sale):
        item = {"medicine_id": medicine_id, "quantity": quantity, "package_unit_id": unit}
        return (client or self.client).post("/sales", json={"items": [item], **sale})

    def take_back(self, item, quantity=None, **extra):
        return self.client.post("/sales/returns", json={"sale_item_id": item["id"], "quantity": quantity or item["quantity"], **extra})

    def left(self):
        self.db.expire_all()
        return {b.batch_number: b.quantity for b in self.db.scalars(select(MedicineBatch))}

    def stock(self, medicine_id):
        return self.get(f"/medicines/{medicine_id}")["total_stock"]

    def ledger(self, medicine_id):
        self.db.rollback()
        return self.db.scalar(select(func.sum(InventoryMovement.quantity_change)).where(InventoryMovement.medicine_id == uuid.UUID(medicine_id)))

    def listed(self):
        return self.client.get("/medicines").json()[0]

    # --- money
    def today(self):
        """Today's summary and daily row, after checking that they agree."""
        day = {"start_date": str(date.today()), "end_date": str(date.today())}
        summary, [daily] = self.get("/financial/summary", **day), self.get("/financial/daily", **day)
        for name in ("net_sales", "cogs", "gross_profit", "net_profit", "cash_inflow", "net_cash_flow"):
            assert summary[name] == daily[name], name
        return {k: Decimal(v) for k, v in summary.items() if k not in day}


def at_once(*calls):
    """Run the calls at the same moment and return their status codes."""
    barrier, codes = threading.Barrier(len(calls)), [None] * len(calls)

    def run(i, call):
        barrier.wait()
        codes[i] = call().status_code

    threads = [threading.Thread(target=run, args=c) for c in enumerate(calls)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(30)
    return sorted(codes)
