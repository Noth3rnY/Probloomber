import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { PageProps } from "../../lib/dashboard";
import { ResourceActions } from "./resource-actions";
import { formatPercent } from "../../lib/display";
export function ChapterTree(props: PageProps) {
  const { dashboard, course, isTeacher, navigate } = props,
    nodes = dashboard.nodes.filter(
      (node) => node.course === course.id && (isTeacher || !node.off),
    );
  return (
    <>
      {isTeacher && (
        <ResourceActions props={props} kind="node" resource={null} />
      )}
      {nodes
        .filter((node) => !node.parent)
        .map((chapter) => (
          <Card className="chapter" key={chapter.id}>
            <details open>
              <summary>{chapter.name}</summary>
              {isTeacher && (
                <div className="row">
                  <ResourceActions
                    props={props}
                    kind="node"
                    resource={chapter}
                  />
                  <ResourceActions
                    props={props}
                    kind="node"
                    parent={chapter.id}
                    resource={null}
                  />
                </div>
              )}
              {nodes
                .filter((node) => node.parent === chapter.id)
                .map((node) => {
                  const attempts = dashboard.answers
                    .filter((x) => x.topic === node.id && x.trace)
                    .sort((a, b) => a.run - b.run);
                  return (
                    <div key={node.id} className="between line">
                      {node.name}
                      {isTeacher ? (
                        <ResourceActions
                          props={props}
                          kind="node"
                          resource={node}
                        />
                      ) : (
                        <>
                          <small>
                            {attempts.length} 次 ·{" "}
                            {formatPercent(attempts.at(-1)?.trace?.after)}
                          </small>
                          <Button
                            variant="outline"
                            onClick={() =>
                              navigate("开始练习", course.id, node.id)
                            }
                          >
                            专项练习
                          </Button>
                        </>
                      )}
                    </div>
                  );
                })}
            </details>
          </Card>
        ))}
    </>
  );
}
