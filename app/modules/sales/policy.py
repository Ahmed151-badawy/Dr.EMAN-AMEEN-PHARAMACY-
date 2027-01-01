"""What each role may do at the till."""
from decimal import Decimal

from fastapi import HTTPException, status

from app.core.config import settings
from app.modules.users.models import User, UserRole


def max_discount_percent(role: UserRole) -> Decimal:
    return {
        UserRole.ADMIN: Decimal("100"),
        UserRole.PHARMACIST: Decimal(str(settings.MAX_DISCOUNT_PERCENT_PHARMACIST)),
        UserRole.CASHIER: Decimal(str(settings.MAX_DISCOUNT_PERCENT_CASHIER)),
    }.get(role, Decimal("0"))


def check_discount(subtotal: Decimal, discount: Decimal, seller: User, approver: User | None) -> None:
    if discount <= 0 or not subtotal:
        return
    percent = discount / subtotal * 100
    limit = max_discount_percent(seller.role)
    if percent <= limit or (approver is not None and percent <= max_discount_percent(approver.role)):
        return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail={
            "code": "discount_needs_approval",
            "message_en": f"This discount is above your limit of {limit:g}%. A manager must approve it.",
            "message_ar": f"الخصم أعلى من الحد المسموح لك ({limit:g}٪). يلزم اعتماد المدير.",
        },
    )


def check_prescription(names: list[str], confirmed: bool, reference: str | None) -> None:
    if not names or confirmed or (reference or "").strip():
        return
    listed = ", ".join(sorted(set(names)))
    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail={
            "code": "prescription_not_confirmed",
            "message_en": f"Confirm that the prescription was checked for: {listed}",
            "message_ar": f"يجب تأكيد الاطلاع على الروشتة للأصناف: {listed}",
        },
    )
