/** Number helpers shared by the settings controls. */

/** Decimals implied by a step, e.g. 0.25 → 2, 1 → 0, 1e-4 → 4. Capped at 4. */
export function decimalsOf(step: number | undefined): number {
  if (step === undefined || !Number.isFinite(step) || step >= 1) return 0;
  const s = String(step);
  if (s.includes("e-")) return Math.min(4, Number(s.split("e-")[1]) || 0);
  return Math.min(4, s.split(".")[1]?.length ?? 0);
}

/** Round to 4 decimals to remove float artifacts (0.1 + 0.2). */
export function round4(v: number): number {
  return Math.round(v * 1e4) / 1e4;
}

/** Clamp to [min, max] and snap to the step grid anchored at min. */
export function snap(v: number, min: number, max: number, step: number): number {
  if (!Number.isFinite(v)) return min;
  const s = step > 0 ? step : 1;
  const clamped = Math.min(max, Math.max(min, v));
  const snapped = min + Math.round((clamped - min) / s) * s;
  return round4(Math.min(max, Math.max(min, snapped)));
}

/** Fixed display with decimals derived from the step. */
export function fixed(v: number, step: number | undefined): string {
  return v.toFixed(decimalsOf(step));
}

/** Value as written to config.cfg: up to 4 decimals, trailing zeros trimmed. */
export function rawNumber(v: number): string {
  return String(round4(v));
}
