"""Logins, what each role may do, and the record of who did it."""
from datetime import date
from decimal import Decimal as D

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from app.core.config import Settings
from app.main import app
from app.modules.users.models import UserRole
from conftest import PASSWORD


def attempt(username, password="wrong-password", **headers):
    return TestClient(app).post("/auth/login", data={"username": username, "password": password}, headers=headers).status_code


def user_id(shop, username):
    return next(u["id"] for u in shop.get("/users") if u["username"] == username)


def audit(shop, action):
    return [e for e in shop.get("/audit") if e["action"] == action]


# --- logins

def test_guessing_a_password_is_stopped_whatever_the_headers_say(shop):
    codes = [attempt("owner", **{"X-Forwarded-For": f"10.0.0.{i}", "X-Real-IP": f"10.0.0.{i}"}) for i in range(8)]
    assert codes == [401] * 5 + [429] * 3
    assert attempt("owner", PASSWORD) == 429


def test_one_locked_user_does_not_lock_the_others(shop):
    shop.staff("cashier")
    for _ in range(6):
        attempt("cashier")
    assert attempt("owner", PASSWORD) == 200


def test_a_good_login_clears_the_mistakes(shop):
    for _ in range(3):
        for _ in range(3):
            attempt("owner")
        assert attempt("owner", PASSWORD) == 200


def test_resetting_a_password_ends_the_old_login(shop):
    cashier = shop.staff("cashier")
    assert cashier.get("/auth/me").status_code == 200
    shop.client.patch(f"/users/{user_id(shop, 'cashier')}", json={"password": "another-password"})
    assert cashier.get("/auth/me").status_code == 401
    assert shop.login("cashier", "another-password").get("/auth/me").status_code == 200


@pytest.mark.parametrize("password", ["1", "1234567", "x" * 73])
def test_weak_passwords_are_refused(shop, password):
    body = {"username": "somebody", "full_name": "S", "password": password}
    assert shop.client.post("/users", json=body).status_code == 422


def test_production_does_not_start_with_the_example_key():
    with pytest.raises(ValueError):
        Settings(ENV="production", SECRET_KEY="dev-secret-change-me", _env_file=None)


# --- what each role may do

@pytest.mark.parametrize("role, allowed, refused", [(UserRole.CASHIER, "5", "5.01"), (UserRole.PHARMACIST, "20", "20.01")])
def test_discount_limit(shop, role, allowed, refused):
    med = shop.medicine(("A", date.today(), 9), price="100")
    seller = shop.staff("seller", role)
    assert shop.sell(med, 1, client=seller, discount=allowed).status_code == 201
    r = shop.sell(med, 1, client=seller, discount=refused)
    assert r.status_code == 403 and r.json()["detail"]["code"] == "discount_needs_approval"
    assert shop.stock(med) == 8


def test_a_manager_can_approve_a_larger_discount(shop):
    med = shop.medicine(("A", date.today(), 9), price="100")
    cashier = shop.staff("cashier")
    shop.staff("other")
    def sell(username, password=PASSWORD):
        return shop.sell(med, 1, client=cashier, discount="50", approval={"username": username, "password": password})
    assert sell("other").status_code == 403
    assert sell("owner", "wrong-password").status_code == 403
    assert sell("owner").status_code == 201
    [entry] = audit(shop, "discount_given")
    assert entry["changes"]["approved_by"] == "Owner" and entry["user_name"] == "Cashier"


def test_prescription_items_need_confirmation(shop):
    med = shop.medicine(("A", date.today(), 9), requires_prescription=True)
    r = shop.sell(med, 1)
    assert r.status_code == 422 and "Paracetamol" in r.json()["detail"]["message_en"]
    assert shop.sell(med, 1, prescription_confirmed=True).status_code == 201
    assert shop.sell(med, 1, prescription_reference="RX-1").status_code == 201


def test_cashiers_do_not_see_costs(shop):
    med, _ = shop.boxed(30)
    shop.client.patch(f"/medicines/{med}", json={"barcode": "111"})
    cashier = shop.staff("cashier")
    def costs(client):
        one = shop.get(f"/medicines/{med}", client)
        scan = shop.get("/medicines/barcode/111", client)
        rows = [one, *one["package_units"], *shop.get("/medicines", client), *shop.get(f"/medicines/{med}/batches", client),
                scan["medicine"], scan["matched_unit"], *scan["batches_fefo"]]
        return [r["purchase_price"] for r in rows]
    assert set(costs(cashier)) == {None}
    assert None not in costs(shop.client)


def test_only_the_till_takes_customer_payments(shop):
    customer = shop.post("/customers", {"name": "C"})["id"]
    stock_keeper = shop.staff("keeper", UserRole.INVENTORY_MANAGER)
    assert stock_keeper.post(f"/customers/{customer}/credit/payments", json={"amount": "1"}).status_code == 403


@pytest.mark.parametrize("url", ["/audit", "/users", "/financial/summary?start_date=2027-01-01&end_date=2027-01-01", "/system/backup-status", "/reports/controlled-medicines"])
def test_pages_closed_to_cashiers(shop, url):
    assert shop.staff("cashier").get(url).status_code == 403
    assert shop.client.get(url).status_code == 200


# --- the record

def test_changes_are_recorded_with_old_and_new_values(shop):
    med, unit = shop.boxed(30)
    shop.client.patch(f"/medicines/{med}", json={"selling_price": "45"})
    shop.client.patch(f"/medicines/{med}", json={"selling_price": "45"})  # nothing changed, nothing recorded
    [entry] = audit(shop, "product_updated")
    assert entry["changes"] == {"selling_price": ["30", "45"]} and entry["user_name"] == "Owner"


def test_user_changes_are_recorded_without_passwords(shop):
    shop.post("/users", {"username": "sara", "full_name": "Sara", "password": "secret-word-1"})
    sara = user_id(shop, "sara")
    shop.client.patch(f"/users/{sara}", json={"role": "pharmacist", "password": "secret-word-2"})
    shop.client.delete(f"/users/{sara}?permanent=true")
    assert {"user_created", "user_updated", "password_reset", "user_deleted"} <= {e["action"] for e in shop.get("/audit")}
    assert "secret-word" not in shop.client.get("/audit").text


def test_the_record_cannot_be_rewritten(shop):
    shop.medicine(name="X")
    shop.boxed()
    for statement in ("UPDATE audit_logs SET action = 'x'", "DELETE FROM audit_logs"):
        with pytest.raises(DBAPIError):
            shop.db.execute(text(statement))
        shop.db.rollback()


def test_deleting_an_employee_keeps_their_entries(shop):
    helper = shop.staff("helper", UserRole.PHARMACIST)
    med = shop.medicine(name="X")
    assert helper.patch(f"/medicines/{med}", json={"selling_price": "11"}).status_code == 200
    assert shop.client.delete(f"/users/{user_id(shop, 'helper')}?permanent=true").status_code == 204
    [entry] = audit(shop, "product_updated")
    assert entry["user_name"] is None and entry["changes"] == {"selling_price": ["10", "11"]}


# --- small things that used to fail

def test_controlled_report_can_be_searched_by_invoice(shop):
    med = shop.medicine(("A", date.today(), 9), is_controlled=True, controlled_schedule="unscheduled_controlled")
    sale = shop.sell(med, 2, purchaser_name="Buyer").json()
    found = shop.get("/reports/controlled-medicines", invoice_ref=sale["id"][:8])
    assert found["summary"]["total_sales_base_quantity"] == 2
    assert shop.get("/reports/controlled-medicines", invoice_ref="zzz")["summary"]["total_records"] == 0


def test_backup_status(shop, tmp_path, monkeypatch):
    from datetime import datetime, timedelta, timezone
    import json
    from app.core.config import settings
    status = tmp_path / "last_backup.json"
    monkeypatch.setattr(settings, "BACKUP_STATUS_FILE", str(status))
    assert shop.get("/system/backup-status")["ok"] is False
    for hours, ok in ((2, True), (48, False)):
        at = (datetime.now(timezone.utc) - timedelta(hours=hours)).isoformat()
        status.write_text(json.dumps({"last_success_at": at, "message": "m"}), encoding="utf-8")
        assert shop.get("/system/backup-status")["ok"] is ok


def test_written_off_controlled_stock_is_shown_as_taken_out(shop):
    med = shop.medicine(("A", date.today(), 9), is_controlled=True, controlled_schedule="schedule_3")
    batch = shop.get(f"/medicines/{med}/batches")[0]["id"]
    shop.post("/inventory/write-off", {"batch_id": batch, "quantity": 2, "reason": "damage_write_off"})
    [record] = shop.get("/reports/controlled-medicines")["records"]
    assert (record["type"], record["base_quantity"]) == ("adjustment", -2)
    assert shop.client.get("/reports/controlled-medicines/export-excel").status_code == 200
