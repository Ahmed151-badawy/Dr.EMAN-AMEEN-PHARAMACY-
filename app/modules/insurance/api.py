import uuid
from datetime import date, datetime
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.transaction import atomic
from app.modules.audit import service as audit
from app.modules.insurance.models import ClaimStatus, InsuranceClaim, InsuranceCompany
from app.modules.users.models import User, UserRole
from app.modules.users.permissions import get_current_user, require_roles

router = APIRouter(prefix="/insurance", tags=["insurance"])
manager = require_roles(UserRole.ADMIN, UserRole.PHARMACIST)


class CompanyIn(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    is_active: bool = True


class CompanyOut(CompanyIn):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID


class ClaimUpdate(BaseModel):
    status: ClaimStatus
    amount_paid: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    paid_on: date | None = None
    notes: str | None = Field(default=None, max_length=500)


class ClaimOut(BaseModel):
    id: uuid.UUID
    sale_id: uuid.UUID
    sold_at: datetime
    company_id: uuid.UUID
    company_name: str
    member_number: str
    approval_number: str | None
    amount_covered: Decimal
    amount_paid: Decimal
    status: ClaimStatus
    paid_on: date | None
    notes: str | None


def _out(claim: InsuranceClaim) -> ClaimOut:
    return ClaimOut(
        id=claim.id, sale_id=claim.sale_id, sold_at=claim.created_at, company_id=claim.company_id,
        company_name=claim.company.name, member_number=claim.member_number, approval_number=claim.approval_number,
        amount_covered=claim.amount_covered, amount_paid=claim.amount_paid, status=claim.status,
        paid_on=claim.paid_on, notes=claim.notes,
    )


@router.get("/companies", response_model=list[CompanyOut])
def list_companies(active_only: bool = True, db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    stmt = select(InsuranceCompany).order_by(InsuranceCompany.name)
    return db.scalars(stmt.where(InsuranceCompany.is_active) if active_only else stmt).all()


@router.post("/companies", response_model=CompanyOut, status_code=status.HTTP_201_CREATED)
def add_company(payload: CompanyIn, db: Session = Depends(get_db), user: User = Depends(manager)):
    name = payload.name.strip()
    if db.scalar(select(InsuranceCompany.id).where(func.lower(InsuranceCompany.name) == name.lower())):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "An insurance company with this name already exists")
    with atomic(db):
        company = InsuranceCompany(name=name, is_active=payload.is_active)
        db.add(company)
        db.flush()
        audit.record(db, user, "insurer_created", "insurer", company.id, name)
    return company


@router.patch("/companies/{company_id}", response_model=CompanyOut)
def edit_company(company_id: uuid.UUID, payload: CompanyIn, db: Session = Depends(get_db), user: User = Depends(manager)):
    company = db.get(InsuranceCompany, company_id)
    if company is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Insurance company not found")
    with atomic(db):
        before = audit.snapshot(company, "name", "is_active")
        company.name, company.is_active = payload.name.strip(), payload.is_active
        audit.record(db, user, "insurer_updated", "insurer", company.id, company.name, before, audit.snapshot(company, "name", "is_active"))
    return company


@router.get("/claims", response_model=list[ClaimOut], dependencies=[Depends(manager)])
def list_claims(
    claim_status: ClaimStatus | None = Query(None, alias="status"),
    company_id: uuid.UUID | None = None,
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    """Newest first. Claims emptied by a full return are left out."""
    stmt = select(InsuranceClaim).options(joinedload(InsuranceClaim.company)).where(InsuranceClaim.amount_covered > 0)
    if claim_status:
        stmt = stmt.where(InsuranceClaim.status == claim_status)
    if company_id:
        stmt = stmt.where(InsuranceClaim.company_id == company_id)
    return [_out(c) for c in db.scalars(stmt.order_by(InsuranceClaim.created_at.desc()).offset(offset).limit(limit))]


@router.patch("/claims/{claim_id}", response_model=ClaimOut)
def update_claim(claim_id: uuid.UUID, payload: ClaimUpdate, db: Session = Depends(get_db), user: User = Depends(manager)):
    with atomic(db):
        claim = db.scalar(select(InsuranceClaim).where(InsuranceClaim.id == claim_id).with_for_update())
        if claim is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Claim not found")
        fields = ("status", "amount_paid", "paid_on", "notes")
        before = audit.snapshot(claim, *fields)
        paid = payload.status == ClaimStatus.PAID
        answered = payload.status in (ClaimStatus.PAID, ClaimStatus.REJECTED)
        same = payload.status == claim.status  # only a note changed: amount and day stay
        amount = Decimal("0")
        if paid:
            amount = payload.amount_paid if payload.amount_paid is not None else (claim.amount_paid if same else claim.amount_covered)
        if amount > claim.amount_covered:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "The payment is larger than the claim")
        claim.status = payload.status
        claim.amount_paid = amount
        claim.paid_on = (payload.paid_on or (claim.paid_on if same else None) or date.today()) if answered else None
        claim.notes = payload.notes if payload.notes is not None else claim.notes
        audit.record(db, user, "claim_updated", "claim", claim.id, claim.company.name, before, audit.snapshot(claim, *fields))
    return _out(claim)
