"""
Expired stock must never reach a customer.

Goes through the real API: log in, search, scan, sell, write off.

    pytest tests/test_expired_stock.py                       in-memory SQLite
    TEST_DATABASE_URL=postgresql+psycopg2://... pytest ...   an EMPTY PostgreSQL database (its tables are dropped afterwards)
"""
import os
import sys
import uuid
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.core.security import hash_password
from app.main import app
from app.models.inventory_movement import InventoryMovement, MovementReason
from app.models.medicine import Medicine, MedicineBatch
from app.models.notification import Notification, NotificationType
from app.models.sale import Sale
from app.models.user import User, UserRole

TODAY = date.today()
EXPIRED = TODAY - timedelta(days=1)
LATER = TODAY + timedelta(days=200)


@pytest.fixture
def shop():
    """An empty pharmacy with one administrator who is logged in."""
    url = os.environ.get("TEST_DATABASE_URL")
    if url:
        engine = create_engine(url)
        assert not inspect(engine).get_table_names(), "TEST_DATABASE_URL must point to an empty database"
    else:
        engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    sessions = sessionmaker(autocommit=False, autoflush=False, bind=engine)

    def use_test_db():
        db = sessions()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = use_test_db
    db = sessions()
    db.add(User(username="owner", full_name="Owner", password_hash=hash_password("a-test-password"), role=UserRole.ADMIN, is_active=True))
    db.commit()
    client = TestClient(app)
    token = client.post("/auth/login", data={"username": "owner", "password": "a-test-password"}).json()["access_token"]
    client.headers["Authorization"] = f"Bearer {token}"
    try:
        yield Shop(client, db)
    finally:
        db.close()
        app.dependency_overrides.clear()
        Base.metadata.drop_all(engine)
        engine.dispose()


class Shop:
    def __init__(self, client, db):
        self.client, self.db = client, db

    def medicine(self, *batches, minimum=0):
        """A medicine with batches given as (name, expiry date, quantity)."""
        med = Medicine(name="Paracetamol", barcode="6221000000011", selling_price=Decimal("10"), purchase_price=Decimal("6"), minimum_stock=minimum)
        self.db.add(med)
        self.db.flush()
        for number, expiry, quantity in batches:
            self.db.add(MedicineBatch(medicine_id=med.id, batch_number=number, expiry_date=expiry, quantity=quantity, purchase_price=Decimal("6")))
        self.db.commit()
        return str(med.id)

    def sell(self, medicine_id, quantity):
        return self.client.post("/sales", json={"items": [{"medicine_id": medicine_id, "quantity": quantity}]})

    def left(self):
        self.db.expire_all()
        return {b.batch_number: b.quantity for b in self.db.scalars(select(MedicineBatch))}

    def listed(self):
        return self.client.get("/medicines").json()[0]


def test_expired_batch_is_never_sold(shop):
    med = shop.medicine(("OLD", EXPIRED, 10), ("GOOD", LATER, 10))
    r = shop.sell(med, 4)
    assert r.status_code == 201, r.text
    assert [i["batch_number"] for i in r.json()["items"]] == ["GOOD"]
    assert shop.left() == {"OLD": 10, "GOOD": 6}


def test_only_expired_stock_refuses_the_sale(shop):
    med = shop.medicine(("OLD", EXPIRED, 10))
    r = shop.sell(med, 1)
    assert r.status_code == 409
    assert "expired" in r.json()["detail"]
    assert shop.left() == {"OLD": 10}
    assert shop.db.scalars(select(Sale)).all() == []


def test_expired_stock_does_not_fill_up_a_large_sale(shop):
    med = shop.medicine(("OLD", EXPIRED, 10), ("GOOD", LATER, 3))
    r = shop.sell(med, 5)
    assert r.status_code == 409
    assert "only 3 base units available" in r.json()["detail"] and "10 expired" in r.json()["detail"]
    assert shop.left() == {"OLD": 10, "GOOD": 3}


def test_shortage_without_expired_stock_does_not_mention_it(shop):
    med = shop.medicine(("GOOD", LATER, 3))
    r = shop.sell(med, 5)
    assert r.status_code == 409 and "expired" not in r.json()["detail"]


def test_last_day_is_still_sold(shop):
    med = shop.medicine(("TODAY", TODAY, 2))
    assert shop.sell(med, 2).status_code == 201
    assert shop.left() == {"TODAY": 0}


def test_earliest_valid_batch_goes_first_and_the_next_one_follows(shop):
    med = shop.medicine(("OLD", EXPIRED, 9), ("NEXT", TODAY + timedelta(days=30), 5), ("LAST", LATER, 8))
    r = shop.sell(med, 7)
    assert [(i["batch_number"], i["base_quantity"]) for i in r.json()["items"]] == [("NEXT", 5), ("LAST", 2)]
    assert shop.left() == {"OLD": 9, "NEXT": 0, "LAST": 6}


def test_the_till_sees_what_it_can_sell(shop):
    med = shop.medicine(("OLD", EXPIRED, 10), ("GOOD", LATER, 3))
    for item in (shop.listed(), shop.client.get(f"/medicines/{med}").json()):
        assert (item["total_stock"], item["sellable_stock"], item["expired_stock"]) == (13, 3, 10)
    scan = shop.client.get("/medicines/barcode/6221000000011").json()
    assert (scan["total_stock"], scan["sellable_stock"], scan["expired_stock"]) == (13, 3, 10)
    assert [b["batch_number"] for b in scan["batches_fefo"]] == ["GOOD"]


def test_stock_filters_ignore_expired_boxes(shop):
    shop.medicine(("OLD", EXPIRED, 10))
    count = lambda status: len(shop.client.get("/medicines", params={"stock_status": status}).json())
    assert (count("in_stock"), count("out_of_stock"), count("low_stock")) == (0, 1, 1)


def test_low_stock_warning_when_the_rest_is_expired(shop):
    shop.medicine(("OLD", EXPIRED, 50), ("GOOD", LATER, 2), minimum=5)
    assert [i["current_stock"] for i in shop.client.get("/medicines/low-stock").json()] == [2]
    assert shop.client.post("/notifications/run-checks").status_code == 200
    kinds = {n.type for n in shop.db.scalars(select(Notification))}
    assert {NotificationType.LOW_STOCK, NotificationType.EXPIRED} <= kinds


def test_reorder_does_not_count_expired_boxes(shop):
    med = shop.medicine(("OLD", EXPIRED, 500), ("GOOD", LATER, 30))
    assert shop.sell(med, 30).status_code == 201
    forecast = shop.client.get(f"/forecasts/{med}").json()["forecast"]
    assert forecast["current_stock"] == 0
    assert forecast["days_until_stockout"] == 0
    assert forecast["recommended_reorder_qty"] == 37  # one a day over the last 30 days, for 7 days of delivery and 30 after


def test_expired_batches_are_marked_and_can_be_written_off(shop):
    shop.medicine(("OLD", EXPIRED, 10), ("SOON", TODAY + timedelta(days=10), 4))
    rows = {b["batch_number"]: b for b in shop.client.get("/medicines/expiring").json()}
    assert (rows["OLD"]["days_left"], rows["SOON"]["days_left"]) == (-1, 10)
    r = shop.client.post("/inventory/write-off", json={"batch_id": rows["OLD"]["batch_id"], "quantity": 10, "reason": "expiry_write_off"})
    assert r.status_code == 204
    assert shop.left() == {"OLD": 0, "SOON": 4}
    moves = shop.db.scalars(select(InventoryMovement)).all()
    assert [(m.reason, m.quantity_change) for m in moves] == [(MovementReason.EXPIRY_WRITE_OFF, -10)]
    assert shop.listed()["expired_stock"] == 0
