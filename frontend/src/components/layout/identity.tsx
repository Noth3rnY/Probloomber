import { Button } from "../ui/button";
import { Layers, Sun, Moon, Monitor } from "lucide-react";
import { useTheme } from "next-themes";
export function Logo() {
  return (
    <div className="logo">
      <Layers color="var(--primary)" size={23} />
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
    <div className="flex gap-1" role="group" aria-label="主题">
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
