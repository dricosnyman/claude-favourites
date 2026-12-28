'use strict';
/* MISTLECROFT — shared core (lead-owned). Builders: read, do not edit. See ARCH.md. */
const MC = { version: '1.0.0' };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
/** create an element: h('div.card.gold', {onclick}, children...) */
function h(tag, attrs, ...kids) {
  const m = /^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i.exec(tag) || [];
  const el = document.createElement(m[1] || 'div');
  (m[2] || '').replace(/([.#])([\w-]+)/g, (_, k, v) => { if (k === '.') el.classList.add(v); else el.id = v; });
  if (attrs) for (const k in attrs) {
    const v = attrs[k]; if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.appendChild(typeof k === 'string' || typeof k === 'number' ? document.createTextNode(String(k)) : k);
  return el;
}
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* storage with a fallback (some phones block localStorage for local files) */
const Store = (() => {
  let ls = null; try { localStorage.setItem('mc.__t', '1'); localStorage.removeItem('mc.__t'); ls = localStorage; } catch (e) { ls = null; }
  const mem = {};
  return {
    ok: !!ls,
    get(k, d) { try { const v = ls ? ls.getItem('mc.' + k) : mem[k]; return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { const s = JSON.stringify(v); if (ls) ls.setItem('mc.' + k, s); else mem[k] = s; } catch (e) {} },
    del(k) { try { if (ls) ls.removeItem('mc.' + k); else delete mem[k]; } catch (e) {} }
  };
})();

/* tiny event bus */
const Bus = { _h: {}, on(e, f) { (this._h[e] = this._h[e] || []).push(f); }, off(e, f) { const l = this._h[e]; if (l) this._h[e] = l.filter(x => x !== f); },
  emit(e, d) { (this._h[e] || []).slice().forEach(f => { try { f(d); } catch (err) { console.error('Bus ' + e, err); } }); } };

/* namespaces with safe stubs (each builder fills its own with Object.assign) */
const Engine = { CONTENT: {}, lobby() { return { phase: 'lobby', players: [] }; }, apply(s) { return s; }, view(s) { return s; }, legal() { return []; }, deadline() { return null; }, timeout() { return null; }, bot() { return null; }, log() { return []; } };
const Net = { state: null, me: null, online: new Set(), init() {}, createRoom() { return Promise.reject(new Error('net not ready')); }, joinRoom() { return Promise.reject(new Error('net not ready')); }, leave() {}, send() {}, on() {} };
const Art = { init() {} };
const UI = { init() {}, render() {} };
const Audio = { init() {}, play() {}, music() {}, unlock() {} };
const Haptic = { buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} } };
