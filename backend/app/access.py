from app.courses.classrooms import is_enrolled
from app.errors import require
from app.storage.models import Course, Room, Run


def owned_record(db, model, id, user):
    record = db.get(model, id)
    require(record and record.owner == user.id)
    return record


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
