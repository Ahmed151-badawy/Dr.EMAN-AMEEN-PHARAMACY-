import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.money import money
from app.modules.finance.models import SupplierPayment
from app.modules.purchasing.models import Purchase, PurchaseItem
from app.modules.suppliers.models import Supplier


class SupplierBalance(BaseModel):
    supplier_id: uuid.UUID
    supplier_name: str
    opening_balance: Decimal
    received: Decimal
    paid: Decimal
    # Below zero the supplier owes the pharmacy
    balance: Decimal
    last_payment_date: date | None


class OpenOrder(BaseModel):
    purchase_id: uuid.UUID
    created_at: datetime
    notes: str | None
    received: Decimal
    paid: Decimal
    remaining: Decimal


class SupplierStatement(BaseModel):
    balance: SupplierBalance
    orders: list[OpenOrder]


# Lines that arrived, on orders whose payment is followed here
_ARRIVED = (PurchaseItem.batch_id.is_not(None), Purchase.counts_toward_balance)


def list_balances(db: Session, supplier_id: uuid.UUID | None = None) -> list[SupplierBalance]:
    received = (
        select(Purchase.supplier_id, func.sum(PurchaseItem.total_price).label("total"))
        .join(PurchaseItem, PurchaseItem.purchase_id == Purchase.id)
        .where(*_ARRIVED)
        .group_by(Purchase.supplier_id)
        .subquery()
    )
    paid = (
        select(
            SupplierPayment.supplier_id,
            func.sum(SupplierPayment.amount).label("total"),
            func.max(SupplierPayment.payment_date).label("last"),
        )
        .outerjoin(Purchase, Purchase.id == SupplierPayment.purchase_id)
        # A payment for an invoice that is not followed here is not followed either
        .where(Purchase.counts_toward_balance.is_not(False))
        .group_by(SupplierPayment.supplier_id)
        .subquery()
    )
    stmt = (
        select(Supplier, func.coalesce(received.c.total, 0), func.coalesce(paid.c.total, 0), paid.c.last)
        .outerjoin(received, received.c.supplier_id == Supplier.id)
        .outerjoin(paid, paid.c.supplier_id == Supplier.id)
        .order_by(Supplier.name)
    )
    if supplier_id:
        stmt = stmt.where(Supplier.id == supplier_id)
    return [
        SupplierBalance(
            supplier_id=s.id,
            supplier_name=s.name,
            opening_balance=s.opening_balance,
            received=money(got),
            paid=money(given),
            balance=money(s.opening_balance + got - given),
            last_payment_date=last,
        )
        for s, got, given, last in db.execute(stmt)
    ]


def list_open_orders(db: Session, supplier_id: uuid.UUID) -> list[OpenOrder]:
    """Orders with something left to pay, oldest first."""
    received = func.sum(PurchaseItem.total_price)
    paid = func.coalesce(
        select(func.sum(SupplierPayment.amount)).where(SupplierPayment.purchase_id == Purchase.id).scalar_subquery(), 0
    )
    rows = db.execute(
        select(Purchase.id, Purchase.created_at, Purchase.notes, received, paid)
        .join(PurchaseItem, PurchaseItem.purchase_id == Purchase.id)
        .where(Purchase.supplier_id == supplier_id, *_ARRIVED)
        .group_by(Purchase.id)
        .having(received > paid)
        .order_by(Purchase.created_at)
    )
    return [
        OpenOrder(purchase_id=i, created_at=at, notes=notes, received=money(got), paid=money(given), remaining=money(got - given))
        for i, at, notes, got, given in rows
    ]
