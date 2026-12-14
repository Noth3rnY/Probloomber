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
  navigate,
}: PageProps) {
  const [showMastered, setShowMastered] = useState(false);
  const entries = Object.keys(dashboard.errors[course.id] || {}).filter(
    (questionId) => showMastered || dashboard.errors[course.id][questionId] < 2,
  );
  return (
    <Card>
      <div className="between">
        <label>
          <input
            type="checkbox"
            checked={showMastered}
            onChange={() => setShowMastered(!showMastered)}
          />
          包括已掌握
        </label>
        <Button
          variant="outline"
          onClick={() => navigate("开始练习", course.id, -1)}
        >
          错题重练
        </Button>
      </div>
      {!entries.length && "暂无错题"}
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
          <div className="line between" key={questionId}>
            {dashboard.nodes.find((n) => n.id === answer.topic)?.name} ·{" "}
            {answer.kind} #{questionId} ·{" "}
            {["待复习", "巩固中", "已掌握"][status]}
            <Button variant="outline" onClick={() => openRun(answer.run)}>
              查看原题与解析
            </Button>
            {status !== 2 && (
              <Button
                variant="outline"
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
        );
      })}
    </Card>
  );
}
