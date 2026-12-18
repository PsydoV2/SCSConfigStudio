/**
 * Small pure helpers shared by shell components.
 */
import { GAMES, PARAMETERS } from "../../../constants/parameters";
import type { GameId, ParameterDef } from "../../../shared/types";
import type { IconName } from "../ui/Icons";

/** Parameter fields added by the v3 data model; optional so older defs still type-check. */
export type ParamMeta = ParameterDef & { hint?: string; description?: string; tags?: string[] };

export const PARAM_MAP: ReadonlyMap<string, ParamMeta> = new Map(
  (PARAMETERS as ParamMeta[]).map((p) => [p.key, p]),
);

export function gameName(id: GameId): string {
  return GAMES.find((g) => g.id === id)?.name ?? id.toUpperCase();
}

export function gameShortName(id: GameId): string {
  return GAMES.find((g) => g.id === id)?.shortName ?? id.toUpperCase();
}

export function categoryIcon(icon: string): IconName {
  return icon as IconName;
}

/** "C:\Users\me\Documents\Euro Truck Simulator 2\config.cfg" → "…\Euro Truck Simulator 2\config.cfg" */
export function shortenPath(path: string | null): string {
  if (!path) return "Unknown location";
  const parts = path.split(/[\\/]/).filter(Boolean);
  if (parts.length <= 2) return path;
  const sep = path.includes("\\") ? "\\" : "/";
  return `…${sep}${parts.slice(-2).join(sep)}`;
}

export function relativeTime(then: number, now: number): string {
  const s = Math.max(0, Math.round((now - then) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} d ago`;
  return new Date(then).toLocaleDateString();
}

/** True when keyboard focus is in a text-editing field (native undo should win there). */
export function isTextEditingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement) return true;
  if (target instanceof HTMLInputElement) {
    const nonText = ["range", "checkbox", "radio", "button", "submit", "reset", "color", "file"];
    return !nonText.includes(target.type);
  }
  return false;
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
