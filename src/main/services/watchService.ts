import fs from "fs";
import { GAME_IDS, type GameId } from "../../shared/types";
import { resolveConfigPath } from "./pathService";
import { isOwnWrite } from "./ownWrites";
import { broadcast } from "./broadcast";
import { onSettingsChange } from "./settingsService";
import { IPC } from "../ipc/channels";

const DEBOUNCE_MS = 300;
const POLL_INTERVAL_MS = 1000;

interface WatchEntry {
  path: string;
  listener: (curr: fs.Stats, prev: fs.Stats) => void;
  debounce: NodeJS.Timeout | null;
}

const watched = new Map<GameId, WatchEntry>();
let unsubscribeSettings: (() => void) | null = null;

function watchGame(gameId: GameId): void {
  unwatchGame(gameId);
  const p = resolveConfigPath(gameId);
  const entry: WatchEntry = { path: p, debounce: null, listener: () => undefined };
  entry.listener = (curr, prev) => {
    if (curr.mtimeMs === prev.mtimeMs && curr.size === prev.size) return;
    if (entry.debounce) clearTimeout(entry.debounce);
    entry.debounce = setTimeout(() => {
      entry.debounce = null;
      let mtimeMs = 0;
      try {
        mtimeMs = fs.statSync(p).mtimeMs;
      } catch {
        /* file removed — report 0 */
      }
      if (mtimeMs !== 0 && isOwnWrite(p, mtimeMs)) return;
      broadcast(IPC.WATCH_CONFIG_CHANGED, gameId, mtimeMs);
    }, DEBOUNCE_MS);
  };
  // watchFile (stat polling) survives atomic rename-replace, unlike fs.watch on Windows.
  fs.watchFile(p, { interval: POLL_INTERVAL_MS, persistent: false }, entry.listener);
  watched.set(gameId, entry);
}

function unwatchGame(gameId: GameId): void {
  const e = watched.get(gameId);
  if (!e) return;
  if (e.debounce) clearTimeout(e.debounce);
  fs.unwatchFile(e.path, e.listener);
  watched.delete(gameId);
}

export function startConfigWatch(): void {
  for (const id of GAME_IDS) watchGame(id);
  unsubscribeSettings ??= onSettingsChange((next, prev) => {
    for (const id of GAME_IDS) {
      if (next.customPaths[id] !== prev.customPaths[id]) watchGame(id);
    }
  });
}

export function stopConfigWatch(): void {
  for (const id of GAME_IDS) unwatchGame(id);
  unsubscribeSettings?.();
  unsubscribeSettings = null;
}
