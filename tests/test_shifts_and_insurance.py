"""The cash drawer, cancelled sales and insurance claims."""
from datetime import date, timedelta
from decimal import Decimal as D

import pytest

from app.modules.users.models import UserRole
from conftest import at_once


@pytest.fixture
def med(shop):
    return shop.medicine(("A", date.today(), 50), price="100")


def current(shop, client=None):
    return shop.get("/shifts/current", client)


def close(shop, shift, counted, client=None):
    return (client or shop.client).post(f"/shifts/{shift['id']}/close", json={"counted_cash": counted})


def claim_sale(shop, med, covered="80", quantity=1):
    company = shop.post("/insurance/companies", {"name": "Insurer"})["id"]
    share = {"company_id": company, "member_number": "77", "covered_amount": covered}
    r = shop.sell(med, quantity, payment_method="insurance", insurance=share)
    assert r.status_code == 201, r.text
    return r.json(), shop.get("/insurance/claims")[0]


def set_claim(shop, claim, **body):
    return shop.client.patch(f"/insurance/claims/{claim['id']}", json=body)


# --- shifts

def test_expected_cash_counts_cash_only(shop, med):
    shop.post("/shifts/open", {"opening_cash": "200"})
    customer = shop.post("/customers", {"name": "C"})["id"]
    shop.client.patch(f"/customers/{customer}/credit", json={"credit_status": "active", "credit_limit": "500"})
    cash = shop.sell(med, 2).json()
    card = shop.sell(med, 1, payment_method="card").json()
    shop.sell(med, 1, payment_method="credit", customer_id=customer)
    shop.post(f"/customers/{customer}/credit/payments", {"amount": "30"})
    shop.post(f"/customers/{customer}/credit/payments", {"amount": "20", "payment_method": "card"})
    shop.take_back(cash["items"][0], 1)
    shop.take_back(card["items"][0], 1)
    shift = current(shop)
    shop.post(f"/shifts/{shift['id']}/cash", {"amount": "-50", "reason": "Cleaning"})
    shop.post(f"/shifts/{shift['id']}/cash", {"amount": "10", "reason": "Change"})
    # 200 opening + 200 cash sales - 100 refund + 30 paid by the customer - 50 + 10
    assert D(current(shop)["expected_cash"]) == 290
    closed = close(shop, shift, "285").json()
    assert (D(closed["expected_cash"]), D(closed["difference"])) == (290, -5)
    assert current(shop) is None


def test_cashier_counts_without_seeing_the_expected_amount(shop, med):
    cashier = shop.staff("cashier")
    shift = shop.post("/shifts/open", {"opening_cash": "0"}, cashier)
    shop.sell(med, 1, client=cashier)
    seen = current(shop, cashier)
    assert seen["expected_cash"] is None and seen["totals"] is None
    assert D(shop.get("/shifts")[0]["expected_cash"]) == 100  # the owner does see it
    assert D(close(shop, shift, "90", cashier).json()["difference"]) == -10


def test_shift_rules(shop):
    shift = shop.post("/shifts/open", {"opening_cash": "10"})
    assert shop.client.post("/shifts/open", json={"opening_cash": "0"}).status_code == 409
    assert shop.client.post(f"/shifts/{shift['id']}/cash", json={"amount": "-11", "reason": "x"}).status_code == 400
    other = shop.staff("cashier")
    assert close(shop, shift, "10", other).status_code == 404
    assert shop.get("/shifts", other) == []
    assert close(shop, shift, "10").status_code == 200 and close(shop, shift, "10").status_code == 409


def test_a_sale_cannot_slip_into_a_shift_while_it_closes(shop, med):
    for _ in range(6):
        shift = shop.post("/shifts/open", {"opening_cash": "0"})
        at_once(lambda: shop.sell(med, 1), lambda: close(shop, shift, "0"))
        closed = next(s for s in shop.get("/shifts") if s["id"] == shift["id"])
        assert closed["expected_cash"] == closed["totals"]["expected_cash"]


def test_shift_can_be_made_compulsory(shop, med, monkeypatch):
    from app.core.config import settings
    monkeypatch.setattr(settings, "REQUIRE_OPEN_SHIFT", True)
    assert shop.sell(med, 1).status_code == 409 and shop.stock(med) == 50
    shop.post("/shifts/open", {"opening_cash": "0"})
    assert shop.sell(med, 1).status_code == 201


# --- cancelling a sale

def void(shop, sale, client=None):
    return (client or shop.client).post(f"/sales/{sale['id']}/void", json={"reason": "Wrong item"})


def test_cancelled_sale_leaves_no_trace_in_totals(shop, med):
    shop.post("/shifts/open", {"opening_cash": "0"})
    customer = shop.post("/customers", {"name": "C"})["id"]
    shop.client.patch(f"/customers/{customer}/credit", json={"credit_status": "active", "credit_limit": "500"})
    sales = [shop.sell(med, 2).json(), shop.sell(med, 1, payment_method="credit", customer_id=customer).json()]
    for sale in sales:
        assert void(shop, sale).json()["status"] == "void"
    today = shop.today()
    assert shop.stock(med) == 50 and (today["net_sales"], today["cogs"], today["cash_inflow"]) == (0, 0, 0)
    assert D(current(shop)["expected_cash"]) == 0
    assert D(shop.get(f"/customers/{customer}/credit")["outstanding_balance"]) == 0
    assert void(shop, sales[0]).status_code == 409
    assert shop.take_back(sales[0]["items"][0]).status_code == 409


def test_who_and_when_a_sale_can_be_cancelled(shop, med):
    from sqlalchemy import text
    sale = shop.sell(med, 2).json()
    assert void(shop, sale, shop.staff("cashier")).status_code == 403
    shop.take_back(sale["items"][0], 1)
    assert void(shop, sale).status_code == 409
    old = shop.sell(med, 1).json()
    shop.db.execute(text("UPDATE sales SET created_at = now() - interval '1 day' WHERE id = :i"), {"i": old["id"]})
    shop.db.commit()
    assert void(shop, old).status_code == 409
    shift = shop.post("/shifts/open", {"opening_cash": "0"})
    in_shift = shop.sell(med, 1).json()
    close(shop, shift, "100")
    assert void(shop, in_shift).status_code == 409


def test_cancelled_controlled_sale_is_listed_but_not_counted(shop):
    med = shop.medicine(("A", date.today(), 9), name="Ctl", is_controlled=True, controlled_schedule="unscheduled_controlled")
    void(shop, shop.sell(med, 2, purchaser_name="Buyer").json())
    report = shop.get("/reports/controlled-medicines")
    assert [i["type"] for i in report["records"]] == ["void"]
    assert report["summary"]["total_sales_base_quantity"] == 0


# --- insurance

def test_insured_sale_splits_between_customer_and_company(shop, med):
    shop.post("/shifts/open", {"opening_cash": "0"})
    _, claim = claim_sale(shop, med)
    today = shop.today()
    assert (today["net_sales"], today["cash_inflow"], today["insurance_receivables"]) == (100, 20, 80)
    assert D(current(shop)["expected_cash"]) == 20
    assert set_claim(shop, claim, status="paid", amount_paid="81").status_code == 400
    assert set_claim(shop, claim, status="paid", amount_paid="75").status_code == 200
    today = shop.today()
    assert (today["cash_inflow"], today["insurance_receivables"]) == (95, 0)
    assert D(current(shop)["expected_cash"]) == 20  # the company does not pay into the drawer


def test_returning_insured_goods_refunds_only_the_customers_share(shop, med):
    shop.post("/shifts/open", {"opening_cash": "50"})
    sale, _ = claim_sale(shop, med, covered="200", quantity=3)
    first = shop.take_back(sale["items"][0], 1).json()
    assert (D(first["refund_amount"]), D(first["insurer_part"])) == (100, D("66.67"))
    shop.take_back(sale["items"][0], 2)
    today = shop.today()
    assert (today["net_sales"], today["cash_inflow"], today["insurance_receivables"]) == (0, 0, 0)
    assert D(current(shop)["expected_cash"]) == 50


def test_insurance_rules(shop, med):
    assert shop.sell(med, 1, payment_method="insurance").status_code == 400
    sale, claim = claim_sale(shop, med)
    share = {"company_id": claim["company_id"], "member_number": "1", "covered_amount": "101"}
    assert shop.sell(med, 1, payment_method="insurance", insurance=share).status_code == 400
    assert shop.sell(med, 1, insurance={**share, "covered_amount": "1"}).status_code == 400
    set_claim(shop, claim, status="submitted")
    assert shop.take_back(sale["items"][0]).status_code == 409
    assert void(shop, sale).status_code == 409 and shop.stock(med) == 49
    assert shop.staff("cashier").get("/insurance/claims").status_code == 403
