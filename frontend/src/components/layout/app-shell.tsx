import { notice } from "../ui/dialog";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { CourseDetail } from "../courses/course-detail";
import { useQuery } from "@tanstack/react-query";
import * as api from "../../api";
import { unwrap, PageProps, WorkspaceProps } from "../../lib/dashboard";
import { useState, useEffect } from "react";
import { Login } from "../account/login";
import {
  House,
  Users,
  BookOpen,
  Settings,
  PanelLeft,
  LogOut,
} from "lucide-react";
import { PracticeSession } from "../practice/session";
import { Logo, Theme } from "./identity";
import { SettingsPage } from "../account/settings";
import { Classrooms } from "../courses/classrooms";
import { Courses } from "../courses/courses";
import { Home } from "../home";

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

  const [hash, setHash] = useState(""),
    [open, setMenuOpen] = useState(false);
  useEffect(() => {
    function readLocation() {
      setHash(location.hash.slice(1));
      setMenuOpen(false);
      window.scrollTo(0, 0);
    }
    readLocation();
    window.addEventListener("hashchange", readLocation);
    return () => window.removeEventListener("hashchange", readLocation);
  }, []);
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

  const courseList = isTeacher ? "课程管理" : "我的课程";
  const home = isTeacher ? "教学首页" : "学习首页";
  const menu = [
    { label: home, path: "", icon: House },
    { label: "我的班级", path: "classrooms", icon: Users },
    { label: courseList, path: "courses", icon: BookOpen },
    { label: "个人设置", path: "settings", icon: Settings },
  ];
  const [path, query] = hash.split("?");
  const params = new URLSearchParams(query);
  const match = path.match(
    /^(?:classrooms\/(\d+)\/)?courses\/(\d+)(?:\/([a-z]+))?$/,
  );
  const requestedRoom = Number(
    match?.[1] || path.match(/^classrooms\/(\d+)$/)?.[1] || 0,
  );
  const course = courses.find((c) => c.id === Number(match?.[2]));
  const linkedRooms = dashboard.rooms.filter((r) =>
    dashboard.links.some((l) => l.room === r.id && l.course === course?.id),
  );
  const roomId =
    requestedRoom ||
    (!isTeacher && linkedRooms.length === 1 ? linkedRooms[0].id : 0);
  const page =
    match || path === "courses"
      ? courseList
      : path.startsWith("classrooms")
        ? "我的班级"
        : path === "settings"
          ? "个人设置"
          : home;
  function go(path: string) {
    location.hash = path;
    setMenuOpen(false);
  }
  const mutateAndRefresh: PageProps["mutateAndRefresh"] = async (promise) => {
    const result = await unwrap(promise);
    await refresh();
    return result;
  };

  const workspace: WorkspaceProps = {
    dashboard,
    isTeacher,
    refresh,
    mutateAndRefresh,
  };
  let content;
  if (
    course &&
    match &&
    (isTeacher ||
      linkedRooms.some((r) => r.id === roomId) ||
      dashboard.runs.some(
        (r) => r.id === Number(params.get("run")) && r.course === course.id,
      ))
  ) {
    const section = match[3] || "";
    const base =
      "#" +
      (roomId ? "classrooms/" + roomId + "/" : "") +
      "courses/" +
      course.id;
    const runId = Number(params.get("run"));
    const topic = Number(params.get("topic"));
    const courseProps: PageProps = {
      ...workspace,
      course,
      roomId,
      topic:
        topic === -1 ||
        dashboard.nodes.some(
          (n) => n.course === course.id && n.id === topic && n.parent && !n.off,
        )
          ? topic
          : 0,
      startPractice: (topic = 0) =>
        go(base + "/practice" + (topic ? "?topic=" + topic : "")),
      openRun: (id, questionId) =>
        go(path + "?run=" + id + (questionId ? "&question=" + questionId : "")),
    };
    if (
      runId &&
      dashboard.runs.some((r) => r.id === runId && r.course === course.id)
    ) {
      return (
        <PracticeSession
          {...courseProps}
          key={runId + ":" + params.get("question")}
          questionId={Number(params.get("question"))}
          id={runId}
          close={() => {
            location.replace(section === "practice" ? base : "#" + path);
            refresh();
          }}
        />
      );
    }
    content = (
      <CourseDetail
        key={base + ":" + topic}
        {...courseProps}
        section={section}
        base={base}
      />
    );
  } else if (page === "我的班级")
    content = <Classrooms {...workspace} roomId={roomId} />;
  else
    content = (
      <>
        <div className="between heading">
          <h1>{page}</h1>
        </div>
        {page === "个人设置" ? (
          <SettingsPage {...workspace} />
        ) : page === courseList ? (
          <>
            {" "}
            {course && !isTeacher && (
              <p>请从所在班级重新进入「{course.name}」。</p>
            )}
            <Courses {...workspace} />{" "}
          </>
        ) : (
          <Home {...workspace} />
        )}
      </>
    );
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
          onClick={() => go("settings")}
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
            go("");
          }}
        >
          <LogOut size={16} />
        </Button>
      </header>
      <main className={open ? "workspace toggled" : "workspace"}>
        <nav>
          <small>{isTeacher ? "教学工作台" : "学习空间"}</small>
          {menu.map(({ label, icon: Icon, path }) => {
            const active = page === label;
            return (
              <Button
                variant={active ? "secondary" : "ghost"}
                key={label}
                onClick={() => go(path)}
                className="w-full justify-start"
                aria-current={active ? "page" : undefined}
              >
                <Icon size={18} />
                {label}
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
        <div className="stack page" key={hash}>
          {content}
        </div>
      </main>
    </>
  );
}
