/* refresh on the finale's dice step, touched and untouched, and follow what the phone holds over time */
const { S, sleep, table, info, DRIVER } = require('./lib.js');
(async () => {
  const G = await table({ n: 3, ui: [0], dsf: 1, start: { length: 'short', timetable: ['duel', 'mirrors', 'rune'], challenges: 3, pace: 'normal' }, delay: [200, 500] });
  const p = G.pages[0], until = async f => { const t = Date.now(); while (Date.now() - t < 400000) { const i = await info(p).catch(() => null); if (i && f(i)) return i; await sleep(40); } throw new Error('never'); };
  const look = () => p.evaluate(() => { const T = UI.Table; if (!T.el || !T.v) return null; return JSON.stringify({ step: T.v.step && T.v.step.id, type: T.v.step && T.v.step.type, sel: T.sel, playing: !!T.playing, beat: T.beat && T.beat.t, ctl: !!T.ctl, watching: !!(T.ctl && T.ctl.watching), shown: (document.querySelector('.sp-n') || {}).textContent, openIn: T.v.step && Math.round(T.v.step.opensAt - Net.now()) }); }).catch(() => null);
  for (const mode of ['early', 'touched', 'untouched']) {
    await until(i => i.type === 'commit' && !i.playing && !i.locked); for (const q of G.pages) await q.evaluate(() => { __D.on = false; });
    if (mode !== 'early') await sleep(900);
    if (mode !== 'untouched') await p.evaluate(() => { const b = [...document.querySelectorAll('.sp-b')].filter(x => !x.disabled); b[0].click(); });
    await sleep(120); console.log('---', mode, 'before', await look()); await p.reload(); await p.waitForFunction(() => window.MC_READY); let last = null; const t = Date.now();
    while (Date.now() - t < 5000) { const s = await look(), k = s && s.replace(/"openIn":-?\d+/, ''); if (k && k !== last) { last = k; console.log('  +' + (Date.now() - t), s); } await sleep(60); }
    await p.evaluate(DRIVER, { mode: 'ui' }); for (const q of G.pages) await q.evaluate(() => { __D.on = true; }); const id = JSON.parse(await look()).step; await until(i => i.step !== id || i.phase === 'over'); if ((await info(p)).phase === 'over') break;
  }
  console.log('errors', G.errors.length, G.errors[0] || ''); await G.b.close(); G.srv.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
