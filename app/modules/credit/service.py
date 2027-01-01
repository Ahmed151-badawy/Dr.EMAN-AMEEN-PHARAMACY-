import uuid
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import select, func, case, or_
from sqlalchemy.orm import Session

from app.core.money import ZERO, money
from app.modules.credit.models import (
    CreditStatus,
    CreditTransactionType,
    CustomerCreditTransaction,
    CustomerPayment,
    CustomerPaymentMethod,
)
from app.modules.customers.models import Customer
from app.modules.users.models import User
from app.core.transaction import atomic
from app.modules.audit import service as audit
from app.modules.credit.schemas import (
    CustomerCreditAccountOut,
    CustomerCreditAccountUpdate,
    CustomerPaymentCreate,
    CustomerReceivableOut,
)


# Sales and adjustments add to the debt; payments and returns reduce it
_DEBT = func.coalesce(
    func.sum(
        case(
            (
                CustomerCreditTransaction.transaction_type.in_(
                    [CreditTransactionType.CREDIT_SALE, CreditTransactionType.ADJUSTMENT]
                ),
                CustomerCreditTransaction.amount,
            ),
            else_=-CustomerCreditTransaction.amount,
        )
    ),
    0,
)


def calculate_customer_balance(db: Session, customer_id: uuid.UUID) -> Decimal:
    """What the customer owes, added up from the ledger. Below zero the pharmacy owes the customer."""
    return money(db.scalar(select(_DEBT).where(CustomerCreditTransaction.customer_id == customer_id)))


def calculate_total_receivables(db: Session) -> Decimal:
    return money(db.scalar(select(_DEBT)))


def get_customer_credit_summary(
    db: Session, customer_id: uuid.UUID, lock_customer: bool = False
) -> tuple[Customer, CustomerCreditAccountOut]:
    """
    Retrieves the customer's credit profile and computes their current
    outstanding balance and available credit. If lock_customer is True,
    locks the Customer row using SELECT ... FOR UPDATE.
    """
    stmt = select(Customer).where(Customer.id == customer_id)
    if lock_customer:
        stmt = stmt.with_for_update()

    customer = db.scalar(stmt)
    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found"
        )

    outstanding = calculate_customer_balance(db, customer_id)
    available = max(Decimal("0.00"), customer.credit_limit - outstanding)

    summary = CustomerCreditAccountOut(
        credit_status=customer.credit_status,
        credit_limit=customer.credit_limit,
        payment_terms_days=customer.payment_terms_days,
        outstanding_balance=outstanding,
        available_credit=available,
    )
    return customer, summary


def update_customer_credit_account(
    db: Session,
    customer_id: uuid.UUID,
    payload: CustomerCreditAccountUpdate,
    admin: User,
) -> CustomerCreditAccountOut:
    """
    Admin-only: update credit limit, credit status (active/suspended/disabled),
    and payment terms days.
    """
    customer = db.scalar(
        select(Customer).where(Customer.id == customer_id).with_for_update()
    )
    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found"
        )

    fields = ("credit_status", "credit_limit", "payment_terms_days")
    before = audit.snapshot(customer, *fields)
    if payload.credit_status is not None:
        customer.credit_status = payload.credit_status
    if payload.credit_limit is not None:
        customer.credit_limit = payload.credit_limit
    if "payment_terms_days" in payload.model_fields_set:
        customer.payment_terms_days = payload.payment_terms_days
    audit.record(db, admin, "credit_terms_changed", "customer", customer.id, customer.name, before, audit.snapshot(customer, *fields))

    db.commit()
    db.refresh(customer)

    _, summary = get_customer_credit_summary(db, customer.id)
    return summary


def record_customer_payment(
    db: Session,
    customer_id: uuid.UUID,
    payload: CustomerPaymentCreate,
    cashier: User,
) -> CustomerPayment:
    """
    Record a payment against a customer's outstanding balance:
    1. Row-lock the Customer row to serialize concurrent transactions.
    2. Authoritatively calculate current outstanding balance.
    3. Validate payment amount > 0 and <= outstanding balance.
    4. Persist CustomerPayment and append PAYMENT transaction to ledger atomically.
    """
    if payload.amount <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payment amount must be greater than zero",
        )

    customer = db.scalar(
        select(Customer).where(Customer.id == customer_id).with_for_update()
    )
    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found"
        )

    # Checked after the lock, so a repeated request sees the first one
    if payload.client_request_id is not None:
        done = db.scalar(
            select(CustomerPayment).where(CustomerPayment.client_request_id == payload.client_request_id)
        )
        if done is not None:
            if done.customer_id != customer.id or done.user_id != cashier.id:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT, detail="This request id was already used"
                )
            return done

    current_balance = calculate_customer_balance(db, customer_id)
    if current_balance <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Customer has no outstanding balance to pay",
        )

    if payload.amount > current_balance:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Payment amount ({payload.amount}) exceeds customer's "
                f"current outstanding balance ({current_balance})"
            ),
        )

    from app.modules.shifts import service as shifts  # shifts also reads customer payments

    in_cash = payload.payment_method == CustomerPaymentMethod.CASH
    shift = shifts.shift_for_cash(db, cashier) if in_cash else shifts.open_shift_of(db, cashier)

    # 1. Create Payment record
    payment = CustomerPayment(
        customer_id=customer.id,
        amount=payload.amount,
        payment_method=payload.payment_method,
        notes=payload.notes,
        client_request_id=payload.client_request_id,
        shift_id=shift.id if shift else None,
        user_id=cashier.id,
    )
    db.add(payment)
    db.flush()

    # 2. Append to immutable Credit Ledger
    new_balance = current_balance - payload.amount
    ledger_entry = CustomerCreditTransaction(
        customer_id=customer.id,
        transaction_type=CreditTransactionType.PAYMENT,
        amount=payload.amount,
        balance_after=new_balance,
        payment_id=payment.id,
        notes=payload.notes,
        created_by=cashier.id,
    )
    db.add(ledger_entry)

    db.commit()
    db.refresh(payment)
    return payment


def pay_out_credit(
    db: Session, customer_id: uuid.UUID, amount: Decimal, request_id: uuid.UUID | None, cashier: User
) -> CustomerCreditAccountOut:
    """Give a customer, in cash, what the pharmacy owes them after a return."""
    from app.modules.shifts import service as shifts
    from app.modules.shifts.models import CashMovement

    with atomic(db):
        customer = db.scalar(select(Customer).where(Customer.id == customer_id).with_for_update())
        if customer is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Customer not found")
        repeated = request_id and db.scalar(
            select(CustomerCreditTransaction.id).where(
                CustomerCreditTransaction.client_request_id == request_id,
                CustomerCreditTransaction.customer_id == customer.id,
            )
        )
        if not repeated:
            balance = calculate_customer_balance(db, customer.id)
            if amount > -balance:
                raise HTTPException(
                    status.HTTP_400_BAD_REQUEST, f"The pharmacy owes this customer {max(ZERO, -balance)} only"
                )
            shift = shifts.shift_for_cash(db, cashier)
            db.add(
                CustomerCreditTransaction(
                    customer_id=customer.id,
                    transaction_type=CreditTransactionType.ADJUSTMENT,
                    amount=amount,
                    balance_after=balance + amount,
                    client_request_id=request_id,
                    notes="Credit paid out in cash",
                    created_by=cashier.id,
                )
            )
            if shift is not None:
                db.add(CashMovement(shift_id=shift.id, amount=-amount, reason=f"Credit paid to {customer.name}"[:255]))
            audit.record(db, cashier, "credit_paid_out", "customer", customer.id, customer.name, after={"amount": amount})
    return get_customer_credit_summary(db, customer_id)[1]


def list_customer_credit_transactions(
    db: Session,
    customer_id: uuid.UUID,
    limit: int = 100,
    offset: int = 0,
) -> list[CustomerCreditTransaction]:
    """Retrieve chronologically ordered ledger entries for a customer."""
    stmt = (
        select(CustomerCreditTransaction)
        .where(CustomerCreditTransaction.customer_id == customer_id)
        .order_by(CustomerCreditTransaction.created_at.desc())
        .offset(offset)
        .limit(limit)
    )
    return list(db.scalars(stmt).all())


def list_customer_payments(
    db: Session,
    customer_id: uuid.UUID,
    limit: int = 100,
    offset: int = 0,
) -> list[CustomerPayment]:
    """Retrieve payment history for a customer."""
    stmt = (
        select(CustomerPayment)
        .where(CustomerPayment.customer_id == customer_id)
        .order_by(CustomerPayment.created_at.desc())
        .offset(offset)
        .limit(limit)
    )
    return list(db.scalars(stmt).all())


def list_receivables(
    db: Session,
    limit: int = 100,
    offset: int = 0,
) -> list[CustomerReceivableOut]:
    """
    List all customers with active credit accounts or non-zero outstanding balances.
    """
    debt = (
        select(CustomerCreditTransaction.customer_id, _DEBT.label("balance"))
        .group_by(CustomerCreditTransaction.customer_id)
        .subquery()
    )
    balance = func.coalesce(debt.c.balance, 0)
    rows = db.execute(
        select(Customer, balance)
        .outerjoin(debt, debt.c.customer_id == Customer.id)
        .where(or_(Customer.credit_status != CreditStatus.DISABLED, Customer.credit_limit > 0, balance != 0))
        .order_by(Customer.name)
        .offset(offset)
        .limit(limit)
    )
    return [
        CustomerReceivableOut(
            customer_id=c.id,
            customer_name=c.name,
            customer_phone=c.phone,
            credit_status=c.credit_status,
            credit_limit=c.credit_limit,
            outstanding_balance=money(owed),
            available_credit=max(ZERO, c.credit_limit - money(owed)),
        )
        for c, owed in rows
    ]
