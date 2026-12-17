"""按角色查询可见的课程、成员和作答摘要。"""

from fastapi import APIRouter
from sqlalchemy.orm import Session

from app.api.dependencies import authenticated_user, database_session
from app.api.responses import Dashboard
from app.practice.grading import blank
from app.practice.mastery import progress
from app.storage.database import fields, rows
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

router = APIRouter()


@router.get("/api/dashboard", operation_id="dashboard")
def dashboard(
    user: User = authenticated_user, db: Session = database_session
) -> Dashboard:
    is_teacher = user.role == "教师"
    rooms = (
        rows(db, Room, owner=user.id)
        if is_teacher
        else db.query(Room)
        .join(Member, Member.room == Room.id)
        .filter(Member.uid == user.id, Room.off.is_(False))
        .all()
    )
    room_ids = [record.id for record in rooms]
    links = db.query(Link).filter(Link.room.in_(room_ids)).all()
    courses = (
        rows(db, Course, owner=user.id)
        if is_teacher
        else db.query(Course)
        .filter(
            Course.id.in_([assignment.course for assignment in links]),
            Course.off.is_(False),
        )
        .all()
    )
    course_ids = [course.id for course in courses]
    runs = db.query(Run).filter(Run.course.in_(course_ids), Run.status != "dropped")
    if not is_teacher:
        runs = runs.filter_by(uid=user.id)
    runs = runs.all()
    members = (
        db.query(Member).filter(Member.room.in_(room_ids)).all() if is_teacher else []
    )
    users = (
        {member.uid for member in members}
        | {record.uid for record in runs}
        | {course.owner for course in courses}
    )
    questions = db.query(Question).filter(Question.course.in_(course_ids)).all()
    summaries = answer_summaries(db, runs, is_teacher)
    return {
        "me": fields(user, "password"),
        "rooms": [
            fields(record) if is_teacher else fields(record, "code") for record in rooms
        ],
        "courses": [fields(course) for course in courses],
        "links": [fields(assignment) for assignment in links],
        "members": [fields(member) for member in members],
        "users": [
            fields(person, "password", "login")
            for person in db.query(User).filter(User.id.in_(users))
        ],
        "nodes": [
            fields(node) for node in db.query(Node).filter(Node.course.in_(course_ids))
        ],
        "materials": [
            fields(material)
            for material in db.query(Material).filter(Material.course.in_(course_ids))
        ]
        if is_teacher
        else [],
        "questions": [
            fields(question) if is_teacher else fields(question, "body")
            for question in questions
            if is_teacher or question.body["published"] and not question.off
        ],
        "runs": [fields(record) for record in runs],
        "answers": summaries,
        "errors": {}
        if is_teacher
        else {course: progress(db, user.id, course).errors for course in course_ids},
    }


def answer_summaries(db, runs, is_teacher):
    answer_rows = (
        db.query(
            Answer.id,
            Answer.run,
            Answer.topic,
            Answer.qid,
            Answer.score,
            Answer.trace,
            Answer.snap["points"].as_float().label("points"),
            Answer.snap["kind"].as_string().label("kind"),
            Answer.value,
        )
        .filter(
            Answer.run.in_([record.id for record in runs if record.status == "done"])
        )
        .all()
    )
    summaries = []
    for item in answer_rows:
        info = dict(item._mapping)
        info["answered"] = not blank(item.value)
        if not is_teacher:
            del info["value"]
        summaries.append(info)
    return summaries
