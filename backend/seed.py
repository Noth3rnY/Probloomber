import getpass
import math
import random
import sys
from io import BytesIO

from argon2 import PasswordHasher
from PIL import Image, ImageDraw

from bank import QuestionInput, image, validate
from db import (
    DB,
    Answer,
    Course,
    Link,
    Material,
    Member,
    Node,
    Question,
    Room,
    Token,
    User,
    add,
    now,
    rows,
)
from tracking import finish, replay, start

rng = random.Random(84)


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


def add_numeric_questions(db, course, chapter, name, problems):
    topic = make_topic(db, course, chapter, name)
    for i, (prompt, answer, explanation) in enumerate(problems):
        answer = str(answer)
        kind = [
            "单选",
            "填空",
            "判断",
            "单选",
            "填空",
            "多选",
            "简答",
            "判断",
            "填空",
            "单选",
        ][i % 10]
        options = []
        keys = [answer]
        rubric = ""
        if kind in ["单选", "多选"]:
            num = int(answer)
            choices = [num, num + 1, num + 3, num + 5]
            rng.shuffle(choices)
            options = list(map(str, choices))
            keys = [str(choices.index(num))]
            if kind == "多选":
                prompt += " 请选择所有不小于结果且不超过结果加 3 的数。"
                keys = [str(k) for k, v in enumerate(choices) if num <= v <= num + 3]
        if kind == "判断":
            truth = rng.choice([True, False])
            prompt += f" 有人给出的答案为 {answer if truth else int(answer) + 1}，判断是否正确。"
            keys = ["0" if truth else "1"]
        if kind == "简答":
            prompt += " 写出推导过程。"
            rubric = "结果正确 4 分，推导过程 6 分。"
        add_question(
            db, course, topic, kind, prompt, keys, explanation, options, rubric, i
        )


def add_question(
    db, course, topic, kind, prompt, keys, explanation, options, rubric, i, m=0
):
    content = QuestionInput(
        topic=topic.id,
        kind=kind,
        text=prompt,
        options=options,
        keys=keys,
        explanation=explanation,
        rubric=rubric,
        material=m,
        difficulty=round(0.88 - i * 0.066, 2),
    )
    validate(db, course.id, content)
    add(db, Question, course=course.id, topic=topic.id, body=content.model_dump())


def structures(db, course):
    topics = [
        (
            "线性结构",
            "顺序表",
            "个元素的顺序表，在第 {k} 个元素前插入一项，需移动多少项？",
            "删除第 {k} 项需移动多少项？",
            lambda n, k: (n - k + 1, n - k),
            "插入时从目标项开始后移，删除时从其后一项开始前移。",
        ),
        (
            "线性结构",
            "链表",
            "个结点的无头单链表，从首结点到第 {k} 个结点移动指针多少次？",
            "从第 {k} 个结点到末结点还需经过多少条边？",
            lambda n, k: (k - 1, n - k),
            "两个结点间的边数等于序号之差。",
        ),
        (
            "线性结构",
            "栈",
            "个数按 1 至 {n} 依次入栈，全部入栈后第 {k} 个弹出的数是多少？",
            "弹出 {k} 个数后栈内还剩多少项？",
            lambda n, k: (n + 1 - k, n - k),
            "栈按后进先出的顺序弹出。",
        ),
        (
            "线性结构",
            "队列",
            "个人按编号 1 到 {n} 排队，已有 {k} 人离队，当前队首编号是多少？",
            "若再加入 2 人，出队 {k} 人后有多少人？",
            lambda n, k: (k + 1, n + 2 - k),
            "队列按先进先出处理，人数按入队与出队数量增减。",
        ),
        (
            "线性结构",
            "循环队列",
            "个存储单元的循环队列保留一个空位，已有 {k} 项，还能入队几项？",
            "尾指针当前为 {k}，再成功入队 {n1} 次后尾指针为多少？下标从 0 开始。",
            lambda n, k: (n - 1 - k, (k + n - 1) % n),
            "容量为单元数减一，指针按单元数取模。",
        ),
        (
            "存储与分析",
            "二维数组",
            "列的二维数组按行存储，下标从 0 开始，元素 [{k}][2] 的元素偏移量是多少？",
            "前 {k} 行共有多少个元素？",
            lambda n, k: (k * n + 2, n * k),
            "每跨过一行，偏移量增加一整行的列数。",
        ),
        (
            "存储与分析",
            "三角矩阵",
            "阶下三角矩阵含对角线压缩存储，前 {k} 行共占多少项？",
            "全部非零候选位置共多少项？",
            lambda n, k: (k * (k + 1) // 2, n * (n + 1) // 2),
            "前 m 行共有 1 至 m 的等差数列之和。",
        ),
        (
            "存储与分析",
            "循环计数",
            "次外循环，每次执行 {k} 次内循环，内层语句共执行几次？",
            "若第 i 次内循环执行 i 次，i 从 1 开始，总次数多少？",
            lambda n, k: (n * k, n * (n + 1) // 2),
            "固定循环次数相乘，逐次递增的次数求和。",
        ),
        (
            "树",
            "树的性质",
            "个结点的树，共有几条边？",
            "若其中 {k} 个是叶结点，非叶结点有多少个？",
            lambda n, k: (n - 1, n - k),
            "除根外每个结点有一条父边。叶与非叶构成全部结点。",
        ),
        (
            "树",
            "二叉树",
            "个双孩子结点的二叉树，有多少个叶结点？",
            "若另有 {k} 个度为 1 的结点，结点总数是多少？",
            lambda n, k: (n + 1, 2 * n + 1 + k),
            "二叉树叶结点数比度为 2 的结点数多一。",
        ),
        (
            "树",
            "完全二叉树",
            "个结点的完全二叉树，有多少个非叶结点？",
            "叶结点有多少个？",
            lambda n, k: (n // 2, n - n // 2),
            "从 1 开始编号，最后一个有孩子的结点编号为 n 整除 2。",
        ),
        (
            "树",
            "堆的下标",
            "号结点位于从 1 开始编号的二叉堆中，其父结点编号是多少？",
            "若存在右孩子，其编号是多少？",
            lambda n, k: (n // 2, 2 * n + 1),
            "父结点编号为 i 整除 2，右孩子编号为 2i+1。",
        ),
        (
            "树",
            "哈夫曼树",
            "个叶结点的二叉哈夫曼树，有多少个结点？",
            "构造时共需合并多少次？",
            lambda n, k: (2 * n - 1, n - 1),
            "每次合并减少一棵树并产生一个内部结点，最终只剩一棵树。",
        ),
        (
            "图",
            "无向图",
            "个顶点的简单完全无向图，有几条边？",
            "每个顶点的度是多少？",
            lambda n, k: (n * (n - 1) // 2, n - 1),
            "每个顶点连接其余全部顶点，度数总和是边数的两倍。",
        ),
        (
            "图",
            "有向图",
            "个顶点的无自环完全有向图，有几条弧？",
            "固定顶点的入度与出度之和是多少？",
            lambda n, k: (n * (n - 1), 2 * (n - 1)),
            "每对不同的顶点之间有两个方向的弧。",
        ),
        (
            "图",
            "邻接矩阵",
            "个顶点的图采用完整邻接矩阵，需要多少个矩阵元素？",
            "若为有 {k} 条边的无向简单图，矩阵中有多少个 1？",
            lambda n, k: (n * n, 2 * k),
            "矩阵为方阵，每条无向边对应两个对称位置。",
        ),
        (
            "查找",
            "顺序查找",
            "个不同元素采用顺序查找，所有目标的比较次数之和是多少？",
            "查找一个不存在的元素需要比较几次？",
            lambda n, k: (n * (n + 1) // 2, n),
            "从第一项开始逐个比较，不成功时检查全部元素。",
        ),
        (
            "查找",
            "散列表",
            "个桶按关键字模 {n} 定位，关键字 {v} 的桶号是多少？",
            "若关键字 {v} 的初始桶及随后两个桶被占用，线性探测的下一个候选桶号是多少？",
            lambda n, k: (k, (k + 3) % n),
            "先取模计算初始地址，线性探测逐个向后并循环。",
        ),
        (
            "排序",
            "冒泡排序",
            "个元素按每轮缩短比较范围的方式冒泡排序，不提前结束且每轮缩短比较范围，共比较几次？",
            "第 {k} 轮比较几次？",
            lambda n, k: (n * (n - 1) // 2, n - k),
            "第 i 轮比较 n-i 次，总计为 1 到 n-1 的和。",
        ),
        (
            "排序",
            "直接插入排序",
            "个互异元素逆序排列并进行直接插入排序，直接插入排序总共向右移动多少个已有元素？",
            "插入原序列第 {k} 项时需移动多少项？",
            lambda n, k: (n * (n - 1) // 2, k - 1),
            "逆序时每次都需要移动前方全部元素。",
        ),
    ]
    for chapter, name, first_prompt, second_prompt, calculate, explanation in topics:
        problems = []
        for i in range(10):
            n = 6 + i * 2
            k = 2 + i
            answer = calculate(n, k)[i % 2]
            prompt = (
                str(n)
                + (
                    first_prompt
                    if i % 2 == 0
                    else first_prompt.split("，")[0] + "，" + second_prompt
                )
            ).format(n=n, k=k, n1=n - 1, v=n * 4 + k)
            problems.append((prompt, answer, explanation + f" 本题结果为 {answer}。"))
        add_numeric_questions(db, course, chapter, name, problems)


def python_bank(db, course):
    topics = [
        (
            "整除",
            "{n} // {k}",
            lambda n, k: n // k,
            "整除向下取整",
        ),
        (
            "余数",
            "{n} % {k}",
            lambda n, k: n % k,
            "取余得到除法的余数",
        ),
        (
            "算术优先级",
            "{n} + {k} * 3",
            lambda n, k: n + k * 3,
            "先乘后加",
        ),
        (
            "列表下标",
            "[{n}, 7, {k}][-1]",
            lambda n, k: k,
            "负下标 -1 取最后一项",
        ),
        (
            "列表切片",
            "len(list(range({n}))[::{k}])",
            lambda n, k: len(range(0, n, k)),
            "切片从索引 0 开始按步长取值",
        ),
        (
            "字符串重复",
            "len('ab' * {k})",
            lambda n, k: 2 * k,
            "重复字符串后长度乘以重复次数",
        ),
        (
            "字典",
            "dict(x={n}, y={k}).get('z', {k})",
            lambda n, k: k,
            "不存在的键返回给定默认值",
        ),
        (
            "集合",
            "len(set(range({n})) - set(range({k})))",
            lambda n, k: n - k,
            "差集去除右侧集合中的元素",
        ),
        (
            "条件表达式",
            "{n} if {n} % 2 else {k}",
            lambda n, k: n if n % 2 else k,
            "奇数条件为真，偶数条件为假",
        ),
        (
            "逻辑运算",
            "int({n} > {k} and {n} % 3 == 0)",
            lambda n, k: int(n % 3 == 0),
            "两个条件均为真时 int 返回 1，否则为 0",
        ),
        (
            "循环区间",
            "sum(range({k}, {n}))",
            lambda n, k: sum(range(k, n)),
            "区间包含起点，不含终点",
        ),
        (
            "列表推导",
            "sum([i for i in range({n}) if i % {k} == 0])",
            lambda n, k: sum(range(0, n, k)),
            "从 0 开始只累加指定数的倍数",
        ),
        (
            "函数调用",
            "(lambda x: x * 2 + 1)({k})",
            lambda n, k: 2 * k + 1,
            "把实参代入 x 后先乘 2 再加 1",
        ),
        (
            "内置函数",
            "max({n}, {k} * 3)",
            lambda n, k: max(n, k * 3),
            "取两个参数中的较大值",
        ),
        (
            "生成器",
            "sum(i*i for i in range({k}))",
            lambda n, k: sum(x * x for x in range(k)),
            "依次求从 0 到上界减一的平方和",
        ),
    ]
    for j, (name, expression, calculate, rule) in enumerate(topics):
        problems = []
        for i in range(7 if j < 10 else 6):
            n, k = 9 + i, 2 + i
            code = expression.format(n=n, k=k)
            ans = calculate(n, k)
            problems.append(
                (
                    "以下 Python 代码输出的整数是多少？\n\n```python\nprint("
                    + code
                    + ")\n```",
                    ans,
                    f"{rule}。表达式 `{code}` 的值为 {ans}。",
                )
            )
        add_numeric_questions(
            db, course, ["运算基础", "容器", "流程与函数"][j // 5], name, problems
        )


def english(db, course):
    groups = [
        (
            "名词复数",
            "cat cats|bus buses|baby babies|child children|man men|foot feet|box boxes|leaf leaves|sheep sheep|mouse mice",
            "写出名词的复数形式",
            "复数",
        ),
        (
            "过去式",
            "go went|write wrote|buy bought|read read|run ran|eat ate|swim swam|see saw|study studied|take took",
            "写出动词的过去式",
            "过去式",
        ),
        (
            "比较级",
            "tall taller|big bigger|easy easier|good better|bad worse|nice nicer|hot hotter|happy happier|thin thinner|young younger",
            "写出形容词的比较级",
            "比较级",
        ),
        (
            "现在分词",
            "make making|sit sitting|lie lying|dance dancing|play playing|get getting|cut cutting|walk walking|ride riding|add_question putting",
            "写出动词的现在分词",
            "现在分词",
        ),
        (
            "反义词",
            "cold hot|old new|fast slow|early late|up down|big small|full empty|rich poor|right wrong|long short",
            "写出常见反义词",
            "反义词",
        ),
        (
            "第三人称单数",
            "do does|have has|watch watches|teach teaches|fly flies|wash washes|like likes|carry carries|say says|fix fixes",
            "写出一般现在时第三人称单数形式",
            "第三人称单数",
        ),
        (
            "宾格",
            "I me|we us|he him|she her|they them|it it|you you|who whom|Tom_and_I us|Anna_and_Joe them",
            "写出对应的宾格代词（下划线表示空格）",
            "宾格",
        ),
        (
            "过去分词",
            "break broken|begin begun|choose chosen|speak spoken|give given|drive driven|forget forgotten|know known|draw drawn|sleep slept",
            "写出过去分词",
            "过去分词",
        ),
        (
            "词义",
            "图书馆 library|医院 hospital|书店 bookstore|博物馆 museum|教师 teacher|医生 doctor|护士 nurse|司机 driver|农民 farmer|科学家 scientist",
            "选择对应的英语单词",
            "英文",
        ),
        (
            "阅读理解",
            "Name Mia|Age twelve|City Beijing|Pet cat|Colour white|Sport tennis|Day Friday|Subject history|Food rice|Brother Tom",
            "根据短文填写对应信息",
            "对应信息",
        ),
    ]
    for j, (name, data, ask, why) in enumerate(groups):
        topic = make_topic(db, course, "词汇与语法" if j < 9 else "阅读", name)
        material_id = (
            add(
                db,
                Material,
                course=course.id,
                name="My Friday",
                body="My name is Mia. I am twelve and live in Beijing. My brother Tom and I have a white cat. I play tennis on Friday. I like history best and often have rice for lunch.",
            ).id
            if j == 9
            else 0
        )
        pairs = [v.split() for v in data.split("|")]
        for i, (word, key) in enumerate(pairs):
            options = list(dict.fromkeys([key] + [x[1] for x in pairs if x[1] != key]))[
                :4
            ]
            rng.shuffle(options)
            choice = j in (4, 8) or i % 2 == 0
            add_question(
                db,
                course,
                topic,
                "单选" if choice else "填空",
                ask + "：" + word,
                [str(options.index(key)) if choice else key],
                f"{word} 的{why}为 {key}。",
                options if choice else [],
                "",
                i,
                material_id,
            )


def make_topic(db, course, chapter_name, topic_name):
    chapter = db.query(Node).filter_by(
        course=course.id, name=chapter_name, parent=0
    ).first() or add(db, Node, course=course.id, name=chapter_name)
    return add(db, Node, course=course.id, name=topic_name, parent=chapter.id)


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


if __name__ == "__main__":
    with DB.begin() as db:
        if len(sys.argv) > 1:
            account = db.query(User).filter_by(login=sys.argv[1]).one()
            password = getpass.getpass("新密码：")
            if len(password) < 6:
                raise SystemExit("密码至少六位")
            account.password = PasswordHasher().hash(password)
            db.query(Token).filter_by(uid=account.id).delete()
        else:
            seed(db)
