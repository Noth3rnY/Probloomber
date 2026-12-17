import * as api from "../../api";
import { letter } from "../../lib/display";
import { MarkdownContent } from "../ui";
export function AnswerReview({ answer }: { answer: api.ReviewedAnswer }) {
  const snapshot = answer.snap,
    formatAnswer = (values: string[]) =>
      snapshot.options.length
        ? snapshot.order
            .map((k, i) => (values.includes(String(k)) ? letter(i) : ""))
            .filter(Boolean)
            .join("、")
        : values.join(" / ");
  return (
    <>
      <MarkdownContent text={snapshot.materialText} />
      <MarkdownContent text={snapshot.text} />
      {snapshot.order.map((k, i) => (
        <MarkdownContent
          key={k}
          text={letter(i) + ". " + snapshot.options[k]}
        />
      ))}
      <div className="review">
        <section>
          <small>学生答案</small>
          <MarkdownContent text={formatAnswer(answer.value) || "未作答"} />
        </section>
        <section>
          <small>参考答案</small>
          <MarkdownContent text={formatAnswer(snapshot.keys)} />
        </section>
      </div>
      <MarkdownContent text={snapshot.explanation} />
      <MarkdownContent text={snapshot.rubric} />
      {answer.comment && <p>教师评语 · {answer.comment}</p>}
    </>
  );
}
