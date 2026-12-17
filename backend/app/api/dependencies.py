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

from app.accounts import digest
from app.errors import require
from app.storage.database import DB
from app.storage.models import Token, User, now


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


authenticated_user = Depends(current_user)


def require_teacher(user=authenticated_user):
    require(user.role == "教师")
    return user


teacher_user = Depends(require_teacher)
