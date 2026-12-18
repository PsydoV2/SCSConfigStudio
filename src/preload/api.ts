import { ipcRenderer, type IpcRendererEvent } from "electron";
import { IPC } from "../main/ipc/channels";
import type {
  AppAPI,
  AppSettings,
  BackupEntry,
  GameId,
  GamePathInfo,
  IpcDetectPathResult,
  IpcGamePaths,
  IpcGameStatus,
  IpcPickPathResult,
  IpcReadConfigResult,
  IpcRestoreBackupResult,
  IpcSaveConfigResult,
  IpcSimpleResult,
  IpcSystemInfo,
  ParamValues,
  Unsubscribe,
  WriteOptions,
  ZoomCommand,
} from "../shared/types";

function subscribe<A extends unknown[]>(channel: string, cb: (...args: A) => void): Unsubscribe {
  const listener = (_e: IpcRendererEvent, ...args: unknown[]): void => cb(...(args as A));
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

export const api: AppAPI = {
  config: {
    read: (gameId: GameId): Promise<IpcReadConfigResult> => ipcRenderer.invoke(IPC.CONFIG_READ, gameId),
    save: (gameId: GameId, values: ParamValues, options?: WriteOptions): Promise<IpcSaveConfigResult> =>
      ipcRenderer.invoke(IPC.CONFIG_SAVE, gameId, values, options),
    detectPath: (gameId: GameId): Promise<IpcDetectPathResult> =>
      ipcRenderer.invoke(IPC.CONFIG_DETECT_PATH, gameId),
    pickPath: (gameId: GameId): Promise<IpcPickPathResult> => ipcRenderer.invoke(IPC.CONFIG_PICK_PATH, gameId),
    clearCustomPath: (gameId: GameId): Promise<GamePathInfo> =>
      ipcRenderer.invoke(IPC.CONFIG_CLEAR_CUSTOM_PATH, gameId),
    getPaths: (): Promise<IpcGamePaths> => ipcRenderer.invoke(IPC.CONFIG_GET_PATHS),
  },

  backups: {
    list: (gameId: GameId): Promise<BackupEntry[]> => ipcRenderer.invoke(IPC.BACKUPS_LIST, gameId),
    restore: (gameId: GameId, backupPath: string, options?: WriteOptions): Promise<IpcRestoreBackupResult> =>
      ipcRenderer.invoke(IPC.BACKUPS_RESTORE, gameId, backupPath, options),
    delete: (backupPath: string): Promise<IpcSimpleResult> => ipcRenderer.invoke(IPC.BACKUPS_DELETE, backupPath),
  },

  game: {
    getStatus: (): Promise<IpcGameStatus> => ipcRenderer.invoke(IPC.GAME_GET_STATUS),
    onStatusChange: (cb: (status: IpcGameStatus) => void): Unsubscribe =>
      subscribe<[IpcGameStatus]>(IPC.GAME_STATUS_CHANGED, cb),
    launch: (gameId: GameId): Promise<IpcSimpleResult> => ipcRenderer.invoke(IPC.GAME_LAUNCH, gameId),
  },

  watch: {
    onConfigChanged: (cb: (gameId: GameId, mtimeMs: number) => void): Unsubscribe =>
      subscribe<[GameId, number]>(IPC.WATCH_CONFIG_CHANGED, cb),
  },

  system: {
    getInfo: (): Promise<IpcSystemInfo> => ipcRenderer.invoke(IPC.SYSTEM_GET_INFO),
    openPath: (path: string): Promise<IpcSimpleResult> => ipcRenderer.invoke(IPC.SYSTEM_OPEN_PATH, path),
    openExternal: (url: string): Promise<IpcSimpleResult> => ipcRenderer.invoke(IPC.SYSTEM_OPEN_EXTERNAL, url),
    getAppVersion: (): Promise<string> => ipcRenderer.invoke(IPC.SYSTEM_GET_APP_VERSION),
  },

  window: {
    minimize: (): void => ipcRenderer.send(IPC.WINDOW_MINIMIZE),
    maximize: (): void => ipcRenderer.send(IPC.WINDOW_MAXIMIZE),
    close: (): void => ipcRenderer.send(IPC.WINDOW_CLOSE),
    isMaximized: (): Promise<boolean> => ipcRenderer.invoke(IPC.WINDOW_IS_MAXIMIZED),
    onMaximizedChange: (cb: (maximized: boolean) => void): Unsubscribe =>
      subscribe<[boolean]>(IPC.WINDOW_MAXIMIZED_CHANGED, cb),
    getZoom: (): Promise<number> => ipcRenderer.invoke(IPC.WINDOW_GET_ZOOM),
    zoom: (cmd: ZoomCommand): Promise<number> => ipcRenderer.invoke(IPC.WINDOW_ZOOM, cmd),
    onZoomChange: (cb: (factor: number) => void): Unsubscribe =>
      subscribe<[number]>(IPC.WINDOW_ZOOM_CHANGED, cb),
  },

  settings: {
    get: (): Promise<AppSettings> => ipcRenderer.invoke(IPC.SETTINGS_GET),
    set: (patch: Partial<AppSettings>): Promise<AppSettings> => ipcRenderer.invoke(IPC.SETTINGS_SET, patch),
  },
};

