"""班级成员、课程分配与教学内容的生命周期。"""

import secrets
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from db import (
    Answer,
    Course,
    Link,
    Mark,
    Material,
    Member,
    Node,
    Question,
    Room,
    Run,
    User,
    add,
    now,
    rows,
)
from dependencies import (
    current_user,
    database_session,
    owned_record,
    require,
    require_teacher,
)

router = APIRouter()


class Edit(BaseModel):
    type: Literal["room", "course", "node", "material"]
    id: int = 0
    course: int = 0
    parent: int = 0
    name: str = Field(min_length=1)
    intro: str = ""
    cover: str = ""


@router.post("/api/edit", operation_id="edit")
def edit(
    payload: Edit, user: User = Depends(require_teacher), db: Session = database_session
) -> int:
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
    payload: Action, user: User = Depends(current_user), db: Session = database_session
):
    operation = payload.action
    if operation == "join":
        room = db.query(Room).filter_by(code=payload.code.strip(), off=False).first()
        require(room and user.role == "学生", "邀请码无效", 400)
        db.merge(Member(room=room.id, uid=user.id))
        return
    if operation == "mark":
        require(
            db.query(Answer)
            .join(Run, Run.id == Answer.run)
            .filter(Run.uid == user.id, Answer.qid == payload.id, Run.status == "done")
            .first()
        )
        db.merge(Mark(uid=user.id, qid=payload.id, at=now()))
        return
    if operation in ["leave", "remove"]:
        uid = user.id if operation == "leave" else payload.target
        if operation == "remove":
            owned_record(db, Room, payload.id, user)
        db.query(Member).filter_by(room=payload.id, uid=uid).delete()
        db.query(Run).filter_by(room=payload.id, uid=uid, status="active").update(
            dict(status="dropped")
        )
        return
    require_teacher(user)
    if operation in ["renew", "link"]:
        room = owned_record(db, Room, payload.id, user)
        if operation == "renew":
            room.code = secrets.token_hex(4)
            return
        owned_record(db, Course, payload.target, user)
        assignment = db.get(Link, (room.id, payload.target))
        if assignment:
            db.delete(assignment)
            db.query(Run).filter_by(
                room=room.id, course=payload.target, status="active"
            ).update(dict(status="dropped"))
        else:
            add(db, Link, room=room.id, course=payload.target)
        return
    update_availability(db, user, payload)


def update_availability(db: Session, user: User, payload: Action):
    operation = payload.action
    model = {"room": Room, "course": Course, "node": Node, "question": Question}.get(
        payload.kind
    )
    require(model)
    record = db.get(model, payload.id)
    require(record)
    if model in [Room, Course]:
        owned_record(db, model, payload.id, user)
    else:
        owned_record(db, Course, record.course, user)
    if operation == "archive":
        record.off = not record.off
        if record.off and model in [Room, Course]:
            db.query(Run).filter_by(
                status="active", **{payload.kind: payload.id}
            ).update(dict(status="dropped"))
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
