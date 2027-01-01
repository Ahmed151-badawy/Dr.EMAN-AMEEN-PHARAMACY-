import uuid

from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field

from app.modules.users.models import UserRole


# bcrypt reads at most 72 bytes
Password = Annotated[str, Field(min_length=8, max_length=72)]


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    full_name: str = Field(min_length=1, max_length=150)
    password: Password
    role: UserRole = UserRole.CASHIER


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=150)
    role: UserRole | None = None
    is_active: bool | None = None
    password: Password | None = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    username: str
    full_name: str
    role: UserRole
    is_active: bool
    is_primary_admin: bool = False
