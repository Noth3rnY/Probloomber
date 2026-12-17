import { confirmAction } from "../ui/dialog";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Select } from "../ui/select";
import { Input } from "../ui/input";
import { PageProps } from "../../lib/dashboard";
import { useState } from "react";
import * as api from "../../api";
import { kinds, toggle } from "../../lib/display";
import {
  CheckCircle2,
  Sparkles,
  Target,
  RotateCcw,
  SlidersHorizontal,
  ChevronDown,
  Play,
} from "lucide-react";
import { TopicPicker } from "./topic-picker";
export function PracticeSetup({
  dashboard,
  course,
  topic,
  roomId,
  openRun,
  mutateAndRefresh,
}: PageProps) {
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [settings, setSettings] = useState<
    Required<Omit<api.Plan, "confirm" | "ids">>
  >({
    course: course.id,
    room: roomId,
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
        <div className="grow grid gap-1">
          <strong>已有进行中的练习</strong>
          <small>
            {dashboard.rooms.find((r) => r.id === active.room)?.name}
          </small>
        </div>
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
  const { mode, topics, count, minutes, kinds: types, low, high } = settings;
  const errors = dashboard.errors[course.id] ?? {};
  const mistakes = dashboard.questions.filter(
    (q) => q.course === course.id && errors[q.id] < 2,
  ).length;
  const modes = [
    { name: "智能", icon: Sparkles, detail: "根据掌握情况自动选题" },
    { name: "专项", icon: Target, detail: "按章节或知识点集中练习" },
    {
      name: "错题",
      icon: RotateCcw,
      detail: mistakes
        ? "复习 " + mistakes + " 道未掌握的错题"
        : "暂无待复习的错题",
    },
  ] as const;
  const scope =
    topics.length === 1
      ? dashboard.nodes.find((n) => n.id === topics[0])?.name
      : topics.length
        ? "已选 " + topics.length + " 个知识点"
        : "全部章节";
  const invalid = mode === "专项" && (low < 0 || high > 1 || low > high);
  async function begin() {
    setBusy(true);
    try {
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
        result = await mutateAndRefresh(
          api.practice({ ...plan, confirm: true }),
        );
      if ("id" in result) openRun(result.id);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid w-full gap-5">
      <div
        role="group"
        aria-label="练习模式"
        className="grid gap-3 sm:grid-cols-3"
      >
        {modes.map(({ name, icon: Icon, detail }) => (
          <button
            key={name}
            aria-label={name + "练习"}
            aria-pressed={mode === name}
            onClick={() => updateSettings({ mode: name })}
            className="group flex items-center gap-3 rounded-2xl border bg-card p-4 text-left transition-colors hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary/10 sm:flex-col sm:items-start sm:p-5"
          >
            <span className="flex items-center justify-between sm:w-full">
              <span className="rounded-xl bg-muted p-2.5 text-muted-foreground group-aria-pressed:bg-primary group-aria-pressed:text-primary-foreground">
                <Icon size={21} />
              </span>
              {mode === name && (
                <CheckCircle2
                  size={18}
                  className="hidden text-primary sm:block"
                />
              )}
            </span>
            <span className="grid gap-1">
              <strong className="text-lg">{name}练习</strong>
              <small>{detail}</small>
            </span>
            {mode === name && (
              <CheckCircle2
                size={18}
                className="ml-auto text-primary sm:hidden"
              />
            )}
          </button>
        ))}
      </div>
      <Card className="gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="mr-auto grid gap-1">
            <h2 className="row">
              {count} 道题
              <small>{minutes ? minutes + " 分钟" : "不限时"}</small>
            </h2>
            <small className="flex flex-wrap gap-x-4 gap-y-1">
              <span>{types.join("、") || "全部题型"}</span>
              {mode === "专项" && <span>{scope}</span>}
              {mode === "专项" && (low !== 0 || high !== 1) && (
                <span>
                  难度系数 {low} 至 {high}
                </span>
              )}
            </small>
          </div>
          <Button
            variant="ghost"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <SlidersHorizontal />
            调整设置
            <ChevronDown className={expanded ? "rotate-180" : ""} />
          </Button>
        </div>
        {expanded && (
          <div className="grid gap-4 border-t pt-4">
            <div className="grid grid-cols-2 gap-4 [&_label]:grid [&_.select-trigger]:w-full">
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
              <small>不选则包含全部题型</small>
            </div>
            {settings.mode === "专项" && (
              <div className="row">
                难度系数
                {["low", "high"].map((k) => (
                  <label key={k}>
                    {k === "low" ? "从" : "至"}
                    <Input
                      className="w-24"
                      aria-label={k === "low" ? "难度系数下限" : "难度系数上限"}
                      type="number"
                      min="0"
                      max="1"
                      step=".05"
                      value={settings[k as "low" | "high"]}
                      onChange={(e) => updateSettings({ [k]: +e.target.value })}
                    />
                  </label>
                ))}
                <small>数值越大越容易</small>
              </div>
            )}
          </div>
        )}
        {invalid && (
          <p role="alert">难度系数应在 0 到 1 之间，下限不能超过上限。</p>
        )}
        {mode === "错题" && !mistakes ? (
          <Button
            variant="outline"
            onClick={() => updateSettings({ mode: "智能" })}
          >
            切换到智能练习
          </Button>
        ) : (
          <Button
            size="lg"
            disabled={busy || invalid || !roomId}
            onClick={begin}
          >
            <Play />
            开始{mode}练习
          </Button>
        )}
      </Card>
      {mode === "专项" && (
        <TopicPicker
          dashboard={dashboard}
          course={course}
          selected={topics}
          onChange={(topics) => updateSettings({ topics })}
        />
      )}
    </div>
  );
}
