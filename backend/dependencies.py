import hashlib
import os
from urllib.parse import urlsplit

from fastapi import (
    Depends,
    HTTPException,
    Request,
)
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from db import (
    DB,
    Token,
    User,
    now,
)


def require(ok, msg="无权操作", status=403):
    if not ok:
        raise HTTPException(status, msg)


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def session(request: Request):
    with DB() as db:
        if request.method != "GET":
            origin = request.headers.get("origin")
            require(
                not origin
                or urlsplit(origin).netloc == request.headers.get("host")
                or origin == os.getenv("SITE_ORIGIN", "http://localhost:3000"),
                "请求来源无效",
            )
            db.execute(text("BEGIN IMMEDIATE"))
        try:
            yield db
            db.commit()
        except IntegrityError:
            raise HTTPException(409, "记录已存在")


# 登录和交卷成功后浏览器会立即读取数据，必须先提交事务再发送响应。
database_session = Depends(session, scope="function")


def current_user(request: Request, db: Session = database_session):
    token = db.get(Token, digest(request.cookies.get("sid", "")))
    require(token and token.expires > now(), "请先登录", 401)
    return db.get(User, token.uid)


def require_teacher(user=Depends(current_user)):
    require(user.role == "教师")
    return user


def owned_record(db, model, id, user):
    record = db.get(model, id)
    require(record and record.owner == user.id)
    return record
