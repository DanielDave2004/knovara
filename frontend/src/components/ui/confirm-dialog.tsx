import { lockModalScroll } from "@/lib/modal-scroll";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import { Button } from "./button";
type Confirmation = {
  title: string;
  description: string;
  action: string;
  destructive?: boolean;
};
const ConfirmContext = createContext<
  ((options: Confirmation) => Promise<boolean>) | null
>(null);
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<Confirmation | null>(null);
  const resolve = useRef<((value: boolean) => void) | null>(null);
  const dialog = useRef<HTMLDialogElement>(null),
    cancel = useRef<HTMLButtonElement>(null);
  const title = useId(),
    description = useId(),
    location = useLocation();
  const finish = useCallback((value: boolean) => {
    const pending = resolve.current;
    resolve.current = null;
    setOptions(null);
    pending?.(value);
  }, []);
  const ask = useCallback(
    (next: Confirmation) =>
      new Promise<boolean>((done) => {
        if (resolve.current) {
          done(false);
          return;
        }
        resolve.current = done;
        setOptions(next);
      }),
    [],
  );
  useEffect(() => {
    finish(false);
  }, [location.key, finish]);
  useEffect(
    () => () => {
      resolve.current?.(false);
      resolve.current = null;
    },
    [],
  );
  useEffect(() => {
    if (!options) return;
    const node = dialog.current;
    if (!node) return;
    const previous = document.activeElement;
    const unlock = lockModalScroll();
    node.showModal();
    cancel.current?.focus({ preventScroll: true });
    return () => {
      node.close();
      unlock();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, [options]);
  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      {options && (
        <dialog
          ref={dialog}
          role="alertdialog"
          aria-labelledby={title}
          aria-describedby={description}
          className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm max-h-[calc(100dvh-2rem)] overflow-auto rounded-lg border border-border bg-card p-4 text-card-foreground backdrop:bg-black/45"
          onCancel={(e) => {
            e.preventDefault();
            finish(false);
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) finish(false);
          }}
        >
          <div className="space-y-2">
            <h2 id={title} className="text-base font-semibold tracking-tight">
              {options.title}
            </h2>
            <p
              id={description}
              className="break-words text-sm text-muted-foreground"
            >
              {options.description}
            </p>
            <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-border pt-3">
              <button
                ref={cancel}
                type="button"
                className="h-9 rounded-md border border-border px-3 text-sm font-medium hover:bg-muted"
                onClick={() => finish(false)}
              >
                Cancel
              </button>
              <Button
                type="button"
                className={
                  options.destructive
                    ? "bg-red-700 text-white hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-700"
                    : undefined
                }
                onClick={() => finish(true)}
              >
                {options.action}
              </Button>
            </div>
          </div>
        </dialog>
      )}
    </ConfirmContext.Provider>
  );
}
export function useConfirm() {
  const ask = useContext(ConfirmContext);
  if (!ask) throw new Error("ConfirmProvider is missing");
  return ask;
}
