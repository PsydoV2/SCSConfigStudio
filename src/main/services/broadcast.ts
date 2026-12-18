import { BrowserWindow } from "electron";
import type { IpcChannel } from "../ipc/channels";

/** Sends an event to every live renderer. */
export function broadcast(channel: IpcChannel, ...args: unknown[]): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed() && !win.webContents.isDestroyed()) {
      win.webContents.send(channel, ...args);
    }
  }
}
