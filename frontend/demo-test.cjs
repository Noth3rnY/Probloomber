if (process.env.DEMO_TEST !== "1")
  throw Error("请仅在可写入的演示库中设置 DEMO_TEST=1");
const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({
    viewport: { width: 1360, height: 920 },
  });
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => console.log("error", e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) console.log(r.url(), r.status());
  });
  page.on("dialog", (d) => {
    console.log(d.message());
    d.accept();
  });
  const click = (x) =>
    page.getByRole("button", { name: x, exact: true }).first().click();
  async function login(x) {
    await page.goto(process.env.DEMO_URL || "http://localhost:3000/");
    await page.locator("input").nth(0).fill(x);
    await page.locator("input").nth(1).fill("Study2026!");
    await click("登录");
  }
  try {
    await login("student02");
    await page.getByText("学习首页").first().waitFor();
    await click("我的课程");
    await click("进入数据结构");

    await click("开始练习");
    if (await page.getByText("已有进行中的练习").count())
      throw Error("存在未完成的练习，请保留并先完成该练习");
    await page.getByRole("button", { name: "开始智能练习" }).waitFor();
    if (await page.getByRole("combobox").count())
      throw Error("默认练习不应显示表单");
    await click("专项练习");
    await page.getByPlaceholder("搜索章节或知识点").fill("顺序表");
    await click("顺序表");
    await click("智能练习");
    await click("调整设置");
    await click("单选");
    await page.getByRole("combobox", { name: "题量" }).click();
    await page.getByRole("option", { name: "1 道", exact: true }).click();
    await click("开始智能练习");
    await page.locator(".choice").first().click();
    await page.reload();
    await page.locator(".choice[aria-pressed=true]").waitFor();
    console.log("draft restored");
    await click("交卷");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "交卷" })
      .click();
    await page.getByText("继续下一题").waitFor();
    console.log((await page.locator("body").innerText()).slice(0, 240));
    await click("返回");
    await page.getByRole("link", { name: "学习诊断" }).click();
    await page.getByText("知识点矩阵").waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    console.log(
      "mobile width",
      await page.evaluate(() => document.body.scrollWidth),
    );
    await page.setViewportSize({ width: 1360, height: 920 });
    await page.getByTitle("退出登录").click();
    await page.getByLabel("用户名").waitFor();
    await login("teacher1");
    await click("课程管理");
    await click("进入数据结构");
    await page.getByRole("link", { name: "练习批改" }).click();
    await page
      .locator("[data-slot=card] button")
      .filter({ hasText: "待批改" })
      .first()
      .click();
    await page.locator("input[type=number]").fill("8");
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/rate/") && r.ok()),
      click("保存评分"),
    ]);
    await page.getByRole("link", { name: "题库管理" }).click();
    await click("新增题目");
    await page.getByText("预览", { exact: true }).waitFor();
    console.log("PASS");
  } catch (e) {
    console.log(
      e.message,
      (await page.locator("body").innerText()).slice(0, 350),
    );
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
