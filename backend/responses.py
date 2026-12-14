"""前端可见的响应字段。答题和交卷后使用不同结构，避免提前下发答案。"""

from typing import Literal, NotRequired, TypedDict


class Person(TypedDict):
    id: int
    name: str
    role: Literal["学生", "教师"]
    number: str
    avatar: str
    created: int
    last: int


class Account(Person):
    login: str


class Classroom(TypedDict):
    id: int
    owner: int
    name: str
    intro: str
    off: bool
    code: NotRequired[str]


class CourseInfo(TypedDict):
    id: int
    owner: int
    name: str
    intro: str
    off: bool
    cover: str


class Enrollment(TypedDict):
    room: int
    uid: int


class CourseAssignment(TypedDict):
    room: int
    course: int


class KnowledgeNode(TypedDict):
    id: int
    course: int
    parent: int
    name: str
    off: bool


class SharedMaterial(TypedDict):
    id: int
    course: int
    name: str
    body: str


class QuestionContent(TypedDict):
    topic: int
    kind: Literal["单选", "多选", "判断", "填空", "简答"]
    text: str
    options: list[str]
    keys: list[str]
    points: float
    difficulty: float
    secondary: list[int]
    material: int
    manual: bool
    ignoreCase: bool
    trim: bool
    shuffle: bool
    published: bool
    explanation: str
    rubric: str


class QuestionRecord(TypedDict):
    id: int
    course: int
    topic: int
    off: bool
    body: NotRequired[QuestionContent]


class RunInfo(TypedDict):
    id: int
    uid: int
    room: int
    course: int
    mode: str
    start: int
    deadline: int | None


class PracticeRun(RunInfo):
    end: int | None
    updated: int | None
    status: str


class MasteryTrace(TypedDict):
    before: float
    correct: float
    wrong: float
    rate: float
    posterior: float
    after: float
    empty: bool


class AnswerSummary(TypedDict):
    id: int
    run: int
    topic: int
    qid: int
    score: float | None
    trace: MasteryTrace | None
    points: float
    kind: str
    answered: bool
    value: NotRequired[list[str]]


class Dashboard(TypedDict):
    me: Account
    rooms: list[Classroom]
    courses: list[CourseInfo]
    members: list[Enrollment]
    links: list[CourseAssignment]
    users: list[Person]
    nodes: list[KnowledgeNode]
    materials: list[SharedMaterial]
    questions: list[QuestionRecord]
    runs: list[PracticeRun]
    answers: list[AnswerSummary]
    errors: dict[int, dict[int, int]]


class Prompt(TypedDict):
    kind: str
    text: str
    options: list[str]
    order: list[int]
    points: float
    materialText: str
    blanks: int


class PracticeItem(TypedDict):
    id: int
    snap: Prompt


class Snapshot(QuestionContent):
    order: list[int]
    topicName: str
    chapter: str
    related: list[str]
    materialText: str


class Recommendation(TypedDict):
    id: int
    topic: str
    text: str


class ReviewedAnswer(TypedDict):
    id: int
    run: int
    qid: int
    topic: int
    snap: Snapshot
    value: list[str]
    score: float | None
    trace: MasteryTrace | None
    comment: str
    recommend: list[Recommendation]


class ActivePractice(RunInfo):
    end: None
    updated: None
    status: Literal["active"]
    items: list[PracticeItem]
    server: int


class PracticeReport(RunInfo):
    end: int
    updated: int
    status: Literal["done"]
    items: list[ReviewedAnswer]
    server: int


class ImportResult(TypedDict):
    count: int
    errors: list[str]


class Started(TypedDict):
    id: int


class Shortage(TypedDict):
    available: int
