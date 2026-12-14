"""题目录入和题库交换。"""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, UploadFile
from sqlalchemy.orm import Session

from bank import QuestionInput, export_bank, read_bank, validate
from db import (
    Course,
    Question,
    User,
    add,
)
from dependencies import database_session, owned_record, require, require_teacher
from responses import ImportResult

router = APIRouter()


@router.post("/api/questions/{course}", operation_id="saveQuestion")
def save_question(
    course: int,
    question: QuestionInput,
    id: int = 0,
    user: User = Depends(require_teacher),
    db: Session = database_session,
) -> int:

    owned_record(db, Course, course, user)
    validate(db, course, question)
    record = db.get(Question, id) if id else add(db, Question, course=course)
    require(record and record.course == course)
    record.topic = question.topic
    record.body = question.model_dump()
    return record.id


@router.post("/api/import/{course}", operation_id="importBank")
def load(
    course: int,
    file: UploadFile,
    confirm: bool = False,
    user: User = Depends(require_teacher),
    db: Session = database_session,
) -> ImportResult:
    owned_record(db, Course, course, user)
    try:
        return read_bank(db, course, file.filename, file.file.read(25000001), confirm)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(400, "格式错误 " + str(e)[:240])


@router.get("/api/export/{course}", operation_id="exportBank")
def export(
    course: int,
    format: Literal["xlsx", "zip", "template"],
    user: User = Depends(require_teacher),
    db: Session = database_session,
):
    owned_record(db, Course, course, user)
    return export_bank(db, course, format)
