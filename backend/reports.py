"""答题时只投影可见字段，已交卷时按最新掌握状态推荐同类题。"""

from sqlalchemy.orm import Session

from db import Answer, Node, Run, fields, now, rows
from tracking import pool, progress, target_difficulty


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
                dict(id=q.id, text=q.body["text"], topic=db.get(Node, q.topic).name)
                for q in related_questions(answer, candidates, student)
            ]
        items.append(fields(answer) | {"recommend": recommendations})
    return report | {"items": items}


def related_questions(answer, candidates, student):
    topics = {answer.topic, *answer.snap["secondary"]}

    def rank(question):
        target = target_difficulty(student.states.get(question.topic))
        return (
            question.id in student.pending,
            question.topic != answer.topic,
            question.id in student.last_attempt,
            abs(question.body["difficulty"] - target),
        )

    matches = [
        q for q in candidates if topics.intersection([q.topic, *q.body["secondary"]])
    ]
    return sorted(matches, key=rank)[:3]
