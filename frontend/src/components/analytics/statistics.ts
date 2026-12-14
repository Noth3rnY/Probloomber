import type * as api from "../../api";
import { hasContent, completedRuns } from "../../lib/dashboard";
export const average = (xs: number[]) =>
  xs.reduce((s, x) => s + x, 0) / xs.length;
export const day = (t: number) =>
  new Date(t * 1000).toLocaleDateString("zh-CN", {
    month: "numeric",
    day: "numeric",
  });
export function summarize(
  dashboard: api.Dashboard,
  course: api.CourseInfo,
  room: number,
  uid: number,
  days: number,
  topicId: number,
) {
  const rooms = dashboard.rooms.filter((r) =>
      dashboard.links.some((l) => l.room === r.id && l.course === course.id),
    ),
    courseNodes = dashboard.nodes.filter(
      (n) => n.course === course.id && !n.off,
    );
  const chapters = courseNodes.filter((n) => !n.parent),
    topics = courseNodes.filter((n) => chapters.some((h) => h.id === n.parent));
  const now = Date.now() / 1000;
  const runs = completedRuns(dashboard, course.id, room, uid).sort(
    (a, b) => a.end - b.end,
  );
  const runsById = new Map(runs.map((r) => [r.id, r]));
  const scoredAnswers = dashboard.answers
    .filter(
      (
        a,
      ): a is api.AnswerSummary & { trace: api.MasteryTrace; score: number } =>
        runsById.has(a.run) && a.trace != null && a.score != null,
    )
    .sort(
      (a, b) =>
        runsById.get(a.run)!.end - runsById.get(b.run)!.end || a.id - b.id,
    );
  const recentRuns = runs.filter((r) => !days || r.end > now - days * 86400),
    recentRunIds = new Set(recentRuns.map((r) => r.id)),
    answers = scoredAnswers.filter((a) => recentRunIds.has(a.run)),
    correct = (a: api.AnswerSummary) => a.score === a.points;
  const nodes = topics.map((n) => {
    const attempts = scoredAnswers.filter((answer) => answer.topic === n.id);
    const lastAttempt = attempts.at(-1);
    // 每名学生仅贡献一次最新掌握概率，避免练习次数多的学生权重过高。
    const latestByStudent = new Map<number, number>();
    for (const answer of attempts) {
      const run = runsById.get(answer.run)!;
      latestByStudent.set(run.uid, answer.trace.after);
    }
    return {
      ...n,
      mastery: lastAttempt ? average([...latestByStudent.values()]) : null,
      attemptCount: attempts.length,
      rate: average(attempts.map((answer) => Number(correct(answer)))),
      last: lastAttempt && runsById.get(lastAttempt.run)!.end,
    };
  });
  const practicedTopics = nodes.filter(
      (n): n is typeof n & { mastery: number } => n.mastery != null,
    ),
    weakTopics = practicedTopics
      .filter((n) => n.mastery < 0.7)
      .sort((a, b) => a.mastery - b.mastery);
  const trend = recentRuns
    .map((r) => ({
      name: day(r.end),
      百分比: Math.round(
        average(answers.filter((a) => a.run === r.id).map((x) => +correct(x))) *
          100,
      ),
    }))
    .filter((x) => isFinite(x.百分比));
  const topic = topicId || practicedTopics[0]?.id || topics[0]?.id;
  const questionStats = dashboard.questions
    .filter(hasContent)
    .filter((q) => dashboard.me.role === "教师" && q.course === course.id)
    .map((q) => {
      const attempts = answers.filter((answer) => answer.qid === q.id);
      return {
        ...q,
        attemptCount: attempts.length,
        rate: average(attempts.map((x) => +correct(x))),
        score: average(attempts.map((x) => x.score / x.points)),
        attempts,
      };
    })
    .filter((q) => q.attemptCount)
    .sort((a, b) => a.rate - b.rate);
  const members = dashboard.members.filter(
    (m) => rooms.some((r) => r.id === m.room) && (!room || room === m.room),
  );
  const users = dashboard.users.filter(
    (u) =>
      members.some((m) => m.uid === u.id) || runs.some((r) => r.uid === u.id),
  );
  return {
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
  };
}
