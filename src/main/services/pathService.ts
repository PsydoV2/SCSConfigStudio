import fs from "fs";
import path from "path";
import os from "os";
import { app } from "electron";
import { GAME_IDS, type GameId, type IpcGamePaths } from "../../shared/types";
import { getSettings } from "./settingsService";

const GAME_DIR_NAMES: Record<GameId, string> = {
  ets2: "Euro Truck Simulator 2",
  ats: "American Truck Simulator",
};

export const CONFIG_FILE_NAME = "config.cfg";

function getDocumentsDir(): string {
  if (process.platform === "linux") {
    // Native Linux builds store their profile data under ~/.local/share
    return path.join(os.homedir(), ".local", "share");
  }
  try {
    // Honours known-folder redirection (e.g. OneDrive) on Windows.
    return app.getPath("documents");
  } catch {
    return path.join(os.homedir(), "Documents");
  }
}

/** The auto-detected (default) config path, whether or not it exists. */
export function defaultConfigPath(gameId: GameId): string {
  return path.join(getDocumentsDir(), GAME_DIR_NAMES[gameId], CONFIG_FILE_NAME);
}

export function customConfigPath(gameId: GameId): string | null {
  return getSettings().customPaths[gameId] ?? null;
}

/** Effective config path: custom path from settings if set, otherwise the default. */
export function resolveConfigPath(gameId: GameId): string {
  return customConfigPath(gameId) ?? defaultConfigPath(gameId);
}

export function fileExists(p: string): boolean {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

export function detectConfigPath(gameId: GameId): string | null {
  const p = resolveConfigPath(gameId);
  return fileExists(p) ? p : null;
}

export function getAllPaths(): IpcGamePaths {
  const out = {} as IpcGamePaths;
  for (const id of GAME_IDS) {
    const custom = customConfigPath(id);
    const p = custom ?? defaultConfigPath(id);
    out[id] = { path: p, isCustom: custom !== null, exists: fileExists(p) };
  }
  return out;
}

/** Directories that may contain backups: effective and default dir of every game. */
export function knownGameDirs(): string[] {
  const dirs = new Set<string>();
  for (const id of GAME_IDS) {
    dirs.add(path.dirname(resolveConfigPath(id)));
    dirs.add(path.dirname(defaultConfigPath(id)));
  }
  return [...dirs];
}
