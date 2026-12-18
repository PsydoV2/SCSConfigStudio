import { BrowserWindow, ipcMain, type IpcMainEvent, type IpcMainInvokeEvent } from "electron";
import { IPC } from "./channels";
import { zoomWindow } from "../services/zoomService";
import type { ZoomCommand } from "../../shared/types";

function isZoomCommand(v: unknown): v is ZoomCommand {
  return v === "in" || v === "out" || v === "reset" || (typeof v === "number" && Number.isFinite(v));
}

function winOf(e: IpcMainEvent | IpcMainInvokeEvent): BrowserWindow | null {
  return BrowserWindow.fromWebContents(e.sender);
}

export function registerWindowHandlers(): void {
  ipcMain.on(IPC.WINDOW_MINIMIZE, (e) => winOf(e)?.minimize());

  ipcMain.on(IPC.WINDOW_MAXIMIZE, (e) => {
    const win = winOf(e);
    if (!win) return;
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
  });

  // close() goes through the window's "close" handler, which hides to tray if enabled.
  ipcMain.on(IPC.WINDOW_CLOSE, (e) => winOf(e)?.close());

  ipcMain.handle(IPC.WINDOW_IS_MAXIMIZED, (e): boolean => winOf(e)?.isMaximized() ?? false);

  ipcMain.handle(IPC.WINDOW_GET_ZOOM, (e): number => e.sender.getZoomFactor());

  ipcMain.handle(IPC.WINDOW_ZOOM, (e, cmd: unknown): number => {
    const win = winOf(e);
    if (!win || !isZoomCommand(cmd)) return e.sender.getZoomFactor();
    return zoomWindow(win, cmd);
  });
}

/** Forwards maximize/unmaximize events of `win` to its renderer. */
export function attachMaximizeEvents(win: BrowserWindow): void {
  const send = (): void => {
    if (!win.isDestroyed()) win.webContents.send(IPC.WINDOW_MAXIMIZED_CHANGED, win.isMaximized());
  };
  win.on("maximize", send);
  win.on("unmaximize", send);
  win.on("enter-full-screen", send);
  win.on("leave-full-screen", send);
}
