from typing import Literal

from pydantic import BaseModel, Field

from app.errors import RequestError
from app.errors import require as check_access
from app.storage.database import add
from app.storage.models import Material, Node, Question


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
            raise RequestError(400, msg)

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


def save_question(
    db, course: int, question: QuestionInput, question_id: int = 0
) -> int:
    validate(db, course, question)
    record = (
        db.get(Question, question_id)
        if question_id
        else add(db, Question, course=course)
    )
    check_access(record and record.course == course)
    record.topic = question.topic
    record.body = question.model_dump()
    return record.id
