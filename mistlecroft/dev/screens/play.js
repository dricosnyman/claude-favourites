const { S, sleep, table, info } = require('./lib.js'), fs = require('fs');
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; };
(async () => {
  const n = +opt('n', 4), ui = opt('ui', '0').split(',').map(Number), dir = S + '/shots/' + opt('out', 'g' + n), max = +opt('max', 900); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const G = await table({ n, ui, vp: opt('vp'), dsf: +opt('dsf', 2), calm: A.includes('--calm'), lag: +opt('lag', 0), start: { length: opt('length', 'standard'), pace: opt('pace', 'normal'), forfeits: true, ...(opt('ch') ? { timetable: opt('ch').split(',') } : {}), ...(opt('villain') ? { villain: opt('villain') } : {}) }, delay: opt('delay') ? opt('delay').split(',').map(Number) : undefined });
  const p = G.pages[+opt('cam', 0)], seen = {}, t0 = Date.now(); let last = '', k = 0;
  while ((Date.now() - t0) / 1000 < max) {
    const i = await info(p).catch(() => null); if (!i) { await sleep(300); continue; }
    const key = [i.phase, i.playing ? 'beat-' + (i.beat || 'pre') : i.type, i.ch || '', i.round || '', i.locked ? 'locked' : i.watching ? 'watch' : '', i.tab || '', i.page || ''].filter(Boolean).join('_');
    if (key !== last) { last = key; const c = seen[key] = (seen[key] || 0) + 1; if (c <= 1 || (i.type === 'brief' && !i.playing)) { await sleep(i.playing ? 1100 : i.locked ? 200 : 450); await p.screenshot({ path: `${dir}/${String(++k).padStart(3, '0')}_${key}.png` }).catch(() => {}); } }
    if (i.phase === 'over' && !i.playing) { await sleep(2500); await p.screenshot({ path: `${dir}/zz_over.png` }); break; }
    await sleep(120);
  }
  const st = await Promise.all(G.pages.map(q => q.evaluate(() => ({ phase: Net.state.phase, stuck: __D.stuck, cover: __D.cover, coverBy: __D.coverBy, err: Net.state.lastError }))));
  console.log('time', ((Date.now() - t0) / 1000).toFixed(0), JSON.stringify(st)); const uq = {}; G.errors.forEach(e => { const k = e.replace(/^\w+ /, '').slice(0, 160); uq[k] = uq[k] || [0, e.slice(0, 420)]; uq[k][0]++; }); console.log('errors', G.errors.length, Object.values(uq).slice(0, 8).map(x => x[0] + '× ' + x[1]).join('\n')); fs.readdirSync(dir).length; await G.b.close(); G.srv.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
