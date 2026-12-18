// ─── Game ─────────────────────────────────────────────────────────────────────

export type GameId = "ets2" | "ats";

export const GAME_IDS: readonly GameId[] = ["ets2", "ats"] as const;

export interface GameInfo {
  id: GameId;
  name: string;
  shortName: string;
  flag: string;
  configSubPath: string; // relative path inside documents folder
}

// ─── Parameters ───────────────────────────────────────────────────────────────

export type ParamType = "slider" | "toggle" | "select";
export type CategoryId = "traffic" | "graphics" | "mirrors" | "vr" | "devtools" | "driving";

export interface SelectOption {
  value: number;
  /** Short, e.g. "4096". */
  label: string;
  /** Optional qualifier, e.g. "Default" or "Needs 8 GB VRAM". */
  note?: string;
}

/** Rough cost of raising a setting: 0 none … 3 heavy. */
export interface ImpactLevels {
  gpu?: 0 | 1 | 2 | 3;
  cpu?: 0 | 1 | 2 | 3;
  vram?: 0 | 1 | 2 | 3;
}

/** Shown inline when the value is above/below the given threshold (strictly). */
export interface ParamRisk {
  above?: number;
  below?: number;
  message: string;
}

/** Another key must have `value` for this setting to have any effect. */
export interface ParamRequirement {
  key: string;
  value: number;
  reason: string;
}

export interface ParameterDef {
  /** Identical to cfgKey. Used as the key in ParamValues. */
  key: string;
  cfgKey: string;
  /** Player words, sentence case. */
  label: string;
  /** One line, <= 80 chars. */
  hint: string;
  /** 1–3 sentences: effect, trade-off, gotchas. */
  description: string;
  type: ParamType;
  category: CategoryId;
  /** The game's vanilla default. */
  defaultValue: number;
  recommended?: number;
  // slider-specific (decimals derive from step)
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  // select-specific
  options?: SelectOption[];
  impact?: ImpactLevels;
  risk?: ParamRisk;
  requires?: ParamRequirement[];
  note?: string;
  /** Search aliases. */
  tags?: string[];
  restart?: boolean;
}

export interface CategoryDef {
  id: CategoryId;
  label: string;
  /** Name from PATHS in src/renderer/components/ui/Icons.tsx. */
  icon: string;
  blurb: string;
}

export interface PresetDef {
  id: string;
  name: string;
  description: string;
  /** Partial map key → value. */
  values: Record<string, number>;
}

// ─── Config File ──────────────────────────────────────────────────────────────

/** A map of cfg-file keys to their raw string values, e.g. { g_traffic: "3" } */
export type RawConfig = Record<string, string>;

/** A map of our internal parameter keys to numeric values */
export type ParamValues = Record<string, number>;

// ─── Common option / error types ──────────────────────────────────────────────

/** Pass `{ force: true }` to write even while the game process is running. */
export interface WriteOptions {
  force?: boolean;
}

export type ReadErrorCode = "NOT_FOUND" | "READ_FAILED";
/** GAME_STATUS_UNKNOWN: the process check failed; retry or pass `{ force: true }`. */
export type WriteErrorCode = "NOT_FOUND" | "GAME_RUNNING" | "GAME_STATUS_UNKNOWN" | "WRITE_FAILED";
/** Restore can additionally fail because the backup file is invalid. */
export type RestoreErrorCode = WriteErrorCode | "INVALID_BACKUP";

// ─── IPC: config ──────────────────────────────────────────────────────────────

export interface IpcReadConfigResult {
  success: boolean;
  values?: ParamValues;
  configPath?: string;
  /** mtime of config.cfg at read time (ms since epoch). */
  mtimeMs?: number;
  error?: string;
  errorCode?: ReadErrorCode;
}

export interface IpcSaveConfigResult {
  success: boolean;
  backupPath?: string;
  /** true when the file already had these values: nothing was backed up or written. */
  unchanged?: true;
  error?: string;
  errorCode?: WriteErrorCode;
}

export interface IpcDetectPathResult {
  success: boolean;
  path?: string;
  error?: string;
}

export interface IpcPickPathResult {
  success: boolean;
  path?: string;
  /** true when the user dismissed the dialog (success is false, no error). */
  canceled?: boolean;
  error?: string;
}

export interface IpcSimpleResult {
  success: boolean;
  error?: string;
}

export interface GamePathInfo {
  /** Effective path (custom if set, otherwise auto-detected default). null if unknown. */
  path: string | null;
  isCustom: boolean;
  exists: boolean;
}

export type IpcGamePaths = Record<GameId, GamePathInfo>;

// ─── IPC: backups ─────────────────────────────────────────────────────────────

export interface BackupEntry {
  path: string;
  fileName: string;
  /** Epoch ms parsed from the file name (config.cfg.bak_<epochMs>). */
  createdAt: number;
  sizeBytes: number;
  /** Parameter values parsed from the backup (defaults for missing keys). */
  values: ParamValues;
}

export interface IpcRestoreBackupResult {
  success: boolean;
  /** Backup of the config as it was right before the restore. */
  backupPath?: string;
  /** true when the config already matched the backup: nothing was backed up or written. */
  unchanged?: true;
  error?: string;
  errorCode?: RestoreErrorCode;
}

// ─── IPC: game process ────────────────────────────────────────────────────────

export interface GameRunState {
  running: boolean;
  /** true when the process check failed (running is then false, but don't trust it). */
  unknown?: boolean;
}

export type IpcGameStatus = Record<GameId, GameRunState>;

// ─── IPC: settings ────────────────────────────────────────────────────────────

export type ThemePreference = "system" | "dark" | "light";

/** Zoom request: step, reset, or an exact factor. */
export type ZoomCommand = "in" | "out" | "reset" | number;

export interface AppSettings {
  theme: ThemePreference;
  lastGame: GameId;
  onboardingDone: boolean;
  customPaths: Partial<Record<GameId, string>>;
  closeToTray: boolean;
  /** UI zoom factor (0.8–2, 1 = 100 %). */
  zoom: number;
}

// ─── IPC: system ──────────────────────────────────────────────────────────────

export interface IpcSystemInfo {
  platform: NodeJS.Platform;
  arch: string;
  version: string;
}

/** Function returned by every `on*` subscription; call it to unsubscribe. */
export type Unsubscribe = () => void;

// ─── Renderer-facing API (window.api) ─────────────────────────────────────────

export interface AppAPI {
  config: {
    read: (gameId: GameId) => Promise<IpcReadConfigResult>;
    /**
     * Accepts a partial map (only changed keys). Refuses with errorCode "GAME_RUNNING" or
     * "GAME_STATUS_UNKNOWN" unless `{ force: true }`. Values are clamped to the param's range.
     * Returns `unchanged: true` (no backup) if nothing differs. Keeps newest 24 + oldest backup.
     */
    save: (gameId: GameId, values: ParamValues, options?: WriteOptions) => Promise<IpcSaveConfigResult>;
    detectPath: (gameId: GameId) => Promise<IpcDetectPathResult>;
    /** Native file dialog; validates the file and stores it as the custom path. */
    pickPath: (gameId: GameId) => Promise<IpcPickPathResult>;
    /** Removes the custom path and returns the resulting (auto-detected) path info. */
    clearCustomPath: (gameId: GameId) => Promise<GamePathInfo>;
    getPaths: () => Promise<IpcGamePaths>;
  };
  backups: {
    /** Newest first. */
    list: (gameId: GameId) => Promise<BackupEntry[]>;
    restore: (gameId: GameId, backupPath: string, options?: WriteOptions) => Promise<IpcRestoreBackupResult>;
    delete: (backupPath: string) => Promise<IpcSimpleResult>;
  };
  game: {
    getStatus: () => Promise<IpcGameStatus>;
    /** Fires only when the running/unknown state of a game changes (polled every 3s). */
    onStatusChange: (cb: (status: IpcGameStatus) => void) => Unsubscribe;
    /** Launches through Steam (steam://rungameid/…). */
    launch: (gameId: GameId) => Promise<IpcSimpleResult>;
  };
  watch: {
    /** External change to a game's config.cfg (our own writes are suppressed). mtimeMs is 0 if the file vanished. */
    onConfigChanged: (cb: (gameId: GameId, mtimeMs: number) => void) => Unsubscribe;
  };
  system: {
    getInfo: () => Promise<IpcSystemInfo>;
    /** Reveals the file in Explorer/Finder. */
    openPath: (path: string) => Promise<IpcSimpleResult>;
    /** Only https: and steam: URLs are allowed. */
    openExternal: (url: string) => Promise<IpcSimpleResult>;
    getAppVersion: () => Promise<string>;
  };
  window: {
    minimize: () => void;
    /** Toggles maximize/restore. */
    maximize: () => void;
    /** Closes (hides to tray when settings.closeToTray is true). */
    close: () => void;
    isMaximized: () => Promise<boolean>;
    onMaximizedChange: (cb: (maximized: boolean) => void) => Unsubscribe;
    /** Current UI zoom factor (1 = 100 %). */
    getZoom: () => Promise<number>;
    /** Step in/out, reset to 100 %, or set an exact factor (clamped to 0.8–2). Returns the new factor. */
    zoom: (cmd: ZoomCommand) => Promise<number>;
    /** Fires for every zoom change, including Ctrl +/-/0 and Ctrl + mouse wheel. */
    onZoomChange: (cb: (factor: number) => void) => Unsubscribe;
  };
  settings: {
    get: () => Promise<AppSettings>;
    /** Shallow merge. `customPaths` is ignored here — use config.pickPath/clearCustomPath. Returns the new settings. */
    set: (patch: Partial<AppSettings>) => Promise<AppSettings>;
  };
}
