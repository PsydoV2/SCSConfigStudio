import { execFile } from "child_process";
import path from "path";
import { shell } from "electron";
import { GAME_IDS, type GameId, type GameRunState, type IpcGameStatus, type IpcSimpleResult } from "../../shared/types";
import { broadcast } from "./broadcast";
import { IPC } from "../ipc/channels";
import { errorMessage } from "./validation";

const STEAM_APP_IDS: Record<GameId, number> = { ets2: 227300, ats: 270880 };
const GAME_NAMES: Record<GameId, string> = {
  ets2: "Euro Truck Simulator 2",
  ats: "American Truck Simulator",
};
/** Lower-case process name fragments (Windows exe / Linux binary). */
const PROCESS_MATCH: Record<GameId, string> = { ets2: "eurotrucks2", ats: "amtrucks" };

const POLL_INTERVAL_MS = 3000;

let status: IpcGameStatus = { ets2: { running: false }, ats: { running: false } };
let timer: NodeJS.Timeout | null = null;
let inFlight: Promise<IpcGameStatus> | null = null;

export function gameDisplayName(gameId: GameId): string {
  return GAME_NAMES[gameId];
}

/** Runs a command; rejects on spawn error, non-zero exit or timeout. */
function run(cmd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { windowsHide: true, timeout: 5000, maxBuffer: 8 * 1024 * 1024 }, (err, stdout) => {
      if (err) reject(err);
      else resolve(String(stdout));
    });
  });
}

async function listProcessNamesOnce(): Promise<string[]> {
  if (process.platform === "win32") {
    const out = await run("tasklist", ["/FO", "CSV", "/NH"]);
    // "eurotrucks2.exe","1234","Console","1","1.234.567 K"
    return out
      .split(/\r?\n/)
      .map((l) => /^"([^"]+)"/.exec(l)?.[1]?.toLowerCase())
      .filter((n): n is string => !!n);
  }
  const out = await run("ps", ["-A", "-o", "comm"]);
  return out
    .split(/\r?\n/)
    .map((l) => path.basename(l.trim()).toLowerCase())
    .filter((n) => n.length > 0);
}

/** Process names, retrying once on failure. null means "couldn't check". */
async function listProcessNames(): Promise<string[] | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await listProcessNamesOnce();
    } catch (err) {
      if (attempt === 1) console.warn("[game] Process check failed:", errorMessage(err));
    }
  }
  return null;
}

function matches(name: string, gameId: GameId): boolean {
  const frag = PROCESS_MATCH[gameId];
  return process.platform === "win32" ? name === `${frag}.exe` : name.startsWith(frag);
}

/**
 * Queries the OS process list (one retry). Never throws; if the check fails the
 * state is `{ running: false, unknown: true }` — callers must fail closed.
 */
export function checkGameStatus(): Promise<IpcGameStatus> {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    const names = await listProcessNames();
    const next = {} as IpcGameStatus;
    for (const id of GAME_IDS) {
      next[id] = names === null ? { running: false, unknown: true } : { running: names.some((n) => matches(n, id)) };
    }
    return next;
  })().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

function applyStatus(next: IpcGameStatus): void {
  const changed = GAME_IDS.some(
    (id) => next[id].running !== status[id].running || !!next[id].unknown !== !!status[id].unknown
  );
  status = next;
  if (changed) broadcast(IPC.GAME_STATUS_CHANGED, getGameStatus());
}

export async function refreshGameStatus(): Promise<IpcGameStatus> {
  applyStatus(await checkGameStatus());
  return getGameStatus();
}

/** Fresh check used right before writes. `unknown` means the check failed. */
export async function getFreshRunState(gameId: GameId): Promise<GameRunState> {
  return (await refreshGameStatus())[gameId];
}

export function getGameStatus(): IpcGameStatus {
  return { ets2: { ...status.ets2 }, ats: { ...status.ats } };
}

export function startGamePolling(): void {
  if (timer) return;
  void refreshGameStatus();
  timer = setInterval(() => void refreshGameStatus(), POLL_INTERVAL_MS);
}

export function stopGamePolling(): void {
  if (timer) clearInterval(timer);
  timer = null;
}

export async function launchGame(gameId: GameId): Promise<IpcSimpleResult> {
  try {
    await shell.openExternal(`steam://rungameid/${STEAM_APP_IDS[gameId]}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: `Could not launch via Steam: ${errorMessage(err)}` };
  }
}
