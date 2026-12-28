/* opens every sheet of the frame and photographs it */
const { S, sleep, table, info } = require('./lib.js'), fs = require('fs');
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; };
(async () => {
  const dir = S + '/shots/' + opt('out', 'ui'); fs.mkdirSync(dir, { recursive: true });
  const G = await table({ n: +opt('n', 4), ui: [1], vp: opt('vp'), dsf: 2, dist: S + '/' + opt('dist', 'dist'), calm: A.includes('--calm'), start: { length: 'short', timetable: ['duel', 'pantry', 'warding'], challenges: 3, forfeits: true, pace: 'relaxed' }, delay: [1200, 1900] });
  const p = G.pages[0], until = async (f, ms) => { const t = Date.now(); while (Date.now() - t < (ms || 200000)) { const i = await info(p); if (i && f(i)) return i; await sleep(80); } throw new Error('never'); };
  await until(i => i.phase === 'corridor' && i.type === 'workshop' && !i.playing && !i.locked); await p.evaluate(() => { __D.on = false; }); await sleep(1500);
  const shot = n => p.screenshot({ path: `${dir}/${n}.png` });
  await shot('00_workshop');
  for (const t of ['brew', 'gild', 'feed', 'cast']) { const e = await p.$(`.wt-t[data-t=${t}]`); if (e) { await e.tap(); await sleep(700); await shot('ws_' + t); const b = await p.$('.ws-h .icon-btn'); if (b) await b.tap(); await sleep(500); } else console.log('no tile', t); }
  for (const [n, sel] of [['villain', '.hv'], ['timetable', '.hm'], ['creature', '.hc'], ['me', '.dk-g'], ['sparks', '.dk-s'], ['satchel', '.dk-b'], ['player', '.rv'], ['feed', '.dock .dk-i:last-child']]) {
    await p.tap('.tb ' + sel); await sleep(650); await shot(n); const h = await p.evaluate(() => { const s = document.querySelector('.sheet'); return s ? [s.scrollHeight, s.clientHeight] : null; }); console.log(n, JSON.stringify(h)); await p.evaluate(() => { const s = document.querySelector('.scrim'); if (s) s.click(); }); await sleep(500); if (await p.$('.sheet')) console.log('  sheet still open after scrim', n); }
  await p.tap('.tb .dock .dk-i'); await sleep(400); await shot('whisper'); await p.evaluate(() => { const b = document.querySelector('.whp button'); b && b.click(); }); await sleep(300);
  console.log('errors', G.errors.length, G.errors.slice(0, 3).join('\n')); await G.b.close(); G.srv.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
