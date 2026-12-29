/* node dev/qa/practice.js [--n 3] [--length short] [--vp 412x915] [--dist dir] [--wait 45] [--calm]
   Practice mode from the front page to the end: taps through the gatehouse and the setup screen, closes every coach tip, plays,
   refreshes once, goes offline once. With --wait s it leaves the first choice alone for s seconds instead and checks that nobody moves on. */
const { S, sleep, serve, launch, DRIVER } = require('../challenges/lib.js'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; }, n = +opt('n', 3), length = opt('length', 'short'), wait = +opt('wait', 0), vp = opt('vp', '412x915');
(async () => {
  let dist = opt('dist'); if (!dist) { dist = path.join(S, 'qa', 'dist'); const root = path.join(__dirname, '..', '..'); execFileSync(process.execPath, [path.join(root, 'tools', 'build.js'), '--out', dist, '--art', path.join(root, 'art')]); }
  const dir = path.join(S, 'practice-' + n + '-' + vp + (wait ? '-wait' : '')); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const srv = await serve(dist), url = 'http://127.0.0.1:' + srv.address().port + '/', { b, ctx } = await launch({ vp, dsf: 1.6, calm: A.includes('--calm') }), t0 = Date.now(), errors = [], calls = [], fails = [], tips = [];
  const log = (...a) => console.log('[' + ((Date.now() - t0) / 1000).toFixed(1).padStart(6) + 's]', ...a), ok = (c, m, x) => { log(c ? 'PASS' : 'FAIL', m, x == null ? '' : '(' + x + ')'); if (!c) fails.push(m); };
  const p = await ctx.newPage(); let k = 0; const shot = async nm => p.screenshot({ path: path.join(dir, String(++k).padStart(2, '0') + '_' + nm + '.png') }).catch(() => {});
  p.on('pageerror', e => errors.push('pageerror ' + (e.stack || e).slice(0, 400))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push('console ' + m.text().slice(0, 400)); });
  p.on('request', r => { if (/supabase\.co/.test(r.url())) calls.push(r.url()); }); p.on('websocket', w => { if (/supabase\.co/.test(w.url())) calls.push(w.url()); });
  const ready = () => p.waitForFunction(() => window.MC_READY), tapOn = async sel => { await p.locator(sel).first().waitFor({ state: 'visible', timeout: 15000 }); await sleep(900); await p.locator(sel).first().tap(); };
  await p.goto(url); await ready(); await sleep(1500); await p.locator('.screen').tap(); await tapOn('.input'); await p.fill('.input', 'Sam'); await tapOn('text=Continue'); await tapOn('text=Enter the Academy');
  await p.locator('.gh-prac').waitFor(); await sleep(1500); await shot('gatehouse'); await p.locator('.gh-prac').scrollIntoViewIfNeeded(); await p.locator('.gh-prac').tap(); await p.waitForURL(/practice=1/); await ready();
  await p.locator('[data-act=begin]').waitFor(); await p.locator('.seg button', { hasText: ['', 'One', 'Two', 'Three'][n] }).tap(); await p.locator('.seg button', { hasText: { short: 'Quick', standard: 'Medium', long: 'Full' }[length] }).tap(); await sleep(1200); await shot('setup'); await tapOn('[data-act=begin]');
  await p.waitForFunction(() => Net.state && Net.state.g, null, { timeout: 15000 }); log('started', await p.evaluate(() => JSON.stringify(Net.state.players.map(q => q.name + ':' + q.avatar))));
  const st = () => p.evaluate(() => { const s = Net.state, v = Engine.view(s, Net.me); return { phase: s.phase, step: s.step && s.step.id, type: s.step && s.step.type, done: s.step ? Object.keys(s.step.done).length : 0, mine: !!(v.choices && v.choices.done), seq: s.seq, ghosts: Net.ghosts.size, online: Net.online.size, asleep: !!Net.asleep, players: s.players.length, tip: (document.querySelector('.pr-tip') || { dataset: {} }).dataset.tip || null, timeouts: Net.log ? 0 : 0, fuse: !!document.querySelector('.fuse.on') }; });
  if (wait) {
    await p.locator('.pr-tip').waitFor({ timeout: 40000 }); await sleep(700); await shot('tip'); const a = await st(); await sleep(wait * 1000); const z = await st(); await shot('still');
    ok(a.step === z.step && a.phase === z.phase, 'nothing moves on while I think', a.type + ' for ' + wait + ' s'); ok(z.done === n, 'every bot has locked in', z.done + ' of ' + n); ok(!z.mine && !z.asleep && !z.ghosts, 'nobody plays my seat, no ghosts'); ok(!z.fuse, 'no timer is shown');
  } else {
    const drive = () => p.evaluate(DRIVER, { mode: 'ui', delay: [200, 500], lag: 1300 }); await drive(); let last = '', refreshed = 0, offline = 0, lastSeq = 0, seqAt = Date.now(), bad = 0; const maxS = +opt('max', 420);
    const closeTip = async nm => { await p.locator('.pr-tip[data-tip=' + nm + ']').waitFor({ timeout: 25000 }); tips.push(nm); await sleep(600); await shot('tip_' + nm); await p.locator('[data-act=tip]').tap(); await sleep(600); };
    let drafted = 0;
    while (Date.now() - t0 < maxS * 1000) {
      if (!drafted && await p.evaluate(() => { const d = Net.state.phase === 'draft'; if (d) __D.on = false; return d; })) {      // the opening choices by hand: two pages, one tip each
        drafted = 1; await closeTip('draft'); for (let j = 0; j < 2; j++) { await p.locator('.tb .sc:not(.on)').first().tap(); await sleep(350); } await p.locator('.tb .btn.go').tap(); await closeTip('ambition');
        await p.locator('.tb .ams').first().tap(); await sleep(350); await p.locator('.tb .btn.go').tap(); await sleep(400); await p.evaluate(() => { __D.on = true; });
      }
      const i = await st(); if (i.tip && !tips.includes(i.tip)) { await p.evaluate(() => { __D.on = false; }); tips.push(i.tip); await sleep(600); await shot('tip_' + i.tip); await p.locator('[data-act=tip]').tap(); await sleep(450); await p.evaluate(() => { __D.on = true; }); }
      if (i.ghosts || i.asleep || i.online !== n + 1) bad++; const key = i.phase; if (key !== last) { last = key; log(key, 'seq', i.seq); } if (i.seq !== lastSeq) { lastSeq = i.seq; seqAt = Date.now(); }
      if (Date.now() - seqAt > 50000) { fails.push('stuck in ' + i.phase + '/' + i.type); await shot('stuck'); break; }
      if (i.phase === 'corridor' && !refreshed) { refreshed = 1; await p.reload(); await ready(); await p.waitForFunction(() => Net.state && Net.state.g && UI.Table.el, null, { timeout: 15000 }); await drive(); const r = await st(); ok(r.seq >= i.seq && r.players === n + 1, 'a refresh keeps the practice game', 'seq ' + r.seq); }
      if (i.phase === 'challenge' && refreshed && !offline) { offline = 1; await ctx.setOffline(true); log('offline'); setTimeout(() => ctx.setOffline(false).then(() => log('online again')), 20000); }
      if (i.phase === 'over') break; await sleep(150);
    }
    const e = await st(); ok(e.phase === 'over', 'the practice game reaches the end', 'seq ' + e.seq); ok(bad < 6, 'bots are never shown as ghosts or offline', bad + ' samples'); ok(await p.evaluate(() => __D.stuck.length === 0), 'every choice could be made by touch');
    ok(['draft', 'ambition', 'rite', 'brief', 'choose', 'doors', 'workshop', 'satchel', 'commit'].every(t => tips.includes(t)), 'the coach tips appear', tips.join(','));
    ok(await p.evaluate(() => Net.debug().tail.every(x => !/timeout|bot>/.test(x))), 'no timeouts');
    if (e.phase === 'over') { await p.evaluate(() => { __D.on = false; }); await sleep(9000); await shot('end'); await p.evaluate(() => Net.send('rematch', {})); await p.locator('[data-act=begin]').waitFor({ timeout: 15000 }); await sleep(900); await tapOn('[data-act=begin]'); await p.waitForFunction(() => Net.state && Net.state.g && Net.state.phase !== 'over', null, { timeout: 15000 }); ok(true, 'another practice game starts'); }
    await sleep(2500); await p.evaluate(() => { document.querySelectorAll('.scrim').forEach(x => x.click()); UI.practice.leave(false); }); await p.waitForURL(u => !/practice/.test(String(u))); await ready(); ok(await p.evaluate(() => !Net.practice && Net.backend === 'supabase'), 'leaving goes back to the normal game');
  }
  ok(calls.filter(u => !/^$/.test(u)).length === 0, 'nothing is sent to the server', calls.length + ' calls'); ok(!errors.length, 'no errors', errors.length); if (errors.length) console.log([...new Set(errors)].slice(0, 6).join('\n'));
  console.log(fails.length ? 'FAILED: ' + fails.join(' | ') : 'PASSED', dir); await b.close(); srv.close(); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
