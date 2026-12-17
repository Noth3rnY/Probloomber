import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { PageProps, completedRuns } from "../../lib/dashboard";
import { formatTime } from "../../lib/display";
export function PracticeHistory({
  dashboard,
  isTeacher,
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
      {!!recent.length && (
        <table className="practice-table history-table">
          <thead>
            <tr>
              {isTeacher && <th>学生</th>}
              <th>练习模式</th>
              <th>完成时间</th>
              <th>题量</th>
              <th>得分</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((run) => {
              const attempts = dashboard.answers.filter(
                (x) => x.run === run.id,
              );
              return (
                <tr key={run.id}>
                  {isTeacher && (
                    <td className="student-name">
                      {dashboard.users.find((u) => u.id === run.uid)?.name}
                    </td>
                  )}
                  <td>
                    <strong>{run.mode}练习</strong>
                  </td>
                  <td className="completed-at">
                    <time dateTime={new Date(run.end * 1000).toISOString()}>
                      {formatTime(run.end)}
                    </time>
                  </td>
                  <td>{attempts.length} 题</td>
                  <td className="font-semibold">
                    {attempts.some((x) => x.score == null)
                      ? "待批改"
                      : attempts.reduce((s, x) => s + (x.score ?? 0), 0) +
                        " 分"}
                  </td>
                  <td>
                    <Button
                      variant="link"
                      className="px-0"
                      onClick={() => openRun(run.id)}
                    >
                      诊断报告
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Card>
  );
}
