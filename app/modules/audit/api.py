import uuid
from datetime import date, datetime, time
from typing import Any

import json

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.modules.users.permissions import require_roles
from app.core.database import get_db
from app.modules.audit.models import AuditLog
from app.modules.users.models import UserRole

router = APIRouter(prefix="/audit", tags=["audit"])


class AuditEntry(BaseModel):
    id: uuid.UUID
    created_at: datetime
    user_name: str | None
    action: str
    entity_type: str | None
    label: str
    # {field: [old, new]} for a change, {field: value} for a new or removed record
    changes: dict[str, Any]


@router.get("", response_model=list[AuditEntry], dependencies=[Depends(require_roles(UserRole.ADMIN))])
def list_audit(
    entity_type: str | None = None,
    entity_id: uuid.UUID | None = None,
    user_id: uuid.UUID | None = None,
    from_date: date | None = None,
    to_date: date | None = None,
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
):
    """Newest first."""
    stmt = select(AuditLog).options(joinedload(AuditLog.user)).order_by(AuditLog.created_at.desc())
    for column, value in ((AuditLog.entity_type, entity_type), (AuditLog.entity_id, entity_id), (AuditLog.user_id, user_id)):
        if value:
            stmt = stmt.where(column == value)
    if from_date:
        stmt = stmt.where(AuditLog.created_at >= datetime.combine(from_date, time.min))
    if to_date:
        stmt = stmt.where(AuditLog.created_at <= datetime.combine(to_date, time.max))

    entries = []
    for row in db.scalars(stmt.offset(offset).limit(limit)):
        try:
            data = json.loads(row.details or "{}")
        except ValueError:  # rows written before changes were recorded
            data = {"label": row.details}
        entries.append(
            AuditEntry(
                id=row.id,
                created_at=row.created_at,
                user_name=row.user.full_name if row.user else None,
                action=row.action,
                entity_type=row.entity_type,
                label=data.get("label") or "",
                changes=data.get("changes") or {},
            )
        )
    return entries
