"""Problems an independent review found in January 2027."""
import random
import threading
import uuid
from datetime import date, timedelta
from decimal import Decimal as D

import pytest

from conftest import at_once
from test_money_and_stock import LATER, credit_customer, order, receive
from test_shifts_and_insurance import claim_sale, close, current, set_claim

TODAY = date.today()


def key():
    return str(uuid.uuid4())


# --- nobody blocks anybody

@pytest.mark.parametrize("other", ["sale", "void", "return"])
def test_same_customer_at_two_tills(shop, other):
    med = shop.medicine(("A", TODAY, 1000), price="1")
    customer = credit_customer(shop, "100000")
    credit = lambda: shop.sell(med, 1, customer_id=customer, payment_method="credit")
    for _ in range(15):
        old = credit().json()
        second = {
            "sale": lambda: shop.sell(med, 1, customer_id=customer),
            "void": lambda: shop.client.post(f"/sales/{old['id']}/void", json={"reason": "test"}),
            "return": lambda: shop.take_back(old["items"][0]),
        }[other]
        assert max(at_once(credit, second)) < 400


def test_paying_a_supplier_while_receiving(shop):
    supplier = shop.post("/suppliers", {"name": "S"})["id"]
    med = shop.medicine()
    for _ in range(15):
        bought = shop.post("/purchases", {"supplier_id": supplier, "items": [{"medicine_id": med, "quantity": 1, "unit_price": "5"}]})
        body = {"supplier_id": supplier, "purchase_id": bought["id"], "amount": "5", "payment_date": str(TODAY)}
        codes = at_once(lambda: shop.client.post("/financial/supplier-payments", json=body), lambda: receive(shop, bought, (bought["items"][0], None)))
        assert codes == [200, 201]


# --- requests sent twice

def test_repeated_cash_movement_expense_and_write_off(shop):
    shift = shop.post("/shifts/open", {"opening_cash": "500"})
    med = shop.medicine(("A", TODAY, 9))
    batch = shop.get(f"/medicines/{med}/batches")[0]["id"]
    category = shop.get("/financial/expense-categories")[0]["id"]
    for url, body in [
        (f"/shifts/{shift['id']}/cash", {"amount": "-50", "reason": "x"}),
        ("/financial/expenses", {"category_id": category, "amount": "40", "expense_date": str(TODAY), "description": "x"}),
        ("/inventory/write-off", {"batch_id": batch, "quantity": 2, "reason": "damage_write_off"}),
    ]:
        body["client_request_id"] = key()
        for _ in range(2):
            shop.post(url, body)
    assert D(current(shop)["expected_cash"]) == 450
    assert shop.today()["operating_expenses"] == 40
    assert shop.stock(med) == 7


def test_a_new_batch_counted_twice_is_one_batch(shop):
    med, _ = shop.boxed()
    count = shop.post("/stock-counts", {"title": "x"})["id"]
    for number, quantity in (("N", 5), ("N ", 6), (None, 1), (None, 2)):
        r = shop.client.put(f"/stock-counts/{count}/lines", json={"medicine_id": med, "batch_number": number, "expiry_date": LATER, "counted_quantity": quantity})
        assert r.status_code == 200
    shop.post(f"/stock-counts/{count}/post")
    assert shop.stock(med) == 8


# --- insurance

def test_refused_or_short_paid_claims_are_a_loss(shop):
    med = shop.medicine(("A", TODAY, 9), price="100")
    _, claim = claim_sale(shop, med)
    assert shop.today()["net_profit"] == 94
    set_claim(shop, claim, status="paid", amount_paid="50")
    assert (shop.today()["insurance_shortfall"], shop.today()["net_profit"]) == (30, 64)
    set_claim(shop, claim, status="rejected")
    today = shop.today()
    assert (today["insurance_shortfall"], today["net_profit"], today["cash_inflow"]) == (80, 14, 20)
    set_claim(shop, claim, status="submitted")
    assert shop.today()["net_profit"] == 94


def test_a_note_on_a_paid_claim_changes_nothing_else(shop):
    _, claim = claim_sale(shop, shop.medicine(("A", TODAY, 9), price="100"))
    set_claim(shop, claim, status="paid", amount_paid="50", paid_on="2026-12-01")
    after = set_claim(shop, claim, status="paid", notes="Cheque 12").json()
    assert (D(after["amount_paid"]), after["paid_on"], after["notes"]) == (50, "2026-12-01", "Cheque 12")


def test_stopped_insurance_company_cannot_be_used(shop):
    med = shop.medicine(("A", TODAY, 9), price="100")
    _, claim = claim_sale(shop, med)
    shop.client.patch(f"/insurance/companies/{claim['company_id']}", json={"name": "Insurer", "is_active": False})
    share = {"company_id": claim["company_id"], "member_number": "1", "covered_amount": "10"}
    assert shop.sell(med, 1, payment_method="insurance", insurance=share).status_code == 404


# --- credit in the customer's favour

def test_credit_in_the_customers_favour_is_paid_out_once(shop):
    med = shop.medicine(("A", TODAY, 9), price="100")
    customer = credit_customer(shop)
    shop.post("/shifts/open", {"opening_cash": "100"})
    sale = shop.sell(med, 1, customer_id=customer, payment_method="credit").json()
    shop.post(f"/customers/{customer}/credit/payments", {"amount": "100"})
    shop.take_back(sale["items"][0])
    url, body = f"/customers/{customer}/credit/payout", {"amount": "100", "client_request_id": key()}
    assert shop.client.post(url, json={"amount": "100.01"}).status_code == 400
    for _ in range(2):
        assert D(shop.post(url, body)["outstanding_balance"]) == 0
    assert shop.client.post(url, json={"amount": "1"}).status_code == 400
    assert D(current(shop)["expected_cash"]) == 100
    assert shop.today()["cash_inflow"] == 0


# --- rules

def test_compulsory_shift_covers_all_cash(shop, monkeypatch):
    from app.core.config import settings
    med = shop.medicine(("A", TODAY, 9), price="100")
    customer = credit_customer(shop)
    cash = shop.sell(med, 1).json()
    shop.sell(med, 1, customer_id=customer, payment_method="credit")
    monkeypatch.setattr(settings, "REQUIRE_OPEN_SHIFT", True)
    pay = lambda method: shop.client.post(f"/customers/{customer}/credit/payments", json={"amount": "10", "payment_method": method}).status_code
    assert (shop.take_back(cash["items"][0]).status_code, pay("cash"), pay("card")) == (409, 409, 201)
    shop.post("/shifts/open", {"opening_cash": "500"})
    assert (shop.take_back(cash["items"][0]).status_code, pay("cash")) == (201, 201)


def test_lightly_controlled_prescription_medicine_still_needs_the_prescription(shop):
    med = shop.medicine(("A", TODAY, 9), requires_prescription=True, is_controlled=True, controlled_schedule="unscheduled_controlled")
    assert shop.sell(med, 1, purchaser_name="Buyer").status_code == 422
    assert shop.sell(med, 1, purchaser_name="Buyer", prescription_confirmed=True).status_code == 201


def test_only_live_orders_with_exact_prices_are_paid(shop):
    from sqlalchemy import text
    supplier = shop.post("/suppliers", {"name": "S"})["id"]
    med = shop.medicine()
    line = {"medicine_id": med, "quantity": 100, "unit_price": "1.005"}
    assert shop.client.post("/purchases", json={"supplier_id": supplier, "items": [line]}).status_code == 422
    line["unit_price"] = "5"
    bought = [shop.post("/purchases", {"supplier_id": supplier, "items": [line]}) for _ in range(2)]
    shop.post(f"/purchases/{bought[0]['id']}/cancel", {"reason": "test"})
    pay = lambda o: shop.client.post("/financial/supplier-payments", json={"supplier_id": supplier, "purchase_id": o["id"], "amount": "50", "payment_date": str(TODAY)}).status_code
    assert (pay(bought[0]), pay(bought[1])) == (409, 201)
    # The same order as an old Excel invoice: neither the goods nor their payment are followed
    shop.db.execute(text("UPDATE purchases SET counts_toward_balance = false"))
    shop.db.commit()
    assert D(shop.get("/suppliers/balances")[0]["balance"]) == 0
    assert pay(bought[1]) == 409


# --- everything together

def test_random_trading_always_adds_up(shop):
    rng = random.Random(7)
    med, unit = shop.boxed(37, 41, 500, 500, box_price="33.35", per_box=10)
    shop.post("/shifts/open", {"opening_cash": "0"})
    start, kept = shop.stock(med), D(0)
    for _ in range(20):
        sale = shop.sell(med, rng.randint(1, 4), unit[rng.choice(["Box", "Tablet"])], discount=rng.choice(["0", "0.37", "1.11"])).json()
        kept += D(sale["total_amount"])
        for item in sale["items"]:
            left = item["quantity"]
            while left and rng.random() < 0.7:
                back = rng.randint(1, left)
                kept -= D(shop.take_back(item, back).json()["refund_amount"])
                left -= back
    today = shop.today()
    assert today["net_sales"] == today["cash_inflow"] == kept == D(current(shop)["expected_cash"])
    assert shop.stock(med) == shop.ledger(med) <= start
