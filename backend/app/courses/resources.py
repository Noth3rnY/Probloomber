import secrets
from typing import Literal

from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.access import owned_record
from app.errors import require
from app.storage.database import add, rows
from app.storage.models import (
    Answer,
    Course,
    Link,
    Material,
    Member,
    Node,
    Question,
    Room,
    Run,
    User,
)


class Edit(BaseModel):
    type: Literal["room", "course", "node", "material"]
    id: int = 0
    course: int = 0
    parent: int = 0
    name: str = Field(min_length=1)
    intro: str = ""
    cover: str = ""


def save_resource(db: Session, user: User, payload: Edit) -> int:
    model = {"room": Room, "course": Course, "node": Node, "material": Material}[
        payload.type
    ]
    if model in (Room, Course):
        record = (
            owned_record(db, model, payload.id, user)
            if payload.id
            else add(db, model, owner=user.id)
        )
        record.intro = payload.intro
        if model == Room and not record.code:
            record.code = secrets.token_hex(4)
        if model == Course:
            record.cover = payload.cover
    else:
        owned_record(db, Course, payload.course, user)
        record = (
            db.get(model, payload.id)
            if payload.id
            else add(db, model, course=payload.course)
        )
        require(record and record.course == payload.course)
        if model == Node and not payload.id:
            if payload.parent:
                parent = db.get(Node, payload.parent)
                require(
                    parent and not parent.parent and parent.course == payload.course
                )
            record.parent = payload.parent
        if model == Material:
            record.body = payload.intro
    record.name = payload.name
    return record.id


def update_availability(
    db: Session, user: User, kind: str, resource_id: int, operation: str
):
    model = {"room": Room, "course": Course, "node": Node, "question": Question}.get(
        kind
    )
    require(model)
    record = db.get(model, resource_id)
    require(record)
    if model in [Room, Course]:
        owned_record(db, model, resource_id, user)
    else:
        owned_record(db, Course, record.course, user)
    if operation == "archive":
        record.off = not record.off
        if record.off and model in [Room, Course]:
            db.query(Run).filter_by(status="active", **{kind: resource_id}).update(
                {"status": "dropped"}
            )
        return
    if model == Room:
        used = (
            rows(db, Member, room=record.id)
            or rows(db, Run, room=record.id)
            or rows(db, Link, room=record.id)
        )
    elif model == Course:
        used = any(
            rows(db, t, course=record.id) for t in [Link, Run, Node, Material, Question]
        )
    elif model == Question:
        used = rows(db, Answer, qid=record.id)
    else:
        used = (
            rows(db, Node, parent=record.id)
            or rows(db, Answer, topic=record.id)
            or any(
                question.topic == record.id or record.id in question.body["secondary"]
                for question in rows(db, Question, course=record.course)
            )
        )
    require(not used, "已有内容或关联，请先解除关联或归档", 409)
    db.delete(record)
