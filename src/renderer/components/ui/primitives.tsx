/**
 * Shared UI primitives. Styling in ./ui.css (prefix `ui-`).
 * Keep this file small: only things used by 2+ areas belong here.
 */
import "./ui.css";
import { forwardRef, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Icon, type IconName } from "./Icons";

type Variant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: "sm" | "md";
  icon?: IconName;
  /** Keyboard hint rendered at the end, e.g. "Ctrl S". */
  kbd?: string;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", icon, kbd, loading, children, className = "", disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={`ui-btn ui-btn--${variant} ui-btn--${size} ${loading ? "is-loading" : ""} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {icon && <Icon name={icon} size={size === "sm" ? 14 : 15} />}
      {children && <span className="ui-btn__label">{children}</span>}
      {kbd && <Kbd>{kbd}</Kbd>}
    </button>
  );
});

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  /** Required: used as aria-label and tooltip. */
  label: string;
  /** Display form for the tooltip, e.g. "Ctrl Z". Not part of the accessible name. */
  shortcut?: string;
  /** aria-keyshortcuts form, e.g. "Control+Z". */
  keyshortcuts?: string;
  size?: "sm" | "md";
  active?: boolean;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, shortcut, keyshortcuts, size = "md", active, className = "", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={`ui-icon-btn ui-icon-btn--${size} ${active ? "is-active" : ""} ${className}`}
      aria-label={label}
      aria-keyshortcuts={keyshortcuts}
      title={shortcut ? `${label}  ${shortcut}` : label}
      {...rest}
    >
      <Icon name={icon} size={size === "sm" ? 14 : 16} />
    </button>
  );
});

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="ui-kbd">{children}</kbd>;
}

export interface SegmentOption<T extends string | number> {
  value: T;
  label: ReactNode;
  /** Optional accessible label when `label` is not plain text. */
  ariaLabel?: string;
  title?: string;
}

interface SegmentedProps<T extends string | number> {
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
  label: string;
  /** id(s) of elements describing the group (e.g. a setting's hint). */
  describedBy?: string;
  size?: "sm" | "md";
  className?: string;
}

/** Radio-group style segmented control with arrow-key navigation. */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
  describedBy,
  size = "md",
  className = "",
}: SegmentedProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  function onKeyDown(e: React.KeyboardEvent) {
    const i = Math.max(0, options.findIndex((o) => o.value === value));
    const last = options.length - 1;
    const target: Record<string, number> = {
      ArrowRight: Math.min(last, i + 1),
      ArrowDown: Math.min(last, i + 1),
      ArrowLeft: Math.max(0, i - 1),
      ArrowUp: Math.max(0, i - 1),
      Home: 0,
      End: last,
    };
    if (!(e.key in target)) return;
    e.preventDefault();
    const next = target[e.key];
    onChange(options[next].value);
    refs.current[next]?.focus();
  }
  return (
    <div
      className={`ui-seg ui-seg--${size} ${className}`}
      role="radiogroup"
      aria-label={label}
      aria-describedby={describedBy}
      onKeyDown={onKeyDown}
    >
      {options.map((o, idx) => {
        const selected = o.value === value;
        return (
          <button
            ref={(el) => {
              refs.current[idx] = el;
            }}
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={o.ariaLabel}
            title={o.title}
            tabIndex={selected ? 0 : -1}
            className={`ui-seg__item ${selected ? "is-selected" : ""}`}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Small status pill. Tones map to telltale colors. */
export function Chip({
  tone = "neutral",
  children,
  title,
}: {
  tone?: "neutral" | "amber" | "teal" | "red" | "blue";
  children: ReactNode;
  title?: string;
}) {
  return (
    <span className={`ui-chip ui-chip--${tone}`} title={title}>
      {children}
    </span>
  );
}

/** Telltale dot (status light). */
export function Telltale({ tone, pulse = false }: { tone: "amber" | "teal" | "red" | "blue" | "off"; pulse?: boolean }) {
  return <span className={`ui-telltale ui-telltale--${tone} ${pulse ? "is-pulsing" : ""}`} aria-hidden="true" />;
}
