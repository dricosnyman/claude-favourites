const fs = require('fs'), path = require('path'), http = require('http');
const pw = (() => { for (const m of [process.env.PLAYWRIGHT, 'playwright', '/opt/node22/lib/node_modules/playwright'].filter(Boolean)) { try { return require(m); } catch (e) {} } throw new Error('Playwright not found: set PLAYWRIGHT to its folder'); })();
/* working folder for the build and the pictures, outside the repository */
const S = process.env.MC_SCRATCH || path.join(require('os').tmpdir(), 'mc-challenges');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NAMES = ['Ava', 'Ben', 'Cleo', 'Dev', 'Esme', 'Finn'], AV = ['fox+beret', 'owl+none', 'cat+none', 'toad+none', 'hare+none', 'moth+none'];
function serve(dist) {
  const types = { '.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
  const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html'; const p = path.join(dist, path.normalize(u)); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream', 'cache-control': u === '/index.html' ? 'no-store' : 'max-age=3600' }); r.end(d); }); });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}
async function launch(o) {
  const b = await pw.chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'], proxy: process.env.HTTPS_PROXY && !o.nofonts ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined });
  const [w, h] = (o.vp || '412x915').split('x').map(Number);
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: o.dsf || 2.625, isMobile: true, hasTouch: true, reducedMotion: o.calm ? 'reduce' : 'no-preference' });
  return { b, ctx };
}
/* the seat driver, inside the page: 'bot' plays through the engine, 'ui' taps the real interface */
function DRIVER(o) {
  if (window.__D) return; const D = window.__D = { mode: o.mode, on: true, n: 0, stuck: [], acted: {}, tries: {}, delay: o.delay || [500, 2200], slow: false, lag: o.lag || 0 };
  const R = a => a[Math.floor(Math.random() * a.length)], vis = e => e && e.offsetParent !== null && !e.disabled;
  const tap = e => { if (!e) return false; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2, t = document.elementFromPoint(x, y); if (t && (e.contains(t) || t.contains(e))) { t.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); t.click ? t.click() : e.click(); return true; } D.cover = (D.cover || 0) + 1; D.coverBy = t && (t.className.baseVal || t.className || t.tagName); return false; };
  const q = s => [...document.querySelectorAll('.tb ' + s)].filter(vis);
  const go = () => { const b = q('.btn.go')[0]; return b && tap(b); };
  const off = () => { const b = q('.btn.go')[0]; return !b || b.classList.contains('off'); };
  function ui(v, c) {
    const T = UI.Table; if (!T || T.playing || !T.ctl || T.ctl.locked || !v.step) return; const t = c.type, n = (D.tries[c.step] = (D.tries[c.step] || 0) + 1); if (n > 14 && !D.stuck.some(s => s[0] === c.step)) D.stuck.push([c.step, t, v.ch && v.ch.id, D.coverBy, (() => { const g = document.querySelector('.tb .btn.go'), le = Net.state.lastError; return { go: g ? (g.offsetParent === null ? 'hidden' : g.disabled ? 'disabled' : g.className + ' / ' + g.textContent) : 'none', err: le && le.message, sel: JSON.stringify(T.sel).slice(0, 200), say: (document.querySelector('.tb-say') || {}).textContent }; })()]); if (n > 14) return bot();
    if (t === 'brief' && window.__hold) { D.tries[c.step] = 0; return; } if (['term', 'brief', 'talk'].includes(t)) return go();
    if (t === 'rite') { if (off()) tap(R(q('.rc'))); else go(); return; }
    if (t === 'draft') { if (T.sel.page === 1) { if (off()) tap(q('.sc:not(.on)')[0]); else go(); } else if (off()) tap(R(q('.ams'))); else go(); return; }
    if (t === 'doors') { if (off()) tap(R(q('.door').concat(q('.pasb')))); else go(); return; }
    if (t === 'workshop') { if (!T.sel.tab) { const l = q('.wt-t.lit').filter(x => !(D.done || {})[c.step + x.dataset.t]); if (l.length && n < 9) { const x = l[0]; (D.done = D.done || {})[c.step + x.dataset.t] = 1; return tap(x); } return go(); }
      const tb = T.sel.tab; if (!D.op || D.op !== c.step + tb) { D.op = c.step + tb; if (tb === 'brew') { const p = q('.pl.can')[0]; if (p) return tap(p); } if (tb === 'gild') { const b = q('.ws .btn.block')[0]; if (b) return tap(b); } if (tb === 'feed') { const i = q('.igc')[0]; if (i) { tap(i); setTimeout(() => { const b = q('.ws .btn.block')[0]; if (b) tap(b); }, 250); return; } } if (tb === 'cast') { const p = q('.pl')[0]; if (p) return tap(p); } } return tap(q('.ws-h .icon-btn')[0]); }
    if (t === 'tweak') { if (n === 1) { const k = q('.twk'); if (k.length && c.sparks && Math.random() < .5) return tap(R(k)); const m = q('.mg:not(.on)'); if (m.length && Math.random() < .4) return tap(R(m)); } return go(); }
    if (n === 1 && t === 'choose') { const m = q('.mg:not(.on)'); if (m.length && Math.random() < .35) return tap(R(m)); }
    if (n === 2 && document.querySelector('.tb .du-swap') && Math.random() < .5) return tap(q('.du-swap')[0]);
    const pk = q('[data-pick]').filter(e => !e.classList.contains('on') && !e.classList.contains('nope')); if (pk.length && !['tweak'].includes(t)) { if (off() || n === 1 || (n < 4 && Math.random() < .4)) return tap(R(pk)); return go(); } if (!off() && n > 1) return go();
    const seg = document.querySelector('.tb .du-r') && t !== 'peek' ? q('.du-r') : q('.dgt, .fld .pl, .fld .tg, .fld .igc, .tgs .tg, .plates .pl, .igc, .sp-b').filter(e => !e.classList.contains('on') && !e.classList.contains('used')); if (seg.length) return tap(R(seg)); go();
  }
  function bot() { const a = Engine.bot(Net.state, Net.me, 'default'); if (a) { D.n++; Net.send(a.kind, a.payload).catch(() => {}); } }
  let busy = 0; D.tick = setInterval(() => {
    if (!D.on || !Net.state || !Net.state.g) return; let v; try { v = Engine.view(Net.state, Net.me); } catch (e) { return; } const c = v.choices; if (!c || c.done || v.paused) return; const now = Net.now(); if (now < c.opensAt + (D.lag || 0)) return; if (now < busy) return;
    if (window.__hold && c.type === 'brief') return; const uiNow = D.mode === 'ui' && (v.phase === 'challenge'); const [a, b] = D.delay; busy = now + (uiNow ? 350 + Math.random() * 300 : a + Math.random() * (b - a)); if (uiNow) { try { ui(v, c); } catch (e) { console.error('driver ' + e.stack); } } else if (D.acted[c.step] !== 1 || c.type === 'workshop') { if (c.type !== 'workshop') D.acted[c.step] = 1; setTimeout(bot, D.slow ? 60000 : 0); }
  }, 120);
}
async function table(o) {
  const srv = o.srv || await serve(o.dist || process.env.DIST || S + '/dist'), url = 'http://127.0.0.1:' + srv.address().port + '/?local=1'; const { b, ctx } = await launch(o); const errors = [], pages = [];
  const hook = (p, i) => { p.on('pageerror', e => errors.push(NAMES[i] + ' pageerror ' + (e.stack || e).slice(0, 500))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(NAMES[i] + ' console ' + m.text().slice(0, 600)); }); };
  let code = null;
  for (let i = 0; i < o.n; i++) { const p = await ctx.newPage(); hook(p, i); await p.goto(url); await p.waitForFunction(() => window.MC_READY); await p.evaluate(() => { try { Audio.set({ mute: true }); } catch (e) {} });
    if (!i) { await p.evaluate(([n, a]) => Net.createRoom(n, { avatar: a }), [NAMES[0], AV[0]]); code = await p.evaluate(() => Net.room); } else await p.evaluate(([c, n, a]) => Net.joinRoom(c, n, { avatar: a }), [code, NAMES[i], AV[i]]); pages.push(p); }
  await sleep(600); for (const p of pages) await p.evaluate(() => { UI.go('lobby'); });
  await pages[0].waitForFunction(n => Net.state && Net.state.players.length === n, o.n);
  const start = Object.assign({ length: 'standard', pace: 'normal' }, o.start || {}); 
  for (let i = 0; i < o.n; i++) await pages[i].evaluate(DRIVER, { mode: (o.ui || []).includes(i) ? 'ui' : 'bot', delay: o.delay, lag: (o.ui || []).includes(i) ? o.lag : 0 });
  await pages[0].evaluate(s => Net.send('start', { options: s }), start);
  return { srv, b, ctx, pages, errors, code, url, hook };
}
const info = p => p.evaluate(() => { const T = UI.Table, v = T && T.v; if (!v || !T.el) return null; return { phase: v.phase, step: v.step && v.step.id, type: v.step && v.step.type, ch: v.ch && v.ch.id, round: v.ch && v.ch.round, beat: T.beat && T.beat.t, playing: !!T.playing, locked: !!(T.ctl && T.ctl.locked), watching: !!(T.ctl && T.ctl.watching), tab: T.sel && T.sel.tab, page: T.sel && T.sel.page, ci: v.term && v.term.ci, open: v.step ? Net.now() - v.step.opensAt : 0, stuck: window.__D && window.__D.stuck }; });
module.exports = { S, sleep, serve, launch, table, DRIVER, info, NAMES };
