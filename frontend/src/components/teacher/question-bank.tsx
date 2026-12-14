import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { NativeSelect } from "../ui/native-select";
import { Input } from "../ui/input";
import { PageProps, hasContent, unwrap } from "../../lib/dashboard";
import { useState } from "react";
import * as api from "../../api";
import { QuestionEditor } from "./question-editor";
import { Options } from "../ui";
import { kinds } from "../../lib/display";
export function QuestionBank(props: PageProps) {
  const { course, dashboard, mutateAndRefresh, refresh } = props;
  const [editing, setEditing] = useState<Partial<api.QuestionRecord>>(),
    [search, setSearch] = useState(""),
    [kind, setKind] = useState(""),
    [topic, setTopic] = useState(0),
    [status, setStatus] = useState(""),
    [chapter, setChapter] = useState(0),
    [low, setMinDifficulty] = useState(0),
    [high, setMaxDifficulty] = useState(1);
  const nodes = dashboard.nodes.filter((n) => n.course === course.id);
  const list = dashboard.questions
    .filter(hasContent)
    .filter(
      (record) =>
        record.course === course.id &&
        (!topic || record.topic === topic) &&
        (!chapter ||
          nodes.some((n) => n.id === record.topic && n.parent === chapter)) &&
        (!kind || record.body.kind === kind) &&
        record.body.text.includes(search) &&
        record.body.difficulty >= low &&
        record.body.difficulty <= high &&
        (!status ||
          status ===
            (record.off ? "停用" : record.body.published ? "发布" : "草稿")),
    );
  if (editing)
    return (
      <QuestionEditor
        {...props}
        question={editing}
        close={() => setEditing(undefined)}
        nodes={nodes}
      />
    );
  async function load(file?: File) {
    if (!file) return;
    const check = await unwrap(api.importBank(course.id, { file }));
    if (check.errors.length) return alert(check.errors.join("\n"));
    if (confirm("已校验 " + check.count + " 道题，确认导入？")) {
      const result = await unwrap(
        api.importBank(course.id, { file }, { confirm: true }),
      );
      if (result.errors.length) alert(result.errors.join("\n"));
      await refresh();
    }
  }
  return (
    <>
      <div className="row">
        <Button onClick={() => setEditing({})}>新增题目</Button>
        <Button asChild variant="outline">
          <label className="file">
            导入题库
            <input
              type="file"
              hidden
              accept=".xlsx,.json,.zip"
              onChange={(e) => {
                load(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        </Button>
        {["template", "xlsx", "zip"].map((format, i) => (
          <a key={i} href={"/api/export/" + course.id + "?format=" + format}>
            {["Excel 模板", "导出 Excel", "导出 ZIP"][i]}
          </a>
        ))}
      </div>
      <Card className="stack">
        <Input
          placeholder="搜索题干"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="row">
          <NativeSelect onChange={(e) => setChapter(+e.target.value)}>
            <option value="0">全部章节</option>
            <Options list={nodes.filter((n) => !n.parent)} />
          </NativeSelect>
          <NativeSelect onChange={(e) => setTopic(+e.target.value)}>
            <option value="0">全部知识点</option>
            <Options list={nodes.filter((n) => n.parent)} />
          </NativeSelect>
          <NativeSelect onChange={(e) => setKind(e.target.value)}>
            <option value="">全部题型</option>
            {kinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </NativeSelect>
          <NativeSelect onChange={(e) => setStatus(e.target.value)}>
            <option value="">全部状态</option>
            <option>草稿</option>
            <option>发布</option>
            <option>停用</option>
          </NativeSelect>
          难度
          <Input
            type="number"
            className="w-24"
            step=".05"
            value={low}
            onChange={(e) => setMinDifficulty(+e.target.value)}
          />
          至
          <Input
            type="number"
            className="w-24"
            step=".05"
            value={high}
            onChange={(e) => setMaxDifficulty(+e.target.value)}
          />
        </div>
        <small>共 {list.length} 题</small>
        {list.map((record) => (
          <div className="between line" key={record.id}>
            <div className="grow">
              <small>
                #{record.id} · {record.body.kind} ·{" "}
                {nodes.find((n) => n.id === record.topic)?.name} ·{" "}
                {record.body.difficulty} ·{" "}
                {record.off
                  ? "已停用"
                  : record.body.published
                    ? "已发布"
                    : "草稿"}
              </small>
              <p>{record.body.text.slice(0, 110)}</p>
            </div>
            <Button variant="outline" onClick={() => setEditing(record)}>
              编辑
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                mutateAndRefresh(
                  api.action({
                    action: "archive",
                    kind: "question",
                    id: record.id,
                  }),
                )
              }
            >
              {record.off ? "恢复" : "停用"}
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                confirm("删除未使用的题目？") &&
                mutateAndRefresh(
                  api.action({
                    action: "delete",
                    kind: "question",
                    id: record.id,
                  }),
                )
              }
            >
              删除
            </Button>
          </div>
        ))}
      </Card>
    </>
  );
}
