"""注册、登录与个人资料。"""

import os
import secrets
from typing import Literal

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request, Response, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from bank import image
from db import (
    Token,
    User,
    add,
    fields,
    now,
)
from dependencies import current_user, database_session, digest, require
from responses import Account

router = APIRouter()
password_hasher = PasswordHasher()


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
    user = db.query(User).filter_by(login=payload.login).first()
    if payload.signup:
        require(not user, "用户名已存在", 409)
        user = add(
            db,
            User,
            login=payload.login,
            name=payload.name.strip() or payload.login,
            role=payload.role,
            password=password_hasher.hash(payload.password),
        )
    else:
        require(user, "用户名或密码错误", 401)
        try:
            password_hasher.verify(user.password, payload.password)
        except VerifyMismatchError:
            raise HTTPException(401, "用户名或密码错误")
    user.last = now()
    key = secrets.token_urlsafe(32)
    add(db, Token, digest=digest(key), uid=user.id, expires=now() + 604800)
    response.set_cookie(
        "sid",
        key,
        httponly=True,
        samesite="lax",
        max_age=604800,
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
    payload: Profile, user: User = Depends(current_user), db: Session = database_session
):
    if payload.password:
        require(6 <= len(payload.password) <= 128, "密码长度为 6–128", 400)
        try:
            password_hasher.verify(user.password, payload.old)
        except VerifyMismatchError:
            raise HTTPException(400, "原密码错误")
        user.password = password_hasher.hash(payload.password)
        db.query(Token).filter_by(uid=user.id).delete()
    user.name = payload.name
    user.number = payload.number
    user.avatar = payload.avatar


@router.post("/api/upload", operation_id="upload")
def upload(file: UploadFile, user: User = Depends(current_user)) -> str:
    return image(file.file.read(5000001))
