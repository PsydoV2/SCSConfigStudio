import { useEffect, useState } from "react";

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

/** Current time, refreshed every `intervalMs`. */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function useAppVersion(): string | null {
  const [version, setVersion] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    window.api.system
      .getAppVersion()
      .then((v) => alive && setVersion(v))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return version;
}

export const ZOOM_MIN = 0.8;
export const ZOOM_MAX = 2;

/** Live UI zoom factor (see lib/api.ts: Ctrl +/-/0, Ctrl + wheel, or `zoom()`). */
export function useZoom(): { factor: number; zoom: (cmd: "in" | "out" | "reset") => void } {
  const [factor, setFactor] = useState(1);
  useEffect(() => {
    let alive = true;
    window.api.window
      .getZoom()
      .then((f) => alive && setFactor(f))
      .catch(() => undefined);
    const off = window.api.window.onZoomChange(setFactor);
    return () => {
      alive = false;
      off();
    };
  }, []);
  const zoom = (cmd: "in" | "out" | "reset") => {
    void window.api.window.zoom(cmd).then(setFactor).catch(() => undefined);
  };
  return { factor, zoom };
}

export function zoomPercent(f: number): string {
  return `${Math.round(f * 100)} %`;
}
