"""What is owed to suppliers, cancelled orders, counting the shelves, and Arabic search."""
from datetime import date, timedelta
from decimal import Decimal as D

import pytest

from app.modules.users.models import UserRole
from test_money_and_stock import receive

LATER = str(date.today() + timedelta(days=300))


@pytest.fixture
def supplier(shop):
    return shop.post("/suppliers", {"name": "Supplier"})["id"]


def order(shop, supplier, *lines):
    return shop.post("/purchases", {"supplier_id": supplier, "items": [{"medicine_id": m, "quantity": q, "unit_price": p} for m, q, p in lines]})


def balance(shop, supplier):
    return D(next(b for b in shop.get("/suppliers/balances") if b["supplier_id"] == supplier)["balance"])


def pay(shop, supplier, amount, purchase=None):
    body = {"supplier_id": supplier, "amount": amount, "payment_date": str(date.today()), "purchase_id": purchase}
    return shop.client.post("/financial/supplier-payments", json=body)


# --- balances

def test_only_goods_that_arrived_are_owed(shop, supplier):
    bought = order(shop, supplier, (shop.medicine(name="A"), 10, "5"), (shop.medicine(name="B"), 1, "30"))
    assert balance(shop, supplier) == 0
    receive(shop, bought, (bought["items"][0], 4))
    assert balance(shop, supplier) == 20
    assert pay(shop, supplier, "15", bought["id"]).status_code == 201
    [open_order] = shop.get(f"/suppliers/{supplier}/statement")["orders"]
    assert (D(open_order["received"]), D(open_order["paid"]), D(open_order["remaining"])) == (20, 15, 5)


def test_opening_balance_is_set_by_the_administrator_only(shop, supplier):
    body = {"opening_balance": "1000"}
    assert shop.staff("keeper", UserRole.INVENTORY_MANAGER).patch(f"/suppliers/{supplier}", json=body).status_code == 403
    assert shop.client.patch(f"/suppliers/{supplier}", json=body).status_code == 200
    pay(shop, supplier, "300")
    assert balance(shop, supplier) == 700


def test_a_repeated_payment_counts_once(shop, supplier):
    import uuid
    body = {"supplier_id": supplier, "amount": "10", "payment_date": str(date.today()), "client_request_id": str(uuid.uuid4())}
    assert len({shop.post("/financial/supplier-payments", body)["id"] for _ in range(2)}) == 1
    assert balance(shop, supplier) == -10


def test_payment_must_match_the_order(shop, supplier):
    bought = order(shop, supplier, (shop.medicine(), 10, "5"))
    other = shop.post("/suppliers", {"name": "Other"})["id"]
    assert pay(shop, other, "10", bought["id"]).status_code == 404
    assert pay(shop, supplier, "50.01", bought["id"]).status_code == 400
    assert pay(shop, supplier, "50", bought["id"]).status_code == 201


def test_invoices_imported_from_excel_are_not_a_debt(shop, supplier):
    from sqlalchemy import text
    bought = order(shop, supplier, (shop.medicine(), 10, "5"))
    receive(shop, bought, (bought["items"][0], None))
    shop.db.execute(text("UPDATE purchases SET counts_toward_balance = false"))
    shop.db.commit()
    assert balance(shop, supplier) == 0 and shop.get(f"/suppliers/{supplier}/statement")["orders"] == []


# --- cancelling an order

def test_cancel_an_order_or_what_is_left_of_it(shop, supplier):
    med = shop.medicine()
    def cancel(o):
        return shop.client.post(f"/purchases/{o['id']}/cancel", json={"reason": "Out of stock"})
    untouched, partly = order(shop, supplier, (med, 10, "5")), order(shop, supplier, (med, 10, "5"))
    assert cancel(untouched).json()["status"] == "cancelled" and cancel(untouched).status_code == 409
    assert receive(shop, untouched, (untouched["items"][0], None)).status_code == 409
    receive(shop, partly, (partly["items"][0], 4))
    closed = cancel(partly).json()
    assert (closed["status"], D(closed["total_amount"]), [i["quantity"] for i in closed["items"]]) == ("received", 20, [4])
    assert balance(shop, supplier) == 20


# --- stock count

def count(shop, *lines, client=None):
    c = shop.post("/stock-counts", {"title": "Year end"}, client)["id"]
    for line in lines:
        r = (client or shop.client).put(f"/stock-counts/{c}/lines", json=line)
        assert r.status_code == 200, r.text
    return c


def batch_of(shop, med):
    return shop.get(f"/medicines/{med}/batches")[0]["id"]


def test_count_corrects_up_and_down_and_adds_unknown_batches(shop):
    a, _ = shop.boxed(10, name="A")
    b, _ = shop.boxed(10, name="B")
    c = count(shop, {"batch_id": batch_of(shop, a), "counted_quantity": 7}, {"batch_id": batch_of(shop, b), "counted_quantity": 12},
              {"medicine_id": b, "batch_number": "NEW", "expiry_date": LATER, "counted_quantity": 5})
    assert (shop.stock(a), shop.stock(b)) == (10, 10)  # nothing moves before posting
    done = shop.post(f"/stock-counts/{c}/post")
    assert (done["status"], done["lines"], D(done["value_difference"])) == ("posted", 3, 2)
    assert (shop.stock(a), shop.stock(b)) == (7, 17) == (shop.ledger(a), shop.ledger(b))
    assert shop.client.post(f"/stock-counts/{c}/post").status_code == 409


def test_boxes_sold_between_counting_and_posting_stay_sold(shop):
    med, _ = shop.boxed(10)
    c = count(shop, {"batch_id": batch_of(shop, med), "counted_quantity": 8})
    shop.sell(med, 3, shop.get(f"/medicines/{med}")["package_units"][0]["id"])
    sold = 10 - shop.stock(med)
    shop.post(f"/stock-counts/{c}/post")
    assert shop.stock(med) == 10 - sold - 2


def test_counting_again_replaces_the_first_figure(shop):
    med, _ = shop.boxed(10)
    c = count(shop, *({"batch_id": batch_of(shop, med), "counted_quantity": q} for q in (1, 9)))
    [line] = shop.get(f"/stock-counts/{c}/lines")
    assert line["difference"] == -1


def test_opening_stock_for_an_imported_catalogue(shop):
    med = shop.medicine(("LOT", date.today() + timedelta(days=90), 0))
    c = count(shop, {"batch_id": batch_of(shop, med), "counted_quantity": 40})
    shop.post(f"/stock-counts/{c}/post")
    assert shop.stock(med) == 40 and shop.sell(med, 1).status_code == 201


def test_who_counts_does_not_post(shop):
    med, _ = shop.boxed(10)
    keeper = shop.staff("keeper", UserRole.INVENTORY_MANAGER)
    c = count(shop, {"batch_id": batch_of(shop, med), "counted_quantity": 1}, client=keeper)
    assert keeper.post(f"/stock-counts/{c}/post").status_code == 403
    shop.post(f"/stock-counts/{c}/cancel")
    assert shop.stock(med) == 10


# --- search

@pytest.mark.parametrize("typed", ["اوجمنتين", "أوجمنتين", "إوجمنتين", "أُوجمنتين  شراب", "حساسيه", "حساسية", "يحيي", "AUGMENTIN", "100%"])
def test_arabic_search_ignores_spelling_variants(shop, typed):
    shop.medicine(name="Augmentin 100%", name_ar="أوجمنتين شراب حساسية يحيى")
    shop.medicine(name="Panadol", name_ar="بنادول")
    assert [m["name"] for m in shop.get("/medicines", q=typed)] == ["Augmentin 100%"]
