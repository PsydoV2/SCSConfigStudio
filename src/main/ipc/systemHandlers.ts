import { app, ipcMain, shell } from "electron";
import type { IpcSimpleResult, IpcSystemInfo } from "../../shared/types";
import { IPC } from "./channels";
import { assertString, errorMessage } from "../services/validation";

const ALLOWED_PROTOCOLS = new Set(["https:", "steam:"]);

export function isAllowedExternalUrl(url: string): boolean {
  try {
    return ALLOWED_PROTOCOLS.has(new URL(url).protocol);
  } catch {
    return false;
  }
}

export function registerSystemHandlers(): void {
  ipcMain.handle(IPC.SYSTEM_GET_INFO, (): IpcSystemInfo => ({
    platform: process.platform,
    arch: process.arch,
    version: process.versions.electron ?? "unknown",
  }));

  ipcMain.handle(IPC.SYSTEM_GET_APP_VERSION, (): string => app.getVersion());

  ipcMain.handle(IPC.SYSTEM_OPEN_PATH, (_e, p: unknown): IpcSimpleResult => {
    try {
      shell.showItemInFolder(assertString(p, "path"));
      return { success: true };
    } catch (err) {
      return { success: false, error: errorMessage(err) };
    }
  });

  ipcMain.handle(IPC.SYSTEM_OPEN_EXTERNAL, async (_e, url: unknown): Promise<IpcSimpleResult> => {
    try {
      const u = assertString(url, "url");
      if (!isAllowedExternalUrl(u)) return { success: false, error: "Only https: and steam: links are allowed." };
      await shell.openExternal(u);
      return { success: true };
    } catch (err) {
      return { success: false, error: errorMessage(err) };
    }
  });
}
