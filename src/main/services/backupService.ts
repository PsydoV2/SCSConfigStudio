import fs from "fs";
import path from "path";
import type { BackupEntry, GameId, IpcSimpleResult } from "../../shared/types";
import { contentToParamValues } from "./configFormat";
import { CONFIG_FILE_NAME, knownGameDirs, resolveConfigPath } from "./pathService";
import { samePath } from "./ownWrites";
import { errorMessage } from "./validation";

/** Backups live next to config.cfg as `config.cfg.bak_<epochMs>`. */
const BACKUP_RE = /^config\.cfg\.bak_(\d+)$/;
export const MAX_BACKUPS_PER_GAME = 25;

export function isBackupFileName(name: string): boolean {
  return BACKUP_RE.test(name);
}

function backupTimestamp(name: string): number | null {
  const m = BACKUP_RE.exec(name);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isSafeInteger(n) ? n : null;
}

/** Writes a backup of `content` next to `configPath`; returns the backup path. */
export function createBackup(configPath: string, content: string): string {
  const dir = path.dirname(configPath);
  let ts = Date.now();
  let backupPath = path.join(dir, `${CONFIG_FILE_NAME}.bak_${ts}`);
  // Avoid clobbering when two backups are created within the same millisecond.
  while (fs.existsSync(backupPath)) {
    ts += 1;
    backupPath = path.join(dir, `${CONFIG_FILE_NAME}.bak_${ts}`);
  }
  fs.writeFileSync(backupPath, content, { encoding: "utf-8", flag: "wx" });
  return backupPath;
}

interface RawBackup {
  path: string;
  fileName: string;
  createdAt: number;
}

function scanBackups(gameId: GameId): RawBackup[] {
  const dir = path.dirname(resolveConfigPath(gameId));
  let names: string[];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return [];
  }
  const out: RawBackup[] = [];
  for (const fileName of names) {
    const createdAt = backupTimestamp(fileName);
    if (createdAt !== null) out.push({ path: path.join(dir, fileName), fileName, createdAt });
  }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}

/** Lists backups newest first, with their parsed parameter values. */
export function listBackups(gameId: GameId): BackupEntry[] {
  const entries: BackupEntry[] = [];
  for (const b of scanBackups(gameId)) {
    try {
      const stat = fs.statSync(b.path);
      if (!stat.isFile()) continue;
      const content = fs.readFileSync(b.path, "utf-8");
      entries.push({ ...b, sizeBytes: stat.size, values: contentToParamValues(content) });
    } catch {
      // unreadable backup — skip it
    }
  }
  return entries;
}

/**
 * Keeps the newest MAX_BACKUPS_PER_GAME - 1 backups plus the OLDEST one (the
 * user's original, pre-app config). Never deletes paths in `keep`.
 */
export function pruneBackups(gameId: GameId, keep: string[] = []): void {
  const all = scanBackups(gameId); // newest first
  if (all.length <= MAX_BACKUPS_PER_GAME) return;
  const oldest = all[all.length - 1];
  for (const b of all.slice(MAX_BACKUPS_PER_GAME - 1, -1)) {
    if (b === oldest || keep.some((k) => samePath(k, b.path))) continue;
    try {
      fs.unlinkSync(b.path);
    } catch (err) {
      console.warn("[backups] Failed to prune", b.path, err);
    }
  }
}

/** Deletes a backup — only if it matches the backup pattern and lives in a known game dir. */
export function deleteBackup(backupPath: string): IpcSimpleResult {
  const resolved = path.resolve(backupPath);
  if (!isBackupFileName(path.basename(resolved))) {
    return { success: false, error: "Not a backup file." };
  }
  if (!knownGameDirs().some((d) => samePath(d, path.dirname(resolved)))) {
    return { success: false, error: "Backup is not inside a known game folder." };
  }
  try {
    fs.unlinkSync(resolved);
    return { success: true };
  } catch (err) {
    return { success: false, error: `Failed to delete backup: ${errorMessage(err)}` };
  }
}
