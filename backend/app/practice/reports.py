"""答题时只投影可见字段，已交卷时按最新掌握状态推荐同类题。"""

from sqlalchemy.orm import Session

from app.practice.mastery import progress
from app.practice.selection import pool, related_questions
from app.storage.database import fields, rows
from app.storage.models import Answer, Node, Run, now


def practice_item(answer: Answer) -> dict:
    snapshot = answer.snap
    visible = {
        key: snapshot[key]
        for key in ("kind", "text", "options", "order", "points", "materialText")
    }
    visible["blanks"] = len(snapshot["keys"]) if snapshot["kind"] == "填空" else 0
    return {"id": answer.id, "snap": visible}


def build_report(db: Session, run: Run) -> dict:
    answers = rows(db, Answer, run=run.id)
    report = fields(run) | {"server": now()}
    if run.status == "active":
        return report | {"items": [practice_item(answer) for answer in answers]}

    excluded = {answer.qid for answer in answers}
    candidates = [
        question for question in pool(db, run.course) if question.id not in excluded
    ]
    student = progress(db, run.uid, run.course)
    items = []
    for answer in answers:
        recommendations = []
        if answer.score is not None and answer.score < answer.snap["points"]:
            recommendations = [
                {
                    "id": q.id,
                    "text": q.body["text"],
                    "topic": db.get(Node, q.topic).name,
                }
                for q in related_questions(answer, candidates, student)
            ]
        items.append(fields(answer) | {"recommend": recommendations})
    return report | {"items": items}
