from fastapi import APIRouter, Depends, Request
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.modules.users.permissions import get_current_user
from app.core.database import get_db
from app.core.security import create_access_token
from app.modules.users.models import User
from app.modules.users.schemas import Token, UserOut
from app.modules.users.login import check_password, client_ip

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=Token)
def login(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    user = check_password(db, form_data.username, form_data.password, client_ip(request))
    return Token(access_token=create_access_token(subject=str(user.id), version=user.token_version))


@router.get("/me", response_model=UserOut)
def read_current_user(current_user: User = Depends(get_current_user)):
    return current_user
