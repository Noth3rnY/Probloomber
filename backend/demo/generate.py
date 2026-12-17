import math
from io import BytesIO

from argon2 import PasswordHasher
from PIL import Image, ImageDraw

from app.practice.mastery import replay
from app.practice.runs import finish, start
from app.storage.database import add, rows
from app.storage.images import image
from app.storage.models import (
    Answer,
    Course,
    Link,
    Member,
    Node,
    Question,
    Room,
    User,
    now,
)
from demo.questions import english, python_bank, rng, structures


def cover(i):
    im = Image.new("RGB", (960, 360), ["#cedffb", "#d3eee7", "#ffdfc9"][i])
    d = ImageDraw.Draw(im)
    for j in range(24):
        x = 340 + j * 21
        y = 155 + int(80 * math.sin(j / 5 + i))
        col = ["#526fb6", "#268372", "#c66948"][i]
        if i == 0:
            d.ellipse((x, y - 100, x + 240, y + 140), outline=col, width=3)
        elif i == 1:
            d.rounded_rectangle((x, y - 110, x + 116, y + 90), 20, outline=col, width=4)
        else:
            d.arc((x - 200, y - 180, x + 200, y + 220), 0, 190, fill=col, width=4)
    b = BytesIO()
    im.save(b, format="PNG")
    return image(b.getvalue())


def seed(db):
    if db.query(User).count():
        raise SystemExit("仅可在空库初始化演示数据")
    password = PasswordHasher().hash("Study2026!")
    teachers = [
        add(
            db, User, login=f"teacher{i + 1}", role="教师", name=name, password=password
        )
        for i, name in enumerate(["林知远", "周雨青"])
    ]
    courses = []
    rooms = []
    for i, (title, create_questions) in enumerate(
        zip(["数据结构", "Python", "初中英语"], [structures, python_bank, english])
    ):
        owner = teachers[i // 2].id
        course = add(
            db,
            Course,
            name=title,
            owner=owner,
            cover=cover(i),
            intro=[
                "线性结构、树、图、查找与排序",
                "从基本运算到生成器",
                "词汇变化与阅读理解",
            ][i],
        )
        courses.append(course)
        create_questions(db, course)
        room = add(
            db,
            Room,
            owner=owner,
            name=["计算机一班", "计算机二班", "英语一班"][i],
            code=f"STUDY00{i + 1}",
        )
        rooms.append(room)
        for assigned_course in courses[:2] if i == 1 else [course]:
            add(db, Link, room=room.id, course=assigned_course.id)
    pools = [rows(db, Question, course=course.id) for course in courses]
    for i in range(40):
        student = add(
            db,
            User,
            login=f"student{i + 1:02}",
            name=["陈", "李", "张", "宋", "徐"][i // 8]
            + ["明", "雨", "思远", "小满", "知夏", "墨", "清", "晨"][i % 8],
            role="学生",
            password=password,
            number=str(26001 + i),
        )
        for room in [rooms[i % 2], rooms[2]]:
            add(db, Member, room=room.id, uid=student.id)
        for j in range(10 + i % 21):
            course_index = rng.choice([0, i % 2, 2])
            course = courses[course_index]
            questions = rng.sample(pools[course_index], 5)
            stamp = now() - int((10 + i % 21 - j) * 59 * 86400 / (10 + i % 21))
            run = start(
                db,
                student.id,
                rooms[2 if course_index == 2 else i % 2].id,
                course.id,
                "智能",
                0,
                questions,
                stamp,
            )
            responses = {}
            for answer in rows(db, Answer, run=run.id):
                snapshot = answer.snap
                ok = rng.random() < 0.45 + 0.05 * (i % 9)
                responses[str(answer.id)] = (
                    snapshot["keys"]
                    if ok
                    else (
                        [
                            next(
                                str(o)
                                for o in snapshot["order"]
                                if str(o) not in snapshot["keys"]
                            )
                        ]
                        if snapshot["options"]
                        else ["-1"]
                    )
                )
                if rng.random() < 0.04:
                    responses[str(answer.id)] = []
            finish(db, run, responses, stamp + rng.randint(90, 500), False)
            for answer in rows(db, Answer, run=run.id):
                if answer.score is None and j < 7 + i % 21:
                    answer.score = rng.randint(3, 10)
                    answer.comment = "请核对中间步骤。"
        for course in courses:
            replay(
                db,
                student.id,
                course.id,
                {n.id for n in rows(db, Node, course=course.id)},
                now(),
            )
    print([len(p) for p in pools])
