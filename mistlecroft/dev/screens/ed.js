/* open the first player-targeting spell in the tray on a 360×640 phone */
const { S, sleep, table, info } = require('./lib.js');
(async () => {
  const G = await table({ n: 4, ui: [0], vp: '360x640', dsf: 2, start: { length: 'short', timetable: ['spire', 'pantry', 'mirrors'], challenges: 3, pace: 'normal' }, delay: [200, 700] });
  const p = G.pages[0], t0 = Date.now(); let shot = 0;
  while (Date.now() - t0 < 230000 && !shot) {
    const i = await info(p).catch(() => null);
    if (i && !i.playing && i.type === 'choose' && !i.locked) {
      const k = await p.evaluate(() => { const c = UI.Table.v.choices; return (c.casts || []).findIndex(x => x.params.some(q => q.type === 'players' || q.type === 'player')); });
      if (k >= 0) { for (const q of G.pages) await q.evaluate(() => { __D.on = false; }); await sleep(700); if (!(await p.locator('.ed').count())) await p.locator('.tray-r .mg').nth(k).tap(); await sleep(700); await p.screenshot({ path: S + '/shots/small/editor.png' }); console.log(await p.evaluate(() => ({ on: document.querySelectorAll('.ed .tg.on').length, tiles: document.querySelectorAll('.ed .tg').length, rows: new Set([...document.querySelectorAll('.ed .tg')].map(e => e.offsetTop)).size }))); shot = 1; }
    }
    await sleep(60);
  }
  console.log('shot', shot, 'errors', G.errors.length, G.errors[0] || ''); await G.b.close(); G.srv.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
