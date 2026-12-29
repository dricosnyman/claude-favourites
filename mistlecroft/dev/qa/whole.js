/* node dev/qa/whole.js --n 4 [--live] [--length long|standard|short] [--vp 412x915] [--calm] [--refresh] [--drop] [--dist dir] [--out name]
   One whole evening from the lobby to the Cup. Page 0 plays the challenges by touch (and the rest through the engine), the others
   are bots. Local mode by default (one browser, tabs share the pretend server). --live uses the real servers with one browser
   context per player, as separate phones would: it creates ONE room in the real database and nothing else.
   --refresh reloads page 1 once in every phase; --drop closes the last player's page for 45 s in the second challenge and reopens it.
   At the end every page must show the same finished game. Prints one line per phase change and a summary; exit code 1 on a failure. */
const path = require('path'), fs = require('fs'), L = require('../challenges/lib.js'), { sleep, serve, DRIVER, NAMES } = L, { execFileSync } = require('child_process');
const A = process.argv.slice(2), flag = n => A.includes('--' + n), opt = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; };
const AV = ['fox+beret', 'owl+none', 'cat+none', 'toad+none', 'hare+none', 'moth+none'];
(async () => {
  const n = +opt('n', 4), live = flag('live'), root = path.join(__dirname, '..', '..'), out = opt('out', (live ? 'live' : 'local') + n), dir = path.join(L.S, 'qa', out); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  let dist = opt('dist'); if (!dist) { dist = path.join(L.S, 'qa', 'dist'); execFileSync(process.execPath, [path.join(root, 'tools', 'build.js'), '--out', dist, '--art', path.join(root, 'art')], { stdio: 'pipe' }); }
  const srv = await serve(dist), url = 'http://localhost:' + srv.address().port + '/' + (live ? '' : '?local=1'), t0 = Date.now(), log = (...a) => console.log('[' + ((Date.now() - t0) / 1000).toFixed(0).padStart(4) + 's]', ...a);
  const pw = (() => { for (const m of [process.env.PLAYWRIGHT, 'playwright', '/opt/node22/lib/node_modules/playwright'].filter(Boolean)) { try { return require(m); } catch (e) {} } })();
  const b = await pw.chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'], proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: '127.0.0.1,localhost' } : undefined });
  const [w, h] = opt('vp', '412x915').split('x').map(Number), ctxOpt = { viewport: { width: w, height: h }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true, reducedMotion: flag('calm') ? 'reduce' : 'no-preference' };
  const shared = live ? null : await b.newContext(ctxOpt), errors = [], pages = [], ctxs = [], fails = []; let code = null;
  const hook = (p, i) => { p.on('pageerror', e => errors.push(NAMES[i] + ' pageerror ' + (e.stack || e).slice(0, 400))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|\[thrown\]/.test(m.text())) errors.push(NAMES[i] + ' console ' + m.text().slice(0, 400)); }); };
  const boot = async (p, i) => { await p.waitForFunction(() => window.MC_READY, null, { timeout: 60000 }); await p.evaluate(() => { try { Audio.set({ mute: true }); } catch (e) {} }); };
  const drive = (p, i) => p.evaluate(DRIVER, { mode: i === 0 ? 'ui' : 'bot', delay: [300, 1400], lag: i === 0 ? 700 : 0 });
  for (let i = 0; i < n; i++) { const ctx = shared || await b.newContext(ctxOpt); ctxs.push(ctx); const p = await ctx.newPage(); hook(p, i); await p.goto(url); await boot(p, i);
    if (!i) { await p.evaluate(([nm, a]) => Net.createRoom(nm, { avatar: a }), [NAMES[0], AV[0]]); code = await p.evaluate(() => Net.room); log('room', code, live ? '(REAL database)' : '(local)'); } else await p.evaluate(([c, nm, a]) => Net.joinRoom(c, nm, { avatar: a }), [code, NAMES[i], AV[i]]); pages.push(p); }
  await sleep(800); for (const p of pages) await p.evaluate(() => { UI.go('lobby'); });
  await pages[0].waitForFunction(k => Net.state && Net.state.players.length === k, n, { timeout: 30000 });
  for (let i = 0; i < n; i++) await drive(pages[i], i);
  await pages[0].evaluate(s => Net.send('start', { options: s }), { length: opt('length', 'long'), pace: 'normal' });
  const info = p => p.evaluate(() => { const s = Net.state, T = UI.Table, v = T && T.v; return s && s.g ? { phase: s.phase, ci: s.g.ci, ch: s.g.ch && s.g.ch.id, seq: s.seq, fin: s.g.fin && s.g.fin.toll, stuck: window.__D && __D.stuck.length, own: v && v.ch ? !!(UI.challenges[v.ch.id] && UI.challenges[v.ch.id].mount) : null } : { phase: s && s.phase }; }).catch(() => null);
  let last = '', lastChange = Date.now(), refreshed = {}, dropped = 0, back = 0, seen = {}, keep = '{}'; const maxMin = +opt('max', 25);
  while (Date.now() - t0 < maxMin * 60000) {
    const i = await info(pages[0]); if (!i) { await sleep(300); continue; } const key = i.phase + (i.ch ? ':' + i.ch : '') + (i.fin ? ':toll' + i.fin : '');
    if (key !== last) { last = key; lastChange = Date.now(); log(key, 'seq', i.seq); if (i.ch) seen[i.ch] = i.own;
      if (flag('shots') && i.phase !== 'lobby') { await sleep(2500); await pages[0].screenshot({ path: path.join(dir, String(Object.keys(refreshed).length + i.seq).padStart(4, '0') + '_' + key.replace(/\W/g, '_') + '.png') }).catch(() => {}); } }
    if (flag('refresh') && n > 1 && !refreshed[i.phase] && Date.now() - lastChange > 4000 && i.phase !== 'lobby') { refreshed[i.phase] = 1; await pages[1].reload(); await boot(pages[1], 1); await drive(pages[1], 1); log('  reloaded', NAMES[1], 'in', key); }
    if (flag('drop') && n > 2 && !dropped && i.phase === 'challenge' && i.ci === 1) { dropped = Date.now(); keep = await pages[n - 1].evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(sessionStorage).map(q => [q, sessionStorage.getItem(q)])))); await pages[n - 1].close(); log('  ' + NAMES[n - 1], 'closed the page'); }
    if (dropped && !back && Date.now() - dropped > 45000) { back = 1; const p = await ctxs[n - 1].newPage(); hook(p, n - 1); await p.addInitScript(k2 => { try { const o = JSON.parse(k2); for (const q in o) if (sessionStorage.getItem(q) == null) sessionStorage.setItem(q, o[q]); } catch (e) {} }, keep);   /* a phone keeps its tab's memory when the page is reopened; local mode keeps the player's identity there */ await p.goto(url + (live ? '?' : '&') + 'room=' + code); await boot(p, n - 1); await drive(p, n - 1); pages[n - 1] = p; log('  ' + NAMES[n - 1], 'came back'); }
    if (i.phase === 'over') break; if (Date.now() - lastChange > 240000) { fails.push('no progress for 4 minutes in ' + key); break; } await sleep(400);
  }
  await sleep(live ? 9000 : 6000);
  const ends = await Promise.all(pages.map(p => p.evaluate(() => { const s = Net.state, en = document.querySelector('.en'); return { phase: s.phase, seq: s.seq, winner: s.winner, glow: s.g ? s.g.order.map(q => s.g.P[q].glow).join(',') : '', act: en && en.dataset.act, stuck: window.__D ? __D.stuck : [], err: s.lastError && s.lastError.message }; }).catch(e => ({ phase: 'dead ' + e.message.slice(0, 80) }))));
  const sig = e => [e.phase, e.seq, e.winner, e.glow].join('|'); if (ends.some(e => e.phase !== 'over')) fails.push('not every page reached the end: ' + ends.map(e => e.phase).join(',')); if (ends.some(e => e.phase === 'over' && !e.act)) fails.push('a page has no ending on screen: ' + ends.map(e => e.act || 'none').join(',')); if (new Set(ends.map(sig)).size > 1) fails.push('pages disagree: ' + ends.map(sig).join('  ||  '));
  const stuck = [].concat(...ends.map(e => e.stuck || [])); if (stuck.length) fails.push('stuck: ' + JSON.stringify(stuck).slice(0, 1200)); if (errors.length) fails.push(errors.length + ' console errors');
  await pages[0].screenshot({ path: path.join(dir, 'end.png') }).catch(() => {});
  log('SUMMARY', JSON.stringify({ mode: live ? 'live' : 'local', room: code, players: n, length: opt('length', 'long'), vp: w + 'x' + h, minutes: +((Date.now() - t0) / 60000).toFixed(1), actions: ends[0].seq, winner: ends[0].winner, glow: ends[0].glow, ending: ends.map(e => e.act).join(','), challenges: seen }));
  if (errors.length) console.log('errors:\n' + [...new Set(errors.map(e => e.slice(0, 300)))].slice(0, 8).join('\n'));
  console.log(fails.length ? 'FAILED: ' + fails.join(' | ') : 'PASSED'); await b.close(); srv.close(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
