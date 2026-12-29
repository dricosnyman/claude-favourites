/* node dev/finale/cap.js [--n 4] [--villain gloam] [--seed 7] [--vp 412x915] [--calm] [--out name] [--from 1] [--length short]
                          [--policy balanced] [--ending 60] [--ago 0] [--refresh ms] [--at commit|tweak] [--nochron]
   Opens a bot-played evening at the first commit step of toll --from (see gen.js), plays page 0 by touch and the others by
   bots, and saves into $MC_OUT/shots/<out>: one still per step state and a contact sheet of frames for every beat, then
   stills of the ending every few seconds for --ending seconds. Build first: node tools/build.js --out $MC_OUT/dist --art art */
const X = require('./scene.js'), { S, sleep, info, fs } = X, { execFileSync } = require('child_process');
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; };
(async () => {
  const n = +opt('n', 4), vil = opt('villain', 'gloam'), out = opt('out', vil + n), dir = S + '/shots/' + out, every = +opt('every', 420), ending = +opt('ending', 60);
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const G = await X.open({ n, seed: +opt('seed', 7), start: Object.assign({ villain: vil, length: opt('length', 'short') }, opt('start') ? JSON.parse(opt('start')) : {}), policy: opt('policy', 'balanced'), stop: X.at[opt('at', 'commit')](+opt('from', 1)), pages: 'all', ui: [0], vp: opt('vp'), dsf: +opt('dsf', 1.5), calm: A.includes('--calm'), lag: +opt('lag', 900), delay: [300, 1500], ago: +opt('ago', -2500) });
  const p = G.pages[0], t0 = Date.now(), seen = {}, sheets = {}; let k = 0, last = '', beatKey = '', beatT = 0, overAt = 0, shots = 0, refreshed = !opt('refresh');
  const cdp = await G.ctx.newCDPSession(p); let frame = null; cdp.on('Page.screencastFrame', e => { frame = Buffer.from(e.data, 'base64'); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); }); await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 82, everyNthFrame: 1 });
  const toll = () => p.evaluate(() => { const f = UI.Table.v && UI.Table.v.fin; return f ? f.toll : 0; }).catch(() => 0);
  while ((Date.now() - t0) / 1000 < 260) {
    const i = await info(p).catch(() => null); if (!i) { await sleep(60); continue; }
    if (i.phase === 'over' && !i.playing) {
      if (!overAt) overAt = Date.now(); const t = Date.now() - overAt;
      if (!refreshed && t > +opt('refresh')) { refreshed = true; await p.reload(); await p.waitForFunction(() => window.MC_READY); await sleep(700); await p.screenshot({ path: `${dir}/${String(++k).padStart(2, '0')}_over_refreshed_${Math.round(t / 1000)}s.png` }).catch(() => {}); }
      if (t >= shots * 2600) { shots++; await p.screenshot({ path: `${dir}/${String(++k).padStart(2, '0')}_over_${String(Math.round(t / 1000)).padStart(2, '0')}s.png` }).catch(() => {}); }
      if (t > ending * 1000) break; await sleep(50); continue;
    }
    if (i.playing) {
      const key = (i.phase === 'over' ? 'end' : 't' + await toll()) + '_' + (i.beat || 'pre'); if (key !== beatKey) { beatKey = key; beatT = 0; }
      if (Date.now() - beatT >= every && frame) { beatT = Date.now(); const L = sheets[key] = sheets[key] || { n: ++k, f: [] }; if (L.f.length < 14) { const fn = `${dir}/_${key}_${L.f.length}.jpg`; fs.writeFileSync(fn, frame); L.f.push(fn); } }
      await sleep(40); continue;
    }
    beatKey = '';
    const key = ['t' + await toll(), i.type, i.locked ? 'locked' : i.watching ? 'watch' : ''].filter(Boolean).join('_');
    if (key !== last) { last = key; if (!seen[key]) { seen[key] = 1; await sleep(i.locked ? 250 : 600); await p.screenshot({ path: `${dir}/${String(++k).padStart(2, '0')}_${key}.png` }).catch(() => {}); } }
    await sleep(40);
  }
  if (!A.includes('--nochron')) for (let j = 1; j < 9; j++) { const more = await p.evaluate(() => { const b = document.querySelector('.en-nav[data-pick]'); if (!b || b.disabled) return false; b.click(); return true; }).catch(() => false); if (!more) break; await sleep(750); await p.screenshot({ path: `${dir}/${String(++k).padStart(2, '0')}_chronicle_${j}.png` }).catch(() => {}); }
  for (const key in sheets) { const L = sheets[key]; if (L.f.length) execFileSync('python3', ['-I', __dirname + '/sheet.py', `${dir}/${String(L.n).padStart(2, '0')}_${key}.jpg`, String(Math.min(L.f.length, +opt('cols', 6))), opt('h', '560'), ...L.f]); L.f.forEach(f => fs.unlinkSync(f)); }
  const st = await Promise.all(G.pages.map(q => q.evaluate(() => ({ phase: Net.state.phase, stuck: window.__D && __D.stuck, err: Net.state.lastError })).catch(() => null)));
  console.log('time', ((Date.now() - t0) / 1000).toFixed(0), JSON.stringify(st).slice(0, 500)); const uq = {}; G.errors.forEach(e => { const q = e.replace(/^\w+ /, '').slice(0, 160); uq[q] = uq[q] || [0, e.slice(0, 600)]; uq[q][0]++; });
  console.log('errors', G.errors.length, Object.values(uq).slice(0, 8).map(x => x[0] + '× ' + x[1]).join('\n')); console.log(fs.readdirSync(dir).join(' ')); await G.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
