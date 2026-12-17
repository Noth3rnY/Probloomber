import type { ReviewedAnswer } from "../../api";
import { useState } from "react";
import { letter } from "../../lib/display";
import { MarkdownContent } from "../ui";
import { Button } from "../ui/button";
import { AnswerFields } from "./answer-fields";
import { RotateCcw } from "lucide-react";

export function AnswerReview({
  answer,
  student = false,
  onRetry,
}: {
  answer: ReviewedAnswer;
  student?: boolean;
  onRetry?: (active: boolean) => void;
}) {
  const { snap: snapshot } = answer;
  const [retry, setRetry] = useState(false);
  const [attempt, setAttempt] = useState<string[] | null>(null);
  const values = attempt ?? answer.value;
  const label = student ? (attempt ? "本次作答" : "我的答案") : "学生答案";
  const blanks = snapshot.kind === "填空" ? snapshot.keys.length : 0;
  function reset() {
    setRetry(false);
    setAttempt(null);
    onRetry?.(false);
  }
  return (
    <>
      <MarkdownContent text={snapshot.materialText} />
      <div className="text-[17px] font-medium">
        <MarkdownContent text={snapshot.text} />
      </div>
      {retry ? (
        <div className="stack">
          <AnswerFields
            prompt={{ ...snapshot, blanks }}
            currentAnswer={values}
            updateAnswer={setAttempt}
          />
          <div className="row justify-end">
            <Button variant="ghost" onClick={reset}>
              取消
            </Button>
            <Button
              disabled={!values.some((v) => v.trim())}
              onClick={() => setRetry(false)}
            >
              核对答案
            </Button>
          </div>
        </div>
      ) : (
        <>
          {attempt && <h3>重做结果</h3>}
          {snapshot.order.length > 0 ? (
            <div className="grid gap-2">
              {snapshot.order.map((k, i) => {
                const chosen = values.includes(String(k)),
                  correct = snapshot.keys.includes(String(k));
                return (
                  <div
                    key={k}
                    className={
                      "flex items-center gap-3 rounded-xl border px-4 py-3 " +
                      (correct
                        ? "border-primary/50 bg-primary/10"
                        : chosen
                          ? "border-destructive/50 bg-destructive/10"
                          : "")
                    }
                  >
                    <strong className="text-muted-foreground">
                      {letter(i)}
                    </strong>
                    <div className="grow">
                      <MarkdownContent text={snapshot.options[k]} />
                    </div>
                    {correct || chosen ? (
                      <strong
                        className={
                          "text-sm " + (correct ? "text-primary" : "bad")
                        }
                      >
                        {chosen
                          ? correct
                            ? "选对"
                            : student
                              ? "错选"
                              : "学生错选"
                          : values.length && snapshot.kind === "多选"
                            ? "漏选"
                            : "正确答案"}
                      </strong>
                    ) : null}
                  </div>
                );
              })}
              {!values.length && <small>未作答</small>}
            </div>
          ) : (
            Array.from({ length: blanks || 1 }, (_, i) => (
              <div className="review" key={i}>
                <section>
                  <small>
                    {label}
                    {blanks > 1 ? "（第 " + (i + 1) + " 空）" : ""}
                  </small>
                  <MarkdownContent
                    text={values[i]?.trim() ? values[i] : "未作答"}
                  />
                </section>
                <section>
                  <small>参考答案</small>
                  <MarkdownContent
                    text={
                      blanks
                        ? snapshot.keys[i].split("|").join(" 或 ")
                        : snapshot.keys.join("\n") || "见评分标准"
                    }
                  />
                </section>
              </div>
            ))
          )}
          {student && (
            <div className="row">
              {attempt && (
                <Button variant="ghost" onClick={reset}>
                  查看原作答
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setAttempt([]);
                  setRetry(true);
                  onRetry?.(true);
                }}
              >
                <RotateCcw />
                重做本题
              </Button>
            </div>
          )}
          {snapshot.explanation && (
            <section className="grid gap-2 border-t pt-4">
              <h3>解析</h3>
              <MarkdownContent text={snapshot.explanation} />
            </section>
          )}
          {snapshot.rubric && (
            <section>
              <h3>评分标准</h3>
              <MarkdownContent text={snapshot.rubric} />
            </section>
          )}
          {!attempt && answer.comment && (
            <section>
              <h3>教师评语</h3>
              <p>{answer.comment}</p>
            </section>
          )}
        </>
      )}
    </>
  );
}
