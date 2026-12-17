import { notice } from "../ui/dialog";
import { ArrowRight, UserRound, LockKeyhole, Eye, EyeOff } from "lucide-react";
import { Button } from "../ui/button";
import { Card, CardTitle, CardDescription } from "../ui/card";
import { Select } from "../ui/select";
import { Input } from "../ui/input";
import { z } from "zod";
import { PageProps, unwrap } from "../../lib/dashboard";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Logo, Theme } from "../layout/identity";
import * as api from "../../api";

const schema = z.object({
  login: z.string().min(1),
  password: z.string().min(6),
  role: z.enum(["学生", "教师"]),
  name: z.string(),
});
export function Login({ refresh }: Pick<PageProps, "refresh">) {
  const [visible, setVisible] = useState(false);
  const [signup, setSignup] = useState(false);
  const {
    register,
    setValue,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { role: "学生", name: "", login: "", password: "" },
  });
  return (
    <div className="access">
      <section className="scenery" aria-hidden="true" />
      <section className="signin">
        <div className="between">
          <Logo />
          <Theme />
        </div>
        <Card>
          <div>
            <CardTitle>{signup ? "创建账号" : "欢迎回来"}</CardTitle>
            <CardDescription>
              {signup
                ? "选择身份，填写注册信息"
                : "登录 Probloomber 智能刷题与诊断系统"}
            </CardDescription>
          </div>
          <form
            className="stack"
            onSubmit={handleSubmit(async (x) => {
              try {
                await unwrap(api.authenticate({ ...x, signup }));
                refresh();
              } catch (e) {
                notice(String(e));
              }
            })}
          >
            {signup && (
              <>
                <label className="grid gap-2">
                  姓名或昵称
                  <Input {...register("name")} />
                </label>
                <label>
                  身份
                  <Select
                    label="身份"
                    value={watch("role")}
                    options={
                      [
                        { id: "学生", name: "学生" },
                        { id: "教师", name: "教师" },
                      ] as const
                    }
                    onChange={(v) => setValue("role", v)}
                  />
                </label>
              </>
            )}
            <label className="grid gap-2">
              用户名
              <span className="field">
                <UserRound />
                <Input
                  autoComplete="username"
                  placeholder="请输入用户名"
                  {...register("login")}
                />
              </span>
            </label>
            <label className="grid gap-2">
              密码
              <span className="field">
                <LockKeyhole />
                <Input
                  type={visible ? "text" : "password"}
                  autoComplete={signup ? "new-password" : "current-password"}
                  placeholder={signup ? "至少 6 位" : "请输入密码"}
                  {...register("password")}
                />
                <button
                  type="button"
                  aria-label={visible ? "隐藏密码" : "显示密码"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </button>
              </span>
            </label>
            {Object.keys(errors).length > 0 && (
              <small className="bad">请输入用户名及至少 6 位密码</small>
            )}
            <Button>
              {signup ? "注册并登录" : "登录"}
              <ArrowRight />
            </Button>
          </form>
          <Button
            variant="link"
            onClick={() => {
              setVisible(false);
              setSignup(!signup);
            }}
          >
            {signup ? "已有账号，返回登录" : "注册新账号"}
          </Button>
        </Card>
      </section>
    </div>
  );
}
