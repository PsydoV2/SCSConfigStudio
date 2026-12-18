import { ipcMain } from "electron";
import type { BackupEntry, IpcRestoreBackupResult, IpcSimpleResult } from "../../shared/types";
import { IPC } from "./channels";
import { deleteBackup, listBackups } from "../services/backupService";
import { restoreBackup } from "../services/configService";
import { assertGameId, assertString, errorMessage, isGameId, parseWriteOptions } from "../services/validation";

export function registerBackupHandlers(): void {
  ipcMain.handle(IPC.BACKUPS_LIST, (_e, gameId: unknown): BackupEntry[] =>
    isGameId(gameId) ? listBackups(gameId) : []
  );

  ipcMain.handle(
    IPC.BACKUPS_RESTORE,
    async (_e, gameId: unknown, backupPath: unknown, options: unknown): Promise<IpcRestoreBackupResult> => {
      try {
        return await restoreBackup(assertGameId(gameId), assertString(backupPath, "backupPath"), parseWriteOptions(options));
      } catch (err) {
        return { success: false, error: errorMessage(err), errorCode: "WRITE_FAILED" };
      }
    }
  );

  ipcMain.handle(IPC.BACKUPS_DELETE, (_e, backupPath: unknown): IpcSimpleResult => {
    try {
      return deleteBackup(assertString(backupPath, "backupPath"));
    } catch (err) {
      return { success: false, error: errorMessage(err) };
    }
  });
}
