import { notice } from "../ui/dialog";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { Input } from "../ui/input";
import { PageProps } from "../../lib/dashboard";
import { Fragment, useState } from "react";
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
    <div className="settings">
      <Card className="profile">
        {profile.avatar ? (
          <img className="avatar" src={profile.avatar} />
        ) : (
          <span className="avatar">{profile.name.slice(0, 1)}</span>
        )}
        <h2>{profile.name}</h2>
        <small>
          {profile.login} · {profile.role} · 上次登录 {formatTime(profile.last)}
        </small>
        <Upload done={(avatar) => setProfile({ ...profile, avatar })} />
        <h3>外观主题</h3>
        <Theme />
      </Card>
      <Card className="stack">
        <h2>个人资料</h2>
        {Object.entries({
          name: "姓名",
          number: "学号 / 工号",
          old: "原密码",
          password: "新密码（留空不修改）",
        }).map(([field, label]) => (
          <Fragment key={field}>
            {field === "old" && <h2>修改密码</h2>}
            <label className="grid">
              <span>{label}</span>
              <Input
                type={["old", "password"].includes(field) ? "password" : "text"}
                value={profile[field as keyof typeof profile]}
                onChange={(e) =>
                  setProfile({ ...profile, [field]: e.target.value })
                }
              />
            </label>
          </Fragment>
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
            notice("保存成功");
          }}
        >
          保存设置
        </Button>
      </Card>
    </div>
  );
}
