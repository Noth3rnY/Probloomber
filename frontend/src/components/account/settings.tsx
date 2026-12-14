import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Input } from "../ui/input";
import { PageProps } from "../../lib/dashboard";
import { useState } from "react";
import { Theme } from "../layout/identity";
import { formatTime } from "../../lib/display";
import { Upload } from "../ui";
import * as api from "../../api";
export function SettingsPage({ dashboard, mutateAndRefresh }: PageProps) {
  const [profile, setProfile] = useState({
    ...dashboard.me,
    old: "",
    password: "",
  });
  return (
    <Card className="stack">
      <Theme />
      <small>
        {profile.login} · {profile.role} · 上次登录 {formatTime(profile.last)}
      </small>
      <Upload done={(avatar) => setProfile({ ...profile, avatar })} />
      {Object.entries({
        name: "姓名",
        number: "学号 / 工号",
        old: "原密码",
        password: "新密码（留空不修改）",
      }).map(([field, label]) => (
        <label key={field}>
          <span className="w-48">{label}</span>
          <Input
            type={["old", "password"].includes(field) ? "password" : "text"}
            value={profile[field as keyof typeof profile]}
            onChange={(e) =>
              setProfile({ ...profile, [field]: e.target.value })
            }
          />
        </label>
      ))}
      <Button
        onClick={async () => {
          await mutateAndRefresh(
            api.profile({
              name: profile.name,
              number: profile.number,
              avatar: profile.avatar,
              old: profile.old,
              password: profile.password,
            }),
          );
          alert("保存成功");
        }}
      >
        保存设置
      </Button>
    </Card>
  );
}
