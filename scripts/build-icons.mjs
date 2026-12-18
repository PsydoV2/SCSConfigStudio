// Regenerates every raster brand asset from the SVG sources in docs/brand/logo.
//
//   node scripts/build-icons.mjs      (or: npm run icons)
//
// Sources (edit these, then re-run):
//   docs/brand/logo/mark.svg          master, used for >= 48 px
//   docs/brand/logo/mark-32.svg       hinted, used for 25–40 px
//   docs/brand/logo/mark-24.svg       hinted, used for 17–24 px
//   docs/brand/logo/mark-16.svg       hinted, used for <= 16 px
//   docs/brand/logo/mark-mono-*.svg   single-colour glyphs
//
// All text is converted to outlines from the bundled @fontsource WOFF files,
// so output never depends on fonts installed on the build machine.

import { mkdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import pngToIco from "png-to-ico";
import png2icons from "png2icons";
import { loadFont } from "./lib/font-outline.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const p = (...s) => join(ROOT, ...s);
const LOGO = p("docs/brand/logo");

// ---------------------------------------------------------------- tokens
const C = {
  bg: "#0C1013",
  surface: "#12171B",
  raised: "#181E23",
  line: "#232B31",
  lineStrong: "#334049",
  text: "#E6EDF2",
  text2: "#9AA7B1",
  text3: "#66737D",
  amber: "#FFB000",
  teal: "#2BD4C4",
};

// ---------------------------------------------------------------- fonts
const FONT_DIR = p("node_modules/@fontsource");
const fonts = {
  cond600: loadFont(join(FONT_DIR, "barlow-condensed/files/barlow-condensed-latin-600-normal.woff")),
  cond500: loadFont(join(FONT_DIR, "barlow-condensed/files/barlow-condensed-latin-500-normal.woff")),
  ui400: loadFont(join(FONT_DIR, "barlow/files/barlow-latin-400-normal.woff")),
  ui500: loadFont(join(FONT_DIR, "barlow/files/barlow-latin-500-normal.woff")),
  mono400: loadFont(join(FONT_DIR, "jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff")),
};
/** Outlined text as an SVG <path>. */
function text(font, str, { x, y, size, fill, letterSpacing = 0, anchor = "start" }) {
  const w = font.measure(str, { size, letterSpacing });
  const ox = anchor === "end" ? x - w : anchor === "middle" ? x - w / 2 : x;
  const { d } = font.layout(str, { x: ox, y, size, letterSpacing });
  return `<path fill="${fill}" d="${d}"/>`;
}

// ---------------------------------------------------------------- sources
const src = {
  master: readFileSync(join(LOGO, "mark.svg"), "utf8"),
  s32: readFileSync(join(LOGO, "mark-32.svg"), "utf8"),
  s24: readFileSync(join(LOGO, "mark-24.svg"), "utf8"),
  s16: readFileSync(join(LOGO, "mark-16.svg"), "utf8"),
  monoLight: readFileSync(join(LOGO, "mark-mono-light.svg"), "utf8"),
  monoDark: readFileSync(join(LOGO, "mark-mono-dark.svg"), "utf8"),
};
function markFor(size) {
  if (size <= 16) return src.s16;
  if (size <= 24) return src.s24;
  if (size <= 40) return src.s32;
  return src.master;
}
/** Inner markup + viewBox of an SVG file, for nesting inside a composition. */
function inner(svg) {
  const vb = svg.match(/viewBox="([^"]+)"/)[1];
  const body = svg
    .replace(/^[\s\S]*?<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "")
    .replace(/<title>[\s\S]*?<\/title>/, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  return { vb, body };
}
let uid = 0;
/** Place an SVG source at (x, y) with size s, inside another SVG. Ids are namespaced. */
function place(svg, x, y, s) {
  const { vb, body } = inner(svg);
  const ns = `m${uid++}`;
  const scoped = body.replace(/id="([^"]+)"/g, `id="${ns}-$1"`).replace(/url\(#([^)]+)\)/g, `url(#${ns}-$1)`);
  return `<svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="${vb}">${scoped}</svg>`;
}
/** A hinted mark turned into a single-colour glyph (plate removed). */
function monoize(svg, color) {
  return svg
    .replace(/<rect[^>]*\/>/g, "")
    .replace(/fill="#3A4650"/g, `fill="${color}" fill-opacity=".4"`)
    .replace(/fill="#[0-9A-Fa-f]{6}"/g, (m) => (m.includes("fill-opacity") ? m : `fill="${color}"`))
    .replace(/stroke="#[0-9A-Fa-f]{6}"/g, `stroke="${color}"`);
}

// ---------------------------------------------------------------- render
function renderPng(svg, width) {
  return new Resvg(svg, { fitTo: { mode: "width", value: width }, font: { loadSystemFonts: false } })
    .render()
    .asPng();
}
const renderMark = (size) => renderPng(markFor(size), size);

function write(rel, buf) {
  const file = p(rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, buf);
  outputs.push(rel);
}
const outputs = [];

/** 24-bit BMP (BITMAPINFOHEADER, bottom-up, no alpha) — what NSIS expects. */
async function toBmp(pngBuf, bg) {
  const { data, info } = await sharp(pngBuf).flatten({ background: bg }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const rowSize = Math.ceil((w * 3) / 4) * 4;
  const pixelBytes = rowSize * h;
  const out = Buffer.alloc(54 + pixelBytes);
  out.write("BM", 0, "latin1");
  out.writeUInt32LE(54 + pixelBytes, 2);
  out.writeUInt32LE(54, 10);
  out.writeUInt32LE(40, 14);
  out.writeInt32LE(w, 18);
  out.writeInt32LE(h, 22); // positive = bottom-up
  out.writeUInt16LE(1, 26);
  out.writeUInt16LE(24, 28);
  out.writeUInt32LE(0, 30);
  out.writeUInt32LE(pixelBytes, 34);
  out.writeInt32LE(2835, 38);
  out.writeInt32LE(2835, 42);
  for (let y = 0; y < h; y++) {
    const dst = 54 + (h - 1 - y) * rowSize;
    for (let x = 0; x < w; x++) {
      const s = (y * w + x) * 3;
      out[dst + x * 3] = data[s + 2];
      out[dst + x * 3 + 1] = data[s + 1];
      out[dst + x * 3 + 2] = data[s];
    }
  }
  return out;
}

// ---------------------------------------------------------------- contour lines
// Deterministic "topographic" contour field: nested closed curves around a few
// centres, perturbed by low-frequency sines. Smoothed with Catmull-Rom.
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function contourPaths({ centres, levels, step, base, seed = 7, samples = 160 }) {
  const r = rng(seed);
  const paths = [];
  for (const [cx, cy, scale = 1] of centres) {
    const harmonics = Array.from({ length: 4 }, (_, i) => ({ f: i + 2, a: 0.05 + r() * 0.07, ph: r() * Math.PI * 2, drift: (r() - 0.5) * 0.5 }));
    for (let k = 0; k < levels; k++) {
      const R = (base + k * step) * scale;
      const pts = [];
      for (let i = 0; i < samples; i++) {
        const t = (i / samples) * Math.PI * 2;
        let m = 1;
        for (const h of harmonics) m += h.a * Math.sin(h.f * t + h.ph + k * h.drift);
        pts.push([cx + Math.cos(t) * R * m * 1.35, cy + Math.sin(t) * R * m * 0.8]);
      }
      let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      for (let i = 0; i < samples; i++) {
        const p0 = pts[(i - 1 + samples) % samples], p1 = pts[i], p2 = pts[(i + 1) % samples], p3 = pts[(i + 2) % samples];
        const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
        const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
        d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
      }
      paths.push({ d: d + "Z", k });
    }
  }
  return paths;
}
function contourLayer(opts, { stroke, width, opacity, clip }) {
  const id = `clip${uid++}`;
  const lines = contourPaths(opts)
    .map(({ d, k }) => `<path d="${d}" stroke-opacity="${(opacity * (k % 5 === 0 ? 1.6 : 1)).toFixed(3)}"/>`)
    .join("");
  return `<defs><clipPath id="${id}"><rect x="${clip[0]}" y="${clip[1]}" width="${clip[2]}" height="${clip[3]}"/></clipPath></defs>
  <g clip-path="url(#${id})" fill="none" stroke="${stroke}" stroke-width="${width}">${lines}</g>`;
}

// ---------------------------------------------------------------- wordmark
const NAME = "SCS Config Studio";
function wordmarkSvg({ markSize = 96, color = C.text } = {}) {
  const size = markSize * 0.62;
  const f = fonts.cond600;
  const gap = markSize * 0.3;
  const w = f.measure(NAME, { size, letterSpacing: 0.005 });
  const total = Math.ceil(markSize + gap + w + 2);
  // optical centring: cap height centred on the plate
  const baseline = markSize / 2 + (f.capHeight / f.unitsPerEm) * size / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="${markSize}" viewBox="0 0 ${total} ${markSize}">
  <title>${NAME}</title>
  ${place(src.master, 0, 0, markSize)}
  ${text(f, NAME, { x: markSize + gap, y: baseline, size, fill: color, letterSpacing: 0.005 })}
</svg>
`;
}

// ---------------------------------------------------------------- compositions
function installerSidebar() {
  const W = 164, H = 314;
  const mark = 52;
  const f = fonts.cond600;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  ${contourLayer(
    { centres: [[150, 330, 1], [10, 372, 0.7]], levels: 16, step: 9, base: 10, seed: 11 },
    { stroke: C.text, width: 0.8, opacity: 0.07, clip: [0, 150, W, H - 150] },
  )}
  ${place(src.master, 18, 28, mark)}
  ${text(f, "SCS Config", { x: 22, y: 116, size: 25, fill: C.text })}
  ${text(f, "Studio", { x: 22, y: 140, size: 25, fill: C.text })}
  ${text(fonts.ui400, "Unofficial config editor", { x: 22, y: 166, size: 10.5, fill: C.text2 })}
  ${text(fonts.ui400, "for ETS2 & ATS", { x: 22, y: 180, size: 10.5, fill: C.text2 })}
</svg>`;
}
function installerHeader() {
  // NSIS draws this at the right of a white header bar, so keep it white.
  const W = 150, H = 57, m = 40;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#FFFFFF"/>
  ${place(markFor(m), W - m - 10, (H - m) / 2, m)}
</svg>`;
}

function banner() {
  const W = 1280, H = 320;
  const mark = 136;
  const f = fonts.cond600;
  const x0 = 96;
  const tx = x0 + mark + 40;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  ${contourLayer(
    { centres: [[1120, 250, 1], [860, 420, 0.8]], levels: 22, step: 15, base: 12, seed: 4 },
    { stroke: C.text, width: 1, opacity: 0.06, clip: [640, 0, W - 640, H] },
  )}
  ${place(src.master, x0, (H - mark) / 2, mark)}
  ${text(f, NAME, { x: tx, y: 166, size: 80, fill: C.text })}
  ${text(fonts.ui400, "Tune what the game menu hides", { x: tx + 2, y: 214, size: 28, fill: C.text2 })}
  <rect x="0" y="${H - 1}" width="${W}" height="1" fill="${C.line}"/>
</svg>`;
}

/** One settings row as the app draws it: marker, label/hint/key, gauge, readout. */
function gaugeRow({ x, y, w, label, hint, key, lit, segs = 20, def, rec, readout, marker }) {
  const g = [];
  g.push(`<rect x="${x}" y="${y}" width="${w}" height="132" fill="${C.surface}"/>`);
  g.push(`<rect x="${x}" y="${y}" width="${w}" height="1" fill="${C.line}"/>`);
  g.push(`<rect x="${x}" y="${y + 131}" width="${w}" height="1" fill="${C.line}"/>`);
  g.push(`<rect x="${x}" y="${y}" width="5" height="132" fill="${marker}"/>`);
  g.push(text(fonts.ui500, label, { x: x + 40, y: y + 50, size: 27, fill: C.text }));
  g.push(text(fonts.ui400, hint, { x: x + 40, y: y + 82, size: 19, fill: C.text2 }));
  g.push(text(fonts.mono400, key, { x: x + 40, y: y + 110, size: 16, fill: C.text3 }));
  // gauge
  const gx = x + w - 560, gy = y + 52, gw = 380, gh = 28, gap = 4;
  const sw = (gw - gap * (segs - 1)) / segs;
  for (let i = 0; i < segs; i++) {
    const sx = gx + i * (sw + gap);
    g.push(`<rect x="${sx.toFixed(1)}" y="${gy}" width="${sw.toFixed(1)}" height="${gh}" rx="3" fill="${i < lit ? C.amber : C.lineStrong}"/>`);
  }
  const notch = (i, color) => {
    const nx = gx + i * (sw + gap) - gap / 2;
    return `<rect x="${(nx - 1.5).toFixed(1)}" y="${gy + gh + 8}" width="3" height="12" rx="1.5" fill="${color}"/>`;
  };
  g.push(notch(def, C.text));
  g.push(notch(rec, C.teal));
  g.push(text(fonts.cond600, readout, { x: x + w - 40, y: gy + gh, size: 52, fill: C.text, anchor: "end" }));
  return g.join("\n  ");
}

function socialPreview() {
  const W = 1280, H = 640;
  const mark = 120;
  const f = fonts.cond600;
  const x0 = 96;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  ${contourLayer(
    { centres: [[1080, 120, 1], [760, -60, 0.8]], levels: 24, step: 15, base: 12, seed: 9 },
    { stroke: C.text, width: 1, opacity: 0.055, clip: [560, 0, W - 560, 340] },
  )}
  ${place(src.master, x0, 96, mark)}
  ${text(f, NAME, { x: x0 + mark + 36, y: 178, size: 84, fill: C.text })}
  ${text(fonts.ui400, "Tune what the game menu hides", { x: x0, y: 300, size: 40, fill: C.text })}
  ${text(fonts.ui400, "Unofficial config editor for Euro Truck Simulator 2 and American Truck Simulator", { x: x0, y: 342, size: 21, fill: C.text2 })}
  ${gaugeRow({
    x: 0, y: 420, w: W,
    label: "Traffic density", hint: "More AI cars than the in-game slider allows", key: 'uset g_traffic "3"',
    lit: 12, def: 4, rec: 10, readout: "3.0×", marker: C.amber,
  })}
  ${text(fonts.ui400, "Staged edits, review before save, automatic backups", { x: x0, y: 600, size: 19, fill: C.text3 })}
</svg>`;
}

// ---------------------------------------------------------------- build
async function main() {
  // 1. Logo SVG outputs derived from the sources
  write("docs/brand/logo/wordmark-horizontal.svg", wordmarkSvg({ markSize: 96, color: C.text }));
  write("docs/brand/logo/wordmark-horizontal-on-light.svg", wordmarkSvg({ markSize: 96, color: "#11171B" }));
  write("docs/brand/logo/wordmark-horizontal.png", renderPng(wordmarkSvg({ markSize: 96 }), 1200));

  // 2. Windows .ico (installer, exe)
  const icoSizes = [16, 20, 24, 32, 40, 48, 64, 256];
  write("build/icon.ico", await pngToIco(icoSizes.map(renderMark)));

  // 3. Base PNG + Linux set
  const png1024 = renderMark(1024);
  write("build/icon.png", png1024);
  for (const s of [16, 32, 48, 64, 128, 256, 512]) write(`build/icons/${s}x${s}.png`, renderMark(s));

  // 4. macOS .icns
  const icns = png2icons.createICNS(png1024, png2icons.BICUBIC2, 0);
  if (!icns) throw new Error("png2icons failed to build icon.icns");
  write("build/icon.icns", icns);

  // 5. Runtime resources (imported by src/main/index.ts — keep the names)
  write("resources/icon.png", renderMark(512));
  write("resources/favicon.ico", await pngToIco([16, 20, 24, 32, 48].map(renderMark)));

  // 6. Tray glyphs. "-light" = light glyph for dark taskbars,
  //    "-dark" = dark glyph for light taskbars.
  for (const [name, color] of [["light", "#FFFFFF"], ["dark", "#0C1013"]]) {
    write(`resources/tray-${name}.png`, renderPng(monoize(src.s16, color), 16));
    write(`resources/tray-${name}@2x.png`, renderPng(monoize(src.s32, color), 32));
  }

  // 7. NSIS bitmaps (24-bit BMP, no alpha)
  write("build/installerSidebar.bmp", await toBmp(renderPng(installerSidebar(), 164), C.bg));
  write("build/installerHeader.bmp", await toBmp(renderPng(installerHeader(), 150), "#FFFFFF"));

  // 8. Docs / repo artwork
  write("docs/brand/banner.png", renderPng(banner(), 1280));
  write("docs/brand/social-preview.png", renderPng(socialPreview(), 1280));

  // 9. Contact sheet for quick review of small-size rendering
  const sheetSizes = [16, 20, 24, 32, 40, 48, 64, 128, 256];
  let x = 24;
  const comps = [];
  for (const s of sheetSizes) {
    comps.push({ input: renderMark(s), left: x, top: 24 + (256 - s) });
    comps.push({ input: renderMark(s), left: x, top: 304 + (256 - s) });
    x += s + 24;
  }
  const sheet = await sharp({ create: { width: x, height: 584, channels: 4, background: C.bg } })
    .composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${x}" height="584"><rect y="292" width="${x}" height="292" fill="#EEF1F3"/></svg>`), left: 0, top: 0 }, ...comps])
    .png()
    .toBuffer();
  write("docs/brand/logo/contact-sheet.png", sheet);

  // Report
  for (const rel of outputs) {
    const size = statSync(p(rel)).size;
    let dim = "";
    if (/\.(png|bmp)$/.test(rel)) {
      const m = await sharp(p(rel)).metadata().catch(() => null);
      if (m) dim = `${m.width}x${m.height}`;
      else if (rel.endsWith(".bmp")) {
        const b = readFileSync(p(rel));
        dim = `${b.readInt32LE(18)}x${b.readInt32LE(22)} (24-bit)`;
      }
    }
    console.log(`${relative(ROOT, p(rel)).replace(/\\/g, "/").padEnd(48)} ${dim.padEnd(20)} ${(size / 1024).toFixed(1)} KB`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
