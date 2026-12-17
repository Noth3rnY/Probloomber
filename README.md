# Probloomber

Probloomber 是供学生自主练习、教师管理课程和批改答案的知识追踪系统。学生可选择单题连续练习或整轮交卷。系统按主要知识点计算掌握概率，展示逐题解析、成绩变化及后续练习建议。

## Docker Compose 部署

在项目根目录执行以下命令。

```sh
docker compose up -d --build
docker compose ps
```

打开 [http://localhost:3000](http://localhost:3000)。后端启动时执行数据库迁移。前端转发同源的 /api 请求。服务默认只绑定本机。自定义端口时，复制 .env.example 为 .env，同时修改 PORT 和 SITE_ORIGIN，访问地址需与 SITE_ORIGIN 一致。

使用演示数据时，在首次注册前执行以下命令。初始化脚本检测到已有账号时会停止。

```sh
docker compose exec backend python seed.py
```

本地演示账号为 teacher1、teacher2 及 student01 至 student40，共用演示密码 `Study2026!`。teacher1 管理数据结构和 Python，teacher2 管理初中英语。student02 可访问三门课程。演示库包含模拟的作答与评分记录，仅用于本地演示。

## 使用流程

1. 教师在「课程管理」中创建课程。在课程详情的「章节与知识点」中添加章节和知识点，随后在「题库管理」中发布题目。
2. 教师在「我的班级」创建并进入班级，在「班级课程」开设课程，在「班级成员」复制邀请码。学生注册后在「我的班级」点击「加入班级」并输入邀请码。
3. 学生从「我的课程」或班级详情进入对应班级的课程，点击「开始练习」。智能练习默认选取 10 道题，不限时。专项练习可按薄弱知识点、整章或单个知识点选题。点击「调整设置」可更改题量、时长和题型。数字键选择选项，左右方向键切题。草稿保存在当前浏览器的 localStorage 中。换设备或清除站点数据后草稿不会随账号恢复。
4. 交卷后查看诊断报告。选择一题时可点击「继续下一题」。限时练习在页面打开时到期自动交卷，关闭浏览器后需重新进入练习才能提交本地草稿。超时提交在报告中标记。
5. 教师从「课程管理」进入对应课程，在「练习批改」处理人工评分题。修改评分后，学生可在该课程的「练习记录」中重新打开诊断报告，查看修正结果。

## 题库交换

在「题库管理」下载 Excel 模板。第一行为字段名，chapter 和 topic 使用名称，kind 填写单选、多选、判断、填空或简答，difficulty 取 0 到 1，值越大越容易。options、keys 和 secondary 使用 JSON 数组。选择题答案使用从 0 开始的字符串索引，判断题使用 "0" 表示正确、"1" 表示错误。填空题每个空对应一个数组元素，多个可接受答案使用竖线分隔。人工评分题需要参考答案和 rubric 评分说明，explanation 解析可选。

JSON 文件为同名字段构成的对象数组。secondary 中的每项为章节名和知识点名组成的数组。跨实例迁移图片时导出 ZIP，包内包含 questions.json 和引用的图片。导入确认后追加题目，重复导入会新增记录。

## 本地开发

需要 Python 3.12 或以上版本、uv、Node.js 22.18 和 pnpm 11.12。分别在两个终端执行以下命令。

```sh
cd backend
uv sync
uv run alembic upgrade head
uv run uvicorn main:app --reload
```

```sh
cd frontend
pnpm install --frozen-lockfile
pnpm dev
```

开发服务器默认使用 http://localhost:3000 和 http://127.0.0.1:8000。后端文档位于 http://127.0.0.1:8000/docs。接口模型变更后，从根目录执行以下命令，更新客户端并运行检查。

```sh
cd backend
uv run python main.py
uv run python -m pytest -q
cd ../frontend
pnpm generate
pnpm exec tsc --noEmit
pnpm build
```

## 维护

重置密码时将 student01 替换为目标用户名，按提示输入新密码。重置后原会话失效。

```sh
docker compose exec backend python seed.py student01
```

执行 `docker compose down` 后备份整个 data 目录，包括 SQLite 数据库和 uploads。恢复时先停止服务，保留现有目录副本，将备份放回原位置，执行 `docker compose up -d`。

设计说明见[功能需求](docs/requirements.md)、[知识追踪与组题](docs/knowledge-tracing.md)及[数据库](docs/database.md)。

## 浏览器验证

在可修改的本地演示库中，使用已安装的 Chrome 运行以下 PowerShell 命令。测试会使用 student02 提交一轮练习，并使用 teacher1 批改一道待评题目。运行前确保数据结构课程仍有待批改的答案。

```powershell
Set-Location frontend
$env:DEMO_TEST = '1'
node demo-test.cjs
```
