import fs from "fs";
import path from "path";
import { BrowserWindow, dialog, ipcMain } from "electron";
import type {
  GameId,
  GamePathInfo,
  IpcDetectPathResult,
  IpcGamePaths,
  IpcPickPathResult,
  IpcReadConfigResult,
  IpcSaveConfigResult,
} from "../../shared/types";
import { IPC } from "./channels";
import { readConfig, saveConfig } from "../services/configService";
import { hasUsetLine } from "../services/configFormat";
import {
  customConfigPath,
  defaultConfigPath,
  detectConfigPath,
  fileExists,
  getAllPaths,
  resolveConfigPath,
} from "../services/pathService";
import { setCustomPath } from "../services/settingsService";
import { samePath } from "../services/ownWrites";
import {
  assertGameId,
  errorMessage,
  parseWriteOptions,
  sanitizeParamValues,
} from "../services/validation";

export function registerConfigHandlers(): void {
  ipcMain.handle(IPC.CONFIG_READ, (_e, gameId: unknown): IpcReadConfigResult => {
    try {
      return readConfig(assertGameId(gameId));
    } catch (err) {
      return { success: false, error: errorMessage(err), errorCode: "READ_FAILED" };
    }
  });

  ipcMain.handle(
    IPC.CONFIG_SAVE,
    async (_e, gameId: unknown, values: unknown, options: unknown): Promise<IpcSaveConfigResult> => {
      try {
        return await saveConfig(assertGameId(gameId), sanitizeParamValues(values), parseWriteOptions(options));
      } catch (err) {
        return { success: false, error: errorMessage(err), errorCode: "WRITE_FAILED" };
      }
    }
  );

  ipcMain.handle(IPC.CONFIG_DETECT_PATH, (_e, gameId: unknown): IpcDetectPathResult => {
    try {
      const p = detectConfigPath(assertGameId(gameId));
      return p ? { success: true, path: p } : { success: false, error: "Config file not found" };
    } catch (err) {
      return { success: false, error: errorMessage(err) };
    }
  });

  ipcMain.handle(IPC.CONFIG_PICK_PATH, async (e, gameIdArg: unknown): Promise<IpcPickPathResult> => {
    try {
      const gameId = assertGameId(gameIdArg);
      const win = BrowserWindow.fromWebContents(e.sender);
      const defaultDir = path.dirname(defaultConfigPath(gameId));
      const opts: Electron.OpenDialogOptions = {
        title: "Select config.cfg",
        defaultPath: fs.existsSync(defaultDir) ? defaultDir : undefined,
        properties: ["openFile"],
        filters: [
          { name: "SCS config (config.cfg)", extensions: ["cfg"] },
          { name: "All files", extensions: ["*"] },
        ],
      };
      const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
      if (res.canceled || res.filePaths.length === 0) return { success: false, canceled: true };

      const picked = res.filePaths[0];
      let content: string;
      try {
        content = fs.readFileSync(picked, "utf-8");
      } catch (err) {
        return { success: false, error: `Could not read file: ${errorMessage(err)}` };
      }
      if (!hasUsetLine(content)) {
        return { success: false, error: "This file doesn't look like an SCS config.cfg (no `uset` lines found)." };
      }
      // Picking the default location is the same as having no custom path.
      setCustomPath(gameId, samePath(picked, defaultConfigPath(gameId)) ? null : picked);
      return { success: true, path: picked };
    } catch (err) {
      return { success: false, error: errorMessage(err) };
    }
  });

  ipcMain.handle(IPC.CONFIG_CLEAR_CUSTOM_PATH, (_e, gameIdArg: unknown): GamePathInfo => {
    let gameId: GameId = "ets2";
    try {
      gameId = assertGameId(gameIdArg);
      setCustomPath(gameId, null);
      return getAllPaths()[gameId];
    } catch (err) {
      console.warn("[config] Failed to clear custom path:", errorMessage(err));
      // Report whatever is currently in effect for that game; never throw across IPC.
      try {
        const custom = customConfigPath(gameId);
        const p = resolveConfigPath(gameId);
        return { path: p, isCustom: custom !== null, exists: fileExists(p) };
      } catch {
        return { path: null, isCustom: false, exists: false };
      }
    }
  });

  ipcMain.handle(IPC.CONFIG_GET_PATHS, (): IpcGamePaths => getAllPaths());
}
