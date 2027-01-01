"""Checking a username and password, with a pause after repeated mistakes."""
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, Request, status
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import verify_password
from app.modules.users.login_models import LoginAttempt
from app.modules.users.models import User

WINDOW = timedelta(seconds=60)
MAX_PER_USERNAME = 5
# Every PC in the pharmacy can appear under one address, so this limit is higher
MAX_PER_ADDRESS = 30


def client_ip(request: Request) -> str:
    """nginx overwrites X-Real-IP, so unlike X-Forwarded-For a visitor cannot invent it."""
    direct = request.client.host if request.client else "unknown"
    return (request.headers.get("x-real-ip") or direct)[:50] if settings.BEHIND_PROXY else direct


def check_password(db: Session, username: str, password: str, ip: str) -> User:
    username = username.strip()[:50]
    now = datetime.now(timezone.utc)
    recent = select(func.count(LoginAttempt.id)).where(LoginAttempt.created_at > now - WINDOW)
    if (
        db.scalar(recent.where(LoginAttempt.username == username)) >= MAX_PER_USERNAME
        or db.scalar(recent.where(LoginAttempt.ip_address == ip)) >= MAX_PER_ADDRESS
    ):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed login attempts. Please wait 60 seconds before trying again.",
            headers={"Retry-After": "60"},
        )

    user = db.scalar(select(User).where(User.username == username))
    if user is None or not verify_password(password, user.password_hash):
        db.add(LoginAttempt(username=username, ip_address=ip))
        db.execute(delete(LoginAttempt).where(LoginAttempt.created_at < now - timedelta(days=1)))
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account is disabled")

    db.execute(delete(LoginAttempt).where(LoginAttempt.username == username))
    db.commit()
    return user
