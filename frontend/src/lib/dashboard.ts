import * as api from "../api";

type ApiResponse = { status: number; data: unknown };
type ResponseData<R> = R extends { status: 200; data: infer Data }
  ? Data
  : never;
export async function unwrap<R extends ApiResponse>(
  request: Promise<R>,
): Promise<ResponseData<R>> {
  const { status, data } = await request;
  if (status !== 200) {
    const detail = (data as { detail?: string | { msg: string }[] } | null)
      ?.detail;
    throw new Error(
      typeof detail === "string" ? detail : detail?.[0]?.msg || "操作失败",
    );
  }
  return data as ResponseData<R>;
}

export interface WorkspaceProps {
  dashboard: api.Dashboard;
  compact?: boolean;
  isTeacher: boolean;
  refresh: () => Promise<void>;
  mutateAndRefresh: <R extends ApiResponse>(
    request: Promise<R>,
  ) => Promise<ResponseData<R>>;
}
export interface PageProps extends WorkspaceProps {
  course: api.CourseInfo;
  roomId: number;
  topic: number;
  startPractice: (topic?: number) => void;
  openRun: (runId: number, questionId?: number) => void;
}

// 学生的题库摘要只有标识和归属，教师响应才包含可编辑内容。
export function hasContent(
  question: api.QuestionRecord,
): question is api.QuestionRecord & { body: api.QuestionContent } {
  return question.body !== undefined;
}
export function completedRuns(
  dashboard: api.Dashboard,
  courseId: number,
  roomId: number,
  studentId: number,
) {
  return dashboard.runs.filter(
    (run): run is api.PracticeRun & { end: number } =>
      run.end !== null &&
      run.course === courseId &&
      (!roomId || run.room === roomId) &&
      (!studentId || run.uid === studentId),
  );
}
