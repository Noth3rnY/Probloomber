import { Check } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { MarkdownContent } from "../ui";
import { letter, toggle } from "../../lib/display";
import type { Prompt } from "../../api";
export function optionValues(kind: string, values: string[], k: number) {
  return kind === "多选" ? toggle(values, String(k)) : [String(k)];
}
export function AnswerFields({
  prompt,
  currentAnswer,
  updateAnswer,
  locked = false,
}: {
  prompt: Prompt;
  currentAnswer: string[];
  updateAnswer: (values: string[]) => void;
  locked?: boolean;
}) {
  return (
    <>
      {" "}
      {prompt.order.map((k, j) => (
        <Button
          variant="outline"
          disabled={locked}
          key={k}
          aria-pressed={currentAnswer.includes(String(k))}
          className="choice h-auto w-full justify-start gap-3 whitespace-normal px-4 py-3 text-left text-[length:inherit]"
          onClick={() =>
            updateAnswer(optionValues(prompt.kind, currentAnswer, k))
          }
        >
          <b>{letter(j)}</b>
          <MarkdownContent text={prompt.options[k]} />
          {currentAnswer.includes(String(k)) && (
            <Check className="ml-auto text-primary" />
          )}
        </Button>
      ))}
      {Array.from({ length: prompt.blanks }, (_, j) => (
        <Input
          disabled={locked}
          key={j}
          aria-label={"第 " + (j + 1) + " 空"}
          placeholder={"第 " + (j + 1) + " 空"}
          value={currentAnswer[j] || ""}
          onChange={(e) =>
            updateAnswer(
              Array.from({ length: prompt.blanks }, (_, l) =>
                l === j ? e.target.value : currentAnswer[l] || "",
              ),
            )
          }
        />
      ))}
      {prompt.kind === "简答" && (
        <>
          <Textarea
            aria-label="简答题答案"
            rows={9}
            disabled={locked}
            placeholder="输入答案，支持 Markdown"
            value={currentAnswer[0] || ""}
            onChange={(e) => updateAnswer([e.target.value])}
          />
          <details>
            <summary>预览</summary>
            <MarkdownContent text={currentAnswer[0]} />
          </details>
        </>
      )}{" "}
    </>
  );
}
