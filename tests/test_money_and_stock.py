"""Each test is a mistake the system used to make with money or stock."""
import uuid
from datetime import date, timedelta
from decimal import Decimal as D

import pytest

from conftest import at_once

LATER = str(date.today() + timedelta(days=300))


def credit_customer(shop, limit="500"):
    customer = shop.post("/customers", {"name": "Customer"})["id"]
    assert shop.client.patch(f"/customers/{customer}/credit", json={"credit_status": "active", "credit_limit": limit}).status_code == 200
    return customer


def order(shop, *lines):
    items = [{"medicine_id": m, "quantity": q, "unit_price": p, "package_unit_id": u} for m, q, p, u in lines]
    return shop.post("/purchases", {"items": items})


def receive(shop, purchase, *lines):
    items = [{"purchase_item_id": i["id"], "expiry_date": LATER, **({"quantity": q} if q else {})} for i, q in lines]
    return shop.client.post(f"/purchases/{purchase['id']}/receive", json={"items": items})


# --- returns

def test_box_taken_from_two_batches_is_refunded_once(shop):
    med, unit = shop.boxed(10, 100)
    sale = shop.sell(med, 1, unit["Box"]).json()
    assert [(i["quantity"], i["unit_name"], D(i["total_price"])) for i in sale["items"]] == [(10, "Tablet", 10), (20, "Tablet", 20)]
    for item in sale["items"]:
        assert shop.take_back(item).status_code == 201
    assert shop.stock(med) == 110 == shop.ledger(med)
    assert shop.today()["returns_amount"] == 30


def test_whole_boxes_stay_boxes_when_the_batches_allow_it(shop):
    med, unit = shop.boxed(30, 100)
    sale = shop.sell(med, 2, unit["Box"]).json()
    assert [(i["quantity"], i["unit_name"], i["base_quantity"]) for i in sale["items"]] == [(1, "Box", 30), (1, "Box", 30)]


@pytest.mark.parametrize("discount", ["0", "1", "9.99"])
def test_part_returns_add_up_to_exactly_what_was_paid(shop, discount):
    med, unit = shop.boxed(100, box_price="100", per_box=3)
    sale = shop.sell(med, 7, unit["Tablet"], discount=discount).json()
    refunds = [D(shop.take_back(sale["items"][0], 1).json()["refund_amount"]) for _ in range(7)]
    assert sum(refunds) == D(sale["total_amount"]) and min(refunds) > 0
    assert shop.take_back(sale["items"][0], 1).status_code == 400
    assert shop.get(f"/sales/{sale['id']}")["status"] == "returned"
    assert shop.today()["net_sales"] == 0


def test_return_after_the_debt_is_paid_leaves_the_same_balance_everywhere(shop):
    med = shop.medicine(("A", date.today(), 5), price="100")
    customer = credit_customer(shop)
    sale = shop.sell(med, 1, customer_id=customer, payment_method="credit").json()
    shop.post(f"/customers/{customer}/credit/payments", {"amount": "100"})
    shop.take_back(sale["items"][0])
    last = shop.get(f"/customers/{customer}/credit/transactions")[0]
    assert D(shop.get(f"/customers/{customer}/credit")["outstanding_balance"]) == D(last["balance_after"]) == -100


def test_damaged_goods_that_come_back_remain_a_cost(shop):
    med = shop.medicine(("A", date.today(), 5))
    sale = shop.sell(med, 1).json()
    shop.take_back(sale["items"][0], restock=False)
    assert (shop.stock(med), shop.today()["gross_profit"]) == (4, -6)


# --- reports

def test_cost_of_boxes_is_the_same_in_daily_and_summary(shop):
    med, unit = shop.boxed(300)
    shop.sell(med, 2, unit["Box"])
    today = shop.today()
    assert (today["cogs"], today["gross_profit"]) == (30, 30)


def test_profit_of_an_old_sale_does_not_change_with_the_batch_cost(shop):
    from sqlalchemy import update
    from app.modules.catalogue.models import MedicineBatch
    med = shop.medicine(("A", date.today(), 5))
    shop.sell(med, 1)
    shop.db.execute(update(MedicineBatch).values(purchase_price=9))
    shop.db.commit()
    assert shop.today()["cogs"] == 6


# --- checkout

def test_same_medicine_on_two_lines_shares_the_stock(shop):
    med, unit = shop.boxed(40)
    def sell(tablets):
        return shop.client.post("/sales", json={"items": [
            {"medicine_id": med, "quantity": 1, "package_unit_id": unit["Box"]},
            {"medicine_id": med, "quantity": tablets, "package_unit_id": unit["Tablet"]}]})
    assert sell(11).status_code == 409 and shop.stock(med) == 40
    assert sell(10).status_code == 201 and shop.stock(med) == 0


def test_repeated_requests_count_once(shop):
    med = shop.medicine(("A", date.today(), 5), price="100")
    customer = credit_customer(shop)
    key = str(uuid.uuid4())
    sales = [shop.sell(med, 1, customer_id=customer, payment_method="credit", client_request_id=key).json() for _ in range(2)]
    assert sales[0]["id"] == sales[1]["id"] and shop.stock(med) == 4
    payment = {"amount": "40", "client_request_id": str(uuid.uuid4())}
    assert len({shop.post(f"/customers/{customer}/credit/payments", payment)["id"] for _ in range(2)}) == 1
    assert D(shop.get(f"/customers/{customer}/credit")["outstanding_balance"]) == 60
    back = str(uuid.uuid4())
    assert len({shop.take_back(sales[0]["items"][0], client_request_id=back).json()["id"] for _ in range(2)}) == 1
    assert shop.stock(med) == 5


def test_another_cashier_cannot_reuse_a_request_id(shop):
    med = shop.medicine(("A", date.today(), 5))
    key = str(uuid.uuid4())
    shop.sell(med, 1, client_request_id=key)
    assert shop.sell(med, 1, client=shop.staff("cashier"), client_request_id=key).status_code == 409


# --- purchasing

def test_cost_is_not_rounded_away(shop):
    med, unit = shop.boxed()
    bought = order(shop, (med, 100, "10", unit["Box"]))
    assert receive(shop, bought, (bought["items"][0], None)).status_code == 200
    assert shop.today()["inventory_value"] == 1000


def test_partial_delivery_keeps_the_rest_on_order(shop):
    a, b = shop.medicine(name="A"), shop.medicine(name="B")
    bought = order(shop, (a, 5, "3", None), (b, 5, "3", None))
    one, two = bought["items"]
    got = receive(shop, bought, (one, 2)).json()
    assert got["status"] == "partially_received" and shop.stock(a) == 2
    assert D(got["total_amount"]) == sum(D(i["total_price"]) for i in got["items"]) == 30
    rest = [i for i in got["items"] if i["batch_id"] is None]
    assert sorted(i["quantity"] for i in rest) == [3, 5]
    assert receive(shop, bought, *[(i, None) for i in rest]).json()["status"] == "received"
    assert (shop.stock(a), shop.stock(b)) == (5, 5)
    assert receive(shop, bought, (two, None)).status_code == 409


def test_receiving_more_than_ordered_is_refused(shop):
    bought = order(shop, (shop.medicine(), 5, "3", None))
    assert receive(shop, bought, (bought["items"][0], 6)).status_code == 400


def test_package_of_another_medicine_is_refused(shop):
    _, unit = shop.boxed(name="Other")
    item = {"medicine_id": shop.medicine(), "quantity": 1, "unit_price": "1", "package_unit_id": unit["Box"]}
    assert shop.client.post("/purchases", json={"items": [item]}).status_code == 400


# --- two people at the same moment

ROUNDS = 6


def test_an_order_is_received_once(shop):
    for i in range(ROUNDS):
        med = shop.medicine(name=f"M{i}")
        bought = order(shop, (med, 10, "1", None))
        call = lambda: receive(shop, bought, (bought["items"][0], None))
        assert at_once(call, call) == [200, 409] and shop.stock(med) == 10


def test_write_offs_do_not_overwrite_each_other(shop):
    for i in range(ROUNDS):
        med, _ = shop.boxed(10, name=f"M{i}")
        batch = shop.get(f"/medicines/{med}/batches")[0]["id"]
        call = lambda: shop.client.post("/inventory/write-off", json={"batch_id": batch, "quantity": 3, "reason": "damage_write_off"})
        assert at_once(call, call) == [204, 204] and shop.stock(med) == shop.ledger(med) == 4


def test_the_last_box_is_sold_once(shop):
    for i in range(ROUNDS):
        med = shop.medicine(("A", date.today(), 1), name=f"M{i}")
        call = lambda: shop.sell(med, 1)
        assert at_once(call, call) == [201, 409] and shop.stock(med) == 0


def test_a_sale_line_is_returned_once(shop):
    for i in range(ROUNDS):
        med = shop.medicine(("A", date.today(), 1), name=f"M{i}")
        item = shop.sell(med, 1).json()["items"][0]
        call = lambda: shop.take_back(item)
        assert at_once(call, call) == [201, 400] and shop.stock(med) == 1


def test_a_double_click_sells_once(shop):
    for i in range(ROUNDS):
        med = shop.medicine(("A", date.today(), 5), name=f"M{i}")
        key = str(uuid.uuid4())
        call = lambda: shop.sell(med, 1, client_request_id=key)
        assert at_once(call, call) == [201, 201] and shop.stock(med) == 4


def test_two_tills_selling_the_same_things_in_another_order_do_not_block(shop):
    a, b = (shop.medicine(("A", date.today(), 50), name=n) for n in "AB")
    def sell(*meds):
        return lambda: shop.client.post("/sales", json={"items": [{"medicine_id": m, "quantity": 1} for m in meds]})
    for _ in range(ROUNDS):
        assert at_once(sell(a, b), sell(b, a)) == [201, 201]
    assert shop.stock(a) == shop.stock(b) == 50 - 2 * ROUNDS


def test_sales_summary_for_the_dashboard(shop):
    med = shop.medicine(("A", date.today(), 9))
    sales = [shop.sell(med, 2).json() for _ in range(3)]
    shop.take_back(sales[0]["items"][0], 1)
    shop.post(f"/sales/{sales[1]['id']}/void", {"reason": "mistake"})
    today = str(date.today())
    totals = shop.get("/sales/summary", from_date=today, to_date=today)
    assert (totals["transactions"], D(totals["net"])) == (2, 30)
