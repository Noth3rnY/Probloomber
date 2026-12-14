import { Button } from "../ui/button";
import { PageProps } from "../../lib/dashboard";
import * as api from "../../api";
export function ResourceActions({
  props,
  resource,
  kind,
  parent = 0,
}: {
  props: PageProps;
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
  async function edit() {
    const name = prompt("名称", resource?.name || "");
    if (!name) return;
    const intro = kind === "node" ? "" : prompt("简介", resource?.intro || "");
    if (intro == null) return;
    await mutateAndRefresh(
      api.edit({
        type: kind,
        id: resource?.id,
        course: course?.id,
        parent,
        name,
        intro,
        cover: resource?.cover,
      }),
    );
  }
  return (
    <div className="row">
      <Button variant="outline" onClick={edit}>
        {resource
          ? "编辑"
          : "新增" +
            { room: "班级", course: "课程", node: parent ? "知识点" : "章节" }[
              kind
            ]}
      </Button>
      {resource && (
        <>
          <Button
            variant="outline"
            onClick={() =>
              mutateAndRefresh(
                api.action({ action: "archive", kind, id: resource.id }),
              )
            }
          >
            {resource.off ? "恢复" : "归档"}
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              confirm("删除未使用的记录？") &&
              mutateAndRefresh(
                api.action({ action: "delete", kind, id: resource.id }),
              )
            }
          >
            删除
          </Button>
        </>
      )}
    </div>
  );
}
