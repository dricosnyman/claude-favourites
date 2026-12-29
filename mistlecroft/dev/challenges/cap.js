/* node cap.js --ch wager --n 4 [--vp 412x915] [--calm] [--out name] [--every 450] [--max 55] [--round r] [--k '{"T_TALK":3000}']
   plays one challenge (page 0 by touch) and saves: one still per step state, and a contact sheet of frames for every beat */
const { S, sleep, table, info } = require('./lib.js'), fs = require('fs'), { execFileSync } = require('child_process');
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; };
(async () => {
  const n = +opt('n', 4), ch = opt('ch'), out = opt('out', ch + n), dir = S + '/shots/' + out, max = +opt('max', 56), every = +opt('every', 450), rounds = opt('round') ? opt('round').split(',').map(Number) : null;
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const G = await table({ n, ui: opt('ui', '0').split(',').map(Number), vp: opt('vp'), dsf: +opt('dsf', 1.6), calm: A.includes('--calm'), lag: +opt('lag', 700), delay: (opt('delay') || '150,900').split(',').map(Number), start: Object.assign({ length: 'short', pace: 'normal', forfeits: A.includes('--forfeits'), timetable: ch.split(','), challenges: ch.split(',').length, k: Object.assign({ T_BRIEF: +opt('brief', 25000), T_RITE: 3000, T_DRAFT: 3000, T_TERM: 2500, A_RITE: 300, A_TERM: 300 }, JSON.parse(opt('k', '{}'))) }, opt('villain') ? { villain: opt('villain') } : {}, opt('start') ? JSON.parse(opt('start')) : {}) });
  const p = G.pages[0], t0 = Date.now(), seen = {}, sheets = {}; let k = 0, last = '', beatKey = '', beatT = 0, done = false, brief = 0;
  const demo = +opt('demo', 0); await Promise.all(G.pages.map(q => q.evaluate(d => { window.__hold = d; }, demo > 0)));
  const cdp = await G.ctx.newCDPSession(p); let frame = null; cdp.on('Page.screencastFrame', e => { frame = Buffer.from(e.data, 'base64'); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); }); await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 82, everyNthFrame: 1 });
  while ((Date.now() - t0) / 1000 < max + 20 && !done) {
    const i = await info(p).catch(() => null); if (!i || (i.phase !== 'challenge' && !(i.playing && k > 1 && ['reveal', 'roll', 'score', 'tweaks', 'awards'].includes(i.beat)))) { if (k > 2 && i && !i.playing) break; await sleep(60); continue; }
    if (i.type === 'brief' && !i.playing) { if (!brief && demo) { brief = Date.now(); await sleep(1500); await p.screenshot({ path: `${dir}/${String(++k).padStart(2, '0')}_brief.png` }); const L = sheets.demo = { n: ++k, f: [] }; while (Date.now() - brief < demo * 1000) { const fn = `${dir}/_demo_${L.f.length}.jpg`; if (frame) { fs.writeFileSync(fn, frame); L.f.push(fn); } await sleep(1150); } await Promise.all(G.pages.map(q => q.evaluate(() => { window.__hold = false; }))); } await sleep(60); continue; }
    if (rounds && i.round && !rounds.includes(i.round) && i.beat !== 'awards') { await sleep(60); continue; }
    if (i.playing) {
      const key = 'r' + (i.round || 9) + '_' + (i.beat || 'pre'); if (key !== beatKey) { beatKey = key; beatT = 0; }
      if (Date.now() - beatT >= every && frame) { beatT = Date.now(); const L = sheets[key] = sheets[key] || { n: ++k, f: [] }; if (L.f.length < 14) { const fn = `${dir}/_${key}_${L.f.length}.jpg`; fs.writeFileSync(fn, frame); L.f.push(fn); } }
      await sleep(40); continue;
    }
    beatKey = '';
    const key = ['r' + i.round, i.type, i.locked ? 'locked' : i.watching ? 'watch' : ''].filter(Boolean).join('_');
    if (key !== last) { last = key; if (!seen[key]) { seen[key] = 1; await sleep(i.locked ? 250 : 550); await p.screenshot({ path: `${dir}/${String(++k).padStart(2, '0')}_${key}.png` }).catch(() => {}); } }
    await sleep(40);
  }
  for (const key in sheets) { const L = sheets[key]; execFileSync('python3', [__dirname + '/sheet.py', `${dir}/${String(L.n).padStart(2, '0')}_${key}.jpg`, String(Math.min(L.f.length, +opt('cols', 6))), opt('h', key === 'demo' ? '300' : '560'), ...(key === 'demo' ? ['crop=0.45,0.84'] : []), ...L.f]); L.f.forEach(f => fs.unlinkSync(f)); }
  const st = await Promise.all(G.pages.map(q => q.evaluate(() => ({ phase: Net.state.phase, stuck: __D.stuck, err: Net.state.lastError }))));
  console.log('time', ((Date.now() - t0) / 1000).toFixed(0), JSON.stringify(st).slice(0, 600)); const uq = {}; G.errors.forEach(e => { const k = e.replace(/^\w+ /, '').slice(0, 160); uq[k] = uq[k] || [0, e.slice(0, 420)]; uq[k][0]++; }); console.log('errors', G.errors.length, Object.values(uq).slice(0, 8).map(x => x[0] + '× ' + x[1]).join('\n')); console.log(fs.readdirSync(dir).join(' ')); await G.b.close(); G.srv.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
