/* ===== 20_engine.js — Builder A ("Engine & Feel"): Engine, World, Input, Fx, Sfx, Music + the Gfx render pipeline =====
   Fixed 60 Hz sim + interpolated rendering into a low-res "art pixel" buffer that is upscaled with an integer factor.
   Night lighting = a stepped/dithered lightmap at art resolution + an additive glow pass. Audio is synthesized (Web Audio).
   Private top-level names are prefixed a_. Public surface: Engine, World, Input, Fx, Sfx, Music (core namespaces) and Gfx. */

/* ------------------------------------------------------------------ small private helpers ------------------------------------------------------------------ */
let a_errN = 0;
function a_err(where, e) { if (a_errN < 12) { a_errN++; console.error('[engine] ' + where + ': ' + (e && e.message ? e.message : e)); } }
const a_EMPTY = Object.freeze({});
const a_test = () => (typeof window !== 'undefined' && window.KN_TEST) || null;
const a_hexCache = new Map();
function a_rgb(hex) {
  let c = a_hexCache.get(hex); if (c) return c;
  let h = String(hex || '#ffffff').trim();
  if (h[0] === '#') { h = h.slice(1); if (h.length === 3) h = h.replace(/./g, ch => ch + ch); const n = parseInt(h.slice(0, 6), 16) || 0; c = [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  else { const m = h.match(/[\d.]+/g); c = m ? [+m[0] | 0, +m[1] | 0, +m[2] | 0] : [255, 255, 255]; }
  a_hexCache.set(hex, c); return c;
}
const a_toHex = (r, g, b) => '#' + ((1 << 24) | (clamp(r | 0, 0, 255) << 16) | (clamp(g | 0, 0, 255) << 8) | clamp(b | 0, 0, 255)).toString(16).slice(1);
function a_mix(a, b, t) { const A = a_rgb(a), B = a_rgb(b); return a_toHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)); }
function a_rgba(hex, a) { const c = a_rgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (+a).toFixed(3) + ')'; }
function a_strHash(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
const a_smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const a_BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/* Zero-allocation spatial hash (rebuilt every tick). Items remember their cell so hash collisions never double-report. */
class a_HGrid {
  constructor(cell, bits = 12) {
    this.cell = cell; this.size = 1 << bits; this.mask = this.size - 1; this.head = new Int32Array(this.size).fill(-1);
    this.cap = 512; this.next = new Int32Array(this.cap); this.ix = new Int32Array(this.cap); this.iy = new Int32Array(this.cap); this.items = new Array(this.cap); this.n = 0;
  }
  clear() { this.head.fill(-1); this.n = 0; }
  _grow() {
    const c = this.cap * 2, nx = new Int32Array(c), xx = new Int32Array(c), yy = new Int32Array(c);
    nx.set(this.next); xx.set(this.ix); yy.set(this.iy); this.next = nx; this.ix = xx; this.iy = yy; this.items.length = c; this.cap = c;
  }
  _h(cx, cy) { return (Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663)) & this.mask; }
  insert(o) {
    if (this.n >= this.cap) this._grow();
    const c = this.cell, cx = Math.floor(o.x / c), cy = Math.floor(o.y / c), i = this.n++, k = this._h(cx, cy);
    this.items[i] = o; this.ix[i] = cx; this.iy[i] = cy; this.next[i] = this.head[k]; this.head[k] = i;
  }
  /** fills out[0..n) with items in cells overlapping the circle; returns n */
  collect(x, y, r, out) {
    const c = this.cell, x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c), y0 = Math.floor((y - r) / c), y1 = Math.floor((y + r) / c);
    let n = 0;
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
      for (let i = this.head[this._h(cx, cy)]; i !== -1; i = this.next[i]) if (this.ix[i] === cx && this.iy[i] === cy) out[n++] = this.items[i];
    }
    return n;
  }
}

/* ------------------------------------------------------------------ Gfx: sprite caches + light sprites ------------------------------------------------------------------ */
const Gfx = (() => {
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const cx2 = c => { const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return x; };
  const wmFlip = new WeakMap(), wmPal = new WeakMap(), wmEyes = new WeakMap(), wmRot = new WeakMap(), tintMaps = new Map(), outMaps = new Map();
  const holes = new Map(), glows = new Map(), shadows = new Map(), circles = new Map(), beams = new Map();

  function flipOf(cv) {
    if (!cv) return cv; let r = wmFlip.get(cv);
    if (!r) { r = mk(cv.width, cv.height); const x = cx2(r); x.translate(cv.width, 0); x.scale(-1, 1); x.drawImage(cv, 0, 0); wmFlip.set(cv, r); }
    return r;
  }
  function tintOf(cv, color) {
    if (!cv) return cv; let m = tintMaps.get(color); if (!m) { m = new WeakMap(); tintMaps.set(color, m); }
    let r = m.get(cv);
    if (!r) { r = mk(cv.width, cv.height); const x = cx2(r); x.drawImage(cv, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, r.width, r.height); m.set(cv, r); }
    return r;
  }
  const whiteOf = cv => tintOf(cv, '#ffffff');
  /** sprite with a 1 px 4-neighbour outline; result is 2 px wider/taller (draw at -1,-1) */
  function outlineOf(cv, color) {
    if (!cv) return cv; let m = outMaps.get(color); if (!m) { m = new WeakMap(); outMaps.set(color, m); }
    let r = m.get(cv);
    if (!r) {
      r = mk(cv.width + 2, cv.height + 2); const x = cx2(r), t = tintOf(cv, color);
      x.drawImage(t, 0, 1); x.drawImage(t, 2, 1); x.drawImage(t, 1, 0); x.drawImage(t, 1, 2); x.drawImage(cv, 1, 1); m.set(cv, r);
    }
    return r;
  }
  /** 16-direction rotated copies (nearest neighbour) — for spinning / aimed pixel sprites */
  function rotOf(cv, ang) {
    if (!cv) return cv; let arr = wmRot.get(cv); if (!arr) { arr = new Array(16); wmRot.set(cv, arr); }
    const i = ((Math.round(ang / (TAU / 16)) % 16) + 16) % 16; let r = arr[i];
    if (!r) {
      const s = Math.ceil(Math.hypot(cv.width, cv.height)) + 1; r = mk(s, s); const x = cx2(r);
      x.translate(s / 2, s / 2); x.rotate(i * TAU / 16); x.drawImage(cv, -cv.width / 2, -cv.height / 2); arr[i] = r;
    }
    return r;
  }
  /** a few dominant colours of a sprite (for death bursts) + its brightest saturated colour (for glows) */
  function paletteOf(cv) {
    if (!cv) return { cols: ['#ffffff'], glow: '#ffffff' }; let r = wmPal.get(cv); if (r) return r;
    r = { cols: ['#d8c8ff', '#8a70c0'], glow: '#ffffff' };
    try {
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, cnt = new Map(); let best = -1;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) continue; const R = d[i], Gc = d[i + 1], B = d[i + 2], lum = 0.3 * R + 0.59 * Gc + 0.11 * B; if (lum < 34) continue;
        const k = (R >> 4) << 8 | (Gc >> 4) << 4 | (B >> 4); cnt.set(k, (cnt.get(k) || 0) + 1);
        const sat = Math.max(R, Gc, B) - Math.min(R, Gc, B), sc = lum + sat * 0.8; if (sc > best) { best = sc; r.glow = a_toHex(R, Gc, B); }
      }
      const top = [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(e => a_toHex(((e[0] >> 8) & 15) * 17, ((e[0] >> 4) & 15) * 17, (e[0] & 15) * 17));
      if (top.length) r.cols = top;
    } catch (e) { /* tainted or empty: keep defaults */ }
    wmPal.set(cv, r); return r;
  }
  /** eye pixels of a right-facing sprite: {pts:[x,y,x,y], color} (pts may be empty) */
  function eyesOf(cv) {
    if (!cv) return null; let r = wmEyes.get(cv); if (r) return r;
    r = { pts: [], color: '#ffcf5a' };
    try {
      const w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data;
      const A = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : d[(y * w + x) * 4 + 3];
      const L = (x, y) => { const i = (y * w + x) * 4; return 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; };
      const cands = [];
      for (let y = 0; y < Math.ceil(h * 0.75); y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4; if (d[i + 3] < 200) continue;
        const lum = L(x, y), sat = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
        if (!(lum > 150 && (sat > 70 || lum > 225))) continue;
        let dark = 0; for (let k = 0; k < 8; k++) { const nx = x + [1, -1, 0, 0, 1, 1, -1, -1][k], ny = y + [0, 0, 1, -1, 1, -1, 1, -1][k]; if (A(nx, ny) < 100 || L(nx, ny) < 80) dark++; }
        if (dark >= 3) cands.push({ x, y, s: lum + sat * 0.5 + x * 3, c: a_toHex(d[i], d[i + 1], d[i + 2]) });
      }
      cands.sort((a, b) => b.s - a.s);
      if (cands.length) {
        const a = cands[0]; r.pts.push(a.x, a.y); r.color = a.c;
        const b = cands.find(o => o !== a && Math.abs(o.y - a.y) <= 1 && Math.abs(o.x - a.x) >= 2 && Math.abs(o.x - a.x) <= 5);
        if (b) r.pts.push(b.x, b.y);
      } else {
        const ry = Math.round(h * 0.36); let xr = -1; for (let x = w - 1; x >= 0; x--) if (A(x, ry) > 128) { xr = x; break; }
        if (xr >= 4) { if (A(xr - 2, ry) > 128) r.pts.push(xr - 2, ry); if (A(xr - 4, ry) > 128) r.pts.push(xr - 4, ry); }
      }
    } catch (e) { /* ignore */ }
    wmEyes.set(cv, r); return r;
  }
  /** stepped + ordered-dither radial falloff, alpha only (for the lightmap). Radius quantized to 4 px. */
  function falloff(img, R, rgb, gain, pow) {
    const size = R * 2, d = img.data, LV = 7;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = (x + 0.5 - R) / R, dy = (y + 0.5 - R) / R, q2 = dx * dx + dy * dy; if (q2 >= 1) continue;
      let v = 1 - q2; v = Math.pow(v, pow);
      const q = v * LV, base = Math.floor(q), fr = q - base, th = (a_BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      const lv = Math.min(LV, base + (fr > th ? 1 : 0)), a = lv / LV * gain, i = (y * size + x) * 4;
      d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = Math.round(a * 255);
    }
  }
  function holeOf(r) {
    const R = Math.max(4, Math.round(r / 4) * 4); let c = holes.get(R);
    if (!c) { c = mk(R * 2, R * 2); const x = cx2(c), im = x.createImageData(R * 2, R * 2); falloff(im, R, [255, 255, 255], 1, 1.35); x.putImageData(im, 0, 0); holes.set(R, c); }
    return c;
  }
  function glowOf(color, r) {
    const R = Math.max(3, Math.round(r / 3) * 3), key = color + '|' + R; let c = glows.get(key);
    if (!c) {
      if (glows.size > 260) glows.clear();
      c = mk(R * 2, R * 2); const x = cx2(c), im = x.createImageData(R * 2, R * 2); falloff(im, R, a_rgb(color), 0.85, 2.2); x.putImageData(im, 0, 0); glows.set(key, c);
    }
    return c;
  }
  function shadowOf(w) {
    w = clamp(Math.round(w), 3, 96); let c = shadows.get(w);
    if (!c) {
      const h = Math.max(2, Math.round(w * 0.36)); c = mk(w, h); const x = cx2(c), im = x.createImageData(w, h), d = im.data;
      for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
        const dx = (X + 0.5 - w / 2) / (w / 2), dy = (y + 0.5 - h / 2) / (h / 2), q = dx * dx + dy * dy; if (q > 1) continue;
        const i = (y * w + X) * 4; d[i] = 10; d[i + 1] = 4; d[i + 2] = 22; d[i + 3] = q < 0.45 ? 120 : 76;
      }
      x.putImageData(im, 0, 0); shadows.set(w, c);
    }
    return c;
  }
  /** pixel-perfect circle outline points (dx,dy pairs) ordered clockwise from the top */
  function circlePts(r) {
    r = Math.max(1, Math.round(r)); let p = circles.get(r); if (p) return p;
    const out = [], seen = new Set(), n = Math.ceil(TAU * r * 1.6);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + i / n * TAU, x = Math.round(Math.cos(a) * r), y = Math.round(Math.sin(a) * r), k = x * 4096 + y;
      if (!seen.has(k)) { seen.add(k); out.push(x, y); }
    }
    p = new Int16Array(out); if (circles.size > 400) circles.clear(); circles.set(r, p); return p;
  }
  /** vertical light column (chest / elite beam), additive */
  function beamOf(color) {
    let c = beams.get(color); if (c) return c;
    const w = 11, h = 120; c = mk(w, h); const x = cx2(c), im = x.createImageData(w, h), d = im.data, rgb = a_rgb(color);
    for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
      const ax = 1 - Math.abs(X + 0.5 - w / 2) / (w / 2), ay = y / h; let v = Math.pow(ax, 1.6) * Math.pow(ay, 1.4);
      v = Math.round(v * 6) / 6; const th = (a_BAYER[(y & 3) * 4 + (X & 3)] + 0.5) / 16 * 0.12; const i = (y * w + X) * 4;
      d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = Math.round(clamp(v - th + 0.06, 0, 1) * 200);
    }
    x.putImageData(im, 0, 0); beams.set(color, c); return c;
  }
  /** draw a sprite with its bottom-centre at (x, y) (buffer coords). Returns nothing. */
  function drawAnchored(ctx, cv, x, y, scale) {
    if (!cv) return; const w = cv.width * (scale || 1), h = cv.height * (scale || 1);
    ctx.drawImage(cv, Math.round(x - w / 2), Math.round(y - h), Math.round(w), Math.round(h));
  }
  function drawCentered(ctx, cv, x, y, scale) {
    if (!cv) return; const w = cv.width * (scale || 1), h = cv.height * (scale || 1);
    ctx.drawImage(cv, Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h));
  }
  /** pixel ring (or arc when frac < 1) */
  function ring(ctx, x, y, r, frac, step) {
    const p = circlePts(r), n = p.length >> 1, lim = frac == null ? n : Math.floor(n * clamp(frac, 0, 1)); step = step || 1;
    x = Math.round(x); y = Math.round(y); ctx.beginPath();
    for (let i = 0; i < lim; i += step) ctx.rect(x + p[i * 2], y + p[i * 2 + 1], 1, 1);
    ctx.fill();
  }
  /** {n: lit pixels, col: colour at the first eye} of an emissive layer — tells "eyes only" layers apart */
  const wmEmi = new WeakMap();
  function emiMeta(em, pts) {
    let r = wmEmi.get(em); if (r) return r; r = { n: 0, col: '#ffcf5a', eyesOnly: false };
    try {
      const d = em.getContext('2d').getImageData(0, 0, em.width, em.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) r.n++;
      if (pts && pts.length >= 2) { const i = (pts[1] * em.width + pts[0]) * 4; if (d[i + 3] > 0) r.col = a_toHex(d[i], d[i + 1], d[i + 2]); }
      r.eyesOnly = !!(pts && pts.length && r.n <= pts.length / 2);
    } catch (e) { /* ignore */ }
    wmEmi.set(em, r); return r;
  }
  /** just the 1 px outline ring of a sprite (2 px larger, draw at -1,-1) */
  const ringMaps = new Map();
  function ringOf(cv, color) {
    if (!cv) return cv; let m = ringMaps.get(color); if (!m) { m = new WeakMap(); ringMaps.set(color, m); }
    let r = m.get(cv);
    if (!r) { r = mk(cv.width + 2, cv.height + 2); const x = cx2(r); x.drawImage(outlineOf(cv, color), 0, 0); x.globalCompositeOperation = 'destination-out'; x.drawImage(cv, 1, 1); m.set(cv, r); }
    return r;
  }
  function fogOf(color) {
    let c = beams.get('fog' + color); if (c) return c;
    const w = 180, h = 72; c = mk(w, h); const x = cx2(c), im = x.createImageData(w, h), d = im.data, rgb = a_rgb(color);
    for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
      const dx = (X + 0.5 - w / 2) / (w / 2), dy = (y + 0.5 - h / 2) / (h / 2);
      const q = dx * dx + dy * dy + 0.18 * Math.sin(X * 0.11) * Math.sin(y * 0.23); if (q >= 1) continue; // lumpy edge
      const v = Math.pow(1 - q, 2.2), qv = v * 8, base = Math.floor(qv), th = (a_BAYER[(y & 3) * 4 + (X & 3)] + 0.5) / 16, lv = Math.min(8, base + (qv - base > th ? 1 : 0)), i = (y * w + X) * 4;
      d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = Math.round(lv / 8 * 255);
    }
    x.putImageData(im, 0, 0); beams.set('fog' + color, c); return c;
  }
  return { emiMeta, fogOf, ringOf, canvas: mk, flipOf, tintOf, whiteOf, outlineOf, rotOf, paletteOf, eyesOf, holeOf, glowOf, shadowOf, circlePts, beamOf, drawAnchored, drawCentered, ring };
})();

/** Art accessors that tolerate a stub Art / missing optional hooks */
function a_spr(key, frame) { try { return Art.get(key, frame || 0); } catch (e) { return c_placeholder(); } }
/** emissive layer of a sprite (Art.glow), drawn after the lightmap */
function a_emi(key, frame) { try { return typeof Art.glow === 'function' ? Art.glow(key, frame || 0) : typeof Art.emissive === 'function' ? Art.emissive(key, frame || 0) : null; } catch (e) { return null; } }
/** eye pixels from Art ([] = Art says no eyes), or null when Art does not know the sprite (engine then guesses) */
function a_eyesArt(key, frame) {
  try { if (typeof Art.eyes !== 'function' || (typeof Art.has === 'function' && !Art.has(key))) return null; return Art.eyes(key, frame || 0) || []; } catch (e) { return null; }
}
/* batched 1-colour pixel rects (eyes, particles): one path + one fill per colour */
const a_PB = new Map();
function a_pb(col, x, y, w, h) { let a = a_PB.get(col); if (!a) { a = []; a_PB.set(col, a); } a.push(x, y, w, h); }
function a_pbFlush(b) {
  for (const [c, a] of a_PB) { if (!a.length) continue; b.fillStyle = c; b.beginPath(); for (let i = 0; i < a.length; i += 4) b.rect(a[i], a[i + 1], a[i + 2], a[i + 3]); b.fill(); a.length = 0; }
  if (a_PB.size > 160) a_PB.clear();
}
/* shadow blobs as pixel rows added to the current path (one fill for every shadow on screen) */
const a_SHR = new Map();
function a_shadowAdd(b, x, y, w) {
  w = clamp(Math.round(w), 3, 120); let R = a_SHR.get(w);
  if (!R) { const h = Math.max(2, Math.round(w * 0.36)), out = []; for (let j = 0; j < h; j++) { const dy = (j + 0.5 - h / 2) / (h / 2), half = (w / 2) * Math.sqrt(Math.max(0, 1 - dy * dy)); const l = Math.max(1, Math.round(half * 2)); out.push(-Math.round(l / 2), j - Math.round(h / 2), l); } R = new Int16Array(out); a_SHR.set(w, R); }
  x = Math.round(x); y = Math.round(y);
  for (let i = 0; i < R.length; i += 3) b.rect(x + R[i], y + R[i + 1], R[i + 2], 1);
}

/* ------------------------------------------------------------------ shared engine state ------------------------------------------------------------------ */
const a_E = {
  cv: null, ctx: null, buf: null, bx: null, lm: null, lx: null, bw: 0, bh: 0, pw: 0, ph: 0, ox: 0, oy: 0,
  running: false, last: 0, lastRender: 0, acc: 0, alpha: 1, simT: 0, realT: 0,
  ema: 16, slowFor: 0, okFor: 0, lowQ: false, cpu: 0, cpuAcc: 0, fpsN: 0, fpsT: 0, steps: 0,
  camLX: 0, camLY: 0, attractT: 0, grid: new a_HGrid(24), big: [], qb: [[], [], [], []], qd: 0, tmp: [], tmp2: [], drawList: [], lights: [], nL: 0,
  gemCount: 0, bigGem: null, curShot: null, heartT: 0, prevMode: '', hurtT: 0, lowDpr: false, ls: 0, lsOn: false, lsT: 9
};
/** how much street lamps / prop lights shine (1 = normal, 0 = load shedding); they flicker while the power drops or returns */
function a_lampK() {
  const k = a_E.ls; if (k <= 0) return 1; if (k >= 1) return 0;
  const t = a_E.realT; return (1 - k) * (Math.sin(t * 53) * Math.sin(t * 17.3) > 0.05 ? 1 : 0.2);
}
Engine.stats = { fps: 0, cpu: 0, lowQ: false, steps: 0, lights: 0 };
Engine.backdrop = true; // UI may set false while an opaque full-screen menu hides the title backdrop (saves battery)

/* ------------------------------------------------------------------ Fx ------------------------------------------------------------------ */
const a_FX = {
  pool: [], rings: [], bolts: [], beams: [], flares: [], ghosts: [], amb: [], fog: [],
  trauma: 0, shx: 0, shy: 0, hitstop: 0, flashC: '#ffffff', flashT: 0, flashL: 0, dawnT: -1, dmgEma: 8, ambT: 0
};
const a_partCap = () => (a_E.lowQ ? 150 : 300);
function a_part(x, y, vx, vy, life, size, color, grav, drag, lit) {
  if (G.parts.length >= a_partCap()) return null;
  const p = a_FX.pool.pop() || { x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 0, size: 1, color: '#fff', grav: 0, drag: 0, lit: false };
  p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.t = 0; p.life = life; p.size = size; p.color = color; p.grav = grav; p.drag = drag; p.lit = !!lit;
  G.parts.push(p); return p;
}
/** numbers that would land on the hero slide sideways so he stays readable */
function a_numPlace(t) {
  const P = G.P; if (!P || P.dead) return;
  const dx = t.x - P.x;
  if (Math.abs(dx) < 16 && t.y > P.y - 34 && t.y < P.y + 26) { t.x = P.x + (dx >= 0 ? 1 : -1) * (14 + 3 * String(t.str).length + Math.random() * 6); t.y = Math.min(t.y, P.y - 6) - Math.random() * 10; }
}
/** how many numbers already float around the hero */
function a_numsNearHero() { const P = G.P; if (!P) return 0; let n = 0; for (const t of G.texts) if (Math.abs(t.x - P.x) < 44 && Math.abs(t.y - P.y) < 40) n++; return n; }
function a_num(e, x, y, v, crit) {
  if (!G.settings.dmgNums || !(v > 0)) return;
  const now = a_E.simT, T = G.texts;
  if (e) for (let i = T.length - 1; i >= 0; i--) {
    const t = T[i];
    if (t.e === e && now - t.last < 0.1) { t.v += v; t.crit = t.crit || crit; t.last = now; t.t = Math.min(t.t, 0.04); t.x = x; t.y = y; a_numStyle(t); a_numPlace(t); return; }
  }
  if (T.length >= 28 && !crit && v < a_FX.dmgEma) { a_FX.dmgEma += (v - a_FX.dmgEma) * 0.03; return; } // late-game clutter: small hits stay silent
  const P = G.P; if (P && Math.abs(x - P.x) < 30 && Math.abs(y - P.y) < 36 && !crit && v < a_FX.dmgEma * 3.5 && a_numsNearHero() >= 4) return; // keep the hero's face clear
  if (T.length >= 40) T.shift();
  const t = { x, y, v, crit: !!crit, big: false, t: 0, e, last: now, str: '', col: '#fff', sc: 1, pop: false };
  a_numStyle(t); a_numPlace(t); T.push(t);
  a_FX.dmgEma += (v - a_FX.dmgEma) * 0.03;
}
function a_numStyle(t) {
  t.big = t.v >= Math.max(25, a_FX.dmgEma * 3.5);
  t.str = fmtNum(t.v) + (t.big ? '!' : '');
  t.col = t.big ? '#ff9a3c' : t.crit ? '#ffe14a' : '#ffffff';
  t.sc = 1; t.pop = t.big || t.crit;
}
function a_boltPath(x1, y1, x2, y2) {
  const pts = [], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, segs = Math.max(2, Math.round(L / 9));
  let px = Math.round(x1), py = Math.round(y1); const line = (ax, ay, bx, by) => { // bresenham into pts
    ax = Math.round(ax); ay = Math.round(ay); bx = Math.round(bx); by = Math.round(by);
    const ddx = Math.abs(bx - ax), ddy = -Math.abs(by - ay), sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1; let err = ddx + ddy;
    for (let n = 0; n < 600; n++) { pts.push(ax, ay); if (ax === bx && ay === by) break; const e2 = 2 * err; if (e2 >= ddy) { err += ddy; ax += sx; } if (e2 <= ddx) { err += ddx; ay += sy; } }
  };
  for (let i = 1; i <= segs; i++) {
    const t = i / segs, j = i === segs ? 0 : (Math.random() - 0.5) * 11;
    const qx = x1 + dx * t + nx * j, qy = y1 + dy * t + ny * j; line(px, py, qx, qy);
    if (i < segs && Math.random() < 0.22) { const bl = rand(5, 12), ba = Math.atan2(dy, dx) + (Math.random() < 0.5 ? -1 : 1) * rand(0.5, 1.1); line(qx, qy, qx + Math.cos(ba) * bl, qy + Math.sin(ba) * bl); }
    px = qx; py = qy;
  }
  return new Int16Array(pts);
}
Object.assign(Fx, {
  burst(x, y, o) {
    o = o || a_EMPTY; let n = o.n != null ? o.n : 8; if (a_E.lowQ) n = Math.ceil(n / 2);
    const cols = o.colors || [o.color || '#ffffff'], spd = o.spd != null ? o.spd : 60, life = o.life != null ? o.life : 0.45, size = o.size || 2,
      grav = o.grav || 0, drag = o.drag != null ? o.drag : 3, up = o.up || 0, ang = o.ang, spread = o.spread != null ? o.spread : TAU;
    for (let i = 0; i < n; i++) {
      const a = ang != null ? ang + (Math.random() - 0.5) * spread : Math.random() * TAU, s = spd * (0.35 + Math.random() * 0.65);
      if (!a_part(x + (Math.random() - 0.5) * 2, y + (Math.random() - 0.5) * 2, Math.cos(a) * s, Math.sin(a) * s - up, life * (0.6 + Math.random() * 0.4), size, cols[i % cols.length], grav, drag, o.lit)) break;
    }
  },
  ring(x, y, r, color, life, o) { if (a_FX.rings.length > 28) a_FX.rings.shift(); a_FX.rings.push({ x, y, r: r || 24, color: color || '#ffffff', t: 0, life: life || 0.35, w: (o && o.w) || 1 }); },
  number(x, y, value, crit) { a_num(null, x, y, value, crit); },
  /** a: 0.5 subtle · 1 hit · 2 big · 3 huge · 4 maximum (trauma model: offset ∝ trauma^1.4) */
  shake(a) { if (!G.settings.shake) return; a_FX.trauma = Math.min(1, a_FX.trauma + (+a || 0) / 4); },
  hitstop(s) { a_FX.hitstop = Math.min(0.25, Math.max(a_FX.hitstop, +s || 0)); },
  flash(color, s) { a_FX.flashC = color || '#ffffff'; a_FX.flashL = a_FX.flashT = Math.max(0.05, +s || 0.15); },
  light(x, y, r, color, a) { if (G.lights.length < 96) G.lights.push({ x, y, r: r || 40, color: color || null, a: a == null ? 1 : a }); },
  /** addition: a light that fades out over `life` seconds (explosions, muzzle flashes) */
  flare(x, y, r, color, life) { if (a_FX.flares.length > 40) a_FX.flares.shift(); a_FX.flares.push({ x, y, r: r || 40, color: color || '#ffd9a0', t: 0, life: life || 0.25 }); },
  bolt(x1, y1, x2, y2, color) {
    if (a_FX.bolts.length > 24) a_FX.bolts.shift();
    a_FX.bolts.push({ pts: a_boltPath(x1, y1, x2, y2), t: 0, life: 0.2, color: color || '#a8dcff', x1, y1, x2, y2 });
    Fx.flare(x2, y2, 34, color || '#a8dcff', 0.18);
  },
  beam(x, y, color, life) { a_FX.beams.push({ x, y, color: color || '#ffd34a', t: 0, life: life || 2.5 }); },
  dawn() { if (a_FX.dawnT >= 0) return; a_FX.dawnT = 0; G.vacuumT = Math.max(G.vacuumT || 0, 5); Sfx.play('whoosh', { pitch: 0.6, vol: 1.4 }); },
  /** addition: clears every transient effect (World.reset calls it) */
  reset() {
    for (const p of G.parts) a_FX.pool.push(p); G.parts.length = 0; G.texts.length = 0; G.lights.length = 0;
    a_FX.rings.length = a_FX.bolts.length = a_FX.beams.length = a_FX.flares.length = a_FX.ghosts.length = 0;
    a_FX.trauma = 0; a_FX.hitstop = 0; a_FX.flashT = 0; a_FX.dawnT = -1; a_FX.dmgEma = 8;
  }
});
function a_updFx(dt) {
  const P = G.parts;
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i]; p.t += dt;
    if (p.t >= p.life) { P[i] = P[P.length - 1]; P.pop(); a_FX.pool.push(p); continue; }
    if (p.drag) { const f = 1 - p.drag * dt; p.vx *= f; p.vy *= f; }
    p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt;
  }
  const lists = [a_FX.rings, a_FX.bolts, a_FX.beams, a_FX.flares, a_FX.ghosts];
  for (let k = 0; k < lists.length; k++) { const L = lists[k]; let j = 0; for (let i = 0; i < L.length; i++) { const o = L[i]; o.t += dt; if (o.t < o.life) L[j++] = o; } L.length = j; }
  const T = G.texts; let j = 0;
  for (let i = 0; i < T.length; i++) { const t = T[i]; t.t += dt; if (t.t < (t.big ? 0.95 : 0.7)) T[j++] = t; }
  T.length = j;
}

/* ------------------------------------------------------------------ World: chunk streaming ------------------------------------------------------------------ */
const a_CH = 192;
const a_W = {
  stage: null, sid: 'pretoria', seed: 1, chunks: new Map(), active: [], removed: new Set(), used: new Set(), ccx: 1e9, ccy: 1e9,
  tile: null, look: null, pgrid: new a_HGrid(48, 10), attract: false, dirty: true
};
const a_LOOK0 = { ambient: '#140c2a', night: 0.75, lantern: '#ffd9a0', accent: '#b28cff', fog: null, petals: null };
function a_look() {
  if (a_W.look) return a_W.look;
  let l = null; try { l = Art.look(a_W.sid); } catch (e) { l = null; }
  l = Object.assign({}, a_LOOK0, l || {}); l.night = clamp(+l.night || 0, 0, 1); a_W.look = l; return l;
}
function a_groundTile() {
  if (a_W.tile) return a_W.tile;
  let t = null; try { t = Art.ground(a_W.sid); } catch (e) { t = null; }
  if (!t || t.width < 16) { // fallback: dark speckled earth so the engine is testable before Art lands
    t = Gfx.canvas(128, 128); const x = t.getContext('2d'), r = makeRng(a_strHash(a_W.sid)); x.fillStyle = '#2a2236'; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 420; i++) { x.fillStyle = r.pick(['#241d30', '#30283d', '#352b44', '#1f1929']); x.fillRect(r.int(0, 127), r.int(0, 127), r.int(1, 3), r.int(1, 2)); }
  }
  a_W.tile = t; return t;
}
const a_ckey = (cx, cy) => cx + ',' + cy;
function a_genChunk(cx, cy) {
  const key = a_ckey(cx, cy), wx = cx * a_CH, wy = cy * a_CH, ch = { cx, cy, key, props: [], ground: [], cv: null };
  const toWorld = (o) => { // accept world coords, or chunk-local coords (0..192) when they clearly do not lie in this chunk
    let x = +o.x || 0, y = +o.y || 0;
    const inWorld = x >= wx - 8 && x < wx + a_CH + 8 && y >= wy - 8 && y < wy + a_CH + 8;
    if (!inWorld && x >= -8 && x < a_CH + 8 && y >= -8 && y < a_CH + 8) { x += wx; y += wy; }
    return [x, y];
  };
  let decor = [];
  try { decor = Art.decorate(a_W.sid, cx, cy, makeRng(hash2(cx, cy, a_W.seed))) || []; } catch (e) { a_err('Art.decorate', e); decor = []; }
  let inter = [];
  if (!a_W.attract) { try { inter = Run.chunkProps(cx, cy, makeRng(hash2(cx, cy, a_W.seed + 7919))) || []; } catch (e) { a_err('Run.chunkProps', e); inter = []; } }
  const PR = Content.PROPS || a_EMPTY;
  for (let i = 0; i < inter.length; i++) {
    const it = inter[i], def = it && PR[it.kind]; if (!def) continue;
    const id = key + ',' + i; if (a_W.removed.has(id)) continue;
    const [x, y] = toWorld(it);
    const p = { id, kind: it.kind, x, y, r: def.r || 8, hp: def.hp || 0, maxHp: def.hp || 0, solid: !!def.solid, spr: def.spr || ('prop_' + it.kind), frame: 0,
      charge: 0, used: a_W.used.has(id), layer: def.layer || 'tall', data: Object.assign({}, it.data || null), def, src: it, flash: 0, shk: 0, near: false, _k: 3 };
    for (const k in it) if (!(k in p)) p[k] = it[k];
    ch.props.push(p);
  }
  for (let i = 0; i < decor.length; i++) {
    const d = decor[i]; if (!d || !d.spr) continue;
    const id = key + ',d' + i; if (a_W.removed.has(id)) continue;
    const [x, y] = toWorld(d);
    if (cx === 0 && cy === 0 && d.solid && x * x + y * y < 30 * 30) continue; // keep the spawn point clear
    let clash = false; // interactables win over decor
    for (let k = 0; k < ch.props.length && !clash; k++) { const q = ch.props[k]; if (dist2(q.x, q.y, x, y) < Math.pow(q.r + (d.r || 4) + 2, 2) && (d.solid || q.solid)) clash = true; }
    if (clash) continue;
    const o = { id, kind: 'decor', x, y, r: d.r || 0, hp: 0, maxHp: 0, solid: !!d.solid && (d.r || 0) > 0, spr: d.spr, frame: d.frame || 0, charge: 0, used: false,
      layer: d.layer || 'tall', data: null, def: null, light: d.light || null, anim: d.anim || 0, flash: 0, shk: 0, near: false, _k: 3 };
    if (o.layer === 'ground') ch.ground.push(o); else ch.props.push(o);
  }
  return ch;
}
function a_chunkCanvas(ch) {
  if (ch.cv) return ch.cv;
  const c = Gfx.canvas(a_CH, a_CH), x = c.getContext('2d'), t = a_groundTile(), tw = t.width, th = t.height, wx = ch.cx * a_CH, wy = ch.cy * a_CH;
  x.imageSmoothingEnabled = false;
  const sx = -(((wx % tw) + tw) % tw), sy = -(((wy % th) + th) % th);
  for (let yy = sy; yy < a_CH; yy += th) for (let xx = sx; xx < a_CH; xx += tw) x.drawImage(t, xx, yy);
  for (const d of ch.ground) { const cv = a_spr(d.spr, d.frame); x.drawImage(cv, Math.round(d.x - wx - cv.width / 2), Math.round(d.y - wy + d.r - cv.height)); }
  ch.cv = c; return c;
}
function a_rebuildProps() {
  const out = []; for (const ch of a_W.active) for (const p of ch.props) out.push(p);
  G.props = out; const g = a_W.pgrid; g.clear(); for (const p of out) g.insert(p); a_W.dirty = false;
}
/** stream the 5x5 window of chunks around (fx, fy) */
function a_worldUpdate(fx, fy) {
  const cx = Math.floor(fx / a_CH), cy = Math.floor(fy / a_CH);
  if (cx !== a_W.ccx || cy !== a_W.ccy) {
    a_W.ccx = cx; a_W.ccy = cy; a_W.active = [];
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const k = a_ckey(cx + i, cy + j); let ch = a_W.chunks.get(k);
      if (!ch) { ch = a_genChunk(cx + i, cy + j); a_W.chunks.set(k, ch); }
      a_W.active.push(ch);
    }
    for (const [k, ch] of a_W.chunks) { // free ground canvases outside a 7x7 window; forget very far chunks (keep their used/removed ids)
      const d = Math.max(Math.abs(ch.cx - cx), Math.abs(ch.cy - cy));
      if (d > 3) ch.cv = null;
      if (d > 9) { for (const p of ch.props) if (p.used) a_W.used.add(p.id); a_W.chunks.delete(k); }
    }
    a_W.dirty = true;
  }
  if (a_W.dirty) a_rebuildProps();
}
Object.assign(World, {
  reset(stage, seed) {
    a_W.stage = stage || null; a_W.sid = (stage && stage.id) || 'pretoria';
    a_W.seed = (seed != null ? seed : (stage && stage.seed != null ? stage.seed : a_strHash(a_W.sid))) | 0;
    a_W.chunks.clear(); a_W.active = []; a_W.removed.clear(); a_W.used.clear(); a_W.ccx = a_W.ccy = 1e9; a_W.tile = null; a_W.look = null; a_W.attract = false;
    G.props = []; a_W.pgrid.clear();
    G.enemies.length = 0; G.shots.length = 0; G.foeShots.length = 0; G.pickups.length = 0;
    a_E.gemCount = 0; a_E.bigGem = null; a_E.camLX = a_E.camLY = 0; a_E.acc = 0;
    Fx.reset(); a_FX.amb.length = 0;
    const P = G.P; if (P) { G.cam.x = P.x; G.cam.y = P.y; P.px = P.x; P.py = P.y; }
  },
  removeProp(prop) {
    if (!prop || prop.removed) return; prop.removed = true; a_W.removed.add(prop.id);
    for (const ch of a_W.active) { const i = ch.props.indexOf(prop); if (i >= 0) { ch.props.splice(i, 1); break; } }
    const ch2 = a_W.chunks.get(a_ckey(Math.floor(prop.x / a_CH), Math.floor(prop.y / a_CH))); if (ch2) { const i = ch2.props.indexOf(prop); if (i >= 0) ch2.props.splice(i, 1); }
    a_W.dirty = true;
    const pal = Gfx.paletteOf(a_spr(prop.spr, 0));
    Fx.burst(prop.x, prop.y, { n: 14, colors: pal.cols, spd: 85, life: 0.55, size: 2, grav: 160, drag: 2, up: 40, lit: true });
    Fx.burst(prop.x, prop.y - 2, { n: 6, color: '#cfc4b8', spd: 30, life: 0.6, size: 3, drag: 4, lit: true });
  },
  /** addition: iterate props near a point (cb(prop) → true stops) */
  propsNear(x, y, r, cb) { const b = a_E.tmp2, n = a_W.pgrid.collect(x, y, r + 24, b); for (let i = 0; i < n; i++) { const p = b[i]; if (!p.removed && dist2(p.x, p.y, x, y) < Math.pow(r + p.r, 2) && cb(p)) return; } },
  /** addition: true when a solid prop overlaps the circle */
  blocked(x, y, r) { const b = a_E.tmp2, n = a_W.pgrid.collect(x, y, r + 24, b); for (let i = 0; i < n; i++) { const p = b[i]; if (p.solid && dist2(p.x, p.y, x, y) < Math.pow(r + p.r, 2)) return true; } return false; },
  look: () => a_look()
});

/* ------------------------------------------------------------------ Engine: entities ------------------------------------------------------------------ */
const a_DAWN = Object.freeze({ dawn: true });
const a_HARD_EN = 400, a_MAX_EN = 380, a_MAX_SHOTS = 300, a_MAX_FOE = 220, a_DASH_T = 0.18, a_DASH_CD = 1.6;
const a_GEM_COL = ['#5cb8ff', '#62ff9a', '#ff5a74', '#c98bff'];
const a_gemTier = v => v <= 2 ? 0 : v <= 9 ? 1 : v <= 49 ? 2 : 3;
const a_GEM_KEY = ['gem_0', 'gem_1', 'gem_2', 'gem_3'];
const a_qbuf = () => { const d = a_E.qd; while (a_E.qb.length <= d) a_E.qb.push([]); return a_E.qb[d]; };

function a_palOfEnemy(e) { return Gfx.paletteOf(a_spr(e.spr, 0)).cols; }

Object.assign(Engine, {
  spawnEnemy(type, x, y, opts) {
    const def = Content.ENEMIES && Content.ENEMIES[type]; if (!def) return null;
    opts = opts || a_EMPTY;
    const big = opts.mini || opts.miniboss || def.internal; // minibosses and boss parts are never blocked
    if (!big && (G.enemies.length >= a_HARD_EN || (G.enemies.length >= a_MAX_EN && !opts.elite && !opts.force))) return null;
    const sc = opts.scale || def.scale || 1, hp = (opts.hp != null ? opts.hp : (def.hp || 1)) * (opts.hpMul || 1);
    const e = {
      type, x: +x || 0, y: +y || 0, px: +x || 0, py: +y || 0, vx: 0, vy: 0, r: (def.r || 6) * sc, hp, maxHp: hp,
      spd: (opts.spd != null ? opts.spd : (def.spd || 30)) * (opts.spdMul || 1), dmg: (opts.dmg != null ? opts.dmg : (def.dmg || 5)) * (opts.dmgMul || 1),
      xp: (def.xp || 1) * (opts.xpMul || 1), spr: def.spr || ('en_' + type), frame: 0, anim: Math.random() * 4, flash: 0, kbx: 0, kby: 0,
      kbRes: opts.kbRes != null ? opts.kbRes : (def.kbRes || 0), mass: def.mass || sc, elite: !!opts.elite, miniboss: !!(opts.miniboss || opts.mini), boss: false,
      fly: !!def.fly, ghost: !!def.ghost, ai: opts.ai || def.ai || 'chase', t: 0, dead: false, slowT: 0, slowAmt: 0, burnT: 0, burnDps: 0, burnTick: 0, freezeT: 0,
      data: { ph: Math.random() * TAU, side: Math.random() < 0.5 ? -1 : 1 }, scale: sc, def, hidden: false, harmless: false, tell: 0, flip: false,
      dying: 0, gone: false, color: def.color || null, _k: 1
    };
    if (opts.data) Object.assign(e.data, opts.data);
    if (e.ai === 'burrow') e.hidden = true;
    if (e.elite || e.miniboss) e.kbRes = Math.max(e.kbRes, e.miniboss ? 0.85 : 0.6);
    if (a_FX.dawnT >= 0) e.dying = 0.3;
    G.enemies.push(e);
    if (typeof def.init === 'function') { try { def.init(e, opts); } catch (err) { a_err('enemy init ' + type, err); } }
    return e;
  },
  spawnBoss(id, x, y, opts) {
    const def = Content.BOSSES && Content.BOSSES[id]; if (!def) return null;
    opts = opts || a_EMPTY;
    const hp = (opts.hp != null ? opts.hp : (def.hp || 1000)) * (opts.hpMul || 1);
    const e = {
      type: id, x: +x || 0, y: +y || 0, px: +x || 0, py: +y || 0, vx: 0, vy: 0, r: def.r || 24, hp, maxHp: hp, spd: (def.spd || 30) * (opts.spdMul || 1),
      dmg: (def.dmg || 20) * (opts.dmgMul || 1), xp: def.xp || 0, spr: def.spr || ('boss_' + id), frame: 0, anim: 0, flash: 0, kbx: 0, kby: 0, kbRes: 1, mass: 50,
      elite: false, miniboss: false, boss: true, fly: !!def.fly, ghost: !!def.ghost, ai: def.ai || 'chase', t: 0, dead: false, slowT: 0, slowAmt: 0, burnT: 0, burnDps: 0, burnTick: 0, freezeT: 0,
      data: { ph: 0, side: 1 }, scale: def.scale || 1, def, hidden: false, harmless: false, tell: 0, flip: false, dying: 0, gone: false, color: def.color || null, name: def.name || id, _k: 1
    };
    if (opts.data) Object.assign(e.data, opts.data);
    G.enemies.push(e); if (!G.boss) G.boss = e;
    if (typeof def.init === 'function') { try { def.init(e, opts); } catch (err) { a_err('boss init ' + id, err); } }
    return e;
  },
  spawnShot(o) {
    if (!o) return o; const s = o;
    s.x = +s.x || 0; s.y = +s.y || 0; s.px = s.x; s.py = s.y;
    if (s.vx == null) s.vx = 0; if (s.vy == null) s.vy = 0; if (s.r == null) s.r = 3; if (s.dmg == null) s.dmg = 1; if (s.pierce == null) s.pierce = 1;
    if (s.life == null) s.life = 2; if (s.kb == null) s.kb = 1; if (s.hitCd == null) s.hitCd = 0; if (s.area == null) s.area = 1; if (s.rot == null) s.rot = true;
    if (!s.data) s.data = {}; s.t = 0; s.dead = false; s._hits = null; s._k = 4;
    if (G.shots.length >= a_MAX_SHOTS) { // evict the shot closest to expiring
      let bi = -1, bl = 1e9; for (let i = 0; i < G.shots.length; i++) { const q = G.shots[i]; if (!q.dead && !q.keep && q.life < bl) { bl = q.life; bi = i; } }
      if (bi < 0) return s; a_endShot(G.shots[bi]); G.shots[bi] = s; return s;
    }
    G.shots.push(s); return s;
  },
  spawnFoeShot(o) {
    if (!o) return o; const f = o;
    f.x = +f.x || 0; f.y = +f.y || 0; f.px = f.x; f.py = f.y; if (f.vx == null) f.vx = 0; if (f.vy == null) f.vy = 0; if (f.r == null) f.r = 3; if (f.dmg == null) f.dmg = 5;
    if (f.life == null) f.life = 4; if (!f.color) f.color = '#ff3d8b'; f.t = 0; f.dead = false;
    if (G.foeShots.length >= a_MAX_FOE) G.foeShots.shift();
    G.foeShots.push(f); return f;
  },
  spawnPickup(kind, x, y, val) {
    x = +x || 0; y = +y || 0;
    if (kind === 'gem') {
      val = +val || 1;
      if (a_E.gemCount >= 350) { const b = a_E.bigGem; if (b && !b.dead) { b.val += val; b.pulse = 0.3; return b; } }
    }
    const p = { kind, x, y, px: x, py: y, val: val == null ? 1 : val, t: 0, ph: Math.random() * TAU, z: 0, vz: 0, vx: 0, vy: 0, pull: false, ps: 0, dead: false,
      r: kind === 'chest' ? 7 : 4, spr: '', big: false, pulse: 0, _k: 2 };
    if (kind === 'gem') { a_E.gemCount++; if (a_E.gemCount > 350) { p.big = true; a_E.bigGem = p; p.r = 6; } }
    p.spr = kind === 'gem' ? 'gem_' + a_gemTier(p.val) : kind === 'chest' ? 'chest_' + clamp(p.val | 0, 0, 2) : kind;
    if (kind === 'chest') { p.vz = 120; } else { p.vz = 45 + Math.random() * 40; const a = Math.random() * TAU, s = Math.random() * 22; p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s; }
    G.pickups.push(p); return p;
  },
  damage(e, amt, o) {
    if (!e || e.dead || e.hidden || e.dying > 0) return 0;
    o = o || a_EMPTY; amt = +amt || 0; if (!(amt > 0)) return 0;
    // bosses take constant fire: flash briefly and at most ~4x a second so they never stay white (lead fix)
    e.hp -= amt; if (!e.boss) e.flash = 0.1; else if (!(e._flcd > 0)) { e.flash = 0.05; e._flcd = 0.25; }
    const kb = (o.kb != null ? +o.kb : 1) * (1 - clamp(e.kbRes || 0, 0, 1));
    if (kb > 0) {
      let kx = o.kbx, ky = o.kby;
      if (kx == null || ky == null) {
        const s = a_E.curShot;
        if (s && (s.vx || s.vy)) { kx = s.vx; ky = s.vy; } else if (s) { kx = e.x - s.x; ky = e.y - s.y; } else if (G.P) { kx = e.x - G.P.x; ky = e.y - G.P.y; } else { kx = 1; ky = 0; }
      }
      const l = Math.hypot(kx, ky) || 1, imp = 85 * kb / Math.max(0.6, e.mass || 1);
      e.kbx += kx / l * imp; e.kby += ky / l * imp;
    }
    if (!o.silent) a_num(e, e.x, e._dw && e._dh > 2 * e.r + 6 ? e._dy + a_E.oy - 1 : e.y - e.r - 6 - (e.fly ? 6 : 0), amt, !!o.crit); // above the sprite's head
    if (!o.burn && !o.quiet) Sfx.play(o.crit ? 'crit' : 'hit');
    if (o.crit && !a_E.lowQ) a_part(e.x, e.y - e.r, (Math.random() - 0.5) * 60, -30 - Math.random() * 30, 0.25, 1, '#fff6c0', 0, 2, false);
    if (e.boss && amt >= e.maxHp * 0.03) Fx.hitstop(0.035);
    if (e.hp <= 0) Engine.kill(e, o);
    return amt;
  },
  kill(e, o) {
    if (!e || e.dead) return; e.dead = true; e.hp = Math.min(e.hp, 0);
    const cols = a_palOfEnemy(e), y = e.y - (e.fly ? 6 : 0);
    if (o && o.dawn) { if (Engine.onScreen(e.x, e.y, 20)) Fx.burst(e.x, y, { n: 4, colors: ['#ffe2a0', '#ffb35a'], spd: 40, life: 0.4, size: 1, up: 30 }); }
    else if (e.boss) {
      Fx.burst(e.x, y, { n: 60, colors: cols.concat(['#ffffff', '#ffe08a']), spd: 190, life: 1.1, size: 3, drag: 1.6 });
      Fx.ring(e.x, y, 90, '#ffe08a', 0.7, { w: 2 }); Fx.ring(e.x, y, 50, '#ffffff', 0.45);
      Fx.flare(e.x, y, 160, '#ffd9a0', 0.9); Fx.flash('#ffffff', 0.35); Fx.shake(4); Fx.hitstop(0.22); Sfx.play('bossdie'); Haptic.buzz(45);
    } else if (e.elite || e.miniboss) {
      Fx.burst(e.x, y, { n: 26, colors: cols.concat(['#ffe08a']), spd: 140, life: 0.8, size: 3, drag: 2 });
      Fx.ring(e.x, y, 46, '#ffd34a', 0.45); Fx.flare(e.x, y, 90, '#ffd34a', 0.45); Fx.shake(1.6); Fx.hitstop(0.07); Sfx.play('explode', { vol: 0.8 }); Haptic.buzz(20);
    } else {
      Fx.burst(e.x, y + e.r * 0.3, { n: 7, colors: cols, spd: 75, life: 0.42, size: 2, drag: 4 });
      Sfx.play('kill');
    }
    Bus.emit('kill', e);
    const d = e.data || (e.data = {});
    if (d.stolen > 0) { Engine.spawnPickup('coin', e.x, e.y, d.stolen); d.stolen = 0; } // Run normally refunds it during 'kill'
    if (e.def && typeof e.def.onDeath === 'function' && !d._od) { d._od = 1; try { e.def.onDeath(e); } catch (err) { a_err('onDeath ' + e.type, err); } }
  },
  nearest(x, y, maxDist) {
    const en = G.enemies; let best = null, bd = maxDist != null ? maxDist * maxDist : Infinity;
    for (let i = 0; i < en.length; i++) { const e = en[i]; if (e.dead || e.hidden || e.dying > 0) continue; const d = dist2(x, y, e.x, e.y); if (d < bd) { bd = d; best = e; } }
    return best;
  },
  inRadius(x, y, r, cb) {
    if (typeof cb !== 'function') return;
    const buf = a_qbuf(); a_E.qd++;
    try {
      const n = a_E.grid.collect(x, y, r + 16, buf);
      for (let i = 0; i < n; i++) { const e = buf[i]; if (e.dead || e.hidden || e.dying > 0) continue; const rr = r + e.r; if (dist2(x, y, e.x, e.y) < rr * rr && cb(e)) return; }
      const big = a_E.big;
      for (let i = 0; i < big.length; i++) { const e = big[i]; if (e.dead || e.hidden || e.dying > 0) continue; const rr = r + e.r; if (dist2(x, y, e.x, e.y) < rr * rr && cb(e)) return; }
    } finally { a_E.qd--; }
  },
  randomOnScreen() {
    const en = G.enemies, n = en.length; if (!n) return null;
    for (let k = 0; k < 14; k++) { const e = en[(Math.random() * n) | 0]; if (!e.dead && !e.hidden && !(e.dying > 0) && Engine.onScreen(e.x, e.y, -4)) return e; }
    const s = (Math.random() * n) | 0;
    for (let k = 0; k < n; k++) { const e = en[(s + k) % n]; if (!e.dead && !e.hidden && !(e.dying > 0) && Engine.onScreen(e.x, e.y, -4)) return e; }
    return null;
  },
  spawnRing(pad) {
    const v = G.view, P = G.P, cx = G.cam.x, cy = G.cam.y, m = pad != null ? pad : 18, hw = v.w / 2 + m, hh = v.h / 2 + m;
    let a;
    if (P && Math.abs(P.vx || 0) + Math.abs(P.vy || 0) > 12 && Math.random() < 0.45) a = Math.atan2(P.vy, P.vx) + (Math.random() - 0.5) * 1.8;
    else a = Math.random() * TAU;
    const c = Math.cos(a), s = Math.sin(a), t = Math.min(hw / (Math.abs(c) || 1e-6), hh / (Math.abs(s) || 1e-6));
    return { x: cx + c * t, y: cy + s * t };
  },
  onScreen(x, y, pad) { const v = G.view, p = pad || 0; return Math.abs(x - G.cam.x) < v.w / 2 + p && Math.abs(y - G.cam.y) < v.h / 2 + p; },
  /** addition: true while the hero is dashing */
  dashing() { return !!(G.P && G.P.dashT > 0); }
});

/* ---------- hero ---------- */
function a_startDash(P, ix, iy, m) {
  const st = P.st || a_EMPTY;
  let dx = P.faceX || 1, dy = P.faceY || 0; if (m > 0.2) { dx = ix / m; dy = iy / m; }
  const l = Math.hypot(dx, dy) || 1; P.dashX = dx / l; P.dashY = dy / l;
  P.dashT = a_DASH_T; P.iframes = Math.max(P.iframes || 0, a_DASH_T + 0.1); P.dashCharges--; if (!(P.dashCd > 0)) P.dashCd = a_DASH_CD * (st.dashCd || 1);
  P._ghostT = 0;
  Fx.burst(P.x, P.y + P.r, { n: 8, color: '#bfb3a8', spd: 45, life: 0.4, size: 2, drag: 5, lit: true, ang: Math.atan2(-P.dashY, -P.dashX), spread: 1.6 });
  Fx.ring(P.x, P.y, 10, '#bff4ff', 0.18);
  Sfx.play('dash'); Haptic.buzz(10);
}
function a_updHero(dt) {
  const P = G.P; if (!P) return;
  P.px = P.x; P.py = P.y;
  if (P.vx == null) P.vx = 0; if (P.vy == null) P.vy = 0; if (P.r == null) P.r = 6;
  if (!(P.iframes > 0)) P.iframes = 0; // Run.update ticks iframes down
  if (!(P.dashT > 0)) P.dashT = 0;
  const st = P.st || a_EMPTY, ms = st.moveSpeed || 62, maxC = Math.max(0, (st.dashCharges != null ? st.dashCharges : 1) | 0);
  if (P.dashCharges == null) P.dashCharges = maxC; if (P.dashCd == null) P.dashCd = 0;
  let ix = 0, iy = 0;
  if (Input.enabled !== false) { ix = +Input.vec.x || 0; iy = +Input.vec.y || 0; }
  let m = Math.hypot(ix, iy); if (m > 1) { ix /= m; iy /= m; m = 1; }
  if (Input.dashPressed) { Input.dashPressed = false; if (P.dashT <= 0 && P.dashCharges > 0 && maxC > 0) a_startDash(P, ix, iy, m); }
  if (P.dashT > 0) {
    P.dashT -= dt; const k = clamp(P.dashT / a_DASH_T, 0, 1), sp = Math.max(215, ms * 3.5) * (0.5 + 0.7 * k);
    P.vx = P.dashX * sp; P.vy = P.dashY * sp;
    P._ghostT = (P._ghostT || 0) - dt;
    if (P._ghostT <= 0) { P._ghostT = 0.028; if (a_FX.ghosts.length > 12) a_FX.ghosts.shift(); a_FX.ghosts.push({ x: P.x, y: P.y, spr: P.spr, f: P.anim | 0, flip: !!P.flip, t: 0, life: 0.26 }); }
    if (P.dashT <= 0) { P.vx *= 0.45; P.vy *= 0.45; }
  } else {
    const tvx = ix * ms, tvy = iy * ms, rev = tvx * P.vx + tvy * P.vy < 0, k = m < 0.05 ? 24 : rev ? 32 : 19, f = 1 - Math.exp(-k * dt);
    P.vx += (tvx - P.vx) * f; P.vy += (tvy - P.vy) * f;
  }
  P.x += P.vx * dt; P.y += P.vy * dt;
  if (P.dashCharges < maxC) { P.dashCd -= dt; if (P.dashCd <= 0) { P.dashCharges++; P.dashCd = P.dashCharges < maxC ? a_DASH_CD : 0; } } else { P.dashCharges = Math.min(P.dashCharges, maxC); P.dashCd = 0; }
  if (m > 0.15) { P.faceX = ix / m; P.faceY = iy / m; if (Math.abs(ix) > 0.12) P.flip = ix < 0; }
  const sp = Math.hypot(P.vx, P.vy);
  if (sp > 8) P.anim = (P.anim || 0) + dt * (5 + sp / 9); else P.anim = 0;
  P.moving = sp > 8;
  // solid props push the hero out
  const b = a_E.tmp2, n = a_W.pgrid.collect(P.x, P.y, P.r + 28, b);
  for (let i = 0; i < n; i++) {
    const q = b[i]; if (!q.solid || q.removed) continue;
    const dx = P.x - q.x, dy = P.y - q.y, rr = q.r + P.r - 1, d2 = dx * dx + dy * dy;
    if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.01, push = rr - d; P.x += dx / d * push; P.y += dy / d * push; }
  }
}

/* ---------- enemies ---------- */
function a_ai(e, dt, sm, px, py) {
  const d = e.data, dx = px - e.x, dy = py - e.y, dd = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / dd, uy = dy / dd, sp = e.spd * sm;
  switch (e.ai) {
    case 'zigzag': { const a = Math.atan2(uy, ux) + Math.sin(e.t * 5.2 + d.ph) * 0.95; e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp; break; }
    case 'pack': { const a = Math.atan2(uy, ux) + d.side * clamp((dd - 24) / 95, 0, 1) * 1.15; e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp; break; }
    case 'dash': {
      if (d.st == null) { d.st = 0; d.tm = 1 + Math.random() * 1.6; }
      d.tm -= dt;
      if (d.st === 0) { e.vx = ux * sp; e.vy = uy * sp; e.tell = 0; if (d.tm <= 0) { if (dd < 140) { d.st = 1; d.tm = 0.55; } else d.tm = 0.4; } }
      else if (d.st === 1) { e.vx = -ux * 6; e.vy = -uy * 6; e.tell = 1; if (d.tm <= 0) { d.st = 2; d.tm = 0.42; d.dx = ux; d.dy = uy; e.tell = 0; } }
      else if (d.st === 2) { const k = sp * 3.6 * (0.45 + 0.8 * clamp(d.tm / 0.42, 0, 1)); e.vx = d.dx * k; e.vy = d.dy * k; if (d.tm <= 0) { d.st = 3; d.tm = 0.35; } }
      else { e.vx = ux * sp * 0.25; e.vy = uy * sp * 0.25; if (d.tm <= 0) { d.st = 0; d.tm = 1.3 + Math.random() * 1.4; } }
      break;
    }
    case 'ranged': {
      const want = d.range || 70; let mx = 0, my = 0;
      if (dd > want + 12) { mx = ux; my = uy; } else if (dd < want - 14) { mx = -ux; my = -uy; }
      mx += -uy * d.side * 0.6; my += ux * d.side * 0.6; const ml = Math.hypot(mx, my) || 1; e.vx = mx / ml * sp; e.vy = my / ml * sp;
      if (d.fire == null) d.fire = 1.2 + Math.random() * 2;
      d.fire -= dt; e.tell = d.fire < 0.45 ? 1 : 0;
      if (d.fire <= 0) {
        const sh = (e.def && e.def.shot) || a_EMPTY;
        d.fire = (sh.every || 3) * (0.85 + Math.random() * 0.3);
        if (Engine.onScreen(e.x, e.y, 6)) { const fs = sh.spd || 74, dm = sh.dmg != null ? sh.dmg * (e.dmg / ((e.def && e.def.dmg) || e.dmg || 1)) : e.dmg; Engine.spawnFoeShot({ x: e.x + ux * e.r, y: e.y - (e.fly ? 6 : 2) + uy * e.r, vx: ux * fs, vy: uy * fs, r: 3, dmg: dm, life: 4.5 }); Sfx.play('shoot', { pitch: 0.55, vol: 0.6 }); }
      }
      if (Math.random() < dt * 0.25) d.side = -d.side;
      break;
    }
    case 'cross': {
      if (d.cdx == null) { const tx = px + (Math.random() - 0.5) * 80, ty = py + (Math.random() - 0.5) * 80, a = Math.atan2(ty - e.y, tx - e.x); d.cdx = Math.cos(a); d.cdy = Math.sin(a); }
      e.vx = d.cdx * sp * 1.15; e.vy = d.cdy * sp * 1.15; break;
    }
    case 'burrow': {
      if (d.st == null) d.st = 0;
      if (d.st === 0) {
        e.hidden = true; e.harmless = true; e.vx = ux * sp * 1.35; e.vy = uy * sp * 1.35;
        d.dirt = (d.dirt || 0) - dt; if (d.dirt <= 0) { d.dirt = 0.09; a_part(e.x + (Math.random() - 0.5) * 6, e.y + e.r, (Math.random() - 0.5) * 20, -20 - Math.random() * 20, 0.35, 2, '#6b5640', 120, 1, true); }
        if (dd < 36) { d.st = 1; d.tm = 0.4; e.hidden = false; Fx.burst(e.x, e.y + e.r, { n: 10, colors: ['#7a6248', '#4e3d2c', '#a08766'], spd: 60, life: 0.5, size: 2, grav: 180, up: 50, lit: true }); Sfx.play('thud', { vol: 0.7 }); }
      } else if (d.st === 1) { e.hidden = false; e.harmless = true; e.vx = e.vy = 0; d.tm -= dt; if (d.tm <= 0) { d.st = 2; d.tm = 3.2 + Math.random(); e.harmless = false; } }
      else if (d.st === 2) { e.vx = ux * sp; e.vy = uy * sp; d.tm -= dt; if (d.tm <= 0 && dd > 44) { d.st = 3; d.tm = 0.35; e.harmless = true; } }
      else { e.vx = e.vy = 0; d.tm -= dt; if (d.tm <= 0) { d.st = 0; e.hidden = true; Fx.burst(e.x, e.y + e.r, { n: 6, colors: ['#7a6248', '#4e3d2c'], spd: 40, life: 0.4, size: 2, grav: 160, up: 30, lit: true }); } }
      break;
    }
    case 'thief': { if (d.fled || d.flee) { e.vx = -ux * sp * 1.4; e.vy = -uy * sp * 1.4; } else { e.vx = ux * sp * 1.1; e.vy = uy * sp * 1.1; } break; }
    case 'sideways': {
      if (d.sw == null) d.sw = 0.6 + Math.random() * 0.8;
      d.sw -= dt; if (d.sw <= 0) { d.sw = 0.8 + Math.random() * 0.7; d.side = -d.side; }
      const mx = ux * 0.55 - uy * d.side * 0.9, my = uy * 0.55 + ux * d.side * 0.9, l = Math.hypot(mx, my) || 1; e.vx = mx / l * sp; e.vy = my / l * sp; break;
    }
    default: e.vx = ux * sp; e.vy = uy * sp;
  }
}
function a_updEnemies(dt) {
  const P = G.P, en = G.enemies, gFrozen = G.freezeT > 0, kbF = Math.exp(-9 * dt), v = G.view;
  const relocR = Math.hypot(v.w, v.h) * 0.5 + 150, relocR2 = relocR * relocR, grid = a_E.grid, tmp = a_E.tmp, tmp2 = a_E.tmp2;
  const px = P ? P.x : 0, py = P ? P.y : 0, pr = P ? (P.r || 6) : 6;
  for (let i = 0; i < en.length; i++) {
    const e = en[i]; if (e.dead) continue;
    e.px = e.x; e.py = e.y;
    if (e.dying > 0) continue; // dawn burn: handled by the cosmetic updater
    e.t += dt; if (e.flash > 0) e.flash -= dt; if (e._flcd > 0) e._flcd -= dt;
    let sm = 1; const ed = e.data;
    if (e.slowT > 0) { e.slowT -= dt; sm *= ed.slowF != null ? clamp(ed.slowF, 0.1, 1) : 1 - clamp(e.slowAmt || 0.4, 0, 0.9); if (e.slowT <= 0) ed.slowF = null; }
    if (e.burnT > 0 && e.burnDps > 0) { // fallback burn (Run ticks its own burns through e.data.bDps)
      e.burnT -= dt; e.burnTick -= dt;
      if (e.burnTick <= 0) {
        e.burnTick = 0.5; Engine.damage(e, Math.max(1, (e.burnDps || 3) * 0.5), { burn: true, kb: 0 });
        a_part(e.x + (Math.random() - 0.5) * e.r, e.y - e.r, (Math.random() - 0.5) * 10, -30, 0.4, 1, Math.random() < 0.5 ? '#ffb347' : '#ff6a2a', 0, 1, false);
        if (e.dead) continue;
      }
    }
    if (e.freezeT > 0) e.freezeT -= dt;
    const frozen = (gFrozen && !e.boss) || e.freezeT > 0 || ed.frz > 0;
    if (gFrozen && e.boss) sm *= 0.35;
    let mx = 0, my = 0;
    if (!frozen && P) {
      const def = e.def;
      if (def && typeof def.update === 'function') {
        // custom brains (bosses, segments) move the enemy themselves and own their knockback
        try { def.update(e, dt); } catch (err) { a_err('enemy update ' + e.type, err); }
        e.anim += dt * (e.animSpd || 6);
      } else {
        a_ai(e, dt, sm, px, py); mx = e.vx; my = e.vy; e.anim += dt * (e.animSpd || 7);
        if (mx < -3) e.flip = true; else if (mx > 3) e.flip = false;
        e.x += (mx + e.kbx) * dt; e.y += (my + e.kby) * dt;
      }
    } else { e.x += e.kbx * dt; e.y += e.kby * dt; }
    e.kbx *= kbF; e.kby *= kbF;
    if (!e.boss && !e.hidden) { // separation (cheap: ≤ 4 neighbours)
      const n = grid.collect(e.x, e.y, e.r * 2 + 2, tmp); let c = 0;
      for (let j = 0; j < n && c < 4; j++) {
        const o = tmp[j]; if (o === e || o.dead || o.hidden) continue;
        const ddx = e.x - o.x, ddy = e.y - o.y, rr = (e.r + o.r) * 0.82, d2 = ddx * ddx + ddy * ddy;
        if (d2 >= rr * rr) continue; c++;
        if (d2 < 0.0001) { e.x += (Math.random() - 0.5); e.y += (Math.random() - 0.5); continue; }
        const dd = Math.sqrt(d2), push = (rr - dd) * 0.4, me = e.mass || 1, mo = o.mass || 1, we = mo / (me + mo), wo = 1 - we, nx = ddx / dd, ny = ddy / dd;
        e.x += nx * push * we; e.y += ny * push * we; o.x -= nx * push * wo; o.y -= ny * push * wo;
      }
    }
    if (!e.fly && !e.ghost && !e.hidden) { // solid props
      const n = a_W.pgrid.collect(e.x, e.y, e.r + 24, tmp2);
      for (let j = 0; j < n; j++) {
        const q = tmp2[j]; if (!q.solid || q.removed) continue;
        const ddx = e.x - q.x, ddy = e.y - q.y, rr = q.r + e.r, d2 = ddx * ddx + ddy * ddy;
        if (d2 < rr * rr) { const dd = Math.sqrt(d2) || 0.01, push = rr - dd; e.x += ddx / dd * push; e.y += ddy / dd * push; }
      }
    }
    if (!P) continue;
    const hx = px - e.x, hy = py - e.y, hd2 = hx * hx + hy * hy;
    if (!frozen && !e.hidden && !e.harmless && G.mode === 'run') { // contact
      const rr = e.r + pr - 2;
      if (hd2 < rr * rr) {
        if (P.iframes <= 0) { try { Run.hurt(e.dmg, e); } catch (err) { a_err('Run.hurt', err); } }
        if (e.ai === 'thief' && !e.data.stole && !e.data.flee) a_steal(e);
      }
    }
    if (!e.boss && hd2 > relocR2) { // keep the pressure: bring stragglers back onto the spawn ring
      if (e.ai === 'cross' || e.data.fled || e.data.flee || e.noRelocate) { e.dead = true; e.gone = true; if (e.data.stolen) Bus.emit('thiefEscaped', e); }
      else { const s = Engine.spawnRing(); e.x = e.px = s.x; e.y = e.py = s.y; e.kbx = e.kby = 0; }
    }
  }
  // big bodies (bosses, minibosses) shove the small fry out of their sprite
  const big = a_E.big;
  for (let b = 0; b < big.length; b++) {
    const B = big[b]; if (B.dead || B.hidden) continue;
    const n = grid.collect(B.x, B.y, B.r + 14, tmp);
    for (let j = 0; j < n; j++) {
      const o = tmp[j]; if (o.dead || o.hidden) continue;
      const ddx = o.x - B.x, ddy = o.y - B.y, rr = (B.r + o.r) * 0.85, d2 = ddx * ddx + ddy * ddy;
      if (d2 < rr * rr) { const dd = Math.sqrt(d2) || 0.01, push = (rr - dd) * 0.5; o.x += ddx / dd * push; o.y += ddy / dd * push; }
    }
  }
}
/** a thief grabs a little gold once (max(2, 6 %), at most 15), then runs; killing it drops the gold again */
function a_steal(e) {
  const d = e.data; if (d.stole) return; d.stole = true; d.fled = true; if (!G.run) return;
  const g = Math.max(0, G.run.gold | 0), take = Math.min(g, 15, Math.max(2, Math.round(g * 0.06)));
  d.stolen = (d.stolen || 0) + take; G.run.gold = g - take;
  const P = G.P;
  if (take > 0 && P) { const t = { x: P.x, y: P.y - 24, v: take, crit: false, big: false, t: 0, e: null, last: a_E.simT, str: '\u2212' + take, col: '#ffd34a', sc: 1, pop: true }; if (G.texts.length >= 40) G.texts.shift(); G.texts.push(t); }
  Fx.burst(e.x, e.y, { n: 6, color: '#ffd34a', spd: 50, life: 0.4, size: 1 }); if (take > 0) Sfx.play('coin', { pitch: 0.6 }); Bus.emit('steal', { e, gold: take });
}

/* ---------- shots ---------- */
function a_endShot(s) {
  if (s.dead) return; s.dead = true;
  if (typeof s.onEnd === 'function') { try { s.onEnd(s); } catch (err) { a_err('shot onEnd ' + s.src, err); } }
}
function a_tryHit(s, o, isProp) {
  let m = s._hits; if (!m) m = s._hits = new Map();
  const last = m.get(o), now = a_E.simT;
  if (last !== undefined) { if (!(s.hitCd > 0) || now - last < s.hitCd) return false; }
  m.set(o, now);
  if (m.size > 96) { for (const [k, t] of m) if (now - t > Math.max(0.5, s.hitCd || 0)) m.delete(k); }
  if (isProp) {
    try { Combat.hitProp(o, s); } catch (err) { a_err('Combat.hitProp', err); }
    o.flash = 0.08; o.shk = 0.14; return true;
  }
  a_E.curShot = s;
  try { Combat.hit(o, s); } catch (err) { a_err('Combat.hit', err); }
  a_E.curShot = null;
  if (typeof s.onHit === 'function') { try { s.onHit(s, o); } catch (err) { a_err('shot onHit ' + s.src, err); } }
  s.pierce -= 1; if (s.pierce <= 0) a_endShot(s);
  return true;
}
function a_updShots(dt) {
  const S = G.shots, P = G.P, grid = a_E.grid, tmp = a_E.tmp, tmp2 = a_E.tmp2, big = a_E.big, cx = P ? P.x : G.cam.x, cy = P ? P.y : G.cam.y;
  for (let i = 0; i < S.length; i++) {
    const s = S[i]; if (s.dead) continue;
    s.px = s.x; s.py = s.y; s.t += dt; s.life -= dt;
    if (typeof s.update === 'function') { try { s.update(s, dt); } catch (err) { a_err('shot update ' + s.src, err); s.update = null; } }
    else { s.x += s.vx * dt; s.y += s.vy * dt; }
    if (s.dead) continue;
    if (s.life <= 0 || s.pierce <= 0 || dist2(s.x, s.y, cx, cy) > 640 * 640) { a_endShot(s); continue; }
    if (s.noHit || !(s.r > 0)) continue;
    const n = grid.collect(s.x, s.y, s.r + 14, tmp);
    for (let j = 0; j < n && !s.dead; j++) {
      const e = tmp[j]; if (e.dead || e.hidden || e.dying > 0) continue;
      const rr = s.r + e.r, ddx = e.x - s.x, ddy = e.y - s.y; if (ddx * ddx + ddy * ddy < rr * rr) a_tryHit(s, e, false);
    }
    for (let j = 0; j < big.length && !s.dead; j++) {
      const e = big[j]; if (e.dead || e.hidden || e.dying > 0) continue;
      const rr = s.r + e.r, ddx = e.x - s.x, ddy = e.y - s.y; if (ddx * ddx + ddy * ddy < rr * rr) a_tryHit(s, e, false);
    }
    if (s.dead || s.chip === false) continue;
    const np = a_W.pgrid.collect(s.x, s.y, s.r + 24, tmp2);
    for (let j = 0; j < np; j++) {
      const q = tmp2[j]; if (q.kind === 'decor' || !(q.hp > 0) || q.removed) continue;
      const rr = s.r + q.r; if (dist2(s.x, s.y, q.x, q.y) < rr * rr) a_tryHit(s, q, true);
    }
  }
}
function a_updFoeShots(dt) {
  const F = G.foeShots, P = G.P, tmp2 = a_E.tmp2;
  for (let i = 0; i < F.length; i++) {
    const f = F[i]; if (f.dead) continue;
    f.px = f.x; f.py = f.y; f.t += dt; f.life -= dt;
    if (typeof f.update === 'function') { try { f.update(f, dt); } catch (err) { a_err('foeShot update', err); f.update = null; } } else { f.x += f.vx * dt; f.y += f.vy * dt; }
    if (f.life <= 0) { f.dead = true; continue; }
    if (P && P.iframes <= 0 && G.mode === 'run') {
      const rr = f.r + (P.r || 6) - 1.5;
      if (dist2(f.x, f.y, P.x, P.y) < rr * rr) {
        f.dead = true; try { Run.hurt(f.dmg, f); } catch (err) { a_err('Run.hurt', err); }
        Fx.burst(f.x, f.y, { n: 6, colors: ['#ff3d8b', '#ffd0e4'], spd: 50, life: 0.3, size: 1 }); continue;
      }
    }
    if (!f.ghost) {
      const n = a_W.pgrid.collect(f.x, f.y, f.r + 24, tmp2);
      for (let j = 0; j < n; j++) { const q = tmp2[j]; if (q.solid && !q.removed && dist2(f.x, f.y, q.x, q.y) < Math.pow(q.r + f.r, 2)) { f.dead = true; Fx.burst(f.x, f.y, { n: 5, colors: ['#ff3d8b', '#ffd0e4'], spd: 40, life: 0.25, size: 1 }); break; } }
    }
  }
}

/* ---------- pickups ---------- */
function a_collect(p) {
  p.dead = true;
  if (p.kind === 'gem') { a_E.gemCount--; if (p === a_E.bigGem) a_E.bigGem = null; Sfx.play('gem'); }
  else if (p.kind === 'coin') Sfx.play('coin');
  const c = p.kind === 'gem' ? a_GEM_COL[a_gemTier(p.val)] : p.kind === 'coin' ? '#ffd34a' : '#ffffff';
  a_part(p.x, p.y - 2, (Math.random() - 0.5) * 30, -40, 0.25, 1, c, 0, 2, false);
  Bus.emit('pickup', p);
}
function a_updPickups(dt) {
  const PK = G.pickups, P = G.P, st = P && P.st || a_EMPTY, mag = Math.max(0, st.magnet != null ? st.magnet : 30), mag2 = mag * mag, vac = G.vacuumT > 0;
  const fr = Math.exp(-5 * dt);
  for (let i = 0; i < PK.length; i++) {
    const p = PK[i]; if (p.dead) continue;
    p.px = p.x; p.py = p.y; p.t += dt; if (p.pulse > 0) p.pulse -= dt;
    if (p.vz || p.z > 0) { p.vz -= 320 * dt; p.z += p.vz * dt; if (p.z <= 0) { p.z = 0; p.vz = p.vz < -50 ? -p.vz * 0.32 : 0; } }
    if (p.vx || p.vy) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= fr; p.vy *= fr; if (Math.abs(p.vx) + Math.abs(p.vy) < 1) p.vx = p.vy = 0; }
    if (!P || G.mode !== 'run') continue;
    const dx = P.x - p.x, dy = P.y - p.y, d2 = dx * dx + dy * dy;
    if (!p.pull && p.kind !== 'chest' && (vac || d2 < mag2)) { p.pull = true; p.ps = -50; }
    if (p.pull) {
      p.ps = Math.min(p.ps + 640 * dt, 520); const d = Math.sqrt(d2) || 1, step = p.ps * dt;
      if (step >= d) { p.x = P.x; p.y = P.y; } else { p.x += dx / d * step; p.y += dy / d * step; }
    }
    const rr = (P.r || 6) + p.r + 2;
    if (dist2(p.x, p.y, P.x, P.y) < rr * rr) a_collect(p);
  }
}

/* ---------- interactable props ---------- */
function a_updProps(dt) {
  const P = G.P; if (!P) return;
  const b = a_E.tmp2, n = a_W.pgrid.collect(P.x, P.y, 80, b);
  for (let i = 0; i < n; i++) {
    const q = b[i]; if (q.kind === 'decor' || q.removed) continue; const def = q.def; if (!def) continue;
    const reach = q.r + (P.r || 6) + (def.reach != null ? def.reach : 10);
    q.near = dist2(q.x, q.y, P.x, P.y) < reach * reach;
    if (q.near && typeof def.near === 'function') { try { def.near(q, dt); } catch (err) { a_err('prop near ' + q.kind, err); } }
  }
  const all = G.props;
  for (let i = 0; i < all.length; i++) {
    const q = all[i]; if (q.flash > 0) q.flash -= dt; if (q.shk > 0) q.shk -= dt;
    if (q.near && dist2(q.x, q.y, P.x, P.y) > 120 * 120) q.near = false;
  }
}
function a_compact(arr) { let j = 0; for (let i = 0; i < arr.length; i++) { const o = arr[i]; if (!o.dead) arr[j++] = o; } arr.length = j; }

function a_buildGrid() {
  const g = a_E.grid, en = G.enemies, big = a_E.big; g.clear(); big.length = 0;
  for (let i = 0; i < en.length; i++) { const e = en[i]; if (e.dead) continue; if (e.r > 14) big.push(e); else if (!e.hidden) g.insert(e); }
}
/** one fixed simulation step (only while G.mode === 'run') */
function a_step(dt) {
  a_E.simT += dt;
  try { Run.update(dt); } catch (e) { a_err('Run.update', e); }
  if (G.mode !== 'run') return;
  a_updHero(dt);
  const P = G.P; if (P) a_worldUpdate(P.x, P.y);
  a_buildGrid();
  a_updEnemies(dt);
  a_updShots(dt);
  a_updFoeShots(dt);
  a_updPickups(dt);
  a_updProps(dt);
  a_updFx(dt);
  if (G.freezeT > 0) G.freezeT = Math.max(0, G.freezeT - dt);
  if (G.vacuumT > 0) G.vacuumT = Math.max(0, G.vacuumT - dt);
  a_compact(G.enemies); a_compact(G.shots); a_compact(G.foeShots); a_compact(G.pickups);
  if (P && P.hp > 0 && P.maxHp > 0 && P.hp / P.maxHp < 0.3) { a_E.heartT -= dt; if (a_E.heartT <= 0) { a_E.heartT = 0.5 + 0.6 * (P.hp / P.maxHp) / 0.3; Sfx.play('heart'); } } else a_E.heartT = 0;
}

/* ------------------------------------------------------------------ Engine: loop, camera, rendering ------------------------------------------------------------------ */
const a_RUNISH = { run: 1, pause: 1, levelup: 1, chest: 1, shrine: 1, dead: 1, win: 1 };
const a_showRun = () => !!(G.P && a_RUNISH[G.mode]);

function a_resize() {
  const E = a_E, cv = E.cv; if (!cv) return;
  const rc = cv.getBoundingClientRect(), cw = Math.max(1, rc.width || window.innerWidth || 1), ch = Math.max(1, rc.height || window.innerHeight || 1);
  const dpr = Math.min(clamp(window.devicePixelRatio || 1, 1, 4), E.lowDpr ? 2 : 4), pw = Math.max(1, Math.round(cw * dpr)), ph = Math.max(1, Math.round(ch * dpr));
  if (pw === E.pw && ph === E.ph && G.view.dpr === dpr && E.buf) return;
  cv.width = pw; cv.height = ph; E.pw = pw; E.ph = ph;
  const S = Math.max(2, Math.floor(Math.min(pw, ph) / 200)), w = Math.ceil(pw / S), h = Math.ceil(ph / S);
  Object.assign(G.view, { w, h, S, dpr, portrait: ch >= cw, cssW: cw, cssH: ch, pw, ph });
  E.bw = w + 3; E.bh = h + 3;
  if (!E.buf) { E.buf = Gfx.canvas(E.bw, E.bh); E.lm = Gfx.canvas(E.bw, E.bh); }
  E.buf.width = E.bw; E.buf.height = E.bh; E.lm.width = E.bw; E.lm.height = E.bh;
  E.bx = E.buf.getContext('2d'); E.lx = E.lm.getContext('2d'); E.bx.imageSmoothingEnabled = false; E.lx.imageSmoothingEnabled = false;
  E.ctx.imageSmoothingEnabled = false;
}

function a_frame(t) {
  requestAnimationFrame(a_frame);
  const E = a_E;
  if (!E.last) E.last = t;
  let ft = (t - E.last) / 1000;
  if ((G.settings.fps30 || G.mode !== 'run') && ft < 1 / 30 - 0.005) return; // battery saver (and menus): every other vsync
  E.last = t;
  ft = clamp(ft, 0, 0.25);
  if (Math.abs(ft - 1 / 60) < 0.002) ft = 1 / 60; else if (Math.abs(ft - 1 / 30) < 0.003) ft = 1 / 30;
  const c0 = performance.now();
  E.realT += ft;
  if (G.mode === 'run') {
    if (a_FX.hitstop > 0) a_FX.hitstop -= ft;
    else {
      const T = a_test(), fast = T && T.fast > 0 ? T.fast : 1, maxN = 8 * fast; let n = 0;
      E.acc += ft * fast;
      while (E.acc >= DT && n < maxN) { a_step(DT); E.acc -= DT; n++; if (G.mode !== 'run') { E.acc = 0; break; } }
      if (n >= maxN) E.acc = 0;
      E.steps += n;
    }
    E.alpha = clamp(E.acc / DT, 0, 1);
  } else { E.acc = 0; E.alpha = 1; }
  try { a_cosmetic(ft); } catch (e) { a_err('cosmetic', e); }
  if (Engine.backdrop !== false || a_showRun()) { try { a_render(ft); } catch (e) { a_err('render', e); } }
  G.lights.length = 0;
  // perf bookkeeping + adaptive quality
  const cpu = performance.now() - c0; E.cpuAcc += cpu; E.fpsN++; E.fpsT += ft;
  if (E.fpsT >= 1) { Engine.stats.fps = Math.round(E.fpsN / E.fpsT); Engine.stats.cpu = +(E.cpuAcc / E.fpsN).toFixed(2); Engine.stats.lowQ = E.lowQ; Engine.stats.steps = E.steps; Engine.stats.lights = E.stLights || 0; E.fpsN = 0; E.fpsT = 0; E.cpuAcc = 0; E.steps = 0; }
  const q = G.settings.quality;
  if (q === 'low') E.lowQ = true; else if (q === 'high') E.lowQ = false;
  else if (G.mode === 'run' && !document.hidden) {
    E.ema = E.ema * 0.94 + ft * 1000 * 0.06;
    const lim = G.settings.fps30 ? 40 : 22;
    if (E.ema > lim) { E.slowFor += ft; if (E.slowFor > 2 && !E.lowQ) E.lowQ = true; } else E.slowFor = 0;
  }
  // low quality also renders at ≤ 2× device pixels; switched only while the world is still (menus, level-up), never mid-fight
  if (E.lowDpr !== E.lowQ && G.mode !== 'run') { E.lowDpr = E.lowQ; a_resize(); }
}

function a_cosmetic(ft) {
  const FX = a_FX, run = G.mode === 'run';
  // screen shake (trauma², smooth noise, sub-art-pixel thanks to the fractional camera)
  if (FX.trauma > 0) FX.trauma = Math.max(0, FX.trauma - ft * 1.5);
  const amp = G.settings.shake ? Math.pow(FX.trauma, 1.4) * 7 : 0, rt = a_E.realT;
  FX.shx = amp * (Math.sin(rt * 61.3) * 0.65 + Math.sin(rt * 23.9 + 1.3) * 0.35);
  FX.shy = amp * (Math.sin(rt * 53.7 + 2.1) * 0.65 + Math.sin(rt * 31.1) * 0.35);
  if (FX.flashT > 0) FX.flashT -= ft;
  if (G.P && G.P._hurtT > 0) G.P._hurtT -= ft;
  // load shedding: Run owns G.loadshed (seconds left); Engine owns the look and the sound of the grid going down
  const E = a_E, lsOn = G.loadshed > 0 && a_showRun();
  if (lsOn !== E.lsOn) { E.lsOn = lsOn; E.lsT = 0; if (a_showRun()) Sfx.play(lsOn ? 'powerdown' : 'powerup'); }
  E.lsT += ft; E.ls = clamp(E.ls + (lsOn ? ft : -ft) / 0.6, 0, 1);
  if (G.P && G.P.dead) G.P._deadT = (G.P._deadT || 0) + ft; else if (G.P) G.P._deadT = 0;
  // dawn sweep: burns everything the light passes
  if (FX.dawnT >= 0) {
    FX.dawnT += ft;
    const v = G.view, k = clamp(FX.dawnT / 1.3, 0, 1), front = G.cam.x + v.w / 2 + 10 - (v.w + 60) * k, en = G.enemies;
    for (let i = 0; i < en.length; i++) {
      const e = en[i]; if (e.dead) continue;
      if (!(e.dying > 0) && (e.x > front || k >= 1)) e.dying = 0.3 + Math.random() * 0.2;
      if (e.dying > 0) {
        e.dying -= ft;
        if (Math.random() < 0.3) a_part(e.x + (Math.random() - 0.5) * e.r * 2, e.y - e.r, (Math.random() - 0.5) * 16, -40 - Math.random() * 30, 0.5, 1, Math.random() < 0.5 ? '#ffd27a' : '#ff9a3c', 0, 1, false);
        if (e.dying <= 0) { e.dying = 0; if (e.boss || (e.data && e.data.head)) { e.dead = true; e.gone = true; } else Engine.kill(e, a_DAWN); }
      }
    }
    a_compact(en);
    if (!run) a_updFx(ft);
  }
  // ambient particles: falling petals / snow (Art.look().petals) + fireflies
  if (run || !a_showRun()) a_updAmbient(ft);
  // joystick fade + safety release under menus
  const J = a_I.joy;
  if (J.on && G.mode !== 'run') a_joyRelease();
  J.a = clamp(J.a + (J.on ? ft * 10 : -ft * 6), 0, 1);
}

function a_updAmbient(ft) {
  const look = a_look(), A = a_FX.amb, v = G.view, cx = G.cam.x, cy = G.cam.y, hw = v.w / 2 + 24, hh = v.h / 2 + 24;
  const F = a_FX.fog, fw = v.w / 2 + 100, fh = v.h / 2 + 50;
  if (look.fog) {
    while (F.length < 6) F.push({ x: cx + rand(-fw, fw), y: cy + rand(-fh, fh), a: rand(0.07, 0.12), s: rand(3, 7) });
    for (const f of F) { f.x += f.s * ft; if (f.x < cx - fw) f.x += fw * 2; else if (f.x > cx + fw) f.x -= fw * 2; if (f.y < cy - fh) f.y += fh * 2; else if (f.y > cy + fh) f.y -= fh * 2; }
  } else F.length = 0;
  const wantP = look.petals ? (a_E.lowQ ? 18 : 40) : 0, wantF = a_E.lowQ ? 5 : 11, wantE = a_showRun() ? 0 : 9;
  let np = 0, nf = 0, ne = 0; for (const a of A) a.k === 0 ? np++ : a.k === 1 ? nf++ : ne++;
  while (ne < wantE) { // pairs of eyes that open, look around and close again (title backdrop only)
    const ang = Math.random() * TAU, r = rand(0.35, 0.95); A.push({ k: 2, x: cx + Math.cos(ang) * hw * r, y: cy + Math.sin(ang) * hh * r, ph: Math.random() * TAU, s: rand(0.7, 1.3), t: -rand(0, 6), col: Math.random() < 0.25 ? '#ff4a4a' : '#ffd25a', w: Math.random() < 0.3 ? 3 : 2 }); ne++;
  }
  while (np < wantP) { A.push({ k: 0, x: cx + rand(-hw, hw), y: cy + rand(-hh, hh), ph: Math.random() * TAU, s: rand(0.6, 1.2), t: 0 }); np++; }
  while (nf < wantF) { A.push({ k: 1, x: cx + rand(-hw, hw), y: cy + rand(-hh, hh), ph: Math.random() * TAU, s: rand(0.6, 1.2), t: 0, vx: 0, vy: 0 }); nf++; }
  for (let i = A.length - 1; i >= 0; i--) {
    const a = A[i]; a.t += ft;
    if (a.k === 2) { if (a.t > 7 || wantE === 0) { A.splice(i, 1); continue; } a.x += 4 * ft; continue; }
    if (a.k === 0) { if (np > wantP) { A.splice(i, 1); np--; continue; } a.x += (9 + Math.sin(a.t * 1.7 + a.ph) * 10) * a.s * ft; a.y += 15 * a.s * ft; }
    else { a.vx += (Math.random() - 0.5) * 60 * ft; a.vy += (Math.random() - 0.5) * 60 * ft; a.vx *= 0.98; a.vy *= 0.98; a.x += a.vx * ft; a.y += a.vy * ft; }
    if (a.x < cx - hw) a.x += hw * 2; else if (a.x > cx + hw) a.x -= hw * 2;
    if (a.y < cy - hh) a.y += hh * 2; else if (a.y > cy + hh) a.y -= hh * 2;
  }
}

function a_camera(ft) {
  const P = G.P, E = a_E, al = E.alpha;
  const hx = P.px != null ? P.px + (P.x - P.px) * al : P.x, hy = P.py != null ? P.py + (P.y - P.py) * al : P.y;
  if (G.mode === 'run') {
    const tl = clamp((P.vx || 0) * 0.3, -24, 24), tly = clamp((P.vy || 0) * 0.3, -24, 24), f = 1 - Math.exp(-3 * ft);
    E.camLX += (tl - E.camLX) * f; E.camLY += (tly - E.camLY) * f;
  }
  G.cam.x = hx + E.camLX; G.cam.y = hy + E.camLY;
  return [hx, hy];
}
function a_attract(ft) {
  const E = a_E;
  if (!a_W.attract) { // title screen backdrop: drift slowly over the first stage at night, eyes watching from the dark
    const st = (Content.STAGES && Content.STAGES[0]) || { id: 'pretoria' };
    World.reset(st); a_W.attract = true; E.attractT = 0;
  }
  E.attractT += ft;
  G.cam.x = E.attractT * 12; G.cam.y = Math.sin(E.attractT * 0.05) * 80;
  a_worldUpdate(G.cam.x, G.cam.y);
}

function a_darkness() {
  const look = a_look(); let k;
  if (!a_showRun()) k = 0.9;
  else { const t = G.time || 0; k = t < 360 ? 0.34 + 0.66 * easeInOut(t / 360) : t < 540 ? 1 : 1 - 0.1 * clamp((t - 540) / 60, 0, 1); }
  let d = look.night * k * 0.9;
  if (G.boss && (G.time || 0) > 780) d = Math.min(0.92, d + 0.08);
  d = lerp(d, 0.95, a_smooth(a_E.ls)); // load shedding: near-black
  if (a_FX.dawnT >= 0) d *= 1 - a_smooth(a_FX.dawnT / 2.4);
  return clamp(d, 0, 0.95);
}
function a_ambientColor() {
  const look = a_look(), t = a_showRun() ? (G.time || 0) : 999;
  let c = t < 300 ? a_mix(look.dusk || a_mix(look.ambient, '#5a2a44', 0.55), look.ambient, a_smooth(t / 300)) : look.ambient;
  if (G.boss && t > 780) c = a_mix(c, '#4a0716', clamp((t - 780) / 40, 0, 0.85));
  if (a_E.ls > 0) c = a_mix(c, '#03050e', a_smooth(a_E.ls));
  return c;
}

/* light list (pooled records) */
function a_L(x, y, r, color, a, glow) {
  const E = a_E; if (E.nL >= (E.lowQ ? 70 : 220)) return;
  let L = E.lights[E.nL]; if (!L) L = E.lights[E.nL] = { x: 0, y: 0, r: 0, color: null, a: 1, glow: 0 };
  L.x = x; L.y = y; L.r = r; L.color = color; L.a = a; L.glow = glow || 0; E.nL++;
}
const a_on = (x, y, pad) => x > a_E.ox - pad && x < a_E.ox + a_E.bw + pad && y > a_E.oy - pad && y < a_E.oy + a_E.bh + pad;
const a_ix = o => (o.px != null ? o.px + (o.x - o.px) * a_E.alpha : o.x);
const a_iy = o => (o.py != null ? o.py + (o.y - o.py) * a_E.alpha : o.y);

function a_collectLights(hx, hy, showRun) {
  const E = a_E, look = a_look(); E.nL = 0;
  if (showRun && G.P) {
    let la = 1; // the lantern survives load shedding, with a nervous flicker as the grid drops
    if (E.lsOn && E.lsT < 1.4) la = Math.sin(E.realT * 41) * Math.sin(E.realT * 12.7) > 0.3 ? 0.6 : 1;
    a_L(hx, hy - 4, 92 + Math.sin(E.realT * 6.3) * 1.2 + Math.sin(E.realT * 2.1) * 1.5, look.lantern, la, 0.2 * la);
  }
  else a_L(G.cam.x + 30, G.cam.y - 40, 70, look.lantern, 0.45, 0.08);
  for (const L of G.lights) a_L(L.x, L.y, L.r, L.color, L.a, L.color ? 0.5 : 0);
  for (const f of a_FX.flares) { const k = 1 - f.t / f.life; a_L(f.x, f.y, f.r * (0.7 + 0.3 * k), f.color, k, 0.7 * k); }
  for (const b of a_FX.bolts) { const k = 1 - b.t / b.life; a_L((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, 30, b.color, 0.8 * k, 0.5 * k); }
  const lk = a_lampK();
  if (lk > 0.02) for (const p of G.props) {
    const li = p.light || (p.def && p.def.light); if (!li || p.removed || !a_on(p.x, p.y, 70)) continue;
    if (p.kind === 'windpump' && p.used) continue;
    const fl = li.flicker ? 1 + Math.sin(E.realT * 9 + p.x) * 0.05 : 1, a = (li.a != null ? li.a : 0.9) * lk;
    a_L(p.x + (li.dx || 0), p.y + (li.dy || 0) - (li.h || 8), (li.r || 40) * fl, li.color || '#ffd9a0', a, (li.glow != null ? li.glow : 0.35) * lk);
  }
  if (!showRun) { for (const a of a_FX.amb) if (a.k === 1) a_L(a.x, a.y, 10, '#d8ff7a', 0.35 + 0.3 * Math.sin(a.t * 3 + a.ph), 0.5); return; }

  for (const e of G.enemies) {
    if (e.dead || e.hidden || !(e.elite || e.miniboss || e.boss || e.def && e.def.light) || !a_on(e.x, e.y, 40)) continue;
    const li = e.def && e.def.light; a_L(a_ix(e), a_iy(e) - e.r, li ? li.r : e.boss ? 60 : 30, li ? li.color : '#ffd34a', li ? li.a || 0.8 : 0.55, 0.25);
  }
  for (const f of G.foeShots) if (!f.dead && a_on(f.x, f.y, 16)) a_L(a_ix(f), a_iy(f), 14, f.color || '#ff3d8b', 0.7, 0.55);
  let nS = 0, nG = 0; const capS = E.lowQ ? 24 : 70, capG = E.lowQ ? 16 : 48;
  for (const s of G.shots) {
    if (s.dead || !a_on(s.x, s.y, 20) || ++nS > capS) continue; const li = s.light;
    if (li === false) continue;
    if (li) a_L(a_ix(s), a_iy(s), li.r || 16, li.color || '#ffe9b0', li.a != null ? li.a : 0.8, li.glow != null ? li.glow : 0.5);
    else if (s.spr) a_L(a_ix(s), a_iy(s), 11, Gfx.paletteOf(a_spr(s.spr, 0)).glow, 0.55, 0.42);
  }
  for (const p of G.pickups) {
    if (p.dead || !a_on(p.x, p.y, 16)) continue;
    if (p.kind === 'gem') { if (p.big || ++nG <= capG) a_L(a_ix(p), a_iy(p) - 2, p.big ? 26 : 9, a_GEM_COL[a_gemTier(p.val)], p.big ? 0.9 : 0.45, p.big ? 0.6 : 0.45); }
    else if (p.kind === 'chest') a_L(a_ix(p), a_iy(p) - 4, 34, '#ffd34a', 0.9, 0.5);
    else a_L(a_ix(p), a_iy(p) - 2, 12, p.kind === 'coin' ? '#ffd34a' : '#fff2d0', 0.5, 0.35);
  }
  for (const a of a_FX.amb) if (a.k === 1) a_L(a.x, a.y, 10, '#d8ff7a', 0.35 + 0.3 * Math.sin(a.t * 3 + a.ph), 0.5);
}

/* ---- drawing helpers ---- */
const a_isPh = cv => cv === c_placeholder();
function a_enemyFrame(e) { return (G.freezeT > 0 && !e.boss) || e.freezeT > 0 ? (e.frame || 0) : ((e.frame || 0) + (e.anim | 0)); }
function a_drawEnemy(b, e, ox, oy) {
  const x = a_ix(e), y = a_iy(e), def = e.def, sc = e.scale || 1;
  if (e.hidden) { // burrowing: a moving dirt hump
    const sx = Math.round(x - ox), sy = Math.round(y + e.r - oy); b.fillStyle = '#4a3828'; b.fillRect(sx - 3, sy - 2, 6, 2); b.fillStyle = '#6e5640'; b.fillRect(sx - 2, sy - 3, 4, 1); e._dw = 0; return;
  }
  const lift = e.fly ? 6 + Math.round(Math.sin(e.t * 4 + e.data.ph) * 1.5) : 0;
  const sx = x - ox, sy = y + e.r - lift - oy;
  if (def && typeof def.draw === 'function') {
    try { if (def.draw(b, e, Math.round(x - ox), Math.round(y - oy)) !== false) { e._dw = 0; return; } } catch (err) { a_err('draw ' + e.type, err); def.draw = null; }
  }
  const f = a_enemyFrame(e), base = a_spr(e.spr, f), cv = e.flip ? Gfx.flipOf(base) : base;
  const w = Math.round(cv.width * sc), h = Math.round(cv.height * sc); let dx = Math.round(sx - w / 2), dy = Math.round(sy - h);
  if (e.tell && ((a_E.realT * 14) | 0) % 2) dx += 1;
  e._dx = dx; e._dy = dy; e._dw = w; e._dh = h; e._f = f; e._cv = cv;
  if (e.data && e.data.st === 1 && e.ai === 'burrow') b.globalAlpha = 0.55;
  if (e.dying > 0) b.globalAlpha = clamp(e.dying / 0.3, 0, 1);
  const bigHit = e.flash > 0 && (e.boss || e.miniboss);
  if (e.flash > 0 && !bigHit) b.drawImage(Gfx.whiteOf(cv), dx, dy, w, h);
  else if (bigHit) { // big bodies: warm tint + hot rim, never a white blob
    b.drawImage(cv, dx, dy, w, h); b.globalAlpha = 0.42; b.drawImage(Gfx.tintOf(cv, '#ffb066'), dx, dy, w, h); b.globalAlpha = 1;
    b.drawImage(Gfx.ringOf(cv, '#fff0c8'), dx - sc, dy - sc, w + 2 * sc, h + 2 * sc);
  }
  else if (e.elite || e.miniboss) { const o = Gfx.outlineOf(cv, '#ffd34a'); b.drawImage(o, dx - sc, dy - sc, w + 2 * sc, h + 2 * sc); }
  else b.drawImage(cv, dx, dy, w, h);
  if (e.dying > 0) { b.drawImage(Gfx.tintOf(cv, '#ffb35a'), dx, dy, w, h); }
  else if (e.flash <= 0) {
    if ((G.freezeT > 0 && !e.boss) || e.freezeT > 0) { b.globalAlpha = 0.55; b.drawImage(Gfx.tintOf(cv, '#a8ecff'), dx, dy, w, h); }
    else if (e.tell && ((a_E.realT * 10) | 0) % 2) { b.globalAlpha = 0.6; b.drawImage(Gfx.tintOf(cv, '#ff5a5a'), dx, dy, w, h); }
    else if (e.burnT > 0 && ((a_E.realT * 8) | 0) % 2) { b.globalAlpha = 0.35; b.drawImage(Gfx.tintOf(cv, '#ff8a2a'), dx, dy, w, h); }
  }
  b.globalAlpha = 1;
}
function a_drawProp(b, p, ox, oy) {
  let f = p.frame || 0;
  if (p.kind === 'windpump') { if (!p.used) f = (a_E.realT * 7) | 0; }
  else if (p.anim) f = (a_E.realT * p.anim) | 0;
  else if (p.def && p.def.anim && !p.used) f = (a_E.realT * p.def.anim) | 0;
  const cv = a_spr(p.spr, f); let x = p.x - ox; const y = p.y + p.r - oy;
  if (p.shk > 0) x += Math.sin(a_E.realT * 90) * 1.2;
  const w = cv.width, h = cv.height, dx = Math.round(x - w / 2), dy = Math.round(y - h);
  if (p.used && p.kind === 'windpump') b.globalAlpha = 0.75;
  b.drawImage(p.flash > 0 ? Gfx.whiteOf(cv) : cv, dx, dy);
  b.globalAlpha = 1;
  p._dx = dx; p._dy = dy; p._f = f;
}
function a_drawPickup(b, p, ox, oy) {
  if (p.kind === 'gem') p.spr = a_GEM_KEY[p.big ? 3 : a_gemTier(p.val)];
  const f = p.kind === 'coin' ? ((p.t * 9 + p.ph) | 0) : 0, cv = a_spr(p.spr, f);
  const bob = p.pull ? 0 : Math.round(Math.sin(p.t * 3.4 + p.ph) * 1);
  const x = a_ix(p) - ox, y = a_iy(p) - oy - p.z + bob - (p.kind === 'chest' ? 0 : 1);
  const sc = p.big ? (p.pulse > 0 ? 3 : 2) : 1;
  if (p.kind === 'chest') { p._dx = Math.round(x - cv.width / 2); p._dy = Math.round(y + p.r - cv.height); b.drawImage(cv, p._dx, p._dy); p._dw = cv.width; p._dh = cv.height; }
  else { const w = Math.round(cv.width * sc), h = Math.round(cv.height * sc); p._dx = Math.round(x - w / 2); p._dy = Math.round(y - h / 2); p._dw = w; p._dh = h; b.drawImage(cv, p._dx, p._dy, w, h); }
  p._f = f;
}
const a_bySY = (a, b) => a._sy - b._sy;

function a_render(ft) {
  const E = a_E, ctx = E.ctx, b = E.bx, v = G.view, S = v.S; if (!ctx || !b) return;
  const showRun = a_showRun(), P = G.P;
  let hx = 0, hy = 0;
  if (showRun) { if (G.stage && (a_W.attract || a_W.sid !== G.stage.id)) { a_worldInit(G.stage); } const h = a_camera(ft); hx = h[0]; hy = h[1]; a_worldUpdate(P.x, P.y); }
  else a_attract(ft);
  const vwE = E.pw / S, vhE = E.ph / S, left = G.cam.x + a_FX.shx - vwE / 2, top = G.cam.y + a_FX.shy - vhE / 2;
  const ox = Math.floor(left) - 1, oy = Math.floor(top) - 1, fx = left - ox, fy = top - oy; E.ox = ox; E.oy = oy;
  const bw = E.bw, bh = E.bh, rt = E.realT;
  b.globalCompositeOperation = 'source-over'; b.globalAlpha = 1;
  // 1. ground (+ ground decals baked per chunk)
  const cx0 = Math.floor(ox / a_CH), cx1 = Math.floor((ox + bw) / a_CH), cy0 = Math.floor(oy / a_CH), cy1 = Math.floor((oy + bh) / a_CH);
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
    const ch = a_W.chunks.get(a_ckey(cx, cy));
    if (ch) b.drawImage(a_chunkCanvas(ch), cx * a_CH - ox, cy * a_CH - oy);
    else { const t = a_groundTile(); for (let yy = cy * a_CH; yy < (cy + 1) * a_CH; yy += t.height) for (let xx = cx * a_CH; xx < (cx + 1) * a_CH; xx += t.width) b.drawImage(t, xx - ox, yy - oy); }
  }
  // 2. shadows: every blob on screen goes into one path (overlaps merge instead of stacking)
  const list = E.drawList; list.length = 0;
  b.beginPath();
  for (const p of G.props) {
    if (p.removed || p.layer === 'ground' || !a_on(p.x, p.y, 70)) continue;
    p._sy = p.y + p.r; list.push(p);
    if (p.r > 0 && !p.noShadow) a_shadowAdd(b, p.x - ox, p.y + p.r - oy - 1, p.r * 2 + 4);
  }
  if (showRun) {
    for (const p of G.pickups) {
      if (p.dead || !a_on(p.x, p.y, 16)) continue;
      if (p.kind === 'chest') { p._sy = p.y + p.r; list.push(p); a_shadowAdd(b, a_ix(p) - ox, a_iy(p) + p.r - oy, 14); }
      else if (!p.pull) a_shadowAdd(b, a_ix(p) - ox, a_iy(p) + 3 - oy, p.big ? 8 : 4);
    }
    for (const e of G.enemies) {
      if (e.dead || !a_on(e.x, e.y, 48 + e.r * 2)) continue;
      e._sy = a_iy(e) + e.r; list.push(e);
      if (!e.hidden && !(e.def && e.def.draw)) a_shadowAdd(b, a_ix(e) - ox, a_iy(e) + e.r - oy - 1, e.fly ? e.r * 1.4 + 1 : e.r * 2 + 2);
    }
    a_shadowAdd(b, hx - ox, hy + (P.r || 6) - oy - 1, 12);
  }
  b.fillStyle = 'rgba(8,3,22,0.36)'; b.fill();
  // 3. floor pickups (under everything that stands)
  if (showRun) for (const p of G.pickups) if (!p.dead && p.kind !== 'chest' && a_on(p.x, p.y, 16)) a_drawPickup(b, p, ox, oy);
  // 4. Y-sorted props / chests / enemies
  list.sort(a_bySY);
  for (let i = 0; i < list.length; i++) { const o = list[i]; if (o._k === 1) a_drawEnemy(b, o, ox, oy); else if (o._k === 3) a_drawProp(b, o, ox, oy); else a_drawPickup(b, o, ox, oy); }
  // 5. dash afterimages (the hero himself is drawn last of all — after enemy glow layers, weapon effects and numbers — so he is never hidden)
  if (showRun) {
    for (const g of a_FX.ghosts) { const c = a_spr(g.spr || 'hero_riaan', g.f), cv = g.flip ? Gfx.flipOf(c) : c; b.globalAlpha = 0.5 * (1 - g.t / g.life); Gfx.drawAnchored(b, Gfx.tintOf(cv, '#7fe8ff'), g.x - ox, g.y + (P.r || 6) - oy, 1); }
    b.globalAlpha = 1;
  }
  const fogC0 = a_look().fog;
  // 6. lit particles (matter: dust, debris — they sit under the night)
  for (const p of G.parts) if (p.lit) { const s = Math.max(1, Math.round(p.size * (1 - 0.6 * p.t / p.life))); a_pb(p.color, Math.round(p.x - ox - s / 2), Math.round(p.y - oy - s / 2), s, s); }
  a_pbFlush(b);
  // drifting fog banks (Art.look().fog): under the night, so they glow where the lantern reaches them
  if (fogC0 && !E.lowQ) { const fg = Gfx.fogOf(fogC0); for (const f of a_FX.fog) { b.globalAlpha = f.a * 1.6; b.drawImage(fg, Math.round(f.x - ox - fg.width / 2), Math.round(f.y - oy - fg.height / 2)); } b.globalAlpha = 1; }
  // 7. lightmap
  a_collectLights(hx, hy, showRun);
  const dark = a_darkness(), lx = E.lx;
  if (dark > 0.01) {
    lx.globalCompositeOperation = 'source-over'; lx.globalAlpha = 1; lx.clearRect(0, 0, bw, bh);
    lx.fillStyle = a_rgba(a_ambientColor(), dark); lx.fillRect(0, 0, bw, bh);
    lx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < E.nL; i++) { const L = E.lights[i]; if (!(L.a > 0.02)) continue; const h = Gfx.holeOf(L.r); lx.globalAlpha = Math.min(1, L.a); lx.drawImage(h, Math.round(L.x - ox - h.width / 2), Math.round(L.y - oy - h.height / 2)); }
    if (a_FX.dawnT >= 0) { // the dawn front: a stepped gradient that wipes the night away from the east
      const k = clamp(a_FX.dawnT / 1.3, 0, 1), fxp = Math.round(bw + 40 - (bw + 80) * k);
      for (let i = 0; i < 6; i++) { lx.globalAlpha = 0.9 * (i + 1) / 7; lx.fillRect(fxp - (6 - i) * 5, 0, 5, bh); }
      lx.globalAlpha = 0.9; lx.fillRect(fxp, 0, bw - fxp + 2, bh);
    }
    lx.globalAlpha = 1; lx.globalCompositeOperation = 'source-over';
    b.drawImage(E.lm, 0, 0);
  }
  E.stLights = E.nL;
  // 8. emissive sprite layers (Art.glow) + glowing eyes: pairs of eyes in the dark are the signature look
  if (showRun) {
    for (let i = 0; i < list.length; i++) {
      const e = list[i]; if (e._k !== 1 || e.hidden || !e._dw || e.dying > 0) continue;
      const em = e.flash > 0 && !(e.boss || e.miniboss) ? null : a_emi(e.spr, e._f);
      let pts = a_eyesArt(e.spr, e._f), col = e.def && e.def.eyeColor;
      if (pts === null) { const ey = Gfx.eyesOf(a_spr(e.spr, e._f)); pts = ey.pts; col = col || ey.color; }
      const blink = ((e.t + e.data.ph * 3) % 4.7) < 0.12;
      let eyes = pts.length > 0 && !blink;
      if (em) { const m = Gfx.emiMeta(em, pts); if (!m.eyesOnly) { b.drawImage(e.flip ? Gfx.flipOf(em) : em, e._dx, e._dy, e._dw, e._dh); eyes = eyes && !!e.tell; } col = col || m.col; }
      if (e.tell) { eyes = pts.length > 0; col = '#ff3434'; }
      if (!eyes) continue;
      const sc = e.scale || 1, s = Math.max(1, Math.round(sc)), W = e._cv ? e._cv.width : 0, c = col || '#ffcf5a';
      for (let k = 0; k + 1 < pts.length; k += 2) { const px = e.flip ? W - 1 - pts[k] : pts[k]; a_pb(c, e._dx + Math.round(px * sc), e._dy + Math.round(pts[k + 1] * sc), s, s); }
    }
    a_pbFlush(b);
    let nE = 0; const capE = E.lowQ ? 0 : 70; // glow layers for the first pickups on screen (gems farther down the list still read fine)
    for (const p of G.pickups) { if (nE >= capE) break; if (p.dead || p._dw == null || !a_on(p.x, p.y, 16)) continue; const em = a_emi(p.spr, p._f); if (em) { nE++; b.drawImage(em, p._dx, p._dy, p._dw, p._dh); } }
  }
  const lk2 = a_lampK(); // lamps go dark during load shedding; glowing ore veins keep shining
  for (const p of list) if (p._k === 3) {
    const ore = p.kind === 'ore' || p.kind === 'diamond' || p.kind === 'rock'; if (!ore && lk2 <= 0.02) continue;
    const em = a_emi(p.spr, p._f); if (!em) continue;
    b.globalAlpha = ore ? 1 : lk2; b.drawImage(p.flash > 0 ? Gfx.whiteOf(em) : em, p._dx, p._dy); b.globalAlpha = 1;
  }
  // a faint moonlit veil over the fog banks
  const fogC = a_look().fog;
  if (fogC && !E.lowQ) { const fg = Gfx.fogOf(fogC); for (const f of a_FX.fog) { b.globalAlpha = f.a * 0.3; b.drawImage(fg, Math.round(f.x - ox - fg.width / 2), Math.round(f.y - oy - fg.height / 2)); } b.globalAlpha = 1; }
  // 9. effects that glow on their own: rings, shots, foe shots, sparks, bolts
  for (const r of a_FX.rings) { const k = r.t / r.life, rr = Math.max(1, Math.round(r.r * (0.25 + 0.75 * easeOut(k)))); b.globalAlpha = 1 - k * k; b.fillStyle = r.color; Gfx.ring(b, r.x - ox, r.y - oy, rr); if (r.w > 1) Gfx.ring(b, r.x - ox, r.y - oy, rr - 1); }
  b.globalAlpha = 1;
  if (showRun) {
    for (const s of G.shots) {
      if (s.dead || !a_on(s.x, s.y, 40)) continue; const x = a_ix(s) - ox, y = a_iy(s) - oy;
      if (typeof s.draw === 'function') { try { s.draw(b, s, Math.round(x), Math.round(y)); } catch (err) { a_err('shot draw ' + s.src, err); s.draw = null; } b.globalAlpha = 1; b.globalCompositeOperation = 'source-over'; continue; }
      let cv = a_spr(s.spr || 'shot_pebble', s.frame != null ? s.frame : (s.t * 12) | 0);
      const ang = s.ang != null ? s.ang : s.rot ? Math.atan2(s.vy, s.vx) : 0;
      if (ang) cv = Gfx.rotOf(cv, ang);
      if (s.alpha != null) b.globalAlpha = s.alpha;
      Gfx.drawCentered(b, cv, x, y, s.scale || 1); b.globalAlpha = 1;
    }
    for (const f of G.foeShots) {
      if (f.dead || !a_on(f.x, f.y, 16)) continue; const x = Math.round(a_ix(f) - ox), y = Math.round(a_iy(f) - oy), cv = a_spr(f.spr || 'shot_foe', (f.t * 10) | 0);
      if (!a_isPh(cv)) { Gfx.drawCentered(b, cv, x, y, f.scale || 1); continue; }
      const r = Math.max(2, Math.round(f.r)); b.fillStyle = '#3a0618'; b.fillRect(x - r - 1, y - r, 2 * r + 3, 2 * r + 1); b.fillRect(x - r, y - r - 1, 2 * r + 1, 2 * r + 3);
      b.fillStyle = f.color || '#ff3d8b'; b.fillRect(x - r, y - r + 1, 2 * r + 1, 2 * r - 1); b.fillRect(x - r + 1, y - r, 2 * r - 1, 2 * r + 1);
      b.fillStyle = '#ffe0ee'; b.fillRect(x - 1, y - 1, 2, 2);
    }
  }
  for (const p of G.parts) if (!p.lit) { const s = Math.max(1, Math.round(p.size * (1 - 0.6 * p.t / p.life))); a_pb(p.color, Math.round(p.x - ox - s / 2), Math.round(p.y - oy - s / 2), s, s); }
  a_pbFlush(b);
  for (const bo of a_FX.bolts) {
    const k = bo.t / bo.life; if (k > 0.5 && ((rt * 40) | 0) % 2) continue; const pts = bo.pts;
    b.fillStyle = bo.color; b.globalAlpha = 0.7; b.beginPath(); for (let i = 0; i < pts.length; i += 2) b.rect(pts[i] - ox - 1, pts[i + 1] - oy, 3, 1); b.fill();
    b.globalAlpha = 1; b.fillStyle = '#ffffff'; b.beginPath(); for (let i = 0; i < pts.length; i += 2) b.rect(pts[i] - ox, pts[i + 1] - oy, 1, 1); b.fill();
  }
  for (const a of a_FX.amb) {
    const x = Math.round(a.x - ox), y = Math.round(a.y - oy);
    if (a.k === 0) { b.globalAlpha = 0.7; b.fillStyle = a_look().petals; b.fillRect(x, y, Math.sin(a.t * 3 + a.ph) > 0 ? 2 : 1, 1); }
    else if (a.k === 1) { const tw = 0.5 + 0.5 * Math.sin(a.t * 3 + a.ph); b.globalAlpha = 0.35 + 0.65 * tw; b.fillStyle = '#e6ff9a'; b.fillRect(x, y, 1, 1); }
    else if (a.t > 0) { // eyes: fade in, blink, fade out
      const k = Math.min(1, a.t / 1.2, (7 - a.t) / 1.2), bl = ((a.t * 1.3 + a.ph) % 3.1) < 0.12; if (k <= 0 || bl) continue;
      b.globalAlpha = k; b.fillStyle = a.col; const dx = Math.round(Math.sin(a.t * 0.7 + a.ph) * 1); b.fillRect(x + dx, y, 1, 1); b.fillRect(x + dx + a.w + 1, y, 1, 1);
    }
  }
  b.globalAlpha = 1;
  // 10. additive glow pass (dropped in low quality)
  if (!E.lowQ) {
    b.globalCompositeOperation = 'lighter';
    for (let i = 0; i < E.nL; i++) { const L = E.lights[i]; if (!L.color || !(L.glow > 0)) continue; const r = L.glow < 0.3 ? L.r * 0.6 : L.r * 0.8, g = Gfx.glowOf(L.color, r); b.globalAlpha = clamp(L.a * L.glow, 0, 1); b.drawImage(g, Math.round(L.x - ox - g.width / 2), Math.round(L.y - oy - g.height / 2)); }
    if (showRun) {
      for (const p of G.pickups) if (!p.dead && p.kind === 'chest' && a_on(p.x, p.y, 30)) { const bm = Gfx.beamOf(['#d8b48a', '#cfe6ff', '#ffd34a'][clamp(p.val | 0, 0, 2)]); b.globalAlpha = 0.55 + 0.25 * Math.sin(rt * 4); b.drawImage(bm, Math.round(a_ix(p) - ox - bm.width / 2), Math.round(a_iy(p) - oy - bm.height + 4)); }
      for (const e of G.enemies) if (!e.dead && !e.hidden && (e.elite || e.miniboss) && e._dw && a_on(e.x, e.y, 30)) { const bm = Gfx.beamOf('#ffd34a'); b.globalAlpha = 0.35 + 0.15 * Math.sin(rt * 5 + e.data.ph); b.drawImage(bm, Math.round(e._dx + e._dw / 2 - bm.width / 2), Math.round(e._dy + 3 - bm.height)); }
    }
    for (const bm of a_FX.beams) { const k = bm.t / bm.life, c = Gfx.beamOf(bm.color); b.globalAlpha = Math.min(1, (1 - k) * 2) * 0.8; b.drawImage(c, Math.round(bm.x - ox - c.width / 2), Math.round(bm.y - oy - c.height + 4)); }
    b.globalAlpha = 1; b.globalCompositeOperation = 'source-over';
  }
  // 11. world-space UI: prop charge rings, shrine zones, damage numbers, hero HP bar, off-screen arrows
  if (showRun) a_drawWorldUI(b, ox, oy, hx, hy);
  // 12. full-screen overlays: dawn sweep, flash
  if (a_FX.dawnT >= 0) {
    const k = clamp(a_FX.dawnT / 1.3, 0, 1), fxp = Math.round(bw - (bw + 40) * k), fade = 1 - a_smooth((a_FX.dawnT - 1.6) / 2.5);
    b.globalCompositeOperation = 'lighter'; b.globalAlpha = 0.22 * fade; b.fillStyle = '#ffb36b'; b.fillRect(fxp, 0, bw - fxp, bh);
    b.globalAlpha = 0.5 * fade; b.fillStyle = '#ffe6b0'; b.fillRect(fxp, 0, 3, bh); b.globalAlpha = 0.25 * fade; b.fillRect(fxp + 3, 0, 6, bh);
    b.globalCompositeOperation = 'source-over'; b.globalAlpha = 1;
  }
  if (a_FX.flashT > 0) { b.globalAlpha = 0.6 * clamp(a_FX.flashT / a_FX.flashL, 0, 1); b.fillStyle = a_FX.flashC; b.fillRect(0, 0, bw, bh); b.globalAlpha = 1; }
  // 13. upscale to the screen (integer scale + fractional camera offset = smooth scrolling)
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(E.buf, 0, 0, bw, bh, -Math.round(fx * S), -Math.round(fy * S), bw * S, bh * S);
  // 14. joystick + HUD at full resolution
  a_drawJoystick(ctx);
  if (showRun) { try { UI.drawHud(ctx, G.view); } catch (e) { a_err('UI.drawHud', e); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false; }
}

function a_drawWorldUI(b, ox, oy, hx, hy) {
  const P = G.P, rt = a_E.realT, look = a_look();
  for (const p of G.props) {
    if (p.removed || !a_on(p.x, p.y, 30)) continue;
    if (p.kind === 'windpump' && !p.used) { b.fillStyle = look.accent; b.globalAlpha = 0.45 + 0.2 * Math.sin(rt * 3); Gfx.ring(b, p.x - ox, p.y - oy + 2, p.r, null, 3); b.globalAlpha = 1; }
    if (p.charge > 0) {
      const r = Math.max(p.r + 5, 9), c = p.kind === 'windpump' ? look.accent : p.kind === 'padstal' ? '#ffb347' : '#ffffff';
      b.fillStyle = 'rgba(10,6,20,0.65)'; Gfx.ring(b, p.x - ox, p.y - oy - 4, r); Gfx.ring(b, p.x - ox, p.y - oy - 4, r + 1);
      b.fillStyle = c; Gfx.ring(b, p.x - ox, p.y - oy - 4, r, Math.min(1, p.charge)); Gfx.ring(b, p.x - ox, p.y - oy - 4, r + 1, Math.min(1, p.charge));
    }
  }
  // damage numbers (pop 2x → 1x, rise, fade)
  if (G.settings.dmgNums) for (const t of G.texts) {
    const life = t.big ? 0.95 : 0.7, k = t.t / life, rise = (t.big ? 15 : 11) * easeOut(Math.min(1, t.t / 0.5)), sc = t.pop && t.t < 0.06 ? t.sc + 1 : t.sc;
    b.globalAlpha = k > 0.65 ? 1 - (k - 0.65) / 0.35 : 1;
    try { Art.text(b, t.str, Math.round(t.x - ox), Math.round(t.y - oy - rise), { scale: sc, color: t.col, align: 'center', shadow: true }); } catch (e) { /* font not ready */ }
  }
  b.globalAlpha = 1;
  if (P) a_drawHero(b, ox, oy, hx, hy);
  // hero HP bar + dash pips
  if (P && P.maxHp > 0 && !P.dead) {
    const w = 16, x = Math.round(hx - ox - w / 2), y = Math.round(hy - oy + (P.r || 6) + 3), f = clamp(P.hp / P.maxHp, 0, 1);
    b.fillStyle = '#1a0c1c'; b.fillRect(x - 1, y - 1, w + 2, 4);
    b.fillStyle = '#4a1a28'; b.fillRect(x, y, w, 2);
    b.fillStyle = f < 0.3 && ((rt * 6) | 0) % 2 ? '#ffffff' : '#ff3b4e'; b.fillRect(x, y, Math.round(w * f), 2);
    if (f > 0) { b.fillStyle = '#ff9aa6'; b.fillRect(x, y, Math.max(1, Math.round(w * f) - 1), 1); }
    const maxC = (P.st && P.st.dashCharges != null ? P.st.dashCharges : 1) | 0;
    if (maxC > 0 && (P.dashCharges < maxC || maxC > 1)) for (let i = 0; i < maxC; i++) { b.fillStyle = i < P.dashCharges ? '#8ff0ff' : '#2a3a4a'; b.fillRect(x + w / 2 - maxC * 2 + i * 4 + 1, y + 4, 2, 1); }
  }
  a_drawArrows(b, ox, oy);
}
function a_drawHero(b, ox, oy, hx, hy) {
  const P = G.P, rt = a_E.realT;
  const hf = P.moving ? (P.anim | 0) % 4 : 0, base = a_spr(P.spr || 'hero_riaan', hf), cv = P.flip ? Gfx.flipOf(base) : base;
  const blink = P.iframes > 0 && !(P.dashT > 0) && !P.dead && ((rt * 18) | 0) % 2;
  b.globalAlpha = blink ? 0.55 : 1;
  if (P.dead) b.globalAlpha = clamp(1 - (P._deadT || 0) / 1.1, 0, 1); // fades out in a white flash
  const img = P._hurtT > 0 || P.dead ? Gfx.outlineOf(Gfx.whiteOf(cv), '#ff5a6a') : Gfx.outlineOf(cv, '#fff1c4');
  const hdx = Math.round(hx - ox - img.width / 2), hdy = Math.round(hy + (P.r || 6) + 1 - oy - img.height);
  b.drawImage(img, hdx, hdy);
  const hem = !P.dead && a_emi(P.spr || 'hero_riaan', hf); if (hem) b.drawImage(P.flip ? Gfx.flipOf(hem) : hem, hdx + 1, hdy + 1);
  b.globalAlpha = 1; P._dx = hdx + 1; P._dy = hdy + 1; P._f = hf; P._cv = cv;
}
function a_drawArrows(b, ox, oy) {
  const P = G.P, v = G.view; if (!P) return;
  const targets = [];
  let bs = null, bd = 1e12, bp = null, bpd = 1e12;
  const n = (G.run && G.run.padstals) || 0, price = 25 * Math.pow(1.35, n), gold = (G.run && G.run.gold) || 0;
  for (const p of G.props) {
    if (p.removed) continue;
    if (p.kind === 'windpump' && !p.used) { const d = dist2(p.x, p.y, P.x, P.y); if (d < bd) { bd = d; bs = p; } }
    else if (p.kind === 'padstal' && gold >= price) { const d = dist2(p.x, p.y, P.x, P.y); if (d < bpd) { bpd = d; bp = p; } }
  }
  if (bs) targets.push(bs.x, bs.y, a_look().accent);
  if (bp) targets.push(bp.x, bp.y, '#ffb347');
  for (const p of G.pickups) if (!p.dead && p.kind === 'chest') targets.push(p.x, p.y, '#ffd34a');
  const cxs = G.cam.x - ox, cys = G.cam.y - oy, hw = v.w / 2 - 9, hh = v.h / 2 - 12, pulse = ((a_E.realT * 4) | 0) % 2;
  for (let i = 0; i < targets.length; i += 3) {
    const tx = targets[i], ty = targets[i + 1]; if (Engine.onScreen(tx, ty, 14)) continue;
    const dx = tx - G.cam.x, dy = ty - G.cam.y, k = Math.min(hw / (Math.abs(dx) || 1e-6), hh / (Math.abs(dy) || 1e-6)), ax = Math.round(cxs + dx * k), ay = Math.round(cys + dy * k);
    const a = Math.atan2(dy, dx), c = Math.cos(a), s = Math.sin(a);
    b.fillStyle = '#120a1e'; a_tri(b, ax, ay, c, s, 6); b.fillStyle = targets[i + 2]; a_tri(b, ax, ay, c, s, 4 + pulse);
  }
}
function a_tri(b, x, y, c, s, r) { // pixel arrow head pointing (c, s)
  b.beginPath();
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const u = i * c + j * s, w = -i * s + j * c; // u along, w across
    if (u <= r * 0.75 && u >= -r * 0.5 && Math.abs(w) <= (r * 0.75 - u) * 0.8) b.rect(x + i, y + j, 1, 1);
  }
  b.fill();
}
function a_worldInit(stage) { // switch the chunk world to a stage without touching entities
  a_W.stage = stage; a_W.sid = stage.id || 'pretoria'; a_W.seed = (stage.seed != null ? stage.seed : a_strHash(a_W.sid)) | 0;
  a_W.chunks.clear(); a_W.active = []; a_W.removed.clear(); a_W.used.clear(); a_W.ccx = a_W.ccy = 1e9; a_W.tile = null; a_W.look = null; a_W.attract = false; a_FX.amb.length = 0;
}

Object.assign(Engine, {
  init(canvas) {
    const E = a_E; E.cv = canvas || document.getElementById('game'); if (!E.cv) return;
    E.ctx = E.cv.getContext('2d', { alpha: false }) || E.cv.getContext('2d');
    a_resize();
    const rs = () => { a_E.lowDpr = a_E.lowQ; a_resize(); };
    window.addEventListener('resize', rs); window.addEventListener('orientationchange', () => setTimeout(rs, 120));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', rs);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (G.mode === 'run') { try { Run.pause(); } catch (e) { a_err('Run.pause', e); } } a_audioSuspend(true); a_joyRelease(); }
      else { a_audioSuspend(false); E.last = 0; }
    });
    window.addEventListener('pagehide', () => { if (G.mode === 'run') { try { Run.pause(); } catch (e) { a_err('Run.pause', e); } } });
    Bus.on('hurt', () => { const P = G.P; if (!P) return; P._hurtT = 0.16; Fx.burst(P.x, P.y, { n: 8, colors: ['#ff3b4e', '#ffb0b8'], spd: 60, life: 0.35, size: 1 }); });
  },
  start() { if (a_E.running) return; a_E.running = true; a_E.last = 0; requestAnimationFrame(a_frame); },
  /** addition: world → CSS pixel position (for DOM overlays that want to point at things) */
  toScreen(x, y) { const v = G.view; return { x: (x - G.cam.x + (a_E.pw / v.S) / 2) * v.S / v.dpr, y: (y - G.cam.y + (a_E.ph / v.S) / 2) * v.S / v.dpr }; },
  /** addition: force-resize (UI can call after layout changes) */
  resize: a_resize
});

/* ------------------------------------------------------------------ Input: floating joystick, double-tap dash, keyboard ------------------------------------------------------------------ */
const a_JR = 60; // joystick radius in CSS px
const a_I = { joy: { on: false, id: -1, bx: 0, by: 0, kx: 0, ky: 0, a: 0, t0: 0, moved: false }, keys: new Set(), tapT: 0, tapX: 0, tapY: 0 };
const a_KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
function a_joyVec() {
  const J = a_I.joy, dx = J.kx - J.bx, dy = J.ky - J.by, l = Math.hypot(dx, dy);
  if (l < 0.001) { Input.vec.x = 0; Input.vec.y = 0; return; }
  const m = clamp((l / a_JR - 0.12) / (0.65 - 0.12), 0, 1); // dead zone 12 %, full speed at 65 %
  Input.vec.x = dx / l * m; Input.vec.y = dy / l * m;
}
function a_keyVec() {
  if (a_I.joy.on) return; let x = 0, y = 0;
  for (const k of a_I.keys) { const m = a_KEYS[k]; if (m) { x += m[0]; y += m[1]; } }
  x = clamp(x, -1, 1); y = clamp(y, -1, 1); const l = Math.hypot(x, y);
  Input.vec.x = l ? x / l : 0; Input.vec.y = l ? y / l : 0;
}
function a_joyRelease() { const J = a_I.joy; if (!J.on) return; J.on = false; J.id = -1; a_keyVec(); }
function a_pDown(ev) {
  if (ev.pointerType === 'mouse' && ev.button !== 0) return;
  if (G.mode !== 'run' || Input.enabled === false) return;
  const J = a_I.joy, x = ev.clientX, y = ev.clientY, now = performance.now(), H = window.innerHeight || 1;
  ev.preventDefault();
  if (J.on) { if (ev.pointerId !== J.id) Input.dashPressed = true; return; } // a second finger taps = dash
  if (now - a_I.tapT < 320 && Math.hypot(x - a_I.tapX, y - a_I.tapY) < 80) { Input.dashPressed = true; a_I.tapT = 0; } // double tap = dash
  if (y < H * 0.3) return; // the joystick lives in the lower 70 % of the screen
  J.on = true; J.id = ev.pointerId; J.bx = J.kx = x; J.by = J.ky = y; J.t0 = now; J.moved = false;
  try { a_E.cv.setPointerCapture(ev.pointerId); } catch (e) { /* not capturable */ }
  a_joyVec();
}
function a_pMove(ev) {
  const J = a_I.joy; if (!J.on || ev.pointerId !== J.id) return;
  J.kx = ev.clientX; J.ky = ev.clientY;
  const dx = J.kx - J.bx, dy = J.ky - J.by, l = Math.hypot(dx, dy);
  if (l > a_JR) { J.bx = J.kx - dx / l * a_JR; J.by = J.ky - dy / l * a_JR; } // base follows the thumb
  if (l > 9) J.moved = true;
  a_joyVec();
}
function a_pUp(ev) {
  const J = a_I.joy; if (!J.on || ev.pointerId !== J.id) return;
  const now = performance.now(); if (now - J.t0 < 230 && !J.moved) { a_I.tapT = now; a_I.tapX = ev.clientX; a_I.tapY = ev.clientY; }
  a_joyRelease();
}
function a_drawJoystick(ctx) {
  const J = a_I.joy; if (J.a <= 0.01 || G.mode !== 'run') return;
  const d = G.view.dpr || 1, R = a_JR * d, bx = J.bx * d, by = J.by * d; let kx = J.kx * d - bx, ky = J.ky * d - by; const l = Math.hypot(kx, ky);
  if (l > R) { kx = kx / l * R; ky = ky / l * R; }
  ctx.globalAlpha = J.a;
  ctx.fillStyle = 'rgba(14,8,28,0.30)'; ctx.beginPath(); ctx.arc(bx, by, R, 0, TAU); ctx.fill();
  ctx.lineWidth = Math.max(2, Math.round(1.5 * d)); ctx.strokeStyle = 'rgba(255,236,200,0.38)'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,236,200,0.18)'; ctx.beginPath(); ctx.arc(bx, by, R * 0.12, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,214,0.55)'; ctx.beginPath(); ctx.arc(bx + kx, by + ky, R * 0.4, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = Math.max(1, Math.round(d)); ctx.stroke();
  ctx.globalAlpha = 1;
}
Object.assign(Input, {
  init() {
    if (a_I.ready) return; a_I.ready = true;
    const cv = a_E.cv || document.getElementById('game');
    if (cv) cv.addEventListener('pointerdown', a_pDown, { passive: false });
    window.addEventListener('pointermove', a_pMove, { passive: true });
    window.addEventListener('pointerup', a_pUp); window.addEventListener('pointercancel', a_pUp);
    window.addEventListener('keydown', ev => {
      const k = ev.code;
      if (a_KEYS[k]) { a_I.keys.add(k); a_keyVec(); if (G.mode === 'run') ev.preventDefault(); }
      else if ((k === 'Space' || k === 'ShiftLeft' || k === 'ShiftRight') && G.mode === 'run') { if (!ev.repeat) Input.dashPressed = true; ev.preventDefault(); }
    });
    window.addEventListener('keyup', ev => { if (a_KEYS[ev.code]) { a_I.keys.delete(ev.code); a_keyVec(); } });
    window.addEventListener('blur', () => { a_I.keys.clear(); a_joyRelease(); a_keyVec(); });
    const un = () => Sfx.unlock();
    window.addEventListener('pointerdown', un, true); window.addEventListener('touchend', un, true); window.addEventListener('keydown', un, true);
  },
  /** addition: drop any held stick (UI can call when opening a menu) */
  release() { a_joyRelease(); },
  /** addition: is the stick currently held? */
  held() { return a_I.joy.on; }
});

/* ------------------------------------------------------------------ Sfx: synthesized sound effects ------------------------------------------------------------------ */
const a_A = { ctx: null, master: null, comp: null, sfx: null, mus: null, musF: null, lead: null, echo: null, fb: null, noise: null, waves: {}, ends: [], rec: {}, gemStep: 0, gemT: -9, susp: false, musVol: -1, musCut: -1 };
function a_pulseWave(c, duty) { const n = 48, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) re[k] = 2 / (k * Math.PI) * Math.sin(k * Math.PI * duty); return c.createPeriodicWave(re, im); }
function a_audioInit() {
  if (a_A.ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  let c; try { c = new AC({ latencyHint: 'interactive' }); } catch (e) { try { c = new AC(); } catch (e2) { return false; } }
  a_audioGraph(c); return true;
}
/** builds the mixer on a context (also used with an OfflineAudioContext by tests) */
function a_audioGraph(c) {
  const A = a_A; A.ctx = c;
  A.comp = c.createDynamicsCompressor(); A.comp.threshold.value = -15; A.comp.knee.value = 10; A.comp.ratio.value = 5; A.comp.attack.value = 0.003; A.comp.release.value = 0.18;
  A.master = c.createGain(); A.master.gain.value = 0.95; A.master.connect(A.comp); A.comp.connect(c.destination);
  A.sfx = c.createGain(); A.sfx.gain.value = 0.9; A.sfx.connect(A.master);
  A.musF = c.createBiquadFilter(); A.musF.type = 'lowpass'; A.musF.frequency.value = 16000; A.musF.Q.value = 0.6;
  A.mus = c.createGain(); A.mus.gain.value = 0.0001; A.mus.connect(A.musF); A.musF.connect(A.master);
  A.lead = c.createGain(); A.lead.gain.value = 1; A.lead.connect(A.mus);
  A.echo = c.createDelay(1.5); A.echo.delayTime.value = 0.3; A.fb = c.createGain(); A.fb.gain.value = 0.25;
  const elp = c.createBiquadFilter(); elp.type = 'lowpass'; elp.frequency.value = 2600;
  A.lead.connect(A.echo); A.echo.connect(elp); elp.connect(A.fb); A.fb.connect(A.echo); elp.connect(A.mus);
  const len = c.sampleRate, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; A.noise = buf;
  A.waves = { p25: a_pulseWave(c, 0.25), p12: a_pulseWave(c, 0.125) };
}
function a_audioSuspend(h) { const c = a_A.ctx; a_A.susp = h; if (!c) return; try { (h ? c.suspend() : c.resume()).catch(() => {}); } catch (e) { /* ignore */ } }
/* oscillator voice with an envelope; o: {at, hold, dest, bp (band-pass Hz), pan, lin} */
function a_o(t, type, f0, f1, dur, vol, o) {
  const A = a_A, c = A.ctx, osc = c.createOscillator();
  if (A.waves[type]) osc.setPeriodicWave(A.waves[type]); else osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, f0), t);
  if (f1 && f1 !== f0) { if (o && o.lin) osc.frequency.linearRampToValueAtTime(Math.max(20, f1), t + dur); else osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); }
  const g = c.createGain(), at = (o && o.at) || 0.004, hold = (o && o.hold) || 0;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + at);
  if (hold) g.gain.setValueAtTime(Math.max(0.0002, vol), t + at + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, at + hold + 0.01));
  let n = osc;
  if (o && o.bp) { const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = o.bp; f.Q.value = o.q || 2; n.connect(f); n = f; }
  n.connect(g); let out = g;
  if (o && o.pan) { const p = c.createStereoPanner(); p.pan.value = o.pan; g.connect(p); out = p; }
  out.connect((o && o.dest) || A.sfx);
  osc.start(t); osc.stop(t + Math.max(dur, at + hold) + 0.05);
  return t + dur;
}
/* filtered noise burst */
function a_n(t, dur, vol, ft, f0, f1, q, o) {
  const A = a_A, c = A.ctx, src = c.createBufferSource(); src.buffer = A.noise;
  const fl = c.createBiquadFilter(); fl.type = ft || 'lowpass'; fl.frequency.setValueAtTime(f0, t); if (f1) fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); fl.Q.value = q || 0.8;
  const g = c.createGain(), at = (o && o.at) || 0.003; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(fl); fl.connect(g); g.connect((o && o.dest) || A.sfx);
  src.start(t, Math.random() * 0.6); src.stop(t + dur + 0.05);
  return t + dur;
}
const a_hz = semis => 440 * Math.pow(2, semis / 12); // semitones from A4
const a_SFX = {
  shoot: (t, v, p) => { a_o(t, 'square', 900 * p, 380 * p, 0.07, 0.07 * v); a_n(t, 0.03, 0.045 * v, 'highpass', 3500); },
  hit: (t, v, p) => { a_n(t, 0.06, 0.26 * v, 'bandpass', 2300 * p, 520 * p, 1.2); a_o(t, 'triangle', 230 * p, 70 * p, 0.07, 0.26 * v); },
  crit: (t, v, p) => { a_n(t, 0.07, 0.24 * v, 'bandpass', 2600 * p, 600 * p, 1.2); a_o(t, 'triangle', 260 * p, 70 * p, 0.08, 0.22 * v); a_o(t, 'square', 1500 * p, 2200 * p, 0.08, 0.06 * v); },
  kill: (t, v, p) => { a_o(t, 'square', 640 * p, 110 * p, 0.1, 0.1 * v); a_n(t, 0.08, 0.2 * v, 'lowpass', 2800 * p, 300, 0.8); },
  gem: (t, v) => {
    const A = a_A; A.gemStep = t - A.gemT < 0.3 ? Math.min(12, A.gemStep + 1) : 0; A.gemT = t;
    const f = 1318.5 * Math.pow(2, A.gemStep / 12); a_o(t, 'triangle', f, f, 0.09, 0.24 * v); a_o(t, 'square', f * 2, f * 2, 0.035, 0.035 * v);
  },
  coin: (t, v, p) => { a_o(t, 'square', 1046 * p, 1046 * p, 0.05, 0.07 * v); a_o(t + 0.05, 'square', 1568 * p, 1568 * p, 0.1, 0.07 * v); },
  levelup: (t, v) => { [0, 4, 7, 11, 12, 16].forEach((s, i) => a_o(t + i * 0.055, 'p25', a_hz(s + 3), a_hz(s + 3), 0.16, 0.085 * v)); a_o(t + 0.33, 'triangle', 2093, 2093, 0.45, 0.05 * v); a_n(t + 0.3, 0.35, 0.04 * v, 'highpass', 6000); },
  chest: (t, v) => { a_o(t, 'triangle', 110, 50, 0.3, 0.3 * v); a_n(t, 0.25, 0.12 * v, 'lowpass', 900, 160); a_o(t + 0.06, 'p25', 392, 1568, 0.9, 0.05 * v, { at: 0.5, lin: true }); a_n(t + 0.1, 0.9, 0.05 * v, 'bandpass', 800, 5000, 2, { at: 0.7 }); },
  tick: (t, v, p) => { a_o(t, 'square', 2300 * p, 2300 * p, 0.02, 0.06 * v); },
  reveal: (t, v) => { [1046.5, 1318.5, 1568, 2093].forEach((f, i) => a_o(t + i * 0.012, 'triangle', f, f, 0.7, 0.06 * v, { hold: 0.08 })); a_n(t, 0.4, 0.05 * v, 'highpass', 6500); a_o(t, 'sine', 130, 65, 0.25, 0.2 * v); },
  hurt: (t, v, p) => { a_o(t, 'square', 260 * p, 85 * p, 0.18, 0.11 * v); a_n(t, 0.12, 0.18 * v, 'lowpass', 1500, 200); },
  heal: (t, v, p) => { a_o(t, 'triangle', 523 * p, 1046 * p, 0.24, 0.12 * v, { at: 0.02 }); a_o(t + 0.08, 'triangle', 784 * p, 1568 * p, 0.22, 0.07 * v, { at: 0.02 }); },
  boss: (t, v) => { a_o(t, 'sawtooth', 55, 51, 1.8, 0.15 * v, { at: 0.35 }); a_o(t, 'sawtooth', 58.3, 54, 1.8, 0.12 * v, { at: 0.35 }); a_n(t, 1.5, 0.2 * v, 'lowpass', 420, 70, 1, { at: 0.5 }); a_o(t + 0.1, 'square', 110, 98, 1.3, 0.04 * v, { at: 0.3 }); },
  bossdie: (t, v) => { a_n(t, 1.6, 0.42 * v, 'lowpass', 3200, 50, 0.8); a_o(t, 'sawtooth', 230, 28, 1.3, 0.16 * v); a_o(t, 'triangle', 95, 28, 0.9, 0.35 * v); a_o(t + 0.25, 'triangle', 70, 25, 0.9, 0.25 * v); },
  explode: (t, v, p) => { a_n(t, 0.42, 0.34 * v, 'lowpass', 1900 * p, 110, 0.8); a_o(t, 'triangle', 135 * p, 36 * p, 0.34, 0.3 * v); },
  zap: (t, v, p) => { a_n(t, 0.09, 0.13 * v, 'highpass', 2600, null, 1); a_o(t, 'square', 1900 * p, 260 * p, 0.09, 0.06 * v); a_o(t + 0.02, 'sawtooth', 1200 * p, 220 * p, 0.07, 0.045 * v); },
  whoosh: (t, v, p) => { a_n(t, 0.34, 0.26 * v, 'bandpass', 300 * p, 2400 * p, 2, { at: 0.13 }); },
  thud: (t, v, p) => { a_o(t, 'sine', 150 * p, 46 * p, 0.15, 0.34 * v); a_n(t, 0.06, 0.11 * v, 'lowpass', 600, 100); },
  mine: (t, v, p) => { a_o(t, 'square', 760 * p, 640 * p, 0.035, 0.065 * v); a_n(t, 0.05, 0.2 * v, 'bandpass', 2900 * p, 1700 * p, 3); a_o(t, 'triangle', 190 * p, 120 * p, 0.06, 0.18 * v); },
  shrine: (t, v) => { [0, 5, 7, 12, 17, 19].forEach((s, i) => a_o(t + i * 0.07, 'triangle', a_hz(s), a_hz(s), 0.5, 0.06 * v, { pan: (i % 2 ? 0.4 : -0.4) })); a_o(t, 'sine', 220, 220, 1.1, 0.08 * v, { at: 0.2 }); a_o(t, 'sine', 330, 330, 1.1, 0.05 * v, { at: 0.25 }); },
  buy: (t, v) => { a_o(t, 'square', 1046, 1046, 0.05, 0.05 * v); a_o(t + 0.06, 'square', 1568, 1568, 0.08, 0.05 * v); a_o(t + 0.13, 'triangle', 2093, 2093, 0.3, 0.07 * v); a_n(t, 0.05, 0.08 * v, 'bandpass', 3000, null, 2); },
  click: (t, v, p) => { a_o(t, 'square', 1300 * p, 1300 * p, 0.025, 0.07 * v); },
  evolve: (t, v) => { a_o(t, 'sawtooth', 180, 1500, 0.65, 0.06 * v, { at: 0.45 }); a_n(t, 0.7, 0.07 * v, 'bandpass', 500, 6000, 2, { at: 0.5 }); [523, 659, 784, 1046].forEach(f => a_o(t + 0.66, 'p25', f, f, 0.9, 0.05 * v, { hold: 0.2 })); a_o(t + 0.66, 'triangle', 131, 131, 0.9, 0.18 * v, { hold: 0.2 }); },
  victory: (t, v) => { [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => a_o(t + i * 0.12, 'p25', a_hz(s + 3), a_hz(s + 3), 0.22, 0.07 * v)); [3, 7, 10, 15].forEach(s => a_o(t + 0.86, 'triangle', a_hz(s), a_hz(s), 1.4, 0.06 * v, { hold: 0.3 })); a_o(t + 0.86, 'triangle', a_hz(-21), a_hz(-21), 1.4, 0.2 * v, { hold: 0.3 }); },
  death: (t, v) => { [392, 330, 277, 196].forEach((f, i) => a_o(t + i * 0.2, 'square', f, f * 0.97, 0.24, 0.07 * v)); a_n(t, 1, 0.1 * v, 'lowpass', 700, 80); a_o(t + 0.8, 'triangle', 98, 60, 0.9, 0.22 * v); },
  magnet: (t, v) => { a_o(t, 'sine', 300, 1400, 0.42, 0.14 * v, { at: 0.05 }); a_o(t, 'triangle', 600, 2800, 0.36, 0.045 * v); },
  bomb: (t, v) => { a_n(t, 0.8, 0.5 * v, 'lowpass', 2600, 55, 0.7); a_o(t, 'triangle', 105, 28, 0.7, 0.45 * v); a_n(t, 0.15, 0.2 * v, 'highpass', 4000); },
  warn: (t, v) => { for (let k = 0; k < 3; k++) { a_o(t + k * 0.24, 'square', 880, 880, 0.11, 0.065 * v); a_o(t + k * 0.24 + 0.12, 'square', 659, 659, 0.11, 0.065 * v); } },
  dash: (t, v, p) => { a_n(t, 0.15, 0.22 * v, 'bandpass', 900 * p, 3400 * p, 1.5, { at: 0.02 }); a_o(t, 'sine', 300 * p, 720 * p, 0.1, 0.08 * v); },
  freeze: (t, v) => { [2093, 2637, 3136, 4186].forEach((f, i) => a_o(t + i * 0.035, 'sine', f, f * 1.01, 0.32, 0.05 * v)); a_n(t, 0.45, 0.07 * v, 'highpass', 5200); },
  hadeda: (t, v, p) => { for (let k = 0; k < 3; k++) { const t0 = t + k * 0.2; a_o(t0, 'sawtooth', (760 - k * 70) * p, (500 - k * 50) * p, 0.16, 0.16 * v, { bp: 1350, q: 1.6, at: 0.01 }); a_o(t0, 'square', (380 - k * 35) * p, (250 - k * 25) * p, 0.14, 0.04 * v, { bp: 900 }); } },
  // minibus-taxi "hoot-hoot": two quick blasts of a two-tone horn (a major-third dyad), the second a tone lower, nasal and punchy
  hooter: (t, v, p) => {
    const blast = (t0, f, d) => {
      a_o(t0, 'square', f, f * 0.985, d, 0.11 * v, { bp: 1250, q: 0.9, hold: d * 0.7, at: 0.006 });
      a_o(t0, 'square', f * 1.26, f * 1.24, d, 0.1 * v, { bp: 1250, q: 0.9, hold: d * 0.7, at: 0.006 });
      a_o(t0, 'sawtooth', f * 0.5, f * 0.49, d, 0.07 * v, { bp: 700, q: 1.2, hold: d * 0.6, at: 0.008 });
      a_n(t0, 0.03, 0.08 * v, 'bandpass', 2200, null, 2);
    };
    blast(t, 466 * p, 0.12); blast(t + 0.17, 415 * p, 0.2);
  },
  powerdown: (t, v) => { // the grid drops: crackle, a mains hum winding down, then the clunk of the dark
    a_n(t, 0.09, 0.16 * v, 'bandpass', 3200, 900, 2);
    a_o(t, 'sawtooth', 100, 34, 1.1, 0.11 * v, { bp: 260, q: 1.4, hold: 0.25 }); a_o(t, 'square', 150, 52, 1.0, 0.05 * v, { bp: 400, q: 1.2, hold: 0.2 });
    a_o(t + 1.05, 'sine', 95, 38, 0.2, 0.3 * v); a_n(t + 1.05, 0.08, 0.2 * v, 'lowpass', 900, 120);
  },
  powerup: (t, v) => { // relay clunk, a buzzing tube that flickers, then the hum settles back
    a_o(t, 'sine', 120, 50, 0.12, 0.3 * v); a_n(t, 0.05, 0.16 * v, 'lowpass', 1400, 200);
    for (let k = 0; k < 4; k++) { const t0 = t + 0.12 + k * 0.09 + (k === 2 ? 0.05 : 0); a_o(t0, 'square', 100, 100, 0.045, 0.06 * v, { bp: 300 }); a_n(t0, 0.04, 0.05 * v, 'highpass', 5000); }
    a_o(t + 0.5, 'sawtooth', 40, 100, 0.55, 0.08 * v, { bp: 260, q: 1.2, at: 0.25 });
  },
  splash: (t, v, p) => { a_n(t, 0.35, 0.2 * v, 'bandpass', 950 * p, 280 * p, 1); for (let k = 0; k < 3; k++) a_o(t + 0.04 + k * 0.045, 'sine', 900 + Math.random() * 900, 500, 0.05, 0.035 * v); },
  heart: (t, v) => { a_o(t, 'sine', 78, 48, 0.12, 0.24 * v); a_o(t + 0.17, 'sine', 66, 42, 0.11, 0.17 * v); }
};
const a_SFX_GAP = { hooter: 0.24, powerdown: 1.5, powerup: 1.5, hit: 0.025, crit: 0.03, kill: 0.03, gem: 0.03, coin: 0.04, shoot: 0.045, mine: 0.07, zap: 0.05, explode: 0.06, tick: 0.035, heart: 0.25, hurt: 0.1, thud: 0.05, dash: 0.08, splash: 0.05 };
const a_SFX_PRIO = { powerdown: 1, powerup: 1, levelup: 1, chest: 1, reveal: 1, boss: 1, bossdie: 1, evolve: 1, victory: 1, death: 1, warn: 1, buy: 1, shrine: 1, hurt: 1, heal: 1 };
Object.assign(Sfx, {
  play(name, o) {
    const A = a_A, c = A.ctx; if (!c || !G.settings.sound || c.state !== 'running') return;
    const fn = a_SFX[name]; if (!fn) return;
    const now = c.currentTime, rec = A.rec[name] || (A.rec[name] = { last: -9, n: 0 });
    if (now - rec.last < (a_SFX_GAP[name] || 0.018)) return;
    rec.n = now - rec.last < 0.25 ? rec.n + 1 : 0; rec.last = now;
    const ends = A.ends; let j = 0; for (let i = 0; i < ends.length; i++) if (ends[i] > now) ends[j++] = ends[i]; ends.length = j;
    if (ends.length >= 16 && !a_SFX_PRIO[name]) return;
    const duck = a_SFX_PRIO[name] ? 1 : 1 / (1 + rec.n * 0.3);
    const vol = (o && o.vol != null ? +o.vol : 1) * duck, pitch = (o && o.pitch ? +o.pitch : 1) * (1 + (Math.random() - 0.5) * 0.09);
    try { const end = fn(now + 0.005, vol, pitch); ends.push(end || now + 0.2); } catch (e) { a_err('sfx ' + name, e); }
  },
  unlock() {
    if (!a_audioInit()) return; const c = a_A.ctx;
    if (c.state !== 'running' && !a_A.susp) { try { c.resume().catch(() => {}); } catch (e) { /* ignore */ } }
    if (a_M.want && !a_M.song) a_musStart(a_M.want);
  },
  /** addition: names of every synthesized sound */
  names: () => Object.keys(a_SFX)
});

/* ------------------------------------------------------------------ Music: procedural chiptune, one original piece per track ------------------------------------------------------------------ */
const a_MODES = { ionian: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixo: [0, 2, 4, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11] };
/* each track: tempo, tonic (MIDI), mode, two 4-chord progressions (scale degrees), a seed for its melody, and its own groove */
const a_TRK = {
  title: { bpm: 84, root: 62, mode: 'dorian', progA: [0, 3, 5, 4], progB: [5, 3, 0, 4], seed: 1013, lead: 'p25', den: 0, bass: 'R.......f.......', kick: 'x.......x.......', snare: '................', hat: '....x.......x...', arp: 2, swing: 0.12, echo: 0.38, pad: 1, wide: 1, leadVol: 0.085 },
  pretoria: { bpm: 112, root: 57, mode: 'aeolian', progA: [0, 5, 2, 6], progB: [3, 0, 5, 4], seed: 2027, lead: 'square', den: 1, bass: 'R..R..o.R..R.fo.', kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', arp: 1, swing: 0.06, echo: 0.22, leadVol: 0.07 },
  freestate: { bpm: 124, root: 55, mode: 'mixo', progA: [0, 6, 3, 0], progB: [3, 4, 6, 4], seed: 3041, lead: 'p25', den: 2, bass: 'R.oRR.oRR.oRf.o.', kick: 'x...x...x...x...', snare: '....x.......x..x', hat: '..x...x...x...x.', arp: 1, swing: 0, echo: 0.15, leadVol: 0.075 },
  karoo: { bpm: 90, root: 52, mode: 'phrygian', progA: [0, 1, 0, 6], progB: [5, 6, 0, 0], seed: 4057, lead: 'p25', den: 0, bass: 'R.......R...f...', kick: 'x.........x.....', snare: '........x.......', hat: '..x...x...x...x.', arp: 2, swing: 0.1, echo: 0.5, pad: 1, wide: 1, leadVol: 0.08 },
  hexriver: { bpm: 132, root: 61, mode: 'harm', progA: [0, 5, 3, 4], progB: [0, 3, 5, 4], seed: 5077, lead: 'square', den: 2, bass: 'RRoRRRoRRRoRffoo', kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx', arp: 1, swing: 0, echo: 0.25, leadVol: 0.065 },
  cape: { bpm: 118, root: 65, mode: 'lydian', progA: [0, 1, 5, 4], progB: [3, 4, 0, 5], seed: 6089, lead: 'p25', den: 1, bass: 'R..o..R.R..o..f.', kick: 'x.....x.x.......', snare: '....x.......x...', hat: '..x...x...x...x.', arp: 1, swing: 0.08, echo: 0.3, wide: 1, leadVol: 0.075 },
  boss: { bpm: 146, root: 59, mode: 'harm', progA: [0, 0, 5, 4], progB: [0, 6, 5, 4], seed: 7103, lead: 'square', den: 2, bass: 'RoRoRoRoRoRofofo', kick: 'x...x...x...x...', snare: '....x.......x.x.', hat: 'x.xxx.xxx.xxx.xx', arp: 1, swing: 0, echo: 0.15, drums: 1, leadVol: 0.07 }
};
const a_M = { song: null, name: '', want: '', step: 0, next: 0, timer: 0, inten: 0.3 };
const a_RHY = [
  ['x-------x-------', 'x-----x-x-------', 'x---------x-----', 'x-------x---x---', 'x-----------x---', 'x---x-------x---'],
  ['x-x-x---x-x-x---', 'x---x-x-x---x---', 'x--x--x-x-------', 'x-x-x-x-x---x-x-', 'x---x---x-x-x---', 'x-xx-x--x---x---'],
  ['x-x-x-x-x-x-x-x-', 'x-xxx-x-x-xxx-x-', 'x--x--x-x--x--x-', 'xx-xx-x-x-x-xxx-', 'x-x-xx-xx-x-x---', 'x-x-x---xxx-x-x-']
];
function a_compose(name) {
  const def = a_TRK[name] || a_TRK.pretoria, rng = makeRng(def.seed), sc = a_MODES[def.mode] || a_MODES.aeolian, R = a_RHY[def.den] || a_RHY[1];
  const bars = 16, len = bars * 16, lead = new Array(len).fill(null), chords = [];
  for (let b = 0; b < bars; b++) chords.push((b < 8 ? def.progA : def.progB)[b % 4]);
  const toMidi = (deg, base) => { const o = Math.floor(deg / 7), i = ((deg % 7) + 7) % 7; return base + o * 12 + sc[i]; };
  const leadBase = def.root + 12;
  let deg = 4;
  const genBar = (rh, chord, cadence) => {
    const out = [];
    for (let s = 0; s < 16; s++) {
      if (rh[s] !== 'x') continue; let l = 1; while (s + l < 16 && rh[s + l] === '-') l++;
      if (s % 4 === 0 || !out.length) { // strong beat: nearest chord tone
        let best = deg, bd = 99; for (const tn of [chord, chord + 2, chord + 4, chord + 7, chord + 9, chord + 11, chord - 3, chord - 5]) { const d = Math.abs(tn - deg) + rng.next() * 1.5; if (d < bd && tn >= -2 && tn <= 11) { bd = d; best = tn; } }
        deg = best;
      } else { const r = rng.next(); deg += r < 0.36 ? 1 : r < 0.72 ? -1 : r < 0.86 ? 2 : -2; if (deg > 10) deg -= 3; if (deg < -2) deg += 3; }
      out.push({ s, deg, l });
    }
    if (cadence && out.length) { const last = out[out.length - 1], tgt = Math.round((last.deg - chord) / 7) * 7 + chord; last.deg = tgt; last.l = Math.max(last.l, 4); deg = tgt; }
    return out;
  };
  const put = (bar, notes, shift) => { for (const n of notes) { const i = bar * 16 + n.s; lead[i] = { m: toMidi(n.deg + (shift || 0), leadBase), l: n.l, v: n.s % 8 === 0 ? 1 : n.s % 4 === 0 ? 0.85 : 0.7 }; } };
  for (let sec = 0; sec < 2; sec++) {
    const b0 = sec * 8, rA = rng.pick(R), rB = rng.pick(R), rC = rng.pick(a_RHY[Math.max(0, def.den - 1)]);
    const m0 = genBar(rA, chords[b0], false), m1 = genBar(rA, chords[b0 + 1], false), m2 = genBar(rB, chords[b0 + 2], false), m3 = genBar(rC, chords[b0 + 3], true);
    put(b0, m0); put(b0 + 1, m1); put(b0 + 2, m2); put(b0 + 3, m3);
    put(b0 + 4, m0); put(b0 + 5, m1); // repetition = hook
    put(b0 + 6, genBar(rng.pick(R), chords[b0 + 6], false));
    put(b0 + 7, genBar(rng.chance(0.5) ? 'x---x---x-------' : 'x-x-x---x-------', chords[b0 + 7], true));
  }
  return { def, len, chords, lead, toMidi };
}
const a_stepDur = () => { const d = a_M.song.def; return 60 / (d.bpm * (a_M.inten > 1 || G.overtime > 0 ? 1.1 : 1)) / 4; };
function a_mnote(wave, midi, t, dur, vol, o) {
  const A = a_A, c = A.ctx, f = 440 * Math.pow(2, (midi - 69) / 12), osc = c.createOscillator();
  if (A.waves[wave]) osc.setPeriodicWave(A.waves[wave]); else osc.type = wave;
  osc.frequency.setValueAtTime(f, t);
  if (o && o.vib && dur > 0.3) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.008, t + 0.25); l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + 0.1); }
  const g = c.createGain(), sus = o && o.sus != null ? o.sus : 0.55;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (o && o.at || 0.008)); g.gain.setTargetAtTime(vol * sus, t + 0.02, 0.08); g.gain.setTargetAtTime(0.0001, t + dur, 0.035);
  osc.connect(g); let out = g;
  if (o && o.pan) { const p = c.createStereoPanner(); p.pan.value = o.pan; g.connect(p); out = p; }
  out.connect((o && o.dest) || A.mus); osc.start(t); osc.stop(t + dur + 0.25);
}
function a_drum(kind, t, v) {
  const A = a_A, c = A.ctx;
  if (kind === 0) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.42 * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g); g.connect(A.mus); o.start(t); o.stop(t + 0.22); }
  else if (kind === 1) { a_n(t, 0.13, 0.17 * v, 'bandpass', 1900, 1200, 0.7, { dest: A.mus }); a_o(t, 'triangle', 200, 140, 0.07, 0.09 * v, { dest: A.mus }); }
  else a_n(t, kind === 3 ? 0.09 : 0.035, 0.045 * v, 'highpass', 7200, null, 0.7, { dest: A.mus });
}
function a_schedStep(i, t) {
  const S = a_M.song, d = S.def, s = i % 16, bar = (i / 16) | 0, ch = S.chords[bar], sd = a_stepDur(), I = a_M.inten;
  if (s % 2 === 1) t += d.swing * sd;
  const n = S.lead[i];
  if (n) a_mnote(d.lead, n.m, t, n.l * sd * 0.92, d.leadVol * n.v * (0.8 + 0.25 * Math.min(1, I)), { dest: a_A.lead, vib: true, sus: 0.6 });
  const bc = d.bass[s];
  if (bc !== '.' && bc !== '-') { const off = bc === 'o' ? 7 : bc === 'f' ? 4 : bc === 't' ? 2 : 0; let l = 1; while (s + l < 16 && d.bass[s + l] === '-') l++; a_mnote('triangle', S.toMidi(ch + off, d.root - 12), t, l * sd * 0.85, 0.2, { sus: 0.7 }); }
  if (d.pad && s === 0) for (const k of [0, 2, 4]) a_mnote('triangle', S.toMidi(ch + k, d.root), t, sd * 15.5, 0.026, { at: 0.25, sus: 1, pan: d.wide ? (k - 2) * 0.25 : 0 });
  if (I >= 1 / 3 || d.drums) {
    const dv = 0.75 + 0.25 * Math.min(1, I);
    if (d.kick[s] === 'x') a_drum(0, t, dv);
    if (d.snare[s] === 'x') a_drum(1, t, dv);
    if (d.hat[s] === 'x') a_drum(2, t, dv); else if (I > 1 && s % 2 === 1) a_drum(2, t, 0.6);
  }
  if (I >= 2 / 3 && s % d.arp === 0) {
    const k = ((i / d.arp) | 0) % 4, deg = ch + [0, 2, 4, 7][k], up = d.root + 12;
    a_mnote('p12', S.toMidi(deg, up), t, sd * d.arp * 0.8, 0.032, { sus: 0.4, pan: d.wide ? (k % 2 ? 0.55 : -0.55) : 0 });
  }
}
function a_musTick() {
  const A = a_A, c = A.ctx; if (!c || c.state !== 'running') return;
  const vol = (G.settings.music && a_M.song) ? 0.28 : 0.0001;
  if (vol !== A.musVol) { A.musVol = vol; A.mus.gain.cancelScheduledValues(c.currentTime); A.mus.gain.setTargetAtTime(vol, c.currentTime, vol > 0.001 ? 0.35 : 0.12); }
  const cut = (G.mode === 'run' || G.mode === 'title' || G.mode === 'win' || !G.P) ? 16000 : 1300; // muffled under menus
  if (cut !== A.musCut) { A.musCut = cut; A.musF.frequency.setTargetAtTime(cut, c.currentTime, 0.12); }
  if (!a_M.song) return;
  const now = c.currentTime; if (a_M.next < now - 0.2) a_M.next = now + 0.05;
  while (a_M.next < now + 0.11) {
    if (G.settings.music) { try { a_schedStep(a_M.step, a_M.next); } catch (e) { a_err('music', e); } }
    a_M.next += a_stepDur(); a_M.step = (a_M.step + 1) % a_M.song.len;
  }
}
function a_musStart(name) {
  const A = a_A, c = A.ctx; if (!c) return;
  a_M.name = name; a_M.song = a_compose(name); a_M.step = 0; a_M.next = c.currentTime + 0.12;
  const d = a_M.song.def; A.echo.delayTime.setValueAtTime(clamp(60 / d.bpm * 0.75, 0.05, 1.4), c.currentTime); A.fb.gain.setValueAtTime(d.echo || 0.2, c.currentTime);
  A.musVol = -1; A.mus.gain.cancelScheduledValues(c.currentTime); A.mus.gain.setValueAtTime(0.0001, c.currentTime);
  if (!a_M.timer) a_M.timer = setInterval(a_musTick, 25);
}
Object.assign(Music, {
  play(track) {
    if (!a_TRK[track]) track = 'pretoria';
    a_M.want = track; if (!a_A.ctx) return;
    if (a_M.name === track && a_M.song) return;
    a_musStart(track);
  },
  stop() { a_M.want = ''; a_M.name = ''; a_M.song = null; const A = a_A; if (A.ctx) { A.musVol = 0.0001; A.mus.gain.setTargetAtTime(0.0001, A.ctx.currentTime, 0.15); } },
  intensity(v) { a_M.inten = clamp(+v || 0, 0, 1.5); },
  /** addition: name of the track playing (or wanted) */
  current: () => a_M.name || a_M.want,
  tracks: () => Object.keys(a_TRK)
});
