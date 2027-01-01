"""Cash shifts, supplier balances, stock counts, cancelled sales and insurance claims

Revision ID: e4a5b6c7d8f9
Revises: d3f4a5b6c7e8
Create Date: 2027-01-01 14:03:55.679938

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'e4a5b6c7d8f9'
down_revision: Union[str, None] = 'd3f4a5b6c7e8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


REPEAT_SAFE = ('expenses', 'inventory_movements', 'customer_credit_transactions')


def upgrade() -> None:
    op.create_table('insurance_companies',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('name', sa.String(length=150), nullable=False),
    sa.Column('is_active', sa.Boolean(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('name')
    )
    op.create_table('cash_shifts',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('user_id', sa.UUID(), nullable=True),
    sa.Column('opening_cash', sa.Numeric(precision=10, scale=2), nullable=False),
    sa.Column('closed_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('closed_by', sa.UUID(), nullable=True),
    sa.Column('expected_cash', sa.Numeric(precision=10, scale=2), nullable=True),
    sa.Column('counted_cash', sa.Numeric(precision=10, scale=2), nullable=True),
    sa.Column('notes', sa.String(length=500), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint('opening_cash >= 0', name='ck_cash_shift_opening_nonneg'),
    sa.ForeignKeyConstraint(['closed_by'], ['users.id'], ondelete='SET NULL'),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_cash_shifts_user_id'), 'cash_shifts', ['user_id'], unique=False)
    op.create_index('uq_cash_shift_one_open_per_user', 'cash_shifts', ['user_id'], unique=True, postgresql_where=sa.text('closed_at IS NULL'))
    op.create_table('stock_counts',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('title', sa.String(length=150), nullable=False),
    sa.Column('status', sa.Enum('open', 'posted', 'cancelled', name='stock_count_status'), nullable=False),
    sa.Column('created_by', sa.UUID(), nullable=True),
    sa.Column('posted_by', sa.UUID(), nullable=True),
    sa.Column('posted_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['created_by'], ['users.id'], ondelete='SET NULL'),
    sa.ForeignKeyConstraint(['posted_by'], ['users.id'], ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_table('cash_movements',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('shift_id', sa.UUID(), nullable=False),
    sa.Column('amount', sa.Numeric(precision=10, scale=2), nullable=False),
    sa.Column('reason', sa.String(length=255), nullable=False),
    sa.Column('client_request_id', sa.UUID(), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint('amount <> 0', name='ck_cash_movement_nonzero'),
    sa.UniqueConstraint('client_request_id'),
    sa.ForeignKeyConstraint(['shift_id'], ['cash_shifts.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_cash_movements_shift_id'), 'cash_movements', ['shift_id'], unique=False)
    op.create_table('insurance_claims',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('sale_id', sa.UUID(), nullable=False),
    sa.Column('company_id', sa.UUID(), nullable=False),
    sa.Column('member_number', sa.String(length=100), nullable=False),
    sa.Column('approval_number', sa.String(length=100), nullable=True),
    sa.Column('amount_covered', sa.Numeric(precision=10, scale=2), nullable=False),
    sa.Column('returned_amount', sa.Numeric(precision=10, scale=2), nullable=False),
    sa.Column('status', sa.Enum('pending', 'submitted', 'paid', 'rejected', name='insurance_claim_status'), nullable=False),
    sa.Column('amount_paid', sa.Numeric(precision=10, scale=2), nullable=False),
    sa.Column('paid_on', sa.Date(), nullable=True),
    sa.Column('notes', sa.String(length=500), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint('amount_covered >= 0 AND returned_amount >= 0', name='ck_insurance_claim_amounts'),
    sa.CheckConstraint('amount_paid >= 0', name='ck_insurance_claim_paid'),
    sa.ForeignKeyConstraint(['company_id'], ['insurance_companies.id'], ondelete='RESTRICT'),
    sa.ForeignKeyConstraint(['sale_id'], ['sales.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('sale_id')
    )
    op.create_index(op.f('ix_insurance_claims_company_id'), 'insurance_claims', ['company_id'], unique=False)
    op.create_index(op.f('ix_insurance_claims_paid_on'), 'insurance_claims', ['paid_on'], unique=False)
    op.create_index(op.f('ix_insurance_claims_status'), 'insurance_claims', ['status'], unique=False)
    op.create_table('stock_count_lines',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('count_id', sa.UUID(), nullable=False),
    sa.Column('medicine_id', sa.UUID(), nullable=False),
    sa.Column('batch_id', sa.UUID(), nullable=True),
    sa.Column('batch_number', sa.String(length=100), nullable=True),
    sa.Column('expiry_date', sa.Date(), nullable=False),
    sa.Column('unit_cost', sa.Numeric(precision=14, scale=6), nullable=False),
    sa.Column('expected_quantity', sa.Integer(), nullable=False),
    sa.Column('counted_quantity', sa.Integer(), nullable=False),
    sa.Column('counted_by', sa.UUID(), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint('counted_quantity >= 0', name='ck_stock_count_nonneg'),
    sa.ForeignKeyConstraint(['batch_id'], ['medicine_batches.id'], ondelete='RESTRICT'),
    sa.ForeignKeyConstraint(['count_id'], ['stock_counts.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['counted_by'], ['users.id'], ondelete='SET NULL'),
    sa.ForeignKeyConstraint(['medicine_id'], ['medicines.id'], ondelete='RESTRICT'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('count_id', 'batch_id', name='uq_stock_count_batch')
    )
    op.create_index(op.f('ix_stock_count_lines_count_id'), 'stock_count_lines', ['count_id'], unique=False)
    op.create_index(op.f('ix_stock_count_lines_medicine_id'), 'stock_count_lines', ['medicine_id'], unique=False)
    op.add_column('customer_payments', sa.Column('shift_id', sa.UUID(), nullable=True))
    op.create_index(op.f('ix_customer_payments_shift_id'), 'customer_payments', ['shift_id'], unique=False)
    op.create_foreign_key(None, 'customer_payments', 'cash_shifts', ['shift_id'], ['id'], ondelete='SET NULL')
    op.add_column('purchases', sa.Column('counts_toward_balance', sa.Boolean(), server_default='true', nullable=False))
    # Nobody recorded whether the invoices imported from Excel were paid, so they are not a debt
    op.execute("UPDATE purchases SET counts_toward_balance = false WHERE notes LIKE 'Excel Migration - %'")
    op.add_column('sale_returns', sa.Column('insurer_part', sa.Numeric(precision=10, scale=2), server_default='0', nullable=False))
    op.add_column('sale_returns', sa.Column('shift_id', sa.UUID(), nullable=True))
    op.create_index(op.f('ix_sale_returns_shift_id'), 'sale_returns', ['shift_id'], unique=False)
    op.create_foreign_key(None, 'sale_returns', 'cash_shifts', ['shift_id'], ['id'], ondelete='SET NULL')
    op.add_column('sales', sa.Column('shift_id', sa.UUID(), nullable=True))
    op.add_column('sales', sa.Column('voided_by', sa.UUID(), nullable=True))
    op.add_column('sales', sa.Column('void_reason', sa.String(length=255), nullable=True))
    op.create_index(op.f('ix_sales_shift_id'), 'sales', ['shift_id'], unique=False)
    op.create_foreign_key(None, 'sales', 'users', ['voided_by'], ['id'], ondelete='SET NULL')
    op.create_foreign_key(None, 'sales', 'cash_shifts', ['shift_id'], ['id'], ondelete='SET NULL')
    for table in REPEAT_SAFE:
        op.add_column(table, sa.Column('client_request_id', sa.UUID(), nullable=True))
        op.create_unique_constraint(f'{table}_client_request_id_key', table, ['client_request_id'])
    op.add_column('suppliers', sa.Column('opening_balance', sa.Numeric(precision=12, scale=2), server_default='0', nullable=False))


def downgrade() -> None:
    for table in REPEAT_SAFE:
        op.drop_column(table, 'client_request_id')
    op.drop_column('suppliers', 'opening_balance')
    op.drop_index(op.f('ix_sales_shift_id'), table_name='sales')
    op.drop_column('sales', 'void_reason')
    op.drop_column('sales', 'voided_by')
    op.drop_column('sales', 'shift_id')
    op.drop_index(op.f('ix_sale_returns_shift_id'), table_name='sale_returns')
    op.drop_column('sale_returns', 'shift_id')
    op.drop_column('sale_returns', 'insurer_part')
    op.drop_column('purchases', 'counts_toward_balance')
    op.drop_index(op.f('ix_customer_payments_shift_id'), table_name='customer_payments')
    op.drop_column('customer_payments', 'shift_id')
    op.drop_index(op.f('ix_stock_count_lines_medicine_id'), table_name='stock_count_lines')
    op.drop_index(op.f('ix_stock_count_lines_count_id'), table_name='stock_count_lines')
    op.drop_table('stock_count_lines')
    op.drop_index(op.f('ix_insurance_claims_status'), table_name='insurance_claims')
    op.drop_index(op.f('ix_insurance_claims_paid_on'), table_name='insurance_claims')
    op.drop_index(op.f('ix_insurance_claims_company_id'), table_name='insurance_claims')
    op.drop_table('insurance_claims')
    op.drop_index(op.f('ix_cash_movements_shift_id'), table_name='cash_movements')
    op.drop_table('cash_movements')
    op.drop_table('stock_counts')
    op.drop_index('uq_cash_shift_one_open_per_user', table_name='cash_shifts', postgresql_where=sa.text('closed_at IS NULL'))
    op.drop_index(op.f('ix_cash_shifts_user_id'), table_name='cash_shifts')
    op.drop_table('cash_shifts')
    op.drop_table('insurance_companies')
    op.execute('DROP TYPE stock_count_status')
    op.execute('DROP TYPE insurance_claim_status')
