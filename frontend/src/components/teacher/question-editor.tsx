import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { NativeSelect } from "../ui/native-select";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { PageProps } from "../../lib/dashboard";
import * as api from "../../api";
import { useState } from "react";
import { kinds, toggle } from "../../lib/display";
import { Options, Upload, MarkdownContent } from "../ui";
export function QuestionEditor({
  question,
  close,
  course,
  nodes,
  dashboard,
  mutateAndRefresh,
}: PageProps & {
  question: Partial<api.QuestionRecord>;
  nodes: api.KnowledgeNode[];
  close: () => void;
}) {
  const topics = nodes.filter((n) => n.parent),
    materials = dashboard.materials.filter((m) => m.course === course.id);
  const [content, setContent] = useState<api.QuestionContent>(
    question.body || {
      kind: "单选",
      topic: topics[0]?.id,
      text: "",
      keys: [],
      options: ["", ""],
      secondary: [],
      material: 0,
      points: 10,
      difficulty: 0.6,
      shuffle: true,
      trim: true,
      manual: false,
      ignoreCase: false,
      published: true,
      explanation: "",
      rubric: "",
    },
  );
  const [material, setMaterialText] = useState(""),
    [name, setMaterialName] = useState("");
  const updateContent = (changes: Partial<api.QuestionContent>) =>
      setContent({ ...content, ...changes }),
    hasOptions = ["单选", "多选", "判断"].includes(content.kind);
  const field = (k: "text" | "explanation" | "rubric", label: string) => (
    <div>
      {label}
      <Textarea
        value={content[k] || ""}
        onChange={(e) => updateContent({ [k]: e.target.value })}
      />
    </div>
  );
  const flag = (k: keyof api.QuestionContent, label: string) => (
    <label>
      <input
        type="checkbox"
        checked={!!content[k]}
        onChange={() => updateContent({ [k]: !content[k] })}
      />
      {label}
    </label>
  );
  return (
    <>
      <div className="between">
        <Button variant="outline" onClick={close}>
          返回题库
        </Button>
        <Button
          disabled={!content.topic}
          onClick={async () => {
            await mutateAndRefresh(
              api.saveQuestion(course.id, content, { id: question.id || 0 }),
            );
            close();
          }}
        >
          保存题目
        </Button>
      </div>
      <div className="split">
        <Card className="stack">
          <div className="row">
            <NativeSelect
              value={content.kind}
              onChange={(e) => {
                const kind = e.target.value as api.QuestionContentKind;
                updateContent({
                  kind,
                  keys: [],
                  options: kind === "判断" ? ["正确", "错误"] : ["", ""],
                  manual: kind === "简答",
                });
              }}
            >
              {kinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </NativeSelect>
            <NativeSelect
              value={content.topic}
              onChange={(e) =>
                updateContent({ topic: +e.target.value, secondary: [] })
              }
            >
              {!topics.length && <option>请先创建知识点</option>}
              <Options list={topics} />
            </NativeSelect>
            {flag("published", "发布")}
          </div>
          <details>
            <summary>次要知识点</summary>
            {topics
              .filter((n) => n.id !== content.topic)
              .map((n) => (
                <label key={n.id}>
                  <input
                    type="checkbox"
                    checked={content.secondary.includes(n.id)}
                    onChange={() =>
                      updateContent({
                        secondary: toggle(content.secondary, n.id),
                      })
                    }
                  />
                  {n.name}
                </label>
              ))}
          </details>
          <div className="grid grid-cols-2 gap-4">
            <label className="grid gap-2">
              分值
              <Input
                type="number"
                value={content.points}
                onChange={(e) => updateContent({ points: +e.target.value })}
              />
            </label>
            <label className="grid gap-2">
              难度系数
              <Input
                type="number"
                step=".01"
                min={0}
                max={1}
                value={content.difficulty}
                onChange={(e) => updateContent({ difficulty: +e.target.value })}
              />
            </label>
          </div>
          <NativeSelect
            value={content.material}
            onChange={(e) => updateContent({ material: +e.target.value })}
          >
            <option value={0}>无共用材料</option>
            <Options list={materials} />
          </NativeSelect>
          <details>
            <summary>新增共用材料</summary>
            <Input
              placeholder="标题"
              value={name}
              onChange={(e) => setMaterialName(e.target.value)}
            />
            <Textarea
              value={material}
              onChange={(e) => setMaterialText(e.target.value)}
            />
            <Button
              variant="outline"
              onClick={async () =>
                updateContent({
                  material: await mutateAndRefresh(
                    api.edit({
                      type: "material",
                      name,
                      intro: material,
                      course: course.id,
                    }),
                  ),
                })
              }
            >
              保存并引用
            </Button>
          </details>
          {field("text", "题干 · Markdown")}
          <Upload
            done={(url) =>
              updateContent({ text: content.text + "\n![插图](" + url + ")" })
            }
          />
          {hasOptions ? (
            <>
              <small>勾选正确选项</small>
              {content.options.map((o, i) => (
                <label key={i}>
                  <input
                    type={content.kind === "多选" ? "checkbox" : "radio"}
                    checked={content.keys.includes(String(i))}
                    onChange={() =>
                      updateContent({
                        keys:
                          content.kind === "多选"
                            ? toggle(content.keys, String(i))
                            : [String(i)],
                      })
                    }
                  />
                  <Input
                    disabled={content.kind === "判断"}
                    value={o}
                    onChange={(e) =>
                      updateContent({
                        options: content.options.map((v, j) =>
                          j === i ? e.target.value : v,
                        ),
                      })
                    }
                  />
                </label>
              ))}
              {content.kind !== "判断" && (
                <div className="row">
                  <Button
                    variant="outline"
                    onClick={() =>
                      updateContent({ options: [...content.options, ""] })
                    }
                  >
                    添加选项
                  </Button>
                  <Button
                    variant="outline"
                    disabled={content.options.length <= 2}
                    onClick={() =>
                      updateContent({
                        options: content.options.slice(0, -1),
                        keys: [],
                      })
                    }
                  >
                    移除末项
                  </Button>
                  {flag("shuffle", "随机排列")}
                </div>
              )}
            </>
          ) : (
            <>
              {content.kind === "填空" && (
                <div className="row">
                  {flag("manual", "人工评分")}
                  {flag("ignoreCase", "忽略大小写")}
                  {flag("trim", "去除首尾空白")}
                </div>
              )}
              {content.kind === "填空"
                ? "每行一个空，候选答案用 | 分隔"
                : "参考答案"}
              <Textarea
                value={content.keys.join("\n")}
                onChange={(e) =>
                  updateContent({
                    keys:
                      content.kind === "简答"
                        ? [e.target.value]
                        : e.target.value.split("\n"),
                  })
                }
              />
              {content.manual && field("rubric", "评分说明")}
            </>
          )}
          {field("explanation", "解析（可选）")}
        </Card>
        <Card className="stack h-fit">
          <h2>预览</h2>
          <MarkdownContent
            text={materials.find((m) => m.id === content.material)?.body}
          />
          <MarkdownContent text={content.text} />
          {hasOptions &&
            content.options.map((x, i) => (
              <MarkdownContent
                key={i}
                text={String.fromCharCode(65 + i) + ". " + x}
              />
            ))}
          <small>答案</small>
          <MarkdownContent
            text={content.keys
              .map((k) => (hasOptions ? String.fromCharCode(+k + 65) : k))
              .join(" / ")}
          />
          <MarkdownContent text={content.explanation} />
        </Card>
      </div>
    </>
  );
}
