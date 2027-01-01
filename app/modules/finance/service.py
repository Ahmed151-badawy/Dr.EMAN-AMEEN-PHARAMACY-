import uuid
from datetime import date, datetime, timedelta
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import select, func, case, or_
from sqlalchemy.orm import Session, joinedload

from app.core.money import ZERO, dec, money
from app.modules.credit.models import CreditTransactionType, CustomerCreditTransaction, CustomerPayment
from app.modules.customers.models import Customer
from app.modules.finance.models import (
    Expense,
    ExpenseCategory,
    FinancialPaymentMethod,
    SupplierPayment,
)
from app.modules.catalogue.models import MedicineBatch
from app.modules.purchasing.models import Purchase, PurchaseStatus
from app.modules.sales.models import PaymentMethod, Sale, SaleItem, SaleReturn, SaleStatus
from app.modules.suppliers.models import Supplier
from app.modules.users.models import User
from app.modules.audit import service as audit
from app.modules.insurance.models import ClaimStatus, InsuranceClaim
from app.modules.credit.service import calculate_total_receivables
from app.modules.finance.schemas import (
    DailyFinancialOut,
    ExpenseCategoryBreakdownOut,
    ExpenseCategoryCreate,
    ExpenseCategoryUpdate,
    ExpenseCreate,
    ExpenseUpdate,
    FinancialSummaryOut,
    PeriodComparisonOut,
    SupplierPaymentCreate,
)


EXPENSE_FIELDS = ("amount", "expense_date", "payment_method", "description", "notes", "category_id")


def _insurance_receivables(db: Session) -> Decimal:
    """Claims the insurance companies have not paid yet."""
    waiting = InsuranceClaim.status.in_([ClaimStatus.PENDING, ClaimStatus.SUBMITTED])
    return money(db.scalar(select(func.sum(InsuranceClaim.amount_covered)).where(waiting)))


def calculate_inventory_value(db: Session) -> Decimal:
    """Authoritatively computes current total inventory valuation at cost (batch purchase prices)."""
    stmt = select(
        func.coalesce(
            func.sum(MedicineBatch.quantity * MedicineBatch.purchase_price),
            Decimal("0.00"),
        )
    ).where(MedicineBatch.quantity > 0)
    res = db.scalar(stmt)
    return Decimal(str(res or 0)).quantize(Decimal("0.01"))


_BUCKET = (
    "gross_sales", "discounts", "sales", "direct_sales", "sold_cost",
    "returns", "direct_returns", "returned_cost",
    "expenses", "supplier_payments", "customer_payments", "customer_payouts",
    "insurance_payments", "insurance_shortfall",
)


def _daily_totals(db: Session, start_date: date, end_date: date) -> dict[date, dict[str, Decimal]]:
    """
    The only place where sales, costs and cash are added up. The daily report shows these rows and
    the summary is their sum, so the two can never disagree.
    """
    if start_date > end_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="start_date cannot be after end_date",
        )
    days = {
        start_date + timedelta(days=i): dict.fromkeys(_BUCKET, ZERO)
        for i in range((end_date - start_date).days + 1)
    }

    def add(rows, *names):
        for day, *values in rows:
            day = date.fromisoformat(day) if isinstance(day, str) else day
            for name, value in zip(names, values):
                days[day][name] += dec(value)

    def by_day(day, *columns):
        return select(day, *columns).where(day >= start_date, day <= end_date).group_by(day)

    covered = func.coalesce(InsuranceClaim.amount_covered + InsuranceClaim.returned_amount, 0)
    not_credit = Sale.payment_method != PaymentMethod.CREDIT
    sale_day = func.date(Sale.created_at)
    add(
        db.execute(
            by_day(
                sale_day,
                func.sum(Sale.total_amount + Sale.discount),
                func.sum(Sale.discount),
                func.sum(Sale.total_amount),
                func.sum(case((not_credit, Sale.total_amount - covered), else_=0)),
            )
            .outerjoin_from(Sale, InsuranceClaim, InsuranceClaim.sale_id == Sale.id)
            .where(Sale.status != SaleStatus.VOID)
        ),
        "gross_sales", "discounts", "sales", "direct_sales",
    )
    add(
        db.execute(
            by_day(sale_day, func.sum(SaleItem.base_quantity * SaleItem.unit_cost))
            .join_from(Sale, SaleItem, SaleItem.sale_id == Sale.id)
            .where(Sale.status != SaleStatus.VOID)
        ),
        "sold_cost",
    )
    # Goods that came back damaged are not in stock again, so their cost stays an expense
    add(
        db.execute(
            by_day(
                func.date(SaleReturn.created_at),
                func.sum(SaleReturn.refund_amount),
                func.sum(case((not_credit, SaleReturn.refund_amount - SaleReturn.insurer_part), else_=0)),
                func.sum(case((SaleReturn.restocked.is_(True), SaleReturn.base_quantity * SaleItem.unit_cost), else_=0)),
            )
            .join_from(SaleReturn, SaleItem, SaleItem.id == SaleReturn.sale_item_id)
            .join(Sale, Sale.id == SaleItem.sale_id)
        ),
        "returns", "direct_returns", "returned_cost",
    )
    add(db.execute(by_day(func.date(CustomerPayment.created_at), func.sum(CustomerPayment.amount))), "customer_payments")
    add(
        db.execute(
            by_day(func.date(CustomerCreditTransaction.created_at), func.sum(CustomerCreditTransaction.amount)).where(
                CustomerCreditTransaction.transaction_type == CreditTransactionType.ADJUSTMENT
            )
        ),
        "customer_payouts",
    )
    # What an insurer refused or paid short is a loss on the day of its answer
    add(
        db.execute(
            by_day(
                InsuranceClaim.paid_on,
                func.sum(InsuranceClaim.amount_paid),
                func.sum(InsuranceClaim.amount_covered - InsuranceClaim.amount_paid),
            )
        ),
        "insurance_payments", "insurance_shortfall",
    )
    add(db.execute(by_day(Expense.expense_date, func.sum(Expense.amount))), "expenses")
    add(db.execute(by_day(SupplierPayment.payment_date, func.sum(SupplierPayment.amount))), "supplier_payments")
    return days


def _results(t: dict[str, Decimal]) -> dict[str, Decimal]:
    """Profit and cash flow from one set of totals. Negative figures are shown, never hidden."""
    net_sales = money(t["sales"] - t["returns"])
    cogs = money(t["sold_cost"] - t["returned_cost"])
    expenses = money(t["expenses"])
    shortfall = money(t["insurance_shortfall"])
    cash_in = money(
        t["direct_sales"] + t["customer_payments"] + t["insurance_payments"] - t["direct_returns"] - t["customer_payouts"]
    )
    cash_out = money(expenses + t["supplier_payments"])
    return {
        "net_sales": net_sales,
        "cogs": cogs,
        "gross_profit": net_sales - cogs,
        "operating_expenses": expenses,
        "insurance_shortfall": shortfall,
        "net_profit": net_sales - cogs - expenses - shortfall,
        "cash_inflow": cash_in,
        "cash_outflow": cash_out,
        "net_cash_flow": cash_in - cash_out,
    }


def get_financial_summary(db: Session, start_date: date, end_date: date) -> FinancialSummaryOut:
    """Profit, cash and balances for the period, both days included."""
    days = _daily_totals(db, start_date, end_date)
    total = {name: sum((day[name] for day in days.values()), ZERO) for name in _BUCKET}
    r = _results(total)

    def percent(part: Decimal) -> Decimal:
        return money(part / r["net_sales"] * 100) if r["net_sales"] > 0 else ZERO

    return FinancialSummaryOut(
        start_date=start_date,
        end_date=end_date,
        gross_sales=money(total["gross_sales"]),
        sales_invoiced=money(total["sales"]),
        discounts=money(total["discounts"]),
        sales_revenue=money(total["sales"]),
        returns_amount=money(total["returns"]),
        gross_margin_pct=percent(r["gross_profit"]),
        net_margin_pct=percent(r["net_profit"]),
        direct_paid_sales=money(total["direct_sales"]),
        customer_payments_collected=money(total["customer_payments"]),
        customer_payouts=money(total["customer_payouts"]),
        insurance_payments=money(total["insurance_payments"]),
        insurance_receivables=_insurance_receivables(db),
        direct_return_refunds=money(total["direct_returns"]),
        supplier_payments=money(total["supplier_payments"]),
        credit_receivables=calculate_total_receivables(db),
        inventory_value=calculate_inventory_value(db),
        **r,
    )


def get_daily_breakdown(db: Session, start_date: date, end_date: date) -> list[DailyFinancialOut]:
    """One row per day for the table and charts."""
    rows = []
    for day, t in sorted(_daily_totals(db, start_date, end_date).items()):
        r = _results(t)
        rows.append(
            DailyFinancialOut(
                date=day,
                sales=money(t["sales"]),
                sales_revenue=money(t["sales"]),
                returns=money(t["returns"]),
                sales_returns=money(t["returns"]),
                expenses=r["operating_expenses"],
                cash_in=r["cash_inflow"],
                cash_out=r["cash_outflow"],
                **r,
            )
        )
    return rows


def get_period_comparison(
    db: Session, start_date: date, end_date: date
) -> PeriodComparisonOut:
    """Compares current period performance against equivalent preceding period."""
    duration_days = (end_date - start_date).days + 1
    prev_end = start_date - timedelta(days=1)
    prev_start = prev_end - timedelta(days=duration_days - 1)

    curr_summary = get_financial_summary(db, start_date, end_date)
    prev_summary = get_financial_summary(db, prev_start, prev_end)

    def calc_growth(curr: Decimal, prev: Decimal) -> Decimal:
        if prev == Decimal("0.00"):
            return Decimal("100.00") if curr > Decimal("0.00") else Decimal("0.00")
        return (((curr - prev) / abs(prev)) * Decimal("100.00")).quantize(Decimal("0.01"))

    return PeriodComparisonOut(
        current_start_date=start_date,
        current_end_date=end_date,
        previous_start_date=prev_start,
        previous_end_date=prev_end,
        current_net_sales=curr_summary.net_sales,
        previous_net_sales=prev_summary.net_sales,
        sales_growth_pct=calc_growth(curr_summary.net_sales, prev_summary.net_sales),
        current_gross_profit=curr_summary.gross_profit,
        previous_gross_profit=prev_summary.gross_profit,
        profit_growth_pct=calc_growth(curr_summary.gross_profit, prev_summary.gross_profit),
        gross_profit_growth_pct=calc_growth(curr_summary.gross_profit, prev_summary.gross_profit),
        current_net_profit=curr_summary.net_profit,
        previous_net_profit=prev_summary.net_profit,
        net_profit_growth_pct=calc_growth(curr_summary.net_profit, prev_summary.net_profit),
        current_expenses=curr_summary.operating_expenses,
        previous_expenses=prev_summary.operating_expenses,
        expense_growth_pct=calc_growth(curr_summary.operating_expenses, prev_summary.operating_expenses),
        current_cash_flow=curr_summary.net_cash_flow,
        previous_cash_flow=prev_summary.net_cash_flow,
    )


def get_expense_category_breakdown(
    db: Session, start_date: date, end_date: date
) -> list[ExpenseCategoryBreakdownOut]:
    """Provides categorized breakdown of operating expenses with percentage distribution."""
    total_expenses = (
        db.scalar(
            select(func.coalesce(func.sum(Expense.amount), Decimal("0.00"))).where(
                Expense.expense_date >= start_date,
                Expense.expense_date <= end_date,
            )
        )
        or Decimal("0.00")
    )
    total_dec = Decimal(str(total_expenses))

    rows = (
        db.execute(
            select(
                ExpenseCategory.id,
                ExpenseCategory.name,
                ExpenseCategory.name_ar,
                func.coalesce(func.sum(Expense.amount), Decimal("0.00")).label("amt"),
            )
            .join(Expense, Expense.category_id == ExpenseCategory.id)
            .where(
                Expense.expense_date >= start_date,
                Expense.expense_date <= end_date,
            )
            .group_by(ExpenseCategory.id, ExpenseCategory.name, ExpenseCategory.name_ar)
            .order_by(func.sum(Expense.amount).desc())
        )
        .all()
    )

    result = []
    for r in rows:
        amt = Decimal(str(r.amt)).quantize(Decimal("0.01"))
        pct = (
            ((amt / total_dec) * Decimal("100.00")).quantize(Decimal("0.01"))
            if total_dec > Decimal("0.00")
            else Decimal("0.00")
        )
        result.append(
            ExpenseCategoryBreakdownOut(
                category_id=r.id,
                category_name=r.name,
                category_name_ar=r.name_ar,
                total_amount=amt,
                percentage=pct,
            )
        )

    return result


# ---------------------------------------------------------------------------
# Expense & Category CRUD
# ---------------------------------------------------------------------------

def list_expense_categories(db: Session, active_only: bool = True) -> list[ExpenseCategory]:
    stmt = select(ExpenseCategory)
    if active_only:
        stmt = stmt.where(ExpenseCategory.is_active.is_(True))
    return list(db.scalars(stmt.order_by(ExpenseCategory.name.asc())).all())


def create_expense_category(db: Session, payload: ExpenseCategoryCreate) -> ExpenseCategory:
    existing = db.scalar(
        select(ExpenseCategory).where(
            or_(
                func.lower(ExpenseCategory.name) == payload.name.lower().strip(),
                ExpenseCategory.name_ar == payload.name_ar.strip(),
            )
        )
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An expense category with this name already exists",
        )

    cat = ExpenseCategory(
        name=payload.name.strip(),
        name_ar=payload.name_ar.strip(),
        description=payload.description.strip() if payload.description else None,
        is_active=True,
    )
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


def update_expense_category(
    db: Session, category_id: uuid.UUID, payload: ExpenseCategoryUpdate
) -> ExpenseCategory:
    cat = db.get(ExpenseCategory, category_id)
    if not cat:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Expense category not found"
        )

    if payload.name is not None:
        cat.name = payload.name.strip()
    if payload.name_ar is not None:
        cat.name_ar = payload.name_ar.strip()
    if payload.description is not None:
        cat.description = payload.description.strip()
    if payload.is_active is not None:
        cat.is_active = payload.is_active

    db.commit()
    db.refresh(cat)
    return cat


def list_expenses(
    db: Session,
    start_date: date | None = None,
    end_date: date | None = None,
    category_id: uuid.UUID | None = None,
    payment_method: FinancialPaymentMethod | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[Expense]:
    stmt = select(Expense).options(
        joinedload(Expense.category),
        joinedload(Expense.user),
    )
    if start_date:
        stmt = stmt.where(Expense.expense_date >= start_date)
    if end_date:
        stmt = stmt.where(Expense.expense_date <= end_date)
    if category_id:
        stmt = stmt.where(Expense.category_id == category_id)
    if payment_method:
        stmt = stmt.where(Expense.payment_method == payment_method)
    if search:
        s = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Expense.description.ilike(s),
                Expense.notes.ilike(s),
            )
        )

    return list(
        db.scalars(
            stmt.order_by(Expense.expense_date.desc(), Expense.created_at.desc())
            .offset(offset)
            .limit(limit)
        ).all()
    )


def create_expense(db: Session, payload: ExpenseCreate, user: User) -> Expense:
    if payload.client_request_id:
        done = db.scalar(select(Expense).where(Expense.client_request_id == payload.client_request_id))
        if done is not None:
            return done
    cat = db.get(ExpenseCategory, payload.category_id)
    if not cat or not cat.is_active:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Valid and active expense category required",
        )

    expense = Expense(
        category_id=payload.category_id,
        amount=payload.amount,
        expense_date=payload.expense_date,
        payment_method=payload.payment_method,
        client_request_id=payload.client_request_id,
        description=payload.description.strip(),
        notes=payload.notes.strip() if payload.notes else None,
        created_by=user.id,
    )
    db.add(expense)
    db.flush()
    audit.record(db, user, "expense_created", "expense", expense.id, expense.description, after=audit.snapshot(expense, *EXPENSE_FIELDS))
    db.commit()
    db.refresh(expense)
    return expense


def update_expense(
    db: Session, expense_id: uuid.UUID, payload: ExpenseUpdate, user: User
) -> Expense:
    expense = db.get(Expense, expense_id)
    if not expense:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Expense not found"
        )

    before = audit.snapshot(expense, *EXPENSE_FIELDS)
    if payload.category_id is not None:
        cat = db.get(ExpenseCategory, payload.category_id)
        if not cat or not cat.is_active:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid category"
            )
        expense.category_id = payload.category_id

    if payload.amount is not None:
        expense.amount = payload.amount
    if payload.expense_date is not None:
        expense.expense_date = payload.expense_date
    if payload.payment_method is not None:
        expense.payment_method = payload.payment_method
    if payload.description is not None:
        expense.description = payload.description.strip()
    if payload.notes is not None:
        expense.notes = payload.notes.strip()
    audit.record(db, user, "expense_updated", "expense", expense.id, expense.description, before, audit.snapshot(expense, *EXPENSE_FIELDS))

    db.commit()
    db.refresh(expense)
    return expense


def delete_expense(db: Session, expense_id: uuid.UUID, user: User) -> None:
    expense = db.get(Expense, expense_id)
    if not expense:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Expense not found"
        )
    audit.record(db, user, "expense_deleted", "expense", expense.id, expense.description, before=audit.snapshot(expense, *EXPENSE_FIELDS))
    db.delete(expense)
    db.commit()


# ---------------------------------------------------------------------------
# Supplier Payments CRUD
# ---------------------------------------------------------------------------

def list_supplier_payments(
    db: Session,
    supplier_id: uuid.UUID | None = None,
    purchase_id: uuid.UUID | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    limit: int = 100,
    offset: int = 0,
) -> list[SupplierPayment]:
    stmt = select(SupplierPayment).options(
        joinedload(SupplierPayment.supplier),
        joinedload(SupplierPayment.purchase),
    )
    if supplier_id:
        stmt = stmt.where(SupplierPayment.supplier_id == supplier_id)
    if purchase_id:
        stmt = stmt.where(SupplierPayment.purchase_id == purchase_id)
    if start_date:
        stmt = stmt.where(SupplierPayment.payment_date >= start_date)
    if end_date:
        stmt = stmt.where(SupplierPayment.payment_date <= end_date)

    return list(
        db.scalars(
            stmt.order_by(SupplierPayment.payment_date.desc(), SupplierPayment.created_at.desc())
            .offset(offset)
            .limit(limit)
        ).all()
    )


def create_supplier_payment(
    db: Session, payload: SupplierPaymentCreate, user: User
) -> SupplierPayment:
    supplier = db.scalar(select(Supplier).where(Supplier.id == payload.supplier_id).with_for_update(key_share=True))
    if not supplier:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found"
        )

    if payload.client_request_id:
        done = db.scalar(select(SupplierPayment).where(SupplierPayment.client_request_id == payload.client_request_id))
        if done is not None:
            return done

    if payload.purchase_id:
        purchase = db.scalar(select(Purchase).where(Purchase.id == payload.purchase_id).with_for_update())
        if not purchase or purchase.supplier_id != supplier.id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="This supplier has no such purchase order"
            )
        if purchase.status == PurchaseStatus.CANCELLED:
            raise HTTPException(status.HTTP_409_CONFLICT, "This order was cancelled")
        if not purchase.counts_toward_balance:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "This invoice was imported and is not followed here. Add it to the supplier's opening balance instead.",
            )
        paid = money(
            db.scalar(select(func.sum(SupplierPayment.amount)).where(SupplierPayment.purchase_id == purchase.id))
        )
        if paid + payload.amount > purchase.total_amount:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Only {purchase.total_amount - paid} is left to pay on this order",
            )

    sp = SupplierPayment(
        supplier_id=payload.supplier_id,
        purchase_id=payload.purchase_id,
        amount=payload.amount,
        payment_date=payload.payment_date,
        payment_method=payload.payment_method,
        client_request_id=payload.client_request_id,
        reference_number=payload.reference_number.strip() if payload.reference_number else None,
        notes=payload.notes.strip() if payload.notes else None,
        created_by=user.id,
    )
    db.add(sp)
    db.flush()
    audit.record(db, user, "supplier_paid", "supplier", supplier.id, supplier.name, after=audit.snapshot(sp, "amount", "payment_date", "payment_method", "reference_number"))
    db.commit()
    db.refresh(sp)
    return sp
