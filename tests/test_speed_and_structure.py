"""Pages must not get slower query by query as the catalogue grows, and the models must match the database."""
import time
import uuid
from datetime import date, timedelta

import pytest
from sqlalchemy import event, insert

from app.modules.catalogue.models import Medicine, MedicineBatch


@pytest.fixture
def big_shop(shop):
    ids = [uuid.uuid4() for _ in range(3000)]
    shop.db.execute(insert(Medicine), [{"id": i, "name": f"M{n:04}", "selling_price": 1, "purchase_price": 1, "minimum_stock": 10} for n, i in enumerate(ids)])
    shop.db.execute(insert(MedicineBatch), [{"medicine_id": i, "expiry_date": date.today() + timedelta(days=20), "quantity": 5, "purchase_price": 1} for i in ids])
    shop.db.commit()
    shop.sell(str(ids[0]), 1)
    return shop


def test_few_queries_and_quick_answers(big_shop, engine):
    queries = []
    count = lambda *args: queries.append(args[2])
    event.listen(engine, "before_cursor_execute", count)
    try:
        for method, url, most, seconds in [
            ("GET", "/medicines?limit=500", 15, 3),
            ("GET", "/medicines/low-stock", 10, 1),
            ("GET", "/forecasts?limit=100", 15, 3),
            ("GET", "/forecasts/evaluation", 15, 3),
            ("GET", "/customers/credit/receivables", 10, 1),
            ("POST", "/notifications/run-checks", 40, 8),
            ("POST", "/forecasts/generate", 40, 15),
        ]:
            queries.clear()
            start = time.perf_counter()
            r = big_shop.client.request(method, url, json={} if method == "POST" else None)
            took = time.perf_counter() - start
            print(f"{url}: {len(queries)} queries, {took:.2f}s")
            assert r.status_code == 200, (url, r.text[:300])
            assert len(queries) <= most and took < seconds, (url, len(queries), round(took, 2))
    finally:
        event.remove(engine, "before_cursor_execute", count)
    assert big_shop.client.post("/forecasts/generate", json={}).json()["notifications_created"] == 0


def test_models_match_the_migrated_database(engine):
    from alembic.autogenerate import compare_metadata
    from alembic.migration import MigrationContext
    from app.models import Base
    with engine.connect() as connection:
        assert compare_metadata(MigrationContext.configure(connection, opts={"compare_type": True}), Base.metadata) == []
