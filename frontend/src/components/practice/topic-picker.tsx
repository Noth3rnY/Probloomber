import { useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { PageProps } from "../../lib/dashboard";
import { formatPercent, toggle } from "../../lib/display";
import { summarize } from "../analytics/statistics";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Card } from "../ui/card";

export function TopicPicker({
  dashboard,
  course,
  selected,
  onChange,
}: Pick<PageProps, "dashboard" | "course"> & {
  selected: number[];
  onChange: (ids: number[]) => void;
}) {
  const { chapters, nodes, weakTopics } = summarize(
    dashboard,
    course,
    0,
    dashboard.me.id,
    0,
    0,
  );
  const available = new Set(
    dashboard.questions
      .filter((q) => q.course === course.id)
      .map((q) => q.topic),
  );
  const topics = nodes.filter((t) => available.has(t.id));
  const weak = weakTopics.filter((t) => available.has(t.id));
  const fresh = topics.filter((t) => t.mastery === null);
  const [query, setQuery] = useState("");
  const [opened, setOpened] = useState(
    () => topics.find((t) => selected.includes(t.id))?.parent,
  );
  const needle = query.trim().toLowerCase();
  const groups = chapters
    .map((chapter) => {
      const all = topics.filter((t) => t.parent === chapter.id);
      const visible = chapter.name.toLowerCase().includes(needle)
        ? all
        : all.filter((t) => t.name.toLowerCase().includes(needle));
      return { chapter, all, visible };
    })
    .filter((g) => g.visible.length);
  return (
    <Card className="gap-4">
      <div className="between">
        <h2>练习范围</h2>
        <div className="row">
          <small aria-live="polite">
            {selected.length
              ? "已选 " + selected.length + " 个知识点"
              : "全部章节"}
          </small>
          {selected.length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => onChange([])}>
              清空
            </Button>
          )}
        </div>
      </div>
      <div className="between">
        <div className="row">
          <Button
            size="sm"
            variant="outline"
            disabled={!weak.length}
            onClick={() => {
              setQuery("");
              onChange(weak.map((t) => t.id));
            }}
          >
            薄弱知识点
            <span className="text-muted-foreground tabular-nums">
              {weak.length}
            </span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!fresh.length}
            onClick={() => {
              setQuery("");
              onChange(fresh.map((t) => t.id));
            }}
          >
            未练习
            <span className="text-muted-foreground tabular-nums">
              {fresh.length}
            </span>
          </Button>
        </div>
        <div className="relative w-full sm:w-64">
          <Search
            size={16}
            className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            className="pl-9"
            aria-label="搜索章节或知识点"
            placeholder="搜索章节或知识点"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>
      <div className="max-h-80 divide-y overflow-y-auto border-y">
        {groups.map(({ chapter, all, visible }) => {
          const expanded = !!needle || opened === chapter.id;
          const ids = all.map((t) => t.id);
          const count = ids.filter((id) => selected.includes(id)).length;
          const whole = count === ids.length;
          return (
            <div key={chapter.id}>
              <div className="flex items-center gap-2 py-1">
                <button
                  className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left"
                  aria-expanded={expanded}
                  disabled={!!needle}
                  onClick={() => setOpened(expanded ? undefined : chapter.id)}
                >
                  <ChevronDown
                    size={16}
                    className={expanded ? "" : "-rotate-90"}
                  />
                  <b>{chapter.name}</b>
                  <small className={count ? "text-primary" : ""}>
                    {count} / {ids.length}
                  </small>
                </button>
                <Button
                  variant={whole ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() =>
                    onChange(
                      whole
                        ? selected.filter((id) => !ids.includes(id))
                        : [...new Set([...selected, ...ids])],
                    )
                  }
                >
                  {whole ? "取消整章" : "选整章"}
                </Button>
              </div>
              {expanded && (
                <div className="grid gap-1 pb-2 sm:grid-cols-2">
                  {visible.map((t) => (
                    <button
                      key={t.id}
                      aria-label={t.name}
                      aria-pressed={selected.includes(t.id)}
                      className="group flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted aria-pressed:bg-primary/10"
                      onClick={() => onChange(toggle(selected, t.id))}
                    >
                      <span className="flex size-4 shrink-0 items-center justify-center rounded border border-muted-foreground group-aria-pressed:border-primary group-aria-pressed:bg-primary">
                        {selected.includes(t.id) && (
                          <Check
                            size={13}
                            className="text-primary-foreground"
                          />
                        )}
                      </span>
                      {t.name}
                      <small className="ml-auto shrink-0">
                        {t.mastery === null
                          ? "未练习"
                          : "掌握 " + formatPercent(t.mastery)}
                      </small>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {!groups.length && (
          <p className="py-4 text-center text-muted-foreground">
            {needle ? "没有匹配的章节或知识点" : "暂无可练习的知识点"}
          </p>
        )}
      </div>
    </Card>
  );
}
