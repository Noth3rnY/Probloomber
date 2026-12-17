import { confirmAction } from "../ui/dialog";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Select } from "../ui/select";
import { Input } from "../ui/input";
import { PageProps } from "../../lib/dashboard";
import { useState } from "react";
import * as api from "../../api";
import { kinds, toggle } from "../../lib/display";
import { Tabs } from "../ui";
export function PracticeSetup({
  dashboard,
  course,
  topic,
  openRun,
  mutateAndRefresh,
}: PageProps) {
  const rooms = dashboard.rooms.filter((r) =>
    dashboard.links.some((l) => l.room === r.id && l.course === course.id),
  );
  const [settings, setSettings] = useState<
    Required<Omit<api.Plan, "confirm" | "ids">>
  >({
    course: course.id,
    room: rooms[0]?.id,
    mode: topic === -1 ? "错题" : topic ? "专项" : "智能",
    topics: topic > 0 ? [topic] : [],
    kinds: [],
    minutes: 0,
    count: 10,
    low: 0,
    high: 1,
  });
  const updateSettings = (v: Partial<api.Plan>) =>
    setSettings({ ...settings, ...v });
  const active = dashboard.runs.find(
    (r) => r.course === course.id && r.status === "active",
  );
  if (active)
    return (
      <Card className="row flex-row">
        已有进行中的练习
        <Button onClick={() => openRun(active.id)}>继续练习</Button>
        <Button
          variant="outline"
          onClick={async () =>
            (await confirmAction("放弃后无法继续本次练习。", "放弃", true)) &&
            mutateAndRefresh(api.dropRun(active.id))
          }
        >
          放弃
        </Button>
      </Card>
    );
  const nodes = dashboard.nodes.filter(
    (node) => node.course === course.id && !node.off,
  );
  async function begin() {
    const plan =
      settings.mode === "专项"
        ? settings
        : { ...settings, topics: [], low: 0, high: 1 };
    let result = await mutateAndRefresh(api.practice(plan));
    if (
      "available" in result &&
      (await confirmAction(
        "只有 " + result.available + " 道题，是否继续？",
        "继续",
      ))
    )
      result = await mutateAndRefresh(api.practice({ ...plan, confirm: true }));
    if ("id" in result) openRun(result.id);
  }
  return (
    <div className="split plan">
      <Card className="stack">
        <h2>练习模式</h2>
        <Tabs
          list={["智能", "专项", "错题"]}
          value={settings.mode}
          set={(mode) => updateSettings({ mode: mode as api.PlanMode })}
        />
        <div className="row">
          <label>
            班级
            <Select
              label="班级"
              value={settings.room}
              options={rooms}
              onChange={(room) => updateSettings({ room })}
            />
          </label>
          <label>
            题量
            <Select
              label="题量"
              value={settings.count}
              options={[1, 5, 10, 15, 20, 30].map((id) => ({
                id,
                name: id + " 道",
              }))}
              onChange={(count) => updateSettings({ count })}
            />
          </label>
          <label>
            时长
            <Select
              label="时长"
              value={settings.minutes}
              options={[0, 10, 20, 30, 45, 60].map((id) => ({
                id,
                name: id ? id + " 分钟" : "不限时",
              }))}
              onChange={(minutes) => updateSettings({ minutes })}
            />
          </label>
        </div>
        <div className="row">
          <h3 className="w-full">题型</h3>
          {kinds.map((k) => (
            <Button
              key={k}
              variant={settings.kinds.includes(k) ? "default" : "outline"}
              aria-pressed={settings.kinds.includes(k)}
              onClick={() =>
                updateSettings({ kinds: toggle(settings.kinds, k) })
              }
            >
              {k}
            </Button>
          ))}
          <small>留空包含全部</small>
        </div>
        {settings.mode === "专项" && (
          <>
            <div className="row">
              难度系数范围{" "}
              {["low", "high"].map((k) => (
                <Input
                  className="w-24"
                  key={k}
                  type="number"
                  min="0"
                  max="1"
                  step=".05"
                  value={settings[k as "low" | "high"]}
                  onChange={(e) => updateSettings({ [k]: +e.target.value })}
                />
              ))}
              <small>默认自动匹配</small>
            </div>
            {nodes
              .filter((node) => !node.parent)
              .map((chapter) => {
                const topics = nodes.filter(
                    (node) => node.parent === chapter.id,
                  ),
                  ids = topics.map((t) => t.id);
                return (
                  <div key={chapter.id} className="row line">
                    <a
                      onClick={() =>
                        updateSettings({
                          topics: ids.every((t) => settings.topics.includes(t))
                            ? settings.topics.filter((t) => !ids.includes(t))
                            : [...new Set([...settings.topics, ...ids])],
                        })
                      }
                    >
                      {chapter.name}
                    </a>
                    {topics.map((t) => (
                      <Button
                        key={t.id}
                        variant={
                          settings.topics.includes(t.id) ? "default" : "outline"
                        }
                        aria-pressed={settings.topics.includes(t.id)}
                        onClick={() =>
                          updateSettings({
                            topics: toggle(settings.topics, t.id),
                          })
                        }
                      >
                        {t.name}
                      </Button>
                    ))}
                  </div>
                );
              })}
          </>
        )}
      </Card>
      <Card className="stack plan-summary">
        <div className="landscape" />
        <small>{course.name}</small>
        <h2>{settings.mode}练习</h2>
        <p>
          {settings.count} 道题　·　
          {settings.minutes ? settings.minutes + " 分钟" : "不限时"}
        </p>
        <small>{settings.kinds.join(" / ") || "全部题型"}</small>
        <Button disabled={!settings.room} onClick={begin}>
          开始{settings.mode}练习
        </Button>
      </Card>
    </div>
  );
}
