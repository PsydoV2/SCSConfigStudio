/**
 * IPC channel names shared by main and preload.
 * This module must stay free of Electron/Node imports so the preload bundle
 * does not pull in main-process code.
 */
export const IPC = {
  CONFIG_READ: "config:read",
  CONFIG_SAVE: "config:save",
  CONFIG_DETECT_PATH: "config:detectPath",
  CONFIG_PICK_PATH: "config:pickPath",
  CONFIG_CLEAR_CUSTOM_PATH: "config:clearCustomPath",
  CONFIG_GET_PATHS: "config:getPaths",

  BACKUPS_LIST: "backups:list",
  BACKUPS_RESTORE: "backups:restore",
  BACKUPS_DELETE: "backups:delete",

  GAME_GET_STATUS: "game:getStatus",
  GAME_LAUNCH: "game:launch",
  /** main → renderer */
  GAME_STATUS_CHANGED: "game:statusChanged",

  /** main → renderer */
  WATCH_CONFIG_CHANGED: "watch:configChanged",

  SYSTEM_GET_INFO: "system:getInfo",
  SYSTEM_OPEN_PATH: "system:openPath",
  SYSTEM_OPEN_EXTERNAL: "system:openExternal",
  SYSTEM_GET_APP_VERSION: "system:getAppVersion",

  WINDOW_MINIMIZE: "window:minimize",
  WINDOW_MAXIMIZE: "window:maximize",
  WINDOW_CLOSE: "window:close",
  WINDOW_IS_MAXIMIZED: "window:isMaximized",
  /** main → renderer */
  WINDOW_MAXIMIZED_CHANGED: "window:maximizedChanged",
  WINDOW_GET_ZOOM: "window:getZoom",
  WINDOW_ZOOM: "window:zoom",
  WINDOW_ZOOM_CHANGED: "window:zoomChanged",

  SETTINGS_GET: "settings:get",
  SETTINGS_SET: "settings:set",
} as const;

export type IpcChannel = (typeof IPC)[keyof typeof IPC];
