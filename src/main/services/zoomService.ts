/**
 * UI zoom: Ctrl +/-/0, Ctrl + mouse wheel and the renderer's zoom controls.
 * Owned by main so shortcuts work everywhere (also inside text inputs), the
 * level survives restarts (settings.zoom) and the renderer is told about changes.
 */
import type { BrowserWindow } from "electron";
import type { ZoomCommand } from "../../shared/types";
import { IPC } from "../ipc/channels";
import { getSettings, updateSettings } from "./settingsService";

export const ZOOM_LEVELS = [0.8, 0.9, 1, 1.1, 1.25, 1.4, 1.5, 1.75, 2] as const;
export const ZOOM_MIN = ZOOM_LEVELS[0];
export const ZOOM_MAX = ZOOM_LEVELS[ZOOM_LEVELS.length - 1];

export function clampZoom(f: number): number {
  if (!Number.isFinite(f)) return 1;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(f * 100) / 100));
}

function nextLevel(current: number, dir: 1 | -1): number {
  if (dir > 0) return ZOOM_LEVELS.find((l) => l > current + 0.001) ?? ZOOM_MAX;
  return [...ZOOM_LEVELS].reverse().find((l) => l < current - 0.001) ?? ZOOM_MIN;
}

export function resolveZoom(current: number, cmd: ZoomCommand): number {
  if (cmd === "in") return nextLevel(current, 1);
  if (cmd === "out") return nextLevel(current, -1);
  if (cmd === "reset") return 1;
  return clampZoom(cmd);
}

export function applyZoom(win: BrowserWindow, factor: number, persist = true): number {
  const f = clampZoom(factor);
  if (win.isDestroyed()) return f;
  win.webContents.setZoomFactor(f);
  if (persist && getSettings().zoom !== f) updateSettings({ zoom: f });
  win.webContents.send(IPC.WINDOW_ZOOM_CHANGED, f);
  return f;
}

export function zoomWindow(win: BrowserWindow, cmd: ZoomCommand): number {
  return applyZoom(win, resolveZoom(win.webContents.getZoomFactor(), cmd));
}

/** Restores the saved level on every load and wires keyboard + wheel zoom. */
export function attachZoom(win: BrowserWindow): void {
  const wc = win.webContents;

  wc.on("did-finish-load", () => {
    void wc.setVisualZoomLevelLimits(1, 1); // no touchpad pinch-zoom; we use our own steps
    applyZoom(win, getSettings().zoom, false);
  });

  // Keyboard: Ctrl + "+"/"=" / numpad add, Ctrl + "-" / numpad subtract, Ctrl + 0.
  wc.on("before-input-event", (e, input) => {
    if (input.type !== "keyDown" || !(input.control || input.meta) || input.alt) return;
    const k = input.key;
    const code = input.code;
    let cmd: ZoomCommand | null = null;
    if (k === "+" || k === "=" || code === "NumpadAdd") cmd = "in";
    else if (k === "-" || k === "_" || code === "NumpadSubtract") cmd = "out";
    else if (k === "0" || code === "Numpad0") cmd = "reset";
    if (!cmd) return;
    e.preventDefault();
    zoomWindow(win, cmd);
  });

  // Ctrl + mouse wheel.
  wc.on("zoom-changed", (_e, direction) => {
    zoomWindow(win, direction === "in" ? "in" : "out");
  });
}
