import { createRoot } from "react-dom/client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "./button";

type DialogOptions = {
  title: string;
  description?: string;
  children?: ReactNode;
  action?: string;
  danger?: boolean;
  submit?: (form: FormData) => Promise<unknown>;
};

function FormDialog({
  title,
  description,
  children,
  action,
  danger,
  submit,
  finish,
}: DialogOptions & { finish: (ok: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-label={title}
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
      onClose={() => finish(ref.current?.returnValue === "ok")}
    >
      <form
        className="stack"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const invalid =
            e.currentTarget.querySelector<HTMLInputElement>(":invalid");
          if (invalid) {
            setError(
              "请填写" + (invalid.labels?.[0]?.textContent?.trim() || "必填项"),
            );
            invalid.focus();
            return;
          }
          const data = new FormData(e.currentTarget);
          setBusy(true);
          try {
            await submit?.(data);
            ref.current?.close("ok");
          } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
            setBusy(false);
          }
        }}
      >
        <h2>{title}</h2>
        {description && <p>{description}</p>}
        {children}
        {error && (
          <p role="alert" className="bad">
            {error}
          </p>
        )}
        <div className="row justify-end">
          {action && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => ref.current?.close()}
            >
              取消
            </Button>
          )}
          <Button disabled={busy} variant={danger ? "destructive" : "default"}>
            {busy ? "处理中…" : action || "知道了"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}

export function showDialog(options: DialogOptions) {
  return new Promise<boolean>((resolve) => {
    const host = document.body.appendChild(document.createElement("div"));
    const root = createRoot(host);
    root.render(
      <FormDialog
        {...options}
        finish={(ok) => {
          root.unmount();
          host.remove();
          resolve(ok);
        }}
      />,
    );
  });
}
export function confirmAction(
  description: string,
  action = "确认",
  danger = false,
) {
  return showDialog({ title: "确认" + action, description, action, danger });
}
export function notice(description: string, title = "操作提示") {
  return showDialog({ title, description });
}
