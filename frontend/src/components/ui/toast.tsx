import { useEffect, useState, type ReactNode } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
type Tone = "success" | "error" | "info";
type Notice = { id: number; message: string; tone: Tone };
let next = 0;
const listeners = new Set<(notice: Notice) => void>();
export function toast(message: string, tone: Tone = "success") {
  const notice = { id: ++next, message, tone };
  listeners.forEach((fn) => fn(notice));
}
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Notice[]>([]);
  useEffect(() => {
    const timers = new Map<number, ReturnType<typeof setTimeout>>();
    const add = (notice: Notice) => {
      setItems((old) => [...old, notice].slice(-4));
      timers.set(
        notice.id,
        setTimeout(() => {
          setItems((old) => old.filter((n) => n.id !== notice.id));
          timers.delete(notice.id);
        }, 5000),
      );
    };
    listeners.add(add);
    return () => {
      listeners.delete(add);
      timers.forEach(clearTimeout);
    };
  }, []);
  return (
    <>
      {children}
      <div className="pointer-events-none fixed right-4 bottom-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
        {items.map((n) => {
          const Icon =
            n.tone === "error"
              ? AlertCircle
              : n.tone === "info"
                ? Info
                : CheckCircle2;
          return (
            <div
              key={n.id}
              role={n.tone === "error" ? "alert" : "status"}
              className="pointer-events-auto relative overflow-hidden flex items-start gap-3 rounded-lg border border-border bg-card p-3 pb-4 text-sm text-card-foreground shadow-sm"
            >
              <Icon
                size={18}
                className={`mt-0.5 shrink-0 ${n.tone === "error" ? "text-destructive" : n.tone === "success" ? "text-green-600 dark:text-green-400" : "text-primary"}`}
              />
              <span className="min-w-0 flex-1 break-words">{n.message}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                className="shrink-0 text-muted-foreground hover:text-foreground"
                onClick={() =>
                  setItems((old) => old.filter((x) => x.id !== n.id))
                }
              >
                <X size={16} />
              </button>
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[3px] bg-muted"
              >
                <div
                  className={`kn-toast-countdown h-full origin-left ${n.tone === "error" ? "bg-destructive" : n.tone === "success" ? "bg-green-600 dark:bg-green-400" : "bg-primary"}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
