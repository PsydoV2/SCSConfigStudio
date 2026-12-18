/**
 * In-app confirmation dialog (replaces window.confirm). Buttons are named by
 * outcome. `useConfirm()(opts)` resolves to true when the user confirms.
 */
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
import { Button } from "../ui/primitives";

export interface ConfirmOptions {
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
}

export type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>;

interface Pending {
  id: number;
  opts: ConfirmOptions;
  resolve: (ok: boolean) => void;
}

const ConfirmContext = createContext<ConfirmFn | null>(null);

let nextId = 1;

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  // The item on screen, tracked outside React state so enqueueing never runs
  // inside a setState updater (StrictMode calls updaters twice).
  const currentRef = useRef<Pending | null>(null);
  const queue = useRef<Pending[]>([]);

  const confirm = useCallback<ConfirmFn>((opts) => {
    return new Promise<boolean>((resolve) => {
      const item: Pending = { id: nextId++, opts, resolve };
      if (currentRef.current) {
        queue.current.push(item);
        return;
      }
      currentRef.current = item;
      setPending(item);
    });
  }, []);

  const close = useCallback((ok: boolean) => {
    const cur = currentRef.current;
    if (!cur) return;
    const next = queue.current.shift() ?? null;
    currentRef.current = next;
    setPending(next);
    cur.resolve(ok);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && <ConfirmDialog key={pending.id} opts={pending.opts} onClose={close} />}
    </ConfirmContext.Provider>
  );
}

function ConfirmDialog({ opts, onClose }: { opts: ConfirmOptions; onClose: (ok: boolean) => void }) {
  const titleId = useId();
  const bodyId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const danger = opts.tone === "danger";

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    (danger ? cancelRef : confirmRef).current?.focus();
    return () => {
      if (previous && document.contains(previous)) previous.focus();
    };
  }, [danger]);

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    // Keep global shortcuts (Ctrl+S, Ctrl+Z, …) from firing behind the dialog.
    e.stopPropagation();
    if (e.key === "Escape") {
      e.preventDefault();
      onClose(false);
      return;
    }
    if (e.key !== "Tab" || !dialogRef.current) return;
    const focusables = Array.from(
      dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input, textarea, select, [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="fb-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose(false)}>
      <div
        ref={dialogRef}
        className={`fb-dialog ${danger ? "fb-dialog--danger" : ""}`}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={opts.body ? bodyId : undefined}
        onKeyDown={onKeyDown}
      >
        <h2 id={titleId} className="fb-dialog__title">
          {opts.title}
        </h2>
        {opts.body && (
          <p id={bodyId} className="fb-dialog__body">
            {opts.body}
          </p>
        )}
        <div className="fb-dialog__actions">
          <Button ref={cancelRef} variant="ghost" onClick={() => onClose(false)}>
            {opts.cancelLabel ?? "Cancel"}
          </Button>
          <Button ref={confirmRef} variant={danger ? "danger" : "primary"} onClick={() => onClose(true)}>
            {opts.confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used inside <ConfirmProvider>");
  return ctx;
}
