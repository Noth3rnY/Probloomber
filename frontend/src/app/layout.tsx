import "./style.css";
import "katex/dist/katex.min.css";
import "highlight.js/styles/github-dark.css";
export const metadata = { title: "Probloomber · 智能刷题与诊断系统" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
