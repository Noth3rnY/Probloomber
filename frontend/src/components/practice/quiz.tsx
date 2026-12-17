import {
  ArrowLeft,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eraser,
  LayoutGrid,
  X,
} from "lucide-react";
import { confirmAction } from "../ui/dialog";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { AnswerFields, optionValues } from "./answer-fields";
import { PageProps } from "../../lib/dashboard";
import * as api from "../../api";
import { useState, useRef, useEffect } from "react";
import { toggle } from "../../lib/display";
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
  course,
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
  const sheet = useRef<HTMLDialogElement>(null);
  const exitDialog = useRef<HTMLDialogElement>(null);
  const [saved, setSaved] = useState(true),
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
  function goToQuestion(j: number) {
    if (j >= 0 && j < total) {
      saveDraft({ i: j });
      sheet.current?.close();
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
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector("dialog[open]")
      )
        return;
      if (["TEXTAREA", "INPUT"].includes((e.target as HTMLElement).tagName))
        return;
      if (e.key === "ArrowLeft") goToQuestion(currentIndex - 1);
      if (e.key === "ArrowRight") goToQuestion(currentIndex + 1);
      if (prompt.order[+e.key - 1] != null)
        updateAnswer(
          optionValues(prompt.kind, currentAnswer, prompt.order[+e.key - 1]),
        );
    }
    window.addEventListener("keydown", keypress);
    return () => window.removeEventListener("keydown", keypress);
  });

  const marked = draft.flags.includes(currentIndex);
  const last = currentIndex === total - 1;
  const submitLabel = submitting
    ? "提交中…"
    : submissionFailed
      ? "重新提交"
      : "交卷";
  const answerSheet = (
    <div className="stack">
      <div className="between">
        <h2>答题卡</h2>
        <span className="text-sm tabular-nums text-muted-foreground">
          已答 {answeredCount} / {total}
        </span>
      </div>
      <progress aria-label="答题进度" value={answeredCount} max={total} />
      <div className="flex items-center justify-between gap-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <span className="size-3 rounded-sm bg-primary" />
          已答
        </span>
        <span className="flex items-center gap-1">
          <span className="size-3 rounded-sm border border-muted-foreground" />
          未答 {total - answeredCount}
        </span>
        <span className="flex items-center gap-1">
          <Bookmark size={13} className="fill-amber-500 text-amber-500" />
          标记 {draft.flags.length}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-2">
        {run.items.map((x, j) => {
          const done = answered(x),
            flagged = draft.flags.includes(j);
          return (
            <Button
              key={x.id}
              variant={done ? "default" : "outline"}
              aria-label={
                "第 " +
                (j + 1) +
                " 题，" +
                (done ? "已答" : "未答") +
                (flagged ? "，已标记" : "")
              }
              aria-current={currentIndex === j ? "step" : undefined}
              className="relative h-10 px-0"
              onClick={() => goToQuestion(j)}
            >
              {j + 1}
              {flagged && (
                <Bookmark className="absolute -top-1 -right-1 size-3.5 fill-amber-500 text-amber-500" />
              )}
            </Button>
          );
        })}
      </div>
    </div>
  );
  return (
    <>
      <header className="quiz-header">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 sm:gap-4 min-[801px]:px-8">
          <Button
            variant="ghost"
            size="sm"
            aria-label="退出练习"
            onClick={() => exitDialog.current?.showModal()}
            disabled={submitting}
          >
            <ArrowLeft />
            退出
          </Button>
          <div className="grow truncate border-l pl-4 desktop">
            <strong>{course.name}</strong>
            <span className="ml-3 text-sm text-muted-foreground">
              {run.mode}练习
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="mobile"
            onClick={() => sheet.current?.showModal()}
          >
            <LayoutGrid className="max-[360px]:hidden" />
            答题卡
          </Button>
          {time !== Infinity && (
            <b
              className={
                "ml-auto flex items-center gap-1 text-sm tabular-nums " +
                (time <= 300 ? "bad" : "")
              }
            >
              <Clock3 size={16} />
              {Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0")}
            </b>
          )}
          {!last && (
            <Button
              variant="outline"
              className="ml-auto"
              disabled={submitting}
              onClick={() => submitAnswers()}
            >
              {submitLabel}
            </Button>
          )}
        </div>
      </header>
      <main className="quiz">
        <div className="mobile min-w-0 items-center gap-2">
          <strong className="truncate">{course.name}</strong>
          <small className="shrink-0">{run.mode}练习</small>
        </div>
        <Card className="stack">
          {!saved && (
            <p role="alert" className="bad">
              本地保存失败，请勿关闭页面。
            </p>
          )}
          {submissionFailed && (
            <b className="bad" role="alert">
              提交未确认，请重试。
            </b>
          )}
          {time <= 300 && (
            <b className="bad">
              {time <= 60 ? "剩余不足 1 分钟" : "剩余不超过 5 分钟"}
            </b>
          )}
          <div className="between">
            <div className="flex items-center gap-3">
              <h1 className="text-xl tabular-nums">
                {currentIndex + 1}
                <span className="text-sm font-normal text-muted-foreground">
                  {" "}
                  / {total}
                </span>
              </h1>
              <span className="badge">{prompt.kind}</span>
              <small>{prompt.points} 分</small>
            </div>
            <Button
              size="sm"
              variant="ghost"
              aria-pressed={marked}
              onClick={() =>
                saveDraft({ flags: toggle(draft.flags, currentIndex) })
              }
            >
              <Bookmark
                className={marked ? "fill-amber-500 text-amber-500" : ""}
              />
              {marked ? "取消标记" : "标记本题"}
            </Button>
          </div>
          <div className="grid min-w-0 gap-3 text-[17px]">
            <MarkdownContent text={prompt.materialText} />
            <div className="mb-2">
              <MarkdownContent text={prompt.text} />
            </div>
            <AnswerFields
              prompt={prompt}
              currentAnswer={currentAnswer}
              updateAnswer={updateAnswer}
              locked={locked}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t pt-5">
            <Button
              variant="ghost"
              className="mr-auto"
              disabled={locked || !answered(item)}
              onClick={() => updateAnswer([])}
            >
              <Eraser />
              清空
            </Button>
            <Button
              variant="outline"
              disabled={!currentIndex}
              onClick={() => goToQuestion(currentIndex - 1)}
            >
              <ChevronLeft />
              上一题
            </Button>
            {last ? (
              <Button disabled={submitting} onClick={() => submitAnswers()}>
                {submitLabel}
              </Button>
            ) : (
              <Button onClick={() => goToQuestion(currentIndex + 1)}>
                下一题
                <ChevronRight />
              </Button>
            )}
          </div>
        </Card>
        <aside>{answerSheet}</aside>
      </main>
      <dialog ref={sheet} className="modal" aria-label="答题卡">
        {answerSheet}
        <Button
          className="mt-5 w-full"
          variant="outline"
          onClick={() => sheet.current?.close()}
        >
          返回答题
        </Button>
      </dialog>
      <dialog ref={exitDialog} className="modal" aria-label="退出练习">
        <div className="stack">
          <div className="between">
            <h2>退出练习</h2>
            <Button
              aria-label="关闭"
              size="icon-sm"
              variant="ghost"
              onClick={() => exitDialog.current?.close()}
            >
              <X />
            </Button>
          </div>
          {!saved && (
            <p className="bad">草稿保存失败，退出将丢失未保存的答案。</p>
          )}
          {!!run.deadline && <p>退出后仍会继续计时。</p>}
          <Button onClick={close}>{saved ? "保存退出" : "仍然退出"}</Button>
          <Button
            variant="ghost"
            className="text-destructive"
            onClick={async () => {
              exitDialog.current?.close();
              if (
                await confirmAction("放弃后无法继续本次练习。", "放弃", true)
              ) {
                await mutateAndRefresh(api.dropRun(run.id));
                localStorage.removeItem(key);
                close();
              }
            }}
          >
            放弃本次练习
          </Button>
        </div>
      </dialog>
    </>
  );
}
