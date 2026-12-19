'use strict';
/* KAROO NIGHTS — shared core (lead-owned). Builders: read, do not edit. See DESIGN.md "Technical contract". */

/* ---------- math helpers ---------- */
const TAU = Math.PI * 2;
const DT = 1 / 60;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => (a + Math.random() * (b - a + 1)) | 0;
const pick = arr => arr[(Math.random() * arr.length) | 0];
const chance = p => Math.random() < p;
const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
const dist = (ax, ay, bx, by) => Math.sqrt(dist2(ax, ay, bx, by));
const angleTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const nowMs = () => performance.now();
/** Short number for UI: 1234 -> "1.2K", 5600000 -> "5.6M". */
function fmtNum(n) {
  n = Math.round(n); const a = Math.abs(n);
  if (a < 1000) return String(n);
  if (a < 1e6) return (n / 1e3).toFixed(a < 1e4 ? 1 : 0) + 'K';
  if (a < 1e9) return (n / 1e6).toFixed(a < 1e7 ? 1 : 0) + 'M';
  return (n / 1e9).toFixed(1) + 'B';
}
/** mm:ss */
const fmtTime = s => { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

/* ---------- seeded RNG (mulberry32) ---------- */
function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  return {
    next,
    range: (lo, hi) => lo + next() * (hi - lo),
    int: (lo, hi) => (lo + next() * (hi - lo + 1)) | 0,
    pick: arr => arr[(next() * arr.length) | 0],
    chance: p => next() < p
  };
}
const hash2 = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return (h ^ (h >>> 16)) >>> 0; };

/* ---------- event bus ---------- */
const Bus = {
  _h: {},
  on(ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); },
  off(ev, fn) { const l = this._h[ev]; if (l) this._h[ev] = l.filter(f => f !== fn); },
  emit(ev, data) { const l = this._h[ev]; if (!l) return; for (let i = 0; i < l.length; i++) { try { l[i](data); } catch (e) { console.error('Bus ' + ev, e); } } }
};

/* ---------- storage ----------
   localStorage when the browser allows it. A game file opened from Chrome's Downloads on Android gets a sandboxed
   address where localStorage is blocked, so we fall back to window.name (it survives reloads, rotations and crashes
   in the same tab) and offer a backup code (Store.exportCode / importCode) that survives anything. */
const Store = (() => {
  let ls = null;
  try { localStorage.setItem('kn.__t', '1'); localStorage.removeItem('kn.__t'); ls = localStorage; } catch (e) { ls = null; }
  let mem = {};
  if (!ls) { try { if (typeof window.name === 'string' && window.name.indexOf('KN1:') === 0) mem = JSON.parse(window.name.slice(4)) || {}; } catch (e) { mem = {}; } }
  const flush = () => { try { window.name = 'KN1:' + JSON.stringify(mem); } catch (e) {} };
  const KEYS = ['save', 'settings', 'run'];
  const raw = k => { try { return ls ? ls.getItem('kn.' + k) : (Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null); } catch (e) { return null; } };
  const S = {
    ok: !!ls, // false = progress only lasts while this tab is open (use the backup code)
    get(k, d) { try { const v = raw(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { const s = JSON.stringify(v); if (ls) ls.setItem('kn.' + k, s); else { mem[k] = s; flush(); } } catch (e) {} },
    del(k) { try { if (ls) ls.removeItem('kn.' + k); else { delete mem[k]; flush(); } } catch (e) {} },
    /** everything that matters as one copy-pasteable text code */
    exportCode() {
      const o = {}; KEYS.forEach(k => { const v = raw(k); if (v != null) o[k] = v; });
      try { return 'KN1.' + btoa(unescape(encodeURIComponent(JSON.stringify(o)))); } catch (e) { return ''; }
    },
    /** restore from a code; returns true on success */
    importCode(code) {
      try {
        code = String(code || '').replace(/\s+/g, ''); if (code.indexOf('KN1.') !== 0) return false;
        const o = JSON.parse(decodeURIComponent(escape(atob(code.slice(4))))); if (!o || typeof o !== 'object' || !o.save) return false;
        KEYS.forEach(k => { if (typeof o[k] === 'string') { JSON.parse(o[k]); if (ls) ls.setItem('kn.' + k, o[k]); else mem[k] = o[k]; } });
        if (!ls) flush(); return true;
      } catch (e) { return false; }
    }
  };
  return S;
})();

/* ---------- spatial hash (rebuilt each tick) ---------- */
class Grid {
  constructor(cell = 24) { this.cell = cell; this.map = new Map(); }
  clear() { this.map.clear(); }
  key(cx, cy) { return (cx + 32768) * 65536 + (cy + 32768); }
  insert(o) {
    const c = this.cell, cx = Math.floor(o.x / c), cy = Math.floor(o.y / c), k = this.key(cx, cy);
    let b = this.map.get(k); if (!b) { b = []; this.map.set(k, b); } b.push(o);
  }
  /** calls cb(o) for objects in cells overlapping the circle; return true from cb to stop early */
  query(x, y, r, cb) {
    const c = this.cell, x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c), y0 = Math.floor((y - r) / c), y1 = Math.floor((y + r) / c);
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
      const b = this.map.get(this.key(cx, cy)); if (!b) continue;
      for (let i = 0; i < b.length; i++) if (cb(b[i])) return;
    }
  }
}

/* ---------- global state ---------- */
const G = {
  mode: 'boot', time: 0, tick: 0, stage: null, P: null,
  enemies: [], shots: [], foeShots: [], pickups: [], props: [], parts: [], texts: [], lights: [],
  cam: { x: 0, y: 0 }, view: { w: 216, h: 480, S: 4, dpr: 1, portrait: true },
  run: null, save: null, boss: null, freezeT: 0, vacuumT: 0,
  settings: { sound: 1, music: 1, haptics: 1, fps30: 0, shake: 1, dmgNums: 1, quality: 'auto' }
};

/* ---------- module namespaces (stubs; builders fill them with Object.assign) ---------- */
const c_placeholder = (() => { let cv = null; return () => { if (!cv) { cv = document.createElement('canvas'); cv.width = cv.height = 8; const x = cv.getContext('2d'); x.fillStyle = '#ff00ff'; x.fillRect(0, 0, 8, 8); x.fillStyle = '#000'; x.fillRect(0, 0, 4, 4); x.fillRect(4, 4, 4, 4); } return cv; }; })();
const Art = {
  init() {}, get(key, frame) { return c_placeholder(); }, icon(key) { return c_placeholder(); }, ground(stageId) { return c_placeholder(); },
  decorate(stageId, cx, cy, rng) { return []; },
  look(stageId) { return { ambient: '#140c2a', night: 0.7, lantern: '#ffd9a0', accent: '#b28cff', fog: null, petals: null }; },
  text(ctx, str, x, y, o = {}) { const s = o.scale || 1; ctx.fillStyle = o.color || '#fff'; ctx.font = (7 * s) + 'px monospace'; ctx.textAlign = o.align || 'left'; ctx.textBaseline = 'top'; ctx.fillText(str, x, y); },
  textWidth(str, scale = 1) { return str.length * 6 * scale; }
};
const Engine = { init(canvas) {}, start() {}, spawnEnemy() { return null; }, spawnBoss() { return null; }, spawnShot(o) { return o; }, spawnFoeShot(o) { return o; }, spawnPickup() { return null; }, damage() {}, kill() {}, nearest() { return null; }, inRadius() {}, randomOnScreen() { return null; }, spawnRing() { return { x: 0, y: 0 }; }, onScreen() { return true; } };
const World = { reset() {}, removeProp() {} };
const Fx = { burst() {}, ring() {}, number() {}, shake() {}, hitstop() {}, flash() {}, light() {}, bolt() {}, beam() {}, dawn() {} };
const Sfx = { play() {}, unlock() {} };
const Music = { play() {}, stop() {}, intensity() {} };
const Input = { vec: { x: 0, y: 0 }, dashPressed: false, enabled: true, init() {} };
const Haptic = { buzz(ms) { try { if (G.settings.haptics && navigator.vibrate) navigator.vibrate(ms); } catch (e) {} } };
const Content = { WEAPONS: {}, PASSIVES: {}, BOONS: {}, ENEMIES: {}, BOSSES: {}, STAGES: [], HEROES: {}, PROPS: {}, QUESTS: [], SHOP: [] };
const Combat = { hit(e, s) { Engine.damage(e, s.dmg || 1, {}); }, hitProp(p, s) {} };
const Run = { start() {}, resumeSaved() {}, hasSave() { return false; }, clearSave() {}, update() {}, hurt() {}, offers() { return []; }, choose() {}, reroll() { return []; }, skip() {}, banish() { return []; }, chestDone() {}, pause() {}, unpause() {}, quit() {}, recalc() {}, chunkProps() { return []; }, createPlayer() { return null; } };
const UI = { init() {}, show() {}, showLevelUp() {}, showChest() {}, showShrine() {}, showEnd() {}, drawHud() {}, toast() {}, bossWarning() {} };
const Meta = { load() {}, save() {}, buy() { return false; }, rank() { return 0; }, unlocked() { return true; }, unlock() {}, addGold() {}, questAdd() {}, questProgress() { return 0; } };
