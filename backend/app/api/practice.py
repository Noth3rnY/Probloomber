"""组题、提交与主观题批改。"""

from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.access import accessible_run
from app.api.dependencies import (
    authenticated_user,
    database_session,
    teacher_user,
)
from app.api.responses import ActivePractice, PracticeReport, Shortage, Started
from app.courses.classrooms import is_enrolled
from app.errors import require
from app.practice.reports import build_report
from app.practice.runs import begin_practice, finish, rate_answer
from app.practice.selection import Plan
from app.storage.models import Answer, User, now

router = APIRouter()


@router.post("/api/practice", operation_id="practice")
def practice(
    payload: Plan, user: User = authenticated_user, db: Session = database_session
) -> Started | Shortage:
    require(
        user.role == "学生" and is_enrolled(db, user.id, payload.room, payload.course)
    )
    return begin_practice(db, user.id, payload)


@router.get("/api/run/{id}", operation_id="report")
def report(
    id: int, user: User = authenticated_user, db: Session = database_session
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
    user: User = authenticated_user,
    db: Session = database_session,
) -> int:
    run = accessible_run(db, user, id)
    require(run.uid == user.id)
    if run.status == "done":
        return id
    require(run.status == "active")
    finish(db, run, payload.answers, now())
    return id


@router.post("/api/run/{id}/drop", operation_id="dropRun")
def drop(id: int, user: User = authenticated_user, db: Session = database_session):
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
    user: User = teacher_user,
    db: Session = database_session,
):
    answer = db.get(Answer, id)
    require(answer)
    run = accessible_run(db, user, answer.run)
    rate_answer(db, run, answer, payload.score, payload.comment)
