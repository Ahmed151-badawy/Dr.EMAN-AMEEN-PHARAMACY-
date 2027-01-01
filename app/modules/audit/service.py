"""Who changed what, and what it was before. The database refuses to change or delete these rows."""
import enum
import json
import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy.orm import Session

from app.modules.audit.models import AuditLog
from app.modules.users.models import User


def _plain(value: Any) -> Any:
    if isinstance(value, Decimal):
        text = f"{value:f}"
        return text.rstrip("0").rstrip(".") if "." in text else text
    if isinstance(value, enum.Enum):
        return value.value
    if isinstance(value, (uuid.UUID, date, datetime)):
        return str(value)
    return value


def record(
    db: Session,
    user: User | None,
    action: str,
    entity_type: str,
    entity_id: uuid.UUID | None,
    label: str = "",
    before: dict[str, Any] | None = None,
    after: dict[str, Any] | None = None,
) -> None:
    """
    Add an audit row to the current transaction. With both `before` and `after`, only the values
    that differ are kept, and nothing is written when nothing changed.
    """
    before = {k: _plain(v) for k, v in (before or {}).items()}
    after = {k: _plain(v) for k, v in (after or {}).items()}
    if before and after:
        changed = [k for k in after if before.get(k) != after[k]]
        if not changed:
            return
        changes = {k: [before.get(k), after[k]] for k in changed}
    else:
        changes = after or before
    db.add(
        AuditLog(
            user_id=user.id if user else None,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            details=json.dumps({"label": label, "changes": changes}, ensure_ascii=False),
        )
    )


def snapshot(row: Any, *fields: str) -> dict[str, Any]:
    return {f: getattr(row, f) for f in fields}
