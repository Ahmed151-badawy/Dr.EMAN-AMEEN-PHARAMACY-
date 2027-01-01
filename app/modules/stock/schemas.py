import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field

from app.modules.stock.models import MovementReason


class LowStockItem(BaseModel):
    medicine_id: uuid.UUID
    name: str
    current_stock: int
    minimum_stock: int


class ExpiringBatchItem(BaseModel):
    batch_id: uuid.UUID
    medicine_id: uuid.UUID
    medicine_name: str
    batch_number: str | None
    expiry_date: date
    days_left: int
    quantity: int
    severity: str


# Allowed reasons for a manual write-off (subset of MovementReason).
WRITE_OFF_REASONS = {
    MovementReason.EXPIRY_WRITE_OFF,
    MovementReason.DAMAGE_WRITE_OFF,
    MovementReason.MANUAL_ADJUSTMENT,
    MovementReason.STOCK_TAKE_CORRECTION,
}


class WriteOffRequest(BaseModel):
    batch_id: uuid.UUID
    quantity: int = Field(gt=0, description="Units to remove from this batch")
    reason: MovementReason = Field(
        description=(
            "Must be one of: expiry_write_off, damage_write_off, "
            "manual_adjustment, stock_take_correction"
        )
    )
    notes: str | None = Field(default=None, max_length=255)
    client_request_id: uuid.UUID | None = None


class InventoryMovementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    medicine_id: uuid.UUID
    medicine_name: str | None   # resolved by router
    batch_id: uuid.UUID | None
    quantity_change: int
    reason: MovementReason
    reference_type: str | None
    reference_id: uuid.UUID | None
    created_by: uuid.UUID | None
    notes: str | None = None
    created_at: datetime
