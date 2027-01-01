import uuid
from datetime import date, timedelta

from fastapi import HTTPException, status
from sqlalchemy import case, select, func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.modules.stock.models import InventoryMovement, MovementReason
from app.modules.catalogue.models import Medicine, MedicineBatch
from app.modules.users.models import User
from app.modules.stock.schemas import WRITE_OFF_REASONS, WriteOffRequest
from app.modules.audit import service as audit


def not_expired():
    """
    SQL condition for batches that may still be sold. A batch can be sold up to and
    including its expiry date; the EXPIRED notification uses the same boundary.
    """
    return MedicineBatch.expiry_date >= date.today()


def sellable_quantity():
    """SQL sum of the units that may still be sold (0 when there are none)."""
    return func.coalesce(func.sum(case((not_expired(), MedicineBatch.quantity), else_=0)), 0)


def get_stock_levels(db: Session, medicine_ids=None) -> dict[uuid.UUID, tuple[int, int]]:
    """
    (everything on the shelf, what may still be sold) per medicine, in one query.
    Medicines without any batch are not in the result: use `.get(id, (0, 0))`.
    """
    stmt = select(
        MedicineBatch.medicine_id, func.coalesce(func.sum(MedicineBatch.quantity), 0), sellable_quantity()
    ).group_by(MedicineBatch.medicine_id)
    if medicine_ids is not None:
        stmt = stmt.where(MedicineBatch.medicine_id.in_(list(medicine_ids)))
    return {medicine_id: (int(total), int(sellable)) for medicine_id, total, sellable in db.execute(stmt)}


def get_sellable_stock(db: Session, medicine_id: uuid.UUID) -> int:
    """Units that can still be sold: all batches that have not expired."""
    return get_stock_levels(db, [medicine_id]).get(medicine_id, (0, 0))[1]


def get_fefo_batches(db: Session, medicine_id: uuid.UUID) -> list[MedicineBatch]:
    """
    Batches that can be sold, ordered First-Expiry-First-Out: the batch
    expiring soonest comes first. This is the order dispensing should always
    follow so we don't end up with unsold near-expired stock while newer
    batches get sold first. Expired batches are left out: they have to be
    written off, never dispensed.
    """
    return list(
        db.scalars(
            select(MedicineBatch)
            .where(MedicineBatch.medicine_id == medicine_id, MedicineBatch.quantity > 0, not_expired())
            .order_by(MedicineBatch.expiry_date.asc())
        )
    )


def record_movement(
    db: Session,
    *,
    medicine_id: uuid.UUID,
    batch_id: uuid.UUID | None,
    quantity_change: int,
    reason: MovementReason,
    reference_type: str | None = None,
    reference_id: uuid.UUID | None = None,
    created_by: uuid.UUID | None = None,
    notes: str | None = None,
    client_request_id: uuid.UUID | None = None,
) -> InventoryMovement:
    """
    Append-only write to the inventory ledger. Callers are responsible for
    also updating MedicineBatch.quantity in the same transaction — this
    function only records *why* it changed, it doesn't apply the change
    itself, so it can be called for both increases and decreases uniformly.
    """
    movement = InventoryMovement(
        medicine_id=medicine_id,
        batch_id=batch_id,
        quantity_change=quantity_change,
        reason=reason,
        reference_type=reference_type,
        reference_id=reference_id,
        created_by=created_by,
        notes=notes,
        client_request_id=client_request_id,
    )
    db.add(movement)
    return movement


def get_low_stock_medicines(db: Session) -> list[dict]:
    """
    Rule-based (non-AI) low stock check: sellable stock (expired batches do not
    count) vs. the medicine's minimum_stock. This must keep working even if the
    AI forecasting service (Phase 7) is unavailable.
    """
    stock = (
        select(MedicineBatch.medicine_id, sellable_quantity().label("quantity"))
        .group_by(MedicineBatch.medicine_id)
        .subquery()
    )
    available = func.coalesce(stock.c.quantity, 0)
    rows = db.execute(
        select(Medicine.id, Medicine.name, available, Medicine.minimum_stock)
        .outerjoin(stock, stock.c.medicine_id == Medicine.id)
        .where(Medicine.is_active.is_(True), available <= Medicine.minimum_stock)
        .order_by(Medicine.name)
    )
    return [
        {"medicine_id": i, "name": name, "current_stock": int(quantity), "minimum_stock": minimum}
        for i, name, quantity, minimum in rows
    ]


def get_expiring_batches(db: Session, within_days: int | None = None) -> list[dict]:
    """
    Rule-based expiry check: batches expiring within `within_days` (defaults
    to settings.EXPIRY_WARNING_DAYS). Flags severity as "critical" inside
    settings.EXPIRY_CRITICAL_DAYS, "warning" otherwise.
    """
    horizon = within_days if within_days is not None else settings.EXPIRY_WARNING_DAYS
    cutoff = date.today() + timedelta(days=horizon)

    rows = db.execute(
        select(MedicineBatch, Medicine.name)
        .join(Medicine, Medicine.id == MedicineBatch.medicine_id)
        .where(MedicineBatch.quantity > 0, MedicineBatch.expiry_date <= cutoff)
        .order_by(MedicineBatch.expiry_date.asc())
    ).all()

    results = []
    for batch, medicine_name in rows:
        days_left = (batch.expiry_date - date.today()).days
        severity = "critical" if days_left <= settings.EXPIRY_CRITICAL_DAYS else "warning"
        results.append(
            {
                "batch_id": batch.id,
                "medicine_id": batch.medicine_id,
                "medicine_name": medicine_name,
                "batch_number": batch.batch_number,
                "expiry_date": batch.expiry_date,
                "days_left": days_left,
                "quantity": batch.quantity,
                "severity": severity,
            }
        )
    return results


def write_off_stock(db: Session, payload: WriteOffRequest, user: User) -> None:
    """
    Deduct stock from a specific batch for reasons like expiry, damage, or a
    stock-take correction. Writes the appropriate InventoryMovement and
    decrements MedicineBatch.quantity atomically.
    """
    if payload.reason not in WRITE_OFF_REASONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Invalid write-off reason '{payload.reason.value}'. "
                f"Allowed: {[r.value for r in WRITE_OFF_REASONS]}"
            ),
        )

    batch = db.scalar(
        select(MedicineBatch)
        .where(MedicineBatch.id == payload.batch_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if batch is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Medicine batch not found",
        )

    if payload.client_request_id and db.scalar(
        select(InventoryMovement.id).where(
            InventoryMovement.client_request_id == payload.client_request_id, InventoryMovement.batch_id == batch.id
        )
    ):
        return

    if batch.quantity < payload.quantity:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Insufficient stock: requested to write off {payload.quantity} "
                f"but batch only has {batch.quantity} units"
            ),
        )

    audit.record(
        db, user, "stock_written_off", "batch", batch.id, f"{batch.medicine.name} / {batch.batch_number or '-'}",
        after={"quantity": payload.quantity, "was": batch.quantity, "reason": payload.reason, "notes": payload.notes},
    )
    batch.quantity -= payload.quantity

    record_movement(
        db,
        medicine_id=batch.medicine_id,
        batch_id=batch.id,
        quantity_change=-payload.quantity,
        reason=payload.reason,
        reference_type="write_off",
        reference_id=None,
        created_by=user.id,
        notes=payload.notes,
        client_request_id=payload.client_request_id,
    )

    db.commit()
