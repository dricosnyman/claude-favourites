#!/usr/bin/env node
// Headless playtest for Karoo Nights.
// node karoo/tools/smoke.js --html <file> [--secs 40] [--shots dir] [--landscape] [--stage pretoria] [--hero riaan] [--god] [--fast 1] [--still] [--from 540] [--nshots 6]
//   --from   jump the run clock to this many seconds after starting (late-game / boss visuals)
//   --ui     drive from the title screen instead of calling Run.start (just takes screenshots of the menus first)
//   --still  do not steer (hero stands still) — good for testing pressure
const path = require('path'), fs = require('fs');
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/node22/lib/node_modules/playwright'); }
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; }, has = n => args.includes(n);
const html = path.resolve(opt('--html', path.join(__dirname, '..', 'index.html')));
const secs = +opt('--secs', 40), shots = opt('--shots', null), land = has('--landscape');
const from = +opt('--from', 0), nshotsOpt = +opt('--nshots', 6);
const stage = opt('--stage', 'pretoria'), hero = opt('--hero', 'riaan'), fast = +opt('--fast', 1);
if (shots) fs.mkdirSync(shots, { recursive: true });
(async () => {
  const browser = await pw.chromium.launch();
  const ctx = await browser.newContext({ viewport: land ? { width: 915, height: 412 } : { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + (e.stack || e.message).split('\n').slice(0, 4).join(' | ')));
  page.on('console', m => { if (m.type() === 'error') errs.push('console.error: ' + m.text().slice(0, 400)); });
  await page.addInitScript(o => { window.KN_TEST = o; }, { autopick: true, god: has('--god'), fast });
  await page.goto('file://' + html);
  try { await page.waitForFunction(() => window.KN_READY, null, { timeout: 15000 }); } catch (e) { errs.push('never set KN_READY'); }
  await page.waitForTimeout(800);
  if (shots) await page.screenshot({ path: path.join(shots, '00_title.png') });
  const t0 = Date.now();
  await page.evaluate(f => { window.__from = f; }, from);
  const started = await page.evaluate(([s, h, still]) => {
    try { Run.start(s, h, {}); if (window.__from) G.time = window.__from; } catch (e) { return 'Run.start threw: ' + e.message; }
    window.__frames = 0; (function f() { window.__frames++; requestAnimationFrame(f); })();
    let a = 0;
    window.__steer = setInterval(() => {
      if (still) return; a += 0.06;
      const r = 0.6 + 0.4 * Math.sin(a * 0.37);
      Input.vec.x = Math.cos(a) * r; Input.vec.y = Math.sin(a * 1.3) * r;
      if (Math.random() < 0.01) Input.dashPressed = true;
    }, 100);
    return 'ok';
  }, [stage, hero, has('--still')]);
  if (started !== 'ok') errs.push(started);
  const nShots = shots ? nshotsOpt : 0; let shotI = 1, lastF = 0, lastT = Date.now();
  const log = [];
  while ((Date.now() - t0) / 1000 < secs) {
    await page.waitForTimeout(2000);
    const s = await page.evaluate(() => ({
      mode: G.mode, time: +(G.time || 0).toFixed(1), lvl: G.P && G.P.level, hp: G.P && Math.round(G.P.hp), en: G.enemies.length, sh: G.shots.length,
      fs: G.foeShots.length, pk: G.pickups.length, pr: G.props.length, pt: G.parts.length, tx: G.texts.length, kills: G.run && G.run.kills, gold: G.run && G.run.gold,
      wpn: G.P && G.P.weapons.map(w => w.id + w.lv).join(','), frames: window.__frames
    })).catch(e => ({ err: e.message }));
    const now = Date.now(); s.fps = Math.round((s.frames - lastF) / ((now - lastT) / 1000)); lastF = s.frames; lastT = now; delete s.frames;
    log.push(s); console.log(JSON.stringify(s));
    if (shots && shotI <= nShots && (Date.now() - t0) / 1000 >= shotI * secs / (nShots + 1)) { await page.screenshot({ path: path.join(shots, String(shotI).padStart(2, '0') + '_t' + Math.round(s.time) + '.png') }); shotI++; }
    if (s.mode === 'dead' || s.mode === 'win') break;
  }
  if (shots) await page.screenshot({ path: path.join(shots, '99_end.png') });
  console.log(errs.length ? 'ERRORS (' + errs.length + '):\n' + [...new Set(errs)].slice(0, 25).join('\n') : 'NO ERRORS');
  await browser.close();
  process.exit(errs.length ? 1 : 0);
})();
