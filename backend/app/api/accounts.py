"""注册、登录与个人资料。"""

import os
from typing import Literal

from fastapi import APIRouter, Request, Response, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.accounts import SESSION_TTL, authenticate, digest, update_profile
from app.api.dependencies import authenticated_user, database_session
from app.api.responses import Account
from app.storage.database import fields
from app.storage.images import image
from app.storage.models import Token, User

router = APIRouter()


class Credentials(BaseModel):
    login: str = Field(min_length=1, max_length=48, pattern=r"^\S+$")
    password: str = Field(min_length=6, max_length=128)
    role: Literal["学生", "教师"] = "学生"
    name: str = ""
    signup: bool = False


@router.post("/api/auth", operation_id="authenticate")
def auth(
    payload: Credentials, response: Response, db: Session = database_session
) -> Account:
    user, key = authenticate(db, **payload.model_dump())
    response.set_cookie(
        "sid",
        key,
        httponly=True,
        samesite="lax",
        max_age=SESSION_TTL,
        secure=os.getenv("COOKIE_SECURE") == "1",
    )
    return fields(user, "password")


@router.post("/api/logout", operation_id="logout")
def logout(request: Request, response: Response, db: Session = database_session):
    db.query(Token).filter_by(digest=digest(request.cookies.get("sid", ""))).delete()
    response.delete_cookie("sid")


class Profile(BaseModel):
    name: str = Field(min_length=1)
    number: str = ""
    avatar: str = ""
    old: str = ""
    password: str = ""


@router.post("/api/profile", operation_id="profile")
def profile(
    payload: Profile, user: User = authenticated_user, db: Session = database_session
):
    update_profile(db, user, **payload.model_dump())


@router.post("/api/upload", operation_id="upload")
def upload(file: UploadFile, user: User = authenticated_user) -> str:
    return image(file.file.read(5000001))
