/* node film.js --n 4 --ch duel --from "beat:reveal" --dur 12000 --every 500 --out name [--round 2] : a contact sheet of frames from a cdp screencast */
const { S, sleep, table, info } = require('./lib.js'), fs = require('fs'), { execFileSync } = require('child_process');
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; };
(async () => {
  const n = +opt('n', 4), ui = opt('ui', '0').split(',').map(Number), out = opt('out', 'film'), dir = S + '/film/' + out; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const G = await table({ n, ui, vp: opt('vp'), dsf: +opt('dsf', 1.5), calm: A.includes('--calm'), lag: +opt('lag', 0), start: { length: 'short', pace: 'normal', forfeits: true, ...(opt('ch') ? { timetable: opt('ch').split(','), challenges: opt('ch').split(',').length } : {}), ...(opt('villain') ? { villain: opt('villain') } : {}) }, delay: opt('delay') ? opt('delay').split(',').map(Number) : [500, 1500] });
  const p = G.pages[+opt('cam', 0)], froms = opt('from').split(','), dur = +opt('dur', 8000), every = +opt('every', 500);
  const hit = (i, f) => { const [k, v, r] = f.split(':'); return i && (r == null || i.round === +r) && (k === 'beat' ? i.playing && i.beat === v : k === 'type' ? !i.playing && i.type === v : i.phase === v); };
  for (const f of froms) {
    const t0 = Date.now(); while (!hit(await info(p).catch(() => null), f)) { if (Date.now() - t0 > 240000) { console.log('never', f, JSON.stringify(await info(p))); break; } await sleep(60); }
    if (opt('pre')) await sleep(+opt('pre'));
    const cdp = await G.ctx.newCDPSession(p); const frames = []; cdp.on('Page.screencastFrame', async e => { frames.push([Date.now(), e.data]); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); });
    const s0 = Date.now(); await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 1 }); await sleep(dur); await cdp.send('Page.stopScreencast');
    const pick = []; for (let t = s0 + 100; t < s0 + dur; t += every) { let b = null; for (const fr of frames) if (fr[0] <= t) b = fr; if (b) pick.push([t - s0, b[1]]); }
    const files = pick.map(([t, d], i) => { const fn = `${dir}/${f.replace(/:/g, '-')}_${String(i).padStart(3, '0')}_${t}.jpg`; fs.writeFileSync(fn, Buffer.from(d, 'base64')); return fn; });
    console.log(f, 'frames', frames.length, 'fps', (frames.length / dur * 1000).toFixed(1));
    if (files.length) execFileSync('python3', [S + '/sheet.py', `${S}/film/${out}_${f.replace(/:/g, '-')}.jpg`, opt('cols', '6'), opt('h', '640'), ...files]);
  }
  const uq = {}; G.errors.forEach(e => { const k = e.replace(/^\w+ /, '').slice(0, 160); uq[k] = uq[k] || [0, e.slice(0, 420)]; uq[k][0]++; }); console.log('errors', G.errors.length, Object.values(uq).slice(0, 8).map(x => x[0] + '× ' + x[1]).join('\n')); await G.b.close(); G.srv.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
