/**
 * Toasts confirm what just happened and offer Undo. They never carry
 * persistent state (that goes in banners / the status strip). See DESIGN.md §2.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { IconButton, Telltale } from "../ui/primitives";

export type ToastTone = "info" | "success" | "warning" | "error";

export interface ToastOptions {
  message: string;
  tone?: ToastTone;
  action?: { label: string; onClick: () => void };
  durationMs?: number;
}

export interface ToastApi {
  show: (opts: ToastOptions) => void;
}

interface ToastItem extends ToastOptions {
  id: number;
}

const MAX_TOASTS = 3;
const DEFAULT_DURATION = 5000;
/** Toasts with an action (Undo, Show backups) stay longer so they can be reached. */
const ACTION_DURATION = 10000;

const ToastContext = createContext<ToastApi | null>(null);

const TELLTALE: Record<ToastTone, "blue" | "teal" | "amber" | "red"> = {
  info: "blue",
  success: "teal",
  warning: "amber",
  error: "red",
};

let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const show = useCallback((opts: ToastOptions) => {
    const item: ToastItem = { ...opts, id: nextId++ };
    setToasts((list) => [...list, item].slice(-MAX_TOASTS));
  }, []);

  const api = useMemo<ToastApi>(() => ({ show }), [show]);

  // F6 jumps to the newest toast so its action is reachable from the keyboard.
  const regionRef = useRef<HTMLDivElement>(null);
  const hasToasts = toasts.length > 0;
  useEffect(() => {
    if (!hasToasts) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "F6" || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
      const region = regionRef.current;
      if (!region) return;
      e.preventDefault();
      const toastsEls = region.querySelectorAll<HTMLElement>(".fb-toast");
      const newest = toastsEls[toastsEls.length - 1];
      const target = newest?.querySelector<HTMLElement>("button") ?? region;
      target.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hasToasts]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        ref={regionRef}
        tabIndex={-1}
        className="fb-toasts"
        aria-live="polite"
        aria-relevant="additions"
        aria-label="Notifications (F6)"
      >
        {toasts.map((t) => (
          <Toast key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function Toast({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: number) => void }) {
  const tone = toast.tone ?? "info";
  const duration = toast.durationMs ?? (toast.action ? ACTION_DURATION : DEFAULT_DURATION);
  const [paused, setPaused] = useState(false);
  const remaining = useRef(duration);
  const startedAt = useRef(0);

  useEffect(() => {
    if (paused || duration <= 0) return;
    startedAt.current = Date.now();
    const timer = window.setTimeout(() => onDismiss(toast.id), remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current = Math.max(800, remaining.current - (Date.now() - startedAt.current));
    };
  }, [paused, duration, onDismiss, toast.id]);

  const isError = tone === "error";

  return (
    <div
      className={`fb-toast fb-toast--${tone}`}
      role={isError ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPaused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onDismiss(toast.id);
        }
      }}
    >
      <Telltale tone={TELLTALE[tone]} />
      <span className="visually-hidden">{toneWord(tone)}</span>
      <p className="fb-toast__msg">{toast.message}</p>
      {toast.action && (
        <button
          type="button"
          className="fb-toast__action"
          onClick={() => {
            toast.action?.onClick();
            onDismiss(toast.id);
          }}
        >
          {toast.action.label}
        </button>
      )}
      <IconButton icon="x" size="sm" label="Dismiss" className="fb-toast__close" onClick={() => onDismiss(toast.id)} />
    </div>
  );
}

function toneWord(tone: ToastTone): string {
  switch (tone) {
    case "error":
      return "Error:";
    case "warning":
      return "Warning:";
    default:
      return "";
  }
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
