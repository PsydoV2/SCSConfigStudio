import { PARAMETERS } from "../../constants/parameters";
import type { ParameterDef, ParamValues, RawConfig } from "../../shared/types";

// ─── Parsing ──────────────────────────────────────────────────────────────────

const USET_RE = /^(\s*uset\s+)(\S+)(\s+)"([^"]*)"(.*)$/;

/** Parses SCS config content into a raw key→value map (`uset g_traffic "3"`). */
export function parseConfigContent(content: string): RawConfig {
  const result: RawConfig = {};
  for (const line of content.split(/\r?\n/)) {
    const m = USET_RE.exec(line);
    if (m) result[m[2]] = m[4];
  }
  return result;
}

/** Maps raw cfg values onto ParamValues; missing/unparseable keys use defaults. */
export function rawConfigToParamValues(raw: RawConfig): ParamValues {
  const values: ParamValues = {};
  for (const param of PARAMETERS) {
    const rawVal = raw[param.cfgKey];
    const n = rawVal !== undefined ? parseFloat(rawVal) : NaN;
    values[param.key] = Number.isFinite(n) ? n : param.defaultValue;
  }
  return values;
}

export function contentToParamValues(content: string): ParamValues {
  return rawConfigToParamValues(parseConfigContent(content));
}

// ─── Serialisation ────────────────────────────────────────────────────────────

/** Rounds to max 4 decimals and strips trailing zeros (0.30000000000000004 → "0.3"). */
export function formatNumber(v: number): string {
  const rounded = Math.round(v * 10000) / 10000;
  if (Object.is(rounded, -0) || rounded === 0) return "0";
  return parseFloat(rounded.toFixed(4)).toString();
}

/**
 * Applies ParamValues to file content, preserving every other line, the
 * original line endings and the trailing newline. Lines whose numeric value is
 * already equal are left untouched (keeps e.g. "1.0" formatting).
 */
export function applyParamValuesToContent(originalContent: string, values: ParamValues): string {
  const eol = originalContent.includes("\r\n") ? "\r\n" : "\n";
  const hadTrailingNewline = /\r?\n$/.test(originalContent);

  const updates = new Map<string, number>();
  for (const param of PARAMETERS) {
    const v = values[param.key];
    if (v !== undefined && Number.isFinite(v)) updates.set(param.cfgKey, v);
  }

  const lines = originalContent.split(/\r?\n/);
  if (hadTrailingNewline) lines.pop(); // drop the empty element after the final EOL

  const existingKeys = new Set<string>();
  const out = lines.map((line) => {
    const m = USET_RE.exec(line);
    if (!m) return line;
    const cfgKey = m[2];
    existingKeys.add(cfgKey);
    const next = updates.get(cfgKey);
    if (next === undefined) return line;
    const current = parseFloat(m[4]);
    if (Number.isFinite(current) && formatNumber(current) === formatNumber(next)) return line;
    return `${m[1]}${cfgKey}${m[3]}"${formatNumber(next)}"${m[5]}`;
  });

  // Append keys missing from the file, but only when they differ from the default.
  for (const param of PARAMETERS) {
    const v = updates.get(param.cfgKey);
    if (v === undefined || existingKeys.has(param.cfgKey)) continue;
    if (formatNumber(v) !== formatNumber(param.defaultValue)) {
      out.push(`uset ${param.cfgKey} "${formatNumber(v)}"`);
      existingKeys.add(param.cfgKey);
    }
  }

  let result = out.join(eol);
  if (hadTrailingNewline) result += eol;
  return result;
}

// ─── Validation ───────────────────────────────────────────────────────────────

/**
 * Drops unknown keys and brings the rest into their valid range: sliders are clamped,
 * toggles become 0/1, unknown select options are dropped. Throws if a value isn't a number.
 */
export function sanitizeParamValues(values: ParamValues): ParamValues {
  const out: ParamValues = {};
  for (const param of PARAMETERS) {
    const value = values[param.key];
    if (value === undefined) continue;
    if (!Number.isFinite(value)) throw new Error(`Value for "${param.key}" must be a finite number`);
    const coerced = coerceToParam(param, value);
    if (coerced !== null) out[param.key] = coerced;
  }
  return out;
}

function coerceToParam(param: ParameterDef, value: number): number | null {
  if (param.type === "toggle") return value !== 0 ? 1 : 0;
  if (param.type === "select") return param.options?.some((o) => o.value === value) ? value : null;
  return Math.min(param.max ?? Infinity, Math.max(param.min ?? -Infinity, value));
}
