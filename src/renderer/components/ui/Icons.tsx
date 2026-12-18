/**
 * Icon set — 24×24 grid, 1.75 stroke, round caps. Use <Icon name="…" />.
 * Add new glyphs to PATHS; keep them simple enough to read at 14px.
 */
import type { CSSProperties } from "react";

const PATHS = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.35-4.35",
  x: "M18 6 6 18M6 6l12 12",
  check: "M20 6 9 17l-5-5",
  chevronDown: "m6 9 6 6 6-6",
  chevronRight: "m9 6 6 6-6 6",
  undo: "M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  redo: "m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13",
  reset: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5",
  refresh: "M21 12a9 9 0 0 1-15.5 6.2L3 16m18-8-2.5-2.2A9 9 0 0 0 3 12M3 21v-5h5M21 3v5h-5",
  save: "M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7 3v5h8M7 21v-7h10v7",
  folder: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  file: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  paste: "M9 4h6v3H9zM8 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  play: "M7 4v16l13-8z",
  alert: "M12 3 2 20h20zM12 10v4M12 17.5v.01",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7.5v.01",
  history: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2",
  layers: "m12 3 9 5-9 5-9-5zM3 13l9 5 9-5",
  sliders: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4",
  command: "M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3z",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  moon: "M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z",
  panelRight: "M3 5h18v14H3zM15 5v14",
  external: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  zoomIn: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.35-4.35M11 8v6M8 11h6",
  zoomOut: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.35-4.35M8 11h6",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  // Category glyphs
  traffic: "M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 7.5v.01M12 12v.01M12 16.5v.01",
  graphics: "M3 5h18v12H3zM8 21h8M12 17v4",
  mirror: "M7 3h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 16v5M9 21h6M8 12l3-3M10 13l5-5",
  vr: "M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-4l-2-3h-2l-2 3H5a2 2 0 0 1-2-2zM8 11.5v.01M16 11.5v.01",
  terminal: "M4 5h16v14H4zM8 10l3 2-3 2M13 15h3",
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z",
  truck: "M2 6h12v10H2zM14 9h4l4 4v3h-8M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  gauge: "M12 14l4-4M4 18a9 9 0 1 1 16 0",
  wrench: "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.4 2.4-2.6-.6-.6-2.6z",
  map: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14",
} as const;

export type IconName = keyof typeof PATHS;

interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
  strokeWidth?: number;
  title?: string;
}

export function Icon({ name, size = 16, className, style, strokeWidth = 1.75, title }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
    >
      {title && <title>{title}</title>}
      <path d={PATHS[name]} />
    </svg>
  );
}

/**
 * Brand mark: segmented amber gauge arc + needle, hinted for small sizes
 * (mirrors docs/brand/logo/mark-32.svg). `plate` draws the dark app-icon base.
 */
export function BrandMark({ size = 20, plate = false }: { size?: number; plate?: boolean }) {
  const fg = plate ? "#E6EDF2" : "currentColor";
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      {plate && <rect x="1" y="1" width="30" height="30" rx="7" fill="#0C1013" stroke="#2A343C" />}
      <path
        fill="#FFB000"
        d="M5.6 25A12 12 0 0 1 4.8 14.7L8.5 16.1A8 8 0 0 0 9.1 23ZM5.9 12.5A12 12 0 0 1 14.7 7.1L15.2 11A8 8 0 0 0 9.3 14.6ZM17.3 7.1A12 12 0 0 1 26.1 12.5L22.7 14.6A8 8 0 0 0 16.8 11Z"
      />
      <path
        fill={plate ? "#3A4650" : "currentColor"}
        fillOpacity={plate ? 1 : 0.35}
        d="M27.2 14.7A12 12 0 0 1 26.4 25L22.9 23A8 8 0 0 0 23.5 16.1Z"
      />
      <path fill={fg} d="M17 20.9L25.8 15.1L24.9 13.3L15 17.1Z" />
      <circle cx="16" cy="19" r="3" fill={fg} />
    </svg>
  );
}
