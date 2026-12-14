import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { PageProps } from "../../lib/dashboard";
import { ResourceActions } from "./resource-actions";

import * as api from "../../api";
export function Classrooms(props: PageProps) {
  const { dashboard, isTeacher, mutateAndRefresh } = props;
  return (
    <>
      {isTeacher ? (
        <ResourceActions props={props} kind="room" resource={null} />
      ) : (
        <Button
          onClick={() => {
            const code = prompt("班级邀请码");
            if (code) mutateAndRefresh(api.action({ action: "join", code }));
          }}
        >
          加入班级
        </Button>
      )}
      {dashboard.rooms.map((room) => (
        <Card key={room.id} className="stack">
          <h2>
            {room.name}
            {room.off ? " · 已归档" : ""}
          </h2>
          {room.intro}
          {isTeacher ? (
            <>
              <ResourceActions props={props} resource={room} kind="room" />
              <div className="row">
                邀请码 <b>{room.code}</b>
                <Button
                  variant="outline"
                  onClick={() =>
                    mutateAndRefresh(
                      api.action({ action: "renew", id: room.id }),
                    )
                  }
                >
                  更换
                </Button>
              </div>
              <div className="row">
                开设课程{" "}
                {dashboard.courses.map((course) => (
                  <label key={course.id}>
                    <input
                      type="checkbox"
                      checked={dashboard.links.some(
                        (assignment) =>
                          assignment.room === room.id &&
                          assignment.course === course.id,
                      )}
                      onChange={() =>
                        mutateAndRefresh(
                          api.action({
                            action: "link",
                            id: room.id,
                            target: course.id,
                          }),
                        )
                      }
                    />
                    {course.name}
                  </label>
                ))}
              </div>
              <details>
                <summary>
                  班级成员 ·{" "}
                  {
                    dashboard.members.filter(
                      (member) => member.room === room.id,
                    ).length
                  }
                </summary>
                {dashboard.members
                  .filter((member) => member.room === room.id)
                  .map((member) => {
                    const student = dashboard.users.find(
                      (x) => x.id === member.uid,
                    );
                    return (
                      <div key={member.uid} className="line between">
                        {student?.name} {student?.number}
                        <Button
                          variant="outline"
                          onClick={() =>
                            confirm("移除此成员？") &&
                            mutateAndRefresh(
                              api.action({
                                action: "remove",
                                id: room.id,
                                target: member.uid,
                              }),
                            )
                          }
                        >
                          移除
                        </Button>
                      </div>
                    );
                  })}
              </details>
            </>
          ) : (
            <>
              <small>
                {dashboard.courses
                  .filter((course) =>
                    dashboard.links.some(
                      (assignment) =>
                        assignment.course === course.id &&
                        assignment.room === room.id,
                    ),
                  )
                  .map((course) => course.name)
                  .join(" / ")}
              </small>
              <Button
                variant="outline"
                onClick={() =>
                  confirm("退出班级？进行中的练习将放弃。") &&
                  mutateAndRefresh(api.action({ action: "leave", id: room.id }))
                }
              >
                退出班级
              </Button>
            </>
          )}
        </Card>
      ))}
    </>
  );
}
