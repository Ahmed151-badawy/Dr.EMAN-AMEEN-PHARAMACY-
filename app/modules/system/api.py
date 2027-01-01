import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.modules.users.permissions import get_current_user, require_roles
from app.core.config import settings
from app.modules.sales.policy import max_discount_percent
from app.modules.users.models import User, UserRole

router = APIRouter(prefix="/system", tags=["system"])


class BackupStatus(BaseModel):
    ok: bool
    last_success_at: datetime | None = None
    second_copy_ok: bool = False
    message: str = ""


@router.get(
    "/backup-status",
    response_model=BackupStatus,
    dependencies=[Depends(require_roles(UserRole.ADMIN, UserRole.PHARMACIST))],
)
def backup_status():
    """Reads what the nightly backup wrote. `ok` is false once the last good backup is too old."""
    try:
        data = json.loads(Path(settings.BACKUP_STATUS_FILE).read_text(encoding="utf-8-sig"))
        last = datetime.fromisoformat(data["last_success_at"]) if data.get("last_success_at") else None
    except (OSError, ValueError, KeyError):
        return BackupStatus(ok=False, message="No backup has been recorded.")
    fresh = last is not None and datetime.now(timezone.utc) - last < timedelta(hours=settings.BACKUP_MAX_AGE_HOURS)
    return BackupStatus(
        ok=fresh,
        last_success_at=last,
        second_copy_ok=bool(data.get("second_copy_ok")),
        message=data.get("message") or "",
    )


class SellingRules(BaseModel):
    max_discount_percent: float


@router.get("/selling-rules", response_model=SellingRules)
def selling_rules(user: User = Depends(get_current_user)):
    """Lets the till ask for approval before the server refuses the sale."""
    return SellingRules(max_discount_percent=float(max_discount_percent(user.role)))
