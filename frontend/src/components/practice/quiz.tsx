import { confirmAction } from "../ui/dialog";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { PageProps } from "../../lib/dashboard";
import * as api from "../../api";
import { useState, useRef, useEffect } from "react";
import { toggle, letter } from "../../lib/display";
import { MarkdownContent } from "../ui";
interface Draft {
  i: number;
  v: Record<number, string[]>;
  flags: number[];
}
// 服务端记录截止时间，客户端时钟只用于计算两次显示之间经过的秒数。
function useRemainingSeconds(run: api.ActivePractice) {
  const offset = useRef(run.server - Date.now() / 1000);
  const remainingSeconds = () =>
    run.deadline
      ? Math.max(
          0,
          Math.ceil(run.deadline - Date.now() / 1000 - offset.current),
        )
      : Infinity;
  const [time, setRemaining] = useState(remainingSeconds);
  useEffect(() => {
    const t = setInterval(() => setRemaining(remainingSeconds()), 500);
    return () => clearInterval(t);
  }, []);

  return time;
}
export function Quiz({
  run,
  close,
  reload,
  mutateAndRefresh,
}: PageProps & {
  run: api.ActivePractice;
  close: () => void;
  reload: () => Promise<void>;
}) {
  const key = "draft:" + run.uid + ":" + run.id;
  const [draft, setDraft] = useState<Draft>(
    () =>
      JSON.parse(localStorage.getItem(key) || "null") || {
        i: 0,
        v: {},
        flags: [],
      },
  );
  const [saved, setSaved] = useState(true),
    [drawer, setDrawerOpen] = useState(false),
    [font, setFontSize] = useState(17),
    [submitting, setSubmitting] = useState(false),
    [submissionFailed, setSubmissionFailed] = useState(false);
  const time = useRemainingSeconds(run);
  const currentIndex = draft.i,
    item = run.items[currentIndex],
    prompt = item.snap,
    currentAnswer = draft.v[item.id] || [],
    locked = submitting || time <= 0 || submissionFailed;
  const answered = (x: api.PracticeItem) =>
      draft.v[x.id]?.some((y) => y.trim()),
    answeredCount = run.items.filter(answered).length,
    total = run.items.length;
  function saveDraft(changes: Partial<Draft>) {
    const next = { ...draft, ...changes };
    setDraft(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }
  function updateAnswer(values: string[]) {
    if (!locked) saveDraft({ v: { ...draft.v, [item.id]: values } });
  }
  function selectOption(k: number) {
    updateAnswer(
      prompt.kind === "多选" ? toggle(currentAnswer, String(k)) : [String(k)],
    );
  }
  function goToQuestion(j: number) {
    if (j >= 0 && j < total) {
      saveDraft({ i: j });
      setDrawerOpen(false);
      window.scrollTo(0, 0);
    }
  }
  async function submitAnswers(auto = false) {
    if (
      submitting ||
      (!auto &&
        !submissionFailed &&
        !(await confirmAction(
          "未作答 " +
            (total - answeredCount) +
            " 题，已标记 " +
            draft.flags.length +
            " 题。确认交卷？",
          "交卷",
        )))
    )
      return;
    setSubmitting(true);
    try {
      await mutateAndRefresh(api.submitRun(run.id, { answers: draft.v }));
      localStorage.removeItem(key);
      await reload();
    } catch {
      setSubmissionFailed(true);
    } finally {
      setSubmitting(false);
    }
  }
  useEffect(() => {
    if (!time && !submitting && !submissionFailed) {
      document.querySelector<HTMLDialogElement>("dialog.modal[open]")?.close();
      submitAnswers(true);
    }
  }, [time]);
  useEffect(() => {
    function keypress(e: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) return;
      if (["TEXTAREA", "INPUT"].includes((e.target as HTMLElement).tagName))
        return;
      if (e.key === "ArrowLeft") goToQuestion(currentIndex - 1);
      if (e.key === "ArrowRight") goToQuestion(currentIndex + 1);
      if (prompt.order[+e.key - 1] != null)
        selectOption(prompt.order[+e.key - 1]);
    }
    window.addEventListener("keydown", keypress);
    return () => window.removeEventListener("keydown", keypress);
  });
  return (
    <>
      <header>
        <Button variant="outline" onClick={close}>
          保存退出
        </Button>
        <Button
          variant="outline"
          className="desktop"
          onClick={async () => {
            if (await confirmAction("放弃后无法继续本次练习。", "放弃", true)) {
              await mutateAndRefresh(api.dropRun(run.id));
              localStorage.removeItem(key);
              close();
            }
          }}
        >
          放弃
        </Button>
        <span className="grow desktop">{run.mode}练习</span>
        <Button
          variant="outline"
          className="mobile"
          onClick={() => setDrawerOpen(!drawer)}
        >
          答题卡
        </Button>
        <b className={time <= 300 ? "bad" : ""}>
          {time === Infinity
            ? "不限时"
            : Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0")}
        </b>
        <Button disabled={submitting} onClick={() => submitAnswers()}>
          {submissionFailed ? "重新提交" : "交卷"}
        </Button>
      </header>
      <main className="quiz">
        <Card className="stack">
          {submissionFailed && <b className="bad">提交未确认，请重试。</b>}
          {time <= 300 && (
            <b className="bad">
              {time <= 60 ? "剩余不足 1 分钟" : "剩余不超过 5 分钟"}
            </b>
          )}
          <div className="between">
            <small className="badge">
              第 {currentIndex + 1} / {total} 题　{prompt.kind} ·{" "}
              {prompt.points} 分
            </small>
            <Button
              variant="outline"
              onClick={() => setFontSize(font === 21 ? 15 : font + 2)}
            >
              字号 {font}
            </Button>
          </div>
          <progress aria-label="答题进度" max={total} value={answeredCount} />
          <div className="stack" style={{ fontSize: font }}>
            <MarkdownContent text={prompt.materialText} />
            <MarkdownContent text={prompt.text} />
            {prompt.order.map((k, j) => (
              <Button
                variant="outline"
                disabled={locked}
                key={k}
                aria-pressed={currentAnswer.includes(String(k))}
                className="choice h-auto w-full justify-start gap-3 whitespace-normal p-4 text-left text-[length:inherit] aria-pressed:border-primary aria-pressed:bg-muted"
                onClick={() => selectOption(k)}
              >
                <b>{letter(j)}</b>
                <MarkdownContent text={prompt.options[k]} />
              </Button>
            ))}
            {Array.from({ length: prompt.blanks }, (_, j) => (
              <Input
                disabled={locked}
                key={j}
                placeholder={"第 " + (j + 1) + " 空"}
                value={currentAnswer[j] || ""}
                onChange={(e) =>
                  updateAnswer(
                    Array.from({ length: prompt.blanks }, (_, l) =>
                      l === j ? e.target.value : currentAnswer[l] || "",
                    ),
                  )
                }
              />
            ))}
            {prompt.kind === "简答" && (
              <>
                <Textarea
                  rows={9}
                  disabled={locked}
                  placeholder="输入答案，支持 Markdown"
                  value={currentAnswer[0] || ""}
                  onChange={(e) => updateAnswer([e.target.value])}
                />
                <details>
                  <summary>预览</summary>
                  <MarkdownContent text={currentAnswer[0]} />
                </details>
              </>
            )}
          </div>
          <div className="between mt-5">
            <Button
              variant="outline"
              disabled={!currentIndex}
              onClick={() => goToQuestion(currentIndex - 1)}
            >
              上一题
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                saveDraft({ flags: toggle(draft.flags, currentIndex) })
              }
            >
              {draft.flags.includes(currentIndex) ? "取消标记" : "标记本题"}
            </Button>
            <Button
              variant="outline"
              disabled={locked}
              onClick={() => updateAnswer([])}
            >
              清空
            </Button>
            <Button
              variant="default"
              disabled={currentIndex === total - 1}
              onClick={() => goToQuestion(currentIndex + 1)}
            >
              下一题
            </Button>
          </div>
          <small>{saved ? "已保存到本地" : "本地保存失败，请勿关闭页面"}</small>
        </Card>
        <aside className={drawer ? "open" : ""}>
          <div className="between">
            <h2>答题卡</h2>
            <Button
              variant="outline"
              className="mobile"
              onClick={() => setDrawerOpen(false)}
            >
              关闭
            </Button>
          </div>
          <progress value={answeredCount} max={total} />
          <small>
            已答 {answeredCount}　未答 {total - answeredCount}　标记{" "}
            {draft.flags.length}
          </small>
          <div className="grid grid-cols-5 gap-1 mt-4">
            {run.items.map((x, j) => (
              <Button
                key={j}
                variant={
                  currentIndex === j
                    ? "default"
                    : answered(x)
                      ? "secondary"
                      : "outline"
                }
                className={draft.flags.includes(j) ? "flag px-0" : "px-0"}
                onClick={() => goToQuestion(j)}
              >
                {j + 1}
              </Button>
            ))}
          </div>
        </aside>
      </main>
    </>
  );
}
