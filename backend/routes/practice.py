"""组题、提交与主观题批改。"""

from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from db import (
    Answer,
    Course,
    Link,
    Member,
    Room,
    Run,
    User,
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
from reports import build_report
from responses import ActivePractice, PracticeReport, Shortage, Started
from tracking import blank, choose, finish, replay, start

router = APIRouter()


def is_enrolled(db, uid, room_id, course_id):
    return (
        db.get(Member, (room_id, uid))
        and db.get(Link, (room_id, course_id))
        and not db.get(Room, room_id).off
        and not db.get(Course, course_id).off
    )


class Plan(BaseModel):
    course: int
    room: int
    mode: Literal["智能", "专项", "错题", "强化"] = "智能"
    count: int = Field(default=10, ge=1, le=30)
    minutes: int = Field(default=0, ge=0, le=60)
    low: float = 0
    high: float = 1
    topics: list[int] = []
    kinds: list[str] = []
    ids: list[int] = []
    confirm: bool = False


@router.post("/api/practice", operation_id="practice")
def practice(
    payload: Plan, user: User = Depends(current_user), db: Session = database_session
) -> Started | Shortage:
    require(
        user.role == "学生" and is_enrolled(db, user.id, payload.room, payload.course)
    )
    require(
        not rows(db, Run, uid=user.id, course=payload.course, status="active"),
        "请先完成当前练习",
        409,
    )
    questions = choose(db, user.id, payload.course, payload)
    require(questions, "没有符合条件的题目", 400)
    if len(questions) < payload.count and not payload.confirm:
        return {"available": len(questions)}
    return {
        "id": start(
            db,
            user.id,
            payload.room,
            payload.course,
            payload.mode,
            payload.minutes,
            questions,
            now(),
        ).id
    }


def accessible_run(db, user, id):
    run = db.get(Run, id)
    require(run)
    if user.role == "教师":
        owned_record(db, Course, run.course, user)
        owned_record(db, Room, run.room, user)
        require(run.status == "done")
    else:
        require(
            run.uid == user.id
            and (run.status == "done" or is_enrolled(db, user.id, run.room, run.course))
        )
    return run


@router.get("/api/run/{id}", operation_id="report")
def report(
    id: int, user: User = Depends(current_user), db: Session = database_session
) -> ActivePractice | PracticeReport:
    run = accessible_run(db, user, id)
    require(run.status != "dropped")
    return build_report(db, run)


class Submission(BaseModel):
    answers: dict[str, list[str]]


@router.post("/api/run/{id}/submit", operation_id="submitRun")
def submit_run(
    id: int,
    payload: Submission,
    user: User = Depends(current_user),
    db: Session = database_session,
) -> int:
    run = accessible_run(db, user, id)
    require(run.uid == user.id)
    if run.status == "done":
        return id
    require(run.status == "active")
    for answer in rows(db, Answer, run=id):
        values = payload.answers.get(str(answer.id), [])
        snapshot = answer.snap
        if snapshot["options"]:
            require(
                set(values) <= {str(k) for k in snapshot["order"]}
                and len(values) == len(set(values))
                and (snapshot["kind"] == "多选" or len(values) <= 1),
                "选项无效",
                400,
            )
        else:
            require(
                len(values)
                <= (len(snapshot["keys"]) if snapshot["kind"] == "填空" else 1),
                "答案数量错误",
                400,
            )
    finish(db, run, payload.answers, now())
    return id


@router.post("/api/run/{id}/drop", operation_id="dropRun")
def drop(id: int, user: User = Depends(current_user), db: Session = database_session):
    run = accessible_run(db, user, id)
    require(run.uid == user.id and run.status == "active")
    run.status = "dropped"


class Rating(BaseModel):
    score: float = Field(ge=0)
    comment: str = ""


@router.post("/api/rate/{id}", operation_id="rate")
def rate(
    id: int,
    payload: Rating,
    user: User = Depends(require_teacher),
    db: Session = database_session,
):
    answer = db.get(Answer, id)
    require(answer)
    run = accessible_run(db, user, answer.run)
    require(
        answer.snap["manual"]
        and not blank(answer.value)
        and payload.score <= answer.snap["points"],
        "该评分无效",
        400,
    )
    answer.score = payload.score
    answer.comment = payload.comment
    run.updated = now()
    replay(db, run.uid, run.course, {answer.topic}, run.updated)
