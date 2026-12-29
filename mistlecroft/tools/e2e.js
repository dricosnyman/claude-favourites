#!/usr/bin/env node
/* Mistlecroft multi-player end-to-end test (NET builder).
 *
 *   node tools/e2e.js [--live] [--players 4] [--engine file.js] [--rounds 16] [--dist dir] [--game-timeout 900]
 *                     [--debug] [--headed] [--why] [--json]
 *
 * Default: Local backend (?local=1), N pages in ONE browser context (tabs share one "server").
 * --live:  real Supabase backend, N separate browser contexts (separate phones).
 * --engine: inject a test engine after the main script (Object.assign(Engine, ...)). Without it the
 *           real Engine from src/10_engine.js is used; every page is driven by Engine.bot(state, me).
 *
 * Scenario: create, deep-link join (concurrent), duplicate-send protection, start, simultaneous actions,
 * a forced deadline timeout, a refresh mid-game, a network drop, one player offline (the referee bots
 * them), referee takeover when the referee's page closes, (live) the absent player rejoining, the game
 * finishing, a late spectator replaying the whole log. Divergence: every page's state hash must match
 * at every common seq and at the end. Also reports send latency.
 */
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { execFileSync } = require('child_process');
let playwright;
try { playwright = require('/opt/node22/lib/node_modules/playwright'); } catch (e) { playwright = require('playwright'); }

const args = process.argv.slice(2);
const flag = n => args.includes(n);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] != null ? args[i + 1] : d; };
const LIVE = flag('--live'), DEBUG = flag('--debug'), HEADED = flag('--headed');
const N = Math.max(4, Math.min(6, +opt('--players', 4)));
const ROUNDS = +opt('--rounds', 16);
const ENGINE = opt('--engine', null);
const GAME_TIMEOUT = +opt('--game-timeout', 900);          // seconds to wait for the game to end once the scenario is done
const ROOT = path.join(__dirname, '..');
const NAMES = ['Ava', 'Ben', 'Cleo', 'Dev', 'Esme', 'Finn'];
const T0 = Date.now();
const log = (...a) => console.log('[' + ((Date.now() - T0) / 1000).toFixed(1).padStart(6) + 's]', ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = { mode: LIVE ? 'live (Supabase)' : 'local (BroadcastChannel)', players: N, checks: [], failures: [] };
const check = (ok, what, detail) => { results.checks.push({ ok: !!ok, what, detail }); if (!ok) results.failures.push(what + (detail ? ' — ' + detail : '')); log((ok ? 'PASS ' : 'FAIL ') + what + (detail ? '  (' + detail + ')' : '')); return ok; };

async function waitFor(label, fn, ms, every) {
  const t = Date.now();
  for (;;) {
    let v; try { v = await fn(); } catch (e) { v = false; }
    if (v) return v;
    if (Date.now() - t > ms) throw new Error('Timed out after ' + Math.round(ms / 1000) + 's: ' + label);
    await sleep(every || 200);
  }
}

/* ---------- build + serve ---------- */
function build() {
  const d = opt('--dist', null);
  if (d) return path.resolve(d);
  const out = path.join(os.tmpdir(), 'mistlecroft-e2e-' + process.pid);
  execFileSync(process.execPath, [path.join(ROOT, 'tools', 'build.js'), '--out', out], { stdio: DEBUG ? 'inherit' : 'pipe' });
  return out;
}
function serve(dist) {
  const engineSrc = ENGINE ? fs.readFileSync(path.resolve(ENGINE), 'utf8') : null;
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
  const srv = http.createServer((req, res) => {
    let u = decodeURIComponent(req.url.split('?')[0]);
    if (u === '/') u = '/index.html';
    const send = (code, body, type) => { res.writeHead(code, { 'content-type': type || 'text/plain', 'cache-control': 'no-store' }); res.end(body); };
    if (u === '/__test_engine.js' && engineSrc) return send(200, engineSrc, types['.js']);
    const p = path.join(dist, path.normalize(u).replace(/^(\.\.[/\\])+/, ''));
    if (!p.startsWith(dist)) return send(403, 'no');
    fs.readFile(p, (e, data) => {
      if (e) return send(404, 'not found');
      if (u === '/index.html' && engineSrc) { const s = data.toString('utf8'), i = s.lastIndexOf('</body>'); data = s.slice(0, i) + '<script src="__test_engine.js"></script>\n' + s.slice(i); }
      send(200, data, types[path.extname(p)] || 'application/octet-stream');
    });
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

/* ---------- in-page driver: records every state, plays its own player through Engine.bot ---------- */
function DRIVER() {
  if (window.__E2E) return true;
  const D = window.__E2E = { auto: false, paused: false, sent: [], recv: {}, hashes: {}, errors: [], busy: false, last: null, lastT: 0 };
  Net.on('state', (st, info) => {
    const t = Date.now();
    if (info && !info.replay) for (const a of info.actions) D.recv[a.seq] = t;
    if (st && info) D.hashes[info.seq] = Net.hash(st);
    setTimeout(step, 0);
  });
  Net.on('error', e => D.errors.push(e.message));
  async function step() {
    if (!D.auto || D.paused || D.busy || !Net.me || Net.status !== 'live' || !Net.state) return;
    let a = null; try { a = Engine.bot(Net.state, Net.me, 'default'); } catch (e) { return; }
    if (!a || !a.kind) return;
    let dl = null; try { dl = Engine.deadline(Net.state); } catch (e) {}
    const key = JSON.stringify(a) + '@' + dl;
    if (key === D.last && Date.now() - D.lastT < 3000) return;
    D.last = key; D.lastT = Date.now(); D.busy = true;
    try {
      await new Promise(r => setTimeout(r, 30 + Math.random() * 220));      // people tap at slightly different times
      if (D.paused) return;
      const t0 = Date.now();
      const r = await Net.send(a.kind, a.payload || {});
      D.sent.push({ seq: r.seq, kind: a.kind, t0, t1: Date.now(), ack: r.ms });
    } catch (e) { D.errors.push('send: ' + e.message); }
    finally { D.busy = false; }
  }
  setInterval(step, 150);
  return true;
}
const DONE = st => !!st && (/^(over|end|ended|finished|gameover|game_over|done|results?|chronicle)$/i.test(String(st.phase || '')) || (st.winner != null && st.phase !== 'lobby'));

async function main() {
  const dist = build();
  const srv = await serve(dist);
  const base = 'http://localhost:' + srv.address().port + '/?' + [LIVE ? null : 'local=1', DEBUG ? 'debug=1' : null].filter(Boolean).join('&');
  const url = extra => base + (base.endsWith('?') ? '' : '&') + extra;
  log('mode:', results.mode, '| players:', N, '| engine:', ENGINE ? path.basename(ENGINE) + ' (injected)' : 'built-in', '| url:', base);

  const launch = { headless: !HEADED };
  if (LIVE && process.env.HTTPS_PROXY) launch.proxy = { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' };
  const browser = await playwright.chromium.launch(launch);
  const pageErrors = [];
  const shared = LIVE ? null : await browser.newContext();
  const P = [];                                   // player slots
  async function newPage(slot) {
    const page = await slot.ctx.newPage();
    await page.addInitScript(() => {                                              // say what was thrown when it is not an Error
      const show = (k, r) => { if (r instanceof Error) return; let j; try { j = JSON.stringify(r); } catch (e) { j = String(r); } console.error('[thrown] ' + k + ' ' + (r && r.constructor && r.constructor.name) + ' ' + j); };
      window.addEventListener('unhandledrejection', e => show('rejection', e.reason)); window.addEventListener('error', e => show('error', e.error));
    });
    page.on('console', m => { if (m.text().startsWith('[thrown]')) log(slot.name, m.text().slice(0, 300)); });
    page.on('pageerror', e => { pageErrors.push(slot.name + ': ' + e.message); log('PAGE ERROR', slot.name, e.message); });
    page.on('console', m => { if (DEBUG || m.type() === 'error') console.log('   ' + slot.name + ' |', m.text()); });
    slot.page = page; return page;
  }
  for (let i = 0; i < N; i++) {
    const slot = { i, name: NAMES[i], ctx: LIVE ? await browser.newContext() : shared, page: null, me: null, rec: { sent: [], recv: {}, hashes: {} }, alive: true };
    await newPage(slot); P.push(slot);
  }
  const ev = (slot, fn, arg) => slot.page.evaluate(fn, arg);
  const ready = slot => waitFor(slot.name + ' boot', () => ev(slot, () => !!(window.MC_READY && Net.backend)), 20000);
  const harvest = async slot => {                 // pull driver records before a page goes away
    const r = await ev(slot, () => window.__E2E ? { sent: __E2E.sent, recv: __E2E.recv, hashes: __E2E.hashes, errors: __E2E.errors } : null).catch(() => null);
    if (!r) return;
    slot.rec.sent.push(...r.sent); Object.assign(slot.rec.recv, r.recv); Object.assign(slot.rec.hashes, r.hashes);
    (slot.rec.errors = slot.rec.errors || []).push(...r.errors);
  };
  const netlog = slot => ev(slot, () => Net.log.map(a => ({ seq: a.seq, p: a.player, k: a.kind, f: (a.payload && a.payload.for) || null, at: a.at, dup: a.dup != null })));
  const alive = () => P.filter(s => s.alive);
  const A = P[0], B = P[1], C = P[2], Dp = P[3];

  try {
    /* 1. create + deep-link join */
    await A.page.goto(base); await ready(A);
    if (!ENGINE && !(await ev(A, () => Object.keys(Engine.CONTENT || {}).length > 0 && typeof Engine.bot === 'function'))) throw new Error('src/10_engine.js is not built in yet: run with --engine <test engine file>');
    await ev(A, DRIVER);
    const tc = Date.now();
    const code = await ev(A, n => Net.createRoom(n), A.name);
    A.me = await ev(A, () => Net.me);
    check(/^[A-Z0-9]{4}$/.test(code), 'create room', 'code ' + code + ' in ' + (Date.now() - tc) + ' ms');
    await Promise.all(P.slice(1).map(async s => { await s.page.goto(url('room=' + code)); await ready(s); await ev(s, DRIVER); }));
    const invites = await Promise.all(P.slice(1).map(s => ev(s, () => Net.invite)));
    check(invites.every(c => c === code), 'deep link ?room= is picked up', invites.join(','));
    const tj = Date.now();
    await Promise.all(P.slice(1).map(async s => { await ev(s, ([c, n]) => Net.joinRoom(c, n), [code, s.name]); s.me = await ev(s, () => Net.me); }));
    await waitFor('all seated', async () => (await Promise.all(P.map(s => ev(s, n => Net.seats().length === n && Net.status === 'live', N)))).every(Boolean), 20000);
    check(true, 'concurrent join', N + ' players seated in ' + (Date.now() - tj) + ' ms');
    await waitFor('everyone sees everyone online', async () => (await Promise.all(P.map(s => ev(s, n => Net.online.size >= n, N)))).every(Boolean), 15000);
    check(true, 'presence: everyone online on every page');
    const seatOrder = await ev(A, () => Net.seats());
    check(seatOrder[0] === A.me, 'seat order = order of first join (creator first)');

    /* 2. duplicate protection: the same nonce sent twice must apply once */
    const dupSeqs = await ev(B, async () => { const a = await Net._send('tap', {}, { nonce: 'dup-test-1' }); const b = await Net._send('tap', {}, { nonce: 'dup-test-1' }); return [a.seq, b.seq]; });
    await sleep(LIVE ? 1500 : 400);
    const taps = await Promise.all(P.map(s => ev(s, id => Net.state && Net.state.taps ? Net.state.taps[id] : null, B.me)));
    if (taps[0] != null) check(taps.every(t => t === 1), 'duplicate send applied once on every page', (dupSeqs[0] === dupSeqs[1] ? 'server dedupe (one row #' + dupSeqs[0] + ')' : 'client dedupe (rows #' + dupSeqs.join(', #') + ')') + ', taps=' + taps.join(','));
    else check(true, 'duplicate send (engine has no tap counter)', 'rows ' + dupSeqs.join(','));

    /* 3. start; everybody plays automatically through Engine.bot */
    await Promise.all(P.map(s => ev(s, () => { __E2E.auto = true; })));
    let startSeq = 0;                              // retried: a real lobby may need everyone's "ready" (the drivers send it via Engine.bot)
    await waitFor('host starts the game', async () => {
      if (await ev(A, () => Net.state && Net.state.phase !== 'lobby')) return true;
      startSeq = await ev(A, o => Net.send('start', { options: o }).then(x => x.seq), ENGINE ? { rounds: ROUNDS } : {});
      await sleep(1500); return false;
    }, 30000, 10);
    await waitFor('game started everywhere', async () => (await Promise.all(P.map(s => ev(s, () => Net.state && Net.state.phase !== 'lobby')))).every(Boolean), 15000);
    check(true, 'start', 'seq ' + startSeq);
    await waitFor('some rounds of play', () => ev(A, s => Net.seq >= s + 3 * 6, startSeq), 60000);
    const L1 = await netlog(A);
    let simul = 0;
    for (let i = 0; i < L1.length; i++) { const ps = new Set(); for (let j = i; j < L1.length && L1[j].at - L1[i].at <= 600; j++) if (!['timeout', 'bot'].includes(L1[j].k)) ps.add(L1[j].p); simul = Math.max(simul, ps.size); }
    check(simul >= 3, 'simultaneous actions', simul + ' players acted within 600 ms of each other');

    /* 4. forced timeout: D stops acting, the referee must post the deadline timeout */
    await ev(Dp, () => { __E2E.paused = true; });
    const before = (await netlog(A)).length;
    const tt = Date.now();
    await waitFor('referee timeout', async () => (await netlog(A)).slice(before).some(a => a.k === 'timeout'), 120000, 300);
    const tlog = (await netlog(A)).slice(before).find(a => a.k === 'timeout');
    check(true, 'deadline timeout posted by the referee', 'by ' + (P.find(s => s.me === tlog.p) || {}).name + ' after ' + ((Date.now() - tt) / 1000).toFixed(1) + ' s');
    /* 4b. D is connected but idle: the ghost takes over after the missed timer, and a touch gives the seat back */
    if (!ENGINE) {
      const ib = (await netlog(A)).length;
      const dMe = await ev(Dp, () => Net.me);
      const open = id => { const v = Engine.view(Net.state, id), c = v && v.choices; return !!(c && !c.done && (c.opensAt || 0) <= Net.now()); };
      await waitFor('a choice opens for the idle player', () => ev(A, open, dMe), 60000, 100);   // reveals and scoring come first
      const ti = Date.now();
      await waitFor('ghost plays for the idle player', async () => (await netlog(A)).slice(ib).some(a => a.k === 'bot' && a.f === dMe), 40000, 200);
      const took = (Date.now() - ti) / 1000;
      check(took > 8 && took < 16, 'connected but idle player is played by the ghost', took.toFixed(1) + ' s after the choice opened');
      check(await ev(Dp, () => Net.asleep === true && !!document.querySelector('.ghost-note')), 'the idle phone says a ghost is playing');
      await ev(Dp, () => { document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
      await waitFor('others see D back', () => ev(A, id => !Net.ghosts.has(id), dMe), 8000, 100);
      check(await ev(Dp, () => !Net.asleep && !document.querySelector('.ghost-note')), 'a touch gives the seat back on every phone');
    }
    await ev(Dp, () => { __E2E.paused = false; });

    /* 5. refresh mid-game */
    await harvest(B);
    const seqBefore = await ev(B, () => Net.seq);
    const tr = Date.now();
    await B.page.reload(); await ready(B);
    await waitFor('B resumed', () => ev(B, () => Net.status === 'live' && !!Net.me), 20000);
    const meAfter = await ev(B, () => Net.me);
    await ev(B, DRIVER); await ev(B, () => { __E2E.auto = true; });
    check(meAfter === B.me, 'refresh rejoins as the same player', 'resumed in ' + (Date.now() - tr) + ' ms at seq ' + (await ev(B, () => Net.seq)) + ' (was ' + seqBefore + ')');

    /* 6. network drop on D for 6 s */
    const td = Date.now();
    if (LIVE) await Dp.ctx.setOffline(true); else await ev(Dp, () => Net._simOffline(true));
    await sleep(2500);
    const stDrop = await ev(Dp, () => Net.status);
    await sleep(3500);
    if (LIVE) await Dp.ctx.setOffline(false); else await ev(Dp, () => Net._simOffline(false));
    await waitFor('D caught up', async () => { const [a, d] = await Promise.all([ev(A, () => Net.seq), ev(Dp, () => Net.seq)]); return d >= a && (await ev(Dp, () => Net.status)) === 'live'; }, 30000);
    check(stDrop === 'offline' || stDrop === 'reconnecting', 'network drop detected and recovered', 'status during drop: ' + stDrop + ', live again ' + ((Date.now() - td - 6000) / 1000).toFixed(1) + ' s after reconnect');

    /* 7. C goes away: after ~20 s the referee plays C as a ghost */
    await harvest(C);
    const cLen = (await netlog(A)).length;
    const tcl = Date.now();
    await C.page.close({ runBeforeUnload: true }); C.alive = false;           // a normal tab close (pagehide fires)
    await waitFor('bot plays for C', async () => (await netlog(A)).slice(cLen).some(a => a.k === 'bot' && a.f === C.me), 90000, 300);
    const botWait = (Date.now() - tcl) / 1000;
    const ghostSeen = await ev(A, id => Net.ghosts.has(id), C.me);
    const firstBot = (await netlog(A)).slice(cLen).find(a => a.k === 'bot' && a.f === C.me);
    check(botWait >= 15 && ghostSeen, 'offline player is botted by the referee', 'first bot move ' + botWait.toFixed(1) + ' s after C left, posted by ' + (P.find(s => s.me === firstBot.p) || {}).name + ', ghost=' + ghostSeen);

    /* 8. referee takeover: close the current referee's page */
    const refId = await ev(B, () => Net.referee);
    const R = P.find(s => s.me === refId && s.alive) || A;
    await harvest(R);
    const rLen = (await netlog(B)).length;
    const tk = Date.now();
    await R.page.close(); R.alive = false;                                     // the page just dies (no unload handlers)
    const others = alive();
    await waitFor('new referee posts', async () => (await netlog(others[0])).slice(rLen).some(a => (a.k === 'timeout' || a.k === 'bot') && a.p !== R.me), 90000, 300);
    const tk2 = Date.now();
    const newRef = (await netlog(others[0])).slice(rLen).find(a => (a.k === 'timeout' || a.k === 'bot') && a.p !== R.me);
    const poster = P.find(s => s.me === newRef.p) || {};
    check(true, 'referee takeover after ' + R.name + ' (referee) closed', poster.name + ' posted ' + newRef.k + (newRef.f ? ' for ' + (P.find(s => s.me === newRef.f) || {}).name : '') + ' after ' + ((Date.now() - tk) / 1000).toFixed(1) + ' s');
    if (DEBUG || flag('--why')) for (const s of alive()) log('   ' + s.name + ' view: ' + JSON.stringify(await ev(s, () => { const d = Net.debug(); return { seats: d.seats, online: d.online, ghosts: d.ghosts, referee: d.referee, rank: d.myRank, names: Net.state.players.map(p => p.id + '=' + p.name) }; })));
    if (R !== C) {
      const cont = await waitFor('ghost C still botted after takeover', async () => (await netlog(others[0])).slice(rLen).some(a => a.k === 'bot' && a.f === C.me && a.p !== R.me) || DONE(await ev(others[0], () => Net.state)), 20000, 300)
        .then(() => (Date.now() - tk2) / 1000, () => -1);
      check(cont >= 0 && cont < 15, 'existing ghost keeps being botted through the takeover', cont < 0 ? 'no bot for C within 20 s' : 'next bot move for C ' + cont.toFixed(1) + ' s after the new referee started');   // C may already have moved in the step that was waiting for the closed referee
    }
    const botR = await waitFor('bot plays for the closed referee', async () => (await netlog(others[0])).slice(rLen).some(a => a.k === 'bot' && a.f === R.me) || DONE(await ev(others[0], () => Net.state)), 90000, 300)
      .then(async () => { const hit = (await netlog(others[0])).slice(rLen).some(a => a.k === 'bot' && a.f === R.me); return hit ? (Date.now() - tk) / 1000 : null; }, () => -1);
    check(botR === null || botR >= 15, 'the departed referee is botted too (only after ~20 s)', botR === null ? 'game ended first' : botR < 0 ? 'never' : 'first bot move ' + botR.toFixed(1) + ' s after they left');

    /* 9. (live) C comes back on the same phone: resumes its seat, bots stop playing for it */
    if (LIVE && R !== C) {
      await newPage(C); C.alive = true;
      const tb = Date.now();
      await C.page.goto(url('room=' + code)); await ready(C);
      await waitFor('C resumed', () => ev(C, () => Net.status === 'live' && !!Net.me), 20000);
      const cMe = await ev(C, () => Net.me);
      await ev(C, DRIVER); await ev(C, () => { __E2E.auto = true; });
      check(cMe === C.me, 'closed tab reopened from the link rejoins the same seat', 'in ' + (Date.now() - tb) + ' ms');
      const tpres = Date.now();
      await waitFor('others see C online', async () => (await Promise.all(alive().map(s => ev(s, id => Net.online.has(id) && !Net.ghosts.has(id), C.me)))).every(Boolean), 15000);
      log('     others see C online again ' + (Date.now() - tpres) + ' ms after C resumed');
      await sleep(1000);
      const backLen = (await netlog(B)).length;
      await sleep(8000);
      const late = (await netlog(B)).slice(backLen).filter(a => a.k === 'bot' && a.f === C.me);
      check(late.length === 0, 'no bot moves for C once C is back', late.length + ' late bot moves');
    }

    /* 10. the game finishes */
    const tf = Date.now();
    await waitFor('game over everywhere', async () => (await Promise.all(alive().map(s => ev(s, () => Net.state)))).every(DONE), GAME_TIMEOUT * 1000, 500);
    check(true, 'game finished', 'after ' + ((Date.now() - tf) / 1000).toFixed(1) + ' s more');
    await sleep(LIVE ? 2500 : 800);

    /* 11. a late spectator replays the whole log */
    const spec = { name: 'Spectator', ctx: LIVE ? await browser.newContext() : shared, rec: { sent: [], recv: {}, hashes: {} }, alive: true };
    await newPage(spec);
    const tsp = Date.now();
    await spec.page.goto(url('room=' + code)); await ready(spec);
    await waitFor('spectator synced', () => ev(spec, () => Net.status === 'live' && Net.seq > 0), 20000);
    const specInfo = await ev(spec, () => ({ me: Net.me, seq: Net.seq }));
    check(specInfo.me === null, 'spectator replay (no identity -> watch only)', 'replayed ' + specInfo.seq + ' actions in ' + (Date.now() - tsp) + ' ms');
    const late = await ev(spec, c => Net.joinRoom(c, 'Late').then(() => ({ ok: true, me: Net.me }), e => ({ ok: false, code: e.code, msg: e.message, me: Net.me })), code);
    check(!late.ok && late.me === null, 'joining a started game is refused cleanly', late.ok ? 'was accepted' : late.code + ': ' + late.msg);

    /* 12. divergence */
    await sleep(LIVE ? 2000 : 600);
    const finals = [];
    for (const s of [...alive(), spec]) finals.push({ name: s.name, d: await ev(s, () => Net.debug()), done: await ev(s, () => Net.state) });
    for (const s of alive()) await harvest(s);
    const fh = new Set(finals.map(f => f.d.stateHash)), lh = new Set(finals.map(f => f.d.logHash)), sq = new Set(finals.map(f => f.d.seq));
    check(fh.size === 1 && lh.size === 1 && sq.size === 1, 'final states identical on every page', finals.map(f => f.name + ' #' + f.d.seq + ' ' + f.d.stateHash).join(' | '));
    const contiguous = (await netlog(spec)).every((a, i) => a.seq === i + 1);
    check(contiguous, 'log is contiguous 1..N with no duplicate seq');
    const bySeq = {};
    for (const s of P.concat(spec)) for (const k in s.rec.hashes) (bySeq[k] = bySeq[k] || new Set()).add(s.rec.hashes[k]);
    const common = Object.keys(bySeq), diverged = common.filter(k => bySeq[k].size > 1);
    /* independent replay on the spectator: same final hash, and how many referee posts the engine ignored */
    const rp = await ev(spec, () => {
      const strip = s => { const c = Object.assign({}, s); delete c.lastError; return Net.hash(c); };
      let st = Engine.lobby({ code: Net.room, seed: Net.seed, room: Net.roomId }); const ignored = []; let total = 0, timeouts = 0;
      for (const a of Net.log) {
        if (a.dup != null) continue;
        const p = Object.assign({}, a.payload); delete p._n;
        const next = Engine.apply(st, { seq: a.seq, player: a.player, kind: a.kind, payload: p, entropy: a.entropy, at: a.at }) || st;
        if (a.kind === 'bot' || a.kind === 'timeout') { total++; if (a.kind === 'timeout') timeouts++; if (strip(next) === strip(st)) ignored.push('#' + a.seq + ' ' + a.kind + (a.payload.for ? ' for ' + a.payload.for : '')); }
        st = next;
      }
      return { total, timeouts, ignored, hash: Net.hash(st), live: Net.hash(Net.state) };
    });
    check(rp.hash === rp.live, 'independent full replay reproduces the live state', rp.hash);
    check(rp.ignored.length <= Math.max(2, rp.total * 0.15), 'referee posts are not spammy', rp.total + ' system posts (' + rp.timeouts + ' timeouts, ' + (rp.total - rp.timeouts) + ' bot moves), ' + rp.ignored.length + ' ignored by the engine' + (rp.ignored.length ? ': ' + rp.ignored.slice(0, 6).join(', ') : ''));
    check(diverged.length === 0, 'no divergence at any intermediate seq', common.length + ' seqs compared' + (diverged.length ? ', diverged at ' + diverged.slice(0, 5).join(',') : ''));
    check(finals.every(f => DONE(f.done)), 'every page shows the finished game');

    /* 13. latency */
    const sent = P.flatMap(s => s.rec.sent.map(x => Object.assign({ from: s }, x)));
    const ack = sent.map(x => x.ack).sort((a, b) => a - b), apply = sent.map(x => x.t1 - x.t0).sort((a, b) => a - b);
    const cross = [];
    for (const x of sent) for (const s of P) if (s !== x.from && s.rec.recv[x.seq]) cross.push(s.rec.recv[x.seq] - x.t0);
    cross.sort((a, b) => a - b);
    const q = (arr, p) => arr.length ? arr[Math.min(arr.length - 1, Math.floor(arr.length * p))] : null;
    results.latency = { sends: sent.length, ackP50: q(ack, 0.5), ackP90: q(ack, 0.9), ackMax: q(ack, 1), selfApplyP50: q(apply, 0.5), otherPhonesP50: q(cross, 0.5), otherPhonesP90: q(cross, 0.9), otherPhonesMax: q(cross, 1) };
    log('latency (ms): send->server ack p50 ' + results.latency.ackP50 + ' p90 ' + results.latency.ackP90 + ' max ' + results.latency.ackMax +
      ' | send->visible on other phones p50 ' + results.latency.otherPhonesP50 + ' p90 ' + results.latency.otherPhonesP90 + ' max ' + results.latency.otherPhonesMax + ' (' + sent.length + ' sends)');
    const errs = P.concat(spec).flatMap(s => (s.rec.errors || []).map(e => s.name + ': ' + e));
    if (errs.length) log('net errors reported (informational):', errs.slice(0, 8).join(' | '));
    check(pageErrors.length === 0, 'no uncaught page errors', pageErrors.slice(0, 3).join(' | '));
    results.room = code; results.finalSeq = finals[0].d.seq; results.stats = finals.map(f => ({ name: f.name, sends: f.d.sends, retries: f.d.retries, fetches: f.d.fetches, resubscribes: f.d.resubscribes, refereePosts: f.d.refereePosts, dups: f.d.duplicatesIgnored }));
  } catch (e) {
    check(false, 'scenario', e.message);
    for (const s of alive()) { try { log(s.name, JSON.stringify(await ev(s, () => Net.debug()))); } catch (_) {} }
  } finally {
    await browser.close().catch(() => {});
    srv.close();
  }
  results.seconds = Math.round((Date.now() - T0) / 1000);
  log(results.failures.length ? 'E2E FAILED: ' + results.failures.length + ' failure(s)' : 'E2E PASSED (' + results.checks.length + ' checks, ' + results.seconds + ' s)');
  if (flag('--json')) console.log(JSON.stringify(results, null, 1));
  process.exit(results.failures.length ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(2); });
