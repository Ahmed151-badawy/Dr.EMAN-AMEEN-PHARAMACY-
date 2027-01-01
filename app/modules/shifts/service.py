import uuid
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.money import ZERO, money
from app.core.transaction import atomic
from app.modules.audit import service as audit
from app.modules.credit.models import CustomerPayment, CustomerPaymentMethod
from app.modules.insurance.models import InsuranceClaim
from app.modules.sales.models import PaymentMethod, Sale, SaleItem, SaleReturn, SaleStatus
from app.modules.shifts.models import CashMovement, CashShift
from app.modules.users.models import User, UserRole

MANAGERS = (UserRole.ADMIN, UserRole.PHARMACIST)


def open_shift_of(db: Session, user: User) -> CashShift | None:
    """
    The user's open shift, held until the current transaction ends, so a shift cannot be closed
    between counting its sales and saving one more.
    """
    return db.scalar(
        select(CashShift)
        .where(CashShift.user_id == user.id, CashShift.closed_at.is_(None))
        .with_for_update(read=True)
        .execution_options(populate_existing=True)
    )


def shift_for_cash(db: Session, user: User) -> CashShift | None:
    """The open shift that cash belongs to; refuses when a shift is compulsory and none is open."""
    shift = open_shift_of(db, user)
    if shift is None and settings.REQUIRE_OPEN_SHIFT:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            {"code": "no_open_shift", "message_en": "Open your shift first.", "message_ar": "افتح الوردية أولاً."},
        )
    return shift


def totals(db: Session, shift: CashShift) -> dict[str, Decimal]:
    """What passed through the till in this shift."""
    covered = func.coalesce(InsuranceClaim.amount_covered + InsuranceClaim.returned_amount, 0)
    sold = dict(
        db.execute(
            select(Sale.payment_method, func.sum(Sale.total_amount - covered))
            .outerjoin(InsuranceClaim, InsuranceClaim.sale_id == Sale.id)
            .where(Sale.shift_id == shift.id, Sale.status != SaleStatus.VOID)
            .group_by(Sale.payment_method)
        ).all()
    )
    # Cash goes back only for sales that were paid in cash; the insured patient's share is cash too
    in_cash = (PaymentMethod.CASH, PaymentMethod.INSURANCE)
    refunds = db.scalar(
        select(func.sum(SaleReturn.refund_amount - SaleReturn.insurer_part))
        .join(SaleItem, SaleItem.id == SaleReturn.sale_item_id)
        .join(Sale, Sale.id == SaleItem.sale_id)
        .where(SaleReturn.shift_id == shift.id, Sale.payment_method.in_(in_cash))
    )
    payments = db.scalar(
        select(func.sum(CustomerPayment.amount)).where(
            CustomerPayment.shift_id == shift.id, CustomerPayment.payment_method == CustomerPaymentMethod.CASH
        )
    )
    cash_in, cash_out = db.execute(
        select(
            func.sum(case((CashMovement.amount > 0, CashMovement.amount), else_=0)),
            func.sum(case((CashMovement.amount < 0, -CashMovement.amount), else_=0)),
        ).where(CashMovement.shift_id == shift.id)
    ).one()
    result = {
        "cash_sales": money(sum((sold.get(m, ZERO) for m in in_cash), ZERO)),
        "card_sales": money(sold.get(PaymentMethod.CARD)),
        "wallet_sales": money(sold.get(PaymentMethod.WALLET)),
        "credit_sales": money(sold.get(PaymentMethod.CREDIT)),
        "cash_refunds": money(refunds),
        "customer_payments": money(payments),
        "cash_in": money(cash_in),
        "cash_out": money(cash_out),
    }
    result["expected_cash"] = (
        shift.opening_cash + result["cash_sales"] - result["cash_refunds"]
        + result["customer_payments"] + result["cash_in"] - result["cash_out"]
    )
    return result


def open_shift(db: Session, user: User, opening_cash: Decimal) -> CashShift:
    with atomic(db):
        if open_shift_of(db, user) is not None:
            raise HTTPException(status.HTTP_409_CONFLICT, "You already have an open shift")
        shift = CashShift(user_id=user.id, opening_cash=opening_cash)
        db.add(shift)
        db.flush()
        audit.record(db, user, "shift_opened", "shift", shift.id, user.full_name, after={"opening_cash": opening_cash})
    return shift


def get_shift(db: Session, user: User, shift_id: uuid.UUID, lock: bool = False) -> CashShift:
    stmt = select(CashShift).where(CashShift.id == shift_id)
    if lock:
        stmt = stmt.with_for_update().execution_options(populate_existing=True)
    shift = db.scalar(stmt)
    if shift is None or (shift.user_id != user.id and user.role not in MANAGERS):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Shift not found")
    if lock and shift.closed_at is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "This shift is already closed")
    return shift


def move_cash(
    db: Session, user: User, shift_id: uuid.UUID, amount: Decimal, reason: str, request_id: uuid.UUID | None = None
) -> CashShift:
    with atomic(db):
        shift = get_shift(db, user, shift_id, lock=True)
        if request_id and db.scalar(
            select(CashMovement.id).where(CashMovement.client_request_id == request_id, CashMovement.shift_id == shift.id)
        ):
            return shift
        if amount < 0 and totals(db, shift)["expected_cash"] + amount < 0:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "There is not that much cash in the drawer")
        db.add(CashMovement(shift_id=shift.id, amount=amount, reason=reason, client_request_id=request_id))
        audit.record(db, user, "cash_moved", "shift", shift.id, reason, after={"amount": amount})
    return shift


def close_shift(db: Session, user: User, shift_id: uuid.UUID, counted_cash: Decimal, notes: str | None) -> CashShift:
    with atomic(db):
        shift = get_shift(db, user, shift_id, lock=True)
        shift.expected_cash = totals(db, shift)["expected_cash"]
        shift.counted_cash = counted_cash
        shift.closed_at = datetime.now(timezone.utc)
        shift.closed_by = user.id
        shift.notes = notes
        audit.record(
            db, user, "shift_closed", "shift", shift.id, shift.user.full_name if shift.user else "",
            after={"expected": shift.expected_cash, "counted": counted_cash, "difference": counted_cash - shift.expected_cash},
        )
    return shift
