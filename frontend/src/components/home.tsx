import { ArrowRight, BookOpen, History } from "lucide-react";
import { WorkspaceProps } from "../lib/dashboard";
import { formatTime } from "../lib/display";
import { Statistics } from "./ui";
import { Card } from "./ui/card";
import { Button } from "./ui/button";
import { Courses } from "./courses/courses";

export function Home(props: WorkspaceProps) {
  const { dashboard, isTeacher } = props;
  const { courses, rooms, runs, answers, members } = dashboard;
  const recent = runs
    .filter((r) => r.status === "done")
    .sort((a, b) => (b.end ?? 0) - (a.end ?? 0))
    .slice(0, 5);
  const title = isTeacher ? "课程管理" : "我的课程";
  return (
    <>
      <div className="hero">
        <div>
          <span className="row">
            <BookOpen size={16} />
            {isTeacher ? "教学概况" : "学习概况"}
          </span>
          <h1>{dashboard.me.name}，你好</h1>
          <p>
            {isTeacher
              ? "选择课程，管理题库、批改练习或查看学情。"
              : "选择一门课程，查看章节和学习进度，开始练习。"}
          </p>
          <Button onClick={() => (location.hash = "courses")}>
            {isTeacher ? "管理课程" : "选择课程"}
            <ArrowRight />
          </Button>
        </div>
      </div>
      <Statistics
        values={
          isTeacher
            ? {
                班级: rooms.length,
                学生: new Set(members.map((m) => m.uid)).size,
                课程: courses.length,
                待批改: answers.filter((a) => a.score == null).length,
              }
            : {
                课程: courses.length,
                已完成练习: runs.filter((r) => r.status === "done").length,
                进行中: runs.filter((r) => r.status === "active").length,
                待复习: Object.values(dashboard.errors)
                  .flatMap((x) => Object.values(x))
                  .filter((n) => n < 2).length,
              }
        }
      />
      <h2 className="section-title">
        <BookOpen />
        {title}
      </h2>
      <Courses {...props} compact />
      {!!recent.length && (
        <>
          <h2 className="section-title">
            <History />
            最近练习
          </h2>
          <Card className="records">
            {recent.map((r) => (
              <div className="between line" key={r.id}>
                <div className="grow grid gap-1">
                  <b>{courses.find((c) => c.id === r.course)?.name}</b>
                  <small>{r.mode}练习</small>
                </div>
                <small>
                  {isTeacher &&
                    dashboard.users.find((u) => u.id === r.uid)?.name}{" "}
                  {formatTime(r.end)}
                </small>
                <Button asChild variant="outline">
                  <a
                    href={
                      (isTeacher
                        ? "#courses/"
                        : "#classrooms/" + r.room + "/courses/") +
                      r.course +
                      (isTeacher ? "/analytics" : "/history") +
                      "?run=" +
                      r.id
                    }
                  >
                    诊断报告
                  </a>
                </Button>
              </div>
            ))}
          </Card>
        </>
      )}
    </>
  );
}
