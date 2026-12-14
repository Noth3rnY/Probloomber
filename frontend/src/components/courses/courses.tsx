import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { PageProps } from "../../lib/dashboard";
import { ResourceActions } from "./resource-actions";
import { formatPercent } from "../../lib/display";
import { Upload } from "../ui";
import * as api from "../../api";
export function Courses(props: PageProps) {
  const { dashboard, isTeacher, navigate, mutateAndRefresh, compact } = props;
  return (
    <>
      {isTeacher && !compact && (
        <ResourceActions props={props} kind="course" resource={null} />
      )}
      <div className="cards">
        {dashboard.courses.map((course) => {
          const nodes = dashboard.nodes.filter(
              (node) => node.course === course.id && !node.off,
            ),
            topics = nodes.filter((node) => node.parent),
            masteryByTopic = new Map<number, number>();
          if (!isTeacher)
            dashboard.answers
              .filter((a) => a.trace && topics.some((t) => t.id === a.topic))
              .sort((a, b) => a.run - b.run)
              .forEach((answer) => {
                if (answer.trace)
                  masteryByTopic.set(answer.topic, answer.trace.after);
              });
          return (
            <Card key={course.id} className="stack">
              <Button
                variant="outline"
                className="h-auto overflow-hidden p-0"
                onClick={() => navigate("课程详情", course.id)}
              >
                {course.cover ? (
                  <img className="cover" src={course.cover} />
                ) : (
                  <div className="cover grid place-items-center">
                    {course.name}
                  </div>
                )}
              </Button>
              <h2>
                {course.name}
                {course.off ? " · 已归档" : ""}
              </h2>
              <small>
                {dashboard.users.find((u) => u.id === course.owner)?.name} ·{" "}
                {nodes.length - topics.length} 章 · {topics.length} 个知识点 ·{" "}
                {
                  dashboard.questions.filter((q) => q.course === course.id)
                    .length
                }{" "}
                题
              </small>
              {course.intro}
              {!isTeacher && (
                <small>
                  覆盖 {formatPercent(masteryByTopic.size / topics.length)}
                  　平均掌握{" "}
                  {formatPercent(
                    [...masteryByTopic.values()].reduce((a, b) => a + b, 0) /
                      masteryByTopic.size,
                  )}
                </small>
              )}
              <Button
                variant="outline"
                onClick={() => navigate("课程详情", course.id)}
              >
                进入课程
              </Button>
              {isTeacher && !compact && (
                <>
                  <ResourceActions
                    props={props}
                    resource={course}
                    kind="course"
                  />
                  <Upload
                    done={(cover) =>
                      mutateAndRefresh(
                        api.edit({
                          type: "course",
                          id: course.id,
                          name: course.name,
                          intro: course.intro,
                          cover,
                        }),
                      )
                    }
                  />
                </>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}
