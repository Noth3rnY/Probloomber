import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { PageProps, completedRuns } from "../../lib/dashboard";
import { formatTime } from "../../lib/display";
export function PracticeHistory({
  dashboard,
  course,
  openRun,
  limit = Infinity,
  uid = 0,
  room = 0,
}: PageProps & { limit?: number; uid?: number; room?: number }) {
  const recent = completedRuns(dashboard, course.id, room, uid)
    .sort((a, b) => b.end - a.end)
    .slice(0, limit);
  return (
    <Card className="records">
      {!recent.length && <p className="empty">暂无练习记录</p>}
      {recent.map((run, index) => {
        const attempts = dashboard.answers.filter((x) => x.run === run.id);
        return (
          <div className="between line" key={run.id}>
            <span className="serial">{String(index + 1).padStart(2, "0")}</span>
            <b className="grow">
              {dashboard.users.find((u) => u.id === run.uid)?.name} · {run.mode}
              练习
            </b>
            <small>
              {formatTime(run.end)} · {attempts.length} 题 ·{" "}
              {attempts.some((x) => x.score == null)
                ? "待批改"
                : attempts.reduce((s, x) => s + (x.score ?? 0), 0) + " 分"}
            </small>
            <Button variant="outline" onClick={() => openRun(run.id)}>
              诊断报告
            </Button>
          </div>
        );
      })}
    </Card>
  );
}
