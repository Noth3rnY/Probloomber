import { Plus, Pencil, Archive, Trash2, ArchiveRestore } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { showDialog, confirmAction } from "../ui/dialog";
import { PageProps, WorkspaceProps } from "../../lib/dashboard";
import * as api from "../../api";

export function ResourceActions({
  props,
  resource,
  kind,
  parent = 0,
}: {
  props: WorkspaceProps & Partial<Pick<PageProps, "course">>;
  resource: {
    id: number;
    name: string;
    intro?: string;
    cover?: string;
    off: boolean;
  } | null;
  kind: "room" | "course" | "node";
  parent?: number;
}) {
  const { mutateAndRefresh, course } = props;
  const label = {
    room: "班级",
    course: "课程",
    node:
      parent ||
      (resource &&
        props.dashboard.nodes.find((n) => n.id === resource.id)?.parent)
        ? "知识点"
        : "章节",
  }[kind];
  function edit() {
    return showDialog({
      title: (resource ? "编辑" : "新增") + label,
      action: resource ? "保存" : "创建",
      children: (
        <>
          <label className="grid">
            {label}名称
            <Input
              name="name"
              required
              pattern={".*\\S.*"}
              defaultValue={resource?.name}
            />
          </label>
          {kind !== "node" && (
            <label className="grid">
              简介
              <Textarea name="intro" defaultValue={resource?.intro} />
            </label>
          )}
        </>
      ),
      submit: (form) =>
        mutateAndRefresh(
          api.edit({
            type: kind,
            id: resource?.id,
            course: course?.id,
            parent,
            name: String(form.get("name")).trim(),
            intro: String(form.get("intro") || ""),
            cover: resource?.cover,
          }),
        ),
    });
  }
  if (!resource)
    return (
      <Button className="self-start" onClick={edit}>
        <Plus />
        新增{label}
      </Button>
    );
  return (
    <div className="row resource-actions">
      <Button variant="outline" onClick={edit}>
        <Pencil />
        编辑
      </Button>
      <Button
        variant="outline"
        onClick={async () => {
          if (
            !resource.off &&
            kind !== "node" &&
            !(await confirmAction(
              "归档「" + resource.name + "」会中止相关的进行中练习。",
              "归档",
              true,
            ))
          )
            return;
          await mutateAndRefresh(
            api.action({ action: "archive", kind, id: resource.id }),
          );
        }}
      >
        {resource.off ? <ArchiveRestore /> : <Archive />}
        {resource.off ? "恢复" : "归档"}
      </Button>
      <Button
        variant="ghost"
        className="bad"
        onClick={async () => {
          if (
            await confirmAction(
              "确定删除「" + resource.name + "」？删除后无法恢复。",
              "删除",
              true,
            )
          ) {
            await mutateAndRefresh(
              api.action({ action: "delete", kind, id: resource.id }),
            );
            if (kind === "room") location.replace("#classrooms");
            if (kind === "course") location.replace("#courses");
          }
        }}
      >
        <Trash2 />
        删除
      </Button>
    </div>
  );
}
