/* node dev/qa/late_doors.js <dist>   one phone loses its connection during The Warding and returns just after the corridor doors were
   settled: it must show the doors (doorErrors 0, doorsShown 1). "other" may hold one browser notice about focusgroup. */
const L = require('../challenges/lib.js'), dist = require('path').resolve(process.argv[2] || 'dist');
(async () => { const out = []; for (let round = 0; round < 1; round++) {
  console.log('round', round); const G = await L.table({ n: 3, dist, dsf: 1, delay: [0, 30], start: { length: 'short', timetable: ['warding', 'warding', 'warding'] } }), [a, , z] = G.pages, zid = await z.evaluate(() => Net.me), t0 = Date.now();
  await z.waitForFunction(() => { const b = UI.Table && UI.Table.board; return b && b.D && !b.pas && Net.state.phase === 'challenge' && Net.state.step.type !== 'brief'; }, null, { timeout: 40000, polling: 50 });
  await z.evaluate(() => { __D.on = false; Net._simOffline(true); window.__shown = 0; setInterval(() => { if (document.querySelector('.cor .doors.opened, .cor .slipd') || (UI.Table.beat && UI.Table.beat.t === 'doors' && document.querySelector('.cor .d-who > *'))) window.__shown = 1; }, 20); });
  await a.evaluate(id => { setInterval(() => { const b = Engine.bot(Net.state, id, 'default'); if (b && Net.state.phase !== 'x' && !window.__stop && Net.now() > (Net.state.step.opensAt || 0)) Net._send(b.kind, b.payload, { as: id }).catch(() => {}); }, 150); }, zid);
  await a.waitForFunction(() => Net.state.phase === 'corridor' && Net.state.step.type !== 'doors', null, { timeout: 60000, polling: 20 }); await z.evaluate(() => Net._simOffline(false)); await L.sleep(5000);
  out.push({ behindBoard: true, doorErrors: G.errors.filter(e => /beat doors/.test(e)).length, doorsShown: await z.evaluate(() => window.__shown), other: G.errors.filter(e => !/beat doors/.test(e)).length, s: Math.round((Date.now() - t0) / 1000) }); await G.b.close(); G.srv.close(); }
  console.log(JSON.stringify(out)); process.exit(out.every(o => !o.doorErrors && o.doorsShown) ? 0 : 1); })().catch(e => { console.error('FATAL', (e.stack || e.message).slice(0, 700)); process.exit(1); });
