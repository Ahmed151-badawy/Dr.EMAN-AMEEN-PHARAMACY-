import uuid
from datetime import date, datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.money import dec, money, unit_cost
from app.core.search import matches
from app.core.transaction import atomic
from app.modules.audit import service as audit
from app.modules.catalogue.models import Medicine, MedicineBatch
from app.modules.stock.count_models import CountStatus, StockCount, StockCountLine
from app.modules.stock.models import MovementReason
from app.modules.stock.service import record_movement
from app.modules.users.models import User, UserRole
from app.modules.users.permissions import require_roles

router = APIRouter(prefix="/stock-counts", tags=["stock counts"])
counter = require_roles(UserRole.ADMIN, UserRole.PHARMACIST, UserRole.INVENTORY_MANAGER)
# The person who counts does not approve the result
approver = require_roles(UserRole.ADMIN, UserRole.PHARMACIST)


class CountIn(BaseModel):
    title: str = Field(min_length=1, max_length=150)


class CountOut(BaseModel):
    id: uuid.UUID
    title: str
    status: CountStatus
    created_by_name: str | None
    created_at: datetime
    posted_at: datetime | None
    lines: int
    lines_different: int
    # Cost of what is missing (negative) or extra (positive)
    value_difference: Decimal


class LineIn(BaseModel):
    """Quantities are in base units. Give batch_id, or medicine_id with an expiry date for a new batch."""

    batch_id: uuid.UUID | None = None
    medicine_id: uuid.UUID | None = None
    batch_number: str | None = Field(default=None, max_length=100)
    expiry_date: date | None = None
    unit_cost: Decimal | None = Field(default=None, ge=0)
    counted_quantity: int = Field(ge=0, le=10_000_000)


class LineOut(BaseModel):
    id: uuid.UUID
    medicine_id: uuid.UUID
    medicine_name: str
    medicine_name_ar: str | None
    base_unit_name: str
    batch_id: uuid.UUID | None
    batch_number: str | None
    expiry_date: date
    unit_cost: Decimal
    expected_quantity: int
    counted_quantity: int
    difference: int


def _line(line: StockCountLine) -> LineOut:
    return LineOut(
        id=line.id, medicine_id=line.medicine_id, medicine_name=line.medicine.name,
        medicine_name_ar=line.medicine.name_ar, base_unit_name=line.medicine.base_unit_name,
        batch_id=line.batch_id, batch_number=line.batch_number, expiry_date=line.expiry_date,
        unit_cost=line.unit_cost, expected_quantity=line.expected_quantity, counted_quantity=line.counted_quantity,
        difference=line.counted_quantity - line.expected_quantity,
    )


def _counts(db: Session, *where) -> list[CountOut]:
    change = StockCountLine.counted_quantity - StockCountLine.expected_quantity
    rows = db.execute(
        select(
            StockCount,
            User.full_name,
            func.count(StockCountLine.id),
            func.count(StockCountLine.id).filter(change != 0),
            func.coalesce(func.sum(change * StockCountLine.unit_cost), 0),
        )
        .outerjoin(StockCountLine, StockCountLine.count_id == StockCount.id)
        .where(*where)
        .group_by(StockCount.id, User.id)
        .outerjoin(User, User.id == StockCount.created_by)
        .order_by(StockCount.created_at.desc())
        .limit(100)
    )
    return [
        CountOut(
            id=c.id, title=c.title, status=c.status, created_by_name=name,
            created_at=c.created_at, posted_at=c.posted_at, lines=n, lines_different=d, value_difference=money(v),
        )
        for c, name, n, d, v in rows
    ]


def _open(db: Session, count_id: uuid.UUID) -> StockCount:
    count = db.scalar(
        select(StockCount).where(StockCount.id == count_id).with_for_update().execution_options(populate_existing=True)
    )
    if count is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Stock count not found")
    if count.status != CountStatus.OPEN:
        raise HTTPException(status.HTTP_409_CONFLICT, "This stock count is already finished")
    return count


@router.get("", response_model=list[CountOut], dependencies=[Depends(counter)])
def list_counts(db: Session = Depends(get_db)):
    return _counts(db)


@router.post("", response_model=CountOut, status_code=status.HTTP_201_CREATED)
def start_count(payload: CountIn, db: Session = Depends(get_db), user: User = Depends(counter)):
    with atomic(db):
        count = StockCount(title=payload.title.strip(), created_by=user.id)
        db.add(count)
    return _counts(db, StockCount.id == count.id)[0]


@router.get("/{count_id}", response_model=CountOut, dependencies=[Depends(counter)])
def get_count(count_id: uuid.UUID, db: Session = Depends(get_db)):
    found = _counts(db, StockCount.id == count_id)
    if not found:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Stock count not found")
    return found[0]


@router.get("/{count_id}/lines", response_model=list[LineOut], dependencies=[Depends(counter)])
def list_lines(
    count_id: uuid.UUID,
    q: str | None = None,
    only_different: bool = False,
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    """Last counted first."""
    stmt = (
        select(StockCountLine)
        .join(Medicine, Medicine.id == StockCountLine.medicine_id)
        .options(joinedload(StockCountLine.medicine))
        .where(StockCountLine.count_id == count_id)
        .order_by(StockCountLine.updated_at.desc())
    )
    if q and q.strip():
        stmt = stmt.where(matches(Medicine.name, q) | matches(Medicine.name_ar, q))
    if only_different:
        stmt = stmt.where(StockCountLine.counted_quantity != StockCountLine.expected_quantity)
    return [_line(row) for row in db.scalars(stmt.offset(offset).limit(limit))]


@router.put("/{count_id}/lines", response_model=LineOut)
def save_line(count_id: uuid.UUID, payload: LineIn, db: Session = Depends(get_db), user: User = Depends(counter)):
    """Record what was found. Counting a batch again replaces the earlier figure."""
    with atomic(db):
        _open(db, count_id)
        if payload.batch_id:
            batch = db.get(MedicineBatch, payload.batch_id)
            if batch is None:
                raise HTTPException(status.HTTP_404_NOT_FOUND, "Medicine batch not found")
            line = db.scalar(
                select(StockCountLine).where(StockCountLine.count_id == count_id, StockCountLine.batch_id == batch.id)
            )
            if line is None:
                line = StockCountLine(count_id=count_id, batch_id=batch.id, medicine_id=batch.medicine_id)
                db.add(line)
            line.batch_number, line.expiry_date = batch.batch_number, batch.expiry_date
            line.unit_cost, line.expected_quantity = batch.purchase_price, batch.quantity
        else:
            medicine = db.get(Medicine, payload.medicine_id) if payload.medicine_id else None
            if medicine is None or payload.expiry_date is None:
                raise HTTPException(status.HTTP_400_BAD_REQUEST, "A new batch needs a medicine and an expiry date")
            number = (payload.batch_number or "").strip() or None
            line = db.scalar(
                select(StockCountLine).where(
                    StockCountLine.count_id == count_id,
                    StockCountLine.batch_id.is_(None),
                    StockCountLine.medicine_id == medicine.id,
                    StockCountLine.expiry_date == payload.expiry_date,
                    StockCountLine.batch_number.is_not_distinct_from(number),
                )
            )
            cost = payload.unit_cost
            if cost is None:
                # What the newest batch cost, or the price list when there is no batch yet
                cost = db.scalar(
                    select(MedicineBatch.purchase_price)
                    .where(MedicineBatch.medicine_id == medicine.id)
                    .order_by(MedicineBatch.created_at.desc())
                    .limit(1)
                )
            if cost is None:
                base = next((u for u in medicine.package_units if u.is_base_unit), None)
                cost = base.purchase_price if base else medicine.purchase_price
            if line is None:
                line = StockCountLine(
                    count_id=count_id, medicine_id=medicine.id, batch_number=number,
                    expiry_date=payload.expiry_date, expected_quantity=0,
                )
                db.add(line)
            line.unit_cost = unit_cost(cost)
        line.counted_quantity, line.counted_by = payload.counted_quantity, user.id
        line.updated_at = datetime.now(timezone.utc)
        db.flush()
    return _line(line)


@router.delete("/{count_id}/lines/{line_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[Depends(counter)])
def remove_line(count_id: uuid.UUID, line_id: uuid.UUID, db: Session = Depends(get_db)):
    with atomic(db):
        _open(db, count_id)
        line = db.get(StockCountLine, line_id)
        if line is None or line.count_id != count_id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Line not found")
        db.delete(line)


@router.post("/{count_id}/cancel", response_model=CountOut)
def cancel_count(count_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(approver)):
    with atomic(db):
        count = _open(db, count_id)
        count.status = CountStatus.CANCELLED
        audit.record(db, user, "stock_count_cancelled", "stock_count", count.id, count.title)
    return _counts(db, StockCount.id == count_id)[0]


@router.post("/{count_id}/post", response_model=CountOut)
def post_count(count_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(approver)):
    """
    Correct the stock by the difference found while counting. Boxes sold since then stay sold:
    the difference is added to today's quantity, it does not replace it. Batches nobody counted
    are left as they are.
    """
    with atomic(db):
        count = _open(db, count_id)
        lines = db.scalars(select(StockCountLine).where(StockCountLine.count_id == count_id)).all()
        if not lines:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Nothing has been counted yet")
        ids = [line.batch_id for line in lines if line.batch_id]
        batches = {
            b.id: b
            for b in db.scalars(
                select(MedicineBatch)
                .where(MedicineBatch.id.in_(ids))
                .order_by(MedicineBatch.id)
                .with_for_update()
                .execution_options(populate_existing=True)
            )
        }
        value = Decimal("0")
        for line in lines:
            change = line.counted_quantity - line.expected_quantity
            if change == 0:
                continue
            batch = batches.get(line.batch_id)
            if batch is None:
                batch = MedicineBatch(
                    medicine_id=line.medicine_id, batch_number=line.batch_number, expiry_date=line.expiry_date,
                    quantity=0, purchase_price=line.unit_cost,
                )
                db.add(batch)
                db.flush()
                line.batch_id = batch.id
            if batch.quantity + change < 0:
                raise HTTPException(
                    status.HTTP_409_CONFLICT,
                    f"Count '{line.medicine.name}' (batch {line.batch_number or '-'}) again: it was sold since it was counted",
                )
            batch.quantity += change
            value += change * dec(line.unit_cost)
            record_movement(
                db, medicine_id=line.medicine_id, batch_id=batch.id, quantity_change=change,
                reason=MovementReason.STOCK_TAKE_CORRECTION, reference_type="stock_count", reference_id=count.id,
                created_by=user.id, notes=count.title,
            )
        count.status, count.posted_by, count.posted_at = CountStatus.POSTED, user.id, datetime.now(timezone.utc)
        audit.record(
            db, user, "stock_count_posted", "stock_count", count.id, count.title,
            after={"lines": len(lines), "value_difference": money(value)},
        )
    return _counts(db, StockCount.id == count_id)[0]
