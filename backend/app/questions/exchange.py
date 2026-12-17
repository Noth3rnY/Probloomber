import json
import re
import zipfile
from io import BytesIO

from openpyxl import Workbook, load_workbook
from sqlalchemy.exc import StatementError

from app.errors import RequestError
from app.questions.authoring import QuestionInput, save_question, validate
from app.storage.database import add, rows
from app.storage.images import image, uploads
from app.storage.models import Material, Node, Question

COLUMNS = [
    "chapter",
    "topic",
    "kind",
    "text",
    "options",
    "keys",
    "points",
    "difficulty",
    "secondary",
    "material",
    "materialText",
    "manual",
    "ignoreCase",
    "trim",
    "shuffle",
    "published",
    "explanation",
    "rubric",
]


def export_bank(db, course_id, file_format):
    nodes = {node.id: node for node in rows(db, Node, course=course_id)}
    data = []
    for question in rows(db, Question, course=course_id):
        content = question.body.copy()
        node = nodes[question.topic]
        material = (
            db.get(Material, content["material"]) if content["material"] else None
        )
        content.update(
            chapter=nodes[node.parent].name,
            topic=node.name,
            secondary=[
                [nodes[nodes[k].parent].name, nodes[k].name]
                for k in content["secondary"]
            ],
            material=material.name if material else "",
            materialText=material.body if material else "",
        )
        data.append(content)
    out = BytesIO()
    ext = "xlsx"
    if file_format == "zip":
        ext = "zip"
        raw = json.dumps(data, ensure_ascii=False)
        with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("questions.json", raw)
            for name in set(re.findall(r"/api/uploads/([0-9a-f]{32}\.\w+)", raw)):
                if (uploads / name).is_file():
                    archive.write(uploads / name, "uploads/" + name)
    else:
        workbook = Workbook()
        sheet = workbook.active
        sheet.append(COLUMNS)
        if file_format == "template":
            data = [
                {
                    "chapter": "基础",
                    "topic": "数值",
                    "kind": "单选",
                    "text": "1 + 1 等于多少？",
                    "options": ["1", "2", "3"],
                    "keys": ["1"],
                    "points": 10,
                    "difficulty": 0.9,
                }
            ]
        for content in data:
            sheet.append(
                [
                    json.dumps(content[k], ensure_ascii=False)
                    if isinstance(content.get(k), list)
                    else content.get(k)
                    for k in COLUMNS
                ]
            )
            for cell in sheet[sheet.max_row]:
                if cell.data_type == "f":
                    cell.data_type = "s"
        workbook.save(out)
    return out.getvalue(), ext


def parse_bank(name, data):
    if len(data) > 25000000:
        raise ValueError("超过 25 MB")
    ext = name.lower().split(".")[-1]
    pictures = {}
    if ext in ("xlsx", "zip"):
        archive = zipfile.ZipFile(BytesIO(data))
        if sum(i.file_size for i in archive.infolist()) > 60000000:
            raise ValueError("解压后超过 60 MB")
    if ext == "xlsx":
        records = iter(
            load_workbook(BytesIO(data), read_only=True, data_only=True).active.values
        )
        head = next(records)
        lines = [dict(zip(head, r)) for r in records if any(r)]
    else:
        raw = (archive.read("questions.json") if ext == "zip" else data).decode(
            "utf-8-sig"
        )
        if ext == "zip":
            for k in set(re.findall(r"/api/uploads/([0-9a-f]{32}\.\w+)", raw)):
                f = archive.read("uploads/" + k)
                url = image(f, False)
                pictures[url.split("/")[-1]] = f
                raw = raw.replace("/api/uploads/" + k, url)
        lines = json.loads(raw)
    if not isinstance(lines, list) or not lines:
        raise ValueError("题库应为非空数组")

    return lines, pictures, 2 if ext == "xlsx" else 1


def parse_question(db, course_id, item):
    def get_node(name, parent=0):
        if not name:
            raise ValueError("缺少章节或知识点")
        return (
            db.query(Node).filter_by(course=course_id, parent=parent, name=name).first()
            or add(db, Node, course=course_id, parent=parent, name=name)
        ).id

    content = {k: v for k, v in item.items() if v is not None and v != ""}
    for k in ["options", "keys", "secondary"]:
        if isinstance(content.get(k), str):
            content[k] = json.loads(content[k])
    content["topic"] = get_node(content["topic"], get_node(content.get("chapter")))
    content["secondary"] = [
        get_node(topic, get_node(chapter))
        for chapter, topic in content.get("secondary", [])
    ]
    if content.get("material"):
        kw = {
            "course": course_id,
            "name": content["material"],
            "body": content.get("materialText", ""),
        }
        content["material"] = (
            db.query(Material).filter_by(**kw).first() or add(db, Material, **kw)
        ).id
    return QuestionInput(**content)


def read_bank(db, course_id, name, data, confirm):
    lines, pictures, first_row = parse_bank(name, data)

    errors = []
    for idx, item in enumerate(lines, first_row):
        try:
            body = parse_question(db, course_id, item)
            if confirm:
                save_question(db, course_id, body)
            else:
                validate(db, course_id, body)
        except (
            RequestError,
            ValueError,
            TypeError,
            KeyError,
            AttributeError,
            OverflowError,
            StatementError,
        ) as e:
            errors.append(f"第 {idx} 行：{str(e)[:160]}")
    if not confirm or errors:
        db.rollback()
    else:
        for file, pic in pictures.items():
            (uploads / file).write_bytes(pic)
    return {"count": len(lines), "errors": errors}
