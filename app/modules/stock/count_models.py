import enum
import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, Integer, Numeric, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.core.db_types import str_enum
from app.core.mixins import TimestampMixin


class CountStatus(str, enum.Enum):
    OPEN = "open"
    POSTED = "posted"
    CANCELLED = "cancelled"


class StockCount(Base, TimestampMixin):
    """A physical count of the shelves. Nothing changes in stock until it is posted."""

    __tablename__ = "stock_counts"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    status: Mapped[CountStatus] = mapped_column(
        str_enum(CountStatus, "stock_count_status"), nullable=False, default=CountStatus.OPEN
    )
    created_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    posted_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    posted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class StockCountLine(Base, TimestampMixin):
    """What was found of one batch. A batch the system did not know is created when posting."""

    __tablename__ = "stock_count_lines"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    count_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("stock_counts.id", ondelete="CASCADE"), nullable=False, index=True
    )
    medicine_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("medicines.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    batch_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("medicine_batches.id", ondelete="RESTRICT"))
    batch_number: Mapped[str | None] = mapped_column(String(100))
    expiry_date: Mapped[date] = mapped_column(Date, nullable=False)
    unit_cost: Mapped[Decimal] = mapped_column(Numeric(14, 6), nullable=False)
    # Base units in the system at the moment of counting, and found on the shelf
    expected_quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    counted_quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    counted_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))

    medicine = relationship("Medicine")

    __table_args__ = (
        UniqueConstraint("count_id", "batch_id", name="uq_stock_count_batch"),
        CheckConstraint("counted_quantity >= 0", name="ck_stock_count_nonneg"),
    )
