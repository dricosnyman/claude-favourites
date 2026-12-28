/* refreshes page 0 in the middle of every step type (after a partial selection) and in the middle of every beat, and checks that it lands */
const { S, sleep, table, info, DRIVER } = require('./lib.js'), fs = require('fs');
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; };
(async () => {
  const dir = S + '/shots/' + opt('out', 'resil'); fs.mkdirSync(dir, { recursive: true });
  const G = await table({ n: +opt('n', 3), ui: [0], dsf: 1.5, start: { pace: 'relaxed', forfeits: true, timetable: opt('ch', 'duel,wager,beast').split(','), challenges: opt('ch', 'duel,wager,beast').split(',').length, ...(opt('villain') ? { villain: opt('villain') } : {}) }, delay: [2500, 4500] });
  const p = G.pages[0], done = {}, res = []; await p.evaluate(() => { __D.on = false; }); const t0 = Date.now(); console.log('url', p.url());
  const boot = async () => { await p.waitForFunction(() => window.MC_READY); await p.evaluate(() => { try { Audio.set({ mute: true }); } catch (e) {} }); await p.evaluate(DRIVER, { mode: 'ui' }); await p.evaluate(() => { __D.on = false; }); };
  while (Date.now() - t0 < +opt('max', 800) * 1000) {
    const i = await info(p).catch(() => null); if (!i) { await sleep(150); continue; } if (i.phase === 'over' && !i.playing) break;
    const key = i.playing ? (i.beat ? 'beat:' + i.beat : null) : i.type && !i.locked ? (i.watching ? 'watch:' : '') + i.type + (i.ch && !['brief', 'tweak'].includes(i.type) ? ':' + i.ch : '') : null;
    if (key && !done[key] && (i.playing || i.open > 200)) {
      done[key] = 1;
      if (!i.playing && !i.watching) { await p.evaluate(() => { const vis = e => e.offsetParent && !e.disabled; const x = [...document.querySelectorAll('.tb .st :is(.rc,.sc,.ams,.door,.du-r,.pl,.igc,.tg,.wt-t,.sp-b)')].filter(vis); if (x.length) x[Math.min(1, x.length - 1)].click(); }); await sleep(250); }
      const before = await p.evaluate(() => ({ step: Net.state.step && Net.state.step.id, sel: JSON.stringify(UI.Table.sel), glow: null })); const n0 = G.errors.length; const r0 = Date.now(); await p.reload(); await boot();
      let ok = false, st = null; for (let k = 0; k < 60; k++) { st = await p.evaluate(() => { const T = UI.Table; return T.el && T.v ? { step: Net.state.step && Net.state.step.id, sel: JSON.stringify(T.sel), playing: !!T.playing, ctl: !!T.ctl, watching: !!(T.ctl && T.ctl.watching), type: T.v.step && T.v.step.type, act: (document.querySelector('.tb-act') || {}).textContent } : null; }).catch(() => null); if (st && (st.ctl || st.playing)) { ok = true; break; } await sleep(100); }
      const same = st && st.step === before.step; await sleep(500); await p.screenshot({ path: `${dir}/${String(res.length).padStart(2, '0')}_${key.replace(/:/g, '-')}.png` });
      const line = `${ok ? 'ok  ' : 'FAIL'} ${key.padEnd(18)} back in ${Date.now() - r0} ms, same step ${same}, selection ${i.playing || i.watching || !same ? '-' : before.sel === st.sel ? 'kept ' + st.sel.slice(0, 60) : 'LOST ' + before.sel + ' → ' + st.sel}${G.errors.length > n0 ? ' ERR ' + G.errors[n0].slice(0, 300) : ''}`; console.log(line); res.push(line);
    }
    await p.evaluate(() => { __D.on = true; }); await sleep(i.playing ? 100 : 160); if (!done['x' + 1]) await p.evaluate(() => { __D.lag = 1200; });
    const j = await info(p).catch(() => null); if (j && !j.playing) { const kk = j.type; void kk; }
  }
  console.log('finished', JSON.stringify(await info(p)), 'errors', G.errors.length, G.errors.slice(0, 5).join('\n')); await G.b.close(); G.srv.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
