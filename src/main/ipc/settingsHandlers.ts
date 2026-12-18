import { ipcMain } from "electron";
import type { AppSettings } from "../../shared/types";
import { IPC } from "./channels";
import { getSettings, updateSettings } from "../services/settingsService";
import { sanitizeSettingsPatch } from "../services/validation";

export function registerSettingsHandlers(): void {
  ipcMain.handle(IPC.SETTINGS_GET, (): AppSettings => getSettings());

  ipcMain.handle(IPC.SETTINGS_SET, (_e, patch: unknown): AppSettings => {
    try {
      return updateSettings(sanitizeSettingsPatch(patch));
    } catch {
      return getSettings();
    }
  });
}
