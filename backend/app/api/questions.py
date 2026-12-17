"""题目录入和题库交换。"""

from typing import Literal

from fastapi import APIRouter, HTTPException, Response, UploadFile
from sqlalchemy.orm import Session

from app.access import owned_record
from app.api.dependencies import database_session, teacher_user
from app.api.responses import ImportResult
from app.errors import RequestError
from app.questions.authoring import QuestionInput
from app.questions.authoring import save_question as store_question
from app.questions.exchange import export_bank, read_bank
from app.storage.models import Course, User

router = APIRouter()


@router.post("/api/questions/{course}", operation_id="saveQuestion")
def save_question(
    course: int,
    question: QuestionInput,
    id: int = 0,
    user: User = teacher_user,
    db: Session = database_session,
) -> int:
    owned_record(db, Course, course, user)
    return store_question(db, course, question, id)


@router.post("/api/import/{course}", operation_id="importBank")
def load(
    course: int,
    file: UploadFile,
    confirm: bool = False,
    user: User = teacher_user,
    db: Session = database_session,
) -> ImportResult:
    owned_record(db, Course, course, user)
    try:
        return read_bank(db, course, file.filename, file.file.read(25000001), confirm)
    except RequestError:
        raise
    except Exception as e:
        raise HTTPException(400, "格式错误 " + str(e)[:240]) from e


@router.get("/api/export/{course}", operation_id="exportBank")
def export(
    course: int,
    format: Literal["xlsx", "zip", "template"],
    user: User = teacher_user,
    db: Session = database_session,
):
    owned_record(db, Course, course, user)
    data, ext = export_bank(db, course, format)
    return Response(
        data,
        media_type="application/octet-stream",
        headers={"Content-Disposition": f"attachment; filename=questions.{ext}"},
    )
