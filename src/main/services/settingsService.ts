import fs from "fs";
import path from "path";
import { app, nativeTheme } from "electron";
import type { AppSettings, GameId } from "../../shared/types";
import { sanitizeStoredSettings } from "./validation";

const DEFAULT_SETTINGS: AppSettings = {
  theme: "system",
  lastGame: "ets2",
  onboardingDone: false,
  customPaths: {},
  closeToTray: true,
  zoom: 1,
};

let cache: AppSettings | null = null;
const listeners = new Set<(s: AppSettings, prev: AppSettings) => void>();

function settingsFile(): string {
  return path.join(app.getPath("userData"), "settings.json");
}

function load(): AppSettings {
  try {
    const raw = fs.readFileSync(settingsFile(), "utf-8");
    const parsed: unknown = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...sanitizeStoredSettings(parsed) };
  } catch {
    return { ...DEFAULT_SETTINGS, customPaths: {} };
  }
}

function persist(s: AppSettings): void {
  const file = settingsFile();
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(s, null, 2), "utf-8");
    fs.renameSync(tmp, file);
  } catch (err) {
    console.error("[settings] Failed to persist settings:", err);
  }
}

export function getSettings(): AppSettings {
  if (!cache) cache = load();
  return { ...cache, customPaths: { ...cache.customPaths } };
}

export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  const prev = getSettings();
  const next: AppSettings = {
    ...prev,
    ...patch,
    customPaths: patch.customPaths ? { ...patch.customPaths } : prev.customPaths,
  };
  cache = next;
  persist(next);
  if (next.theme !== prev.theme) applyTheme(next.theme);
  for (const l of listeners) l(getSettings(), prev);
  return getSettings();
}

export function setCustomPath(gameId: GameId, p: string | null): AppSettings {
  const customPaths = { ...getSettings().customPaths };
  if (p) customPaths[gameId] = p;
  else delete customPaths[gameId];
  return updateSettings({ customPaths });
}

export function onSettingsChange(cb: (s: AppSettings, prev: AppSettings) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function applyTheme(theme: AppSettings["theme"]): void {
  nativeTheme.themeSource = theme;
}
