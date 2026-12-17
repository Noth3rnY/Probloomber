import random

from app.errors import require
from app.practice.grading import blank, grade
from app.practice.mastery import replay
from app.practice.selection import Plan, choose
from app.storage.database import add, rows
from app.storage.models import (
    Answer,
    Material,
    Node,
    Run,
    now,
)


def begin_practice(db, uid: int, plan: Plan):
    require(
        not rows(db, Run, uid=uid, course=plan.course, status="active"),
        "请先完成当前练习",
        409,
    )
    questions = choose(db, uid, plan.course, plan)
    require(questions, "没有符合条件的题目", 400)
    if len(questions) < plan.count and not plan.confirm:
        return {"available": len(questions)}
    return {
        "id": start(
            db,
            uid,
            plan.room,
            plan.course,
            plan.mode,
            plan.minutes,
            questions,
            now(),
        ).id
    }


def start(db, uid, room, course, mode, minutes, questions, stamp):
    run = add(
        db,
        Run,
        uid=uid,
        room=room,
        course=course,
        mode=mode,
        start=stamp,
        deadline=stamp + minutes * 60 if minutes else None,
    )
    for question in questions:
        snapshot = question.body.copy()
        node = db.get(Node, question.topic)
        snapshot.update(
            topicName=node.name,
            chapter=db.get(Node, node.parent).name,
            related=[db.get(Node, k).name for k in snapshot["secondary"]],
            materialText=db.get(Material, snapshot["material"]).body
            if snapshot["material"]
            else "",
        )
        order = list(range(len(snapshot["options"])))
        if snapshot["shuffle"]:
            random.shuffle(order)
        snapshot["order"] = order
        db.add(Answer(run=run.id, qid=question.id, topic=question.topic, snap=snapshot))
    db.flush()
    return run


def validate_answer(snapshot, values):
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
            len(values) <= (len(snapshot["keys"]) if snapshot["kind"] == "填空" else 1),
            "答案数量错误",
            400,
        )


def finish(db, run, values, stamp, compute=True):
    answers = rows(db, Answer, run=run.id)
    for answer in answers:
        validate_answer(answer.snap, values.get(str(answer.id), []))
    for answer in answers:
        answer.value = values.get(str(answer.id), [])
        answer.score = grade(answer.snap, answer.value)
    run.status = "done"
    run.end = run.updated = stamp
    if compute:
        replay(
            db,
            run.uid,
            run.course,
            {x.topic for x in answers},
            stamp,
        )


def rate_answer(db, run, answer, score, comment):
    require(
        answer.snap["manual"]
        and not blank(answer.value)
        and score <= answer.snap["points"],
        "该评分无效",
        400,
    )
    answer.score = score
    answer.comment = comment
    run.updated = now()
    replay(db, run.uid, run.course, {answer.topic}, run.updated)
