import { Button } from "./ui/button";
import { ArrowRight, BookOpen, History } from "lucide-react";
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
      <div className="hero">
        <div>
          <span className="row">
            <BookOpen size={16} />
            {isTeacher
              ? "当前授课课程"
              : activeRun
                ? "上次练习尚未完成"
                : "当前课程"}
          </span>
          <h1>{course.name}</h1>
          <p>{course.intro}</p>
          <Button
            onClick={() =>
              isTeacher
                ? navigate("练习批改")
                : activeRun
                  ? openRun(activeRun.id)
                  : navigate("开始练习")
            }
          >
            {isTeacher
              ? "进入练习批改"
              : activeRun
                ? "继续练习"
                : "开始智能练习"}
            <ArrowRight />
          </Button>
        </div>
      </div>
      {isTeacher && (
        <Statistics
          values={{
            班级: dashboard.rooms.length,
            学生: new Set(dashboard.members.map((m) => m.uid)).size,
            课程: dashboard.courses.length,
            待批改: dashboard.answers.filter((x) => x.score == null).length,
          }}
        />
      )}
      <div className="between section-title">
        <h2>{isTeacher ? "教学概况" : "学习概况"}</h2>
        <Button
          variant="link"
          onClick={() => navigate(isTeacher ? "学情分析" : "学习诊断")}
        >
          查看分析
          <ArrowRight />
        </Button>
      </div>
      <Analytics {...props} compact />
      <h2 className="section-title">
        <BookOpen />
        我的课程
      </h2>
      <Courses {...props} compact />
      <h2 className="section-title">
        <History />
        最近练习
      </h2>
      <PracticeHistory {...props} limit={5} />
    </>
  );
}
