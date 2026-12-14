import { Button } from "../ui/button";
import { Card, CardTitle, CardDescription } from "../ui/card";
import { NativeSelect } from "../ui/native-select";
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
  const [signup, setSignup] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { role: "学生", name: "", login: "", password: "" },
  });
  return (
    <div className="mx-auto flex min-h-svh w-full max-w-sm flex-col items-center justify-center gap-6 px-4">
      <Logo />
      <Card className="w-full">
        <div className="grid gap-1.5">
          <CardTitle className="text-xl">
            {signup ? "创建账号" : "登录"}
          </CardTitle>
          <CardDescription>智能刷题与诊断系统</CardDescription>
        </div>
        <form
          className="stack"
          onSubmit={handleSubmit(async (x) => {
            try {
              await unwrap(api.authenticate({ ...x, signup }));
              refresh();
            } catch (e) {
              alert(String(e));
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
                <NativeSelect {...register("role")}>
                  <option>学生</option>
                  <option>教师</option>
                </NativeSelect>
              </label>
            </>
          )}
          <label className="grid gap-2">
            用户名
            <Input autoComplete="username" {...register("login")} />
          </label>
          <label className="grid gap-2">
            密码
            <Input
              type="password"
              autoComplete={signup ? "new-password" : "current-password"}
              placeholder={signup ? "至少 6 位" : undefined}
              {...register("password")}
            />
          </label>
          {Object.keys(errors).length > 0 && (
            <small>请输入用户名及至少 6 位密码</small>
          )}
          <Button>{signup ? "注册并登录" : "登录"}</Button>
        </form>
        <Button variant="link" onClick={() => setSignup(!signup)}>
          {signup ? "已有账号，返回登录" : "注册新账号"}
        </Button>
      </Card>
      <Theme />
    </div>
  );
}
