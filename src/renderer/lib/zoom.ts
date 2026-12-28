import type { ZoomCommand } from "../../shared/types";

const LEVELS = [0.8, 0.9, 1, 1.1, 1.25, 1.4, 1.5, 1.75, 2];

/** The factor after `cmd`. Rust clamps exact factors to 0.8–2. */
export function resolveZoom(current: number, cmd: ZoomCommand): number {
  if (cmd === "in") return LEVELS.find((l) => l > current + 0.001) ?? 2;
  if (cmd === "out") return LEVELS.findLast((l) => l < current - 0.001) ?? 0.8;
  if (cmd === "reset") return 1;
  return cmd;
}

type Key = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey">;

/** Ctrl + "+"/"=", Ctrl + "-" and Ctrl + 0, also on the number pad. */
export function zoomCommandForKey({ key, code, ctrlKey, metaKey, altKey }: Key): "in" | "out" | "reset" | null {
  if (!(ctrlKey || metaKey) || altKey) return null;
  if (key === "+" || key === "=" || code === "NumpadAdd") return "in";
  if (key === "-" || key === "_" || code === "NumpadSubtract") return "out";
  if (key === "0" || code === "Numpad0") return "reset";
  return null;
}
