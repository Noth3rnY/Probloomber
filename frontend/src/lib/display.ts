export const formatPercent = (p?: number | null) =>
  Number.isFinite(p) ? (Number(p) * 100).toFixed(1) + "%" : "—";
export const formatTime = (t?: number | null) =>
  !t ? "—" : new Date(t * 1000).toLocaleString("zh-CN", { hour12: false });
export const kinds = ["单选", "多选", "判断", "填空", "简答"];
export const levels = [
  "未练习",
  "薄弱",
  "待加强",
  "基本掌握",
  "熟练",
  "已掌握",
];
export const level = (p: number | null) =>
  p == null ? 0 : p < 0.3 ? 1 : p < 0.5 ? 2 : p < 0.7 ? 3 : p < 0.9 ? 4 : 5;
export const toggle = <T>(arr: T[], v: T) =>
  arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
export const letter = (i: number) => String.fromCharCode(65 + i);
