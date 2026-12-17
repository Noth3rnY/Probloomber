import { useId } from "react";
import { ChartSpline, Focus } from "lucide-react";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Select } from "../ui/select";
import { summarize, average, day } from "./statistics";
import {
  ResponsiveContainer,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Area,
  PieChart,
  Pie,
  BarChart,
  Bar,
} from "recharts";
import { PageProps } from "../../lib/dashboard";
import { useState } from "react";

import { Statistics } from "../ui";
import { formatPercent, formatTime, levels, level } from "../../lib/display";
import { PracticeHistory } from "../practice/history";
const colors = [
  "var(--muted-foreground)",
  "var(--chart-1)",
  "var(--chart-5)",
  "var(--chart-4)",
  "var(--chart-3)",
  "var(--chart-2)",
];
export function Trend({
  data,
  title,
  period,
}: {
  data: { name: string; 百分比: number }[];
  title: string;
  period?: string;
}) {
  const gradient = useId();
  return (
    <Card className="trend">
      <div className="between">
        <h2>
          <ChartSpline />
          {title}
        </h2>
        {period && <small>{period}</small>}
      </div>
      {!data.length ? (
        <p className="empty">暂无趋势数据</p>
      ) : (
        <ResponsiveContainer width="100%" height={205}>
          <AreaChart data={data} margin={{ top: 20, right: 14, left: -22 }}>
            <defs>
              <linearGradient id={gradient} x2="0" y2="1">
                <stop stopColor="var(--primary)" stopOpacity=".24" />
                <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="4 4"
              stroke="var(--border)"
              vertical={false}
            />
            <XAxis
              stroke="var(--muted-foreground)"
              dataKey="name"
              fontSize={11}
            />
            <YAxis
              stroke="var(--muted-foreground)"
              domain={[0, 100]}
              fontSize={11}
            />
            <Tooltip contentStyle={{ background: "var(--popover)" }} />
            <Area
              dataKey="百分比"
              stroke="var(--primary)"
              fill={`url(#${gradient})`}
              strokeWidth={2.5}
              dot={data.length < 20}
              type="monotone"
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}
export function Analytics(props: PageProps) {
  const { dashboard, course, isTeacher, startPractice, compact } = props;
  const [room, setRoom] = useState(0),
    [uid, setStudent] = useState(0),
    [days, setDays] = useState(30),
    [topicId, setTopic] = useState(0);
  const {
    rooms,
    chapters,
    runs,
    runsById,
    recentRuns,
    recentRunIds,
    answers,
    correct,
    nodes,
    practicedTopics,
    weakTopics,
    trend,
    topic,
    questionStats,
    members,
    users,
    now,
  } = summarize(dashboard, course, room, uid, days, topicId);
  return (
    <>
      {!compact && (
        <div className="row filters">
          {isTeacher && (
            <>
              <Select
                label="班级"
                value={room}
                options={[{ id: 0, name: "全部班级" }, ...rooms]}
                onChange={(v) => {
                  setRoom(v);
                  setStudent(0);
                }}
              />
              <Select
                label="学生"
                value={uid}
                options={[{ id: 0, name: "全部学生" }, ...users]}
                onChange={setStudent}
              />
            </>
          )}
          <Select
            label="时间范围"
            value={days}
            options={[7, 30, 90, 0].map((id) => ({
              id,
              name: id ? "最近 " + id + " 天" : "全部时间",
            }))}
            onChange={setDays}
          />
          <small>时间范围用于练习统计，掌握状态取最近一次有效观测。</small>
        </div>
      )}
      <Statistics
        values={{
          平均掌握: formatPercent(
            average(practicedTopics.map((n) => n.mastery)),
          ),
          知识点覆盖: formatPercent(practicedTopics.length / nodes.length),
          完全正确率: formatPercent(average(answers.map((a) => +correct(a)))),
          得分率: formatPercent(
            answers.reduce((s, a) => s + a.score, 0) /
              answers.reduce((s, a) => s + a.points, 0),
          ),
          ...(isTeacher
            ? {
                参与学生:
                  new Set(recentRuns.map((r) => r.uid)).size +
                  " / " +
                  new Set(members.map((m) => m.uid)).size,
              }
            : {
                待复习: Object.values<number>(
                  dashboard.errors[course.id] || {},
                ).filter((x) => x < 2).length,
              }),
          累计答题: dashboard.answers.filter((a) => runsById.has(a.run)).length,
          ...(!compact
            ? {
                作答率: formatPercent(
                  average(
                    dashboard.answers
                      .filter((a) => recentRunIds.has(a.run))
                      .map((a) => +a.answered),
                  ),
                ),
              }
            : {}),
          练习分钟: Math.round(
            recentRuns.reduce((s, r) => s + r.end - r.start, 0) / 60,
          ),
        }}
      />
      <div className="split">
        <Trend
          data={trend}
          title="练习正确率"
          period={compact ? "近 30 天" : undefined}
        />
        <Card className="weak">
          <h2>
            <Focus />
            薄弱知识点
          </h2>
          {!weakTopics.length && (
            <p className="empty">暂无低于 70% 的已练习知识点</p>
          )}
          {weakTopics.slice(0, compact ? 4 : undefined).map((n) => (
            <div key={n.id} className="line between">
              <div className="grid gap-1">
                <div className="row">
                  <b>{n.name}</b>
                  <span className="chip">{formatPercent(n.mastery)}</span>
                </div>
                <small className="flex flex-wrap gap-x-4">
                  <span>练习 {n.attemptCount} 次</span>
                  <time title={formatTime(n.last)}>
                    最近练习 {day(n.last!)}
                  </time>
                </small>
              </div>
              {!isTeacher && (
                <Button variant="outline" onClick={() => startPractice(n.id)}>
                  专项练习
                </Button>
              )}
            </div>
          ))}
        </Card>
      </div>
      {!compact && (
        <>
          <div className="split">
            <Card>
              <h2>掌握等级</h2>
              <ResponsiveContainer height={185} width="100%">
                <PieChart>
                  <Pie
                    data={levels.map((name, i) => ({
                      name,
                      value: nodes.filter((n) => level(n.mastery) === i).length,
                      fill: colors[i],
                    }))}
                    innerRadius={48}
                    outerRadius={83}
                    dataKey="value"
                  />
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      color: "var(--popover-foreground)",
                      borderColor: "var(--border)",
                      borderRadius: "var(--radius)",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="row">
                {levels.map((x, i) => (
                  <small key={i} className="inline-flex items-center gap-1">
                    <span
                      className="size-2 rounded-full"
                      style={{ background: colors[i] }}
                    />
                    {x} {nodes.filter((n) => level(n.mastery) === i).length}
                  </small>
                ))}
              </div>
            </Card>
            <Card>
              <h2>章节平均掌握率</h2>
              <ResponsiveContainer width="100%" height={230}>
                <BarChart
                  layout="vertical"
                  data={chapters.map((n) => ({
                    name: n.name,
                    掌握率:
                      Math.round(
                        100 *
                          average(
                            practicedTopics
                              .filter((x) => x.parent === n.id)
                              .map((x) => x.mastery),
                          ),
                      ) || 0,
                  }))}
                >
                  <XAxis
                    stroke="var(--muted-foreground)"
                    type="number"
                    domain={[0, 100]}
                  />
                  <YAxis
                    stroke="var(--muted-foreground)"
                    type="category"
                    width={90}
                    fontSize={12}
                    dataKey="name"
                  />
                  <Bar dataKey="掌握率" fill="var(--primary)" radius={5} />
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      color: "var(--popover-foreground)",
                      borderColor: "var(--border)",
                      borderRadius: "var(--radius)",
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>
          <Card className="stack">
            <h2>知识点矩阵</h2>
            {chapters.map((h) => (
              <div key={h.id}>
                <b>{h.name}</b>
                <div className="stats mt-2">
                  {nodes
                    .filter((n) => n.parent === h.id)
                    .map((n) => (
                      <Button
                        variant="outline"
                        className="block h-auto whitespace-normal py-3"
                        key={n.id}
                        style={{
                          borderLeft: "5px solid " + colors[level(n.mastery)],
                        }}
                        onClick={() => setTopic(n.id)}
                      >
                        <span className="between">
                          <strong>{n.name}</strong>
                          <span>{formatPercent(n.mastery)}</span>
                        </span>
                        <small className="between mt-1">
                          <span>{levels[level(n.mastery)]}</span>
                          <span>{n.attemptCount} 次</span>
                          <span>正确率 {formatPercent(n.rate)}</span>
                        </small>
                      </Button>
                    ))}
                </div>
              </div>
            ))}
          </Card>
          {(!isTeacher || uid !== 0) && (
            <>
              <Select
                label="知识点"
                value={topic}
                options={nodes}
                onChange={setTopic}
              />
              <Trend
                data={answers
                  .filter((a) => a.topic === topic)
                  .map((a) => ({
                    name: day(runsById.get(a.run)!.end),
                    百分比: +(a.trace.after * 100).toFixed(1),
                  }))}
                title="掌握概率变化"
              />
            </>
          )}
          <Card className="stack">
            <h2>每日练习题量</h2>
            <div className="row">
              {Array.from(
                {
                  length:
                    days ||
                    Math.max(
                      1,
                      Math.ceil((now - (runs[0]?.end || now)) / 86400) + 1,
                    ),
                },
                (_, i) => {
                  const t = now - i * 86400,
                    n = answers.filter(
                      (a) =>
                        new Date(
                          runsById.get(a.run)!.end * 1000,
                        ).toDateString() === new Date(t * 1000).toDateString(),
                    ).length;
                  return (
                    <span
                      key={i}
                      title={day(t) + " 练习了 " + n + " 题"}
                      className="size-5 rounded-sm"
                      style={{
                        background: n ? "var(--primary)" : "var(--border)",
                        opacity: n ? Math.min(1, 0.3 + n / 15) : 1,
                      }}
                    />
                  );
                },
              ).reverse()}
            </div>
          </Card>
        </>
      )}
      {isTeacher && (
        <Card>
          <div className="between">
            <h2>题目分析</h2>
            <small>按正确率升序</small>
          </div>
          {questionStats.slice(0, compact ? 5 : undefined).map((q) => (
            <details key={q.id} className="line">
              <summary>
                <small>#{q.id}</small>
                <span className="grow">{q.body.text.slice(0, 40)}</span>
                <small>作答 {q.attemptCount} 次</small>
                <strong>正确率 {formatPercent(q.rate)}</strong>
              </summary>
              <div className="between py-2">
                <span>预估难度 {q.body.difficulty}</span>
                <span>实际得分率 {formatPercent(q.score)}</span>
              </div>
              {q.body.options.map((o, i) => (
                <p key={i} className="between">
                  <span>{o}</span>
                  <small>
                    选择
                    {
                      q.attempts.filter((a) => a.value?.includes(String(i)))
                        .length
                    }{" "}
                    次
                  </small>
                </p>
              ))}
            </details>
          ))}
        </Card>
      )}
      {isTeacher && uid > 0 && !compact && (
        <Card>
          <h2>错题记录</h2>
          {answers
            .filter((a) => a.score < a.points)
            .map((a) => (
              <div className="between line" key={a.id}>
                <small>#{a.qid}</small>
                <b className="grow">{a.kind}</b>
                <span>
                  得分 {a.score} / {a.points}
                </span>
                <Button variant="outline" onClick={() => props.openRun(a.run,a.qid)}>
                  查看解析
                </Button>
              </div>
            ))}
        </Card>
      )}
      {isTeacher && !compact && (
        <PracticeHistory {...props} room={room} uid={uid} />
      )}
    </>
  );
}
