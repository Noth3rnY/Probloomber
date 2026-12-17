"""班级成员、课程分配与教学内容的生命周期。"""

import secrets
from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.access import owned_record
from app.api.dependencies import (
    authenticated_user,
    database_session,
    require_teacher,
    teacher_user,
)
from app.courses import classrooms
from app.courses.resources import Edit, save_resource, update_availability
from app.practice.mastery import mark_mastered
from app.storage.models import (
    Course,
    Room,
    User,
    now,
)

router = APIRouter()


@router.post("/api/edit", operation_id="edit")
def edit(
    payload: Edit, user: User = teacher_user, db: Session = database_session
) -> int:
    return save_resource(db, user, payload)


class Action(BaseModel):
    action: Literal[
        "join", "leave", "remove", "renew", "link", "archive", "delete", "mark"
    ]
    id: int = 0
    target: int = 0
    code: str = ""
    kind: str = ""


@router.post("/api/action", operation_id="action")
def action(
    payload: Action, user: User = authenticated_user, db: Session = database_session
):
    operation = payload.action
    if operation == "join":
        return classrooms.join(db, user, payload.code)
    if operation == "mark":
        return mark_mastered(db, user.id, payload.id, now())
    if operation == "leave":
        return classrooms.remove_member(db, payload.id, user.id)
    if operation == "remove":
        owned_record(db, Room, payload.id, user)
        return classrooms.remove_member(db, payload.id, payload.target)
    require_teacher(user)
    if operation in ("renew", "link"):
        room = owned_record(db, Room, payload.id, user)
        if operation == "renew":
            room.code = secrets.token_hex(4)
            return
        owned_record(db, Course, payload.target, user)
        return classrooms.toggle_course(db, room.id, payload.target)
    update_availability(db, user, payload.kind, payload.id, operation)
