import { Button } from "../ui/button";
import { Sun, Moon, Monitor } from "lucide-react";
import { useTheme } from "next-themes";
export function Logo() {
  return (
    <div className="logo">
      <svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true">
        <rect width="36" height="36" rx="11" fill="#107565" />
        <path
          fill="#fffbe6"
          d="M6 10q8 0 11 5v14q-3-5-11-5zm24 0q-8 0-11 5v14q3-5 11-5z"
        />
        <circle cx="18" cy="8" r="3.5" fill="#ffcc68" />
      </svg>
      Probloomber
    </div>
  );
}
const themes = [
  { value: "light", label: "浅色", Icon: Sun },
  { value: "dark", label: "深色", Icon: Moon },
  { value: "system", label: "跟随系统", Icon: Monitor },
];
export function Theme() {
  const { theme, setTheme } = useTheme();
  return (
    <div className="theme flex gap-1" role="group" aria-label="主题">
      {themes.map(({ value, label, Icon }) => (
        <Button
          key={value}
          size="icon-sm"
          variant={theme === value ? "secondary" : "ghost"}
          aria-pressed={theme === value}
          title={label}
          onClick={() => setTheme(value)}
        >
          <Icon />
        </Button>
      ))}
    </div>
  );
}
