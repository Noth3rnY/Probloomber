import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { PageProps } from "../../lib/dashboard";
import * as api from "../../api";
import { useState } from "react";
import { formatTime, formatPercent } from "../../lib/display";
import { Statistics, Tabs } from "../ui";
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
  run,
  close,
  mutateAndRefresh,
  openRun,
  isTeacher,
  reload,
  dashboard,
}: PageProps & {
  run: api.PracticeReport;
  reload: () => Promise<void>;
  close: () => void;
}) {
  const [filter, setFilter] = useState("全部");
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
  async function startFollowUp(mode: api.PlanMode, ids: number[] = []) {
    const res = await mutateAndRefresh(
      api.practice({
        room: run.room,
        course: run.course,
        count: ids.length || items.length,
        mode,
        ids,
        confirm: true,
      }),
    );
    if ("id" in res) openRun(res.id);
  }
  const score = items.reduce((s, answer) => s + (answer.score || 0), 0),
    max = items.reduce(
      (s, answer) => s + (answer.score == null ? 0 : answer.snap.points),
      0,
    );
  const weak = [...resultsByTopic.values()]
    .filter((n) => n.after < 0.7)
    .sort((a, b) => a.after - b.after);
  return (
    <>
      <header>
        <Button variant="outline" onClick={close}>
          返回
        </Button>
        <h2>练习诊断</h2>
        <small>
          更新于 {formatTime(run.updated)}{" "}
          {run.deadline && run.end > run.deadline ? "超时提交" : ""}
        </small>
      </header>
      <div className="stack report max-w-5xl mx-auto p-5">
        <Statistics
          values={{
            [count("待批改") ? "已评得分" : "总成绩"]:
              Number(score.toFixed(2)) + " / " + max,
            得分率: formatPercent(score / max),
            正确: count("正确"),
            部分正确: count("部分正确"),
            错误: count("错误"),
            未作答: count("未作答"),
            待批改: count("待批改"),
            用时: run.end - run.start + " 秒",
          }}
        />
        <Card>
          <h2>知识点变化</h2>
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
              [...resultsByTopic.values()].filter((n) => n.after > n.before)
                .length
            }{" "}
            个掌握概率上升。
            {weak.length
              ? "建议优先练习 " +
                weak
                  .slice(0, 2)
                  .map((x) => x.name + "（" + formatPercent(x.after) + "）")
                  .join("、") +
                "。"
              : ""}
          </p>
        </Card>
        {!isTeacher && (
          <div className="row">
            <Button onClick={() => startFollowUp("智能")}>
              {items.length === 1 ? "继续下一题" : "继续智能练习"}
            </Button>
            {items.some(
              (answer) =>
                answer.score != null && answer.score < answer.snap.points,
            ) ? (
              <Button
                variant="outline"
                onClick={() =>
                  startFollowUp(
                    "错题",
                    items
                      .filter(
                        (answer) =>
                          answer.score != null &&
                          answer.score < answer.snap.points,
                      )
                      .map((answer) => answer.qid),
                  )
                }
              >
                本轮错题重练
              </Button>
            ) : null}
            {!!recommendedIds.length && (
              <Button
                variant="outline"
                onClick={() => startFollowUp("强化", recommendedIds)}
              >
                强化练习 · {recommendedIds.length}
              </Button>
            )}
          </div>
        )}
        <Tabs
          list={["全部", "错误", "部分正确", "未作答", "待批改", "正确"]}
          value={filter}
          set={setFilter}
        />
        {items.map((answer, i) => {
          const snapshot = answer.snap,
            trace = answer.trace,
            prior = dashboard.answers.filter(
              (x) =>
                x.qid === answer.qid &&
                x.score != null &&
                x.run <= run.id &&
                dashboard.runs.some((y) => y.id === x.run && y.uid === run.uid),
            );
          return filter !== "全部" && status(answer) !== filter ? null : (
            <Card className="stack" key={answer.id}>
              <div className="between">
                <h2>
                  {i + 1}. {snapshot.kind}{" "}
                  <span
                    className={status(answer) === "正确" ? "badge" : "chip"}
                  >
                    {status(answer)}
                  </span>
                </h2>
                {answer.score ?? "—"} / {snapshot.points}
              </div>
              <small>
                {[snapshot.topicName, ...snapshot.related].join(" · ")}
                　难度系数 {snapshot.difficulty}　历史正确率{" "}
                {formatPercent(
                  prior.filter((x) => x.score === x.points).length /
                    prior.length,
                )}
              </small>
              <AnswerReview answer={answer} />
              {isTeacher &&
                snapshot.manual &&
                answer.value.some((x) => x.trim()) && (
                  <ScoreForm answer={answer} done={reload} />
                )}
              {trace && (
                <details>
                  <summary>
                    掌握概率计算详情 · {formatPercent(trace.before)} 至{" "}
                    {formatPercent(trace.after)}
                  </summary>
                  <p>
                    得分率 {formatPercent(trace.rate)}，猜测率 20%，失误率
                    10%，学习转移率 {trace.empty ? "0%" : "10%"}。
                  </p>
                  <p>
                    C = 0.9p / (0.9p + 0.2(1−p)) ={" "}
                    {formatPercent(trace.correct)}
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
              {!isTeacher && !!answer.recommend.length && (
                <>
                  <b>推荐同类题</b>
                  {answer.recommend.map((q) => (
                    <Button
                      variant="outline"
                      className="h-auto justify-start whitespace-normal py-2 text-left"
                      key={q.id}
                      onClick={() => startFollowUp("强化", [q.id])}
                    >
                      {q.topic} · {q.text.slice(0, 62)}
                    </Button>
                  ))}
                </>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}
