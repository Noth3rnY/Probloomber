from app.errors import require
from app.storage.database import add
from app.storage.models import Course, Link, Member, Room, Run


def is_enrolled(db, uid, room_id, course_id):
    return (
        db.get(Member, (room_id, uid))
        and db.get(Link, (room_id, course_id))
        and not db.get(Room, room_id).off
        and not db.get(Course, course_id).off
    )


def join(db, user, code):
    room = db.query(Room).filter_by(code=code.strip(), off=False).first()
    require(room and user.role == "学生", "邀请码无效", 400)
    db.merge(Member(room=room.id, uid=user.id))


def remove_member(db, room_id, uid):
    db.query(Member).filter_by(room=room_id, uid=uid).delete()
    db.query(Run).filter_by(room=room_id, uid=uid, status="active").update(
        {"status": "dropped"}
    )


def toggle_course(db, room_id, course_id):
    assignment = db.get(Link, (room_id, course_id))
    if assignment:
        db.delete(assignment)
        db.query(Run).filter_by(room=room_id, course=course_id, status="active").update(
            {"status": "dropped"}
        )
    else:
        add(db, Link, room=room_id, course=course_id)
