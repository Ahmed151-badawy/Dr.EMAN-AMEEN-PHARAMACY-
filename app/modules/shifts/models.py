import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Numeric, String, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.core.mixins import TimestampMixin


class CashShift(Base, TimestampMixin):
    """One person's turn at a cash drawer. `created_at` is when it was opened."""

    __tablename__ = "cash_shifts"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    opening_cash: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    closed_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    # Fixed when the shift is closed
    expected_cash: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    counted_cash: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    notes: Mapped[str | None] = mapped_column(String(500))

    user = relationship("User", foreign_keys=[user_id])
    movements: Mapped[list["CashMovement"]] = relationship(order_by="CashMovement.created_at")

    __table_args__ = (
        CheckConstraint("opening_cash >= 0", name="ck_cash_shift_opening_nonneg"),
        Index("uq_cash_shift_one_open_per_user", "user_id", unique=True, postgresql_where=text("closed_at IS NULL")),
    )


class CashMovement(Base, TimestampMixin):
    """Cash put into (positive) or taken out of (negative) the drawer for anything but a sale."""

    __tablename__ = "cash_movements"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    shift_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("cash_shifts.id", ondelete="CASCADE"), nullable=False, index=True
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    reason: Mapped[str] = mapped_column(String(255), nullable=False)
    client_request_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), unique=True)

    __table_args__ = (CheckConstraint("amount <> 0", name="ck_cash_movement_nonzero"),)
