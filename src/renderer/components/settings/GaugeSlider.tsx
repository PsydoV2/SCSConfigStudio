/**
 * GaugeSlider — the signature control. A segmented bar like a truck instrument
 * cluster (at most 12 segments; the value maps proportionally), with notches for
 * default and recommended that only show on hover/focus, and an editable readout.
 * Keyboard and AT go through a visually-hidden native range at full step precision.
 */
import { memo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactElement } from "react";
import { formatValue } from "../../state/studio";
import { fixed, snap } from "./numbers";
import type { ControlTone } from "./ToggleSwitch";

const MAX_SEGMENTS = 12;

interface GaugeSliderProps {
  paramKey: string;
  label: string;
  labelId: string;
  value: number;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  recommended?: number;
  unit?: string;
  tone: ControlTone;
  riskAbove?: number;
  riskBelow?: number;
  /** Saved value text, shown as "was X" under the readout while unsaved. */
  was?: string;
  /** Space-separated ids (row hint + state) for aria-describedby. */
  describedBy?: string;
  /** `coalesce`: true for continuous input (drag, held keys) so it is one undo step. */
  onChange: (value: number, coalesce: boolean) => void;
}

export const GaugeSlider = memo(function GaugeSlider({
  paramKey,
  label,
  labelId,
  value,
  min,
  max,
  step,
  defaultValue,
  recommended,
  unit,
  tone,
  riskAbove,
  riskBelow,
  was,
  describedBy,
  onChange,
}: GaugeSliderProps) {
  const range = max - min || 1;
  const steps = Math.max(1, Math.round(range / (step || 1)));
  const segments = Math.min(steps, MAX_SEGMENTS);
  const pct = (v: number) => Math.min(1, Math.max(0, (v - min) / range));
  const litCount = Math.round(pct(value) * segments);

  const risky = (riskAbove !== undefined && value > riskAbove) || (riskBelow !== undefined && value < riskBelow);

  const barRef = useRef<HTMLDivElement>(null);
  const rangeRef = useRef<HTMLInputElement>(null);
  const dragging = useRef(false);
  const valueRef = useRef(value);
  valueRef.current = value;

  const emit = (v: number, coalesce: boolean) => {
    const next = snap(v, min, max, step);
    if (next !== valueRef.current) {
      valueRef.current = next;
      onChange(next, coalesce);
    }
  };

  const valueAt = (clientX: number) => {
    const bar = barRef.current;
    if (!bar) return valueRef.current;
    const r = bar.getBoundingClientRect();
    return min + Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * range;
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = true;
    rangeRef.current?.focus({ preventScroll: true });
    emit(valueAt(e.clientX), true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) emit(valueAt(e.clientX), true);
  };
  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    dragging.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const onRangeKey = (e: KeyboardEvent<HTMLInputElement>) => {
    const v = valueRef.current;
    let next: number | null = null;
    switch (e.key) {
      case "ArrowRight":
      case "ArrowUp":
        next = v + step;
        break;
      case "ArrowLeft":
      case "ArrowDown":
        next = v - step;
        break;
      case "PageUp":
        next = v + step * 10;
        break;
      case "PageDown":
        next = v - step * 10;
        break;
      case "Home":
        next = min;
        break;
      case "End":
        next = max;
        break;
    }
    if (next === null) return;
    e.preventDefault();
    emit(next, true);
  };

  const segs: ReactElement[] = [];
  for (let i = 0; i < segments; i++) {
    segs.push(<span key={i} className={`st-gauge__seg${i < litCount ? " is-lit" : ""}`} />);
  }

  const defaultText = `Default ${formatValue(paramKey, defaultValue)}`;
  const recText = recommended !== undefined ? `Recommended ${formatValue(paramKey, recommended)}` : "";

  return (
    <div className={`st-gauge st-gauge--${tone}${risky ? " is-risky" : ""}`}>
      <div className="st-gauge__track">
        <div
          ref={barRef}
          className="st-gauge__bar"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={() => (dragging.current = false)}
          aria-hidden="true"
        >
          {segs}
        </div>
        <input
          ref={rangeRef}
          type="range"
          className="st-gauge__range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-labelledby={labelId}
          aria-describedby={describedBy}
          aria-valuetext={formatValue(paramKey, value)}
          onKeyDown={onRangeKey}
          onChange={(e) => emit(Number(e.currentTarget.value), true)}
        />
        <div className="st-gauge__scale">
          <span className="st-gauge__notch" style={{ left: `${pct(defaultValue) * 100}%` }} title={defaultText}>
            <span className="visually-hidden">{defaultText}</span>
          </span>
          {recommended !== undefined && recommended !== defaultValue && (
            <span
              className="st-gauge__notch st-gauge__notch--rec"
              style={{ left: `${pct(recommended) * 100}%` }}
              title={recText}
            >
              <span className="visually-hidden">{recText}</span>
            </span>
          )}
        </div>
      </div>
      <Readout
        label={label}
        value={value}
        step={step}
        unit={unit}
        was={was}
        onCommit={(n) => emit(n, false)}
      />
    </div>
  );
});

interface ReadoutProps {
  label: string;
  value: number;
  step: number;
  unit?: string;
  was?: string;
  onCommit: (value: number) => void;
}

/** Large tabular readout that turns into a text field on focus. */
function Readout({ label, value, step, unit, was, onCommit }: ReadoutProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const skipCommit = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const shown = fixed(value, step);

  const commit = () => {
    if (draft === null) return;
    const n = Number(draft.trim().replace(",", "."));
    if (draft.trim() !== "" && Number.isFinite(n)) onCommit(n);
    setDraft(null);
  };

  return (
    <div className="st-readout">
      <input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        spellCheck={false}
        autoComplete="off"
        className="st-readout__input"
        aria-label={`${label}, exact value${unit ? ` in ${unit}` : ""}`}
        value={draft ?? shown}
        onFocus={(e) => {
          setDraft(shown);
          const el = e.currentTarget;
          requestAnimationFrame(() => el.select());
        }}
        onChange={(e) => setDraft(e.currentTarget.value)}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
            // Commit synchronously so the global save (deferred one tick for
            // text inputs) sees the typed value. Don't stop the event.
            commit();
            return;
          }
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
            skipCommit.current = true;
            inputRef.current?.blur();
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            skipCommit.current = true;
            setDraft(null);
            inputRef.current?.blur();
          }
        }}
        onBlur={() => {
          if (skipCommit.current) {
            skipCommit.current = false;
            setDraft(null);
            return;
          }
          commit();
        }}
      />
      {unit && (
        <span className="st-readout__unit" aria-hidden="true">
          {unit}
        </span>
      )}
      {was !== undefined && (
        <span className="st-was" aria-hidden="true">
          was {was}
        </span>
      )}
    </div>
  );
}
