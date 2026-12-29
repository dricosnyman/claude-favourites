const X = require('./scene.js');
(async () => {
  const G = await X.open({ n: 3, seed: 11, start: { pace: 'relaxed' }, stop: X.at.commit(1), pages: [0, 1, 2], drive: false, dsf: 1 }), p = G.pages[0];
  const look = () => p.evaluate(() => { const T = UI.Table; if (!T.el || !T.v) return 'no table'; return JSON.stringify({ step: T.v.step && T.v.step.id, type: T.v.step && T.v.step.type, sel: T.sel, playing: !!T.playing, ctl: !!T.ctl, locked: !!(T.ctl && T.ctl.locked), openIn: T.v.step && Math.round(T.v.step.opensAt - Net.now()), ss: Object.keys(sessionStorage).filter(k => /draft/.test(k)).map(k => k + '=' + sessionStorage.getItem(k)) }); }).catch(() => null);
  for (const mode of ['early', 'touched', 'untouched']) {
    await X.until(p, () => UI.Table.ctl && !UI.Table.playing && UI.Table.ctl.type === 'commit' || (UI.Table.v.step && UI.Table.v.step.type === 'commit' && UI.Table.ctl), 30000); if (mode !== 'early') await X.sleep(900);
    if (mode !== 'untouched') await p.evaluate(m => { const b = [...document.querySelectorAll('.sp-b, .fn-dec, .fn-inc')].filter(x => !x.disabled); (b[m === 'early' ? 0 : b.length - 1]).click(); }, mode);
    await X.sleep(100); console.log('---', mode, 'before', await look()); await p.reload(); await p.waitForFunction(() => window.MC_READY); let last = null; const t = Date.now();
    while (Date.now() - t < 3500) { const s = await look(), k = s && s.replace(/"openIn":-?\d+/, ''); if (k && k !== last) { last = k; console.log('  +' + (Date.now() - t), s); } await X.sleep(40); }
  }
  console.log('errors', G.errors.length, G.errors[0] || ''); await G.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
