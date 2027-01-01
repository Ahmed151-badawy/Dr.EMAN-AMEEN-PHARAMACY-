"""The data check finds what the old mistakes left behind, and stays quiet about healthy data."""
from datetime import date, timedelta

from sqlalchemy import text

from scripts.check_data import run


def test_normal_work_leaves_nothing_to_look_at(shop):
    med, unit = shop.boxed(10, 100)
    sale = shop.sell(med, 1, unit["Box"]).json()
    for item in sale["items"]:
        shop.take_back(item)
    assert set(run(shop.db).values()) == {0}


def test_old_mistakes_are_found(shop):
    med, unit = shop.boxed(100)
    sale = shop.sell(med, 1, unit["Box"]).json()
    shop.take_back(sale["items"][0])
    shop.db.execute(text("UPDATE sale_returns SET refund_amount = 60, base_quantity = 60"))
    shop.db.execute(text("UPDATE medicine_batches SET quantity = quantity + 5"))
    shop.db.commit()
    found = run(shop.db)
    shop.db.rollback()
    assert [title.split(" ")[0] for title, n in found.items() if n] == ["Stock", "Sales", "Sale"]
