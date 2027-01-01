"""Indexes for reports and stock queries, and the differences between models and database

Revision ID: d3f4a5b6c7e8
Revises: c2e3f4a5b6d7
"""
from alembic import op

revision = "d3f4a5b6c7e8"
down_revision = "c2e3f4a5b6d7"
branch_labels = None
depends_on = None

NEW = [
    ("sales", "created_at"),
    ("sale_items", "sale_id"),
    ("sale_items", "medicine_id"),
    ("sale_items", "batch_id"),
    ("sale_returns", "created_at"),
    ("sale_returns", "sale_item_id"),
    ("medicine_batches", "medicine_id"),
    ("inventory_movements", "created_at"),
    ("purchase_items", "purchase_id"),
    ("purchases", "supplier_id"),
    ("dosage_forms", "subtype"),
]


def upgrade() -> None:
    for table, column in NEW:
        op.create_index(f"ix_{table}_{column}", table, [column])
    op.execute(
        "ALTER INDEX ix_medicine_active_ingredients_ingredient_id "
        "RENAME TO ix_medicine_active_ingredients_active_ingredient_id"
    )
    op.drop_constraint("product_categories_code_key", "product_categories", type_="unique")
    op.drop_index("ix_product_categories_code", "product_categories")
    op.create_index("ix_product_categories_code", "product_categories", ["code"], unique=True)


def downgrade() -> None:
    op.drop_index("ix_product_categories_code", "product_categories")
    op.create_index("ix_product_categories_code", "product_categories", ["code"])
    op.create_unique_constraint("product_categories_code_key", "product_categories", ["code"])
    op.execute(
        "ALTER INDEX ix_medicine_active_ingredients_active_ingredient_id "
        "RENAME TO ix_medicine_active_ingredients_ingredient_id"
    )
    for table, column in NEW:
        op.drop_index(f"ix_{table}_{column}", table)
