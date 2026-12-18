import { app, shell, BrowserWindow, Tray, Menu, nativeImage } from "electron";
import path, { join } from "path";
import { fileURLToPath } from "url";
import { electronApp, optimizer, is } from "@electron-toolkit/utils";
import icon from "../../resources/icon.png?asset";
import trayIconPath from "../../resources/favicon.ico?asset";
import { attachZoom } from "./services/zoomService";
import { registerAllIpcHandlers } from "./ipc";
import { attachMaximizeEvents } from "./ipc/windowHandlers";
import { isAllowedExternalUrl } from "./ipc/systemHandlers";
import { applyTheme, getSettings } from "./services/settingsService";
import { launchGame, startGamePolling, stopGamePolling } from "./services/gameService";
import { startConfigWatch, stopConfigWatch } from "./services/watchService";

/** True if `url` points at the app's own renderer (dev server origin or the bundled index.html). */
function isAppUrl(url: string, devUrl: string | undefined, indexHtml: string): boolean {
  let target: URL;
  try {
    target = new URL(url);
  } catch {
    return false;
  }
  if (devUrl) {
    try {
      return target.origin === new URL(devUrl).origin;
    } catch {
      return false;
    }
  }
  if (target.protocol !== "file:") return false;
  try {
    return path.resolve(fileURLToPath(target)).toLowerCase() === path.resolve(indexHtml).toLowerCase();
  } catch {
    return false;
  }
}

// ── Single-instance lock ──────────────────────────────────────────────────────
// Must be called before app.whenReady(). If the lock is not available, another
// instance is already running — quit this one immediately.
const gotLock = app.requestSingleInstanceLock();

if (!gotLock) {
  app.quit();
} else {
  let mainWindow: BrowserWindow | null = null;
  let tray: Tray | null = null;

  // Flip this flag before calling app.quit() so the close-event handler
  // knows to allow the window to actually close instead of hiding it.
  let isQuitting = false;

  function showWindow(): void {
    if (!mainWindow || mainWindow.isDestroyed()) {
      createWindow();
      return;
    }
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }

  function quitApp(): void {
    isQuitting = true;
    app.quit();
  }

  // Fires on the *first* instance when a second one tries to start.
  app.on("second-instance", () => showWindow());

  // ── Window creation ───────────────────────────────────────────────────────

  function createWindow(): void {
    const win = new BrowserWindow({
      width: 1180,
      height: 760,
      minWidth: 900,
      minHeight: 600,
      show: false,
      frame: false,
      backgroundColor: "#0f1214",
      autoHideMenuBar: true,
      icon,
      webPreferences: {
        preload: join(__dirname, "../preload/index.js"),
        sandbox: false,
      },
    });
    mainWindow = win;

    win.on("ready-to-show", () => win.show());
    attachMaximizeEvents(win);
    attachZoom(win);

    // Hide to tray on close (if enabled) unless we are actually quitting.
    win.on("close", (e) => {
      if (!isQuitting && getSettings().closeToTray) {
        e.preventDefault();
        win.hide();
      }
    });

    win.on("closed", () => {
      if (mainWindow === win) mainWindow = null;
      if (!getSettings().closeToTray) quitApp();
    });

    win.webContents.setWindowOpenHandler(({ url }) => {
      if (isAllowedExternalUrl(url)) void shell.openExternal(url);
      return { action: "deny" };
    });

    const devUrl = is.dev ? process.env["ELECTRON_RENDERER_URL"] : undefined;
    const indexHtml = join(__dirname, "../renderer/index.html");

    // Never let the window navigate away from the app itself.
    const blockForeignNavigation = (e: Electron.Event, url: string): void => {
      if (!isAppUrl(url, devUrl, indexHtml)) e.preventDefault();
    };
    win.webContents.on("will-navigate", blockForeignNavigation);
    win.webContents.on("will-redirect", blockForeignNavigation);

    if (devUrl) {
      void win.loadURL(devUrl);
    } else {
      void win.loadFile(indexHtml);
    }
  }

  // ── Tray creation ─────────────────────────────────────────────────────────

  function createTray(): void {
    // ICO on Windows (multi-resolution, sharp at 16px), PNG elsewhere.
    const img =
      process.platform === "win32"
        ? nativeImage.createFromPath(trayIconPath)
        : nativeImage.createFromPath(icon).resize({ width: 16, height: 16 });

    tray = new Tray(img);
    tray.setToolTip("SCS Config Studio");
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: "Open", click: () => showWindow() },
        { label: "Launch Euro Truck Simulator 2", click: () => void launchGame("ets2") },
        { label: "Launch American Truck Simulator", click: () => void launchGame("ats") },
        { type: "separator" },
        { label: "Quit", click: () => quitApp() },
      ])
    );
    tray.on("click", () => showWindow());
    tray.on("double-click", () => showWindow());
  }

  // ── App lifecycle ─────────────────────────────────────────────────────────

  void app.whenReady().then(() => {
    electronApp.setAppUserModelId("com.psydo.scsconfigstudio");

    app.on("browser-window-created", (_, window) => {
      optimizer.watchWindowShortcuts(window);
    });

    applyTheme(getSettings().theme);
    registerAllIpcHandlers();
    createWindow();
    createTray();
    startGamePolling();
    startConfigWatch();

    // macOS: clicking the dock icon should restore the window.
    app.on("activate", () => showWindow());
  });

  // Do NOT quit when all windows are hidden — the tray keeps the app alive.
  app.on("window-all-closed", () => {
    if (!getSettings().closeToTray) quitApp();
  });

  app.on("before-quit", () => {
    isQuitting = true;
    stopGamePolling();
    stopConfigWatch();
    tray?.destroy();
    tray = null;
  });
}
