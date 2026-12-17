from typing import NamedTuple, TypedDict

from app.errors import require
from app.practice.grading import blank
from app.storage.database import rows
from app.storage.models import Answer, Mark, Run


class MasteryTrace(TypedDict):
    before: float
    correct: float
    wrong: float
    rate: float
    posterior: float
    after: float
    empty: bool


INITIAL_MASTERY = 0.2
GUESS = 0.2
SLIP = 0.1
LEARN = 0.1


def update(prior: float, score_ratio: float, empty: bool = False) -> MasteryTrace:
    """按得分率插值两种观测。未作答是错误观测，跳过学习转移。"""
    correct = prior * (1 - SLIP) / (prior * (1 - SLIP) + (1 - prior) * GUESS)
    wrong = prior * SLIP / (prior * SLIP + (1 - prior) * (1 - GUESS))
    posterior = score_ratio * correct + (1 - score_ratio) * wrong
    after = posterior if empty else posterior + (1 - posterior) * LEARN
    return MasteryTrace(
        before=prior,
        correct=correct,
        wrong=wrong,
        rate=score_ratio,
        posterior=posterior,
        after=after,
        empty=empty,
    )


def history(db, uid, course):
    return (
        db.query(Answer, Run)
        .join(Run, Run.id == Answer.run)
        .filter(Run.uid == uid, Run.course == course, Run.status == "done")
        .order_by(Run.end, Run.id, Answer.id)
        .all()
    )


def replay(db, uid, course, topics, stamp):
    """按原始交卷顺序回放。补批早期题目时，后续报告的先验也要随之修正。"""
    states = {}
    for answer, run in history(db, uid, course):
        if answer.topic not in topics or answer.score is None:
            continue
        trace = update(
            states.get(answer.topic, INITIAL_MASTERY),
            answer.score / answer.snap["points"],
            blank(answer.value),
        )
        if trace != answer.trace:
            answer.trace = trace
            run.updated = stamp
        states[answer.topic] = trace["after"]


class LearningProgress(NamedTuple):
    states: dict[int, tuple[float, int]]
    last_attempt: dict[int, tuple[int, int]]
    errors: dict[int, int]
    pending: set[int]
    recent: set[int]


def progress(db, uid, course) -> LearningProgress:
    states = {}
    last_attempt = {}
    errors = {}
    pending = set()
    runs = []
    marks = {m.qid: m.at for m in rows(db, Mark, uid=uid)}
    for answer, run in history(db, uid, course):
        if not runs or runs[-1] != run.id:
            runs.append(run.id)
        last_attempt[answer.qid] = (run.end, run.id)
        if answer.score is None:
            pending.add(answer.qid)
            continue
        states[answer.topic] = (answer.trace["after"], run.end)
        if answer.score < answer.snap["points"]:
            errors[answer.qid] = [0, run.end]
        elif answer.qid in errors:
            errors[answer.qid][0] = min(2, errors[answer.qid][0] + 1)
    for question, entry in errors.items():
        if marks.get(question, 0) >= entry[1]:
            entry[0] = 2
    return LearningProgress(
        states,
        last_attempt,
        {question: values[0] for question, values in errors.items()},
        pending,
        set(runs[-3:]),
    )


def mark_mastered(db, uid, question_id, stamp):

    require(
        db.query(Answer)
        .join(Run, Run.id == Answer.run)
        .filter(Run.uid == uid, Answer.qid == question_id, Run.status == "done")
        .first()
    )
    db.merge(Mark(uid=uid, qid=question_id, at=stamp))
