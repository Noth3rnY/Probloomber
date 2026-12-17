import { ChevronRight, PenLine } from "lucide-react";
import * as api from "../../api";
import { PageProps } from "../../lib/dashboard";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Upload } from "../ui";
import { ResourceActions } from "./resource-actions";
import { ChapterTree } from "./chapter-tree";
import { Analytics } from "../analytics/overview";
import { PracticeSetup } from "../practice/setup";
import { PracticeHistory } from "../practice/history";
import { MistakeList } from "../practice/mistakes";
import { QuestionBank } from "../teacher/question-bank";
import { Grading } from "../teacher/grading";

const common = [
  ["", "课程概览"],
  ["chapters", "章节与知识点"],
];
const student = [
  ...common,
  ["analytics", "学习诊断"],
  ["history", "练习记录"],
  ["mistakes", "错题本"],
];
const teacher = [
  ...common,
  ["questions", "题库管理"],
  ["grading", "练习批改"],
  ["analytics", "学情分析"],
];

export function CourseDetail(
  props: PageProps & { section: string; base: string },
) {
  const { course, section, base, isTeacher, dashboard, roomId, startPractice } =
    props;
  const room = dashboard.rooms.find((r) => r.id === roomId);
  const tabs = isTeacher ? teacher : student;
  const setup = section === "practice" && !isTeacher;
  const active = tabs.find(([key]) => key === section)?.[0] ?? "";
  const ongoing = dashboard.runs.find(
    (r) => r.course === course.id && r.status === "active",
  );
  return (
    <>
      <div className="course-trail">
        {room ? (
          <a href={"#classrooms/" + room.id}>{room.name}</a>
        ) : (
          <a href="#courses">{isTeacher ? "课程管理" : "我的课程"}</a>
        )}
        <ChevronRight size={15} />
        {setup ? (
          <>
            <a href={base}>{course.name}</a>
            <ChevronRight size={15} />
            <span>课程练习</span>
          </>
        ) : (
          <span>{course.name}</span>
        )}
      </div>
      <div className="between heading">
        <h1>{setup ? "课程练习" : course.name}</h1>
        {!isTeacher && !setup && (
          <Button
            onClick={() =>
              ongoing && ongoing.room === roomId
                ? props.openRun(ongoing.id)
                : startPractice()
            }
          >
            <PenLine />
            {ongoing && ongoing.room === roomId ? "继续练习" : "开始练习"}
          </Button>
        )}
      </div>
      {setup ? (
        <PracticeSetup {...props} />
      ) : (
        <>
          <div
            className="course-sections"
            role="navigation"
            aria-label="课程导航"
          >
            {tabs.map(([key, label]) => (
              <a
                key={key}
                href={base + (key ? "/" + key : "")}
                aria-current={active === key ? "page" : undefined}
              >
                {label}
              </a>
            ))}
          </div>
          <CourseContent {...props} section={active} ongoing={ongoing} />
        </>
      )}
    </>
  );
}

function CourseContent(
  pageProps: PageProps & { section: string; ongoing?: api.PracticeRun },
) {
  const { dashboard, course, isTeacher, section } = pageProps;
  const { rooms } = dashboard;
  const { ongoing } = pageProps;
  switch (section) {
    case "chapters":
      return <ChapterTree {...pageProps} />;
    case "history":
      return <PracticeHistory {...pageProps} />;
    case "mistakes":
      return <MistakeList {...pageProps} />;
    case "analytics":
      return <Analytics {...pageProps} />;
    case "questions":
      return <QuestionBank {...pageProps} />;
    case "grading":
      return <Grading {...pageProps} />;
    default:
      return (
        <>
          <Card className="stack course-intro">
            <div className="row">
              <small>授课教师</small>
              <strong>
                {dashboard.users.find((x) => x.id === course.owner)?.name}
              </strong>
            </div>
            <p>{course.intro}</p>
            {isTeacher && (
              <small>
                {rooms
                  .filter((r) =>
                    dashboard.links.some(
                      (l) => l.room === r.id && l.course === course.id,
                    ),
                  )
                  .map((r) => r.name)
                  .join(" / ")}
              </small>
            )}
          </Card>
          {ongoing && !isTeacher && (
            <Card className="between flex-row">
              <div className="row">
                <strong>{ongoing.mode}练习</strong>
                <span className="chip">未完成</span>
                {ongoing.room !== pageProps.roomId && (
                  <small>
                    {rooms.find((r) => r.id === ongoing.room)?.name}
                  </small>
                )}
              </div>
              <Button
                variant="outline"
                onClick={() => pageProps.startPractice()}
              >
                管理练习
              </Button>
            </Card>
          )}
          {isTeacher && (
            <Card>
              <details>
                <summary>课程设置</summary>
                <div className="between">
                  <ResourceActions
                    props={pageProps}
                    resource={course}
                    kind="course"
                  />
                  <Upload
                    done={(cover) =>
                      pageProps.mutateAndRefresh(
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
                </div>
              </details>
            </Card>
          )}
          <Analytics {...pageProps} compact />
        </>
      );
  }
}
