# SQLite 数据模型

用户表保存身份、密码摘要及基本资料，会话表按令牌摘要关联用户。班级和课程分别归属教师，通过关联记录多对多分配。成员关系记录学生和班级。课程下辖章节和知识点，题目引用一个主要知识点，其他关联、材料与选项保存在内容字段中。

每轮练习记录学生、班级、课程、题单、开始、截止和提交时间。明细记录题目快照、实际答案、得分、评语及前后概率。评分与状态回放在同一事务内进行。按学生和知识点汇总最新掌握状态，按学生和题目记录手动掌握时间。图片文件置于数据目录 uploads，内容引用相对 URL。

## 表与约束

| 表 | 唯一标识 | 用途 |
| --- | --- | --- |
| users | id、唯一 login | 教师与学生资料 |
| sessions | digest | 会话摘要、用户 ID 及过期时间 |
| rooms | id、唯一 code | 班级、邀请码、归档状态 |
| members | room、uid | 当前成员 |
| links | room、course | 班级开课记录 |
| courses | id | 课程归属、简介和封面 |
| nodes | id | parent 为 0 表示章节，否则引用所属章节 |
| materials | id | 课程内共享的 Markdown 材料 |
| questions | id | 主知识点、题目 JSON 与停用标记 |
| runs | id | 班级、课程、练习模式、时限与状态 |
| answers | id | 单题快照、学生作答、评分、批注与概率计算结果 |
| marks | uid、qid | 学生最近一次手动标记时间 |

## 练习状态与一致性

runs.status 的合法状态为 active、done、dropped。唯一部分索引 one_active 对 active 记录约束 (uid, course)。提交时检查所属学生和状态，已交卷的请求直接返回练习 ID。空答案存为数组，尚待批改的得分为 NULL。

SQLite 使用 WAL。写请求在校验会话前开启 BEGIN IMMEDIATE，交卷、评分和概率回放在请求事务中提交。知识状态取该学生对应知识点最后一条有效 answers.trace.after。按时间顺序读取历史得分可重建错题状态。退出班级时移除 members 记录并放弃该班级未完成练习，保留已交卷数据。

运行目录默认位于项目根目录的 data，可用 DATA_DIR 指定独立测试目录。迁移入口为 backend/migrations/env.py。
