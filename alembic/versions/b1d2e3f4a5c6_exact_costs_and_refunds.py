"""Exact unit costs, recorded refunds, partial deliveries and repeat-safe requests

Revision ID: b1d2e3f4a5c6
Revises: a1b2c3d4e5f6
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "b1d2e3f4a5c6"
down_revision = "a1b2c3d4e5f6"
branch_labels = None
depends_on = None

UUID = postgresql.UUID(as_uuid=True)
REPEAT_SAFE = ("sales", "sale_returns", "customer_payments", "supplier_payments")


def upgrade() -> None:
    op.execute("ALTER TYPE purchase_status ADD VALUE IF NOT EXISTS 'partially_received'")
    op.alter_column("medicine_batches", "purchase_price", type_=sa.Numeric(14, 6), existing_nullable=False)
    op.add_column("inventory_movements", sa.Column("notes", sa.String(255)))
    for table in REPEAT_SAFE:
        op.add_column(table, sa.Column("client_request_id", UUID))
        op.create_unique_constraint(f"{table}_client_request_id_key", table, ["client_request_id"])

    # Older sales take the batch cost, which is what the reports used until now
    op.add_column("sale_items", sa.Column("unit_cost", sa.Numeric(14, 6)))
    op.execute("UPDATE sale_items i SET unit_cost = b.purchase_price FROM medicine_batches b WHERE b.id = i.batch_id")
    op.execute("UPDATE sale_items SET unit_cost = 0 WHERE unit_cost IS NULL")
    op.alter_column("sale_items", "unit_cost", nullable=False)

    # Older returns keep the amounts that were really restocked and refunded at the time
    op.add_column("sale_returns", sa.Column("base_quantity", sa.Integer))
    op.add_column("sale_returns", sa.Column("refund_amount", sa.Numeric(10, 2)))
    op.add_column("sale_returns", sa.Column("created_by", UUID))
    op.create_foreign_key("sale_returns_created_by_fkey", "sale_returns", "users", ["created_by"], ["id"], ondelete="SET NULL")
    op.execute(
        """
        UPDATE sale_returns r
        SET base_quantity = r.quantity * i.conversion_factor,
            refund_amount = r.quantity * round(
                CASE WHEN s.discount > 0 AND t.subtotal > 0 THEN i.unit_price * s.total_amount / t.subtotal
                     ELSE i.unit_price END, 2)
        FROM sale_items i
        JOIN sales s ON s.id = i.sale_id
        JOIN (SELECT sale_id, sum(total_price) AS subtotal FROM sale_items GROUP BY sale_id) t ON t.sale_id = s.id
        WHERE i.id = r.sale_item_id
        """
    )
    op.alter_column("sale_returns", "base_quantity", nullable=False)
    op.alter_column("sale_returns", "refund_amount", nullable=False)


def downgrade() -> None:
    op.drop_constraint("sale_returns_created_by_fkey", "sale_returns", type_="foreignkey")
    for column in ("created_by", "refund_amount", "base_quantity"):
        op.drop_column("sale_returns", column)
    op.drop_column("sale_items", "unit_cost")
    for table in REPEAT_SAFE:
        op.drop_constraint(f"{table}_client_request_id_key", table, type_="unique")
        op.drop_column(table, "client_request_id")
    op.drop_column("inventory_movements", "notes")
    op.alter_column("medicine_batches", "purchase_price", type_=sa.Numeric(10, 2), existing_nullable=False)
    # PostgreSQL cannot remove an enum value; an unused 'partially_received' is harmless.
