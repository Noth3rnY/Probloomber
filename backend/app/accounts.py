import hashlib
import secrets

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

from app.errors import RequestError, require
from app.storage.database import add
from app.storage.models import Token, User, now

SESSION_TTL = 604800
password_hasher = PasswordHasher()


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def authenticate(db, login, password, signup, name, role):
    user = db.query(User).filter_by(login=login).first()
    if signup:
        require(not user, "用户名已存在", 409)
        user = add(
            db,
            User,
            login=login,
            name=name.strip() or login,
            role=role,
            password=password_hasher.hash(password),
        )
    else:
        require(user, "用户名或密码错误", 401)
        try:
            password_hasher.verify(user.password, password)
        except VerifyMismatchError:
            raise RequestError(401, "用户名或密码错误")
    user.last = now()
    key = secrets.token_urlsafe(32)
    add(db, Token, digest=digest(key), uid=user.id, expires=now() + SESSION_TTL)
    return user, key


def reset_password(db, user, password):
    user.password = password_hasher.hash(password)
    db.query(Token).filter_by(uid=user.id).delete()


def update_profile(db, user, name, number, avatar, old, password):
    if password:
        require(6 <= len(password) <= 128, "密码长度为 6–128", 400)
        try:
            password_hasher.verify(user.password, old)
        except VerifyMismatchError:
            raise RequestError(400, "原密码错误")
        reset_password(db, user, password)
    user.name = name
    user.number = number
    user.avatar = avatar
