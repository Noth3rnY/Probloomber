import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { PageProps } from "../lib/dashboard";
import { Statistics } from "./ui";
import { Analytics } from "./analytics/overview";
import { Courses } from "./courses/courses";
import { PracticeHistory } from "./practice/history";
export function Home(props: PageProps) {
  const { dashboard, course, isTeacher, navigate, openRun } = props,
    activeRun = dashboard.runs.find(
      (r) => r.course === course.id && r.status === "active",
    );
  return (
    <>
      {isTeacher ? (
        <>
          <Statistics
            values={{
              班级: dashboard.rooms.length,
              学生: new Set(dashboard.members.map((m) => m.uid)).size,
              课程: dashboard.courses.length,
              待批改: dashboard.answers.filter((x) => x.score == null).length,
            }}
          />
          <Button onClick={() => navigate("练习批改")}>进入练习批改</Button>
        </>
      ) : (
        <Card className="between flex-row">
          <div>
            <small>{activeRun ? "上次练习尚未完成" : "当前课程"}</small>
            <h1>{course.name}</h1>
            {course.intro}
          </div>
          <Button
            onClick={() =>
              activeRun ? openRun(activeRun.id) : navigate("开始练习")
            }
          >
            {activeRun ? "继续练习" : "开始智能练习"}
          </Button>
        </Card>
      )}
      <Analytics {...props} compact />
      <h2>我的课程</h2>
      <Courses {...props} compact />
      <h2>最近练习</h2>
      <PracticeHistory {...props} limit={5} />
    </>
  );
}
