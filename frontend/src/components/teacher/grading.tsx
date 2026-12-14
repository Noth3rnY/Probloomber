import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { PageProps, unwrap } from "../../lib/dashboard";
import { useState } from "react";
import * as api from "../../api";
import { Tabs } from "../ui";
import { formatTime } from "../../lib/display";
import { AnswerReview } from "../practice/answer-review";
import { ScoreForm } from "./score-form";
export function Grading({ dashboard, course, refresh }: PageProps) {
  const [tab, setTab] = useState("按学生"),
    [id, setAnswerId] = useState(0),
    [selectedAnswer, setSelectedAnswer] = useState<api.ReviewedAnswer | null>(),
    [showGraded, setShowGraded] = useState(false);
  const runs = new Map<number, api.PracticeRun>(
    dashboard.runs
      .filter((run) => run.course === course.id)
      .map((run) => [run.id, run]),
  );
  const queue = dashboard.answers
    .filter(
      (summary) =>
        runs.has(summary.run) &&
        (summary.score == null ||
          (showGraded &&
            summary.value?.some((x) => x.trim()) &&
            dashboard.questions.find((q) => q.id === summary.qid)?.body
              ?.manual)),
    )
    .sort((summary, b) =>
      tab === "按学生"
        ? runs.get(summary.run)!.uid - runs.get(b.run)!.uid
        : summary.qid - b.qid,
    );
  async function open(summary: api.AnswerSummary) {
    const res = await unwrap(api.report(summary.run));
    if (res.status !== "done") return;
    setSelectedAnswer(res.items.find((x) => x.id === summary.id) ?? null);
    setAnswerId(summary.id);
  }
  return (
    <>
      <Tabs list={["按学生", "按题目"]} value={tab} set={setTab} />
      <label>
        <input
          type="checkbox"
          checked={showGraded}
          onChange={() => setShowGraded(!showGraded)}
        />
        包括已批改
      </label>
      <div className="split">
        <Card className="max-h-[72vh] overflow-auto">
          {!queue.length && "暂无待批改题目"}
          {queue.map((summary) => {
            const run = runs.get(summary.run)!;
            return (
              <Button
                variant={id === summary.id ? "secondary" : "outline"}
                className="mb-2 block h-auto w-full whitespace-normal py-2"
                key={summary.id}
                onClick={() => open(summary)}
              >
                {dashboard.users.find((u) => u.id === run.uid)?.name} ·{" "}
                {summary.kind} #{summary.qid} · {summary.score ?? "待批改"}
                <br />
                <small>{formatTime(run.end)}</small>
              </Button>
            );
          })}
        </Card>
        {selectedAnswer && (
          <Card className="stack">
            <AnswerReview answer={selectedAnswer} />
            <ScoreForm
              key={id}
              answer={selectedAnswer}
              done={async () => {
                const next =
                  queue[queue.findIndex((summary) => summary.id === id) + 1];
                await refresh();
                if (next) open(next);
                else setSelectedAnswer(null);
              }}
            />
          </Card>
        )}
      </div>
    </>
  );
}
