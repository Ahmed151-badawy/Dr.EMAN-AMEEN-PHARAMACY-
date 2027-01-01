import uuid
from datetime import date, datetime, time
from decimal import Decimal

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.shifts import service
from app.modules.shifts.models import CashShift
from app.modules.users.models import User, UserRole
from app.modules.users.permissions import require_roles

router = APIRouter(prefix="/shifts", tags=["shifts"])
seller = require_roles(UserRole.ADMIN, UserRole.PHARMACIST, UserRole.CASHIER)

Amount = Field(max_digits=10, decimal_places=2)


class OpenShift(BaseModel):
    opening_cash: Decimal = Field(ge=0, max_digits=10, decimal_places=2)


class MoveCash(BaseModel):
    """A positive amount goes into the drawer, a negative one comes out."""

    amount: Decimal = Amount
    reason: str = Field(min_length=1, max_length=255)
    client_request_id: uuid.UUID | None = None


class CloseShift(BaseModel):
    counted_cash: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    notes: str | None = Field(default=None, max_length=500)


class CashMovementOut(BaseModel):
    created_at: datetime
    amount: Decimal
    reason: str


class ShiftOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID | None
    user_name: str | None
    opened_at: datetime
    closed_at: datetime | None
    opening_cash: Decimal
    counted_cash: Decimal | None
    # Hidden from a cashier while the shift is open, so the drawer is really counted
    expected_cash: Decimal | None
    difference: Decimal | None
    totals: dict[str, Decimal] | None
    notes: str | None
    movements: list[CashMovementOut]


def _out(db: Session, shift: CashShift, user: User) -> ShiftOut:
    closed = shift.closed_at is not None
    visible = closed or user.role in service.MANAGERS
    totals = service.totals(db, shift) if visible else None
    expected = shift.expected_cash if closed else (totals["expected_cash"] if totals else None)
    return ShiftOut(
        id=shift.id,
        user_id=shift.user_id,
        user_name=shift.user.full_name if shift.user else None,
        opened_at=shift.created_at,
        closed_at=shift.closed_at,
        opening_cash=shift.opening_cash,
        counted_cash=shift.counted_cash,
        expected_cash=expected,
        difference=shift.counted_cash - shift.expected_cash if closed else None,
        totals=totals,
        notes=shift.notes,
        movements=[CashMovementOut(created_at=m.created_at, amount=m.amount, reason=m.reason) for m in shift.movements],
    )


@router.get("/current", response_model=ShiftOut | None)
def current_shift(db: Session = Depends(get_db), user: User = Depends(seller)):
    shift = service.open_shift_of(db, user)
    return _out(db, shift, user) if shift else None


@router.get("", response_model=list[ShiftOut])
def list_shifts(
    from_date: date | None = None,
    to_date: date | None = None,
    limit: int = Query(30, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    user: User = Depends(seller),
):
    """Newest first. Cashiers see their own shifts."""
    stmt = select(CashShift).order_by(CashShift.created_at.desc())
    if user.role not in service.MANAGERS:
        stmt = stmt.where(CashShift.user_id == user.id)
    if from_date:
        stmt = stmt.where(CashShift.created_at >= datetime.combine(from_date, time.min))
    if to_date:
        stmt = stmt.where(CashShift.created_at <= datetime.combine(to_date, time.max))
    return [_out(db, s, user) for s in db.scalars(stmt.offset(offset).limit(limit))]


@router.post("/open", response_model=ShiftOut, status_code=status.HTTP_201_CREATED)
def open_shift(payload: OpenShift, db: Session = Depends(get_db), user: User = Depends(seller)):
    return _out(db, service.open_shift(db, user, payload.opening_cash), user)


@router.post("/{shift_id}/cash", response_model=ShiftOut)
def move_cash(shift_id: uuid.UUID, payload: MoveCash, db: Session = Depends(get_db), user: User = Depends(seller)):
    return _out(db, service.move_cash(db, user, shift_id, payload.amount, payload.reason, payload.client_request_id), user)


@router.post("/{shift_id}/close", response_model=ShiftOut)
def close_shift(shift_id: uuid.UUID, payload: CloseShift, db: Session = Depends(get_db), user: User = Depends(seller)):
    return _out(db, service.close_shift(db, user, shift_id, payload.counted_cash, payload.notes), user)
