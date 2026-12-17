import { useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Copy,
  GraduationCap,
  Plus,
  RefreshCw,
  Search,
  UsersRound,
  UserMinus,
} from "lucide-react";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Input } from "../ui/input";
import { Tabs } from "../ui";
import { confirmAction, showDialog } from "../ui/dialog";
import { WorkspaceProps } from "../../lib/dashboard";
import { ResourceActions } from "./resource-actions";
import * as api from "../../api";

export function Classrooms(props: WorkspaceProps & { roomId: number }) {
  const {
    dashboard: { rooms, links, members, courses },
    isTeacher,
    mutateAndRefresh,
    roomId,
  } = props;
  const room = rooms.find((r) => r.id === roomId);
  if (room) return <ClassroomPage key={room.id} room={room} props={props} />;
  return (
    <>
      <div className="between heading">
        <h1>我的班级</h1>
        {isTeacher ? (
          <ResourceActions props={props} kind="room" resource={null} />
        ) : (
          <Button
            onClick={() =>
              showDialog({
                title: "加入班级",
                action: "加入",
                children: (
                  <label className="grid">
                    班级邀请码
                    <Input
                      name="code"
                      required
                      placeholder="请输入教师提供的邀请码"
                    />
                  </label>
                ),
                submit: (form) =>
                  mutateAndRefresh(
                    api.action({
                      action: "join",
                      code: String(form.get("code")).trim(),
                    }),
                  ),
              })
            }
          >
            <Plus />
            加入班级
          </Button>
        )}
      </div>
      {!rooms.length && <Card className="empty">暂无班级</Card>}
      <div className="rooms">
        {rooms.map((r, i) => {
          const count = courses.filter((c) =>
            links.some((l) => l.course === c.id && l.room === r.id),
          ).length;
          return (
            <a
              key={r.id}
              href={"#classrooms/" + r.id}
              className={"room-link tone-" + (i % 3)}
            >
              <div className="between">
                <span className="room-icon">
                  <GraduationCap />
                </span>
                {r.off && <span className="chip">已归档</span>}
                <ChevronRight size={18} />
              </div>
              <h2>{r.name}</h2>
              {r.intro && <p>{r.intro}</p>}
              <div className="room-meta">
                <span>
                  <BookOpen />
                  {count} 门课程
                </span>
                {isTeacher && (
                  <span>
                    <UsersRound />
                    {members.filter((m) => m.room === r.id).length} 名学生
                  </span>
                )}
              </div>
            </a>
          );
        })}
      </div>
    </>
  );
}

function ClassroomPage({
  room,
  props,
}: {
  room: api.Classroom;
  props: WorkspaceProps;
}) {
  const {
    dashboard: { courses, links, members, users },
    isTeacher,
    mutateAndRefresh,
  } = props;
  const [tab, setTab] = useState("班级课程"),
    [query, setQuery] = useState(""),
    [copied, setCopied] = useState(false);
  const assigned = new Set(
    links.filter((l) => l.room === room.id).map((l) => l.course),
  );
  const students = members
    .filter((m) => m.room === room.id)
    .map((m) => users.find((u) => u.id === m.uid)!)
    .filter((u) => u && (u.name + " " + u.number).includes(query.trim()));
  const visible = courses.filter((c) => isTeacher || assigned.has(c.id));
  return (
    <>
      <div className="stack">
        <a href="#classrooms" className="row self-start muted">
          <ArrowLeft size={16} />
          我的班级
        </a>
        <div className="between heading">
          <h1>
            {room.name} {room.off && <span className="chip">已归档</span>}
          </h1>
          {!isTeacher && (
            <Button
              variant="outline"
              className="bad"
              onClick={async () => {
                if (
                  await confirmAction(
                    "退出「" + room.name + "」会放弃本班进行中的练习。",
                    "退出班级",
                    true,
                  )
                ) {
                  await mutateAndRefresh(
                    api.action({ action: "leave", id: room.id }),
                  );
                  location.hash = "classrooms";
                }
              }}
            >
              退出班级
            </Button>
          )}
        </div>
        {room.intro && <p className="muted">{room.intro}</p>}
      </div>
      {isTeacher && (
        <Tabs
          list={["班级课程", "班级成员", "班级设置"]}
          value={tab}
          set={setTab}
        />
      )}
      {tab === "班级课程" && (
        <Card className="room-panel">
          <h2>班级课程</h2>
          {!visible.length && <p className="empty">暂无课程</p>}
          {visible.map((c) => {
            const on = assigned.has(c.id);
            return (
              <div className="line row" key={c.id}>
                {c.cover ? (
                  <img className="mini-cover" src={c.cover} alt="" />
                ) : (
                  <span className="room-icon">
                    <BookOpen />
                  </span>
                )}
                <button
                  className="course-name grow"
                  onClick={() =>
                    (location.hash =
                      "classrooms/" + room.id + "/courses/" + c.id)
                  }
                >
                  {c.name}
                  {c.off && <span className="chip">已归档</span>}
                  <ChevronRight size={15} />
                </button>
                {isTeacher && (
                  <label className="muted">
                    {on ? "已开设" : "未开设"}
                    <button
                      role="switch"
                      aria-label={c.name}
                      aria-checked={on}
                      onClick={async () => {
                        if (
                          on &&
                          !(await confirmAction(
                            "取消开设「" +
                              c.name +
                              "」会中止本班该课程进行中的练习。",
                            "取消开设",
                            true,
                          ))
                        )
                          return;
                        await mutateAndRefresh(
                          api.action({
                            action: "link",
                            id: room.id,
                            target: c.id,
                          }),
                        );
                      }}
                    />
                  </label>
                )}
              </div>
            );
          })}
        </Card>
      )}
      {isTeacher && tab === "班级成员" && (
        <>
          <Card className="invitation">
            <div className="row">
              <h3>班级邀请码</h3>
              <b className="invite">{room.code}</b>
            </div>
            <div className="row">
              <Button
                variant="outline"
                onClick={async () => {
                  await navigator.clipboard.writeText(room.code!);
                  setCopied(true);
                }}
              >
                <Copy />
                {copied ? "已复制" : "复制"}
              </Button>
              <Button
                variant="ghost"
                onClick={async () => {
                  if (
                    await confirmAction(
                      "更换后原邀请码立即失效。",
                      "更换邀请码",
                    )
                  ) {
                    await mutateAndRefresh(
                      api.action({ action: "renew", id: room.id }),
                    );
                    setCopied(false);
                  }
                }}
              >
                <RefreshCw />
                更换
              </Button>
            </div>
          </Card>
          <Card className="room-panel">
            <div className="between">
              <h2 className="row">
                班级成员<small>{students.length} 人</small>
              </h2>
              <label className="search">
                <Search size={16} />
                <Input
                  aria-label="搜索成员"
                  placeholder="搜索姓名或学号"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
            </div>
            {!students.length && (
              <p className="empty">{query ? "没有匹配的成员" : "暂无成员"}</p>
            )}
            {students.map((u) => (
              <div key={u.id} className="row line">
                <span className="avatar">{u.name.slice(0, 1)}</span>
                <b className="grow">{u.name}</b>
                <small className="grow">{u.number}</small>
                <Button
                  variant="ghost"
                  aria-label={"移除" + u.name}
                  title="移除成员"
                  size="icon"
                  onClick={async () => {
                    if (
                      await confirmAction(
                        "将「" +
                          u.name +
                          "」移出班级会中止该学生在本班进行中的练习。",
                        "移除",
                        true,
                      )
                    )
                      await mutateAndRefresh(
                        api.action({
                          action: "remove",
                          id: room.id,
                          target: u.id,
                        }),
                      );
                  }}
                >
                  <UserMinus />
                </Button>
              </div>
            ))}
          </Card>
        </>
      )}
      {isTeacher && tab === "班级设置" && (
        <Card>
          <h2>班级设置</h2>
          <ResourceActions props={props} resource={room} kind="room" />
        </Card>
      )}
    </>
  );
}
