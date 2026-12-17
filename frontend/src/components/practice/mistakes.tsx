import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { PageProps } from "../../lib/dashboard";
import { useState } from "react";
import * as api from "../../api";
export function MistakeList({
  dashboard,
  course,
  openRun,
  mutateAndRefresh,
  startPractice,
}: PageProps) {
  const [showMastered, setShowMastered] = useState(false);
  const entries = Object.keys(dashboard.errors[course.id] || {}).filter(
    (questionId) => showMastered || dashboard.errors[course.id][questionId] < 2,
  );
  return (
    <Card className="records">
      <div className="between">
        <h2 className="row">
          错题<small>共 {entries.length} 题</small>
        </h2>
        <label className="mr-auto max-sm:order-last max-sm:w-full">
          <input
            type="checkbox"
            checked={showMastered}
            onChange={() => setShowMastered(!showMastered)}
          />
          包括已掌握
        </label>
        <Button onClick={() => startPractice(-1)}>错题重练</Button>
      </div>
      {!entries.length && <p className="empty">暂无错题</p>}
      {!!entries.length && (
        <table className="practice-table mistakes-table">
          <thead>
            <tr>
              <th>题号</th>
              <th>知识点</th>
              <th>题型</th>
              <th>复习状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((questionId) => {
              const answer = dashboard.answers
                  .filter(
                    (answer) =>
                      answer.qid === +questionId &&
                      answer.score != null &&
                      answer.score < answer.points,
                  )
                  .sort((answer, b) => b.run - answer.run)[0],
                status = dashboard.errors[course.id][questionId];
              return (
                <tr key={questionId}>
                  <td className="text-muted-foreground">#{questionId}</td>
                  <td>
                    <strong>
                      {dashboard.nodes.find((n) => n.id === answer.topic)?.name}
                    </strong>
                  </td>
                  <td>{answer.kind}</td>
                  <td>
                    <span className={status === 2 ? "good" : "chip"}>
                      {["待复习", "巩固中", "已掌握"][status]}
                    </span>
                  </td>
                  <td>
                    <div className="row justify-end">
                      <Button
                        variant="link"
                        className="px-0"
                        onClick={() => openRun(answer.run, answer.qid)}
                      >
                        查看原题与解析
                      </Button>
                      {status !== 2 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            mutateAndRefresh(
                              api.action({ action: "mark", id: +questionId }),
                            )
                          }
                        >
                          标记已掌握
                        </Button>
                      )}
                    </div>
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
