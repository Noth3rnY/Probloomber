import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { PageProps } from "../../lib/dashboard";
import * as api from "../../api";
import { useState } from "react";
import { formatTime, formatPercent } from "../../lib/display";
import { ChevronLeft, ChevronRight, ArrowLeft } from "lucide-react";
import { AnswerReview } from "./answer-review";
import { ScoreForm } from "../teacher/score-form";
interface TopicResult {
  id: number;
  name: string;
  before: number;
  after: number;
  score: number;
  total: number;
}
export function Report({
  course,
  run,
  close,
  refresh,
  questionId,
  openRun,
  isTeacher,
  reload,
  dashboard,
}: PageProps & {
  run: api.PracticeReport;
  questionId: number;
  reload: () => Promise<void>;
  close: () => void;
}) {
  const items = run.items,
    resultsByTopic = new Map<number, TopicResult>();
  const status = (answer: api.ReviewedAnswer) =>
    answer.score == null
      ? "待批改"
      : answer.trace?.empty
        ? "未作答"
        : answer.score === answer.snap.points
          ? "正确"
          : answer.score
            ? "部分正确"
            : "错误";
  const count = (k: string) =>
    items.filter((answer) => status(answer) === k).length;
  const recommendedIds = [
    ...new Set<number>(
      items.flatMap((answer) => answer.recommend.map((x) => x.id)),
    ),
  ].slice(0, 30);
  for (const answer of items) {
    if (!answer.trace || answer.score == null) continue;
    const previous = resultsByTopic.get(answer.topic);
    resultsByTopic.set(answer.topic, {
      id: answer.topic,
      name: answer.snap.topicName,
      before: previous?.before ?? answer.trace.before,
      after: answer.trace.after,
      score: (previous?.score || 0) + answer.score,
      total: (previous?.total || 0) + answer.snap.points,
    });
  }
  const active = dashboard.runs.find(
    (r) =>
      r.course === run.course && r.uid === run.uid && r.status === "active",
  );
  const [retrying, setRetrying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function startFollowUp(mode: api.PlanMode, ids: number[] = []) {
    if (active || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await api.practice({
        room: run.room,
        course: run.course,
        count: ids.length || items.length,
        mode,
        ids,
        confirm: true,
      });
      await refresh();
      if (res.status === 200 && "id" in res.data) openRun(res.data.id);
      else if (Number(res.status) !== 409)
        setError("无法开始这组练习，请检查题目是否仍可用。");
    } catch {
      setError("未能确认练习状态，请刷新页面后重试。");
    } finally {
      setBusy(false);
    }
  }
  const score = items.reduce((s, answer) => s + (answer.score || 0), 0),
    max = items.reduce(
      (s, answer) => s + (answer.score == null ? 0 : answer.snap.points),
      0,
    );
  const weak = [...resultsByTopic.values()]
    .filter((n) => n.after < 0.7)
    .sort((a, b) => a.after - b.after);

  const missed = items.filter(
    (a) => a.score != null && a.score < a.snap.points,
  );
  const [selected, setSelected] = useState(
    () =>
      items.find((a) => a.qid === questionId)?.id ??
      missed[0]?.id ??
      items[0].id,
  );
  const [filter, setFilter] = useState("全部");
  const filters = ["错误", "部分正确", "未作答", "待批改", "正确"].filter(
    (k) => count(k) > 0,
  );
  const currentFilter = filters.includes(filter) ? filter : "全部";
  const visible =
    currentFilter === "全部"
      ? items
      : items.filter((a) => status(a) === currentFilter);
  const index = Math.max(
    0,
    visible.findIndex((a) => a.id === selected),
  );
  const answer = visible[index],
    snapshot = answer.snap,
    trace = answer.trace;
  const prior = dashboard.answers.filter(
    (x) =>
      x.qid === answer.qid &&
      x.score != null &&
      x.run <= run.id &&
      dashboard.runs.some((y) => y.id === x.run && y.uid === run.uid),
  );
  const reviewIds = missed
    .filter((a) => dashboard.errors[course.id]?.[a.qid] < 2)
    .map((a) => a.qid);
  function select(id: number) {
    if (id !== answer.id) setRetrying(false);
    setSelected(id);
    window.scrollTo(0, 0);
  }
  const canStart =
    !isTeacher &&
    !active &&
    dashboard.links.some((l) => l.course === course.id && l.room === run.room);
  return (
    <>
      <header className="quiz-header">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-4 px-4 min-[801px]:px-8">
          <Button variant="ghost" onClick={close}>
            <ArrowLeft />
            返回
          </Button>
          <h2>练习诊断</h2>
          <span className="grow truncate text-muted-foreground">
            {course.name}
          </span>
          <small className="desktop">更新于 {formatTime(run.updated)}</small>
          {run.deadline && run.end > run.deadline ? (
            <span className="chip">超时提交</span>
          ) : null}
        </div>
      </header>
      <div className="report mx-auto grid max-w-6xl items-start gap-5 p-4 min-[801px]:grid-cols-[minmax(0,1fr)_300px] min-[801px]:p-8">
        <Card className="stack min-[801px]:sticky min-[801px]:top-24 min-[801px]:col-start-2 min-[801px]:row-start-1 min-[801px]:max-h-[calc(100dvh-112px)] overflow-auto">
          <div className="between">
            <div>
              <small>{count("待批改") ? "已评得分" : "总成绩"}</small>
              <div>
                <strong className="text-3xl">
                  {max ? Number(score.toFixed(2)) : "—"}
                </strong>
                {!!max && (
                  <span className="text-muted-foreground"> / {max}</span>
                )}
              </div>
            </div>
            <div className="grid gap-1 text-right">
              <small>用时 {run.end - run.start} 秒</small>
              {!!max && <small>得分率 {formatPercent(score / max)}</small>}
            </div>
          </div>
          {items.length > 1 && (
            <>
              {" "}
              {filters.length > 1 && (
                <div
                  className="flex flex-wrap gap-1 border-t pt-3"
                  role="group"
                  aria-label="按作答结果筛选"
                >
                  {["全部", ...filters].map((k) => (
                    <Button
                      size="sm"
                      variant={currentFilter === k ? "secondary" : "ghost"}
                      key={k}
                      aria-pressed={currentFilter === k}
                      onClick={() => {
                        setFilter(k);
                        select(
                          k === "全部"
                            ? answer.id
                            : items.find((a) => status(a) === k)!.id,
                        );
                      }}
                    >
                      {k} {k === "全部" ? items.length : count(k)}
                    </Button>
                  ))}
                </div>
              )}
              <div className="grid max-h-32 grid-cols-5 gap-2 overflow-auto p-1 min-[801px]:max-h-none">
                {visible.map((a) => (
                  <Button
                    key={a.id}
                    size="sm"
                    variant="outline"
                    aria-label={
                      "第 " + (items.indexOf(a) + 1) + " 题，" + status(a)
                    }
                    aria-current={answer.id === a.id ? "step" : undefined}
                    className={
                      status(a) === "正确"
                        ? "good"
                        : status(a) === "待批改"
                          ? ""
                          : "bad"
                    }
                    onClick={() => select(a.id)}
                  >
                    {items.indexOf(a) + 1}
                  </Button>
                ))}
              </div>
            </>
          )}
        </Card>
        <div className="stack min-[801px]:col-start-1 min-[801px]:row-start-1">
          <Card className="stack" key={answer.id}>
            <div className="between">
              <h2 className="row">
                第 {items.indexOf(answer) + 1} 题<small>{snapshot.kind}</small>
                {!retrying && (
                  <span
                    className={status(answer) === "正确" ? "badge" : "chip"}
                  >
                    {status(answer)}
                  </span>
                )}
              </h2>
              {retrying ? (
                <small>本题重做不计分</small>
              ) : (
                <strong>
                  {answer.score ?? "—"} / {snapshot.points} 分
                </strong>
              )}
            </div>
            <div className="row">
              {visible.length > 1 && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!index}
                    onClick={() => select(visible[index - 1].id)}
                  >
                    <ChevronLeft />
                    上一题
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={index === visible.length - 1}
                    onClick={() => select(visible[index + 1].id)}
                  >
                    下一题
                    <ChevronRight />
                  </Button>
                </>
              )}
              <small className={visible.length > 1 ? "ml-auto" : ""}>
                {[snapshot.topicName, ...snapshot.related].join("、")}
              </small>
            </div>
            <AnswerReview
              answer={answer}
              student={!isTeacher}
              onRetry={setRetrying}
            />
            <small className="between border-t pt-4">
              <span>难度系数 {snapshot.difficulty}</span>
              <span>
                历史正确率{" "}
                {formatPercent(
                  prior.filter((x) => x.score === x.points).length /
                    prior.length,
                )}
              </span>
            </small>
            {isTeacher &&
              snapshot.manual &&
              answer.value.some((x) => x.trim()) && (
                <ScoreForm answer={answer} done={reload} />
              )}
            {trace && (
              <details>
                <summary>
                  掌握概率计算详情
                  <small className="ml-auto">
                    {formatPercent(trace.before)} 至{" "}
                    {formatPercent(trace.after)}
                  </small>
                </summary>
                <p>
                  得分率 {formatPercent(trace.rate)}，猜测率 20%，失误率
                  10%，学习转移率 {trace.empty ? "0%" : "10%"}。
                </p>
                <p>
                  C = 0.9p / (0.9p + 0.2(1−p)) = {formatPercent(trace.correct)}
                </p>
                <p>
                  W = 0.1p / (0.1p + 0.8(1−p)) = {formatPercent(trace.wrong)}
                </p>
                <p>q = rC + (1−r)W = {formatPercent(trace.posterior)}</p>
                <p>
                  {trace.empty ? "未作答，取 W" : "q + 0.1(1−q)"} ={" "}
                  {formatPercent(trace.after)}
                </p>
              </details>
            )}

            {canStart && !!answer.recommend.length && (
              <details>
                <summary>同类题练习</summary>
                <div className="grid gap-2 pt-3">
                  {answer.recommend.map((q) => (
                    <Button
                      key={q.id}
                      disabled={busy}
                      variant="outline"
                      className="h-auto justify-start whitespace-normal py-2 text-left"
                      onClick={() => startFollowUp("强化", [q.id])}
                    >
                      <span className="badge">{q.topic}</span>
                      {q.text.slice(0, 62)}
                    </Button>
                  ))}
                </div>
              </details>
            )}
          </Card>
          {error && !active && (
            <p role="alert" className="bad">
              {error}
            </p>
          )}
          {!isTeacher && active && (
            <div className="between">
              <small>
                {dashboard.rooms.find((r) => r.id === active.room)?.name}
                还有一轮{active.mode}练习未完成
              </small>
              <Button variant="outline" onClick={() => openRun(active.id)}>
                继续未完成的练习
              </Button>
            </div>
          )}
          {canStart && (
            <div className="row">
              {!!reviewIds.length && (
                <Button
                  disabled={busy}
                  onClick={() => startFollowUp("错题", reviewIds)}
                >
                  本轮错题重练
                </Button>
              )}
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => startFollowUp("智能")}
              >
                {items.length === 1 ? "继续下一题" : "继续智能练习"}
              </Button>
              {!!recommendedIds.length && (
                <Button
                  disabled={busy}
                  variant="outline"
                  onClick={() => startFollowUp("强化", recommendedIds)}
                >
                  强化练习 {recommendedIds.length} 题
                </Button>
              )}
            </div>
          )}
          {!!resultsByTopic.size && (
            <Card>
              <details>
                <summary>知识点变化</summary>
                {[...resultsByTopic.values()].map((n) => (
                  <div key={n.id} className="line between">
                    <b>{n.name}</b>练习前 {formatPercent(n.before)}　练习后{" "}
                    {formatPercent(n.after)}
                    <span className={n.after >= n.before ? "good" : "bad"}>
                      {((n.after - n.before) * 100).toFixed(1)} 个百分点
                    </span>
                    得分率 {formatPercent(n.score / n.total)}
                  </div>
                ))}
                <p className="mt-4">
                  已分析 {resultsByTopic.size} 个知识点，其中{" "}
                  {
                    [...resultsByTopic.values()].filter(
                      (n) => n.after > n.before,
                    ).length
                  }{" "}
                  个掌握概率上升。
                  {weak.length
                    ? "建议优先练习 " +
                      weak
                        .slice(0, 2)
                        .map(
                          (x) => x.name + "（" + formatPercent(x.after) + "）",
                        )
                        .join("、") +
                      "。"
                    : ""}
                </p>
              </details>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
