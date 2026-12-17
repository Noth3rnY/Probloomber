import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import * as api from "../../api";
import { useState } from "react";

import { unwrap } from "../../lib/dashboard";
export function ScoreForm({
  answer,
  done,
}: {
  answer: api.ReviewedAnswer;
  done: () => Promise<void>;
}) {
  const [score, setScore] = useState(answer.score ?? ""),
    [comment, setComment] = useState(answer.comment || "");
  return (
    <div className="stack scoring">
      <label>
        评分（满分 {answer.snap.points}）
        <Input
          type="number"
          min={0}
          max={answer.snap.points}
          value={score}
          onChange={(e) => setScore(e.target.value)}
        />
      </label>
      <Textarea
        placeholder="评语"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      <Button
        disabled={score === ""}
        onClick={async () => {
          await unwrap(api.rate(answer.id, { score: +score, comment }));
          await done();
        }}
      >
        保存评分
      </Button>
    </div>
  );
}
