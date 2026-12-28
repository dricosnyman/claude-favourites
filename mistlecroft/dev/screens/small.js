const { S, sleep, table, info } = require('./lib.js');
(async () => {
  const ch = process.argv[2].split(','), G = await table({ n: 4, ui: [0], vp: '360x640', dsf: 2, start: { length: 'short', timetable: ch, challenges: 3, pace: 'normal' }, delay: [300, 900] });
  const p = G.pages[0], t0 = Date.now(), done = {}; require('fs').mkdirSync(S + '/shots/small', { recursive: true });
  while (Date.now() - t0 < 230000 && Object.keys(done).length < 3) { const i = await info(p).catch(() => null); if (i && !i.playing && i.type === 'choose' && !i.locked) { const id = await p.evaluate(() => UI.Table.v.ch && UI.Table.v.ch.id + UI.Table.v.ch.round); const k = id.replace(/\d+$/, ''); if (!done[k] && /[2-9]$/.test(id)) { done[k] = 1; for (const q of G.pages) await q.evaluate(() => { __D.on = false; }); await sleep(900); await p.screenshot({ path: `${S}/shots/small/${k}.png` }); for (const q of G.pages) await q.evaluate(() => { __D.on = true; }); } } await sleep(60); }
  console.log(Object.keys(done), 'errors', G.errors.length); await G.b.close(); G.srv.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
