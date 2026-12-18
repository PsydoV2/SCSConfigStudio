import { contextBridge } from "electron";
import { api } from "./api";

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld("api", api);
  } catch (err) {
    console.error("[preload] Failed to expose API:", err);
  }
} else {
  // @ts-ignore (non-isolated fallback)
  window.api = api;
}
