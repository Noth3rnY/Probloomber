import math
import random
from typing import Literal

from pydantic import BaseModel, Field

from app.practice.mastery import INITIAL_MASTERY, progress
from app.storage.database import rows
from app.storage.models import Node, Question


class Plan(BaseModel):
    course: int
    room: int
    mode: Literal["智能", "专项", "错题", "强化"] = "智能"
    count: int = Field(default=10, ge=1, le=30)
    minutes: int = Field(default=0, ge=0, le=60)
    low: float = 0
    high: float = 1
    topics: list[int] = []
    kinds: list[str] = []
    ids: list[int] = []
    confirm: bool = False


def target_difficulty(state: tuple[float, int] | None) -> float:
    return 0.6 if state is None else 0.9 - 0.7 * state[0]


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

        def rank(question, preferred_group=preferred_group):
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
