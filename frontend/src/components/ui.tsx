import Markdown from "react-markdown";
import gfm from "remark-gfm";
import math from "remark-math";
import katex from "rehype-katex";
import hl from "rehype-highlight";
import { unwrap } from "../lib/dashboard";
import * as api from "../api";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Tabs as TabsRoot, TabsList, TabsTrigger } from "./ui/tabs";
export function MarkdownContent({ text }: { text?: string }) {
  return text ? (
    <div className="md">
      <Markdown remarkPlugins={[gfm, math]} rehypePlugins={[katex, hl]}>
        {text}
      </Markdown>
    </div>
  ) : null;
}
export function Upload({ done }: { done: (url: string) => void }) {
  return (
    <Button asChild variant="outline">
      <label className="file">
        上传图片
        <input
          hidden
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) done(await unwrap(api.upload({ file })));
          }}
        />
      </label>
    </Button>
  );
}
export function Statistics({
  values,
}: {
  values: Record<string, string | number>;
}) {
  return (
    <div className="stats">
      {Object.entries(values).map(([k, v]) => (
        <Card key={k} className="gap-1 p-4">
          <small>{k}</small>
          <strong>{String(v)}</strong>
        </Card>
      ))}
    </div>
  );
}
export function Options({ list }: { list: { id: number; name: string }[] }) {
  return list.map((x) => (
    <option key={x.id} value={x.id}>
      {x.name}
    </option>
  ));
}
export function Tabs({
  list,
  value,
  set,
}: {
  list: string[];
  value: string;
  set: (tab: string) => void;
}) {
  return (
    <TabsRoot
      value={value}
      onValueChange={set}
      className="max-w-full overflow-x-auto"
    >
      <TabsList>
        {list.map((label) => (
          <TabsTrigger value={label} key={label}>
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
    </TabsRoot>
  );
}
