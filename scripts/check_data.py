"""
Read-only check of stock, sales and balances. It changes nothing.

    docker compose exec -T api python scripts/check_data.py

Lists records that do not add up, such as those the mistakes fixed in January 2027 could have left.
Nothing here is corrected automatically: the owner decides what to do with each finding.
"""
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[1]))

from sqlalchemy import text
from sqlalchemy.orm import Session

CHECKS = [
    (
        "Stock that differs from its movements (batches with movements only)",
        """SELECT m.name, b.batch_number, b.quantity AS in_stock, t.total AS by_movements
           FROM medicine_batches b JOIN medicines m ON m.id = b.medicine_id
           JOIN (SELECT batch_id, sum(quantity_change) AS total FROM inventory_movements GROUP BY batch_id) t ON t.batch_id = b.id
           WHERE b.quantity <> t.total ORDER BY m.name""",
    ),
    (
        "Stock without any movement that explains it",
        """SELECT m.name, b.batch_number, b.quantity AS in_stock FROM medicine_batches b JOIN medicines m ON m.id = b.medicine_id
           WHERE b.quantity <> 0 AND NOT EXISTS (SELECT 1 FROM inventory_movements v WHERE v.batch_id = b.id) ORDER BY m.name""",
    ),
    (
        "Sales refunded for more than they were sold for",
        """SELECT left(s.id::text, 8) AS sale, s.created_at::date AS day, s.total_amount AS sold, sum(r.refund_amount) AS refunded
           FROM sale_returns r JOIN sale_items i ON i.id = r.sale_item_id JOIN sales s ON s.id = i.sale_id
           GROUP BY s.id HAVING sum(r.refund_amount) > s.total_amount ORDER BY s.created_at""",
    ),
    (
        "Sale lines that returned more units than were sold",
        """SELECT left(i.sale_id::text, 8) AS sale, i.medicine_name_snapshot AS product, i.base_quantity AS sold, sum(r.base_quantity) AS returned
           FROM sale_returns r JOIN sale_items i ON i.id = r.sale_item_id
           GROUP BY i.id HAVING sum(r.base_quantity) > i.base_quantity""",
    ),
    (
        "Deliveries received twice (the same order line added to stock more than once)",
        """SELECT left(v.reference_id::text, 8) AS purchase, m.name, count(*) AS times, sum(v.quantity_change) AS units
           FROM inventory_movements v JOIN medicines m ON m.id = v.medicine_id
           WHERE v.reference_type = 'purchase'
           GROUP BY v.reference_id, m.id, m.name
           HAVING count(*) > (SELECT count(*) FROM purchase_items i WHERE i.purchase_id = v.reference_id AND i.medicine_id = m.id)""",
    ),
    (
        "Orders closed although some lines never arrived",
        """SELECT left(p.id::text, 8) AS purchase, p.created_at::date AS day, count(*) AS missing_lines
           FROM purchases p JOIN purchase_items i ON i.purchase_id = p.id
           WHERE p.status = 'received' AND i.batch_id IS NULL AND p.counts_toward_balance GROUP BY p.id ORDER BY p.created_at""",
    ),
    (
        "Customers whose last recorded balance differs from their ledger",
        """SELECT c.name, l.balance_after AS recorded, t.total AS by_ledger FROM customers c
           JOIN (SELECT customer_id, sum(CASE WHEN transaction_type IN ('credit_sale','adjustment') THEN amount ELSE -amount END) AS total
                 FROM customer_credit_transactions GROUP BY customer_id) t ON t.customer_id = c.id
           JOIN LATERAL (SELECT balance_after FROM customer_credit_transactions WHERE customer_id = c.id
                         ORDER BY created_at DESC, balance_after LIMIT 1) l ON true
           WHERE l.balance_after <> t.total ORDER BY c.name""",
    ),
    (
        "Expired stock still on the shelf",
        """SELECT m.name, b.batch_number, b.expiry_date, b.quantity FROM medicine_batches b JOIN medicines m ON m.id = b.medicine_id
           WHERE b.expiry_date < current_date AND b.quantity > 0 ORDER BY b.expiry_date""",
    ),
    (
        "Products for sale without a selling price",
        """SELECT name, name_ar FROM medicines WHERE is_active AND selling_price = 0 ORDER BY name""",
    ),
]


def run(db: Session, limit: int = 20) -> dict[str, int]:
    db.execute(text("SET TRANSACTION READ ONLY"))
    found = {}
    for title, query in CHECKS:
        rows = db.execute(text(query)).mappings().all()
        found[title] = len(rows)
        print(f"\n{'OK  ' if not rows else 'LOOK'} {title}: {len(rows)}")
        for row in rows[:limit]:
            print("     " + " | ".join(f"{k}: {v}" for k, v in row.items()))
        if len(rows) > limit:
            print(f"     ... and {len(rows) - limit} more")
    return found


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    from app.core.database import SessionLocal

    with SessionLocal() as session:
        run(session)
