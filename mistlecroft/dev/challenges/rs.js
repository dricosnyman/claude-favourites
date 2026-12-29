/* node rs.js --ch wager [--n 3]: page 0 (touch) is refreshed once in the middle of every kind of step and beat; page 1 never acts, so every step runs out its clock */
const { S, sleep, table, info, DRIVER } = require('./lib.js'), fs = require('fs');
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; };
(async () => {
  const ch = opt('ch'), n = +opt('n', 3), dir = S + '/shots/rs_' + ch; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const G = await table({ n, ui: [0], dsf: 1.2, delay: [100, 500], lag: 500, start: { length: 'short', timetable: [ch], challenges: ch.split(','), k: Object.assign({}, JSON.parse(opt('k', '{}'))) } });
  const p = G.pages[0], done = {}, res = []; const t0 = Date.now(); let absent = false, out = new Set();
  const boot = async () => { await p.waitForFunction(() => window.MC_READY); await p.evaluate(() => { try { Audio.set({ mute: true }); } catch (e) {} }); await p.evaluate(DRIVER, { mode: 'ui', delay: [100, 500], lag: 900 }); };
  while (Date.now() - t0 < +opt('max', 170) * 1000) {
    const i = await info(p).catch(() => null); if (!i) { await sleep(100); continue; }
    if (i.phase === 'challenge' && !absent && i.type !== 'brief') { absent = true; await G.pages[1].evaluate(() => { __D.on = false; }); }
    if (i.phase !== 'challenge' && res.length && !i.playing) break;
    const key = i.phase !== 'challenge' ? null : i.playing ? (i.beat ? 'beat-' + i.beat : null) : i.type && i.type !== 'brief' ? (i.locked ? 'locked-' : '') + i.type : null;
    if (key && !done[key]) { done[key] = 1; await sleep(700); const sel0 = await p.evaluate(() => JSON.stringify(UI.Table.sel)), st0 = i.step, r0 = Date.now(); await p.reload(); await boot(); let ok = false; for (let q = 0; q < 50 && !ok; q++) { ok = await p.evaluate(() => { const T = UI.Table; return !!(T.el && T.v && T.v.phase); }).catch(() => false); if (!ok) await sleep(80); }
      await sleep(450); const st = await p.evaluate(() => ({ sel: JSON.stringify(UI.Table.sel), step: Net.state.step && Net.state.step.id, board: !!document.querySelector('.tb-stage [data-at]') })); await p.screenshot({ path: `${dir}/${String(res.length).padStart(2, '0')}_${key}.png` }).catch(() => {});
      res.push(`${ok ? 'ok' : 'FAIL'} ${key} ${Date.now() - r0}ms step ${st.step === st0 ? 'same' : 'moved'} board ${st.board} sel ${sel0 === st.sel ? 'kept' : sel0 + ' -> ' + st.sel}`); }
    await sleep(80);
  }
  console.log(res.join('\n')); const st = await Promise.all(G.pages.map(q => q.evaluate(() => ({ ph: Net.state.phase, stuck: __D.stuck, err: Net.state.lastError })))); console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', JSON.stringify(st)); console.log('errors', G.errors.length, [...new Set(G.errors)].slice(0, 5).join('\n')); await G.b.close(); G.srv.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
