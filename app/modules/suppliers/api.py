import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, or_
from sqlalchemy.orm import Session

from app.modules.users.permissions import get_current_user, require_roles
from app.core.search import matches
from app.core.database import get_db
from app.modules.audit import service as audit
from app.modules.suppliers.models import Supplier
from app.modules.suppliers.balances import SupplierBalance, SupplierStatement, list_balances, list_open_orders
from app.modules.users.models import User, UserRole
from app.modules.suppliers.schemas import SupplierCreate, SupplierOut, SupplierUpdate

router = APIRouter(prefix="/suppliers", tags=["suppliers"])

# Cashiers don't manage supplier records; everyone who can manage inventory can.
CAN_MANAGE = (UserRole.ADMIN, UserRole.PHARMACIST, UserRole.INVENTORY_MANAGER)


def _get_supplier_or_404(db: Session, supplier_id: uuid.UUID) -> Supplier:
    supplier = db.get(Supplier, supplier_id)
    if supplier is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")
    return supplier


@router.post(
    "",
    response_model=SupplierOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_roles(*CAN_MANAGE))],
)
def create_supplier(payload: SupplierCreate, db: Session = Depends(get_db)):
    """Register a new supplier. Name uniqueness is not enforced at the DB
    level (two branches of the same company may be registered), but the
    phone number should be unique when supplied."""
    if payload.phone:
        clash = db.scalar(select(Supplier).where(Supplier.phone == payload.phone))
        if clash is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A supplier with this phone number already exists",
            )

    supplier = Supplier(**payload.model_dump())
    db.add(supplier)
    db.commit()
    db.refresh(supplier)
    return supplier


@router.get("", response_model=list[SupplierOut])
def list_suppliers(
    q: str | None = Query(None, description="Search by name, phone, or contact person"),
    active_only: bool = Query(True, description="Hide deactivated suppliers"),
    limit: int = Query(100, ge=1, le=500, description="Max results returned"),
    offset: int = Query(0, ge=0, description="Offset for pagination"),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
):
    stmt = select(Supplier)
    if active_only:
        stmt = stmt.where(Supplier.is_active.is_(True))
    if q:
        like = f"%{q}%"
        stmt = stmt.where(
            or_(
                matches(Supplier.name, q),
                Supplier.phone.ilike(like),
                Supplier.contact_person.ilike(like),
            )
        )
    stmt = stmt.order_by(Supplier.name).offset(offset).limit(limit)
    return db.scalars(stmt).all()


@router.get("/balances", response_model=list[SupplierBalance], dependencies=[Depends(require_roles(*CAN_MANAGE))])
def supplier_balances(db: Session = Depends(get_db)):
    """What the pharmacy owes each supplier. Goods count when they arrive, not when they are ordered."""
    return list_balances(db)


@router.get("/{supplier_id}/statement", response_model=SupplierStatement, dependencies=[Depends(require_roles(*CAN_MANAGE))])
def supplier_statement(supplier_id: uuid.UUID, db: Session = Depends(get_db)):
    supplier = _get_supplier_or_404(db, supplier_id)
    return SupplierStatement(balance=list_balances(db, supplier.id)[0], orders=list_open_orders(db, supplier.id))


@router.get("/{supplier_id}", response_model=SupplierOut)
def get_supplier(
    supplier_id: uuid.UUID,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
):
    return _get_supplier_or_404(db, supplier_id)


@router.patch(
    "/{supplier_id}",
    response_model=SupplierOut,
    dependencies=[Depends(require_roles(*CAN_MANAGE))],
)
def update_supplier(
    supplier_id: uuid.UUID,
    payload: SupplierUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    supplier = _get_supplier_or_404(db, supplier_id)

    changes = payload.model_dump(exclude_unset=True)

    # Guard duplicate phone when updating.
    if "phone" in changes and changes["phone"]:
        clash = db.scalar(
            select(Supplier).where(
                Supplier.phone == changes["phone"],
                Supplier.id != supplier_id,
            )
        )
        if clash is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Another supplier already uses this phone number",
            )

    if "opening_balance" in changes and current_user.role != UserRole.ADMIN:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only an administrator can set the opening balance")
    before = audit.snapshot(supplier, *changes)
    for field, value in changes.items():
        setattr(supplier, field, value)
    audit.record(db, current_user, "supplier_updated", "supplier", supplier.id, supplier.name, before, audit.snapshot(supplier, *changes))

    db.commit()
    db.refresh(supplier)
    return supplier
