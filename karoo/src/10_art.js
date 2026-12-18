/* ===== 10_art.js — Art (Agent C): every sprite, icon, tile, decor and the pixel font, generated in code at boot =====
   Style: crisp low-res pixel sprites, hue-shifted ramps (shadows lean purple/blue, highlights lean warm yellow),
   1 px outline in the darkest colour of the neighbouring ramp, glowing (emissive) pixels kept on a separate layer. */
(function () {
  /* ------------------------------------------------------------------ colour ------------------------------------------------------------------ */
  function hsl2rgb(h, s, l) {
    h = (((h % 360) + 360) % 360) / 360; s /= 100; l /= 100;
    if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    const f = t => { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 0.5) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
    return [Math.round(f(h + 1 / 3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1 / 3) * 255)];
  }
  function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, c => c + c); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  const rgb2hex = (r, g, b) => '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  const towards = (h, target, amt) => { const d = ((target - h + 540) % 360) - 180; return h + Math.sign(d) * Math.min(Math.abs(d), amt); };
  function mixHex(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(Math.round(lerp(A[0], B[0], t)), Math.round(lerp(A[1], B[1], t)), Math.round(lerp(A[2], B[2], t))); }

  /* ramps: 7 levels. 0 = outline (darkest, leans violet), 1 deep shadow, 2 shadow, 3 base, 4 light, 5 highlight, 6 shine */
  const RAMPS = [], R = {};
  function addRamp(name, hexes, o = {}) {
    const a = o.a == null ? 1 : o.a;
    const rgba = hexes.map((hx, k) => { const c = hex2rgb(hx); const al = Math.round(255 * (k === 0 && o.aOut != null ? o.aOut : a)); return ((al << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) >>> 0; });
    const id = RAMPS.length; RAMPS.push({ name, hex: hexes, rgba, emit: !!o.emit, eye: !!o.eye, a }); R[name] = id; return id;
  }
  function ramp(name, h, s, l, o = {}) {
    const d = o.d || 11, hs = o.hs == null ? 8 : o.hs, out = [];
    for (let k = 0; k < 7; k++) {
      let H, S, L;
      if (k === 0) { H = towards(h, 262, 50); S = Math.min(60, s * 0.55 + 14); L = o.ol != null ? o.ol : clamp(l * 0.26, 5, 15); }
      else {
        const t = k - 3;
        H = t < 0 ? towards(h, o.sh == null ? 255 : o.sh, -t * hs) : towards(h, o.hh == null ? 52 : o.hh, t * hs);
        S = clamp(s + (t < 0 ? -t * 4 : -t * (o.ds == null ? 6 : o.ds)), 0, 100);
        L = clamp(l + t * d * (t > 0 ? (o.up || 0.92) : 1), 3, 97);
      }
      const c = hsl2rgb(H, S, L); out.push(rgb2hex(c[0], c[1], c[2]));
    }
    return addRamp(name, out, o);
  }

  /* ------------------------------------------------------------------ pixel painter ------------------------------------------------------------------ */
  // cell = rampId*8 + level + 1 (0 = empty)
  class Pix {
    constructor(w, h) { this.w = w; this.h = h; this.d = new Uint16Array(w * h); }
    set(x, y, r, lv = 3) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h || r == null) return this; this.d[y * this.w + x] = (r < 0 || lv < 0) ? 0 : r * 8 + Math.min(6, lv) + 1; return this; }
    get(x, y) { return (x < 0 || y < 0 || x >= this.w || y >= this.h) ? 0 : this.d[y * this.w + x]; }
    rid(x, y) { const v = this.get(x, y); return v ? (v - 1) >> 3 : -1; }
    lv(x, y) { const v = this.get(x, y); return v ? (v - 1) & 7 : -1; }
    clear(x, y) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = 0; return this; }
    rect(x, y, w, h, r, lv) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, r, lv); return this; }
    ell(cx, cy, rx, ry, r, lv) {
      for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy <= 1) this.set(x, y, r, lv);
      }
      return this;
    }
    line(x0, y0, x1, y1, r, lv) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
      for (let n = 0; n < 400; n++) { this.set(x0, y0, r, lv); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
      return this;
    }
    poly(pts, r, lv) { // pts flat [x,y,...]; even-odd on pixel centres
      let y0 = 1e9, y1 = -1e9; for (let i = 1; i < pts.length; i += 2) { y0 = Math.min(y0, pts[i]); y1 = Math.max(y1, pts[i]); }
      const n = pts.length / 2;
      for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
        const yc = y + 0.5, xs = [];
        for (let i = 0; i < n; i++) { const ax = pts[i * 2], ay = pts[i * 2 + 1], bx = pts[((i + 1) % n) * 2], by = pts[((i + 1) % n) * 2 + 1]; if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + (yc - ay) / (by - ay) * (bx - ax)); }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) this.set(x, y, r, lv);
      }
      return this;
    }
    grid(rows, map, ox = 0, oy = 0) {
      for (let y = 0; y < rows.length; y++) { const row = rows[y]; for (let x = 0; x < row.length; x++) { const ch = row[x]; if (ch === '.' || ch === ' ') continue; const m = map[ch]; if (!m) continue; if (m === 'x') this.clear(ox + x, oy + y); else this.set(ox + x, oy + y, m[0], m[1]); } }
      return this;
    }
    blit(src, ox, oy) { for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const v = src.d[y * src.w + x]; if (v) { const X = ox + x, Y = oy + y; if (X >= 0 && Y >= 0 && X < this.w && Y < this.h) this.d[Y * this.w + X] = v; } } return this; }
    clone() { const p = new Pix(this.w, this.h); p.d.set(this.d); return p; }
    flipX() { const p = new Pix(this.w, this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) p.d[y * this.w + (this.w - 1 - x)] = this.d[y * this.w + x]; return p; }
    /* directional auto-shading of base-level (3) pixels of ramp r. Light from the top-left. */
    shade(r, o = {}) {
      const cap = o.cap || 6, w = this.w, h = this.h, out = this.d.slice(), only = o.all ? -1 : 3;
      const inR = (x, y) => this.rid(x, y) === r || (o.with && o.with.includes(this.rid(x, y)));
      const run = (x, y, dx, dy) => { let n = 0; while (n < cap && inR(x + dx * (n + 1), y + dy * (n + 1))) n++; return n + 1; };
      const hi = o.hi == null ? 0.34 : o.hi, lo = o.lo == null ? -0.3 : o.lo, deep = o.deep == null ? -0.72 : o.deep, spec = o.spec == null ? 0.82 : o.spec;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (this.rid(x, y) !== r) continue; if (only >= 0 && this.lv(x, y) !== only) continue;
        const u = run(x, y, 0, -1), dn = run(x, y, 0, 1), l = run(x, y, -1, 0), rt = run(x, y, 1, 0);
        const v = (dn - u) / (dn + u), hz = (rt - l) / (rt + l);
        let s = v * (o.vw == null ? 0.7 : o.vw) + hz * (o.hw == null ? 0.38 : o.hw);
        if (u === 1 && (o.rim !== false)) s += 0.25; // top rim catches light
        if (dn === 1) s -= 0.35;                     // bottom edge sits in shadow
        let lv = 3; if (s > spec) lv = 5; else if (s > hi) lv = 4; else if (s < deep) lv = 1; else if (s < lo) lv = 2;
        if (o.min != null) lv = Math.max(o.min, lv); if (o.max != null) lv = Math.min(o.max, lv);
        out[y * w + x] = r * 8 + lv + 1;
      }
      this.d = out; return this;
    }
    /* 1 px outline in the darkest colour of the neighbouring ramp (selective: light side gets level 1 when o.sel) */
    outline(o = {}) {
      const w = this.w, h = this.h, out = this.d.slice(), skip = o.skip || [];
      const nb = o.diag ? [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]] : [[0, 1], [1, 0], [-1, 0], [0, -1]];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (this.d[y * w + x]) continue;
        for (let k = 0; k < nb.length; k++) {
          const r = this.rid(x + nb[k][0], y + nb[k][1]); if (r < 0 || skip.includes(r)) continue;
          const lv = o.sel && (nb[k][1] > 0 || nb[k][0] > 0) && k < 2 ? 1 : (o.lv || 0); // neighbour below/right means we are on the lit top-left side
          out[y * w + x] = (o.ramp != null ? o.ramp : r) * 8 + lv + 1; break;
        }
      }
      this.d = out; return this;
    }
    /* rim light: the moonlit top/right edge of ramp r steps up so dark creatures read against dark ground */
    rim(r, o = {}) {
      const w = this.w, h = this.h, out = this.d.slice(), top = o.top == null ? 4 : o.top, side = o.side == null ? 5 : o.side;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (this.rid(x, y) !== r) continue; const lv = this.lv(x, y); let n = lv;
        if (this.get(x + 1, y) === 0) n = Math.max(n, side); else if (this.get(x, y - 1) === 0) n = Math.max(n, top);
        if (n !== lv) out[y * w + x] = r * 8 + n + 1;
      }
      this.d = out; return this;
    }
    /* recolour every pixel of ramp a to ramp b (keeps levels) */
    swap(a, b) { for (let i = 0; i < this.d.length; i++) { const v = this.d[i]; if (v && ((v - 1) >> 3) === a) this.d[i] = b * 8 + ((v - 1) & 7) + 1; } return this; }
    canvas() {
      const cv = c_canvas(this.w, this.h), x = cv.getContext('2d'), im = x.createImageData(this.w, this.h), u = new Uint32Array(im.data.buffer);
      let emi = null, eu = null, eim = null, eyes = [];
      for (let i = 0; i < this.d.length; i++) {
        const v = this.d[i]; if (!v) continue; const rp = RAMPS[(v - 1) >> 3], lv = (v - 1) & 7; u[i] = rp.rgba[lv];
        if (rp.emit && lv > 0) { if (!emi) { emi = c_canvas(this.w, this.h); eim = emi.getContext('2d').createImageData(this.w, this.h); eu = new Uint32Array(eim.data.buffer); } eu[i] = rp.rgba[lv]; if (rp.eye) eyes.push(i % this.w, (i / this.w) | 0); }
      }
      x.putImageData(im, 0, 0); if (emi) emi.getContext('2d').putImageData(eim, 0, 0);
      return { cv, emi, eyes };
    }
  }
  function c_canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }

  /* ------------------------------------------------------------------ registry ------------------------------------------------------------------ */
  const SPR = {}, EMI = {}, EYES = {};
  function reg(key, frames) { // frames: array of Pix (already outlined)
    const out = frames.map(p => p.canvas());
    SPR[key] = out.map(o => o.cv); EMI[key] = out.map(o => o.emi); EYES[key] = out.map(o => o.eyes);
  }
  function regCanvas(key, canvases) { SPR[key] = canvases; EMI[key] = canvases.map(() => null); EYES[key] = canvases.map(() => []); }
  const wrap = (arr, f) => arr[((Math.floor(f || 0) % arr.length) + arr.length) % arr.length];

  /* slot letters used by hand-drawn grids. Each slot maps to a ramp chosen per sprite.
     skin K k q · hair H h j · top T t y · low P p u · boot V B b · acc A a x · acc2 C c z · metal M m n · glow G g f (5,4,3)
     white W w i (5,4,3) · ink o(0) e(1) · eyes E(5) D(4) · digits 0-6 = body ramp levels · r mouth */
  const SLOTCH = { skin: 'Kkq', hair: 'Hhj', top: 'Tty', low: 'Ppu', boot: 'VBb', acc: 'Aax', acc2: 'Ccz', metal: 'Mmn', glow: 'Ggf' };
  const SLOTDEF = { skin: 'skin_tan', hair: 'hair_brown', top: 'cloth_green', low: 'cloth_brown', boot: 'leather', acc: 'khaki', acc2: 'cloth_red', metal: 'steel', glow: 'glow_gold', body: 'gloom', eye: 'eye_amber' };
  function smap(slots = {}) {
    const m = {};
    for (const s in SLOTCH) { const rid = R[slots[s] || SLOTDEF[s]]; const ch = SLOTCH[s], lv = s === 'glow' ? [5, 4, 3] : [4, 3, 2]; for (let i = 0; i < 3; i++) m[ch[i]] = [rid, lv[i]]; }
    const body = R[slots.body || SLOTDEF.body]; for (let i = 0; i <= 6; i++) m[String(i)] = [body, i];
    const eye = R[slots.eye || SLOTDEF.eye];
    m.W = [R.white, 5]; m.w = [R.white, 4]; m.i = [R.white, 3]; m.o = [R.ink, 0]; m.e = [R.ink, 1]; m.E = [eye, 5]; m.D = [eye, 4]; m.r = [R.mouth, 3]; m.X = 'x';
    if (slots.extra) for (const k in slots.extra) { const v = slots.extra[k]; m[k] = [R[v[0]], v[1]]; }
    return m;
  }
  /* build frames from grids: base rows + per-frame row overrides {rowIndex: 'row'} */
  function framesFrom(base, overrides) { return (overrides || [{}]).map(ov => base.map((row, i) => ov[i] != null ? ov[i] : row)); }
  function gridSprite(key, frames, slots, o = {}) {
    const map = smap(slots), W = Math.max(...frames.map(f => Math.max(...f.map(r => r.length)))), H = Math.max(...frames.map(f => f.length));
    const pixes = frames.map((rows, fi) => {
      const p = new Pix(W + 2, H + 2); p.grid(rows, map, 1, 1);
      if (o.shade) for (const s of o.shade) p.shade(typeof s === 'string' ? R[s] : s, o.shadeOpt || {});
      if (o.rim) for (const s of o.rim) p.rim(R[s], o.rimOpt || {});
      if (o.post) o.post(p, fi);
      if (o.outline !== false) p.outline(o.outlineOpt || {});
      return p;
    });
    reg(key, pixes); return pixes;
  }

  /* ------------------------------------------------------------------ palettes ------------------------------------------------------------------ */
  function palettes() {
    if (RAMPS.length) return;
    ramp('ink', 262, 35, 13, { d: 6, ol: 6 });
    ramp('white', 45, 30, 79, { d: 8, ds: 9, sh: 240, hs: 10 });
    ramp('mouth', 350, 55, 30);
    // skin
    ramp('skin_tan', 24, 50, 58, { d: 10 }); ramp('skin_brown', 20, 42, 38, { d: 9 }); ramp('skin_dark', 18, 40, 29, { d: 8 });
    ramp('skin_pink', 12, 58, 64, { d: 10 }); ramp('skin_mid', 24, 45, 47, { d: 10 }); ramp('skin_light', 28, 58, 71, { d: 9 });
    // hair
    ramp('hair_brown', 25, 45, 30, { d: 9 }); ramp('hair_black', 255, 22, 17, { d: 7 }); ramp('hair_grey', 220, 10, 70, { d: 10 }); ramp('hair_auburn', 14, 55, 34, { d: 9 });
    // cloth & materials
    ramp('cloth_green', 100, 34, 38); ramp('khaki', 42, 40, 58, { d: 10 }); ramp('cloth_brown', 28, 30, 32, { d: 9 }); ramp('leather', 20, 40, 26, { d: 8 });
    ramp('cloth_red', 356, 64, 46); ramp('cloth_blue', 215, 55, 46); ramp('cloth_teal', 176, 52, 40); ramp('cloth_purple', 278, 46, 44);
    ramp('cloth_orange', 26, 88, 54); ramp('cloth_yellow', 47, 92, 55, { d: 10 }); ramp('cloth_olive', 72, 30, 40); ramp('denim', 220, 42, 38);
    ramp('cloth_cream', 40, 40, 74, { d: 9 }); ramp('cloth_magenta', 320, 60, 46); ramp('cloth_sky', 198, 60, 55);
    ramp('gold', 44, 88, 52, { d: 12 }); ramp('steel', 225, 12, 60, { d: 12 }); ramp('wood', 26, 46, 36, { d: 9 }); ramp('woodlight', 32, 48, 52, { d: 9 });
    ramp('silver', 215, 18, 66, { d: 11 }); ramp('iron', 235, 14, 36, { d: 9 }); ramp('rust', 18, 60, 40);
    // glows (emissive: drawn again after the lightmap by the engine)
    ramp('glow_gold', 46, 100, 62, { emit: true, d: 10 }); ramp('glow_cyan', 188, 100, 60, { emit: true, d: 10 });
    ramp('glow_orange', 24, 100, 56, { emit: true, d: 10 }); ramp('glow_pink', 338, 100, 62, { emit: true, d: 10 });
    ramp('glow_green', 120, 90, 55, { emit: true, d: 10 }); ramp('glow_violet', 280, 100, 68, { emit: true, d: 9 });
    ramp('glow_white', 50, 100, 80, { emit: true, d: 7 }); ramp('glow_ice', 196, 90, 72, { emit: true, d: 8 }); ramp('glow_red', 0, 100, 56, { emit: true, d: 10 });
    // eyes (emissive + tracked as eye points)
    ramp('eye_amber', 44, 100, 56, { emit: true, eye: true, d: 13 }); ramp('eye_red', 356, 100, 56, { emit: true, eye: true, d: 13 });
    ramp('eye_cyan', 182, 100, 58, { emit: true, eye: true, d: 12 }); ramp('eye_green', 98, 100, 55, { emit: true, eye: true, d: 12 });
    ramp('eye_violet', 290, 100, 68, { emit: true, eye: true, d: 10 }); ramp('eye_white', 200, 70, 84, { emit: true, eye: true, d: 6 });
    ramp('eye_pink', 330, 100, 64, { emit: true, eye: true, d: 11 });
    // creatures
    ramp('gloom', 262, 40, 36, { d: 11 }); ramp('bat', 288, 30, 32, { d: 10 }); ramp('batwing', 318, 34, 30, { d: 9 });
    ramp('quill', 38, 22, 72, { d: 10 }); ramp('thorn', 330, 26, 30, { d: 10 });
    ramp('jackal', 236, 24, 36, { d: 10 }); ramp('saddle', 222, 14, 64, { d: 10 });
    ramp('stone', 238, 16, 46, { d: 11 }); ramp('golem', 232, 22, 48, { d: 11 }); ramp('crack', 26, 100, 56, { emit: true, d: 10 }); ramp('crow', 248, 34, 21, { d: 8 }); ramp('beak', 42, 62, 50);
    ramp('burlap', 34, 40, 52, { d: 10 }); ramp('straw', 47, 72, 60, { d: 10 }); ramp('ragcloth', 205, 26, 30, { d: 9 });
    ramp('dirt', 22, 36, 28, { d: 8 }); ramp('mole', 32, 52, 52, { d: 10 }); ramp('scorp', 286, 30, 36, { d: 11 }); ramp('twig', 32, 38, 46, { d: 10 });
    ramp('wraith', 215, 34, 72, { a: 0.62, aOut: 0.5, d: 9 }); ramp('wraithdark', 250, 40, 20, { a: 0.85 });
    ramp('imp', 200, 48, 46, { d: 11 }); ramp('horn', 40, 22, 76, { d: 9 }); ramp('baboon', 30, 22, 40, { d: 10 }); ramp('baboonface', 345, 24, 34, { d: 9 });
    ramp('crab', 8, 66, 44, { d: 11 }); ramp('gull', 212, 12, 82, { d: 8 }); ramp('gullgrey', 215, 14, 52, { d: 10 });
    ramp('mist', 205, 26, 80, { a: 0.55, aOut: 0.42, d: 8 });
    ramp('hadeda', 30, 16, 42, { d: 9 }); ramp('irid', 150, 55, 40, { d: 10, hh: 290, hs: 25 });
    // bosses & world
    ramp('bark', 18, 30, 30, { d: 9 }); ramp('barkdark', 292, 24, 24, { d: 8 }); ramp('jacadark', 300, 52, 34, { d: 10, hh: 330 }); ramp('eye_rv', 322, 100, 62, { emit: true, eye: true, d: 11 }); ramp('colrock', 8, 30, 32, { d: 10 }); ramp('jaca', 272, 55, 58, { d: 10, hh: 300 }); ramp('leafdark', 150, 30, 24, { d: 8 });
    ramp('rock', 28, 14, 46, { d: 10 }); ramp('rockred', 14, 38, 40, { d: 10 }); ramp('granite', 220, 8, 56, { d: 10 });
    ramp('frost', 205, 40, 66, { d: 10 }); ramp('frostdark', 225, 40, 36, { d: 10 }); ramp('cloud', 215, 20, 84, { d: 7 });
    ramp('crystal', 195, 70, 70, { emit: true, d: 9 }); ramp('ruby', 350, 80, 52, { d: 11 }); ramp('emerald', 140, 70, 46, { d: 11 }); ramp('sapph', 220, 85, 56, { d: 11 }); ramp('amethyst', 285, 70, 60, { d: 11 });
    ramp('sunflower', 46, 95, 55, { d: 11 }); ramp('seed', 20, 45, 20, { d: 6 }); ramp('stem', 100, 45, 32, { d: 9 }); ramp('maize', 64, 42, 46, { d: 9 });
    ramp('bush', 80, 24, 34, { d: 8 }); ramp('protea', 340, 60, 62, { d: 10 }); ramp('fynbos', 105, 30, 30, { d: 8 }); ramp('sand', 40, 30, 70, { d: 8 });
    ramp('vine', 22, 30, 30, { d: 8 }); ramp('snow', 210, 30, 86, { d: 6 }); ramp('bone', 44, 20, 80, { d: 8 }); ramp('aloe', 150, 25, 40, { d: 9 }); ramp('aloeflower', 14, 90, 54, { d: 10 });
    ramp('corr', 210, 10, 56, { d: 11 }); ramp('sausage', 6, 52, 34, { d: 10 }); ramp('bun', 34, 62, 60, { d: 10 }); ramp('mustard', 48, 95, 55);
    ramp('pumpkin', 26, 82, 52, { d: 10 }); ramp('wall', 30, 14, 50, { d: 10 }); ramp('lamp', 220, 10, 36, { d: 9 }); ramp('water', 200, 60, 40, { d: 10 });
    ramp('fire', 30, 100, 55, { emit: true, d: 11 }); ramp('ice', 196, 80, 74, { emit: true, d: 8 }); ramp('foe', 340, 100, 58, { emit: true, d: 10 });
    ramp('spark', 186, 100, 66, { emit: true, d: 9 }); ramp('pebble', 48, 100, 68, { emit: true, d: 9 }); ramp('comet', 30, 100, 62, { emit: true, d: 9 });
  }

  /* ------------------------------------------------------------------ pixel font ------------------------------------------------------------------ */
  // 5x7 caps, x-height 5, 2-row descenders (cell height 9). Each entry: char + ':' + rows (',' separated).
  const FONT_MAIN = [
    '0:.###.,#...#,#..##,#.#.#,##..#,#...#,.###.', '1:.#.,##.,.#.,.#.,.#.,.#.,###', '2:.###.,#...#,....#,..##.,.#...,#....,#####', '3:####.,....#,....#,.###.,....#,....#,####.',
    '4:...#.,..##.,.#.#.,#..#.,#####,...#.,...#.', '5:#####,#....,####.,....#,....#,#...#,.###.', '6:..##.,.#...,#....,####.,#...#,#...#,.###.', '7:#####,....#,...#.,..#..,..#..,.#...,.#...',
    '8:.###.,#...#,#...#,.###.,#...#,#...#,.###.', '9:.###.,#...#,#...#,.####,....#,...#.,.##..',
    'A:.###.,#...#,#...#,#####,#...#,#...#,#...#', 'B:####.,#...#,#...#,####.,#...#,#...#,####.', 'C:.###.,#...#,#....,#....,#....,#...#,.###.', 'D:####.,#...#,#...#,#...#,#...#,#...#,####.',
    'E:#####,#....,#....,####.,#....,#....,#####', 'F:#####,#....,#....,####.,#....,#....,#....', 'G:.###.,#...#,#....,#.###,#...#,#...#,.####', 'H:#...#,#...#,#...#,#####,#...#,#...#,#...#',
    'I:###,.#.,.#.,.#.,.#.,.#.,###', 'J:..###,...#.,...#.,...#.,...#.,#..#.,.##..', 'K:#...#,#..#.,#.#..,##...,#.#..,#..#.,#...#', 'L:#....,#....,#....,#....,#....,#....,#####',
    'M:#...#,##.##,#.#.#,#.#.#,#...#,#...#,#...#', 'N:#...#,#...#,##..#,#.#.#,#..##,#...#,#...#', 'O:.###.,#...#,#...#,#...#,#...#,#...#,.###.', 'P:####.,#...#,#...#,####.,#....,#....,#....',
    'Q:.###.,#...#,#...#,#...#,#.#.#,#..#.,.##.#', 'R:####.,#...#,#...#,####.,#.#..,#..#.,#...#', 'S:.###.,#...#,#....,.###.,....#,#...#,.###.', 'T:#####,..#..,..#..,..#..,..#..,..#..,..#..',
    'U:#...#,#...#,#...#,#...#,#...#,#...#,.###.', 'V:#...#,#...#,#...#,#...#,#...#,.#.#.,..#..', 'W:#...#,#...#,#...#,#.#.#,#.#.#,#.#.#,.#.#.', 'X:#...#,#...#,.#.#.,..#..,.#.#.,#...#,#...#',
    'Y:#...#,#...#,.#.#.,..#..,..#..,..#..,..#..', 'Z:#####,....#,...#.,..#..,.#...,#....,#####',
    'a:....,....,.###,...#,.###,#..#,.###', 'b:#...,#...,###.,#..#,#..#,#..#,###.', 'c:...,...,.##,#..,#..,#..,.##', 'd:...#,...#,.###,#..#,#..#,#..#,.###',
    'e:....,....,.##.,#..#,####,#...,.###', 'f:..#,.#.,###,.#.,.#.,.#.,.#.', 'g:....,....,.###,#..#,#..#,#..#,.###,...#,.##.', 'h:#...,#...,###.,#..#,#..#,#..#,#..#',
    'i:#,.,#,#,#,#,#', 'j:..#,...,..#,..#,..#,..#,..#,..#,##.', 'k:#...,#...,#..#,#.#.,##..,#.#.,#..#', 'l:#.,#.,#.,#.,#.,#.,.#',
    'm:.....,.....,####.,#.#.#,#.#.#,#.#.#,#.#.#', 'n:....,....,###.,#..#,#..#,#..#,#..#', 'o:....,....,.##.,#..#,#..#,#..#,.##.', 'p:....,....,###.,#..#,#..#,#..#,###.,#...,#...',
    'q:....,....,.###,#..#,#..#,#..#,.###,...#,...#', 'r:...,...,#.#,##.,#..,#..,#..', 's:....,....,.###,#...,.##.,...#,###.', 't:.#.,.#.,###,.#.,.#.,.#.,..#',
    'u:....,....,#..#,#..#,#..#,#..#,.###', 'v:.....,.....,#...#,#...#,#...#,.#.#.,..#..', 'w:.....,.....,#...#,#.#.#,#.#.#,#.#.#,.#.#.', 'x:....,....,#..#,#..#,.##.,#..#,#..#',
    'y:....,....,#..#,#..#,#..#,#..#,.###,...#,.##.', 'z:....,....,####,...#,.##.,#...,####',
    '.:.,.,.,.,.,.,#', ',:..,..,..,..,..,.#,.#,#.', '!:#,#,#,#,#,.,#', '?:.###.,#...#,....#,...#.,..#..,.....,..#..', '::.,.,#,.,.,#,.', ';:..,..,.#,..,..,.#,.#,#.',
    '-:...,...,...,###,...,...,...', '+:.....,..#..,..#..,#####,..#..,..#..,.....', '\u2212:...,...,...,###,...,...,...', '\u00d7:.....,.....,#...#,.#.#.,..#..,.#.#.,#...#',
    '%:##..#,##.#.,...#.,..#..,.#...,.#.##,#..##', '/:....#,...#.,...#.,..#..,.#...,.#...,#....', '(:.#,#.,#.,#.,#.,#.,.#', '):#.,.#,.#,.#,.#,.#,#.',
    "':#,#,.", '":#.#,#.#,...', '=:....,....,####,....,####,....,....', '<:...#,..#.,.#..,#...,.#..,..#.,...#', '>:#...,.#..,..#.,...#,..#.,.#..,#...',
    '#:.#.#.,#####,.#.#.,.#.#.,#####,.#.#.,.....', '*:.....,#.#.#,.###.,#####,.###.,#.#.#,.....', '&:.##..,#..#.,.##..,.#...,#.#.#,#..#.,.##.#', '_:.....,.....,.....,.....,.....,.....,#####',
    '\u00b7:.,.,.,#,.,.,.', '[:##,#.,#.,#.,#.,#.,##', ']:##,.#,.#,.#,.#,.#,##', '\u2192:.....,..#..,...#.,#####,...#.,..#..,.....', '\u2190:.....,..#..,.#...,#####,.#...,..#..,.....',
    '\u2191:..#..,.###.,#.#.#,..#..,..#..,..#..,.....', '\u2193:.....,..#..,..#..,..#..,#.#.#,.###.,..#..', '\u2665:.....,.#.#.,#####,#####,.###.,..#..,.....', '\u2605:..#..,..#..,#####,.###.,.#.#.,#...#,.....',
    '\u00e9:..#.,.#..,.##.,#..#,####,#...,.###', '\u00eb:#..#,....,.##.,#..#,####,#...,.###', '\u00ea:.##.,#..#,.##.,#..#,####,#...,.###'
  ];
  const FONT_SMALL = [
    '0:###,#.#,#.#,#.#,###', '1:.#.,##.,.#.,.#.,###', '2:###,..#,###,#..,###', '3:###,..#,.##,..#,###', '4:#.#,#.#,###,..#,..#', '5:###,#..,###,..#,###', '6:###,#..,###,#.#,###',
    '7:###,..#,..#,.#.,.#.', '8:###,#.#,###,#.#,###', '9:###,#.#,###,..#,###', '!:#,#,#,.,#', '+:...,.#.,###,.#.,...', '-:...,...,###,...,...', '\u2212:...,...,###,...,...',
    '.:.,.,.,.,#', '%:#.#,..#,.#.,#..,#.#', 'x:...,#.#,.#.,#.#,...', '\u00d7:...,#.#,.#.,#.#,...', 'K:#.#,#.#,##.,#.#,#.#', 'M:#.#,###,###,#.#,#.#', ':.,#,.,#,.', '/:..#,..#,.#.,#..,#..'
  ];
  const FONTS = {};
  function buildFont(name, list, cellH, space) {
    const glyphs = {}; let x = 0; const parsed = [];
    for (const s of list) { const ch = s[0], rows = s.slice(2).split(','); const w = Math.max(...rows.map(r => r.length)); parsed.push({ ch, rows, w }); }
    const cv = c_canvas(parsed.reduce((a, g) => a + g.w + 1, 0) + 2, cellH), cx = cv.getContext('2d'); cx.fillStyle = '#fff';
    for (const g of parsed) { g.rows.forEach((r, y) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') cx.fillRect(x + i, y, 1, 1); }); glyphs[g.ch] = { x, w: g.w }; x += g.w + 1; }
    FONTS[name] = { cv, glyphs, h: cellH, space, tints: new Map() };
  }
  function fontTint(f, color) {
    let t = f.tints.get(color); if (t) return t;
    if (f.tints.size > 48) f.tints.clear();
    t = c_canvas(f.cv.width, f.cv.height); const x = t.getContext('2d'); x.drawImage(f.cv, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, t.width, t.height);
    f.tints.set(color, t); return t;
  }
  function glyphOf(f, ch) { return f.glyphs[ch] || (ch >= 'a' && ch <= 'z' && f.glyphs[ch.toUpperCase()]) || (ch >= 'A' && ch <= 'Z' && f.glyphs[ch.toLowerCase()]) || null; }
  function textW(str, scale = 1, font = 'main') {
    const f = FONTS[font] || FONTS.main; if (!f) return String(str).length * 6 * scale; let w = 0; str = String(str);
    for (let i = 0; i < str.length; i++) { const ch = str[i]; if (ch === ' ') { w += f.space + 1; continue; } const g = glyphOf(f, ch); w += (g ? g.w : 3) + 1; }
    return Math.max(0, w - 1) * scale;
  }
  function drawRun(ctx, f, tint, str, x, y, s) {
    for (let i = 0; i < str.length; i++) {
      const ch = str[i]; if (ch === ' ') { x += (f.space + 1) * s; continue; }
      const g = glyphOf(f, ch); if (!g) { x += 4 * s; continue; }
      ctx.drawImage(tint, g.x, 0, g.w, f.h, x, y, g.w * s, f.h * s); x += (g.w + 1) * s;
    }
  }
  function text(ctx, str, x, y, o = {}) {
    str = String(str); const f = FONTS[o.font || 'main'] || FONTS.main; if (!f) return 0;
    const s = Math.max(1, Math.round(o.scale || 1)), w = textW(str, s, o.font || 'main');
    if (o.align === 'center') x -= Math.round(w / 2); else if (o.align === 'right') x -= w;
    x = Math.round(x); y = Math.round(y);
    const prev = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
    const ga = ctx.globalAlpha; if (o.alpha != null) ctx.globalAlpha = ga * o.alpha;
    if (o.outline) { const oc = fontTint(f, o.outline === true ? '#120a22' : o.outline); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) drawRun(ctx, f, oc, str, x + dx * s, y + dy * s, s); if (o.shadow !== false) drawRun(ctx, f, oc, str, x, y + 2 * s, s); }
    else if (o.shadow !== false) { const sc = fontTint(f, typeof o.shadow === 'string' ? o.shadow : 'rgba(12,6,26,0.85)'); drawRun(ctx, f, sc, str, x, y + s, s); }
    drawRun(ctx, f, fontTint(f, o.color || '#ffffff'), str, x, y, s);
    ctx.globalAlpha = ga; ctx.imageSmoothingEnabled = prev;
    return w;
  }
  /* a canvas with the text pre-rendered at scale 1 (for DOM titles); o.grad = [top, bottom] colours, o.outline colour, o.shadow colour */
  function textCanvas(str, o = {}) {
    str = String(str); const font = o.font || 'main', f = FONTS[font] || FONTS.main, w = textW(str, 1, font), pad = o.outline ? 1 : 0, sh = o.shadow ? (o.shadowH || 1) : 0;
    const cv = c_canvas(w + pad * 2, f.h + pad * 2 + sh), x = cv.getContext('2d');
    const body = c_canvas(w, f.h), bx = body.getContext('2d'); drawRun(bx, f, f.cv, str, 0, 0, 1);
    if (o.grad) { bx.globalCompositeOperation = 'source-in'; const g = bx.createLinearGradient(0, 0, 0, o.gradH || 7); o.grad.forEach((c, i) => g.addColorStop(i / Math.max(1, o.grad.length - 1), c)); bx.fillStyle = g; bx.fillRect(0, 0, w, f.h); }
    else { bx.globalCompositeOperation = 'source-in'; bx.fillStyle = o.color || '#fff'; bx.fillRect(0, 0, w, f.h); }
    const solid = (col) => { const c = c_canvas(w, f.h), cx = c.getContext('2d'); cx.drawImage(body, 0, 0); cx.globalCompositeOperation = 'source-in'; cx.fillStyle = col; cx.fillRect(0, 0, w, f.h); return c; };
    if (sh) { const s = solid(o.shadow); for (let k = 1; k <= sh; k++) { x.drawImage(s, pad, pad + k); if (o.outline) { x.drawImage(s, pad - 1, pad + k); x.drawImage(s, pad + 1, pad + k); } } }
    if (o.outline) { const ol = solid(o.outline); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) x.drawImage(ol, pad + dx, pad + dy); }
    x.drawImage(body, pad, pad);
    return cv;
  }

  /* ------------------------------------------------------------------ heroes ------------------------------------------------------------------ */
  // 16x18 content: rows 0-13 upper body (bobs 1 px down on stride frames), rows 14-17 legs. Facing right.
  const LEG_DY = [0, 1, 0, 1];
  const LEGS = {
    pants: [
      ['.....pppppp.....', '.....uu..pp.....', '.....uu..pp.....', '.....bbb.BBB....'],
      ['................', '.....pppppp.....', '....uu....pp....', '...bbb.....BBB..'],
      ['.....pppppp.....', '......uppp......', '......uupp......', '......bBBBB.....'],
      ['................', '.....pppppp.....', '....pp....uu....', '...BBB.....bbb..']],
    shorts: [
      ['.....pppppp.....', '.....qq..kk.....', '.....qq..kk.....', '.....bbb.BBB....'],
      ['................', '.....pppppp.....', '....qq....kk....', '...bbb.....BBB..'],
      ['.....pppppp.....', '......qkkk......', '......qqkk......', '......bBBBB.....'],
      ['................', '.....pppppp.....', '....kk....qq....', '...BBB.....bbb..']],
    skirt: [
      ['....tTTTTtt...m.', '....yttttty...m.', '.....qq..kk...m.', '.....bbb.BBB..n.'],
      ['..............m.', '....tTTTTttt..m.', '...yttttttty..m.', '...bbb...BBB..n.'],
      ['....tTTTTtt...m.', '....yttttty...m.', '......qkk.....m.', '......bBBB....n.'],
      ['..............m.', '....tTTTTttt..m.', '...yttttttty..m.', '...BBB...bbb..n.']],
    overall: [
      ['.....pppppp.....', '.....uu..pp.....', '.....uu..pp.....', '.....bbb.BBB....'],
      ['................', '.....pppppp.....', '....uu....pp....', '...bbb.....BBB..'],
      ['.....pppppp.....', '......uppp......', '......uupp......', '......bBBBB.....'],
      ['................', '.....pppppp.....', '....pp....uu....', '...BBB.....bbb..']]
  };
  const HEROES = {
    riaan: { slots: { skin: 'skin_tan', hair: 'hair_brown', top: 'cloth_green', low: 'cloth_brown', boot: 'leather', acc: 'khaki', glow: 'glow_gold', metal: 'wood' }, legs: 'pants', top: [
      '......aAAAa.....',
      '.....aaAAAAa....',
      '.....xxxxxxx....',
      '..xaaaaAAaaaaa..',
      '....hjqqqqqqq...',
      '....hhkkkkkek...',
      '....hjkqkkkek...',
      '....hjkkkkkkkk..',
      '.....jkkkkkkq...',
      '......qkkkkq....',
      '.....yttTTtt....',
      '....yytTTTtykk..',
      '....yyttttyynG..',
      '.....xxaxxxx....'] },
    thandi: { slots: { skin: 'skin_brown', hair: 'hair_black', top: 'cloth_purple', acc: 'cloth_sky', acc2: 'gold', boot: 'leather', glow: 'glow_cyan', metal: 'wood' }, legs: 'skirt', top: [
      '......aAa....fGf',
      '.....aAAAa...GWG',
      '....aaAAAAa..fGf',
      '....xaaaaaaa..m.',
      '....xxkkkkkk..m.',
      '....xkkkkkek..m.',
      '....xkqkkkek..m.',
      '....jkkkkkkkk.m.',
      '.....kkkkkkq..m.',
      '......qkkkq...m.',
      '.....ytTTTty.km.',
      '....yytTTTtttkm.',
      '....yyttttttt.m.',
      '....cCcccccCc.m.'] },
    koos: { slots: { skin: 'skin_pink', hair: 'hair_grey', top: 'cloth_teal', low: 'cloth_brown', boot: 'leather', acc: 'cloth_olive', acc2: 'cloth_red', metal: 'steel' }, legs: 'pants', top: [
      '................',
      '.....aaaaaa.....',
      '....aAAAAAAaa...',
      '....xxxxxxxxxaa.',
      '....hhkkkkkkk...',
      '....hkkkkkkek...',
      '....hkqkkkkekk..',
      '....hkkkkWWWWk..',
      '.....kkkkqiWWq..',
      '.....qkkkkkq....',
      '...yttWWWWWtt...',
      '..yytWWWWWWWtkm.',
      '..yytWWcCcWWykmm',
      '..yyiWWWWWWWi.m.'] },
    lerato: { slots: { skin: 'skin_mid', hair: 'hair_auburn', top: 'cloth_yellow', low: 'denim', boot: 'white_shoe', acc: 'khaki', acc2: 'cloth_red', metal: 'woodlight' }, legs: 'shorts', top: [
      '................',
      '......ccccc.....',
      '.....cCCcccc....',
      '....zcccccccz...',
      '..jhhhkkkkkkk...',
      '.jj.hhkkkkkek...',
      '.j..hkqkkkkek...',
      '....hkkkkkkkkk..',
      '.....kkkkkkkq...',
      '......qkkkkq....',
      '..aaa.tTTTtt....',
      '.aAAaytTTTttkM..',
      '.aaaayttttttkMM.',
      '.xaax.pppppp....'] },
    zola: { slots: { skin: 'skin_dark', hair: 'hair_black', top: 'cloth_olive', low: 'cloth_brown', boot: 'leather', acc: 'khaki', acc2: 'cloth_cream', metal: 'iron' }, legs: 'pants', top: [
      '................',
      '......aaaaa.....',
      '.....aAAAAAa....',
      '...xaaaaaaaaax..',
      '....xhkkkkkkk...',
      '....hhkkknWnk...',
      '....hkqkknenk...',
      '....hkkkknnnkk..',
      '.....kkkkkkq....',
      '......qnkkq.....',
      '.....tnccTnt....',
      '....yttnMMnyk...',
      '....yttmnnmyk...',
      '.....xxaxxx.....'] },
    sipho: { slots: { skin: 'skin_brown', hair: 'hair_black', top: 'cloth_blue', low: 'cloth_blue', boot: 'leather', acc: 'cloth_yellow', acc2: 'cloth_orange', metal: 'steel', glow: 'glow_white' }, legs: 'overall', top: [
      '......AAAAA.....',
      '.....aAAAAAa....',
      '....aaaaaaaaGg..',
      '...xxxxxxxxxx...',
      '....hkkkkkkkk...',
      '....hkkkkkkek...',
      '....hkqkkkkek...',
      '....hkkkkkkkkk..',
      '.....kkkkkkkq...',
      '......qkkkq.nMm.',
      '.....tTTTTtt.m..',
      '....yCCCCCCCkm..',
      '....yttttttyym..',
      '.....ppppppp.m..'] },
    drico: { slots: { skin: 'skin_light', hair: 'hair_brown', top: 'white_shirt', low: 'denim', boot: 'white_shoe', acc: 'cloth_red', metal: 'gold' }, legs: 'pants', top: [
      '................',
      '......aaaaa.....',
      '.....aAAAAAa....',
      '....xaaaaaaaaaa.',
      '....hhkkkkkk....',
      '....hkkkoooooo..',
      '....hkqkkoWoo...',
      '....hkkkkkkkkk..',
      '.....kkkkkkkq...',
      '......qkkkkq....',
      '.....tTTTTtt....',
      '....ytTTTTttk...',
      '....yyttttttkM..',
      '.....ppppppp.m..'] }
  };
  function buildHeroes() {
    ramp('white_shoe', 220, 12, 80, { d: 8 }); ramp('white_shirt', 200, 14, 78, { d: 9 });
    for (const id in HEROES) {
      const h = HEROES[id], map = smap(h.slots), frames = [];
      for (let f = 0; f < 4; f++) {
        const p = new Pix(18, 20);
        p.grid(LEGS[h.legs][f], map, 1, 1 + 14);
        p.grid(h.top, map, 1, 1 + LEG_DY[f]);
        p.outline();
        frames.push(p);
      }
      reg('hero_' + id, frames);
    }
  }

  /* ------------------------------------------------------------------ creatures ------------------------------------------------------------------ */
  function proc(key, n, w, h, fn, o = {}) {
    const frames = [];
    for (let f = 0; f < n; f++) { const p = new Pix(w, h); fn(p, f); if (o.outline !== false) p.outline(o.outlineOpt || {}); frames.push(p); }
    reg(key, frames); return frames;
  }
  const SHADE_ALL = (p, ids) => ids.forEach(id => p.shade(R[id]));

  function buildCreatures() {
    /* gloomling: a living drop of ink with big lamp eyes; squash and stretch */
    proc('en_gloomling', 4, 16, 15, (p, f) => {
      const sx = [1, 1.14, 1, 0.9][f], sy = [1, 0.86, 1, 1.12][f], rx = 5.3 * sx, ry = 4.6 * sy, cx = 8, cy = 13 - ry;
      p.ell(cx, cy, rx, ry, R.gloom, 3); p.rect(Math.round(cx - rx + 1), 12, Math.round(rx * 2 - 2), 1, R.gloom, 3);
      const top = Math.floor(cy - ry); p.set(cx, top, R.gloom, 3); p.set(cx + 1, top - 1, R.gloom, 3); p.set(cx + 2, top - 2 + (f === 1 ? 1 : 0), R.gloom, 3); // wisp curl
      p.set(cx - 4, 13, R.gloom, 2); p.set(cx + 3, 13, R.gloom, 2); if (f % 2 === 0) p.set(cx - 1, 13, R.gloom, 2);
      p.shade(R.gloom, { cap: 5 });
      const ey = Math.round(cy - 0.5);
      for (const ex of [cx - 2, cx + 2]) { p.set(ex, ey, R.eye_amber, 5); p.set(ex + 1, ey, R.eye_amber, 5); p.set(ex, ey + 1, R.eye_amber, 4); p.set(ex + 1, ey + 1, R.eye_amber, 4); }
      p.set(cx - 3, ey - 1, R.gloom, 1); p.set(cx + 4, ey - 1, R.gloom, 1); // brow
      p.set(cx - 2, top + 1, R.gloom, 5);
    });

    /* duskbat */
    gridSprite('en_duskbat', [
      ['x.............x', 'ax...........xa', 'aax..3...3..xaa', '.aax.33333.xaa.', '..aaa3E3E3aaa..', '...aa33333aa...', '.....33333.....', '......3.3......', '...............'],
      ['...............', '...............', '.....3...3.....', '.....33333.....', 'xaaaa3E3E3aaaax', '.xaAa33333aAax.', '..x.x33333x.x..', '......3.3......', '...............'],
      ['...............', '...............', '.....3...3.....', '.....33333.....', '....a3E3E3a....', '...aa33333aa...', '..aaa33333aaa..', '.aax..3.3..xaa.', 'ax...........xa']
    ], { body: 'bat', acc: 'batwing', eye: 'eye_red' }, { shade: ['bat', 'batwing'], rim: ['bat'] });

    /* thornback: a porcupine-like shadow with bone quills */
    const tb = ['....A....A......', '..A..a..a..A....', '...a.aa.a.a.....', '.A..aaaaaaa.A...', '..aaaaaaaaaaa...', '.aaaaaaaaaaaa3..', 'aaaaxaxaxaxa333.', '.xx3333333333E3.', '...333333333333o', '...2333333333332', '....22.22..22...', '....11..11.11...'];
    gridSprite('en_thornback', framesFrom(tb, [{}, { 10: '...22..22.22....', 11: '...11..11..11...' }]), { body: 'thorn', acc: 'quill', eye: 'eye_amber' }, { shade: ['thorn'], rim: ['thorn'] });

    /* jackal: 4-frame lope */
    const jk = ['..............4..4..', '..............43.43.', '.............433333.', '............3333E33.', '.4..........3333333o', '34.aaaaaaaaa33332...', '.33aAAAAAAAaa333....', '..33333333333333....', '...3333333333332....'];
    const jl = [
      ['...33.........33....', '..33...........33...', '.33.............3...', '.2...............2..'],
      ['....33.......33.....', '....3.3......3.3....', '...3...3....3...3...', '...2...2....2...2...'],
      ['.....33.....33......', '......33...33.......', '.......3..33........', '.......2..2.........']];
    gridSprite('en_jackal', [jk.concat(jl[0]), jk.concat(jl[1]), jk.concat(jl[2]), jk.concat(jl[1])], { body: 'jackal', acc: 'saddle', eye: 'eye_amber' }, { shade: ['jackal'], rim: ['jackal'] });

    /* golem: stacked night-stone with a molten core */
    proc('en_golem', 2, 24, 25, (p, f) => {
      const b = f ? 1 : 0, st = R.golem;
      const part = fn => { const t = new Pix(p.w, p.h); fn(t); t.shade(st, { cap: 5 }); t.rim(st); t.outline({ lv: 1 }); p.blit(t, 0, 0); };
      part(t => t.ell(19.5, 16 + b - (f ? 0 : 2), 2.8, 3, st, 3));
      part(t => t.ell(8, 21, 2.6, 2.6, st, 3)); part(t => t.ell(15, 21, 2.6, 2.6, st, 3));
      part(t => t.ell(12, 14 + b, 6.5, 6, st, 3));
      part(t => t.ell(18.5, 10 + b, 3.4, 3.2, st, 3));
      part(t => t.ell(12, 5 + b, 3.6, 3.3, st, 3));
      part(t => t.ell(5.5, 10 + b, 3.4, 3.2, st, 3));
      part(t => t.ell(4.5, 16 + b - (f ? 2 : 0), 2.8, 3, st, 3));
      const cr = R.crack;
      p.line(8, 10 + b, 12, 14 + b, cr, 4); p.line(12, 14 + b, 16, 11 + b, cr, 4); p.line(12, 14 + b, 11, 19 + b, cr, 4); p.line(9, 17 + b, 11, 19 + b, cr, 3); p.line(15, 16 + b, 16, 18 + b, cr, 3);
      p.line(4, 9 + b, 6, 11 + b, cr, 3); p.line(17, 9 + b, 19, 11 + b, cr, 3); p.set(4, 16 + b - (f ? 2 : 0), cr, 4); p.set(19, 16 + b - (f ? 0 : 2), cr, 4); p.set(8, 21, cr, 3); p.set(15, 21, cr, 3);
      p.ell(12, 14 + b, 1.3, 1.3, cr, 5); p.set(12, 14 + b, R.glow_white, 6);
      for (const ex of [10, 13]) { p.set(ex, 5 + b, R.eye_amber, 5); p.set(ex + 1, 5 + b, R.eye_amber, 5); }
      p.line(9, 4 + b, 11, 4 + b, st, 1); p.line(13, 4 + b, 15, 4 + b, st, 1);
    });

    /* crow */
    gridSprite('en_crow', [
      ['..34...........', '..344..........', '...343.........', '....3332.......', '....33333.333..', '.2333333333E3aa', '222333333333a..', '.2..2222222....', '...............'],
      ['...............', '...............', '...............', '...........333.', '....3333333333E', '.244444443333aa', '222333333333a..', '.2..2222222....', '...............'],
      ['...............', '...............', '...............', '...........333.', '....33333333E33', '.2333333333333a', '222333333332a..', '.2..33333......', '.....3333......', '......33.......']
    ], { body: 'crow', acc: 'beak', eye: 'eye_red' }, { shade: ['crow'], rim: ['crow'] });

    /* scarecrow: hops on its pole */
    const sc = ['......aa......', '.....aAAa.....', '....aaAAaa....', '..xaaaaaaaax..', '....kkKkkk....', '....kEkkEk....', '....kkkkkk....', '....keoeok....', '.....qkkq.....', 'zc.tttTTttt.cz', 'cCyttttTttttCc', '.c.ytttttty.c.', '...yyttttyy...', '....yt.ty.y...', '......mm......', '......mm......', '......mm......', '......mn......', '......nn......'];
    const sc2 = ['..............', '..............'].concat(sc.slice(0, 9), ['cz.tttTTttt.zc', '.cCttttTttttC.', '...ytttttty...', '...yyttttyy...', '...y.tt.y.y...', '......mm......', '......mm......', '......mn......', '......nn......'].slice(0, 8));
    gridSprite('en_scarecrow', [['..', '..'].concat(sc), sc2.concat(['..............', '..............'])], { skin: 'burlap', acc: 'straw', acc2: 'straw', top: 'ragcloth', metal: 'wood', eye: 'eye_amber' }, { shade: ['ragcloth'] });

    /* mole: pops out of its mound */
    gridSprite('en_mole', [
      ['..............', '.....4433.....', '....4333333...', '...33333E333..', '...3333333333r', '..w333333333..', '.aaaaaaaaaaaa.', 'aaAaaaAaaaAaax', '.xxxxxxxxxxxx.'],
      ['..a.......a...', '.a...........a', '..............', '.....4433.....', '....433E333r..', '...w33333333..', '.aaaaaaaaaaaa.', 'aaAaaaAaaaAaax', '.xxxxxxxxxxxx.']
    ], { body: 'mole', acc: 'dirt', eye: 'eye_amber' }, { shade: ['mole', 'dirt'] });

    /* scorpion: tail arcs over the back, glowing sting */
    proc('en_scorpion', 2, 22, 16, (p, f) => {
      const s = R.scorp, sw = f ? 1 : 0;
      for (let i = 0; i < 4; i++) { const x0 = 7 + i * 2 + (f && i % 2 ? 1 : 0); p.line(x0, 12, x0 - 1 + (i % 2 === f ? 0 : 2), 14, s, 2); }
      p.ell(10, 11, 6, 2.6, s, 3); p.ell(16, 10.5, 2.6, 2.3, s, 3);
      p.line(17, 9, 19, 7 - sw, s, 3); p.ell(19.5, 6 - sw, 1.8, 1.4, s, 3); p.set(21, 5 - sw, s, 3); p.set(21, 7 - sw, s, 3);
      const tail = [[5, 10], [3.6, 8], [3.2, 5.6], [4.2, 3.4], [6.2, 2.2], [8.6, 2 + sw * 0.4], [10.6, 3 + sw * 0.6]];
      tail.forEach(([x, y], i) => p.ell(x, y, 1.9 - i * 0.12, 1.9 - i * 0.12, s, 3));
      p.shade(s, { cap: 4 }); p.rim(s);
      for (let i = 0; i < 5; i++) p.set(6 + i * 2, 11, s, 2);
      p.set(11 + sw, 5, R.glow_green, 5); p.set(12 + sw, 5, R.glow_green, 4); p.set(12 + sw, 6, R.glow_green, 3);
      p.set(17, 9, R.eye_red, 5); p.set(16, 9, R.eye_red, 4);
    });

    /* tumbleweed: a rolling tangle with something looking out */
    proc('en_tumbleweed', 4, 16, 16, (p, f) => {
      const rng = makeRng(77), a0 = f * Math.PI / 8;
      for (let y = 1; y < 16; y++) for (let x = 1; x < 16; x++) if ((x - 8) ** 2 + (y - 8) ** 2 < 40 && ((x * 3 + y * 5 + f) % 4 === 0)) p.set(x, y, R.twig, 1);
      for (let i = 0; i < 34; i++) {
        const a = rng.next() * TAU + a0, r1 = rng.range(1, 6.5), b = a + rng.range(1.2, 2.6), r2 = rng.range(2, 6.8);
        p.line(8 + Math.cos(a) * r1, 8 + Math.sin(a) * r1, 8 + Math.cos(b) * r2, 8 + Math.sin(b) * r2, R.twig, rng.next() < 0.4 ? 4 : 3);
      }
      for (let i = 0; i < 6; i++) { const a = rng.next() * TAU + a0; p.set(8 + Math.cos(a) * 7.3, 8 + Math.sin(a) * 7.3, R.twig, 3); }
      p.set(7, 8, R.eye_amber, 5); p.set(10, 8, R.eye_amber, 5); p.rim(R.twig, { top: 5 });
    }, { outlineOpt: {} });

    /* wraith: translucent hooded spirit */
    const wr = ['.....444.....', '....44444....', '...4433344...', '...43aaaa34..', '...3aEaaEa3..', '...3aaaaaa3..', '..33aaaaa33..', '.3333aaa3333.', '33.3333333.33', '3..3333333..3', '...3333333...', '...333333....', '....33333....', '....3333.....', '.....333.....', '.....33......', '......3......', '.......3.....'];
    gridSprite('en_wraith', framesFrom(wr, [{}, { 12: '.....33333...', 13: '.....3333....', 14: '......333....', 15: '......33.....', 16: '.....3.......', 17: '....3........' }, { 8: '.3.3333333.3.', 9: '33.3333333.33', 15: '....33.......', 16: '...3.........', 17: '..3..........' }]),
      { body: 'wraith', acc: 'wraithdark', eye: 'eye_cyan' }, { shade: ['wraith'] });

    /* frost imp */
    const im = ['...a.....a..', '...aa...aa..', '....a333a...', '...3333333..', '...33E33E3..', '...33333333.', '....3eWe3...', '..3.33333.3.', '.33333333333', '....33333...', '....33.33...', '....2...2...', '...22...22..'];
    gridSprite('en_imp', framesFrom(im, [{}, { 7: '.3..33333..3', 8: '..333333333.', 10: '...33...33..', 11: '...2.....2..', 12: '..22.....22.' }]), { body: 'imp', acc: 'horn', eye: 'eye_amber' }, { shade: ['imp'] });

    /* baboon */
    const bb = ['..3...............', '.3.3..............', '.3..3........444..', '....3.33333.44444.', '....333333333E33aa', '...3333333333333ao', '...333333333333aa.', '....33333333333...'];
    gridSprite('en_baboon', [bb.concat(['....33.....33.3...', '...33.....33..33..', '...22.....22...22.']), bb.concat(['.....33...33..3...', '.....3...33...3...', '.....2...2....2...'])], { body: 'baboon', acc: 'baboonface', eye: 'eye_amber' }, { shade: ['baboon'], rim: ['baboon'] });

    /* crab */
    const cb = ['......E..E......', '..a...3..3...a..', '.aAa.444444.aAa.', '.a.aa333333aa.a.', '..aa33333333aa..', '....33333333....', '...2222222222...', '..2.2.2..2.2.2..', '.2..2......2..2.'];
    gridSprite('en_crab', framesFrom(cb, [{}, { 3: '..aaa333333aaa..', 7: '...2.2.2..2.2.2.', 8: '..2..2....2..2..' }]), { body: 'crab', acc: 'crab', eye: 'eye_cyan' }, { shade: ['crab'] });

    /* gull */
    gridSprite('en_gull', [
      ['o..............o', 'xa............ax', '.aa...4444...aa.', '..aa.4E44E4.aa..', '...aaa4cc4aaa...', '.....44rr44.....', '......4444......', '.......44.......', '................'],
      ['................', '................', '......4444......', '.aaa.4E44E4.aaa.', 'oxaaaa4cc4aaaaxo', '.....44rr44.....', '......4444......', '.......44.......', '................'],
      ['................', '................', '......4444......', '.....4E44E4.....', '...aaa4cc4aaa...', '..aa.44rr44.aa..', '.aa...4444...aa.', 'xa.....44.....ax', 'o..............o']
    ], { body: 'gull', acc: 'gullgrey', acc2: 'beak', eye: 'eye_red' }, { shade: ['gullgrey'] });

    /* sea mist & mistling: drifting cloud wisps with eyes */
    const mistFn = (scale, eyes) => (p, f) => {
      const ph = f * TAU / 3, m = R.mist, cx = p.w / 2;
      const blobs = [[0, 0.2, 0.55], [-0.45, 0.35, 0.36], [0.45, 0.32, 0.38], [-0.2, -0.25, 0.4], [0.25, -0.2, 0.36]];
      blobs.forEach(([bx, by, br], i) => p.ell(cx + bx * 8 * scale + Math.sin(ph + i) * 0.6 * scale, p.h / 2 + by * 8 * scale + Math.cos(ph + i * 2) * 0.5, br * 9 * scale, br * 7 * scale, m, 3));
      p.shade(m, { cap: 4, lo: -0.4 });
      if (eyes) { const ey = Math.round(p.h / 2 - 0.5); p.set(cx - 2 * scale, ey, R.eye_cyan, 5); p.set(cx + 2 * scale - 1, ey, R.eye_cyan, 5); if (scale > 1) { p.set(cx - 2 * scale + 1, ey, R.eye_cyan, 4); p.set(cx + 2 * scale, ey, R.eye_cyan, 4); } }
    };
    proc('en_mist', 3, 24, 18, mistFn(1.35, true));
    proc('en_mistling', 3, 13, 11, mistFn(0.7, true));
  }

  /* ------------------------------------------------------------------ bosses ------------------------------------------------------------------ */
  Pix.prototype.capsule = function (x0, y0, x1, y1, r0, r1, rid, lv) {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
    for (let i = 0; i <= n; i++) { const t = i / n, r = lerp(r0, r1, t); if (r < 0.75) this.set(lerp(x0, x1, t), lerp(y0, y1, t), rid, lv); else this.ell(lerp(x0, x1, t), lerp(y0, y1, t), r, r, rid, lv); }
    return this;
  };
  Pix.prototype.chain = function (pts, r0, r1, rid, lv) { for (let i = 0; i + 1 < pts.length; i++) this.capsule(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], lerp(r0, r1, i / (pts.length - 1)), lerp(r0, r1, (i + 1) / (pts.length - 1)), rid, lv); return this; };
  function rot90(p) { const q = new Pix(p.h, p.w); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) q.d[x * q.w + (p.h - 1 - y)] = p.d[y * p.w + x]; return q; }

  function buildBosses() {
    /* the Jacaranda Treant */
    proc('boss_treant', 3, 84, 94, (p, f) => {
      const sw = [-1, 0, 1][f], bk = R.barkdark, ja = R.jacadark, arm = f === 1 ? -4 : 0, cx = 42;
      p.poly([20, 93, 30, 78, 54, 78, 64, 93], bk, 3);
      for (const [x0, x1, w] of [[30, 6, 3], [54, 78, 3], [36, 22, 2.2], [48, 62, 2.2]]) p.chain([[x0, 86], [lerp(x0, x1, 0.6), 90], [x1, 93]], w, 0.8, bk, 3);
      p.poly([29, 82, 28, 60, 30, 44, 35, 34, 49, 34, 54, 44, 56, 60, 55, 82], bk, 3);
      p.chain([[31, 52], [20, 46 + arm], [11, 37 + arm * 1.5], [6, 28 + arm * 2]], 4, 1.4, bk, 3);
      p.chain([[53, 52], [64, 46 - arm], [73, 37 - arm], [78, 28 - arm]], 4, 1.4, bk, 3);
      for (const [x, y, d] of [[6, 28 + arm * 2, -1], [78, 28 - arm, 1]]) { p.chain([[x, y], [x + d * 4, y - 4], [x + d * 5, y - 7]], 1.2, 0.5, bk, 3); p.chain([[x, y], [x - d * 1, y - 6]], 1.1, 0.5, bk, 3); p.chain([[x, y], [x + d * 6, y + 1], [x + d * 8, y - 1]], 1.1, 0.5, bk, 3); }
      p.shade(bk, { cap: 6 }); p.rim(bk, { top: 4, side: 5 });
      for (const gx of [33, 38, 46, 51]) p.line(gx, 64, gx + (gx % 3) - 1, 80, bk, 1);
      const bl = [[42, 20, 23, 14], [20, 25, 13, 10], [64, 25, 13, 10], [30, 11, 13, 9], [54, 11, 13, 9], [42, 6, 11, 6], [9, 30, 7, 5], [75, 30, 7, 5], [42, 32, 17, 6]];
      bl.forEach(([x, y, rx, ry], i) => p.ell(x + sw * (i % 3 === 0 ? 1 : i % 3 === 1 ? 0.5 : -0.5), y, rx, ry, ja, 3));
      p.shade(ja, { cap: 8, hi: 0.3, lo: -0.12, deep: -0.5 }); p.rim(ja, { top: 5, side: 4 });
      const rng = makeRng(31 + f);
      for (let i = 0; i < 46; i++) { const x = rng.int(4, 80), y = rng.int(1, 37); if (p.rid(x, y) === ja && p.lv(x, y) >= 2) p.set(x, y, R.glow_violet, rng.chance(0.3) ? 5 : 4); }
      for (let i = 0; i < 16; i++) { const x = rng.int(4, 80), y = rng.int(3, 36); if (p.rid(x, y) === ja) p.set(x, y, R.eye_rv, 4); }
      for (let i = 0; i < 14; i++) p.set(rng.int(6, 78), rng.int(40, 90), R.glow_violet, rng.chance(0.5) ? 5 : 4);
      // the face: furious brows, burning eyes, a maw full of embers
      p.line(31, 45, 39, 49, bk, 0); p.line(31, 46, 39, 50, bk, 1); p.line(45, 49, 53, 45, bk, 0); p.line(45, 50, 53, 46, bk, 1);
      for (const ex of [34, 48]) { p.ell(ex + 1, 52, 3, 2.4, R.ink, 0); p.rect(ex, 51, 3, 2, R.eye_rv, 5); p.set(ex + 1, 51, R.glow_white, 6); }
      const mo = f === 1 ? 2 : 0; p.poly([33, 60, 51, 60, 48, 68 + mo, 36, 68 + mo], R.ink, 0); p.poly([35, 62, 49, 62, 46, 67 + mo, 38, 67 + mo], R.glow_pink, 3);
      for (let x = 34; x <= 50; x += 3) { p.set(x, 61, R.bone, 5); p.set(x + 1, 66 + mo, R.bone, 4); }
      p.set(42, 64 + mo, R.glow_white, 5);
    }, { outlineOpt: {} });

    /* the Harvester: a scarecrow giant with a moon-bright scythe */
    proc('boss_harvester', 2, 56, 66, (p, f) => {
      const b = f, st = R.straw, rc = R.ragcloth, bu = R.burlap, wd = R.wood;
      p.capsule(22, 46, 18, 64, 2.2, 1.6, wd, 3); p.capsule(32, 46, 36, 64, 2.2, 1.6, wd, 3);
      for (const y of [52, 57]) { p.rect(16, y, 6, 2, st, 3); p.rect(33, y, 6, 2, st, 3); }
      p.poly([13, 24 + b, 41, 24 + b, 46, 50, 8, 50], rc, 3);
      for (let x = 8; x < 46; x += 3) p.rect(x, 50, 2, (x * 7) % 4 + 1, rc, 2);
      p.capsule(14, 27 + b, 6, 40 + b, 3, 2.4, rc, 3); p.capsule(40, 27 + b, 46, 36 + b, 3, 2.4, rc, 3);
      p.ell(5, 42 + b, 2.5, 2.5, st, 4); p.ell(47, 37 + b, 2.2, 2.2, st, 4);
      p.shade(rc, { cap: 6 });
      p.rect(25, 26 + b, 4, 20, rc, 2); p.line(20, 30 + b, 21, 44, rc, 1);
      // scythe
      const sx = 49, sy = 4 - b;
      p.capsule(sx, sy, 50, 64, 1.2, 1.2, wd, 3);
      p.chain([[sx, sy], [43, 1 - b], [35, 0 - b], [27, 2 - b], [20, 6 - b], [16, 11 - b], [15, 15 - b]], 2.4, 0.6, R.silver, 3);
      p.shade(R.silver, { cap: 3 }); p.shade(wd, { cap: 2 });
      for (const [x, y] of [[44, 3], [36, 2], [28, 4], [22, 8]]) p.set(x, y - b, R.glow_white, 5);
      // head and hat
      p.ell(27, 17 + b, 9.5, 8.5, bu, 3); p.shade(bu, { cap: 6 });
      p.ell(27, 9 + b, 15, 3.2, st, 3); p.ell(27, 5 + b, 7.5, 5, st, 3); p.shade(st, { cap: 4 }); p.rect(20, 8 + b, 15, 1, R.rust, 2);
      for (const ex of [22, 31]) { p.ell(ex + 0.5, 16 + b, 2.2, 2.2, R.ink, 1); p.set(ex, 16 + b, R.eye_amber, 5); p.set(ex + 1, 16 + b, R.eye_amber, 5); p.set(ex, 17 + b, R.eye_amber, 4); p.set(ex + 1, 17 + b, R.eye_amber, 4); }
      p.line(20, 21 + b, 34, 21 + b, R.ink, 1); for (let x = 21; x <= 33; x += 3) { p.set(x, 20 + b, R.ink, 1); p.set(x, 22 + b, R.ink, 1); }
      for (const [x, y] of [[16, 24], [19, 25], [35, 25], [38, 24], [6, 38], [46, 33]]) { p.set(x, y + b, st, 5); p.set(x + 1, y + 1 + b, st, 4); }
    });

    /* the Koppie Colossus: a dolerite hill that stood up */
    proc('boss_colossus', 2, 66, 60, (p, f) => {
      const r = R.colrock, up = f ? 4 : 0;
      const part = fn => { const t = new Pix(p.w, p.h); fn(t); t.shade(r, { cap: 8 }); t.rim(r); t.outline({ lv: 1 }); p.blit(t, 0, 0); };
      part(t => t.ell(58, 38 + up, 7, 6.5, r, 3));
      part(t => t.ell(22, 52, 8, 7, r, 3)); part(t => t.ell(44, 52, 8, 7, r, 3));
      part(t => t.ell(53, 27, 9, 8, r, 3));
      part(t => t.ell(33, 37, 18, 15, r, 3));
      part(t => { t.ell(33, 16, 10, 8.5, r, 3); });
      part(t => t.ell(33, 8.5, 11, 4, r, 3));
      part(t => t.ell(13, 27, 9, 8, r, 3));
      part(t => t.ell(8, 42 - up, 7, 6.5, r, 3));
      for (const y of [31, 39, 46]) for (let x = 17; x < 50; x++) if (p.rid(x, y) === r && p.lv(x, y) > 1 && (x + y) % 9 !== 0 && p.rid(x, y - 2) === r) p.set(x, y, r, Math.max(1, p.lv(x, y) - 1));
      const cr = R.crack;
      p.line(26, 30, 31, 37, cr, 5); p.line(31, 37, 38, 35, cr, 5); p.line(31, 37, 30, 45, cr, 4); p.line(38, 35, 43, 40, cr, 4); p.line(22, 40, 27, 44, cr, 4); p.line(40, 44, 45, 47, cr, 4); p.ell(31, 37, 1.6, 1.6, cr, 5); p.set(31, 37, R.glow_white, 6); p.line(10, 23, 16, 28, cr, 4); p.line(50, 24, 56, 29, cr, 4); p.line(5, 40 - up, 10, 44 - up, cr, 4); p.line(55, 36 + up, 60, 41 + up, cr, 4); p.line(20, 50, 24, 54, cr, 3); p.line(42, 50, 46, 54, cr, 3);
      p.rect(27, 16, 3, 1, R.eye_amber, 5); p.rect(36, 16, 3, 1, R.eye_amber, 5); p.rect(27, 17, 3, 1, R.eye_amber, 4); p.rect(36, 17, 3, 1, R.eye_amber, 4);
      p.line(26, 14, 30, 15, r, 1); p.line(36, 15, 40, 14, r, 1); p.line(29, 21, 37, 21, R.ink, 1); p.set(31, 22, R.glow_orange, 4); p.set(34, 22, R.glow_orange, 3);
      const rng = makeRng(9);
      for (const [bx, by] of [[28, 5], [37, 4], [9, 20], [57, 21], [33, 3]]) for (let i = 0; i < 7; i++) p.set(bx + rng.int(-2, 2), by + rng.int(-1, 1), R.bush, rng.int(2, 4));
    });

    /* the Pass Wyrm: frost serpent head + body segment */
    proc('boss_wyrm', 2, 48, 40, (p, f) => {
      const fr = R.frost, op = f ? 4 : 0;
      p.capsule(12, 10, 3, 2, 2.6, 0.8, R.ice, 4); p.capsule(16, 9, 12, 1, 2.2, 0.8, R.ice, 4);
      p.poly([18, 24, 40, 23 + op, 44, 26 + op, 38, 30 + op, 20, 31], R.frostdark, 3);
      p.ell(18, 18, 13, 11, fr, 3);
      p.poly([20, 11, 40, 15, 46, 19, 44, 22, 22, 24], fr, 3);
      p.shade(fr, { cap: 7 }); p.shade(R.frostdark, { cap: 3 });
      for (let i = 0; i < 6; i++) { const x = 6 + i * 4; p.poly([x, 9 - (i < 3 ? i : 5 - i) * 0 + 1, x + 2, 2 + Math.abs(i - 2), x + 4, 9], R.ice, 4); }
      if (op) { p.poly([22, 24, 42, 23, 38, 26 + op, 22, 28], R.ink, 1); for (let x = 25; x < 40; x += 4) p.set(x, 25 + (x % 3), R.glow_ice, 4); }
      for (let x = 24; x < 43; x += 3) { p.set(x, 23, R.white, 5); p.set(x + 1, 24 + op - 1, R.white, 4); }
      p.ell(27.5, 14.5, 2.4, 2, R.ink, 1); p.set(27, 14, R.eye_cyan, 5); p.set(28, 14, R.eye_cyan, 5); p.set(28, 15, R.eye_cyan, 4); p.line(23, 11, 30, 12, R.frostdark, 1);
      p.set(43, 19, R.ink, 1); for (const [x, y] of [[10, 20], [14, 23], [8, 15], [12, 26]]) p.set(x, y, fr, 2);
    });
    proc('boss_wyrm_seg', 2, 28, 28, (p, f) => {
      const fr = R.frost;
      p.ell(14, 16, 11, 10, fr, 3); p.shade(fr, { cap: 6 });
      p.ell(14, 21, 7, 4, R.snow, 3); p.shade(R.snow, { cap: 2 });
      for (let i = 0; i < 3; i++) { const x = 8 + i * 6, h = i === 1 ? 6 : 4; p.poly([x - 2, 8, x, 7 - h + (f && i !== 1 ? 1 : 0), x + 2, 8], R.ice, i === 1 ? 5 : 4); }
      for (const [x, y] of [[8, 13], [13, 11], [19, 13], [10, 17], [17, 17]]) { p.set(x, y, fr, 2); p.set(x + 1, y + 1, fr, 2); p.set(x + 2, y, fr, 2); }
    });

    /* the Southeaster: a cloud spirit whose tablecloth rolls over the mountain */
    proc('boss_southeaster', 3, 72, 56, (p, f) => {
      const c = R.cloud, ph = f * TAU / 3;
      for (let x = 4; x < 68; x++) { const bot = 46 + Math.round(Math.sin(x * 0.35 + ph) * 2 + Math.sin(x * 0.11 - ph) * 2); for (let y = 30; y <= bot; y++) p.set(x, y, c, 3); }
      const blobs = [[36, 22, 21, 15], [16, 25, 12, 10], [56, 25, 12, 10], [26, 10, 12, 9], [46, 10, 12, 9], [36, 6, 10, 6], [7, 30, 6, 5], [65, 30, 6, 5]];
      blobs.forEach(([x, y, rx, ry], i) => p.ell(x + Math.sin(ph + i) * 0.8, y + Math.cos(ph + i * 1.7) * 0.6, rx, ry, c, 3));
      p.shade(c, { cap: 8, hi: 0.2, lo: -0.25, deep: -0.8 });
      for (let i = 0; i < 6; i++) { const y = 34 + i * 2, x0 = 8 + ((i * 13 + f * 5) % 20); p.line(x0, y, x0 + 10 + i, y, c, 5); }
      for (const ex of [27, 45]) { p.ell(ex, 19, 4, 3.2, R.ink, 1); p.set(ex, 19, R.eye_white, 5); p.set(ex + 1, 19, R.eye_white, 5); p.set(ex, 20, R.eye_white, 4); p.set(ex - 1, 19, R.eye_cyan, 4); }
      p.line(22, 14, 30, 16, c, 1); p.line(42, 16, 50, 14, c, 1);
      p.ell(36, 28, 3.5 + (f === 1 ? 1 : 0), 2.6 + (f === 1 ? 0.6 : 0), R.ink, 1); p.set(35, 28, R.glow_ice, 3);
    });
  }

  /* ------------------------------------------------------------------ familiar ------------------------------------------------------------------ */
  function buildFamiliar() {
    gridSprite('fam_hadeda', [
      ['..........................', '.......xaaaax.............', '.....xaaAAccax......33....', '...xaaaaccCccax....3333...', '.1333333333333333333We3m..', '113333333333333333333rmm..', '..12222333333333332....mn.', '........2.....2.........n.', '.......e.....e............', '......e.....e.............'],
      ['......xa..................', '.....xaAa.................', '....xaACca..........33....', '...xaaCcCa.........3333...', '.1333aaccc333333333We3m..', '113333333333333333333rmm..', '..12222333333333332....mn.', '........2.....2.........n.', '.......e.....e............', '......e.....e.............'],
      ['..........................', '..........................', '..........xaax.......33...', '....1333aaCcca3333..3333..', '...113333333333333333We3..', '....1122333333333333333rm.', '........22222222.......mm.', '..........e..e..........mn', '.........e..e............n', '..........................']
    ], { body: 'hadeda', acc: 'hadeda', acc2: 'irid', metal: 'iron' }, { shade: ['hadeda'] });
  }

  /* ------------------------------------------------------------------ shots ------------------------------------------------------------------ */
  function glowDisc(p, cx, cy, r, rid, core) { p.ell(cx, cy, r, r, rid, 3); p.ell(cx - 0.3, cy - 0.3, r * 0.7, r * 0.7, rid, 4); p.ell(cx - 0.5, cy - 0.5, r * 0.4, r * 0.4, rid, core || 6); }
  function buildShots() {
    proc('shot_pebble', 1, 6, 6, p => { glowDisc(p, 3, 3, 2.4, R.pebble, 6); }, { outline: false });
    proc('shot_comet', 2, 16, 9, (p, f) => {
      for (let x = 0; x < 11; x++) { const t = x / 11, h = Math.max(0.6, t * 3); p.ell(x + 1, 4.5 + (f && x < 6 ? (x % 2 ? 0.5 : -0.5) : 0), 0.9, h, R.comet, t < 0.4 ? 3 : 4); }
      glowDisc(p, 12, 4.5, 3.3, R.comet, 6); p.set(12, 3, R.glow_white, 5); p.set(13, 4, R.glow_white, 5);
    }, { outline: false });
    proc('shot_ember', 2, 8, 8, (p, f) => { glowDisc(p, 4, 4, 3, R.fire, 5); p.set(2 + f, 5, R.fire, 1); p.set(5, 2 + f, R.fire, 2); p.set(4, 5, R.fire, 2); });
    proc('shot_sunfire', 2, 14, 14, (p, f) => {
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + f * TAU / 16, r = i % 2 ? 6.4 : 5.6; p.line(7 + Math.cos(a) * 3, 7 + Math.sin(a) * 3, 7 + Math.cos(a) * r, 7 + Math.sin(a) * r, R.fire, 4); }
      glowDisc(p, 7, 7, 4, R.fire, 6); p.ell(6.5, 6.5, 1.6, 1.6, R.glow_white, 5);
    }, { outline: false });
    const boom = new Pix(12, 12); boom.chain([[2, 9], [4, 4], [8, 2]], 1.3, 1.1, R.woodlight, 3); boom.chain([[4, 4], [8, 6], [10, 9]], 1.3, 1.1, R.woodlight, 3); boom.shade(R.woodlight, { cap: 2 }); boom.set(4, 4, R.cloth_red, 3); boom.set(8, 2, R.cloth_red, 4); boom.set(10, 9, R.cloth_red, 4);
    const bf = [boom]; for (let i = 1; i < 4; i++) bf.push(rot90(bf[i - 1])); bf.forEach(q => q.outline()); reg('shot_boomerang', bf);
    proc('shot_gale', 4, 18, 18, (p, f) => {
      for (let i = 0; i < 3; i++) for (let t = 0; t < 1; t += 0.04) { const a = t * 4.2 + i * TAU / 3 + f * TAU / 12, r = 2 + t * 6.5; p.set(9 + Math.cos(a) * r, 9 + Math.sin(a) * r, R.glow_cyan, t > 0.6 ? 3 : t > 0.3 ? 4 : 5); }
      p.ell(9, 9, 2.2, 2.2, R.glow_white, 4); p.set(9, 9, R.glow_white, 6);
    }, { outline: false });
    proc('shot_thorn', 2, 9, 14, (p, f) => {
      const h = f ? 11 : 12; p.poly([1.5, 13, 4.5, 13 - h, 7.5, 13], R.stem, 3); p.shade(R.stem, { cap: 3 }); p.set(4, 13 - h + 1, R.bone, 5); p.set(4, 13 - h + 2, R.bone, 4); p.set(4, 13 - h + 3, R.bone, 3);
      p.line(0, 13, 8, 13, R.dirt, 3); p.set(1, 12, R.dirt, 4); p.set(7, 12, R.dirt, 2);
    });
    proc('shot_ice', 1, 12, 7, p => { p.poly([0, 3.5, 4, 1, 11.5, 3.5, 4, 6], R.ice, 3); p.shade(R.ice, { cap: 2 }); p.line(3, 3, 10, 3, R.ice, 6); p.set(11, 3, R.glow_white, 5); }, { outline: false });
    proc('shot_shell', 2, 8, 8, (p, f) => { p.ell(4, 4.5, 2.6, 2.6, R.cloth_red, 3); p.shade(R.cloth_red, { cap: 2 }); p.rect(3, 4, 3, 1, R.gold, 4); p.set(5, 1, R.glow_gold, 5); p.set(f ? 6 : 4, 0, R.glow_gold, 4); });
    proc('shot_spark', 2, 9, 9, (p, f) => {
      const d = f ? [[0, 0], [8, 8], [8, 0], [0, 8]] : [[4, 0], [4, 8], [0, 4], [8, 4]];
      d.forEach(([x, y]) => p.line(4, 4, x, y, R.spark, 3)); p.ell(4, 4, 2, 2, R.spark, 5); p.set(4, 4, R.glow_white, 6);
    }, { outline: false });
    proc('shot_foe', 2, 8, 8, (p, f) => { p.ell(4, 4, 3.4, 3.4, R.foe, 2); p.ell(4, 4, 2.6, 2.6, R.foe, 4); p.ell(3.7, 3.7, 1.3, 1.3, R.glow_white, f ? 5 : 6); }, { outline: false });
  }

  /* ------------------------------------------------------------------ pickups ------------------------------------------------------------------ */
  function buildPickups() {
    const gemRamps = [ramp('gem_b', 212, 92, 58, { emit: true, d: 10 }), ramp('gem_g', 136, 80, 48, { emit: true, d: 11 }), ramp('gem_r', 352, 88, 54, { emit: true, d: 11 }), ramp('gem_p', 282, 80, 62, { emit: true, d: 10 })];
    const small = ['...4...', '..454..', '.44543.', '.44432.', '.34332.', '.33322.', '..322..', '...2...'];
    const big = ['....4....', '...454...', '..44543..', '.4455432.', '.4445432.', '.3444332.', '.3334322.', '..33322..', '...322...', '....2....'];
    gemRamps.forEach((rid, i) => { const g = i === 3 ? big : small; const m = {}; for (let k = 0; k <= 6; k++) m[k] = [rid, k]; const p = new Pix(g[0].length + 2, g.length + 2); p.grid(g, m, 1, 1); p.set(i === 3 ? 4 : 3, i === 3 ? 3 : 2, rid, 6); p.outline(); reg('gem_' + i, [p]); });
    // coin spin
    const coinW = [3.4, 2.4, 0.9, 2.4];
    proc('coin', 4, 9, 9, (p, f) => {
      const w = coinW[f]; p.ell(4.5, 4.5, w, 3.4, R.gold, 3); p.shade(R.gold, { cap: 3 });
      if (f !== 2) { p.ell(4.5, 4.5, Math.max(0.6, w - 1.2), 2.2, R.gold, 2); p.ell(4.5, 4.5, Math.max(0.5, w - 1.8), 1.6, R.gold, 4); p.set(4, 3, R.gold, 6); }
      else p.line(4, 2, 4, 6, R.gold, 5);
    });
    gridSprite('food', [['...tTTTTTTt....', '..tTTTTTTTTtt..', '.pPpAapPAapPp..', 'pPppaApppaAppuu', 'upyttttttttttyu', '..yyyyyyyyyyy..']], { top: 'bun', low: 'sausage', acc: 'mustard' });
    gridSprite('magnet', [['...aAAAa...', '..aAAaaAa..', '.aAa...aaa.', '.aAx...xaa.', '.aax...xax.', '.aax...xax.', '.WMm...WMm.', '.mmn...mmn.']], { acc: 'cloth_red', metal: 'steel' });
    gridSprite('freeze', [['....MMm....', '....m.n....', '.....m.....', '...mMMMm...', '..mGGGGGn..', '.mGGGeGGGn.', '.mGGGeGGGn.', '.mGGGeeeGn.', '.mGGGGGGGn.', '..mGGGGGn..', '...nnnnn...']], { metal: 'silver', glow: 'glow_ice' });
    gridSprite('bomb', [['......Gg...', '.....gWG...', '......n....', '.....n.....', '..cCzcCzcCz', '..cCzcCzcCz', '..cCzcCzcCz', '..aAxaAxaAx', '..cCzcCzcCz', '..cCzcCzcCz', '..zzzzzzzzz']], { acc2: 'cloth_red', acc: 'gold', glow: 'glow_gold', metal: 'iron' });
    const chest = ['..aAAAAAAAAAAa..', '.aAAamaaaaamaaa.', '.aaaamaaaaamaax.', '.mMmmmmmmmmmmmn.', '.xaaamaMMnamaax.', '.xaaamamGnamaax.', '.xaaamannnamaax.', '.xaaamaaaaamaax.', '.mMmmmmmmmmmmmn.', '..xxxxxxxxxxxx..'];
    gridSprite('chest_0', [chest], { acc: 'wood', metal: 'iron', glow: 'glow_gold' });
    gridSprite('chest_1', [chest], { acc: 'silver', metal: 'steel', glow: 'glow_cyan' });
    gridSprite('chest_2', [chest], { acc: 'gold', metal: 'woodlight', glow: 'glow_pink' });
  }

  /* ------------------------------------------------------------------ props ------------------------------------------------------------------ */
  function boulder(p, rid, seed, w, h) {
    const rng = makeRng(seed), cx = w / 2, by = h - 2;
    p.ell(cx, by - h * 0.32, w * 0.42, h * 0.34, rid, 3); p.ell(cx - w * 0.18, by - h * 0.26, w * 0.26, h * 0.26, rid, 3); p.ell(cx + w * 0.2, by - h * 0.22, w * 0.24, h * 0.24, rid, 3);
    p.rect(Math.round(cx - w * 0.36), by - 2, Math.round(w * 0.72), 2, rid, 3);
    p.shade(rid, { cap: 6 });
    for (let i = 0; i < 3; i++) { const x = rng.int(3, w - 4), y = rng.int(3, h - 5); if (p.rid(x, y) === rid) { p.line(x, y, x + rng.int(-2, 2), y + rng.int(1, 3), rid, 1); } }
    return rng;
  }
  function buildProps() {
    proc('prop_rock', 1, 22, 18, p => { const rng = boulder(p, R.rock, 4, 22, 18); for (let i = 0; i < 5; i++) { const x = rng.int(5, 16), y = rng.int(3, 7); if (p.rid(x, y) === R.rock) p.set(x, y, R.bush, 3); } });
    proc('prop_ore', 1, 22, 18, p => {
      boulder(p, R.rock, 8, 22, 18); const g = R.glow_gold;
      p.line(5, 10, 9, 7, g, 3); p.line(9, 7, 13, 9, g, 4); p.line(13, 9, 17, 6, g, 3); p.line(9, 12, 12, 14, g, 3);
      for (const [x, y] of [[9, 7], [13, 9], [6, 12], [16, 11]]) { p.set(x, y, g, 5); } p.set(12, 5, R.gold, 6);
    });
    proc('prop_diamond', 1, 22, 20, p => {
      boulder(p, R.iron, 12, 22, 20); const c = R.crystal;
      for (const [x, y, h] of [[8, 9, 6], [12, 7, 8], [15, 10, 5], [6, 12, 4]]) { p.poly([x - 1.5, y + 1, x, y - h, x + 1.5, y + 1], c, 4); p.line(x, y - h + 1, x, y, c, 6); p.set(x + 1, y, c, 3); }
    });
    proc('prop_crate', 1, 15, 15, p => {
      const w = R.woodlight; p.rect(1, 2, 13, 12, w, 3); p.rect(1, 2, 13, 1, w, 4); p.rect(1, 13, 13, 1, w, 2);
      for (const y of [6, 10]) p.rect(2, y, 11, 1, w, 2);
      p.rect(1, 2, 1, 12, w, 2); p.rect(13, 2, 1, 12, w, 2); p.line(2, 3, 12, 12, w, 4); p.line(2, 12, 12, 3, w, 1);
      for (const [x, y] of [[2, 3], [12, 3], [2, 12], [12, 12]]) p.set(x, y, R.steel, 5);
      p.rect(1, 1, 13, 1, w, 5);
    });
    // windpump: lattice tower, turning multi-blade rotor, tail vane, a spirit light at the hub
    proc('prop_windpump', 4, 34, 60, (p, f) => {
      const ir = R.iron, cx = 15;
      p.line(cx - 8, 59, cx - 2, 18, ir, 3); p.line(cx + 8, 59, cx + 2, 18, ir, 3); p.line(cx - 4, 59, cx - 1, 18, ir, 2); p.line(cx + 4, 59, cx + 1, 18, ir, 2);
      for (let i = 0; i < 5; i++) { const y0 = 59 - i * 8, y1 = y0 - 8, k0 = 8 - i * 1.2, k1 = 8 - (i + 1) * 1.2; p.line(cx - k0, y0, cx + k1, y1, ir, 2); p.line(cx + k0, y0, cx - k1, y1, ir, 2); p.line(cx - k1, y1, cx + k1, y1, ir, 4); }
      p.rect(cx - 3, 17, 7, 2, ir, 4);
      p.poly([cx + 2, 13, 33, 9, 33, 17, cx + 2, 14], R.corr, 4); p.line(cx + 2, 13, 33, 13, R.corr, 2); p.set(32, 9, R.cloth_red, 4); p.set(32, 17, R.cloth_red, 4);
      const hub = [cx, 13], rad = 11;
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + f * TAU / 48; for (let r = 3; r <= rad; r++) { const w = 0.11; for (const da of [-w, w]) p.set(hub[0] + Math.cos(a + da * (r / rad)) * r, hub[1] + Math.sin(a + da * (r / rad)) * r, R.steel, r > rad - 2 ? 5 : 4); } p.line(hub[0] + Math.cos(a) * 3, hub[1] + Math.sin(a) * 3, hub[0] + Math.cos(a) * rad, hub[1] + Math.sin(a) * rad, R.steel, 3); }
      for (let k = 0; k < 64; k++) { const a = k * TAU / 64; p.set(hub[0] + Math.cos(a) * (rad - 0.5), hub[1] + Math.sin(a) * (rad - 0.5), R.steel, 2); }
      p.ell(hub[0], hub[1], 2.3, 2.3, R.glow_cyan, 4); p.set(hub[0], hub[1], R.glow_white, 6); p.set(hub[0] - 1, hub[1] - 1, R.glow_cyan, 6);
    });
    // padstal: roadside farm stall with a corrugated roof, produce, a lantern and a hand-painted sign
    proc('prop_padstal', 1, 44, 38, p => {
      const wd = R.wood, cr = R.corr;
      p.rect(5, 16, 2, 21, wd, 2); p.rect(37, 16, 2, 21, wd, 2); p.rect(5, 16, 34, 2, wd, 3);
      p.rect(7, 18, 30, 12, R.wood, 1);
      p.rect(3, 28, 38, 3, R.woodlight, 4); p.rect(3, 31, 38, 6, R.woodlight, 3); p.shade(R.woodlight, { all: true, cap: 3 }); for (let x = 6; x < 40; x += 5) p.rect(x, 31, 1, 6, R.woodlight, 2);
      p.poly([0, 17, 6, 9, 38, 9, 44, 17], cr, 3); for (let x = 1; x < 44; x += 3) for (let y = 9; y < 18; y++) if (p.rid(x, y) === cr) p.set(x, y, cr, 2); for (let x = 2; x < 44; x += 3) for (let y = 9; y < 18; y++) if (p.rid(x, y) === cr) p.set(x, y, cr, 4);
      p.rect(0, 17, 44, 1, cr, 1); p.set(14, 11, R.rust, 3); p.set(15, 12, R.rust, 2); p.set(30, 14, R.rust, 3);
      p.rect(8, 1, 28, 8, R.cloth_cream, 4); p.rect(8, 8, 28, 1, R.cloth_cream, 2); p.rect(13, 8, 1, 2, wd, 2); p.rect(30, 8, 1, 2, wd, 2);
      const L = { P: ['###', '#.#', '###', '#..', '#..'], A: ['.#.', '#.#', '###', '#.#', '#.#'], D: ['##.', '#.#', '#.#', '#.#', '##.'], S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'], L: ['#..', '#..', '#..', '#..', '###'] };
      'PADSTAL'.split('').forEach((ch, i) => L[ch].forEach((row, y) => { for (let x = 0; x < 3; x++) if (row[x] === '#') p.set(9 + i * 4 + x, 3 + y, R.cloth_red, 2); }));
      for (const [x, c] of [[9, R.pumpkin], [14, R.pumpkin], [11, R.pumpkin]]) { p.ell(x, 26.5, 2.4, 1.8, c, 3); p.set(x, 24, R.stem, 3); }
      for (const x of [20, 23, 26]) { p.rect(x, 24, 2, 4, R.glow_gold, 3); p.rect(x, 24, 2, 1, R.steel, 4); p.set(x, 25, R.glow_gold, 5); }
      p.rect(30, 22, 5, 6, R.cloth_cream, 3); p.rect(30, 22, 5, 1, R.cloth_cream, 4); p.set(32, 24, R.rust, 2);
      for (const x of [10, 13, 16]) { p.line(x, 18, x, 21, R.sausage, 2); p.set(x, 22, R.sausage, 3); }
      p.line(36, 18, 36, 19, R.iron, 3); p.rect(35, 20, 3, 3, R.glow_gold, 4); p.set(36, 21, R.glow_white, 6);
    });
  }

  /* ------------------------------------------------------------------ icons (16x16) ------------------------------------------------------------------ */
  function icon(key, fn, o = {}) { const p = new Pix(16, 16); fn(p); if (o.outline !== false) p.outline(o.outlineOpt || {}); reg('icon_' + key, [p]); return p; }
  function sym(p, rows, cx, cy, rid, lv, shRid, shLv) {
    const h = rows.length, w = Math.max(...rows.map(r => r.length)), x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2);
    const put = (dy, r, l) => rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') p.set(x0 + x, y0 + y + dy, r, l); });
    if (shRid != null) put(1, shRid, shLv == null ? 1 : shLv); put(0, rid, lv);
  }
  function sparkle(p, x, y) { p.set(x, y, R.glow_gold, 6); p.set(x - 1, y, R.glow_gold, 4); p.set(x + 1, y, R.glow_gold, 4); p.set(x, y - 1, R.glow_gold, 4); p.set(x, y + 1, R.glow_gold, 4); }
  function bolt(p, pts, rid) { p.chain(pts, 1.1, 0.6, rid, 5); pts.forEach(([x, y]) => p.set(x, y, R.glow_white, 6)); }
  const SYM = {
    might: ['.......##', '......###', '.....###.', '#...###..', '.#.###...', '..###....', '..##.....', '.#..#....', '#........'],
    area: ['###...###', '##.....##', '#.#...#.#', '...#.#...', '....#....', '...#.#...', '#.#...#.#', '##.....##', '###...###'],
    cooldown: ['..####.#.', '.#....###', '#.....###', '#........', '#....#...', '#....#...', '#.....##.', '.#.......', '..#####..'],
    speed: ['......#..', '......##.', '##.######', '.........', '#########', '.........', '##.######', '......##.', '......#..'],
    duration: ['#######', '.#...#.', '..#.#..', '...#...', '..###..', '.#####.', '#######'],
    move: ['##..##...', '.##..##..', '..##..##.', '...##..##', '..##..##.', '.##..##..', '##..##...'],
    maxhp: ['.##.##.', '#######', '#######', '#######', '.#####.', '..###..', '...#...'],
    recovery: ['..###..', '..###..', '#######', '#######', '#######', '..###..', '..###..'],
    armor: ['#######', '#######', '#######', '#######', '.#####.', '..###..', '...#...'],
    magnet: ['##...##', '##...##', '.......', '##...##', '##...##', '.##.##.', '..###..'],
    luck: ['.##.##.', '###.###', '.#####.', '...#...', '.#####.', '###.###', '.##.##.'],
    growth: ['...#...', '..###..', '.#####.', '#######', '..###..', '..###..', '..###..'],
    greed: ['.#####.', '#.....#', '.#####.', '#.....#', '.#####.', '#.....#', '.#####.'],
    crit: ['...#...', '.#####.', '.#.#.#.', '###.###', '.#.#.#.', '.#####.', '...#...'],
    critDmg: ['##.##', '##.##', '##.##', '##.##', '.....', '##.##', '##.##'],
    amount: ['.#....#.', '.#...##.', '###...#.', '.#....#.', '.#...###'],
    revival: ['.#####.', '#.....#', '.#####.', '.......', '.##.##.', '#######', '.#####.', '..###..', '...#...'],
    dash: ['....##...', '.....##..', '##.#####.', '.....##..', '....##...'],
    reroll: ['..####.', '.#....#', '#.....#', '#...###', '#....#.', '.#.....', '..###..'],
    skip: ['#..#...', '##.##..', '#######', '##.##..', '#..#...'],
    banish: ['##...##', '.##.##.', '..###..', '.##.##.', '##...##']
  };
  const BADGE = { might: 'cloth_red', area: 'cloth_purple', cooldown: 'cloth_teal', speed: 'cloth_blue', duration: 'cloth_orange', move: 'b_green', maxhp: 'b_rose', recovery: 'b_pink', armor: 'b_steel',
    magnet: 'cloth_magenta', luck: 'b_green2', growth: 'b_violet', greed: 'gold', crit: 'b_amber', critDmg: 'b_crimson', amount: 'cloth_teal', revival: 'gold', dash: 'cloth_sky', reroll: 'b_violet', skip: 'b_steel', banish: 'b_crimson' };
  function buildIcons() {
    ramp('b_green', 118, 52, 40); ramp('b_green2', 140, 60, 38); ramp('b_rose', 350, 72, 52); ramp('b_pink', 330, 62, 56); ramp('b_steel', 222, 16, 50); ramp('b_violet', 262, 55, 52); ramp('b_amber', 30, 92, 52); ramp('b_crimson', 352, 78, 40);
    ramp('kudu', 28, 40, 46, { d: 9 }); ramp('pig', 345, 62, 72, { d: 9 }); ramp('enamel', 205, 60, 50, { d: 10 }); ramp('tea', 14, 78, 42, { d: 9 }); ramp('brass', 42, 78, 50, { d: 11 }); ramp('clover', 120, 60, 42, { d: 10 });
    for (const k in SYM) if (BADGE[k]) icon('st_' + k, p => { const r = R[BADGE[k]]; p.ell(8, 8, 7, 7, r, 3); p.shade(r, { cap: 5, rim: false }); p.ell(8, 8, 5.2, 5.2, r, 2); p.ell(8, 7.6, 4.8, 4.8, r, 3); sym(p, SYM[k], 8, 8, R.white, 5, r, 1); });

    /* --- weapons --- */
    icon('sling', p => { const w = R.wood; p.capsule(8, 14, 8, 9, 1.3, 1.3, w, 3); p.chain([[8, 9], [5, 6], [4, 2]], 1.2, 1, w, 3); p.chain([[8, 9], [11, 6], [12, 2]], 1.2, 1, w, 3); p.shade(w, { cap: 2 }); p.line(4, 3, 8, 6, R.cloth_red, 3); p.line(12, 3, 8, 6, R.cloth_red, 3); glowDisc(p, 8, 5.5, 1.8, R.pebble, 6); p.rect(7, 11, 3, 1, R.leather, 3); });
    icon('embers', p => { for (let k = 0; k < 20; k++) { const a = k * TAU / 20; p.set(8 + Math.cos(a) * 5.4, 8 + Math.sin(a) * 5.4, R.fire, 1); } for (const a of [-1.57, 0.52, 2.62]) glowDisc(p, 8 + Math.cos(a) * 5, 8 + Math.sin(a) * 5, 2.3, R.fire, 5); p.set(8, 8, R.fire, 2); });
    icon('boomerang', p => { const w = R.woodlight; p.chain([[2, 12], [6, 4]], 1.6, 1.6, w, 3); p.chain([[6, 4], [14, 10]], 1.6, 1.4, w, 3); p.shade(w, { cap: 3 }); p.set(6, 4, R.cloth_red, 4); p.set(5, 5, R.cloth_red, 3); p.set(2, 12, R.cloth_red, 3); p.set(14, 10, R.cloth_red, 3); });
    icon('storm', p => { const c = R.cloud; p.ell(5, 5, 3.4, 2.6, c, 3); p.ell(9.5, 4, 4, 3, c, 3); p.ell(12, 6, 2.6, 2, c, 3); p.rect(3, 6, 11, 2, c, 3); p.shade(c, { cap: 3 }); bolt(p, [[9, 8], [6, 11], [9, 11], [6, 15]], R.glow_gold); });
    icon('dust', p => { const s = R.sand; for (let y = 1; y <= 14; y++) { const t = (y - 1) / 13, w = lerp(6.2, 0.8, t), cx = 8 + Math.sin(y * 0.75) * 1.6 * (1 - t * 0.4); p.line(cx - w, y, cx + w, y, s, y % 3 === 0 ? 2 : y % 3 === 1 ? 5 : 3); } for (const [x, y, l] of [[1, 6, 3], [14, 3, 4], [13, 9, 3], [2, 11, 2], [12, 13, 4]]) p.set(x, y, R.rockred, l); });
    icon('thorns', p => { const s = R.stem; for (const [x, h] of [[4, 7], [8, 11], [12, 8]]) { p.poly([x - 2, 14, x, 14 - h, x + 2, 14], s, 3); } p.shade(s, { cap: 2 }); for (const [x, h] of [[4, 7], [8, 11], [12, 8]]) { p.set(x, 14 - h + 1, R.bone, 5); p.set(x, 14 - h + 2, R.bone, 4); } p.rect(1, 14, 14, 1, R.dirt, 3); });
    icon('ice', p => { const c = R.ice; for (const a of [-1.15, -0.62, -0.1]) { const ex = 2 + Math.cos(a) * 12.5, ey = 13 + Math.sin(a) * 12.5, nx = -Math.sin(a) * 1.6, ny = Math.cos(a) * 1.6, mx = 2 + Math.cos(a) * 6, my = 13 + Math.sin(a) * 6; p.poly([2, 13, mx + nx, my + ny, ex, ey, mx - nx, my - ny], c, 3); p.line(2, 13, ex, ey, c, 5); } p.set(2, 13, R.glow_white, 6); });
    const hadedaHead = (p, ox, oy, s) => { p.ell(ox + 3, oy + 4, 3.4 * s, 3 * s, R.hadeda, 3); p.shade(R.hadeda, { cap: 3 }); p.ell(ox + 1.5, oy + 6, 2 * s, 1.5 * s, R.irid, 4); p.chain([[ox + 6, oy + 4], [ox + 9, oy + 5], [ox + 11, oy + 7], [ox + 12, oy + 10]], 1, 0.6, R.iron, 3); p.set(ox + 4, oy + 3, R.ink, 1); p.set(ox + 3, oy + 3, R.white, 5); p.set(ox + 7, oy + 4, R.cloth_red, 2); };
    icon('hadeda', p => { p.ell(5, 12, 4, 3, R.hadeda, 2); p.ell(5, 11, 3.5, 2.6, R.irid, 3); p.shade(R.irid, { cap: 2 }); hadedaHead(p, 1, 1, 1); });
    icon('fireworks', p => { const cols = [R.glow_pink, R.glow_gold, R.glow_cyan, R.glow_green]; for (let i = 0; i < 8; i++) { const a = i * TAU / 8, c = cols[i % 4]; p.line(8 + Math.cos(a) * 2, 7 + Math.sin(a) * 2, 8 + Math.cos(a) * 6, 7 + Math.sin(a) * 6, c, 4); p.set(8 + Math.cos(a) * 6.6, 7 + Math.sin(a) * 6.6, c, 6); } p.ell(8, 7, 1.6, 1.6, R.glow_white, 5); p.line(3, 15, 6, 11, R.cloth_red, 3); });
    icon('beam', p => { p.capsule(10, 10, 14, 14, 1.3, 1.3, R.wood, 3); p.shade(R.wood, { cap: 2 }); p.ell(6.5, 6.5, 5, 5, R.brass, 3); p.ell(6.5, 6.5, 3.8, 3.8, R.glow_ice, 3); p.ell(5.8, 5.8, 2.2, 2.2, R.glow_ice, 4); p.set(5, 5, R.glow_white, 6); p.set(4, 6, R.glow_white, 5); p.shade(R.brass, { cap: 2 }); });
    icon('hooter', p => { p.ell(3.5, 9, 2.8, 3.2, R.ink, 2); p.ell(3, 8.4, 1.6, 1.8, R.ink, 3); p.poly([5, 8, 9, 7, 13, 3, 14, 3, 14, 15, 13, 15, 9, 11, 5, 10], R.brass, 3); p.shade(R.brass, { cap: 3 }); p.line(13, 4, 13, 14, R.brass, 5); p.line(6, 9, 11, 9, R.brass, 5); });

    /* --- evolutions (each gets a gold sparkle) --- */
    icon('comet', p => { for (let i = 0; i < 9; i++) p.ell(2 + i * 0.9, 13 - i * 0.9, 0.6 + i * 0.25, 0.6 + i * 0.25, R.comet, i < 4 ? 3 : 4); glowDisc(p, 10.5, 5.5, 3.6, R.comet, 6); p.set(10, 5, R.glow_white, 6); p.set(11, 4, R.glow_white, 5); sparkle(p, 14, 13); });
    icon('sunwheel', p => { for (let k = 0; k < 12; k++) { const a = k * TAU / 12; p.capsule(8 + Math.cos(a) * 4, 8 + Math.sin(a) * 4, 8 + Math.cos(a + 0.3) * 6.6, 8 + Math.sin(a + 0.3) * 6.6, 1.1, 0.5, R.fire, 4); } for (let k = 0; k < 36; k++) { const a = k * TAU / 36; p.set(8 + Math.cos(a) * 4.4, 8 + Math.sin(a) * 4.4, R.fire, 5); p.set(8 + Math.cos(a) * 3.5, 8 + Math.sin(a) * 3.5, R.fire, 3); } p.set(8, 8, R.glow_gold, 6); sparkle(p, 13, 2); });
    icon('twingale', p => { for (let t = 0; t < 1; t += 0.03) { const a = t * 5.5, r = 1 + t * 6.5; p.set(8 + Math.cos(a) * r, 8 + Math.sin(a) * r, R.glow_cyan, 4); p.set(8 - Math.cos(a) * r, 8 - Math.sin(a) * r, R.glow_cyan, 4); } const w = R.woodlight; p.chain([[2, 6], [5, 2], [9, 4]], 1.1, 1, w, 4); p.chain([[14, 10], [11, 14], [7, 12]], 1.1, 1, w, 4); p.set(5, 2, R.cloth_red, 4); p.set(11, 14, R.cloth_red, 4); sparkle(p, 13, 3); });
    icon('supercell', p => { const c = R.frostdark; p.ell(4.5, 5, 3.6, 3, c, 3); p.ell(9.5, 3.6, 4.4, 3.2, c, 3); p.ell(12.6, 6, 2.6, 2.2, c, 3); p.rect(2, 5, 13, 3, c, 3); p.shade(c, { cap: 3 }); bolt(p, [[5, 8], [3, 11], [5, 11], [3, 15]], R.glow_cyan); bolt(p, [[10, 8], [8, 11], [11, 11], [9, 15]], R.glow_gold); bolt(p, [[13, 8], [14, 11]], R.glow_cyan); sparkle(p, 2, 1); });
    icon('sandstorm', p => { const s = R.rockred; for (let y = 1; y <= 14; y++) { const t = (y - 1) / 13, w = lerp(7, 2.2, t), cx = 8 + Math.sin(y * 0.8) * 1.4; p.line(cx - w, y, cx + w, y, s, y % 3 === 0 ? 2 : y % 3 === 1 ? 5 : 3); } for (const [x, y, c] of [[2, 3, R.gem_b], [13, 6, R.gem_g], [3, 10, R.gem_r], [12, 12, R.gem_b]]) { p.set(x, y, c, 5); p.set(x, y + 1, c, 3); } sparkle(p, 14, 1); });
    icon('acacia', p => { const s = R.stem; for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const nx = -dy, ny = dx; p.poly([8 + nx * 1.6, 8 + ny * 1.6, 8 + dx * 7, 8 + dy * 7, 8 - nx * 1.6, 8 - ny * 1.6], s, 3); } p.shade(s, { cap: 3 }); for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { p.set(8 + dx * 6, 8 + dy * 6, R.bone, 5); p.set(8 + dx * 5, 8 + dy * 5, R.bone, 4); } p.ell(8, 8, 1.6, 1.6, R.ruby, 4); p.set(12, 12, R.ruby, 4); p.set(4, 12, R.ruby, 3); sparkle(p, 13, 3); });
    icon('blizzard', p => { const c = R.glow_ice; for (let k = 0; k < 6; k++) { const a = k * TAU / 6 - Math.PI / 2, ex = 8 + Math.cos(a) * 6.5, ey = 8 + Math.sin(a) * 6.5; p.line(8, 8, ex, ey, c, 4); const mx = 8 + Math.cos(a) * 4, my = 8 + Math.sin(a) * 4; p.line(mx, my, mx + Math.cos(a + 0.8) * 2, my + Math.sin(a + 0.8) * 2, c, 5); p.line(mx, my, mx + Math.cos(a - 0.8) * 2, my + Math.sin(a - 0.8) * 2, c, 5); p.set(ex, ey, R.glow_white, 6); } p.ell(8, 8, 1.5, 1.5, R.glow_white, 5); sparkle(p, 14, 14); }, { outlineOpt: { ramp: R.frostdark } });
    icon('flock', p => { for (const [x, y] of [[1, 8], [6, 4], [9, 10]]) { p.ell(x + 2.5, y + 2, 2.4, 1.6, R.hadeda, 3); p.ell(x + 1.8, y + 1.2, 1.6, 1, R.irid, 4); p.chain([[x + 4.5, y + 1.5], [x + 6, y + 2.5], [x + 7, y + 4]], 0.6, 0.6, R.iron, 3); p.set(x + 4, y + 1, R.white, 5); } sparkle(p, 14, 2); });
    icon('finale', p => { const cols = [R.glow_pink, R.glow_gold, R.glow_cyan, R.glow_green, R.glow_violet]; for (const [cx, cy, n, r] of [[6, 6, 8, 4.6], [11, 10, 6, 3.6]]) for (let i = 0; i < n; i++) { const a = i * TAU / n + cx, c = cols[(i + cx) % 5]; p.line(cx + Math.cos(a) * 1.5, cy + Math.sin(a) * 1.5, cx + Math.cos(a) * r, cy + Math.sin(a) * r, c, 4); p.set(cx + Math.cos(a) * (r + 0.8), cy + Math.sin(a) * (r + 0.8), c, 6); } p.ell(6, 6, 1.2, 1.2, R.glow_white, 5); p.ell(11, 10, 1, 1, R.glow_white, 5); sparkle(p, 2, 13); });
    icon('solar', p => { p.poly([0, 4, 15, 11, 15, 13, 0, 6], R.glow_gold, 3); p.poly([0, 11, 15, 3, 15, 5, 0, 13], R.glow_gold, 3); glowDisc(p, 8, 8, 4, R.fire, 6); p.ell(7, 7, 1.8, 1.8, R.glow_white, 5); sparkle(p, 13, 2); });
    icon('taxirank', p => { for (const r of [7, 5.5]) for (let k = 0; k < 40; k++) { const a = k * TAU / 40; if (Math.sin(a) < 0.3) p.set(8 + Math.cos(a) * r, 9 + Math.sin(a) * r * 0.8, R.glow_cyan, r > 6 ? 3 : 4); } p.rect(4, 6, 8, 8, R.white, 4); p.rect(4, 6, 8, 1, R.white, 5); p.rect(5, 7, 6, 3, R.cloth_sky, 3); p.rect(5, 7, 6, 1, R.cloth_sky, 4); p.rect(4, 11, 8, 1, R.cloth_orange, 3); p.set(5, 12, R.glow_gold, 6); p.set(10, 12, R.glow_gold, 6); p.rect(4, 14, 2, 1, R.ink, 1); p.rect(10, 14, 2, 1, R.ink, 1); sparkle(p, 14, 2); });

    /* --- passives --- */
    icon('biltong', p => { const m = R.sausage; for (const [o, l] of [[0, 3], [3, 2]]) { p.capsule(2 + o, 12, 10 + o, 3, 1.9, 1.6, m, 3); } p.shade(m, { cap: 2 }); for (const [x, y] of [[4, 10], [6, 8], [8, 5], [9, 9], [11, 6], [7, 11]]) p.set(x, y, R.white, 3); for (const [x, y] of [[5, 9], [10, 4], [12, 8]]) p.set(x, y, R.white, 5); });
    icon('hide', p => { const k = R.kudu; p.poly([4, 1, 6, 3, 10, 3, 12, 1, 13, 4, 12, 6, 15, 8, 12, 10, 12, 13, 10, 12, 8, 15, 6, 12, 4, 13, 4, 10, 1, 8, 4, 6, 3, 4], k, 3); p.shade(k, { cap: 4 }); p.line(8, 3, 8, 13, k, 1); for (const x of [6, 10]) p.line(x, 5, x, 11, R.white, 4); for (const x of [5, 11]) p.line(x, 6, x, 9, R.white, 3); });
    icon('rusks', p => { const b = R.bun; p.poly([2, 8, 9, 5, 12, 9, 5, 12], b, 3); p.poly([5, 5, 12, 2, 14, 6, 7, 9], b, 3); p.shade(b, { cap: 3 }); for (const [x, y] of [[4, 9], [7, 9], [8, 4], [11, 4], [10, 6], [6, 10]]) p.set(x, y, R.bun, 1); p.set(9, 3, R.white, 4); });
    icon('rooibos', p => { p.ell(8, 13, 6.5, 1.6, R.white, 4); p.poly([3, 7, 13, 7, 12, 11, 4, 11], R.white, 4); p.shade(R.white, { cap: 3 }); p.ell(8, 7.2, 4.6, 1, R.tea, 4); p.ell(14, 9, 1.4, 1.6, R.white, 3); p.set(14, 9, R.white, 0); p.line(6, 2, 7, 5, R.white, 3); p.line(9, 1, 10, 4, R.white, 3); });
    icon('coffee', p => { const e = R.enamel; p.rect(3, 6, 9, 8, e, 3); p.shade(e, { cap: 4 }); p.rect(3, 6, 9, 1, R.white, 5); p.rect(4, 7, 7, 1, R.leather, 2); p.ell(13, 9.5, 1.6, 2.2, e, 3); p.set(13, 9, e, -1); p.set(13, 10, e, -1); p.rect(3, 13, 9, 1, R.white, 4); for (const [x, y] of [[4, 9], [8, 11], [10, 8]]) p.set(x, y, R.white, 4); p.line(6, 1, 7, 4, R.white, 3); p.line(9, 2, 9, 4, R.white, 3); });
    icon('hat', p => { const k = R.khaki; p.ell(8, 10.5, 7.2, 2.6, k, 3); p.ell(8, 7, 4.4, 4, k, 3); p.rect(4, 7, 9, 3, k, 3); p.shade(k, { cap: 4 }); p.rect(4, 8, 9, 2, R.cloth_brown, 2); p.set(11, 8, R.bone, 5); });
    icon('band', p => { for (let k = 0; k < 60; k++) { const a = k * TAU / 60, x = 8 + Math.cos(a) * 5.6, y = 8 + Math.sin(a) * 4.2 * (1 - 0.25 * Math.cos(a)); p.set(x, y, R.cloth_red, Math.sin(a) < 0 ? 4 : 2); p.set(x, y + 1, R.cloth_red, 3); } p.set(4, 5, R.white, 5); });
    icon('hourglass', p => { const w = R.wood; p.rect(3, 1, 10, 2, w, 3); p.rect(3, 13, 10, 2, w, 3); p.shade(w, { cap: 1 }); p.poly([4, 3, 12, 3, 8.5, 8, 7.5, 8], R.glow_ice, 3); p.poly([7.5, 8, 8.5, 8, 12, 13, 4, 13], R.glow_ice, 3); p.poly([6, 4, 10, 4, 8, 6], R.sand, 4); p.poly([5, 13, 11, 13, 8, 10], R.sand, 4); p.set(8, 9, R.sand, 5); p.set(5, 4, R.glow_white, 5); p.rect(3, 3, 1, 10, w, 2); p.rect(12, 3, 1, 10, w, 2); });
    icon('pockets', p => { const k = R.khaki; p.rect(3, 4, 10, 10, k, 3); p.shade(k, { cap: 3 }); p.poly([2, 3, 14, 3, 14, 7, 8, 8, 2, 7], k, 4); p.line(2, 7, 8, 8, k, 1); p.line(8, 8, 14, 7, k, 1); p.set(8, 6, R.brass, 5); p.set(8, 7, R.brass, 3); for (let y = 9; y < 14; y += 2) { p.set(4, y, k, 1); p.set(12, y, k, 1); } p.set(9, 12, R.gold, 5); });
    icon('veldskoen', p => { const l = R.khaki; p.poly([2, 7, 7, 6, 9, 8, 14, 10, 14, 12, 2, 12], l, 3); p.shade(l, { cap: 3 }); p.rect(2, 12, 13, 2, R.bun, 2); p.rect(2, 12, 13, 1, R.bun, 4); for (const x of [6, 8, 10]) p.set(x, 8 + (x - 6) / 2, R.leather, 2); p.line(5, 6, 4, 2, l, 3); p.line(4, 2, 2, 2, l, 4); });
    icon('magnet', p => { p.grid(['...aAAAa...', '..aAAaaAa..', '.aAa...aaa.', '.aAx...xaa.', '.aax...xax.', '.aax...xax.', '.WMm...WMm.', '.mmn...mmn.'], smap({ acc: 'cloth_red', metal: 'steel' }), 2, 4); p.line(4, 1, 5, 3, R.glow_cyan, 5); p.line(12, 1, 11, 3, R.glow_cyan, 5); });
    icon('coin', p => { p.ell(8, 8, 6.4, 6.4, R.gold, 3); p.shade(R.gold, { cap: 4 }); p.ell(8, 8, 4.6, 4.6, R.gold, 2); p.ell(8, 7.6, 4.2, 4.2, R.gold, 4); sym(p, ['.##.##.', '###.###', '.#####.', '...#...', '.#####.', '###.###', '.##.##.'], 8, 8, R.clover, 3, R.gold, 2); p.set(5, 4, R.gold, 6); });
    icon('mapbook', p => { const c = R.cloth_cream; p.poly([1, 3, 8, 4, 8, 14, 1, 13], c, 4); p.poly([8, 4, 15, 3, 15, 13, 8, 14], c, 3); p.line(8, 4, 8, 14, c, 1); p.chain([[3, 11], [5, 8], [7, 9], [10, 6], [13, 6]], 0.6, 0.6, R.cloth_red, 3); p.set(13, 5, R.cloth_red, 5); p.set(13, 6, R.cloth_red, 4); p.set(4, 5, R.cloth_blue, 3); p.set(11, 10, R.stem, 4); p.set(12, 11, R.stem, 3); });
    icon('piggy', p => { const g = R.pig; p.ell(8, 8.5, 6, 4.6, g, 3); p.ell(13.5, 8.6, 1.6, 1.8, g, 4); p.rect(4, 12, 2, 3, g, 2); p.rect(10, 12, 2, 3, g, 2); p.shade(g, { cap: 4 }); p.poly([9, 4, 11, 1, 12, 5], g, 3); p.rect(6, 4, 4, 1, R.ink, 1); p.set(11, 7, R.ink, 1); p.set(14, 8, g, 1); p.set(2, 7, g, 2); p.set(1, 6, g, 3); });

    /* --- ui --- */
    icon('gold', p => { for (const [x, y] of [[6, 10], [10, 11], [8, 6]]) { p.ell(x, y, 4, 3.4, R.gold, 3); } p.shade(R.gold, { cap: 3 }); for (const [x, y] of [[6, 10], [10, 11], [8, 6]]) { p.ell(x, y, 2.4, 1.8, R.gold, 2); p.ell(x - 0.3, y - 0.3, 2, 1.4, R.gold, 4); } p.set(7, 4, R.gold, 6); });
    icon('skull', p => { const b = R.bone; p.ell(8, 7, 6, 5.6, b, 3); p.rect(5, 11, 6, 3, b, 3); p.shade(b, { cap: 3 }); p.ell(5.6, 7.6, 1.7, 1.9, R.ink, 1); p.ell(10.4, 7.6, 1.7, 1.9, R.ink, 1); p.set(8, 10, R.ink, 1); p.set(6, 13, R.ink, 1); p.set(8, 13, R.ink, 1); p.set(10, 13, R.ink, 1); p.set(5, 7, R.glow_red, 5); p.set(10, 7, R.glow_red, 5); });
    icon('clock', p => { p.ell(8, 8, 6.6, 6.6, R.steel, 3); p.shade(R.steel, { cap: 3 }); p.ell(8, 8, 5.2, 5.2, R.white, 5); p.line(8, 8, 8, 4, R.ink, 1); p.line(8, 8, 11, 9, R.ink, 1); for (const [x, y] of [[8, 3], [13, 8], [8, 13], [3, 8]]) p.set(x, y, R.steel, 2); p.set(8, 8, R.cloth_red, 3); });
    icon('heart', p => { const r = R.b_rose; p.ell(5, 6, 3.6, 3.4, r, 3); p.ell(11, 6, 3.6, 3.4, r, 3); p.poly([1.5, 7, 14.5, 7, 8, 14.5], r, 3); p.shade(r, { cap: 4 }); p.set(4, 4, R.white, 5); p.set(4, 5, R.white, 4); p.set(5, 4, R.white, 4); });
    icon('reroll', p => { const c = R.glow_cyan; for (let k = 0; k < 40; k++) { const a = k * TAU / 40; if ((a > 0.4 && a < 2.9) || (a > 3.55 && a < 6.05)) { p.set(8 + Math.cos(a) * 5.4, 8 + Math.sin(a) * 5.4, c, 4); p.set(8 + Math.cos(a) * 4.5, 8 + Math.sin(a) * 4.5, c, 3); } } p.poly([11, 1, 15, 4, 11, 6], c, 5); p.poly([5, 10, 5, 15, 1, 12], c, 5); });
    icon('skip', p => { const c = R.glow_gold; p.poly([2, 3, 8, 8, 2, 13], c, 4); p.poly([8, 3, 14, 8, 8, 13], c, 4); p.shade(c, { cap: 2, all: true, min: 3 }); p.rect(14, 3, 1, 10, c, 5); });
    icon('banish', p => { const c = R.b_crimson; p.ell(8, 8, 6.6, 6.6, c, 3); p.shade(c, { cap: 4 }); p.ell(8, 8, 4.8, 4.8, R.ink, 1); p.line(5, 5, 11, 11, R.white, 5); p.line(11, 5, 5, 11, R.white, 5); p.line(6, 5, 11, 10, R.white, 4); p.line(10, 5, 5, 10, R.white, 4); });
    icon('chest', p => { p.grid(['.aAAAAAAAAAa.', 'aAAamaaamaaaa', 'aaaamaaamaaax', 'mMmmmmmmmmmmn', 'xaaamGnmaaaax', 'xaaamnnmaaaax', 'xaaamaaamaaax', 'mMmmmmmmmmmmn'], smap({ acc: 'wood', metal: 'gold', glow: 'glow_gold' }), 1, 4); });
    icon('lock', p => { for (let k = 0; k < 30; k++) { const a = Math.PI + k * Math.PI / 29; p.set(8 + Math.cos(a) * 3.6, 6.5 + Math.sin(a) * 4, R.steel, 4); p.set(8 + Math.cos(a) * 2.6, 6.5 + Math.sin(a) * 3, R.steel, 3); } p.rect(4, 6, 1, 2, R.steel, 4); p.rect(11, 6, 1, 2, R.steel, 3); p.rect(3, 7, 10, 8, R.brass, 3); p.shade(R.brass, { cap: 3 }); p.set(8, 10, R.ink, 1); p.set(8, 11, R.ink, 1); p.set(7, 10, R.ink, 1); });
    icon('star', p => { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 3 : 7.2; pts.push(8 + Math.cos(a) * r, 8.6 + Math.sin(a) * r); } p.poly(pts, R.gold, 3); p.shade(R.gold, { cap: 3 }); p.set(7, 5, R.gold, 6); });
    icon('loadshed', p => { const c = R.glow_gold; p.poly([9, 1, 3, 9, 7, 9, 5, 15, 13, 6, 9, 6, 11, 1], c, 4); p.shade(c, { all: true, min: 3, cap: 2 }); p.line(1, 2, 14, 14, R.b_crimson, 3); p.line(2, 2, 15, 14, R.b_crimson, 4); });
    icon('back', p => { p.poly([1, 8, 8, 1.5, 8, 5.5, 14.5, 5.5, 14.5, 10.5, 8, 10.5, 8, 14.5], R.white, 5); p.shade(R.white, { all: true, min: 3, cap: 3 }); });
    icon('check', p => { p.chain([[2, 8], [6, 12], [14, 3]], 1.3, 1.3, R.b_green, 4); p.shade(R.b_green, { all: true, cap: 2 }); });
    icon('pause', p => { p.rect(3, 2, 4, 12, R.white, 5); p.rect(9, 2, 4, 12, R.white, 5); p.rect(3, 13, 4, 1, R.white, 3); p.rect(9, 13, 4, 1, R.white, 3); });
    icon('food', p => { p.grid(['...tTTTTTTt....', '..tTTTTTTTTtt..', '.pPpAapPAapPp..', 'pPppaApppaAppuu', 'upyttttttttttyu', '..yyyyyyyyyyy..'], smap({ top: 'bun', low: 'sausage', acc: 'mustard' }), 0, 5); });
    icon('play', p => { p.poly([4, 2, 13, 8, 4, 14], R.white, 5); p.shade(R.white, { all: true, min: 3, cap: 2 }); });
    icon('gear', p => { const s = R.steel; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; p.ell(8 + Math.cos(a) * 5.6, 8 + Math.sin(a) * 5.6, 1.5, 1.5, s, 3); } p.ell(8, 8, 5, 5, s, 3); p.shade(s, { cap: 3 }); p.ell(8, 8, 2, 2, R.ink, 1); });
    icon('map', p => { const c = R.cloth_cream; p.poly([1, 3, 5, 1, 10, 3, 15, 1, 15, 13, 10, 15, 5, 13, 1, 15], c, 4); p.line(5, 1, 5, 13, c, 2); p.line(10, 3, 10, 15, c, 2); p.chain([[3, 12], [6, 8], [9, 9], [13, 4]], 0.6, 0.6, R.cloth_red, 3); p.set(13, 4, R.cloth_red, 5); });
    icon('trophy', p => { const g = R.gold; p.poly([3, 2, 13, 2, 12, 7, 9, 9, 7, 9, 4, 7], g, 3); p.rect(7, 9, 2, 3, g, 3); p.rect(5, 12, 6, 2, g, 3); p.shade(g, { cap: 3 }); p.set(2, 3, g, 3); p.set(2, 4, g, 3); p.set(13, 3, g, 3); p.set(13, 4, g, 3); p.set(5, 3, g, 6); });
    icon('car', p => { p.rect(2, 7, 12, 5, R.cloth_red, 3); p.poly([4, 7, 6, 3, 11, 3, 13, 7], R.cloth_red, 3); p.shade(R.cloth_red, { cap: 3 }); p.poly([5, 7, 6.5, 4, 10.5, 4, 12, 7], R.cloth_sky, 4); p.line(8.5, 4, 8.5, 7, R.cloth_red, 3); p.ell(5, 12, 1.8, 1.8, R.ink, 1); p.ell(11, 12, 1.8, 1.8, R.ink, 1); p.set(14, 9, R.glow_gold, 6); });
    icon('moon', p => { p.ell(8, 8, 6.4, 6.4, R.cloud, 4); p.ell(11, 6, 5.2, 5.2, R.cloud, -1); p.shade(R.cloud, { all: true, cap: 3, min: 3 }); p.set(5, 8, R.cloud, 2); p.set(6, 11, R.cloud, 2); });
  }

  /* ------------------------------------------------------------------ decor ------------------------------------------------------------------ */
  function canopy(p, blobs, rid, seed, sw) {
    blobs.forEach(([x, y, rx, ry], i) => p.ell(x + (sw || 0) * ((i % 3) - 1) * 0.5, y, rx, ry, rid, 3));
    p.shade(rid, { cap: 7, hi: 0.25, lo: -0.15, deep: -0.55 });
    const rng = makeRng(seed);
    for (let i = 0; i < p.w * p.h / 6; i++) { const x = rng.int(0, p.w - 1), y = rng.int(0, p.h - 1); if (p.rid(x, y) === rid) { const l = p.lv(x, y); p.set(x, y, rid, clamp(l + (rng.chance(0.55) ? 1 : -1), 1, 6)); } }
  }
  function buildDecor() {
    ramp('gr_lawn', 150, 30, 34, { d: 9 });
    // ---- Pretoria
    for (let v = 0; v < 2; v++) proc('dec_jacaranda' + v, 1, 52, 58, p => {
      const bk = R.bark, m = v ? -1 : 1;
      p.poly([23, 57, 24, 42, 22, 33, 26, 29, 30, 33, 28, 42, 30, 57], bk, 3); p.capsule(22, 57, 17, 57, 1.5, 0.6, bk, 3); p.capsule(29, 57, 35, 57, 1.5, 0.6, bk, 3);
      p.capsule(25, 36, 25 - 11 * m, 22, 1.8, 1, bk, 3); p.capsule(27, 34, 27 + 10 * m, 20, 1.6, 0.9, bk, 3); p.capsule(26, 32, 26, 16, 1.6, 0.9, bk, 3);
      p.shade(bk, { cap: 4 });
      const bl = v ? [[26, 17, 19, 11], [12, 22, 9, 7], [40, 20, 10, 8], [19, 9, 10, 7], [35, 9, 11, 7], [27, 4, 9, 4], [26, 27, 12, 4]] : [[26, 16, 18, 11], [13, 20, 10, 8], [40, 22, 9, 7], [18, 9, 11, 7], [34, 8, 10, 7], [25, 3, 8, 4], [27, 26, 12, 4]];
      canopy(p, bl, R.jaca, 50 + v);
      const rng = makeRng(70 + v); for (let i = 0; i < 10; i++) p.set(rng.int(6, 46), rng.int(31, 55), R.jaca, rng.int(3, 5));
    });
    proc('dec_petals', 1, 44, 16, p => { const rng = makeRng(5); for (let i = 0; i < 150; i++) { const a = rng.next() * TAU, r = Math.sqrt(rng.next()); const x = 22 + Math.cos(a) * r * 21, y = 8 + Math.sin(a) * r * 7; p.set(x, y, R.jaca, r < 0.5 ? rng.int(2, 4) : rng.int(1, 3)); } }, { outline: false });
    proc('dec_lamp', 1, 14, 46, p => {
      const ir = R.lamp; p.rect(4, 8, 2, 36, ir, 3); p.rect(4, 8, 1, 36, ir, 4); p.rect(2, 43, 6, 2, ir, 2); p.chain([[5, 9], [6, 5], [9, 4], [11, 5]], 0.8, 0.8, ir, 3);
      p.rect(9, 5, 4, 2, ir, 2); p.rect(10, 7, 2, 1, R.glow_gold, 6); p.set(9, 7, R.glow_gold, 4); p.set(12, 7, R.glow_gold, 4);
    });
    proc('dec_wall', 1, 18, 13, p => {
      const w = R.wall; p.rect(1, 2, 16, 10, w, 3); p.rect(1, 1, 16, 2, w, 4); p.rect(1, 1, 16, 1, w, 5);
      for (let y = 4; y < 12; y += 3) { p.rect(1, y, 16, 1, w, 2); for (let x = (y % 2 ? 2 : 5); x < 17; x += 6) p.rect(x, y - 2, 1, 2, w, 2); }
      p.set(3, 3, R.stem, 4); p.set(2, 4, R.stem, 3); p.set(3, 5, R.stem, 3); p.set(2, 7, R.stem, 2); p.set(14, 3, R.stem, 3);
    });
    proc('dec_flowers', 1, 14, 10, p => { for (const [x, h] of [[3, 5], [7, 7], [11, 4]]) { p.line(x, 9, x, 9 - h, R.stem, 3); p.ell(x, 9 - h, 1.8, 1.4, R.cloth_purple, 4); p.set(x - 1, 9 - h - 1, R.cloth_purple, 5); } p.set(5, 8, R.stem, 4); p.set(9, 8, R.stem, 4); });
    // ---- grass tufts per stage
    const tuft = (key, rid, rid2) => proc(key, 1, 9, 7, p => { p.line(4, 6, 4, 1, rid, 4); p.line(2, 6, 1, 2, rid, 3); p.line(6, 6, 7, 3, rid, 3); p.line(3, 6, 3, 3, rid2, 2); p.line(5, 6, 6, 2, rid2, 3); }, { outline: false });
    tuft('dec_grass_pretoria', R.gr_lawn, R.gr_lawn); tuft('dec_grass_freestate', R.maize, R.straw); tuft('dec_grass_karoo', R.bush, R.twig); tuft('dec_grass_hexriver', R.frost, R.vine); tuft('dec_grass_cape', R.fynbos, R.maize);
    // ---- Free State
    proc('dec_sunflowers', 1, 28, 30, p => {
      for (const [x, h, tilt] of [[6, 18, 1], [14, 25, 1], [22, 15, -1]]) {
        p.line(x, 29, x, 29 - h, R.stem, 3); p.line(x + 1, 29, x + 1, 29 - h + 2, R.stem, 2); p.ell(x - 2, 29 - h * 0.5, 2.4, 1.2, R.stem, 4); p.ell(x + 3, 29 - h * 0.35, 2.4, 1.2, R.stem, 3);
        const hx = x + tilt, hy = 29 - h - 1; for (let k = 0; k < 12; k++) { const a = k * TAU / 12; p.capsule(hx + Math.cos(a) * 2, hy + Math.sin(a) * 1.8, hx + Math.cos(a) * 4.4, hy + Math.sin(a) * 3.6, 0.9, 0.6, R.sunflower, 3); }
        p.ell(hx, hy, 2.4, 2, R.seed, 3);
      }
      p.shade(R.sunflower, { cap: 3 }); p.shade(R.seed, { cap: 2 });
    });
    proc('dec_maize', 1, 36, 30, p => {
      for (let i = 0; i < 5; i++) { const x = 4 + i * 7, h = 22 + (i * 5) % 6; p.line(x, 29, x, 29 - h, R.maize, 3); p.line(x + 1, 29, x + 1, 29 - h + 3, R.maize, 2);
        for (let k = 0; k < 3; k++) { const y = 26 - k * 6 - (i % 2) * 2, d = (k + i) % 2 ? 1 : -1; p.chain([[x, y], [x + d * 3, y - 2], [x + d * 5, y]], 0.6, 0.5, R.maize, 4); }
        p.line(x, 29 - h, x + 1, 29 - h - 3, R.straw, 5); p.line(x, 29 - h, x - 1, 29 - h - 2, R.straw, 4); if (i % 2) { p.ell(x + 2, 17, 1, 2.4, R.straw, 3); } }
    });
    proc('dec_silo', 1, 28, 48, p => {
      const c = R.corr; p.rect(4, 12, 20, 34, c, 3); p.poly([3, 12, 14, 2, 25, 12], c, 3); p.shade(c, { cap: 8, all: true });
      for (let x = 6; x < 24; x += 3) p.line(x, 13, x, 45, c, 2); for (const y of [20, 30, 40]) p.rect(4, y, 20, 1, c, 4);
      p.line(20, 14, 20, 46, R.iron, 2); p.line(22, 14, 22, 46, R.iron, 2); for (let y = 16; y < 46; y += 3) p.line(20, y, 22, y, R.iron, 3); p.rect(13, 2, 2, 2, R.glow_gold, 5);
    });
    proc('dec_fence', 1, 34, 13, p => { for (const x of [2, 16, 30]) { p.rect(x, 2, 2, 11, R.wood, 3); p.set(x, 2, R.wood, 4); } for (const y of [4, 8]) p.line(2, y, 31, y + 1, R.steel, 2); });
    proc('dec_haybale', 1, 17, 14, p => { const s = R.straw; p.ell(8.5, 7.5, 7.5, 6, s, 3); p.shade(s, { cap: 4 }); for (let k = 0; k < 3; k++) p.ell(5 + k * 0.6, 7.5, 3 - k, 4 - k, s, 2 + (k % 2) * 2); p.ell(5.5, 7.5, 3.2, 4.4, s, 4); p.ell(5.5, 7.5, 2, 3, s, 2); p.ell(5.5, 7.5, 1, 1.4, s, 4); });
    // ---- Great Karoo
    for (let v = 0; v < 2; v++) proc('dec_karoobush' + v, 1, 14, 11, p => { const rng = makeRng(90 + v); for (let i = 0; i < 6; i++) p.ell(rng.range(4, 10), rng.range(5, 7.5), rng.range(2, 3.4), rng.range(2, 3), R.bush, 3); p.shade(R.bush, { cap: 4 }); for (let i = 0; i < 18; i++) { const x = rng.int(2, 12), y = rng.int(2, 9); if (p.rid(x, y) === R.bush) p.set(x, y, R.bush, rng.chance(0.5) ? 5 : 1); } if (v) { p.set(5, 3, R.straw, 5); p.set(9, 4, R.straw, 5); } });
    proc('dec_koppie', 1, 64, 40, p => {
      const r = R.rockred; for (const [x, y, rx, ry] of [[32, 30, 29, 9], [20, 25, 10, 8], [42, 24, 11, 9], [31, 18, 9, 8], [12, 30, 7, 6], [52, 30, 8, 6], [36, 11, 6, 5]]) p.ell(x, y, rx, ry, r, 3);
      p.shade(r, { cap: 7 }); const rng = makeRng(41); for (let i = 0; i < 10; i++) { const x = rng.int(6, 58), y = rng.int(8, 36); if (p.rid(x, y) === r) p.line(x, y, x + rng.int(-3, 3), y + rng.int(1, 3), r, 1); }
      for (const [bx, by] of [[20, 17], [44, 15], [33, 10], [10, 25]]) for (let i = 0; i < 6; i++) p.set(bx + rng.int(-2, 2), by + rng.int(-1, 1), R.bush, rng.int(2, 4));
    });
    proc('dec_skull', 1, 13, 9, p => { const b = R.bone; p.ell(6.5, 4.5, 3.2, 2.6, b, 4); p.rect(5, 6, 3, 2, b, 3); p.chain([[4, 3], [2, 2], [1, 4], [2, 6]], 0.8, 0.6, b, 3); p.chain([[9, 3], [11, 2], [12, 4], [11, 6]], 0.8, 0.6, b, 3); p.set(5, 4, R.ink, 1); p.set(8, 4, R.ink, 1); p.set(6, 7, R.ink, 1); });
    proc('dec_aloe', 1, 18, 26, p => {
      p.line(8, 25, 8, 17, R.bark, 2); p.line(9, 25, 9, 17, R.bark, 3);
      for (const [a, l] of [[-2.6, 7], [-2.2, 8], [-1.9, 7], [-1.25, 7], [-0.9, 8], [-0.5, 7], [-1.57, 6]]) p.chain([[8.5, 17], [8.5 + Math.cos(a) * l * 0.6, 17 + Math.sin(a) * l * 0.6], [8.5 + Math.cos(a + (a < -1.57 ? -0.4 : 0.4)) * l, 17 + Math.sin(a + (a < -1.57 ? -0.4 : 0.4)) * l + 2]], 1.2, 0.5, R.aloe, 3);
      p.shade(R.aloe, { cap: 3 });
      for (const [x, h] of [[6, 9], [11, 11]]) { p.line(x, 12, x, 12 - h, R.stem, 2); p.rect(x - 1, 12 - h, 2, Math.ceil(h / 2), R.aloeflower, 4); p.set(x - 1, 12 - h, R.aloeflower, 5); }
    });
    proc('dec_stones', 1, 16, 7, p => { for (const [x, y, r] of [[3, 4, 1.8], [8, 3, 2.2], [12, 5, 1.4], [6, 5.5, 1]]) p.ell(x, y, r, r * 0.8, R.rockred, 3); p.shade(R.rockred, { cap: 2 }); });
    // ---- Hex River
    proc('dec_snow', 1, 40, 14, p => { const sn = R.snow, rng = makeRng(3); for (const [x, y, rx, ry] of [[20, 8, 17, 3.6], [11, 6.5, 8, 3], [29, 6, 9, 2.8]]) p.ell(x, y, rx, ry, sn, 2); for (let y = 0; y < 14; y++) for (let x = 0; x < 40; x++) { if (p.rid(x, y) !== sn) continue; const edge = p.rid(x, y - 1) !== sn || p.rid(x - 1, y) !== sn || p.rid(x + 1, y) !== sn || p.rid(x, y + 1) !== sn; if (edge && (x + y) % 2) p.clear(x, y); else if (!edge && p.rid(x, y - 2) === sn && rng.chance(0.55)) p.set(x, y, sn, 3); } for (let i = 0; i < 9; i++) { const x = rng.int(4, 36), y = rng.int(3, 11); if (p.rid(x, y) === sn) p.set(x, y, sn, 5); } }, { outline: false });
    proc('dec_vines', 1, 38, 22, p => {
      for (const x of [2, 35]) p.rect(x, 3, 2, 18, R.wood, 3); p.line(2, 6, 36, 6, R.steel, 2); p.line(2, 11, 36, 11, R.steel, 2);
      for (const x of [10, 19, 28]) { p.line(x, 21, x, 12, R.vine, 3); p.line(x + 1, 21, x + 1, 13, R.vine, 2); p.chain([[x, 12], [x - 4, 10], [x - 7, 11]], 0.8, 0.5, R.vine, 3); p.chain([[x, 12], [x + 3, 9], [x + 6, 7]], 0.8, 0.5, R.vine, 3); p.set(x - 2, 9, R.snow, 5); p.set(x + 4, 7, R.snow, 5); }
    });
    proc('dec_hexrock', 1, 26, 20, p => { boulder(p, R.stone, 17, 26, 20); const s = R.snow; for (let x = 4; x < 22; x++) for (let y = 0; y < 20; y++) if (p.rid(x, y) === R.stone && p.rid(x, y - 1) < 0) { p.set(x, y, s, 5); if (y < 9) p.set(x, y + 1, s, 4); } });
    proc('dec_baretree', 1, 32, 44, p => {
      const v = R.vine; p.capsule(16, 43, 16, 22, 2.2, 1.4, v, 3);
      const br = (x, y, a, l, d) => { if (d > 3 || l < 2) return; const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; p.capsule(x, y, ex, ey, Math.max(0.6, 1.4 - d * 0.35), 0.5, v, 3); br(ex, ey, a - 0.45, l * 0.7, d + 1); br(ex, ey, a + 0.4, l * 0.72, d + 1); };
      br(16, 24, -1.57, 9, 0); br(16, 30, -2.4, 8, 1); br(16, 28, -0.7, 8, 1);
      p.shade(v, { cap: 3 }); for (let x = 0; x < 32; x++) for (let y = 1; y < 44; y++) if (p.rid(x, y) === v && p.rid(x, y - 1) < 0 && (x * 7 + y) % 3 === 0) p.set(x, y - 1, R.snow, 5);
    });
    // ---- Cape Town
    proc('dec_fynbos', 1, 20, 13, p => { const f = R.fynbos, rng = makeRng(61); for (let i = 0; i < 5; i++) p.ell(rng.range(5, 15), rng.range(7, 9), rng.range(3, 5), rng.range(2.5, 4), f, 3); p.shade(f, { cap: 4 }); for (let i = 0; i < 26; i++) { const x = rng.int(1, 19), y = rng.int(1, 12); if (p.rid(x, y) === f) p.set(x, y, f, rng.chance(0.5) ? 5 : 1); } for (let i = 0; i < 5; i++) { const x = rng.int(4, 16), y = rng.int(3, 7); if (p.rid(x, y) === f) p.set(x, y, R.protea, 5); } });
    proc('dec_protea', 1, 18, 20, p => {
      p.line(9, 19, 9, 10, R.stem, 3); for (const [x, y, d] of [[9, 16, -1], [9, 14, 1], [9, 12, -1]]) p.ell(x + d * 3, y, 2.6, 1.2, R.stem, 4);
      const c = R.protea; for (let k = 0; k < 9; k++) { const a = Math.PI + k * Math.PI / 8; p.capsule(9, 8, 9 + Math.cos(a) * 6, 8 + Math.sin(a) * 6.4, 1.2, 0.5, c, 3); } p.ell(9, 7.5, 3.2, 2.6, R.cloth_cream, 4); p.shade(c, { cap: 3 }); p.set(9, 6, R.cloth_cream, 5); p.set(8, 7, R.cloth_cream, 5);
    });
    proc('dec_sand', 1, 38, 14, p => { const s = R.sand; for (const [x, y, rx, ry] of [[19, 8, 17, 5], [10, 6, 7, 3], [28, 7, 8, 4]]) p.ell(x, y, rx, ry, s, 2); for (let y = 3; y < 13; y += 3) for (let x = 3; x < 36; x++) if (p.rid(x, y) === s && Math.sin(x * 0.5 + y) > 0.2) p.set(x, y, s, 3); }, { outline: false });
    proc('dec_tidepool', 1, 34, 16, p => {
      const g = R.granite; for (const [x, y, r] of [[4, 8, 3], [30, 7, 3.4], [10, 3, 2.4], [24, 13, 2.6], [17, 2, 2], [6, 13, 2.2]]) p.ell(x, y, r, r * 0.8, g, 3);
      p.ell(17, 8, 12, 5, R.water, 2); p.ell(15, 7, 8, 3, R.water, 3); p.shade(g, { cap: 2 });
      for (const [x, y] of [[12, 8], [19, 6], [22, 9], [15, 10]]) p.set(x, y, R.glow_cyan, 5); p.set(9, 7, R.glow_cyan, 3); p.set(24, 7, R.cloth_orange, 4); p.set(23, 6, R.cloth_orange, 3); p.set(25, 6, R.cloth_orange, 3);
    });
    proc('dec_granite', 1, 28, 21, p => { boulder(p, R.granite, 23, 28, 21); });
    proc('dec_restio', 1, 12, 17, p => { for (let i = 0; i < 7; i++) { const x = 2 + i * 1.4, h = 9 + (i * 5) % 6; p.line(x, 16, x + (i - 3) * 0.6, 16 - h, R.cloth_olive, 3 + (i % 2)); p.set(x + (i - 3) * 0.6, 16 - h, R.cloth_brown, 3); } });
  }

  /* N1 road signs: town + distance to Cape Town. Approximate kilometres from Pretoria along the N1. */
  const TOWNS = { pretoria: [['PRETORIA', 0], ['MIDRAND', 25], ['JOHANNESBURG', 55]], freestate: [['KROONSTAD', 220], ['WINBURG', 330], ['BLOEMFONTEIN', 460]],
    karoo: [['COLESBERG', 680], ['RICHMOND', 790], ['BEAUFORT WEST', 940]], hexriver: [['LAINGSBURG', 1140], ['TOUWS RIVER', 1230], ['DE DOORNS', 1290]], cape: [['WORCESTER', 1335], ['PAARL', 1400], ['CAPE TOWN', 1460]] };
  const TINY = { A: '.#.#.#####.##.#', B: '##.#.###.#.###.', C: '.###..#..#...##', D: '##.#.##.##.###.', E: '####..##.#..###', F: '####..##.#..#..', G: '.###..#.##.#.##', H: '#.##.#####.##.#', I: '###.#..#..#.###', J: '..#..#..##.#.#.', K: '#.##.###.#.##.#', L: '#..#..#..#..###', M: '#.########.##.#', N: '##.#.##.##.##.#', O: '.#.#.##.##.#.#.', P: '##.#.###.#..#..', Q: '.#.#.##.###..##', R: '##.#.###.#.##.#', S: '.###...#...###.', T: '###.#..#..#..#.', U: '#.##.##.##.####', V: '#.##.##.##.#.#.', W: '#.##.########.#', X: '#.##.#.#.#.##.#', Y: '#.##.#.#..#..#.', Z: '###..#.#.#..###', 0: '####.##.##.####', 1: '.#.##..#..#.###', 2: '###..#####..###', 3: '###..#.##..####', 4: '#.##.####..#..#', 5: '####..###..####', 6: '####..####.####', 7: '###..#..#.#..#.', 8: '####.#####.####', 9: '####.####..####' };
  function tinyText(p, str, x, y, rid, lv) { for (const ch of str) { if (ch === ' ') { x += 2; continue; } const g = TINY[ch]; if (!g) { x += 4; continue; } for (let i = 0; i < 15; i++) if (g[i] === '#') p.set(x + (i % 3), y + ((i / 3) | 0), rid, lv); x += 4; } return x; }
  const tinyW = str => { let w = 0; for (const ch of str) w += ch === ' ' ? 2 : 4; return w - 1; };
  function buildSigns() {
    ramp('signgreen', 150, 70, 28, { d: 7 }); ramp('reflect', 60, 20, 86, { emit: true, d: 5 });
    for (const st in TOWNS) TOWNS[st].forEach(([name, km]) => {
      const l2 = km >= 1460 ? 'THE END OF THE ROAD' : 'CAPE TOWN ' + (1460 - km), bw = Math.max(tinyW(name), tinyW(l2) + 12) + 7, bh = 17, W = bw + 2, H = bh + 15;
      proc('dec_sign_' + name.replace(/ /g, '_').toLowerCase(), 1, W, H, p => {
        const g = R.signgreen, px = [4, bw - 4];
        for (const x of px) { p.rect(x, bh, 2, H - bh - 1, R.steel, 3); p.rect(x, bh, 1, H - bh - 1, R.steel, 4); }
        p.rect(1, 1, bw, bh, g, 3); p.rect(1, 1, bw, 1, g, 4); p.rect(1, bh, bw, 1, g, 2);
        for (let x = 2; x < bw; x++) { p.set(x, 2, R.reflect, 3); p.set(x, bh - 1, R.reflect, 3); } for (let y = 2; y < bh; y++) { p.set(2, y, R.reflect, 3); p.set(bw - 1, y, R.reflect, 3); }
        tinyText(p, name, Math.round(1 + (bw - tinyW(name)) / 2), 4, R.reflect, 5);
        const bx = Math.round(1 + (bw - tinyW(l2) - 12) / 2); p.rect(bx, 9, 9, 7, R.reflect, 4); tinyText(p, 'N', bx + 1, 10, g, 1); tinyText(p, '1', bx + 5, 10, g, 1); tinyText(p, l2, bx + 12, 10, R.reflect, 4);
      });
    });
  }

  /* placement recipes per stage. n = [min,max] per 192 px chunk */
  const DECOR = {
    pretoria: [
      { spr: ['dec_jacaranda0', 'dec_jacaranda1'], n: [1, 2], solid: true, r: 5, layer: 'tall', carpet: 'dec_petals' },
      { spr: 'dec_petals', n: [1, 3], layer: 'ground' }, { spr: 'dec_grass_pretoria', n: [8, 14], layer: 'ground' }, { spr: 'dec_flowers', n: [1, 3], layer: 'ground' },
      { spr: 'dec_lamp', n: [0, 1], solid: true, r: 2, layer: 'tall', light: { r: 72, color: '#ffcf86', a: 0.85 }, lightAt: [6, -38] },
      { spr: 'dec_wall', n: [0, 2], solid: true, r: 6, layer: 'tall' }],
    freestate: [
      { spr: 'dec_sunflowers', n: [2, 5], layer: 'tall' }, { spr: 'dec_maize', n: [1, 3], layer: 'tall' }, { spr: 'dec_silo', n: [0, 1], solid: true, r: 11, layer: 'tall', p: 0.35, light: { r: 40, color: '#ffd27a', a: 0.6 }, lightAt: [0, -42] },
      { spr: 'dec_fence', n: [0, 2], layer: 'tall' }, { spr: 'dec_haybale', n: [0, 2], solid: true, r: 6, layer: 'tall' }, { spr: 'dec_grass_freestate', n: [10, 16], layer: 'ground' }],
    karoo: [
      { spr: ['dec_karoobush0', 'dec_karoobush1'], n: [6, 11], layer: 'tall' }, { spr: 'dec_koppie', n: [0, 1], solid: true, r: 18, layer: 'tall', p: 0.55 }, { spr: 'dec_skull', n: [0, 2], layer: 'ground' },
      { spr: 'dec_aloe', n: [0, 2], layer: 'tall', solid: true, r: 3 }, { spr: 'dec_stones', n: [2, 5], layer: 'ground' }, { spr: 'dec_grass_karoo', n: [5, 10], layer: 'ground' }],
    hexriver: [
      { spr: 'dec_snow', n: [2, 5], layer: 'ground' }, { spr: 'dec_vines', n: [1, 3], layer: 'tall' }, { spr: 'dec_hexrock', n: [1, 2], solid: true, r: 8, layer: 'tall' },
      { spr: 'dec_baretree', n: [0, 2], solid: true, r: 3, layer: 'tall' }, { spr: 'dec_grass_hexriver', n: [6, 10], layer: 'ground' }],
    cape: [
      { spr: 'dec_fynbos', n: [5, 9], layer: 'tall' }, { spr: 'dec_protea', n: [1, 3], layer: 'tall' }, { spr: 'dec_sand', n: [2, 4], layer: 'ground' },
      { spr: 'dec_tidepool', n: [0, 1], layer: 'ground', p: 0.6, light: { r: 26, color: '#4fe6ff', a: 0.55 }, lightAt: [0, -7] }, { spr: 'dec_granite', n: [1, 2], solid: true, r: 9, layer: 'tall' },
      { spr: 'dec_restio', n: [2, 4], layer: 'tall' }, { spr: 'dec_grass_cape', n: [6, 10], layer: 'ground' }]
  };
  const CHUNK = 192;
  function decorate(stageId, cx, cy, rng) {
    const list = DECOR[stageId] || DECOR.pretoria, out = [], solids = [];
    rng = rng || makeRng(hash2(cx, cy, 7));
    const ox = cx * CHUNK, oy = cy * CHUNK;
    for (const d of list) {
      if (d.p != null && !rng.chance(d.p)) continue;
      const n = rng.int(d.n[0], d.n[1]);
      for (let i = 0; i < n; i++) {
        for (let tries = 0; tries < 6; tries++) {
          const x = Math.round(ox + rng.range(12, CHUNK - 12)), y = Math.round(oy + rng.range(12, CHUNK - 12));
          if (d.solid) {
            if (x * x + y * y < 56 * 56) continue; // keep the spawn clear
            if (solids.some(s => (s.x - x) ** 2 + (s.y - y) ** 2 < (s.r + d.r + 14) ** 2)) continue;
          }
          const spr = Array.isArray(d.spr) ? rng.pick(d.spr) : d.spr;
          const item = { spr, x, y, layer: d.layer || 'tall' };
          if (d.solid) { item.solid = true; item.r = d.r; solids.push({ x, y, r: d.r }); } else item.r = 0;
          if (d.light) item.light = Object.assign({ x: x + (d.lightAt ? d.lightAt[0] : 0), y: y + (d.lightAt ? d.lightAt[1] : 0) }, d.light);
          if (rng.chance(0.5) && !d.solid && d.layer === 'ground') item.flip = true;
          out.push(item);
          if (d.carpet) out.push({ spr: d.carpet, x: x + rng.int(-4, 4), y: y + d.r + 4, layer: 'ground', r: 0 });
          break;
        }
      }
    }
    // an N1 road sign roughly every fourth chunk, naming a town on this leg
    const towns = TOWNS[stageId]; const hs = hash2(cx, cy, 991);
    if (towns && hs % 4 === 0) {
      const t = towns[(hs >>> 3) % towns.length], key = 'dec_sign_' + t[0].replace(/ /g, '_').toLowerCase(), x = ox + 30 + ((hs >>> 6) % 130), y = oy + 30 + ((hs >>> 14) % 130);
      if (x * x + y * y > 60 * 60 && !solids.some(s => (s.x - x) ** 2 + (s.y - y) ** 2 < (s.r + 30) ** 2)) out.push({ spr: key, x, y, layer: 'tall', r: 0, solid: false });
    }
    // ground first, then by y (cheap for the engine's sort)
    out.sort((a, b) => (a.layer === 'ground' ? 0 : 1) - (b.layer === 'ground' ? 0 : 1) || a.y - b.y);
    return out;
  }

  /* ------------------------------------------------------------------ ground tiles ------------------------------------------------------------------ */
  const GROUND = {};
  const GROUND_DEF = {
    pretoria: { h: 162, s: 20, l: 19, d: 3.2, seed: 11 }, freestate: { h: 58, s: 24, l: 18, d: 3.2, seed: 12 }, karoo: { h: 16, s: 32, l: 19, d: 3.4, seed: 13 },
    hexriver: { h: 222, s: 14, l: 22, d: 3.4, seed: 14 }, cape: { h: 40, s: 20, l: 37, d: 3.2, seed: 15 }
  };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function buildGround(id) {
    const g = GROUND_DEF[id], S = 128, rng = makeRng(g.seed * 977), rid = ramp('gr_' + id, g.h, g.s, g.l, { d: g.d, hs: 6, ds: 2 });
    const lat = n => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = rng.next(); return a; };
    const L = [[lat(4), 4, 0.5], [lat(8), 8, 0.3], [lat(32), 32, 0.2]];
    const sm = t => t * t * (3 - 2 * t);
    const samp = (a, n, x, y) => { const fx = x / S * n, fy = y / S * n, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy), i0 = ix % n, j0 = iy % n, i1 = (i0 + 1) % n, j1 = (j0 + 1) % n; return lerp(lerp(a[j0 * n + i0], a[j0 * n + i1], tx), lerp(a[j1 * n + i0], a[j1 * n + i1], tx), ty); };
    const p = new Pix(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let v = 0; for (const [a, n, w] of L) v += samp(a, n, x, y) * w;
      const t = clamp((v - 0.3) / 0.4, 0, 1) * 3 + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.9;
      p.d[y * S + x] = rid * 8 + clamp(Math.round(t) + 1, 1, 4) + 1;
    }
    const W = (x, y) => [((x % S) + S) % S, ((y % S) + S) % S];
    const put = (x, y, r, lv) => { const [a, b] = W(x, y); p.set(a, b, r, lv); };
    const tufts = (n, r, lvA, lvB) => { for (let i = 0; i < n; i++) { const x = rng.int(0, S - 1), y = rng.int(0, S - 1); put(x, y, r, lvA); put(x - 1, y + 1, r, lvB); put(x + 1, y + 1, r, lvB); put(x, y + 1, rid, 1); } };
    const pebbles = (n, r, big) => { for (let i = 0; i < n; i++) { const x = rng.int(0, S - 1), y = rng.int(0, S - 1); put(x, y, r, 4); if (big || rng.chance(0.4)) put(x + 1, y, r, 3); put(x, y + 1, rid, 1); put(x + 1, y + 1, rid, 1); } };
    const cracks = (n, len) => { for (let i = 0; i < n; i++) { let x = rng.int(0, S - 1), y = rng.int(0, S - 1); for (let k = 0; k < len; k++) { put(x, y, rid, 1); x += rng.int(-1, 1); y += rng.chance(0.5) ? 1 : 0; if (rng.chance(0.15)) x += rng.chance(0.5) ? 2 : -2; } } };
    const specks = (n, r, lo, hi) => { for (let i = 0; i < n; i++) put(rng.int(0, S - 1), rng.int(0, S - 1), r, rng.int(lo, hi)); };
    if (id === 'pretoria') { tufts(120, rid, 5, 4); specks(60, R.jaca, 1, 3); pebbles(8, R.wall); }
    else if (id === 'freestate') { tufts(90, R.maize, 2, 1); for (let i = 0; i < 110; i++) { const x = rng.int(0, S - 1), y = rng.int(0, S - 1); put(x, y, R.straw, 1); put(x + 1, y - 1, R.straw, 2); } pebbles(8, R.rock); }
    else if (id === 'karoo') { cracks(14, 10); pebbles(40, R.rockred); specks(40, R.rockred, 4, 5); tufts(20, R.bush, 2, 1); }
    else if (id === 'hexriver') { cracks(10, 12); pebbles(30, R.stone); for (let i = 0; i < 26; i++) { const x = rng.int(0, S - 1), y = rng.int(0, S - 1); for (let k = 0; k < 6; k++) put(x + rng.int(-2, 2), y + rng.int(-1, 1), R.snow, rng.int(1, 3)); } }
    else if (id === 'cape') { for (let y = 2; y < S; y += 7) for (let x = 0; x < S; x++) if (Math.sin(x * 0.19 + y * 0.7) > 0.55) put(x, y + Math.round(Math.sin(x * 0.11 + y) * 1.4), rid, 5); specks(40, R.white, 2, 3); pebbles(14, R.granite); tufts(24, R.fynbos, 2, 1); }
    GROUND[id] = p.canvas().cv;
  }

  /* ------------------------------------------------------------------ stage colour moods ------------------------------------------------------------------ */
  const LOOKS = {
    pretoria: { ambient: '#1b1236', night: 0.74, lantern: '#ffd7a0', accent: '#b98cff', fog: null, petals: '#b58ae8' },
    freestate: { ambient: '#141a33', night: 0.72, lantern: '#ffe0a0', accent: '#ffca4a', fog: null, petals: '#e8c96a' },
    karoo: { ambient: '#1e1030', night: 0.7, lantern: '#ffcf96', accent: '#ff8a4a', fog: null, petals: null },
    hexriver: { ambient: '#0e1838', night: 0.76, lantern: '#dfeeff', accent: '#7fd6ff', fog: '#8fb0d8', petals: '#e8f2ff' },
    cape: { ambient: '#102236', night: 0.7, lantern: '#ffe6c0', accent: '#ff7fa8', fog: '#9bb8c8', petals: null }
  };

  /* ------------------------------------------------------------------ public API ------------------------------------------------------------------ */
  let inited = false;
  const placeholder = () => (typeof c_placeholder === 'function' ? c_placeholder() : c_canvas(8, 8));
  function init() {
    if (inited) return; inited = true;
    const t0 = nowMs(), steps = [['palettes', palettes], ['font', () => { buildFont('main', FONT_MAIN, 9, 2); buildFont('small', FONT_SMALL, 5, 1); }], ['heroes', buildHeroes], ['creatures', buildCreatures],
      ['bosses', buildBosses], ['familiar', buildFamiliar], ['shots', buildShots], ['pickups', buildPickups], ['props', buildProps], ['icons', buildIcons], ['decor', buildDecor], ['signs', buildSigns],
      ['ground', () => Object.keys(GROUND_DEF).forEach(buildGround)]];
    Art.timings = {};
    for (const [n, fn] of steps) { const t = nowMs(); try { fn(); } catch (e) { console.error('Art.init ' + n + ' failed', e); } Art.timings[n] = +(nowMs() - t).toFixed(1); }
    Art.bootMs = +(nowMs() - t0).toFixed(1);
  }
  Object.assign(Art, {
    init,
    /** canvas for a sprite key; frames wrap; unknown key -> magenta placeholder */
    get(key, frame = 0) { if (!inited) init(); const a = SPR[key]; return a ? wrap(a, frame) : placeholder(); },
    has(key) { if (!inited) init(); return !!SPR[key]; },
    frames(key) { if (!inited) init(); return SPR[key] ? SPR[key].length : 1; },
    /** emissive layer (eyes, embers, crystals, lamps) with the same size as get(key, frame), or null: draw it after the lightmap so it glows in the dark */
    glow(key, frame = 0) { if (!inited) init(); const a = EMI[key]; return a ? wrap(a, frame) : null; },
    /** eye pixel positions [x0,y0,x1,y1,...] relative to the sprite canvas top-left */
    eyes(key, frame = 0) { if (!inited) init(); const a = EYES[key]; return a ? wrap(a, frame) : []; },
    icon(key) { if (!inited) init(); return SPR['icon_' + key] ? SPR['icon_' + key][0] : SPR[key] ? SPR[key][0] : placeholder(); },
    ground(stageId) { if (!inited) init(); return GROUND[stageId] || GROUND.pretoria || placeholder(); },
    decorate(stageId, cx, cy, rng) { if (!inited) init(); try { return decorate(stageId, cx, cy, rng); } catch (e) { console.error('Art.decorate', e); return []; } },
    look(stageId) { return Object.assign({}, LOOKS[stageId] || LOOKS.pretoria); },
    text(ctx, str, x, y, o) { if (!inited) init(); return text(ctx, str, x, y, o || {}); },
    textWidth(str, scale = 1, font = 'main') { if (!inited) init(); return textW(str, scale, font); },
    textCanvas(str, o) { if (!inited) init(); return textCanvas(str, o || {}); },
    lineHeight(scale = 1, font = 'main') { return ((FONTS[font] || {}).h || 9) * scale; },
    /** hex colour of a named ramp level (for UI / engine tints) */
    color(name, level = 3) { const r = RAMPS[R[name]]; return r ? r.hex[clamp(level, 0, 6)] : '#ff00ff'; },
    keys() { if (!inited) init(); return Object.keys(SPR); },
    mix: mixHex
  });
})();
