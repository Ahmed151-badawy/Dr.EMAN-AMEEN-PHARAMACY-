"""
Expired stock must never reach a customer.

Goes through the real API: log in, search, scan, sell, write off.
"""
from datetime import date, timedelta

from sqlalchemy import select

from app.modules.stock.models import InventoryMovement, MovementReason
from app.modules.alerts.models import Notification, NotificationType
from app.modules.sales.models import Sale

TODAY = date.today()
EXPIRED = TODAY - timedelta(days=1)
LATER = TODAY + timedelta(days=200)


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
