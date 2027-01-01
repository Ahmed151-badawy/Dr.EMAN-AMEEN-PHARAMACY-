import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.modules.purchasing.models import PurchaseStatus


# ---------------------------------------------------------------------------
# Purchase creation
# ---------------------------------------------------------------------------

class PurchaseItemRequest(BaseModel):
    """One line item on a purchase order."""

    medicine_id: uuid.UUID
    quantity: int = Field(gt=0)
    unit_price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    package_unit_id: uuid.UUID | None = None
    batch_number: str | None = None
    expiry_date: date | None = None


class PurchaseCreate(BaseModel):
    supplier_id: uuid.UUID | None = None
    notes: str | None = None
    items: list[PurchaseItemRequest] = Field(min_length=1)


# ---------------------------------------------------------------------------
# Purchase receiving
# ---------------------------------------------------------------------------

class ReceiveItemIn(BaseModel):
    """Per-item detail supplied at receive time."""

    purchase_item_id: uuid.UUID
    expiry_date: date
    batch_number: str | None = Field(default=None, max_length=100)
    # Packages that actually arrived. Left out means everything ordered on this line.
    quantity: int | None = Field(default=None, gt=0)


class ReceivePurchaseIn(BaseModel):
    """Body for POST /purchases/{id}/receive."""

    items: list[ReceiveItemIn] = Field(min_length=1)


# ---------------------------------------------------------------------------
# Output schemas
# ---------------------------------------------------------------------------

class PurchaseItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    purchase_id: uuid.UUID
    medicine_id: uuid.UUID
    medicine_name: str          # resolved by the router/service
    batch_id: uuid.UUID | None  # None until the purchase is received
    package_unit_id: uuid.UUID | None = None
    unit_name: str | None = None
    conversion_factor: Decimal = Decimal("1.0")
    base_quantity: int = 1
    quantity: int
    unit_price: Decimal
    total_price: Decimal


class PurchaseOut(BaseModel):
    """Full purchase response including line items."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    supplier_id: uuid.UUID | None
    supplier_name: str | None   # resolved by router/service
    user_id: uuid.UUID | None
    total_amount: Decimal
    status: PurchaseStatus
    notes: str | None
    created_at: datetime
    updated_at: datetime
    items: list[PurchaseItemOut]


class PurchaseSummary(BaseModel):
    """Lightweight version for list views — no line items."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    supplier_id: uuid.UUID | None
    supplier_name: str | None
    total_amount: Decimal
    status: PurchaseStatus
    created_at: datetime
