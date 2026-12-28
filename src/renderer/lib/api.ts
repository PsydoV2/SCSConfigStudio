/**
 * `window.api`: the only place that talks to the Rust backend (src-tauri).
 * Rust reads and writes the files, the config text is parsed and edited here.
 */
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getVersion } from "@tauri-apps/api/app";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type {
  AppAPI,
  AppSettings,
  BackupEntry,
  GameId,
  IpcGameStatus,
  IpcReadConfigResult,
  IpcRestoreBackupResult,
  IpcSaveConfigResult,
  Unsubscribe,
  ZoomCommand,
} from "../../shared/types";
import { applyParamValuesToContent, contentToParamValues, sanitizeParamValues } from "./configFormat";
import { resolveZoom, zoomCommandForKey } from "./zoom";

type RawReadResult = Omit<IpcReadConfigResult, "values"> & { content?: string };
type RawBackup = Omit<BackupEntry, "values"> & { content: string };

/** Turns Tauri's async unsubscribe into a plain one. */
function unsubscriber(pending: Promise<() => void>): Unsubscribe {
  return () => void pending.then((off) => off());
}

function subscribe<T>(event: string, cb: (payload: T) => void): Unsubscribe {
  return unsubscriber(listen<T>(event, (e) => cb(e.payload)));
}

const appWindow = getCurrentWindow();

// ─── Zoom ─────────────────────────────────────────────────────────────────────

const zoomListeners = new Set<(factor: number) => void>();
/** Resolves to the current factor. Each step waits for the one before it. */
let zoom: Promise<number> = invoke<AppSettings>("get_settings").then(
  (s) => s.zoom,
  () => 1,
);

function changeZoom(cmd: ZoomCommand): Promise<number> {
  zoom = zoom.then(async (current) => {
    try {
      const factor = await invoke<number>("set_zoom", { factor: resolveZoom(current, cmd) });
      zoomListeners.forEach((cb) => cb(factor));
      return factor;
    } catch (err) {
      console.error("[zoom]", err);
      return current;
    }
  });
  return zoom;
}

// ─── API ──────────────────────────────────────────────────────────────────────

const api: AppAPI = {
  config: {
    read: async (gameId) => {
      const { content, ...result } = await invoke<RawReadResult>("read_config", { gameId });
      return content === undefined ? result : { ...result, values: contentToParamValues(content) };
    },
    save: async (gameId, values, options) => {
      const { content: original, error, errorCode } = await invoke<RawReadResult>("read_config", { gameId });
      if (original === undefined) {
        return { success: false, error, errorCode: errorCode === "NOT_FOUND" ? errorCode : "WRITE_FAILED" };
      }
      return invoke<IpcSaveConfigResult>("write_config", {
        gameId,
        original,
        content: applyParamValuesToContent(original, sanitizeParamValues(values)),
        force: options?.force === true,
      });
    },
    pickPath: (gameId) => invoke("pick_config_path", { gameId }),
    clearCustomPath: (gameId) => invoke("clear_custom_path", { gameId }),
    getPaths: () => invoke("get_paths"),
  },

  backups: {
    list: async (gameId) => {
      const backups = await invoke<RawBackup[]>("list_backups", { gameId });
      return backups.map(({ content, ...b }) => ({ ...b, values: contentToParamValues(content) }));
    },
    restore: (gameId, backupPath, options) =>
      invoke<IpcRestoreBackupResult>("restore_backup", { gameId, backupPath, force: options?.force === true }),
    delete: (backupPath) => invoke("delete_backup", { backupPath }),
  },

  game: {
    getStatus: () => invoke("get_game_status"),
    onStatusChange: (cb) => subscribe<IpcGameStatus>("game:statusChanged", cb),
    launch: (gameId) => invoke("launch_game", { gameId }),
  },

  watch: {
    onConfigChanged: (cb) =>
      subscribe<[GameId, number]>("watch:configChanged", ([gameId, mtimeMs]) => cb(gameId, mtimeMs)),
  },

  system: {
    openPath: (path) => invoke("reveal_path", { path }),
    getAppVersion: getVersion,
  },

  window: {
    minimize: () => void appWindow.minimize(),
    maximize: () => void appWindow.toggleMaximize(),
    close: () => void appWindow.close(),
    isMaximized: () => appWindow.isMaximized(),
    onMaximizedChange: (cb) => unsubscriber(appWindow.onResized(() => void appWindow.isMaximized().then(cb))),
    getZoom: () => zoom,
    zoom: changeZoom,
    onZoomChange: (cb) => {
      zoomListeners.add(cb);
      return () => zoomListeners.delete(cb);
    },
  },

  settings: {
    get: () => invoke("get_settings"),
    set: (patch) => invoke("set_settings", { patch }),
  },
};

window.api = api;

// ─── Window-wide input ────────────────────────────────────────────────────────

// Capture phase, so zooming also works inside text fields and dialogs.
window.addEventListener(
  "keydown",
  (e) => {
    const cmd = zoomCommandForKey(e);
    if (!cmd) return;
    e.preventDefault();
    e.stopPropagation();
    void changeZoom(cmd);
  },
  { capture: true },
);

window.addEventListener(
  "wheel",
  (e) => {
    if (!e.ctrlKey || e.deltaY === 0) return;
    e.preventDefault();
    void changeZoom(e.deltaY < 0 ? "in" : "out");
  },
  { capture: true, passive: false },
);

// The browser menu offers "Reload", which would drop unsaved changes.
if (import.meta.env.PROD) window.addEventListener("contextmenu", (e) => e.preventDefault());
