const { S, sleep, table, info } = require('./lib.js'), fs = require('fs');
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; };
(async () => {
  const n = +opt('n', 6), vl = opt('villain', 'crown'), dir = S + '/shots/doors'; fs.mkdirSync(dir, { recursive: true });
  const G = await table({ n, ui: [0], dsf: 2, start: { length: 'short', timetable: ['duel', 'mirrors', 'rune'], challenges: 3, pace: 'brisk', villain: vl, modifier: opt('mod') }, delay: [200, 700] });
  const p = G.pages[0], until = async f => { const t = Date.now(); while (Date.now() - t < 300000) { const i = await info(p); if (i && f(i)) return i; await sleep(60); } throw new Error('never'); };
  for (let r = 0; r < +opt('rounds', 1); r++) {
    await until(i => i.type === 'doors' && !i.playing && !i.locked); for (const q of G.pages) await q.evaluate(() => { __D.on = false; }); await sleep(500);
    const k = await p.evaluate(() => UI.Table.v.cor.doors.length); console.log('doors', k);
    await p.locator('.door').nth(k - 1).tap(); await sleep(700);
    for (const [w, h] of [[412, 915], [360, 640], [915, 412], [820, 1180]]) { await p.setViewportSize({ width: w, height: h }); await sleep(500); await p.screenshot({ path: `${dir}/${n}p_${k}d_${w}.png` }); }
    await p.setViewportSize({ width: 412, height: 915 }); for (const q of G.pages) await q.evaluate(() => { __D.on = true; });
    await until(i => i.playing && i.beat === 'doors'); for (let j = 0; j < 5; j++) { await sleep(j ? 700 : 1700); await p.screenshot({ path: `${dir}/${n}p_${k}d_open${j}.png` }); }
  }
  console.log('errors', G.errors.length, G.errors.slice(0, 3).join('\n')); await G.b.close(); G.srv.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
