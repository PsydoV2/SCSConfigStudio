import fs from "fs";
import path from "path";
import type {
  GameId,
  IpcReadConfigResult,
  IpcRestoreBackupResult,
  IpcSaveConfigResult,
  ParamValues,
  WriteOptions,
} from "../../shared/types";
import { applyParamValuesToContent, contentToParamValues, hasUsetLine } from "./configFormat";
import { resolveConfigPath, fileExists } from "./pathService";
import { createBackup, isBackupFileName, pruneBackups } from "./backupService";
import { getFreshRunState, gameDisplayName } from "./gameService";
import { recordOwnWrite, samePath } from "./ownWrites";
import { errorMessage } from "./validation";

// ─── File IO ──────────────────────────────────────────────────────────────────

/**
 * Atomically writes `content` to `filePath` (tmp file + rename). Falls back to a
 * direct write if the rename is refused (e.g. file locked by antivirus).
 * Records the resulting mtime so the watcher can ignore our own write.
 */
export function writeFileAtomic(filePath: string, content: string): void {
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, content, "utf-8");
  try {
    fs.renameSync(tmp, filePath);
  } catch {
    try {
      fs.writeFileSync(filePath, content, "utf-8");
    } finally {
      try {
        fs.unlinkSync(tmp);
      } catch {
        /* ignore */
      }
    }
  }
  try {
    recordOwnWrite(filePath, fs.statSync(filePath).mtimeMs);
  } catch {
    /* ignore */
  }
}

// ─── Game guard ───────────────────────────────────────────────────────────────

/**
 * Fail-closed check before writing: refuses while the game runs, or when its
 * state couldn't be determined, unless `force` is set. Returns null if allowed.
 */
async function gameWriteGuard(
  gameId: GameId,
  options: WriteOptions,
  verb: "save" | "restore"
): Promise<{ error: string; errorCode: "GAME_RUNNING" | "GAME_STATUS_UNKNOWN" } | null> {
  if (options.force) return null;
  const state = await getFreshRunState(gameId);
  if (state.unknown) {
    return { error: "Couldn't check whether the game is running.", errorCode: "GAME_STATUS_UNKNOWN" };
  }
  if (state.running) {
    return {
      error: `${gameDisplayName(gameId)} is running. The game overwrites config.cfg on exit — close it first or ${verb} anyway.`,
      errorCode: "GAME_RUNNING",
    };
  }
  return null;
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function readConfig(gameId: GameId): IpcReadConfigResult {
  const configPath = resolveConfigPath(gameId);
  if (!fileExists(configPath)) {
    return {
      success: false,
      configPath,
      error: `Config file not found at: ${configPath}`,
      errorCode: "NOT_FOUND",
    };
  }
  try {
    const content = fs.readFileSync(configPath, "utf-8");
    const mtimeMs = fs.statSync(configPath).mtimeMs;
    return { success: true, values: contentToParamValues(content), configPath, mtimeMs };
  } catch (err) {
    return {
      success: false,
      configPath,
      error: `Failed to read config: ${errorMessage(err)}`,
      errorCode: "READ_FAILED",
    };
  }
}

export async function saveConfig(
  gameId: GameId,
  values: ParamValues,
  options: WriteOptions = {}
): Promise<IpcSaveConfigResult> {
  const configPath = resolveConfigPath(gameId);
  if (!fileExists(configPath)) {
    return {
      success: false,
      error: `Config file not found at: ${configPath}`,
      errorCode: "NOT_FOUND",
    };
  }

  const blocked = await gameWriteGuard(gameId, options, "save");
  if (blocked) return { success: false, ...blocked };

  try {
    const originalContent = fs.readFileSync(configPath, "utf-8");
    const updated = applyParamValuesToContent(originalContent, values);
    // Nothing would change on disk: skip both the backup and the write.
    if (updated === originalContent) return { success: true, unchanged: true };
    const backupPath = createBackup(configPath, originalContent);
    writeFileAtomic(configPath, updated);
    pruneBackups(gameId, [backupPath]);
    return { success: true, backupPath };
  } catch (err) {
    return {
      success: false,
      error: `Failed to save config: ${errorMessage(err)}`,
      errorCode: "WRITE_FAILED",
    };
  }
}

/**
 * Restores a backup over the game's current config. The current file is backed
 * up first so a restore can itself be undone.
 */
export async function restoreBackup(
  gameId: GameId,
  backupPath: string,
  options: WriteOptions = {}
): Promise<IpcRestoreBackupResult> {
  const configPath = resolveConfigPath(gameId);
  const configDir = path.dirname(configPath);

  if (!isBackupFileName(path.basename(backupPath)) || !samePath(path.dirname(backupPath), configDir)) {
    return { success: false, error: "Not a backup of this game's config.", errorCode: "INVALID_BACKUP" };
  }
  if (!fileExists(backupPath)) {
    return { success: false, error: `Backup not found: ${backupPath}`, errorCode: "NOT_FOUND" };
  }
  const blocked = await gameWriteGuard(gameId, options, "restore");
  if (blocked) return { success: false, ...blocked };

  try {
    const backupContent = fs.readFileSync(backupPath, "utf-8");
    if (!hasUsetLine(backupContent)) {
      return { success: false, error: "Backup file does not look like a config.cfg.", errorCode: "INVALID_BACKUP" };
    }
    let preRestoreBackup: string | undefined;
    if (fileExists(configPath)) {
      const currentContent = fs.readFileSync(configPath, "utf-8");
      // Already identical: nothing to back up or write.
      if (currentContent === backupContent) return { success: true, unchanged: true };
      preRestoreBackup = createBackup(configPath, currentContent);
    }
    writeFileAtomic(configPath, backupContent);
    pruneBackups(gameId, preRestoreBackup ? [preRestoreBackup, backupPath] : [backupPath]);
    return { success: true, backupPath: preRestoreBackup };
  } catch (err) {
    return { success: false, error: `Failed to restore backup: ${errorMessage(err)}`, errorCode: "WRITE_FAILED" };
  }
}
