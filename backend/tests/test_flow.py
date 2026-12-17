import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine

import main
from app.api import dependencies
from app.practice.grading import grade
from app.practice.mastery import update
from app.storage.database import rows
from app.storage.models import Answer, Base, Question


def test_bkt():
    assert update(0.5, 0.8)["after"] == pytest.approx(0.70909, abs=0.00001)
    assert update(0.5, 0, True)["after"] == pytest.approx(1 / 9)
    assert (
        grade(
            {"keys": ["0", "2"], "points": 10, "kind": "多选", "manual": False}, ["2"]
        )
        == 5
    )
    assert (
        grade(
            {"keys": ["0", "2"], "points": 10, "kind": "多选", "manual": False},
            ["2", "1"],
        )
        == 0
    )


@pytest.fixture
def database(tmp_path, monkeypatch):
    engine = create_engine(
        "sqlite:///" + (tmp_path / "test.db").as_posix(),
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(engine)
    from sqlalchemy.orm import sessionmaker

    db = sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(dependencies, "DB", db)
    yield db
    engine.dispose()


def post(client, path, **body):
    response = client.post("/api/" + path, json=body)
    assert response.status_code == 200, response.text
    return response.json()


def account(name, role):
    client = TestClient(main.app)
    post(client, "auth", login=name, password="secret1", signup=True, role=role)
    return client


def test_submission_access_and_delayed_grading(database):
    teacher = account("teacher", "教师")
    student = account("student", "学生")
    room_id = post(teacher, "edit", type="room", name="一班")
    course_id = post(teacher, "edit", type="course", name="课程")
    post(teacher, "action", action="link", id=room_id, target=course_id)
    post(
        student,
        "action",
        action="join",
        code=teacher.get("/api/dashboard").json()["rooms"][0]["code"],
    )
    chapter_id = post(teacher, "edit", type="node", name="章", course=course_id)
    topic_id = post(
        teacher, "edit", type="node", name="点", course=course_id, parent=chapter_id
    )
    for kind in ["简答", "填空"]:
        post(
            teacher,
            f"questions/{course_id}",
            topic=topic_id,
            kind=kind,
            keys=["42"],
            text="6×7",
            rubric="乘法",
        )
        run = post(
            student, "practice", course=course_id, room=room_id, count=1, kinds=[kind]
        )["id"]
        item = student.get("/api/run/" + str(run)).json()["items"][0]
        assert set(item["snap"]) == {
            "text",
            "kind",
            "options",
            "order",
            "materialText",
            "points",
            "blanks",
        }
        dashboard = student.get("/api/dashboard").json()
        assert "body" not in dashboard["questions"][0]
        assert "code" not in dashboard["rooms"][0]
        assert "password" not in dashboard["me"]
        invalid = student.post(
            f"/api/run/{run}/submit",
            json={"answers": {str(item["id"]): ["42", "extra"]}},
        )
        assert invalid.status_code == 400
        assert invalid.json() == {"detail": "答案数量错误"}
        assert student.get(f"/api/run/{run}").json()["status"] == "active"
        post(student, f"run/{run}/submit", answers={str(item["id"]): ["42"]})
        post(student, f"run/{run}/submit", answers={})
    assert student.post("/api/rate/1", json={"score": 10}).status_code == 403
    assert account("other", "教师").get("/api/run/1").status_code == 403
    post(teacher, "rate/1", score=7, comment="评语")
    with database() as db:
        assert db.get(Answer, 2).trace["before"] == pytest.approx(
            update(0.2, 0.7)["after"]
        )
        assert db.get(Answer, 2).score == 10
    post(teacher, "rate/1", score=10)
    assert student.get("/api/run/2").json()["items"][0]["trace"][
        "before"
    ] == pytest.approx(update(0.2, 1)["after"])


def test_bank_preview_and_confirm(database):
    teacher = account("teacher", "教师")
    course_id = post(teacher, "edit", type="course", name="课程")
    chapter_id = post(teacher, "edit", type="node", name="章节", course=course_id)
    topic_id = post(
        teacher, "edit", type="node", name="知识点", course=course_id, parent=chapter_id
    )
    for kind in ("填空", "简答"):
        post(
            teacher,
            f"questions/{course_id}",
            topic=topic_id,
            kind=kind,
            text="6×7",
            keys=["42"],
            rubric="乘法",
        )
    invalid = teacher.post(
        "/api/import/1?confirm=true",
        files={
            "file": ("bad.json", b'[{"chapter":"new","topic":"test","text":"?"},null]')
        },
    )
    assert invalid.status_code == 200
    assert len(invalid.json()["errors"]) == 2
    assert len(teacher.get("/api/dashboard").json()["nodes"]) == 2
    for fmt in ["zip", "xlsx"]:
        data = teacher.get(f"/api/export/1?format={fmt}").content
        for confirm in ["false", "true"]:
            result = teacher.post(
                "/api/import/1?confirm=" + confirm,
                files={"file": ("test." + fmt, data)},
            )
            assert result.status_code == 200 and not result.json()["errors"], (
                result.text
            )
    with database() as db:
        assert len(rows(db, Question)) == 8


def test_sampling_and_snapshot(database):
    from app.practice.mastery import progress
    from app.practice.runs import finish, start
    from app.practice.selection import Plan, choose
    from app.questions.authoring import QuestionInput
    from app.storage.database import add
    from app.storage.models import Node

    with database.begin() as db:
        chapter = add(db, Node, name="章节", course=1)
        for i in range(6):
            topic = add(db, Node, name=str(i), course=1, parent=chapter.id)
            for j in range(5):
                body = QuestionInput(
                    topic=topic.id,
                    text=f"题目 {j}",
                    keys=["yes"],
                    kind="填空",
                    difficulty=j / 5,
                )
                add(db, Question, course=1, topic=topic.id, body=body.model_dump())
        plan = Plan(course=1, room=1, count=10)
        chosen = choose(db, 1, 1, plan)
        assert len({q.id for q in chosen}) == 10
        assert len({q.topic for q in chosen}) == 6
        assert max(sum(x.topic == q.topic for x in chosen) for q in chosen) <= 3
        run = start(db, 1, 1, 1, "智能", 0, chosen, 10)
        chosen[0].body = {**chosen[0].body, "text": "修改后"}
        finish(db, run, {}, 20)
        assert rows(db, Answer, run=run.id)[0].snap["text"] != "修改后"
        states, _, errors, _, _ = progress(db, 1, 1)
        assert len(errors) == 10 and all(p < 0.2 for p, _ in states.values())
        plan.mode = "错题"
        assert {q.id for q in choose(db, 1, 1, plan)} == set(errors)


def test_demo_questions(database):
    from app.storage.database import add
    from app.storage.models import Course, Node
    from demo.questions import english, python_bank, structures

    with database.begin() as db:
        for generate, count in [(structures, 200), (python_bank, 100), (english, 100)]:
            course = add(db, Course, name=generate.__name__)
            generate(db, course)
            questions = rows(db, Question, course=course.id)
            assert len(questions) == count
            assert len({q.body["text"] for q in questions}) == count
            for q in questions:
                b = q.body
                assert b["explanation"]
                if not b["manual"]:
                    assert grade(b, b["keys"]) == b["points"]
        assert len([n for n in rows(db, Node) if n.parent]) == 45
        # 检查第二个操作数更大的情形，不能只用题库自身的答案验证判分。
        maximum = next(
            q for q in rows(db, Question) if "max(12, 5 * 3)" in q.body["text"]
        )
        assert maximum.body["options"][int(maximum.body["keys"][0])] == "15"


def test_session_committed_before_login_response(database):
    """收到会话 Cookie 时，另一个数据库连接必须已经能读取会话。"""
    from app.storage.models import Token

    async def observe_response(scope, receive, send):
        async def check_session(message):
            if message["type"] == "http.response.start" and message["status"] == 200:
                with database() as reader:
                    assert reader.query(Token).count() == 1
            await send(message)

        await main.app(scope, receive, check_session)

    client = TestClient(observe_response)
    post(client, "auth", login="test-user", password="secret1", signup=True)
