// Minimal WOFF1 / TrueType reader that turns a string into SVG path data.
// Used so brand artwork never depends on installed fonts: every piece of
// text in the generated assets is real vector outlines.
//
// Supports: WOFF1 (zlib) container, cmap format 4/12, hmtx, simple and
// composite glyf outlines, GPOS pair kerning (lookup type 2, incl. via
// extension lookups). Enough for Latin brand strings; not a shaping engine.

import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";

function readTables(buf) {
  const sig = buf.toString("latin1", 0, 4);
  const tables = {};
  if (sig === "wOFF") {
    const n = buf.readUInt16BE(12);
    for (let i = 0; i < n; i++) {
      const o = 44 + i * 20;
      const tag = buf.toString("latin1", o, o + 4);
      const off = buf.readUInt32BE(o + 4);
      const comp = buf.readUInt32BE(o + 8);
      const orig = buf.readUInt32BE(o + 12);
      const raw = buf.subarray(off, off + comp);
      tables[tag] = comp < orig ? inflateSync(raw) : Buffer.from(raw);
    }
  } else {
    const n = buf.readUInt16BE(4);
    for (let i = 0; i < n; i++) {
      const o = 12 + i * 16;
      const tag = buf.toString("latin1", o, o + 4);
      const off = buf.readUInt32BE(o + 8);
      const len = buf.readUInt32BE(o + 12);
      tables[tag] = buf.subarray(off, off + len);
    }
  }
  return tables;
}

function parseCmap(t) {
  const n = t.readUInt16BE(2);
  let best = null;
  for (let i = 0; i < n; i++) {
    const pid = t.readUInt16BE(4 + i * 8);
    const eid = t.readUInt16BE(6 + i * 8);
    const off = t.readUInt32BE(8 + i * 8);
    const fmt = t.readUInt16BE(off);
    if (pid === 3 && eid === 10 && fmt === 12) best = { off, fmt };
    else if (!best && ((pid === 3 && eid === 1) || pid === 0) && (fmt === 4 || fmt === 12)) best = { off, fmt };
  }
  const map = new Map();
  if (!best) return map;
  const { off, fmt } = best;
  if (fmt === 4) {
    const segX2 = t.readUInt16BE(off + 6);
    const ends = off + 14;
    const starts = ends + segX2 + 2;
    const deltas = starts + segX2;
    const ranges = deltas + segX2;
    for (let s = 0; s < segX2 / 2; s++) {
      const end = t.readUInt16BE(ends + s * 2);
      const start = t.readUInt16BE(starts + s * 2);
      const delta = t.readInt16BE(deltas + s * 2);
      const ro = t.readUInt16BE(ranges + s * 2);
      for (let c = start; c <= end && c !== 0xffff; c++) {
        let g;
        if (ro === 0) g = (c + delta) & 0xffff;
        else {
          const p = ranges + s * 2 + ro + (c - start) * 2;
          g = t.readUInt16BE(p);
          if (g) g = (g + delta) & 0xffff;
        }
        map.set(c, g);
      }
    }
  } else {
    const groups = t.readUInt32BE(off + 12);
    for (let i = 0; i < groups; i++) {
      const p = off + 16 + i * 12;
      const sc = t.readUInt32BE(p);
      const ec = t.readUInt32BE(p + 4);
      const sg = t.readUInt32BE(p + 8);
      for (let c = sc; c <= ec; c++) map.set(c, sg + c - sc);
    }
  }
  return map;
}

function coverageIndex(t, off, glyph) {
  const fmt = t.readUInt16BE(off);
  const count = t.readUInt16BE(off + 2);
  if (fmt === 1) {
    for (let i = 0; i < count; i++) if (t.readUInt16BE(off + 4 + i * 2) === glyph) return i;
  } else {
    for (let i = 0; i < count; i++) {
      const p = off + 4 + i * 6;
      const s = t.readUInt16BE(p);
      const e = t.readUInt16BE(p + 2);
      if (glyph >= s && glyph <= e) return t.readUInt16BE(p + 4) + glyph - s;
    }
  }
  return -1;
}

function classOf(t, off, glyph) {
  const fmt = t.readUInt16BE(off);
  if (fmt === 1) {
    const start = t.readUInt16BE(off + 2);
    const count = t.readUInt16BE(off + 4);
    if (glyph >= start && glyph < start + count) return t.readUInt16BE(off + 6 + (glyph - start) * 2);
    return 0;
  }
  const count = t.readUInt16BE(off + 2);
  for (let i = 0; i < count; i++) {
    const p = off + 4 + i * 6;
    if (glyph >= t.readUInt16BE(p) && glyph <= t.readUInt16BE(p + 2)) return t.readUInt16BE(p + 4);
  }
  return 0;
}

function valueSize(fmt) {
  let n = 0;
  for (let b = 0; b < 8; b++) if (fmt & (1 << b)) n++;
  return n * 2;
}
function xAdvanceOf(t, p, fmt) {
  // order: XPlacement, YPlacement, XAdvance ...
  let o = p;
  if (fmt & 1) o += 2;
  if (fmt & 2) o += 2;
  return fmt & 4 ? t.readInt16BE(o) : 0;
}

function collectPairSubtables(gpos) {
  if (!gpos) return [];
  const lookupList = gpos.readUInt16BE(8);
  const n = gpos.readUInt16BE(lookupList);
  const subs = [];
  for (let i = 0; i < n; i++) {
    const lo = lookupList + gpos.readUInt16BE(lookupList + 2 + i * 2);
    const type = gpos.readUInt16BE(lo);
    const sc = gpos.readUInt16BE(lo + 4);
    for (let s = 0; s < sc; s++) {
      let so = lo + gpos.readUInt16BE(lo + 6 + s * 2);
      let st = type;
      if (type === 9) {
        st = gpos.readUInt16BE(so + 2);
        so = so + gpos.readUInt32BE(so + 4);
      }
      if (st === 2) subs.push(so);
    }
  }
  return subs;
}

function pairKern(gpos, subs, a, b) {
  for (const so of subs) {
    const fmt = gpos.readUInt16BE(so);
    const cov = so + gpos.readUInt16BE(so + 2);
    const vf1 = gpos.readUInt16BE(so + 4);
    const vf2 = gpos.readUInt16BE(so + 6);
    const ci = coverageIndex(gpos, cov, a);
    if (ci < 0) continue;
    if (fmt === 1) {
      const ps = so + gpos.readUInt16BE(so + 10 + ci * 2);
      const cnt = gpos.readUInt16BE(ps);
      const rec = 2 + valueSize(vf1) + valueSize(vf2);
      for (let i = 0; i < cnt; i++) {
        const p = ps + 2 + i * rec;
        if (gpos.readUInt16BE(p) === b) return xAdvanceOf(gpos, p + 2, vf1);
      }
    } else if (fmt === 2) {
      const cd1 = so + gpos.readUInt16BE(so + 8);
      const cd2 = so + gpos.readUInt16BE(so + 10);
      const c1n = gpos.readUInt16BE(so + 12);
      const c2n = gpos.readUInt16BE(so + 14);
      const c1 = classOf(gpos, cd1, a);
      const c2 = classOf(gpos, cd2, b);
      if (c1 >= c1n || c2 >= c2n) continue;
      const rec = valueSize(vf1) + valueSize(vf2);
      const p = so + 16 + (c1 * c2n + c2) * rec;
      const v = xAdvanceOf(gpos, p, vf1);
      if (v) return v;
    }
  }
  return 0;
}

export function loadFont(file) {
  const tables = readTables(readFileSync(file));
  const head = tables.head;
  const unitsPerEm = head.readUInt16BE(18);
  const locFmt = head.readInt16BE(50);
  const numGlyphs = tables.maxp.readUInt16BE(4);
  const hhea = tables.hhea;
  const ascender = hhea.readInt16BE(4);
  const descender = hhea.readInt16BE(6);
  const nHM = hhea.readUInt16BE(34);
  const os2 = tables["OS/2"];
  const capHeight = os2 && os2.length > 90 ? os2.readInt16BE(88) : ascender * 0.7;
  const xHeight = os2 && os2.length > 88 ? os2.readInt16BE(86) : ascender * 0.5;
  const cmap = parseCmap(tables.cmap);
  const loca = [];
  for (let i = 0; i <= numGlyphs; i++)
    loca.push(locFmt ? tables.loca.readUInt32BE(i * 4) : tables.loca.readUInt16BE(i * 2) * 2);
  const glyf = tables.glyf;
  const gpos = tables.GPOS;
  const pairSubs = collectPairSubtables(gpos);

  const advance = (g) => tables.hmtx.readUInt16BE(Math.min(g, nHM - 1) * 4);

  // returns array of contours, each an array of {x,y,on}
  function contours(g, depth = 0) {
    const start = loca[g];
    const end = loca[g + 1];
    if (end <= start || depth > 8) return [];
    const nc = glyf.readInt16BE(start);
    if (nc >= 0) {
      let p = start + 10;
      const ends = [];
      for (let i = 0; i < nc; i++, p += 2) ends.push(glyf.readUInt16BE(p));
      const nPts = nc ? ends[nc - 1] + 1 : 0;
      p += 2 + glyf.readUInt16BE(p);
      const flags = [];
      while (flags.length < nPts) {
        const f = glyf[p++];
        flags.push(f);
        if (f & 8) {
          let r = glyf[p++];
          while (r--) flags.push(f);
        }
      }
      const xs = [];
      let v = 0;
      for (const f of flags) {
        if (f & 2) {
          const d = glyf[p++];
          v += f & 16 ? d : -d;
        } else if (!(f & 16)) {
          v += glyf.readInt16BE(p);
          p += 2;
        }
        xs.push(v);
      }
      const ys = [];
      v = 0;
      for (const f of flags) {
        if (f & 4) {
          const d = glyf[p++];
          v += f & 32 ? d : -d;
        } else if (!(f & 32)) {
          v += glyf.readInt16BE(p);
          p += 2;
        }
        ys.push(v);
      }
      const out = [];
      let s = 0;
      for (const e of ends) {
        const c = [];
        for (let i = s; i <= e; i++) c.push({ x: xs[i], y: ys[i], on: !!(flags[i] & 1) });
        out.push(c);
        s = e + 1;
      }
      return out;
    }
    // composite
    let p = start + 10;
    const out = [];
    let more = true;
    while (more) {
      const f = glyf.readUInt16BE(p);
      const gi = glyf.readUInt16BE(p + 2);
      p += 4;
      let dx, dy;
      if (f & 1) {
        dx = glyf.readInt16BE(p);
        dy = glyf.readInt16BE(p + 2);
        p += 4;
      } else {
        dx = glyf.readInt8(p);
        dy = glyf.readInt8(p + 1);
        p += 2;
      }
      let a = 1, b = 0, c = 0, d = 1;
      const f2 = (o) => glyf.readInt16BE(o) / 16384;
      if (f & 8) {
        a = d = f2(p);
        p += 2;
      } else if (f & 0x40) {
        a = f2(p);
        d = f2(p + 2);
        p += 4;
      } else if (f & 0x80) {
        a = f2(p);
        b = f2(p + 2);
        c = f2(p + 4);
        d = f2(p + 6);
        p += 8;
      }
      for (const cont of contours(gi, depth + 1))
        out.push(cont.map((pt) => ({ x: a * pt.x + c * pt.y + dx, y: b * pt.x + d * pt.y + dy, on: pt.on })));
      more = !!(f & 0x20);
    }
    return out;
  }

  function glyphPath(g, ox, oy, scale) {
    const X = (x) => +(ox + x * scale).toFixed(2);
    const Y = (y) => +(oy - y * scale).toFixed(2);
    let d = "";
    for (const c of contours(g)) {
      if (!c.length) continue;
      // find an on-curve start point (or synthesize one)
      let si = c.findIndex((q) => q.on);
      let pts;
      if (si < 0) {
        const m = { x: (c[0].x + c[1].x) / 2, y: (c[0].y + c[1].y) / 2, on: true };
        pts = [m, ...c.slice(1), c[0]];
      } else pts = [...c.slice(si), ...c.slice(0, si)];
      d += `M${X(pts[0].x)} ${Y(pts[0].y)}`;
      const n = pts.length;
      for (let i = 1; i <= n; i++) {
        const cur = pts[i % n];
        if (cur.on) {
          d += `L${X(cur.x)} ${Y(cur.y)}`;
        } else {
          const nx = pts[(i + 1) % n];
          let ex, ey;
          if (nx.on) {
            ex = nx.x;
            ey = nx.y;
            i++;
          } else {
            ex = (cur.x + nx.x) / 2;
            ey = (cur.y + nx.y) / 2;
          }
          d += `Q${X(cur.x)} ${Y(cur.y)} ${X(ex)} ${Y(ey)}`;
        }
      }
      d += "Z";
    }
    return d;
  }

  function glyphFor(ch) {
    return cmap.get(ch.codePointAt(0)) ?? 0;
  }

  /**
   * Lay out `text` with its baseline at (x, y), font size `size` px.
   * letterSpacing in em. Returns { d, width }.
   */
  function layout(text, { x = 0, y = 0, size = 16, letterSpacing = 0, kern = true } = {}) {
    const scale = size / unitsPerEm;
    const gs = [...text].map(glyphFor);
    let pen = 0;
    let d = "";
    for (let i = 0; i < gs.length; i++) {
      d += glyphPath(gs[i], x + pen * scale, y, scale);
      pen += advance(gs[i]);
      if (i < gs.length - 1) {
        if (kern) pen += pairKern(gpos, pairSubs, gs[i], gs[i + 1]);
        pen += letterSpacing * unitsPerEm;
      }
    }
    return { d, width: pen * scale };
  }

  function measure(text, opts = {}) {
    return layout(text, { ...opts, x: 0, y: 0 }).width;
  }

  return { unitsPerEm, ascender, descender, capHeight, xHeight, layout, measure };
}
