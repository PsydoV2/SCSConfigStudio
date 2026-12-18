/** Parameter lookups and `uset` text helpers used across the inspector. */
import { PARAMETERS } from "../../../constants/parameters";
import type { ParamValues, ParameterDef } from "../../../shared/types";
import { formatValue } from "../../state/studio";

const byKey = new Map<string, ParameterDef>(PARAMETERS.map((p) => [p.key, p]));
const byCfgKey = new Map<string, ParameterDef>(PARAMETERS.map((p) => [p.cfgKey.toLowerCase(), p]));

export function paramOf(key: string): ParameterDef | undefined {
  return byKey.get(key);
}

export interface DiffRow {
  key: string;
  label: string;
  cfgKey: string;
  from: string;
  to: string;
}

/** Rows for keys whose value differs between `from` and `to`, in PARAMETERS order. */
export function diffRows(from: ParamValues, to: ParamValues, onlyKeys?: Iterable<string>): DiffRow[] {
  const allowed = onlyKeys ? new Set(onlyKeys) : null;
  const rows: DiffRow[] = [];
  for (const p of PARAMETERS) {
    if (allowed && !allowed.has(p.key)) continue;
    if (!(p.key in to)) continue;
    if (from[p.key] === to[p.key]) continue;
    rows.push({
      key: p.key,
      label: p.label,
      cfgKey: p.cfgKey,
      from: formatValue(p.key, from[p.key]),
      to: formatValue(p.key, to[p.key]),
    });
  }
  return rows;
}

/** Number of preset keys that would change the staged values. */
export function presetDiffCount(values: ParamValues, preset: ParamValues): number {
  let n = 0;
  for (const [k, v] of Object.entries(preset)) if (byKey.has(k) && values[k] !== v) n++;
  return n;
}

function rawValue(v: number): string {
  return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(4)));
}

export const PRESET_TEXT_SUFFIX = "— SCS Config Studio preset";

/** `# <name> — SCS Config Studio preset` + one `uset key "value"` line per setting. */
export function presetToText(name: string, values: ParamValues): { text: string; lines: number } {
  const lines: string[] = [];
  for (const p of PARAMETERS) {
    const v = values[p.key];
    if (v === undefined) continue;
    lines.push(`uset ${p.cfgKey} "${rawValue(v)}"`);
  }
  return { text: [`# ${name} ${PRESET_TEXT_SUFFIX}`, ...lines].join("\n"), lines: lines.length };
}

export interface ParsedPresetText {
  values: ParamValues;
  found: number;
  unknown: string[];
  invalid: string[];
  name: string | null;
}

const USET = /^\s*uset\s+([A-Za-z0-9_]+)\s+"?([^"\s]*)"?\s*$/;

/** Parses pasted `uset` lines. Only known parameter keys are kept. */
export function parsePresetText(text: string): ParsedPresetText {
  const values: ParamValues = {};
  const unknown: string[] = [];
  const invalid: string[] = [];
  let name: string | null = null;
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("#") || trimmed.startsWith("//")) {
      if (name === null) {
        const m = trimmed.replace(/^(#|\/\/)\s*/, "");
        const cut = m.indexOf(PRESET_TEXT_SUFFIX);
        if (cut > 0) name = m.slice(0, cut).trim();
      }
      continue;
    }
    const m = USET.exec(trimmed);
    if (!m) {
      invalid.push(trimmed);
      continue;
    }
    const p = byCfgKey.get(m[1].toLowerCase());
    if (!p) {
      unknown.push(m[1]);
      continue;
    }
    const num = Number(m[2]);
    if (m[2] === "" || !Number.isFinite(num)) {
      invalid.push(trimmed);
      continue;
    }
    values[p.key] = num;
  }
  return { values, found: Object.keys(values).length, unknown, invalid, name };
}

/** "…\Euro Truck Simulator 2\config.cfg" — keeps the last segments readable. */
export function shortPath(path: string, keep = 2): string {
  const parts = path.split(/[\\/]/).filter(Boolean);
  if (parts.length <= keep + 1) return path;
  const sep = path.includes("\\") ? "\\" : "/";
  return `…${sep}${parts.slice(-keep).join(sep)}`;
}
