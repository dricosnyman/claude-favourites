const { S, sleep, table, info } = require('./lib.js');
(async () => {
  const G = await table({ n: 4, ui: [0], dsf: 2.625, start: { length: 'short', timetable: ['duel', 'market', 'tug'], challenges: 3, pace: 'normal', villain: 'gloam', forfeits: true }, delay: [600, 1500] });
  const p = G.pages[0], until = async f => { for (;;) { const i = await info(p).catch(() => null); if (i && f(i)) return i; await sleep(40); } };
  await until(i => i.playing && i.beat === 'awards'); await sleep(1500); for (let k = 0; k < 5; k++) { await p.screenshot({ path: `${S}/shots/best/10-awards_${k}.png` }); await sleep(500); }
  await until(i => i.playing && i.beat === 'doors'); await sleep(1500); for (let k = 0; k < 5; k++) { await p.screenshot({ path: `${S}/shots/best/12-doors_${k}.png` }); await sleep(500); }
  console.log('errors', G.errors.length); await G.b.close(); G.srv.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
