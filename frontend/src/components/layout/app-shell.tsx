import { notice } from "../ui/dialog";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Select } from "../ui/select";
import { useQuery } from "@tanstack/react-query";
import * as api from "../../api";
import { unwrap, PageProps } from "../../lib/dashboard";
import { useState, useEffect } from "react";
import { Login } from "../account/login";
import {
  House,
  Users,
  BookOpen,
  Library,
  PenLine,
  NotebookPen,
  ChartNoAxesCombined,
  History,
  Settings,
  PanelLeft,
  LogOut,
} from "lucide-react";
import { PracticeSession } from "../practice/session";
import { Logo, Theme } from "./identity";
import { Tabs } from "../ui";
import { SettingsPage } from "../account/settings";
import { ResourceActions } from "../courses/resource-actions";
import { Upload } from "../ui";
import { Classrooms } from "../courses/classrooms";
import { Courses } from "../courses/courses";
import { Home } from "../home";
import { Analytics } from "../analytics/overview";
import { ChapterTree } from "../courses/chapter-tree";
import { PracticeSetup } from "../practice/setup";
import { PracticeHistory } from "../practice/history";
import { MistakeList } from "../practice/mistakes";
import { QuestionBank } from "../teacher/question-bank";
import { Grading } from "../teacher/grading";
const STUDENT_MENU = [
  { label: "首页", icon: House },
  { label: "我的班级", icon: Users },
  { label: "我的课程", icon: BookOpen },
  { label: "开始练习", icon: PenLine },
  { label: "错题本", icon: NotebookPen },
  { label: "学习诊断", icon: ChartNoAxesCombined },
  { label: "练习记录", icon: History },
  { label: "个人设置", icon: Settings },
];
const TEACHER_MENU = [
  { label: "首页", icon: House },
  { label: "我的班级", icon: Users },
  { label: "课程管理", icon: BookOpen },
  { label: "题库管理", icon: Library },
  { label: "练习批改", icon: NotebookPen },
  { label: "学情分析", icon: ChartNoAxesCombined },
  { label: "个人设置", icon: Settings },
];

export function AppShell() {
  const dashboardQuery = useQuery({
    queryKey: ["dash"],
    queryFn: async () => {
      const r = await api.dashboard();
      if (Number(r.status) === 401) return null;
      return unwrap(Promise.resolve(r));
    },
    retry: false,
    refetchOnWindowFocus: false,
  });
  const [roomId, setRoomId] = useState(0),
    [page, setPage] = useState("首页"),
    [courseId, setCourseId] = useState(0),
    [runId, setRunId] = useState(0),
    [topic, setTopic] = useState(0),
    [open, setMenuOpen] = useState(false),
    [tab, setTab] = useState("课程概览");
  useEffect(() => {
    function handle(e: PromiseRejectionEvent) {
      notice(String(e.reason));
      e.preventDefault();
    }
    window.addEventListener("unhandledrejection", handle);
    return () => window.removeEventListener("unhandledrejection", handle);
  }, []);
  const refresh = async () => {
    await dashboardQuery.refetch();
  };
  const dashboard = dashboardQuery.data;
  useEffect(() => {
    if (!dashboard) return;
    const current = dashboard.runs.find(
      (x) =>
        x.id === Number(sessionStorage.getItem("practice:" + dashboard.me.id)),
    );
    if (current) {
      setRunId(current.id);
      setCourseId(current.course);
    }
  }, [dashboard?.me.id]);
  useEffect(() => {
    if (!dashboard) return;
    function readRoom() {
      const match = location.hash.match(/^#classrooms(?:\/(\d+))?$/);
      if (!match) {
        if (!location.hash)
          setPage((current) => (current === "我的班级" ? "首页" : current));
        return;
      }
      setPage("我的班级");
      setRoomId(Number(match[1]) || 0);
      setMenuOpen(false);
      window.scrollTo(0, 0);
    }
    readRoom();
    window.addEventListener("hashchange", readRoom);
    return () => window.removeEventListener("hashchange", readRoom);
  }, [dashboard?.me.id]);
  if (dashboardQuery.error)
    return (
      <Card>
        无法读取数据，请检查后端服务。
        <Button variant="outline" onClick={refresh}>
          重试
        </Button>
      </Card>
    );
  if (dashboardQuery.isPending)
    return <Card className="login">正在读取课程…</Card>;
  if (!dashboard) return <Login refresh={refresh} />;
  const { me, courses } = dashboard,
    isTeacher = me.role === "教师";
  const menu = isTeacher ? TEACHER_MENU : STUDENT_MENU;
  const course =
    courses.find((x) => x.id === courseId) ||
    courses.find((x) => !x.off) ||
    courses[0];
  function navigate(destination: string, id = course?.id, selectedTopic = 0) {
    if (destination === "我的班级") location.hash = "classrooms";
    else if (location.hash.startsWith("#classrooms"))
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search,
      );
    setRoomId(0);
    setPage(destination);
    setCourseId(id || 0);
    setTopic(selectedTopic);
    setMenuOpen(false);
    setTab("课程概览");
    sessionStorage.removeItem("practice:" + me.id);
    setRunId(0);
    window.scrollTo(0, 0);
  }
  const mutateAndRefresh: PageProps["mutateAndRefresh"] = async (promise) => {
    const result = await unwrap(promise);
    await refresh();
    return result;
  };
  const openRun = (id: number) => {
    sessionStorage.setItem("practice:" + me.id, String(id));
    setRunId(id);
    window.scrollTo(0, 0);
  };
  const pageProps: PageProps = {
    dashboard,
    isTeacher,
    course,
    topic,
    refresh,
    mutateAndRefresh,
    navigate,
    openRun,
  };
  if (runId)
    return (
      <PracticeSession
        {...pageProps}
        key={runId}
        id={runId}
        close={() => {
          sessionStorage.removeItem("practice:" + me.id);
          setRunId(0);
          refresh();
        }}
      />
    );
  const title = page === "首页" ? (isTeacher ? "教学首页" : "学习首页") : page;
  const detail = page === "课程详情";
  return (
    <>
      <header className="topbar">
        <Button
          variant="ghost"
          size="icon"
          aria-label="切换导航"
          onClick={() => setMenuOpen(!open)}
        >
          <PanelLeft size={19} />
        </Button>
        <Logo />
        <span className="role desktop">{me.role}端</span>
        <div className="grow" />
        <div className="desktop">
          <Theme />
        </div>
        <Button
          variant="ghost"
          aria-label={me.name + "的个人设置"}
          onClick={() => navigate("个人设置")}
        >
          {me.avatar ? (
            <img className="size-7 rounded-full" src={me.avatar} />
          ) : (
            <span className="avatar">{me.name.slice(0, 1)}</span>
          )}
          <span className="desktop truncate max-w-32">{me.name}</span>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          title="退出登录"
          onClick={async () => {
            await mutateAndRefresh(api.logout());
            navigate("首页", 0);
          }}
        >
          <LogOut size={16} />
        </Button>
      </header>
      <main className={open ? "workspace toggled" : "workspace"}>
        <nav>
          <small>{isTeacher ? "教学工作台" : "学习空间"}</small>
          {menu.map(({ label, icon: Icon }) => {
            const active =
              page === label ||
              (detail && label === (isTeacher ? "课程管理" : "我的课程"));
            return (
              <Button
                variant={active ? "secondary" : "ghost"}
                key={label}
                onClick={() => navigate(label)}
                className="w-full justify-start"
                aria-current={active ? "page" : undefined}
              >
                <Icon size={18} />
                {label === "首页"
                  ? isTeacher
                    ? "教学首页"
                    : "学习首页"
                  : label}
              </Button>
            );
          })}
          <Button
            variant="outline"
            className="mobile"
            onClick={() => setMenuOpen(false)}
          >
            收起
          </Button>
        </nav>
        <div className="stack page" key={page + ":" + course?.id}>
          {page === "我的班级" ? (
            <Classrooms {...pageProps} roomId={roomId} />
          ) : (
            <>
              <div className="between heading">
                <h1>{detail && course ? course.name : title}</h1>
                {!["个人设置", "我的课程", "课程管理"].includes(page) &&
                  courses.length > 0 && (
                    <Select
                      label="选择课程"
                      value={course.id}
                      options={courses}
                      onChange={(id) => navigate(page, id)}
                    />
                  )}
              </div>
              <PageContent
                {...pageProps}
                page={page}
                tab={tab}
                setTab={setTab}
              />
            </>
          )}
        </div>
      </main>
    </>
  );
}
function PageContent(
  props: PageProps & {
    page: string;
    tab: string;
    setTab: (tab: string) => void;
  },
) {
  const { page, tab, setTab, isTeacher, course, navigate } = props;
  switch (page) {
    case "个人设置":
      return <SettingsPage {...props} />;
    case "课程管理":
    case "我的课程":
      return <Courses {...props} />;
  }
  if (!course)
    return (
      <Card>
        {isTeacher ? "创建课程并分配给班级。" : "请先加入已开课的班级。"}{" "}
        <Button onClick={() => navigate(isTeacher ? "课程管理" : "我的班级")}>
          {isTeacher ? "课程管理" : "加入班级"}
        </Button>
      </Card>
    );
  if (page !== "课程详情") return <CourseContent {...props} section={page} />;
  const tabs = isTeacher
    ? ["课程概览", "章节与知识点", "学情分析"]
    : ["课程概览", "章节与知识点", "学习诊断", "练习记录", "错题本"];
  return (
    <>
      <Tabs list={tabs} value={tab} set={setTab} />
      <CourseContent {...props} section={tab} />
    </>
  );
}
function CourseContent(pageProps: PageProps & { section: string }) {
  const { dashboard, course, isTeacher, navigate, section } = pageProps;
  const { rooms } = dashboard;
  switch (section) {
    case "首页":
      return <Home {...pageProps} />;
    case "课程概览":
      return (
        <>
          {" "}
          <Card className="stack course-intro">
            <h2>
              {course.name} ·{" "}
              {dashboard.users.find((x) => x.id === course.owner)?.name}
            </h2>
            <p>{course.intro}</p>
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
            <Button
              onClick={() => navigate(isTeacher ? "题库管理" : "开始练习")}
            >
              {isTeacher ? "管理题库" : "开始练习"}
            </Button>
          </Card>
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
    case "章节与知识点":
      return <ChapterTree {...pageProps} />;
    case "开始练习":
      return <PracticeSetup {...pageProps} />;
    case "练习记录":
      return <PracticeHistory {...pageProps} />;
    case "错题本":
      return <MistakeList {...pageProps} />;
    case "学情分析":
    case "学习诊断":
      return <Analytics {...pageProps} />;
    case "题库管理":
      return <QuestionBank {...pageProps} />;
    case "练习批改":
      return <Grading {...pageProps} />;
  }
}
