import enum
import uuid
from datetime import date
from decimal import Decimal

from sqlalchemy import Boolean, CheckConstraint, Date, ForeignKey, Numeric, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.core.db_types import str_enum
from app.core.mixins import TimestampMixin


class ClaimStatus(str, enum.Enum):
    PENDING = "pending"
    SUBMITTED = "submitted"
    PAID = "paid"
    REJECTED = "rejected"


class InsuranceCompany(Base, TimestampMixin):
    __tablename__ = "insurance_companies"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(150), nullable=False, unique=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class InsuranceClaim(Base, TimestampMixin):
    """The part of a sale that an insurance company owes the pharmacy."""

    __tablename__ = "insurance_claims"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    sale_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("sales.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    company_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("insurance_companies.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    member_number: Mapped[str] = mapped_column(String(100), nullable=False)
    approval_number: Mapped[str | None] = mapped_column(String(100))
    # What is still claimed. Returned goods move from here to returned_amount.
    amount_covered: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    returned_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=0)
    status: Mapped[ClaimStatus] = mapped_column(
        str_enum(ClaimStatus, "insurance_claim_status"), nullable=False, default=ClaimStatus.PENDING, index=True
    )
    amount_paid: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=0)
    # The day the company paid or refused
    paid_on: Mapped[date | None] = mapped_column(Date, index=True)
    notes: Mapped[str | None] = mapped_column(String(500))

    company: Mapped[InsuranceCompany] = relationship()
    sale = relationship("Sale")

    __table_args__ = (
        CheckConstraint("amount_covered >= 0 AND returned_amount >= 0", name="ck_insurance_claim_amounts"),
        CheckConstraint("amount_paid >= 0", name="ck_insurance_claim_paid"),
    )
