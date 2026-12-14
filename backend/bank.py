import json
import re
import secrets
import zipfile
from io import BytesIO
from typing import Literal

from fastapi import HTTPException, Response
from openpyxl import Workbook, load_workbook
from PIL import Image
from pydantic import BaseModel, Field

from db import Material, Node, Question, add, rows, uploads


class QuestionInput(BaseModel):
    topic: int
    text: str = Field(min_length=1)
    kind: Literal["单选", "多选", "判断", "填空", "简答"]
    points: float = Field(default=10, gt=0, le=1000)
    difficulty: float = Field(default=0.6, ge=0, le=1)
    secondary: list[int] = []
    material: int = 0
    options: list[str] = []
    keys: list[str] = []
    manual: bool = False
    ignoreCase: bool = False
    trim: bool = True
    shuffle: bool = True
    published: bool = True
    explanation: str = ""
    rubric: str = ""


def validate(db, course, content):
    def require(ok, msg):
        if not ok:
            raise HTTPException(400, msg)

    for topic in [content.topic] + content.secondary:
        node = db.get(Node, topic)
        require(node and node.course == course and node.parent, "请选择有效知识点")
    if content.material:
        material = db.get(Material, content.material)
        require(material and material.course == course, "材料不存在")
    if content.kind in ["简答", "填空"]:
        content.options = []
        content.shuffle = False
        content.manual = content.manual or content.kind == "简答"
    else:
        content.manual = False
        if content.kind == "判断":
            content.options = ["正确", "错误"]
            content.shuffle = False
    if not content.published:
        return
    require(content.keys and all(k.strip() for k in content.keys), "请提供答案")
    if content.manual:
        require(content.rubric.strip(), "请填写评分说明")
    if content.kind not in ["填空", "简答"]:
        require(
            len(content.options) >= 2 and all(k.strip() for k in content.options),
            "请填写选项",
        )
        require(
            len(content.keys) == len(set(content.keys))
            and set(content.keys) <= {str(i) for i in range(len(content.options))},
            "正确答案索引无效",
        )
        require(content.kind == "多选" or len(content.keys) == 1, "请选择一个答案")


def image(data, save=True):
    try:
        if len(data) > 5000000:
            raise ValueError
        im = Image.open(BytesIO(data))
        ext = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp"}[im.format]
        if im.width * im.height > 20000000:
            raise ValueError
        im.verify()
    except Exception:
        raise HTTPException(400, "仅支持不超过 5 MB 的 JPG、PNG、WebP 图片")
    name = secrets.token_hex(16) + "." + ext
    if save:
        (uploads / name).write_bytes(data)
    return "/api/uploads/" + name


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
                dict(
                    chapter="基础",
                    topic="数值",
                    kind="单选",
                    text="1 + 1 等于多少？",
                    options=["1", "2", "3"],
                    keys=["1"],
                    points=10,
                    difficulty=0.9,
                )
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
    return Response(
        out.getvalue(),
        media_type="application/octet-stream",
        headers={"Content-Disposition": f"attachment; filename=questions.{ext}"},
    )


def read_bank(db, course_id, name, data, confirm):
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

    def get_node(name, parent=0):
        if not name:
            raise ValueError("缺少章节或知识点")
        return (
            db.query(Node).filter_by(course=course_id, parent=parent, name=name).first()
            or add(db, Node, course=course_id, parent=parent, name=name)
        ).id

    errors = []
    for idx, item in enumerate(lines, 2 if ext == "xlsx" else 1):
        try:
            content = {k: v for k, v in item.items() if v is not None and v != ""}
            for k in ["options", "keys", "secondary"]:
                if isinstance(content.get(k), str):
                    content[k] = json.loads(content[k])
            content["topic"] = get_node(
                content["topic"], get_node(content.get("chapter"))
            )
            content["secondary"] = [
                get_node(topic, get_node(chapter))
                for chapter, topic in content.get("secondary", [])
            ]
            if content.get("material"):
                kw = dict(
                    course=course_id,
                    name=content["material"],
                    body=content.get("materialText", ""),
                )
                content["material"] = (
                    db.query(Material).filter_by(**kw).first()
                    or add(db, Material, **kw)
                ).id
            body = QuestionInput(**content)
            validate(db, course_id, body)
            if confirm:
                add(
                    db,
                    Question,
                    course=course_id,
                    topic=body.topic,
                    body=body.model_dump(),
                )
        except Exception as e:
            errors.append(f"第 {idx} 行：{str(e)[:160]}")
    if not confirm or errors:
        db.rollback()
    else:
        for file, pic in pictures.items():
            (uploads / file).write_bytes(pic)
    return dict(count=len(lines), errors=errors)
