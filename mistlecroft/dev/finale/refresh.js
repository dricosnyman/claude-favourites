/* node dev/finale/refresh.js [--n 3] [--villain gloam] [--seed 7] [--vp 412x915]
   Page 0 (played by touch) is reloaded once in every kind of step and beat of the Long Bell and at several moments of the
   ending. After each reload the page must show the same moment again without an error. One still per reload goes to
   $MC_OUT/shots/refresh, and a line per reload is printed: where it was before, and what it shows 1.4 s after. */
const X = require('./scene.js'), { S, sleep, info, fs } = X;
const A = process.argv.slice(2), opt = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; };
(async () => {
  const dir = S + '/shots/' + opt('out', 'refresh'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const G = await X.open({ n: +opt('n', 3), seed: +opt('seed', 7), start: { villain: opt('villain', 'gloam'), length: 'short' }, policy: 'balanced', stop: X.at.commit(1), pages: 'all', ui: [0], vp: opt('vp'), dsf: 1, lag: 2600, delay: [900, 2400], ago: -2500 });
  const p = G.pages[0], t0 = Date.now(), seen = {}, bad = []; let k = 0, overAt = 0; const marks = [1500, 6500, 11000, 16000, 40000];
  const look = () => p.evaluate(() => { const T = UI.Table, v = T.v; if (!v || !T.el) return null; const en = document.querySelector('.en'); return { phase: v.phase, type: v.step && v.step.type, beat: T.beat && T.beat.t, playing: !!T.playing, board: !!(T.board && T.board.bell), ctl: !!T.ctl, mine: !!(v.choices && !v.choices.done), act: en && en.dataset.act, sel: JSON.stringify(T.sel), glow: (document.querySelector('.dk-n') || {}).textContent, final: v.players.find(x => x.id === v.me).glow, hp: (document.querySelector('.bl-hp b') || {}).textContent, heart: v.fin && v.fin.heart }; }).catch(() => null);
  const again = async key => {
    const was = await look(); await p.reload(); await p.waitForFunction(() => window.MC_READY); await p.evaluate(X.DRIVER, { mode: 'ui', delay: [900, 2400], lag: 2600 }); await sleep(1400); const is = await look();
    await p.screenshot({ path: `${dir}/${String(++k).padStart(2, '0')}_${key}.png` }).catch(() => {});
    const why = []; if (!is) why.push('no table'); else { if (is.phase === 'finale' && !is.board) why.push('no bell'); if (is.phase === 'finale' && !is.playing && is.mine && !is.ctl && was && was.ctl) why.push('no controls'); if (is.phase === 'over' && !is.playing && !is.act) why.push('no ending'); if (was && is.phase === 'over' && was.act === 'cup' && is.act !== 'cup') why.push('left the Cup'); if (is.act === 'cup' && is.glow !== String(is.final)) why.push('dock shows ' + is.glow + ' not ' + is.final); }
    if (why.length) bad.push(key + ': ' + why.join(', ')); console.log(key.padEnd(22), JSON.stringify(was), '\n'.padEnd(24), JSON.stringify(is), why.length ? '  <<< ' + why.join(', ') : '');
  };
  while ((Date.now() - t0) / 1000 < 240) {
    const i = await info(p).catch(() => null); if (!i) { await sleep(60); continue; }
    if (i.phase === 'over' && !i.playing) { if (!overAt) overAt = Date.now(); const t = Date.now() - overAt; if (marks.length && t > marks[0]) { const m = marks.shift(); await again('over_' + Math.round(m / 1000) + 's'); } if (!marks.length) break; await sleep(60); continue; }
    const key = i.playing ? 'beat_' + (i.beat || 'pre') : ['step', i.type, i.locked ? 'locked' : i.watching ? 'watch' : ''].filter(Boolean).join('_');
    if (!seen[key]) { seen[key] = 1; await sleep(i.playing ? 700 : 900); await again(key); }
    await sleep(60);
  }
  console.log('reloads', k, '· failures', bad.length, bad.join(' | ')); console.log('errors', G.errors.length, [...new Set(G.errors.map(e => e.slice(0, 300)))].slice(0, 6).join('\n')); await G.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
