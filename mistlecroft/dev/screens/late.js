/* seat 0, three ways to meet the buzzer in the Duel: touched / touched then refreshed / never touched */
const { S, sleep, table, info, DRIVER } = require('./lib.js');
(async () => {
  const G = await table({ n: 3, ui: [0], dsf: 1, start: { length: 'short', timetable: ['duel', 'mirrors', 'market'], challenges: 3, pace: 'brisk' }, delay: [200, 600] });
  const p = G.pages[0], until = async f => { for (;;) { const i = await info(p).catch(() => null); if (i && f(i)) return i; await sleep(40); } };
  const me = () => p.evaluate(() => { const y = Net.state.g.P[Net.me]; return { missed: y.missed }; });
  const lastReveal = () => p.evaluate(() => { const e = (Net.state.log || []).filter(x => x.t === 'reveal').pop(); return e && e.choices ? e.choices[Net.me] : null; });
  const out = [];
  for (const mode of ['touched', 'refreshed', 'idle']) {
    await until(i => i.type === 'choose' && !i.playing && !i.locked && i.phase === 'challenge'); await p.evaluate(() => { __D.on = false; }); const m0 = await me(); let sel = null;
    if (mode !== 'idle') { await sleep(500); await p.evaluate(() => { const T = UI.Table; T.sel.target = T.rivals().map(r => r.id).pop(); T.changed(); }); sel = await p.evaluate(() => UI.Table.sel.target); }
    if (mode === 'refreshed') { await p.reload(); await p.waitForFunction(() => window.MC_READY); await p.evaluate(DRIVER, { mode: 'ui' }); await p.evaluate(() => { __D.on = false; }); await until(i => i.type === 'choose' && !i.playing); }
    const id = await p.evaluate(() => UI.Table.v.step.id); const t = Date.now(); while (Date.now() - t < 60000) { const now = await p.evaluate(() => UI.Table.v && UI.Table.v.step && UI.Table.v.step.id).catch(() => id); if (now !== id) break; await sleep(100); }
    await sleep(600); const m1 = await me(); out.push({ mode, wanted: sel, got: (await lastReveal() || {}).target, missedBefore: m0.missed, missedAfter: m1.missed }); await p.evaluate(() => { if (window.__D) __D.on = true; });
  }
  console.log(JSON.stringify(out, null, 1)); console.log('errors', G.errors.length, G.errors[0] || ''); await G.b.close(); G.srv.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
