/**
 * Central renderer state for SCS Config Studio v3.
 *
 * Model: per game we keep `saved` (what is on disk) and `values` (staged edits).
 * Nothing is written until `save()`. Every staged mutation goes through the
 * history stack so it can be undone (Ctrl+Z) — including presets and resets.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import { DEFAULT_VALUES, PARAMETERS } from "../../constants/parameters";
import type {
  AppSettings,
  BackupEntry,
  GameId,
  IpcGameStatus,
  IpcRestoreBackupResult,
  IpcSaveConfigResult,
  ParamValues,
  ThemePreference,
} from "../../shared/types";

// ─── Types ────────────────────────────────────────────────────────────────────

export type LoadStatus = "idle" | "loading" | "ready" | "missing" | "error";
export type ListFilter = "all" | "modified" | "unsaved";
export type InspectorTab = "changes" | "presets" | "backups";

export interface GameState {
  values: ParamValues;
  saved: ParamValues;
  past: ParamValues[];
  future: ParamValues[];
  configPath: string | null;
  isCustomPath: boolean;
  mtimeMs: number | null;
  status: LoadStatus;
  error: string | null;
  backups: BackupEntry[];
  /** Set when config.cfg changed on disk while the user had unsaved edits. */
  externalChangePending: boolean;
  /** Timestamp of the last successful save in this session. */
  lastSavedAt: number | null;
}

export interface UiState {
  filter: ListFilter;
  /** Inline list search (toolbar). Empty = no filtering. */
  query: string;
  inspectorOpen: boolean;
  inspectorTab: InspectorTab;
  paletteOpen: boolean;
  /** Param key to scroll to + flash; `nonce` re-triggers the same key. */
  focusRequest: { key: string; nonce: number } | null;
}

export interface StudioState {
  game: GameId;
  games: Record<GameId, GameState>;
  gameStatus: IpcGameStatus;
  settings: AppSettings | null;
  saving: boolean;
  ui: UiState;
}

// ─── Reducer ──────────────────────────────────────────────────────────────────

const HISTORY_LIMIT = 100;

function emptyGame(): GameState {
  return {
    values: { ...DEFAULT_VALUES },
    saved: { ...DEFAULT_VALUES },
    past: [],
    future: [],
    configPath: null,
    isCustomPath: false,
    mtimeMs: null,
    status: "idle",
    error: null,
    backups: [],
    externalChangePending: false,
    lastSavedAt: null,
  };
}

const initialState: StudioState = {
  game: "ets2",
  games: { ets2: emptyGame(), ats: emptyGame() },
  gameStatus: { ets2: { running: false }, ats: { running: false } },
  settings: null,
  saving: false,
  ui: {
    filter: "all",
    query: "",
    // Closed by default: the list is the main view; a save bar appears when there are edits.
    inspectorOpen: false,
    inspectorTab: "changes",
    paletteOpen: false,
    focusRequest: null,
  },
};

type Action =
  | { type: "settings"; settings: AppSettings }
  | { type: "switchGame"; game: GameId }
  | { type: "loadStart"; game: GameId }
  | {
      type: "loadOk";
      game: GameId;
      values: ParamValues;
      configPath: string | null;
      mtimeMs: number | null;
      keepStaged: boolean;
    }
  | { type: "loadFail"; game: GameId; missing: boolean; error: string; configPath: string | null }
  | { type: "paths"; game: GameId; configPath: string | null; isCustom: boolean }
  /** `coalesceKey`: consecutive edits with the same key merge into one undo step. */
  | { type: "stage"; patch: ParamValues; coalesce: boolean }
  | { type: "replaceStaged"; values: ParamValues }
  | { type: "undo" }
  /** Undo only if `game` is active and its history depth still equals `depth` (toast "Undo"). */
  | { type: "undoIf"; game: GameId; depth: number }
  | { type: "redo" }
  | { type: "savingStart" }
  | { type: "savingEnd" }
  /** `values`: the subset that was written; merged into `saved`. */
  | { type: "saved"; game: GameId; values: ParamValues; at: number }
  | { type: "backups"; game: GameId; backups: BackupEntry[] }
  | { type: "gameStatus"; status: IpcGameStatus }
  | { type: "externalChange"; game: GameId }
  | { type: "dismissExternalChange"; game: GameId }
  | { type: "ui"; patch: Partial<UiState> };

function sameValues(a: ParamValues, b: ParamValues): boolean {
  for (const p of PARAMETERS) if (a[p.key] !== b[p.key]) return false;
  return true;
}

function updateGame(state: StudioState, game: GameId, patch: Partial<GameState>): StudioState {
  return { ...state, games: { ...state.games, [game]: { ...state.games[game], ...patch } } };
}

function pushHistory(g: GameState, next: ParamValues, coalesce: boolean): Partial<GameState> {
  if (sameValues(g.values, next)) return {};
  const past = coalesce && g.past.length > 0 ? g.past : [...g.past, g.values].slice(-HISTORY_LIMIT);
  return { values: next, past, future: [] };
}

let lastCoalesce = { key: "", at: 0 };
function resetCoalesce() {
  lastCoalesce = { key: "", at: 0 };
}

function reducer(state: StudioState, action: Action): StudioState {
  switch (action.type) {
    case "settings":
      return { ...state, settings: action.settings };
    case "switchGame":
      return { ...state, game: action.game };
    case "loadStart":
      return updateGame(state, action.game, { status: "loading", error: null });
    case "loadOk": {
      const g = state.games[action.game];
      // Keep only the user's real edits on top of the fresh disk values, so an
      // outside change to other keys is not silently reverted on the next save.
      let values = action.values;
      if (action.keepStaged) {
        values = { ...action.values };
        for (const p of PARAMETERS) {
          if (g.values[p.key] !== g.saved[p.key]) values[p.key] = g.values[p.key];
        }
      }
      return updateGame(state, action.game, {
        status: "ready",
        error: null,
        saved: action.values,
        values,
        past: action.keepStaged ? g.past : [],
        future: action.keepStaged ? g.future : [],
        configPath: action.configPath,
        mtimeMs: action.mtimeMs,
        externalChangePending: false,
      });
    }
    case "loadFail":
      return updateGame(state, action.game, {
        status: action.missing ? "missing" : "error",
        error: action.error,
        configPath: action.configPath,
      });
    case "paths":
      return updateGame(state, action.game, {
        configPath: action.configPath ?? state.games[action.game].configPath,
        isCustomPath: action.isCustom,
      });
    case "stage": {
      const g = state.games[state.game];
      const next = { ...g.values, ...action.patch };
      return updateGame(state, state.game, pushHistory(g, next, action.coalesce));
    }
    case "replaceStaged": {
      const g = state.games[state.game];
      return updateGame(state, state.game, pushHistory(g, { ...action.values }, false));
    }
    case "undo": {
      const g = state.games[state.game];
      if (g.past.length === 0) return state;
      const prev = g.past[g.past.length - 1];
      return updateGame(state, state.game, {
        values: prev,
        past: g.past.slice(0, -1),
        future: [g.values, ...g.future].slice(0, HISTORY_LIMIT),
      });
    }
    case "undoIf": {
      if (state.game !== action.game) return state;
      if (state.games[action.game].past.length !== action.depth) return state;
      return reducer(state, { type: "undo" });
    }
    case "redo": {
      const g = state.games[state.game];
      if (g.future.length === 0) return state;
      const [next, ...rest] = g.future;
      return updateGame(state, state.game, {
        values: next,
        past: [...g.past, g.values].slice(-HISTORY_LIMIT),
        future: rest,
      });
    }
    case "savingStart":
      return { ...state, saving: true };
    case "savingEnd":
      return { ...state, saving: false };
    case "saved":
      return updateGame(state, action.game, {
        saved: { ...state.games[action.game].saved, ...action.values },
        lastSavedAt: action.at,
        externalChangePending: false,
      });
    case "backups":
      return updateGame(state, action.game, { backups: action.backups });
    case "gameStatus":
      return { ...state, gameStatus: action.status };
    case "externalChange":
      return updateGame(state, action.game, { externalChangePending: true });
    case "dismissExternalChange":
      return updateGame(state, action.game, { externalChangePending: false });
    case "ui":
      return { ...state, ui: { ...state.ui, ...action.patch } };
    default:
      return state;
  }
}

// ─── Context API ──────────────────────────────────────────────────────────────

export interface StudioApi {
  state: StudioState;
  /** Shortcut to the active game's state. */
  current: GameState;
  /** Keys whose staged value differs from disk. */
  unsavedKeys: string[];
  /** Keys whose staged value differs from the game default. */
  modifiedKeys: string[];
  isDirty: boolean;
  canUndo: boolean;
  canRedo: boolean;
  isGameRunning: boolean;

  setValue: (key: string, value: number, opts?: { coalesce?: boolean }) => void;
  /** Returns an undo callback for this exact step, or null if nothing changed. */
  stageMany: (patch: ParamValues) => UndoFn | null;
  resetKey: (key: string) => void;
  revertKey: (key: string) => void;
  discardAll: () => UndoFn | null;
  resetAllToDefaults: () => UndoFn | null;
  undo: () => void;
  redo: () => void;

  /** Writes only the unsaved keys of `game` (default: active game). */
  save: (opts?: { force?: boolean; game?: GameId }) => Promise<IpcSaveConfigResult>;
  reload: (opts?: { quiet?: boolean }) => Promise<boolean>;
  switchGame: (game: GameId) => void;
  keepMineAfterExternalChange: () => void;

  refreshBackups: () => Promise<void>;
  restoreBackup: (path: string, opts?: { force?: boolean; game?: GameId }) => Promise<IpcRestoreBackupResult>;
  deleteBackup: (path: string) => Promise<boolean>;

  pickPath: () => Promise<boolean>;
  clearCustomPath: () => Promise<void>;
  openConfigFolder: () => void;
  launchGame: (game?: GameId) => Promise<void>;

  setTheme: (theme: ThemePreference) => void;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  setUi: (patch: Partial<UiState>) => void;
  focusParam: (key: string) => void;
}

/** Undo callback that only fires if the history is still where it was. */
export type UndoFn = () => void;

const StudioContext = createContext<StudioApi | null>(null);

const api = () => window.api;

export function StudioProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const stateRef = useRef(state);
  stateRef.current = state;

  const current = state.games[state.game];
  const loadSeq = useRef<Record<GameId, number>>({ ets2: 0, ats: 0 });

  // ── Loading ────────────────────────────────────────────────────────────────

  const refreshBackupsFor = useCallback(async (game: GameId) => {
    try {
      const backups = await api().backups.list(game);
      dispatch({ type: "backups", game, backups });
    } catch {
      dispatch({ type: "backups", game, backups: [] });
    }
  }, []);

  const loadGame = useCallback(
    async (game: GameId, keepStaged = false): Promise<boolean> => {
      const seq = ++loadSeq.current[game];
      dispatch({ type: "loadStart", game });
      try {
        const [res, paths] = await Promise.all([api().config.read(game), api().config.getPaths()]);
        if (seq !== loadSeq.current[game]) return false; // a newer load superseded this one
        const p = paths[game];
        dispatch({ type: "paths", game, configPath: p.path, isCustom: p.isCustom });
        if (res.success && res.values) {
          dispatch({
            type: "loadOk",
            game,
            values: res.values,
            configPath: res.configPath ?? p.path,
            mtimeMs: res.mtimeMs ?? null,
            keepStaged,
          });
          void refreshBackupsFor(game);
          return true;
        }
        dispatch({
          type: "loadFail",
          game,
          missing: res.errorCode === "NOT_FOUND",
          error: res.error ?? "Couldn't read config.cfg.",
          configPath: p.path,
        });
        return false;
      } catch (err) {
        if (seq !== loadSeq.current[game]) return false;
        dispatch({
          type: "loadFail",
          game,
          missing: false,
          error: (err as Error).message,
          configPath: null,
        });
        return false;
      }
    },
    [refreshBackupsFor],
  );

  // Boot: settings → last game → load both games, subscribe to events.
  useEffect(() => {
    let disposed = false;
    const unsubs: Array<() => void> = [];

    (async () => {
      try {
        const settings = await api().settings.get();
        if (disposed) return;
        dispatch({ type: "settings", settings });
        dispatch({ type: "switchGame", game: settings.lastGame });
      } catch {
        /* settings are optional */
      }
      void loadGame("ets2");
      void loadGame("ats");
      try {
        const status = await api().game.getStatus();
        if (!disposed) dispatch({ type: "gameStatus", status });
      } catch {
        /* ignore */
      }
    })();

    unsubs.push(api().game.onStatusChange((status) => dispatch({ type: "gameStatus", status })));
    unsubs.push(
      api().watch.onConfigChanged((game) => {
        const g = stateRef.current.games[game];
        const dirty = !sameValues(g.values, g.saved);
        if (dirty) dispatch({ type: "externalChange", game });
        else void loadGame(game);
        window.dispatchEvent(
          new CustomEvent("studio:external-change", { detail: { game, reloaded: !dirty } }),
        );
      }),
    );

    return () => {
      disposed = true;
      unsubs.forEach((u) => u());
    };
  }, [loadGame]);

  // Theme → <html data-theme>
  const theme = state.settings?.theme ?? "system";
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const apply = () => {
      const resolved = theme === "system" ? (mq.matches ? "light" : "dark") : theme;
      document.documentElement.dataset.theme = resolved;
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);

  // ── Derived ────────────────────────────────────────────────────────────────

  const unsavedKeys = useMemo(
    () => PARAMETERS.filter((p) => current.values[p.key] !== current.saved[p.key]).map((p) => p.key),
    [current.values, current.saved],
  );
  const modifiedKeys = useMemo(
    () => PARAMETERS.filter((p) => current.values[p.key] !== p.defaultValue).map((p) => p.key),
    [current.values],
  );

  // ── Mutations ──────────────────────────────────────────────────────────────

  const setValue = useCallback((key: string, value: number, opts?: { coalesce?: boolean }) => {
    const now = Date.now();
    const ck = `${stateRef.current.game}:${key}`;
    const coalesce = !!opts?.coalesce && lastCoalesce.key === ck && now - lastCoalesce.at < 800;
    lastCoalesce = { key: opts?.coalesce ? ck : "", at: now };
    dispatch({ type: "stage", patch: { [key]: value }, coalesce });
  }, []);

  /** Stage a full replacement as one undo step; returns a guarded undo callback. */
  const commitStep = useCallback((next: ParamValues): UndoFn | null => {
    resetCoalesce();
    const { game, games } = stateRef.current;
    const g = games[game];
    if (sameValues(g.values, next)) return null;
    dispatch({ type: "replaceStaged", values: next });
    const depth = Math.min(g.past.length + 1, HISTORY_LIMIT);
    return () => dispatch({ type: "undoIf", game, depth });
  }, []);

  const stageMany = useCallback(
    (patch: ParamValues) => {
      const g = stateRef.current.games[stateRef.current.game];
      return commitStep({ ...g.values, ...patch });
    },
    [commitStep],
  );

  const resetKey = useCallback(
    (key: string) => stageMany({ [key]: DEFAULT_VALUES[key] }),
    [stageMany],
  );

  const revertKey = useCallback((key: string) => {
    const g = stateRef.current.games[stateRef.current.game];
    stageMany({ [key]: g.saved[key] });
  }, [stageMany]);

  const discardAll = useCallback(() => {
    const g = stateRef.current.games[stateRef.current.game];
    return commitStep({ ...g.saved });
  }, [commitStep]);

  const resetAllToDefaults = useCallback(() => commitStep({ ...DEFAULT_VALUES }), [commitStep]);

  const undo = useCallback(() => {
    resetCoalesce();
    dispatch({ type: "undo" });
  }, []);
  const redo = useCallback(() => {
    resetCoalesce();
    dispatch({ type: "redo" });
  }, []);

  // ── File operations ────────────────────────────────────────────────────────

  const save = useCallback(
    async (opts?: { force?: boolean; game?: GameId }): Promise<IpcSaveConfigResult> => {
      const game = opts?.game ?? stateRef.current.game;
      const g = stateRef.current.games[game];
      // Only send what the user changed: keys edited outside the app stay untouched.
      const changed: ParamValues = {};
      for (const key of diffKeys(g.values, g.saved)) changed[key] = g.values[key];
      if (Object.keys(changed).length === 0) return { success: true };
      dispatch({ type: "savingStart" });
      try {
        const res = await api().config.save(game, changed, { force: opts?.force });
        if (res.success) {
          dispatch({ type: "saved", game, values: changed, at: Date.now() });
          void refreshBackupsFor(game);
        }
        return res;
      } catch (err) {
        return { success: false, error: (err as Error).message, errorCode: "WRITE_FAILED" };
      } finally {
        dispatch({ type: "savingEnd" });
      }
    },
    [refreshBackupsFor],
  );

  const reload = useCallback(
    async (_opts?: { quiet?: boolean }) => loadGame(stateRef.current.game),
    [loadGame],
  );

  const switchGame = useCallback((game: GameId) => {
    resetCoalesce();
    dispatch({ type: "switchGame", game });
    void api()
      .settings.set({ lastGame: game })
      .then((s) => dispatch({ type: "settings", settings: s }))
      .catch(() => undefined);
  }, []);

  const keepMineAfterExternalChange = useCallback(() => {
    const game = stateRef.current.game;
    // Refresh `saved` from disk but keep the user's staged values on top.
    void loadGame(game, true);
  }, [loadGame]);

  const refreshBackups = useCallback(
    () => refreshBackupsFor(stateRef.current.game),
    [refreshBackupsFor],
  );

  const restoreBackup = useCallback(
    async (path: string, opts?: { force?: boolean; game?: GameId }) => {
      const game = opts?.game ?? stateRef.current.game;
      try {
        const res = await api().backups.restore(game, path, { force: opts?.force });
        if (res.success) await loadGame(game);
        return res;
      } catch (err) {
        return { success: false, error: (err as Error).message, errorCode: "WRITE_FAILED" as const };
      }
    },
    [loadGame],
  );

  const deleteBackup = useCallback(
    async (path: string) => {
      try {
        const res = await api().backups.delete(path);
        await refreshBackupsFor(stateRef.current.game);
        return res.success;
      } catch {
        return false;
      }
    },
    [refreshBackupsFor],
  );

  const pickPath = useCallback(async () => {
    const game = stateRef.current.game;
    const res = await api().config.pickPath(game);
    if (res.success) await loadGame(game);
    return res.success;
  }, [loadGame]);

  const clearCustomPath = useCallback(async () => {
    const game = stateRef.current.game;
    await api().config.clearCustomPath(game);
    await loadGame(game);
  }, [loadGame]);

  const openConfigFolder = useCallback(() => {
    const path = stateRef.current.games[stateRef.current.game].configPath;
    if (path) void api().system.openPath(path);
  }, []);

  const launchGame = useCallback(async (game?: GameId) => {
    await api().game.launch(game ?? stateRef.current.game);
  }, []);

  const setTheme = useCallback((t: ThemePreference) => {
    const s = stateRef.current.settings;
    if (s) dispatch({ type: "settings", settings: { ...s, theme: t } });
    void api()
      .settings.set({ theme: t })
      .then((next) => dispatch({ type: "settings", settings: next }))
      .catch(() => undefined);
  }, []);

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    const s = stateRef.current.settings;
    if (s) dispatch({ type: "settings", settings: { ...s, ...patch } });
    try {
      const next = await api().settings.set(patch);
      dispatch({ type: "settings", settings: next });
    } catch {
      /* keep optimistic value */
    }
  }, []);

  const setUi = useCallback((patch: Partial<UiState>) => dispatch({ type: "ui", patch }), []);

  const focusParam = useCallback((key: string) => {
    dispatch({
      type: "ui",
      patch: { filter: "all", query: "", paletteOpen: false, focusRequest: { key, nonce: Date.now() } },
    });
  }, []);

  const value: StudioApi = {
    state,
    current,
    unsavedKeys,
    modifiedKeys,
    isDirty: unsavedKeys.length > 0,
    canUndo: current.past.length > 0,
    canRedo: current.future.length > 0,
    isGameRunning: state.gameStatus[state.game]?.running ?? false,
    setValue,
    stageMany,
    resetKey,
    revertKey,
    discardAll,
    resetAllToDefaults,
    undo,
    redo,
    save,
    reload,
    switchGame,
    keepMineAfterExternalChange,
    refreshBackups,
    restoreBackup,
    deleteBackup,
    pickPath,
    clearCustomPath,
    openConfigFolder,
    launchGame,
    setTheme,
    updateSettings,
    setUi,
    focusParam,
  };

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio(): StudioApi {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error("useStudio must be used inside <StudioProvider>");
  return ctx;
}

/** Count of params whose value in `values` differs from `against`. */
export function diffKeys(values: ParamValues, against: ParamValues): string[] {
  return PARAMETERS.filter((p) => values[p.key] !== against[p.key]).map((p) => p.key);
}

/** Format a value for display, using the param's unit and decimals. */
export function formatValue(key: string, value: number | undefined): string {
  const p = PARAMETERS.find((x) => x.key === key);
  if (value === undefined || Number.isNaN(value)) return "—";
  if (p?.type === "toggle") return value ? "On" : "Off";
  if (p?.type === "select") {
    const opt = p.options?.find((o) => o.value === value);
    if (opt) return opt.label;
  }
  const decimals = p?.step !== undefined && p.step < 1 ? Math.min(2, String(p.step).split(".")[1]?.length ?? 1) : 0;
  const num = value.toFixed(decimals);
  return p?.unit ? `${num}${p.unit === "×" || p.unit === "%" ? "" : " "}${p.unit}` : num;
}
