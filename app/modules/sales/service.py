import uuid
from datetime import date
from dataclasses import dataclass
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.customers.models import Customer
from app.modules.credit.models import (
    CreditStatus,
    CreditTransactionType,
    CustomerCreditTransaction,
)
from app.core.money import ZERO, dec, money
from app.core.transaction import atomic
from app.modules.stock.models import MovementReason
from app.modules.catalogue.models import Medicine, MedicineBatch, MedicinePackageUnit
from app.modules.sales.models import PaymentMethod, Sale, SaleItem, SaleReturn, SaleStatus
from app.modules.users.models import User
from app.modules.sales.schemas import SaleCreate, SaleReturnCreate
from app.modules.sales.policy import check_discount, check_prescription
from app.modules.audit import service as audit
from app.modules.insurance.models import ClaimStatus, InsuranceClaim, InsuranceCompany
from app.modules.shifts import service as shifts
from app.modules.shifts.models import CashShift
from app.modules.credit.service import calculate_customer_balance
from app.modules.stock.service import record_movement
from app.modules.sales.controlled_policy import get_schedule_policy, validate_controlled_sale_compliance


@dataclass
class _Allocation:
    medicine: Medicine
    batch: MedicineBatch
    package_unit: MedicinePackageUnit | None
    unit_name: str
    conversion_factor: Decimal
    quantity: int
    base_quantity: int
    unit_price: Decimal
    total_price: Decimal


def _lock_batches(db: Session, medicine_ids: set[uuid.UUID]) -> dict[uuid.UUID, list[MedicineBatch]]:
    """
    Lock every batch the sale may touch, always in the same order, so two tills can neither
    sell the same box nor block each other. Batches are returned first-expiry-first-out.
    """
    rows = db.scalars(
        select(MedicineBatch)
        .where(MedicineBatch.medicine_id.in_(medicine_ids), MedicineBatch.quantity > 0)
        .order_by(MedicineBatch.id)
        .with_for_update()
        .execution_options(populate_existing=True)
    ).all()
    batches: dict[uuid.UUID, list[MedicineBatch]] = {m: [] for m in medicine_ids}
    for batch in sorted(rows, key=lambda b: (b.expiry_date, b.created_at, b.id)):
        batches[batch.medicine_id].append(batch)
    return batches


def _allocate_fefo_item(
    db: Session,
    medicine_id: uuid.UUID,
    quantity: int,
    package_unit_id: uuid.UUID | None,
    batches: list[MedicineBatch],
    remaining: dict[uuid.UUID, int],
) -> list[_Allocation]:
    """
    Reserve stock for one cart line from the locked `batches`. `remaining` holds what earlier
    lines of the same sale have left in each batch. Expired batches are never used.

    A batch that covers whole packages is recorded in packages. When a package has to be made up
    from two batches, its parts are recorded in base units ("10 tablets" and "20 tablets"), so the
    recorded quantities always add up to what was sold.
    """
    medicine = db.get(Medicine, medicine_id)
    if medicine is None or not medicine.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Medicine {medicine_id} not found or inactive",
        )

    package_unit: MedicinePackageUnit | None = None
    if package_unit_id is not None:
        package_unit = db.get(MedicinePackageUnit, package_unit_id)
        if package_unit is None or package_unit.medicine_id != medicine_id or not package_unit.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid or inactive packaging unit for medicine '{medicine.name}'",
            )
        if not package_unit.allow_selling:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Packaging unit '{package_unit.unit_name_en}' is not configured for retail selling",
            )
        conversion_factor = Decimal(str(package_unit.conversion_factor))
        unit_price = Decimal(str(package_unit.selling_price))
        unit_name = package_unit.unit_name_en
    else:
        # Default unit resolution
        default_unit = next(
            (u for u in medicine.package_units if u.is_default_dispense and u.is_active and u.allow_selling),
            None,
        )
        if default_unit is None:
            default_unit = next(
                (u for u in medicine.package_units if u.is_base_unit and u.is_active and u.allow_selling),
                None,
            )
        if default_unit is not None:
            package_unit = default_unit
            conversion_factor = Decimal(str(default_unit.conversion_factor))
            unit_price = Decimal(str(default_unit.selling_price))
            unit_name = default_unit.unit_name_en
        else:
            conversion_factor = Decimal("1.0")
            unit_price = Decimal(str(medicine.selling_price))
            unit_name = medicine.base_unit_name or "Unit"

    raw_base_quantity = Decimal(str(quantity)) * conversion_factor
    if raw_base_quantity <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Quantity requested must result in at least 1 base unit",
        )
    if raw_base_quantity != Decimal(int(raw_base_quantity)):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Unsupported fractional base quantity: {quantity} x {conversion_factor} = {raw_base_quantity}. "
                "Sales must result in a whole number of base inventory units to prevent stock under-deduction."
            ),
        )
    base_quantity_needed = int(raw_base_quantity)

    today = date.today()
    sellable = [b for b in batches if b.expiry_date >= today]
    available = sum(remaining[b.id] for b in sellable)
    if available < base_quantity_needed:
        detail = (
            f"Insufficient stock for '{medicine.name}': requested {quantity} {unit_name} "
            f"({base_quantity_needed} base units), only {available} base units available"
        )
        # The cashier may be looking at boxes that are on the shelf but may not be sold
        expired = sum(b.quantity for b in batches if b.expiry_date < today)
        if expired > 0:
            detail += f". {expired} expired base units cannot be sold and must be written off"
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=detail)

    line_total = money(quantity * unit_price)
    factor = int(conversion_factor)
    allocations: list[_Allocation] = []
    taken, charged = 0, ZERO
    for batch in sellable:
        take = min(remaining[batch.id], base_quantity_needed - taken)
        if take <= 0:
            continue
        remaining[batch.id] -= take
        taken += take
        # Price of everything taken so far minus what is already charged: never off by a piastre
        price = money(line_total * taken / base_quantity_needed) - charged
        charged += price
        whole = take % factor == 0
        allocations.append(
            _Allocation(
                medicine=medicine,
                batch=batch,
                package_unit=package_unit if whole else None,
                unit_name=unit_name if whole else (medicine.base_unit_name or "Unit"),
                conversion_factor=conversion_factor if whole else Decimal("1"),
                quantity=take // factor if whole else take,
                base_quantity=take,
                unit_price=unit_price if whole else money(unit_price / conversion_factor),
                total_price=price,
            )
        )
        if taken == base_quantity_needed:
            break
    return allocations


def _asks_for_prescription(medicine: Medicine) -> bool:
    """The rules for its controlled schedule already demand a prescription number."""
    policy = get_schedule_policy(medicine.controlled_schedule) if medicine.is_controlled else None
    return policy is not None and policy.requires_prescription_ref


def _already_done(db: Session, model, request_id: uuid.UUID | None, user_id: uuid.UUID, owner_column):
    """The record made by an earlier copy of the same request, if there is one."""
    if request_id is None:
        return None
    found = db.scalar(select(model).where(model.client_request_id == request_id))
    if found is not None and getattr(found, owner_column) != user_id:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This request id was already used")
    return found


def create_sale(db: Session, payload: SaleCreate, cashier: User, approver: User | None = None) -> Sale:
    """Checkout. Sending the same client_request_id again returns the first sale."""
    user_id = cashier.id
    done = _already_done(db, Sale, payload.client_request_id, user_id, "user_id")
    if done is not None:
        return done
    try:
        with atomic(db):
            sale = _create_sale(db, payload, cashier, approver)
    except IntegrityError:
        # The same request arrived twice at the same moment and the other copy was saved first
        done = _already_done(db, Sale, payload.client_request_id, user_id, "user_id")
        if done is None:
            raise
        return done
    db.refresh(sale)
    return sale


def _create_sale(db: Session, payload: SaleCreate, cashier: User, approver: User | None) -> Sale:
    customer: Customer | None = None
    current_credit_balance: Decimal = Decimal("0.00")

    if payload.payment_method == PaymentMethod.CREDIT:
        if payload.customer_id is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Customer is required for credit sales. Walk-in customers cannot purchase on credit.",
            )

        customer = db.scalar(
            select(Customer).where(Customer.id == payload.customer_id).with_for_update()
        )
        if customer is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found"
            )

        if customer.credit_status != CreditStatus.ACTIVE:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Customer credit account is {customer.credit_status.value}. Active credit account is required.",
            )

        current_credit_balance = calculate_customer_balance(db, customer.id)
    elif payload.customer_id is not None:
        # Before the stock, as credit sales do: a fixed order means two sales cannot block each other
        known = db.scalar(
            select(Customer.id).where(Customer.id == payload.customer_id).with_for_update(read=True, key_share=True)
        )
        if known is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found"
            )

    # Pass 1: lock the stock, then reserve it line by line
    batches = _lock_batches(db, {item.medicine_id for item in payload.items})
    remaining = {b.id: b.quantity for rows in batches.values() for b in rows}
    all_allocations: list[_Allocation] = []
    for item in payload.items:
        all_allocations.extend(
            _allocate_fefo_item(
                db, item.medicine_id, item.quantity, item.package_unit_id, batches[item.medicine_id], remaining
            )
        )

    subtotal = sum((a.total_price for a in all_allocations), Decimal("0.00"))
    if payload.discount > subtotal:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Discount cannot exceed the sale subtotal",
        )
    check_discount(subtotal, payload.discount, cashier, approver)
    check_prescription(
        [a.medicine.name for a in all_allocations if a.medicine.requires_prescription and not _asks_for_prescription(a.medicine)],
        payload.prescription_confirmed,
        payload.prescription_reference,
    )
    total_amount = subtotal - payload.discount

    # For credit sales, validate credit limit against authoritative balance
    if payload.payment_method == PaymentMethod.CREDIT and customer is not None:
        if current_credit_balance + total_amount > customer.credit_limit:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Credit limit exceeded: current debt ({current_credit_balance}) + "
                    f"new sale ({total_amount}) exceeds credit limit ({customer.credit_limit})"
                ),
            )

    has_controlled_meds = any(bool(alloc.medicine.is_controlled) for alloc in all_allocations)
    if has_controlled_meds:
        controlled_schedules = [
            str(alloc.medicine.controlled_schedule)
            for alloc in all_allocations
            if alloc.medicine.is_controlled and alloc.medicine.controlled_schedule
        ]
        validate_controlled_sale_compliance(
            schedules=controlled_schedules,
            purchaser_name=payload.purchaser_name,
            purchaser_id_number=payload.purchaser_id_number,
            purchaser_phone=payload.purchaser_phone,
            prescription_reference=payload.prescription_reference,
            doctor_name=payload.doctor_name,
            has_customer=bool(payload.customer_id),
        )

    if (payload.payment_method == PaymentMethod.INSURANCE) != (payload.insurance is not None):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "An insurance sale needs the insurance company and member number")
    if payload.insurance:
        company = db.get(InsuranceCompany, payload.insurance.company_id)
        if company is None or not company.is_active:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Insurance company not found")
        if payload.insurance.covered_amount > total_amount:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "The insurance cannot cover more than the total")

    shift = shifts.shift_for_cash(db, cashier)

    sale = Sale(
        shift_id=shift.id if shift else None,
        customer_id=payload.customer_id,
        user_id=cashier.id,
        total_amount=total_amount,
        discount=payload.discount,
        payment_method=payload.payment_method,
        status=SaleStatus.COMPLETED,
        has_controlled_medicine=has_controlled_meds,
        purchaser_name=payload.purchaser_name,
        purchaser_id_number=payload.purchaser_id_number,
        purchaser_phone=payload.purchaser_phone,
        prescription_reference=payload.prescription_reference,
        doctor_name=payload.doctor_name,
        doctor_license=payload.doctor_license,
        prescription_date=payload.prescription_date,
        client_request_id=payload.client_request_id,
    )
    db.add(sale)
    db.flush()

    if payload.insurance:
        db.add(
            InsuranceClaim(
                sale_id=sale.id,
                company_id=payload.insurance.company_id,
                member_number=payload.insurance.member_number.strip(),
                approval_number=payload.insurance.approval_number,
                amount_covered=payload.insurance.covered_amount,
            )
        )
    if payload.discount > 0:
        audit.record(
            db, cashier, "discount_given", "sale", sale.id, f"#{str(sale.id)[:8]}",
            after={"subtotal": subtotal, "discount": payload.discount, "approved_by": approver.full_name if approver else None},
        )

    # Pass 2: persist sale items with authoritative unit snapshot and deduct base inventory
    for alloc in all_allocations:
        sale_item = SaleItem(
            sale_id=sale.id,
            medicine_id=alloc.medicine.id,
            batch_id=alloc.batch.id,
            package_unit_id=alloc.package_unit.id if alloc.package_unit else None,
            unit_name=alloc.unit_name,
            conversion_factor=alloc.conversion_factor,
            base_quantity=alloc.base_quantity,
            quantity=alloc.quantity,
            unit_price=alloc.unit_price,
            total_price=alloc.total_price,
            unit_cost=alloc.batch.purchase_price,
            medicine_name_snapshot=alloc.medicine.name,
            classification_snapshot="controlled" if alloc.medicine.is_controlled else "ordinary",
            controlled_schedule_snapshot=alloc.medicine.controlled_schedule if alloc.medicine.is_controlled else None,
            batch_number_snapshot=alloc.batch.batch_number,
        )
        db.add(sale_item)

        # Base inventory deduction
        alloc.batch.quantity -= alloc.base_quantity

        record_movement(
            db,
            medicine_id=alloc.medicine.id,
            batch_id=alloc.batch.id,
            quantity_change=-alloc.base_quantity,
            reason=MovementReason.SALE,
            reference_type="sale",
            reference_id=sale.id,
            created_by=cashier.id,
        )

    # Append to Customer Credit Ledger if CREDIT sale
    if payload.payment_method == PaymentMethod.CREDIT and customer is not None:
        new_credit_balance = current_credit_balance + total_amount
        credit_tx = CustomerCreditTransaction(
            customer_id=customer.id,
            transaction_type=CreditTransactionType.CREDIT_SALE,
            amount=total_amount,
            balance_after=new_credit_balance,
            sale_id=sale.id,
            notes=f"Credit sale #{str(sale.id)[:8]}",
            created_by=cashier.id,
        )
        db.add(credit_tx)

    return sale


def _create_return(db: Session, payload: SaleReturnCreate, user: User) -> SaleReturn:
    sale_id = db.scalar(select(SaleItem.sale_id).where(SaleItem.id == payload.sale_item_id))
    if sale_id is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Sale item not found")
    # Locking the sale makes returns of the same invoice wait for each other
    sale = db.scalar(
        select(Sale).where(Sale.id == sale_id).with_for_update().execution_options(populate_existing=True)
    )
    if sale.status == SaleStatus.VOID:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This sale was cancelled")
    if sale.customer_id is not None:
        # Same order as a new sale: the customer before the stock
        db.scalar(select(Customer.id).where(Customer.id == sale.customer_id).with_for_update())
    item = next(i for i in sale.items if i.id == payload.sale_item_id)

    previous = db.scalars(
        select(SaleReturn).join(SaleItem, SaleItem.id == SaleReturn.sale_item_id).where(SaleItem.sale_id == sale.id)
    ).all()
    mine = [r for r in previous if r.sale_item_id == item.id]
    returned = sum(r.quantity for r in mine)
    if payload.quantity > item.quantity - returned:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Cannot return {payload.quantity} units — only "
                f"{item.quantity - returned} of this line item remain un-returned"
            ),
        )

    # Work from running totals, so several part returns add up exactly to the whole line
    now_returned = returned + payload.quantity
    base_units = max(0, item.base_quantity * now_returned // item.quantity - sum(r.base_quantity for r in mine))
    sale_total = dec(sale.total_amount)
    refunded = sum((dec(r.refund_amount) for r in previous), ZERO)
    everything_back = sum(r.quantity for r in previous) + payload.quantity == sum(i.quantity for i in sale.items)
    if everything_back:
        refund = sale_total - refunded
    else:
        subtotal = sum((dec(i.total_price) for i in sale.items), ZERO)
        paid = dec(item.total_price) * sale_total / subtotal if subtotal else ZERO
        refund = money(paid * now_returned / item.quantity) - sum((dec(r.refund_amount) for r in mine), ZERO)
    refund = min(max(refund, ZERO), max(sale_total - refunded, ZERO))

    claim = db.scalar(select(InsuranceClaim).where(InsuranceClaim.sale_id == sale.id).with_for_update())
    insurer_part = ZERO
    if claim is not None:
        if claim.status not in (ClaimStatus.PENDING, ClaimStatus.REJECTED):
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "The claim for this sale was already sent to the insurance company. Settle it with them first.",
            )
        covered = claim.amount_covered + claim.returned_amount
        insurer_part = claim.amount_covered if everything_back else min(money(refund * covered / sale_total), claim.amount_covered)
        claim.amount_covered -= insurer_part
        claim.returned_amount += insurer_part
    gives_cash = sale.payment_method in (PaymentMethod.CASH, PaymentMethod.INSURANCE) and refund > insurer_part
    shift = shifts.shift_for_cash(db, user) if gives_cash else shifts.open_shift_of(db, user)

    sale_return = SaleReturn(
        insurer_part=insurer_part,
        shift_id=shift.id if shift else None,
        sale_item_id=item.id,
        quantity=payload.quantity,
        base_quantity=base_units,
        refund_amount=refund,
        reason=payload.reason,
        restocked=payload.restock,
        client_request_id=payload.client_request_id,
        created_by=user.id,
    )
    db.add(sale_return)
    db.flush()

    if payload.restock and base_units:
        batch = db.scalar(
            select(MedicineBatch)
            .where(MedicineBatch.id == item.batch_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        batch.quantity += base_units
        record_movement(
            db,
            medicine_id=item.medicine_id,
            batch_id=item.batch_id,
            quantity_change=base_units,
            reason=MovementReason.SALE_RETURN,
            reference_type="sale_return",
            reference_id=sale_return.id,
            created_by=user.id,
        )

    audit.record(
        db, user, "sale_returned", "sale", sale.id, f"#{str(sale.id)[:8]}",
        after={"item": item.medicine_name_snapshot, "quantity": payload.quantity, "refund": refund, "restocked": payload.restock, "reason": payload.reason},
    )
    sale.status = SaleStatus.RETURNED if everything_back else SaleStatus.PARTIALLY_RETURNED

    if sale.payment_method == PaymentMethod.CREDIT and sale.customer_id is not None and refund > 0:
        # Below zero means the pharmacy owes the customer, who had already paid
        balance = calculate_customer_balance(db, sale.customer_id) - refund
        db.add(
            CustomerCreditTransaction(
                customer_id=sale.customer_id,
                transaction_type=CreditTransactionType.RETURN,
                amount=refund,
                balance_after=balance,
                sale_id=sale.id,
                return_id=sale_return.id,
                notes=f"Credit return for sale #{str(sale.id)[:8]} ({payload.quantity} {item.unit_name or 'unit'}(s))",
                created_by=user.id,
            )
        )
    return sale_return


def create_return(db: Session, payload: SaleReturnCreate, user: User) -> SaleReturn:
    """Take back all or part of one sale line. The refund is what the customer really paid for it."""
    user_id = user.id
    done = _already_done(db, SaleReturn, payload.client_request_id, user_id, "created_by")
    if done is not None:
        return done
    try:
        with atomic(db):
            sale_return = _create_return(db, payload, user)
    except IntegrityError:
        done = _already_done(db, SaleReturn, payload.client_request_id, user_id, "created_by")
        if done is None:
            raise
        return done
    db.refresh(sale_return)
    return sale_return


def void_sale(db: Session, sale_id: uuid.UUID, reason: str, user: User) -> Sale:
    """
    Cancel a sale made by mistake today: stock, debt and insurance claim go back to what they were
    and the sale leaves every total. Anything later than that is a return.
    """
    with atomic(db):
        sale = db.scalar(
            select(Sale).where(Sale.id == sale_id).with_for_update().execution_options(populate_existing=True)
        )
        if sale is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Sale not found")
        if sale.status != SaleStatus.COMPLETED:
            raise HTTPException(status.HTTP_409_CONFLICT, "Only a sale without returns can be cancelled")
        if db.scalar(select(func.date(Sale.created_at) != func.current_date()).where(Sale.id == sale_id)):
            raise HTTPException(status.HTTP_409_CONFLICT, "Only today's sales can be cancelled. Use a return instead.")
        if sale.shift_id:
            shift = db.get(CashShift, sale.shift_id, with_for_update={"read": True}, populate_existing=True)
            if shift.closed_at is not None:
                raise HTTPException(status.HTTP_409_CONFLICT, "The shift of this sale is closed. Use a return instead.")

        if sale.customer_id is not None:
            db.scalar(select(Customer.id).where(Customer.id == sale.customer_id).with_for_update())
        batch_ids = {i.batch_id for i in sale.items}
        batches = {
            b.id: b
            for b in db.scalars(
                select(MedicineBatch)
                .where(MedicineBatch.id.in_(batch_ids))
                .order_by(MedicineBatch.id)
                .with_for_update()
                .execution_options(populate_existing=True)
            )
        }
        for item in sale.items:
            batches[item.batch_id].quantity += item.base_quantity
            record_movement(
                db,
                medicine_id=item.medicine_id,
                batch_id=item.batch_id,
                quantity_change=item.base_quantity,
                reason=MovementReason.SALE_RETURN,
                reference_type="sale_void",
                reference_id=sale.id,
                created_by=user.id,
                notes=reason,
            )
        if sale.payment_method == PaymentMethod.CREDIT and sale.customer_id and sale.total_amount > 0:
            db.add(
                CustomerCreditTransaction(
                    customer_id=sale.customer_id,
                    transaction_type=CreditTransactionType.RETURN,
                    amount=sale.total_amount,
                    balance_after=calculate_customer_balance(db, sale.customer_id) - sale.total_amount,
                    sale_id=sale.id,
                    notes=f"Cancelled sale #{str(sale.id)[:8]}",
                    created_by=user.id,
                )
            )
        claim = db.scalar(select(InsuranceClaim).where(InsuranceClaim.sale_id == sale.id).with_for_update())
        if claim is not None:
            if claim.status != ClaimStatus.PENDING:
                raise HTTPException(status.HTTP_409_CONFLICT, "The insurance claim of this sale was already sent")
            claim.returned_amount, claim.amount_covered = claim.amount_covered, ZERO
        sale.status, sale.voided_by, sale.void_reason = SaleStatus.VOID, user.id, reason
        audit.record(
            db, user, "sale_cancelled", "sale", sale.id, f"#{str(sale.id)[:8]}",
            after={"total": sale.total_amount, "reason": reason},
        )
    return sale
