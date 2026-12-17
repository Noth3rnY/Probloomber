import { notice, confirmAction } from "../ui/dialog";
import { Plus, FileUp } from "lucide-react";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Select } from "../ui/select";
import { Input } from "../ui/input";
import { PageProps, hasContent, unwrap } from "../../lib/dashboard";
import { useState } from "react";
import * as api from "../../api";
import { QuestionEditor } from "./question-editor";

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
    if (check.errors.length) return notice(check.errors.join("\n"));
    if (
      await confirmAction(
        "已校验 " + check.count + " 道题，导入后会追加到当前题库。",
        "导入",
      )
    ) {
      const result = await unwrap(
        api.importBank(course.id, { file }, { confirm: true }),
      );
      if (result.errors.length) notice(result.errors.join("\n"));
      await refresh();
    }
  }
  return (
    <>
      <div className="row bank-actions">
        <Button onClick={() => setEditing({})}>
          <Plus />
          新增题目
        </Button>
        <Button asChild variant="outline">
          <label className="file">
            <FileUp />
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
      <Card className="stack bank">
        <Input
          placeholder="搜索题干"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="bank-filters">
          <Select
            label="章节"
            value={chapter}
            options={[
              { id: 0, name: "全部章节" },
              ...nodes.filter((n) => !n.parent),
            ]}
            onChange={setChapter}
          />
          <Select
            label="知识点"
            value={topic}
            options={[
              { id: 0, name: "全部知识点" },
              ...nodes.filter((n) => n.parent),
            ]}
            onChange={setTopic}
          />
          <Select
            label="题型"
            value={kind}
            options={[
              { id: "", name: "全部题型" },
              ...kinds.map((id) => ({ id, name: id })),
            ]}
            onChange={setKind}
          />
          <Select
            label="状态"
            value={status}
            options={[
              { id: "", name: "全部状态" },
              ...["草稿", "发布", "停用"].map((id) => ({ id, name: id })),
            ]}
            onChange={setStatus}
          />
          <div className="row difficulty">
            难度
            <Input
              type="number"
              className="w-24"
              aria-label="最低难度"
              step=".05"
              value={low}
              onChange={(e) => setMinDifficulty(+e.target.value)}
            />
            至
            <Input
              type="number"
              className="w-24"
              aria-label="最高难度"
              step=".05"
              value={high}
              onChange={(e) => setMaxDifficulty(+e.target.value)}
            />
          </div>
        </div>
        <h3>共 {list.length} 题</h3>
        {list.map((record) => (
          <div className="between line" key={record.id}>
            <div className="grow">
              <small className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>#{record.id}</span>
                <span>{record.body.kind}</span>
                <strong>
                  {nodes.find((n) => n.id === record.topic)?.name}
                </strong>
                <span>难度系数 {record.body.difficulty}</span>
                <span
                  className={
                    record.off
                      ? "muted"
                      : record.body.published
                        ? "badge"
                        : "chip"
                  }
                >
                  {record.off
                    ? "已停用"
                    : record.body.published
                      ? "已发布"
                      : "草稿"}
                </span>
              </small>
              <p>{record.body.text.slice(0, 110)}</p>
            </div>
            <div className="row">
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
                variant="ghost"
                className="bad"
                onClick={async () =>
                  (await confirmAction(
                    "确定删除题目 #" + record.id + "？删除后无法恢复。",
                    "删除",
                    true,
                  )) &&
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
          </div>
        ))}
      </Card>
    </>
  );
}
