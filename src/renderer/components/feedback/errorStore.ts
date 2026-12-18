/**
 * Persistent error from the last failed save/restore. Lives at module level so
 * every useSaveFlow instance and the BannerStack share it without a provider.
 */
import { useSyncExternalStore } from "react";
import type { GameId } from "../../../shared/types";

export interface LastError {
  game: GameId;
  message: string;
  /** What "Try again" re-runs; null = no retry offered. */
  retry: "save" | null;
}

let lastError: LastError | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function setLastError(next: LastError | null): void {
  if (next === lastError) return;
  lastError = next;
  emit();
}

export function clearLastError(game?: GameId): void {
  if (!lastError) return;
  if (game && lastError.game !== game) return;
  setLastError(null);
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

function getSnapshot() {
  return lastError;
}

export function useLastError(): LastError | null {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
