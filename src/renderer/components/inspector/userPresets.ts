/**
 * User presets, stored in localStorage (per app, not per game — DESIGN.md §5).
 * A tiny external store so every consumer stays in sync.
 */
import { useCallback, useSyncExternalStore } from "react";
import type { ParamValues } from "../../../shared/types";

export interface Preset {
  id: string;
  name: string;
  description: string;
  values: ParamValues;
}

const STORAGE_KEY = "scs-studio:user-presets";

function isPreset(x: unknown): x is Preset {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  if (typeof o.id !== "string" || typeof o.name !== "string") return false;
  if (typeof o.values !== "object" || o.values === null) return false;
  return Object.values(o.values as Record<string, unknown>).every((v) => typeof v === "number" && Number.isFinite(v));
}

function read(): Preset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isPreset).map((p) => ({ ...p, description: typeof p.description === "string" ? p.description : "" }));
  } catch {
    return [];
  }
}

let snapshot: Preset[] = read();
const listeners = new Set<() => void>();

function write(next: Preset[]) {
  snapshot = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* storage full or unavailable: keep in memory for this session */
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      snapshot = read();
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export interface UserPresetsApi {
  presets: Preset[];
  add: (name: string, values: ParamValues, description?: string) => Preset;
  remove: (id: string) => void;
  rename: (id: string, name: string) => void;
}

export function useUserPresets(): UserPresetsApi {
  const presets = useSyncExternalStore(subscribe, () => snapshot);

  const add = useCallback((name: string, values: ParamValues, description = "") => {
    const preset: Preset = { id: `user-${Date.now()}`, name: name.trim(), description, values: { ...values } };
    write([...snapshot, preset]);
    return preset;
  }, []);

  const remove = useCallback((id: string) => write(snapshot.filter((p) => p.id !== id)), []);

  const rename = useCallback(
    (id: string, name: string) => write(snapshot.map((p) => (p.id === id ? { ...p, name: name.trim() } : p))),
    [],
  );

  return { presets, add, remove, rename };
}
