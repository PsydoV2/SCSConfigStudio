import { PARAMETERS } from "../../constants/parameters";
import type {
  AppSettings,
  GameId,
  ParameterDef,
  ParamValues,
  ThemePreference,
  WriteOptions,
} from "../../shared/types";

const PARAMS_BY_KEY = new Map<string, ParameterDef>(PARAMETERS.map((p) => [p.key, p]));

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export function isGameId(v: unknown): v is GameId {
  return v === "ets2" || v === "ats";
}

export function assertGameId(v: unknown): GameId {
  if (!isGameId(v)) throw new ValidationError(`Invalid game id: ${String(v)}`);
  return v;
}

/**
 * Keeps only known parameter keys with finite numeric values and coerces them to
 * the param's domain: sliders are clamped to min/max, toggles become 0/1, select
 * values not among the options are dropped. Throws on garbage input.
 */
export function sanitizeParamValues(v: unknown): ParamValues {
  if (typeof v !== "object" || v === null || Array.isArray(v)) {
    throw new ValidationError("Values must be an object");
  }
  const out: ParamValues = {};
  for (const [key, val] of Object.entries(v as Record<string, unknown>)) {
    const param = PARAMS_BY_KEY.get(key);
    if (!param) continue; // silently drop unknown keys
    if (typeof val !== "number" || !Number.isFinite(val)) {
      throw new ValidationError(`Value for "${key}" must be a finite number`);
    }
    const coerced = coerceToParam(param, val);
    if (coerced !== null) out[key] = coerced;
  }
  return out;
}

/** Brings `val` into the param's valid domain; null means "reject this key". */
function coerceToParam(param: ParameterDef, val: number): number | null {
  switch (param.type) {
    case "toggle":
      return val !== 0 ? 1 : 0;
    case "select":
      return param.options?.some((o) => o.value === val) ? val : null;
    default: {
      let v = val;
      if (param.min !== undefined) v = Math.max(param.min, v);
      if (param.max !== undefined) v = Math.min(param.max, v);
      return v;
    }
  }
}

export function parseWriteOptions(v: unknown): WriteOptions {
  if (typeof v === "object" && v !== null && (v as { force?: unknown }).force === true) {
    return { force: true };
  }
  return {};
}

export function assertString(v: unknown, name: string): string {
  if (typeof v !== "string" || v.length === 0 || v.length > 4096) {
    throw new ValidationError(`${name} must be a non-empty string`);
  }
  return v;
}

function isTheme(v: unknown): v is ThemePreference {
  return v === "system" || v === "dark" || v === "light";
}

/** Validates a settings patch coming from the renderer; unknown/invalid fields (and customPaths) are dropped. */
export function sanitizeSettingsPatch(v: unknown): Partial<AppSettings> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) {
    throw new ValidationError("Settings patch must be an object");
  }
  const src = v as Record<string, unknown>;
  const out: Partial<AppSettings> = {};
  if (isTheme(src.theme)) out.theme = src.theme;
  if (isGameId(src.lastGame)) out.lastGame = src.lastGame;
  if (typeof src.onboardingDone === "boolean") out.onboardingDone = src.onboardingDone;
  if (typeof src.closeToTray === "boolean") out.closeToTray = src.closeToTray;
  if (typeof src.zoom === "number" && Number.isFinite(src.zoom)) {
    out.zoom = Math.min(2, Math.max(0.8, Math.round(src.zoom * 100) / 100));
  }
  // customPaths is deliberately NOT accepted from the renderer: only the
  // validated pickPath / clearCustomPath handlers may change it.
  return out;
}

/** Validates settings loaded from disk: like the renderer patch, plus customPaths. */
export function sanitizeStoredSettings(v: unknown): Partial<AppSettings> {
  const out = sanitizeSettingsPatch(v);
  const src = v as Record<string, unknown>;
  if (typeof src.customPaths === "object" && src.customPaths !== null) {
    const cp: Partial<Record<GameId, string>> = {};
    for (const [k, p] of Object.entries(src.customPaths as Record<string, unknown>)) {
      if (isGameId(k) && typeof p === "string" && p.length > 0) cp[k] = p;
    }
    out.customPaths = cp;
  }
  return out;
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
