import math
import random
from typing import NamedTuple

from db import Answer, Mark, Material, Node, Question, Run, add, rows
from responses import MasteryTrace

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


def blank(values: list[str]) -> bool:
    return not any(value.strip() for value in values)


def grade(snapshot, values):
    if blank(values):
        return 0
    if snapshot["manual"]:
        return None
    keys = snapshot["keys"]
    points = snapshot["points"]
    if snapshot["kind"] == "填空":

        def norm(s):
            if snapshot["trim"]:
                s = s.strip()
            return s.lower() if snapshot["ignoreCase"] else s

        return (
            points
            * sum(
                norm(x) in [norm(y) for y in k.split("|")] for x, k in zip(values, keys)
            )
            / len(keys)
        )
    chosen = set(values)
    return points * len(chosen) / len(keys) if chosen <= set(keys) else 0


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


def finish(db, run, values, stamp, compute=True):
    for answer in rows(db, Answer, run=run.id):
        answer.value = values.get(str(answer.id), [])
        answer.score = grade(answer.snap, answer.value)
    run.status = "done"
    run.end = run.updated = stamp
    if compute:
        replay(
            db,
            run.uid,
            run.course,
            {x.topic for x in rows(db, Answer, run=run.id)},
            stamp,
        )


class LearningProgress(NamedTuple):
    states: dict[int, tuple[float, int]]
    last_attempt: dict[int, tuple[int, int]]
    errors: dict[int, int]
    pending: set[int]
    recent: set[int]


def target_difficulty(state: tuple[float, int] | None) -> float:
    return 0.6 if state is None else 0.9 - 0.7 * state[0]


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


def pool(db, course):
    nodes = {node.id: node for node in rows(db, Node, course=course, off=False)}
    return [
        question
        for question in rows(db, Question, course=course, off=False)
        if question.topic in nodes
        and nodes[question.topic].parent in nodes
        and question.body["published"]
    ]


def choose(db, uid, course, plan):
    states, last_attempt, errors, pending, recent = progress(db, uid, course)
    parents = {node.id: node.parent for node in rows(db, Node, course=course)}
    choices = [
        question
        for question in pool(db, course)
        if (not plan.topics or question.topic in plan.topics)
        and (not plan.kinds or question.body["kind"] in plan.kinds)
        and plan.low <= question.body["difficulty"] <= plan.high
        and (plan.mode != "错题" or errors.get(question.id, 2) < 2)
        and (not plan.ids or question.id in plan.ids)
    ]
    count = min(plan.count, len(choices))
    topic_counts = {}
    chapter_counts = {}
    result = []
    for i in range(count):
        # 每五题分配三道薄弱题、一道新题和一道巩固题。候选不足时仅降低优先级。
        preferred_group = ("薄弱", "薄弱", "未练习", "薄弱", "巩固")[i % 5]

        def rank(question):
            topic_id = question.topic
            state = states.get(topic_id)
            mastery, stamp = state or (INITIAL_MASTERY, 0)
            topic_count = topic_counts.get(topic_id, 0)
            group = "未练习" if not stamp else ("薄弱" if mastery < 0.7 else "巩固")
            delta = abs(question.body["difficulty"] - target_difficulty(state))
            date, previous_run = last_attempt.get(question.id, (0, 0))
            smart = plan.mode == "智能"
            # 元组按先后次序比较，只有更高优先级相同时才比较难度和随机数。
            return (
                question.id in pending,
                smart and topic_count >= math.ceil(count * 0.3),
                smart and group != preferred_group,
                previous_run in recent,
                date > 0,
                errors.get(question.id, 2) == 2,
                delta > 0.100001,
                chapter_counts.get(parents[topic_id], 0) if not stamp else 0,
                topic_count,
                (mastery if group == "薄弱" else stamp) if smart else 0,
                date,
                max(0, delta - 0.1),
                random.random(),
            )

        question = min(choices, key=rank)
        choices.remove(question)
        result.append(question)
        topic_counts[question.topic] = topic_counts.get(question.topic, 0) + 1
        chapter_id = parents[question.topic]
        chapter_counts[chapter_id] = chapter_counts.get(chapter_id, 0) + 1
    return result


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
