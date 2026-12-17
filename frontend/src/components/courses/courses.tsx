import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { WorkspaceProps } from "../../lib/dashboard";
import { ResourceActions } from "./resource-actions";
import { formatPercent } from "../../lib/display";

export function Courses(props: WorkspaceProps) {
  const { dashboard, isTeacher, compact } = props;
  const groups = isTeacher
    ? [{ room: null, courses: dashboard.courses }]
    : dashboard.rooms
        .map((room) => ({
          room,
          courses: dashboard.courses.filter((c) =>
            dashboard.links.some(
              (l) => l.room === room.id && l.course === c.id,
            ),
          ),
        }))
        .filter((g) => g.courses.length);
  return (
    <>
      {isTeacher && !compact && (
        <ResourceActions props={props} kind="course" resource={null} />
      )}
      {!groups.length && (
        <Card className="empty">
          {isTeacher ? (
            "暂无课程"
          ) : (
            <>
              加入已开课的班级后，即可选择课程。
              <Button asChild>
                <a href="#classrooms">我的班级</a>
              </Button>
            </>
          )}
        </Card>
      )}
      {groups.map(({ room, courses }) => (
        <section className="stack" key={room?.id ?? 0}>
          {room && (
            <h2>
              <a href={"#classrooms/" + room.id}>{room.name}</a>
            </h2>
          )}
          <div className="cards">
            {courses.map((course, index) => {
              const path =
                (room ? "classrooms/" + room.id + "/" : "") +
                "courses/" +
                course.id;
              const nodes = dashboard.nodes.filter(
                  (node) => node.course === course.id && !node.off,
                ),
                topics = nodes.filter((node) => node.parent),
                masteryByTopic = new Map<number, number>();
              if (!isTeacher)
                dashboard.answers
                  .filter(
                    (a) => a.trace && topics.some((t) => t.id === a.topic),
                  )
                  .sort((a, b) => a.run - b.run)
                  .forEach((answer) => {
                    if (answer.trace)
                      masteryByTopic.set(answer.topic, answer.trace.after);
                  });
              return (
                <Card key={course.id} className="stack course-card">
                  <Button
                    variant="outline"
                    aria-label={"进入" + course.name}
                    className="h-auto overflow-hidden p-0"
                    onClick={() => (location.hash = path)}
                  >
                    {course.cover ? (
                      <img className="cover" src={course.cover} />
                    ) : (
                      <div className={"cover landscape scene-" + (index % 3)} />
                    )}
                  </Button>
                  <h2 className="row">
                    {course.name}
                    {course.off && <span className="chip">已归档</span>}
                  </h2>
                  <small>
                    授课教师　
                    {dashboard.users.find((u) => u.id === course.owner)?.name}
                  </small>
                  <small className="flex flex-wrap justify-between gap-2">
                    <span>{nodes.length - topics.length} 章</span>
                    <span>{topics.length} 个知识点</span>
                    <span>
                      {
                        dashboard.questions.filter(
                          (q) => q.course === course.id,
                        ).length
                      }{" "}
                      题
                    </span>
                  </small>
                  <p>{course.intro}</p>
                  {!isTeacher &&
                    dashboard.runs.some(
                      (r) =>
                        r.course === course.id &&
                        r.room === room?.id &&
                        r.status === "active",
                    ) && (
                      <span className="badge self-start">有未完成的练习</span>
                    )}
                  {!isTeacher && (
                    <>
                      <progress
                        max={topics.length || 1}
                        value={masteryByTopic.size}
                      />
                      <small>
                        覆盖{" "}
                        {formatPercent(masteryByTopic.size / topics.length)}
                        　平均掌握{" "}
                        {formatPercent(
                          [...masteryByTopic.values()].reduce(
                            (a, b) => a + b,
                            0,
                          ) / masteryByTopic.size,
                        )}
                      </small>
                    </>
                  )}
                  <Button
                    variant="outline"
                    onClick={() => (location.hash = path)}
                  >
                    进入课程
                  </Button>
                </Card>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
