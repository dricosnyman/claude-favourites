/* open a browser on any moment of an evening that was played in Node (see gen.js): quick to reach the finale */
/* MC_OUT = a scratch folder that holds dist/ (node tools/build.js --out $MC_OUT/dist --art art); shots/ and film/ are written there */
const L = require('../screens/lib.js'), S = process.env.MC_OUT || require('path').join(require('os').tmpdir(), 'mc-finale'), { gen, rowsFor, E } = require('./gen.js'), { sleep, serve, launch, DRIVER, info, NAMES } = L, fs = require('fs');
/** o: {n, seed, start, stop, policy, act, pages:[idx…] or 'all', ui:[idx], ago, vp, dsf, calm, delay, drive:false} */
async function open(o) {
  const G = o.G || gen(Object.assign({ code: 'ZZZZ' }, o)), srv = await serve(o.dist || process.env.DIST || S + '/dist'), url = 'http://127.0.0.1:' + srv.address().port + '/?local=1&room=ZZZZ', { b, ctx } = await launch(o), errors = [], pages = [], idx = o.pages === 'all' || !o.pages ? G.pids.map((_, i) => i) : o.pages;
  const hook = (p, i) => { p.on('pageerror', e => errors.push(NAMES[i] + ' pageerror ' + (e.stack || e).slice(0, 700))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(NAMES[i] + ' console ' + m.text().slice(0, 700)); }); };
  const seedp = await ctx.newPage(); await seedp.route('**/*', r => r.fulfill({ contentType: 'text/html', body: '<title>s</title>' })); await seedp.goto(url);
  const rows = rowsFor(G, o.ago == null ? 0 : o.ago); await seedp.evaluate(([room, rows, calm]) => { const K = 'mc.local.'; localStorage.clear(); localStorage.setItem(K + 'rooms', JSON.stringify([{ id: room.id, code: room.code, seed: room.seed, created_at: new Date().toISOString() }])); rows.forEach(r => localStorage.setItem(K + 'r.' + room.id + '.' + r.seq, JSON.stringify(r))); localStorage.setItem(K + 'n.' + room.id, JSON.stringify(rows.length)); if (calm) localStorage.setItem('mc.calm', 'true'); }, [G.room, rows, !!o.calm]); await seedp.close();
  for (const i of idx) { const p = await ctx.newPage(); hook(p, i); p.seat = i; await p.addInitScript(([c, pid]) => { sessionStorage.setItem('mc.net.id.' + c, pid); if (!sessionStorage.getItem('mc.net.last')) sessionStorage.setItem('mc.net.last', JSON.stringify({ code: c, name: '', backend: 'local', at: Date.now() })); }, ['ZZZZ', G.pids[i]]); pages.push(p); }
  const boot = async p => { await p.waitForFunction(() => window.MC_READY); await p.evaluate(() => { try { Audio.set({ mute: true }); } catch (e) {} }); if (o.drive !== false) await p.evaluate(DRIVER, { mode: (o.ui || []).includes(p.seat) ? 'ui' : 'bot', delay: o.delay || [600, 1800], lag: o.lag || 0 }); };
  for (const p of pages) { await p.goto(url); await boot(p); }
  if (!o.lobby) await pages[0].waitForFunction(() => UI.Table && UI.Table.v && UI.Table.el, null, { timeout: 30000 });
  return { G, srv, b, ctx, pages, errors, url, boot, close: async () => { await b.close(); srv.close(); } };
}
const until = async (p, f, ms, arg) => { const t = Date.now(); while (Date.now() - t < (ms || 60000)) { const r = await p.evaluate(f, arg).catch(() => null); if (r) return r; await sleep(40); } throw new Error('never: ' + String(f).slice(0, 200)); };
/** contact sheet from a cdp screencast: film(p, ms, everyMs, outName) */
async function film(ctx, p, dur, every, out, o) {
  o = o || {}; const { execFileSync } = require('child_process'), dir = S + '/film/' + out; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const cdp = await ctx.newCDPSession(p), fr = []; cdp.on('Page.screencastFrame', async e => { fr.push([Date.now(), e.data]); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); });
  const s0 = Date.now(); await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 86, everyNthFrame: 1 }); await sleep(dur); await cdp.send('Page.stopScreencast'); await cdp.detach().catch(() => {});
  const pick = []; for (let t = s0 + 60; t < s0 + dur; t += every) { let b = null; for (const f of fr) if (f[0] <= t) b = f; if (b) pick.push([t - s0, b[1]]); }
  const files = pick.map(([t, d], i) => { const fn = `${dir}/${String(i).padStart(3, '0')}_${t}.jpg`; fs.writeFileSync(fn, Buffer.from(d, 'base64')); return fn; });
  if (files.length) execFileSync('python3', ['-I', __dirname + '/sheet.py', `${S}/film/${out}.jpg`, String(o.cols || 6), String(o.h || 640), ...files]);
  return { fps: (fr.length / dur * 1000).toFixed(1), n: files.length };
}
/* the gen stop conditions */
const at = { commit: n => S => S.phase === 'finale' && S.step.type === 'commit' && S.g.fin.toll === (n || 1), tweak: n => S => S.phase === 'finale' && S.step.type === 'tweak' && S.g.fin.toll === (n || 1), over: () => S => S.phase === 'over', last: () => S => false };
for (const d of ['shots', 'film']) fs.mkdirSync(S + '/' + d, { recursive: true });
module.exports = { ...L, S, open, until, film, at, gen, E, fs };
