import * as Radix from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";

export function Select<T extends string | number>({
  label,
  value,
  options,
  onChange,
  placeholder = "暂无选项",
}: {
  label: string;
  value: T | undefined;
  options: readonly { id: T; name: string }[];
  onChange: (value: T) => void;
  placeholder?: string;
}) {
  const selected = options.find((o) => o.id === value);
  return (
    <Radix.Root
      disabled={!options.length}
      value={selected ? "v" + selected.id : ""}
      onValueChange={(key) => {
        const item = options.find((o) => "v" + o.id === key);
        if (item) onChange(item.id);
      }}
    >
      <Radix.Trigger className="select-trigger" aria-label={label}>
        <Radix.Value placeholder={placeholder} />
        <Radix.Icon asChild>
          <ChevronDown size={16} />
        </Radix.Icon>
      </Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          className="select-menu"
          position="popper"
          sideOffset={5}
          collisionPadding={10}
        >
          <Radix.ScrollUpButton>
            <ChevronUp size={16} />
          </Radix.ScrollUpButton>
          <Radix.Viewport>
            {options.map((o) => (
              <Radix.Item className="select-item" key={o.id} value={"v" + o.id}>
                <Radix.ItemText>{o.name}</Radix.ItemText>
                <Radix.ItemIndicator>
                  <Check size={16} />
                </Radix.ItemIndicator>
              </Radix.Item>
            ))}
          </Radix.Viewport>
          <Radix.ScrollDownButton>
            <ChevronDown size={16} />
          </Radix.ScrollDownButton>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
