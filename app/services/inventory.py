import uuid
from datetime import date, timedelta

from sqlalchemy import case, select, func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.inventory_movement import InventoryMovement, MovementReason
from app.models.medicine import Medicine, MedicineBatch


def not_expired():
    """
    SQL condition for batches that may still be sold. A batch can be sold up to and
    including its expiry date; the EXPIRED notification uses the same boundary.
    """
    return MedicineBatch.expiry_date >= date.today()


def sellable_quantity():
    """SQL sum of the units that may still be sold (0 when there are none)."""
    return func.coalesce(func.sum(case((not_expired(), MedicineBatch.quantity), else_=0)), 0)


def get_total_stock(db: Session, medicine_id: uuid.UUID) -> int:
    """
    Everything on the shelf, expired batches included. Use get_sellable_stock for
    anything that asks how much is available.
    """
    total = db.scalar(
        select(func.coalesce(func.sum(MedicineBatch.quantity), 0)).where(
            MedicineBatch.medicine_id == medicine_id
        )
    )
    return int(total or 0)


def get_sellable_stock(db: Session, medicine_id: uuid.UUID) -> int:
    """Units that can still be sold: all batches that have not expired."""
    return int(db.scalar(select(sellable_quantity()).where(MedicineBatch.medicine_id == medicine_id)) or 0)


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
    )
    db.add(movement)
    return movement


def get_low_stock_medicines(db: Session) -> list[dict]:
    """
    Rule-based (non-AI) low stock check: sellable stock (expired batches do not
    count) vs. the medicine's minimum_stock. This must keep working even if the
    AI forecasting service (Phase 7) is unavailable.
    """
    medicines = db.scalars(select(Medicine).where(Medicine.is_active.is_(True))).all()
    results = []
    for med in medicines:
        available = get_sellable_stock(db, med.id)
        if available <= med.minimum_stock:
            results.append(
                {
                    "medicine_id": med.id,
                    "name": med.name,
                    "current_stock": available,
                    "minimum_stock": med.minimum_stock,
                }
            )
    return results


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
