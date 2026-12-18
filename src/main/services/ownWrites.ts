import path from "path";

/**
 * Tracks the mtime of files this process wrote itself, so the config watcher
 * can ignore change events that we caused.
 */
const written = new Map<string, number>();

function norm(p: string): string {
  const r = path.resolve(p);
  return process.platform === "win32" ? r.toLowerCase() : r;
}

export function recordOwnWrite(filePath: string, mtimeMs: number): void {
  written.set(norm(filePath), mtimeMs);
}

export function isOwnWrite(filePath: string, mtimeMs: number): boolean {
  const m = written.get(norm(filePath));
  return m !== undefined && Math.abs(m - mtimeMs) < 1;
}

export function samePath(a: string, b: string): boolean {
  return norm(a) === norm(b);
}
