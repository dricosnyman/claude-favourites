import sys
F='/home/user/claude-favourites/mistlecroft/tools/sim.js'
s=open(F,encoding='utf-8').read()
i=s.index("function hypotheses(A, opt) {"); j=s.index("\n}\n",i)+3
new = r'''/* One row per hypothesis: what it measures, the numbers, and which of them are inside the RULES §15 band. */
function hypoRows(A, opt) {
  const H = A.h, out = [], N = opt.players, base = 100 / N, f1 = x => (x == null || !isFinite(x) ? '–' : x.toFixed(1)), f2 = x => (x == null || !isFinite(x) ? '–' : x.toFixed(2)), P = x => f1(x) + '%', pc = (a, b) => (b ? 100 * a / b : null);
  const row = (id, what, val, band, checks) => { const c = checks.filter(x => x[0] != null && isFinite(x[0])), ok = c.filter(x => x[0] >= x[1] && x[0] <= x[2]).length; out.push({ id, what, val, band, ok, of: c.length }); };
  const sp = H.spire, spT = sp.glide + sp.dive + sp.slip, I = Infinity;
  if (spT) { const sh = [sp.glide, sp.dive, sp.slip].map(x => pc(x, spT)), lap = [sp.mg / sp.glide, sp.md / sp.dive, sp.ms / sp.slip]; row('H1', 'Spire Glide / Dive / Slip share; mean lap', sh.map(P).join(' / ') + '; ' + lap.map(f1).join(' / '), 'each 15–60%; Glide within 1 of Dive', sh.map(x => [x, 15, 60]).concat([[Math.abs(lap[0] - lap[1]), 0, 1]])); }
  if (H.pantry.rounds) { const n = A.ch.pantry ? A.ch.pantry.n : 1, a = pc(H.pantry.wakes, n), b = H.pantry.rounds / n, c = H.pantry.choices / (n * N); row('H2', 'Pantry wake rate; rounds per raid; real choices per player', P(a) + '; ' + f1(b) + '; ' + f1(c), '15–35%; 3.0–4.5; ≥ 2.0', [[a, 15, 35], [b, 2.95, 4.5], [c, 2, I]]); }
  if (H.caul.contests) { const g = i => (H.caul.n[i] ? H.caul.glow[i] / H.caul.n[i] : null), a = pc(H.caul.perfect, H.caul.contests); row('H3', 'Cauldron Glow holding 0/1/2/3/4+ ingredients; Perfect 20 rate', [0, 1, 2, 3, 4].map(g).map(f2).join(' / ') + '; ' + P(a), '4+ minus 0 ≤ 1.0; 15–35%', [[g(4) - g(0), -I, 1], [a, 15, 35]]); }
  if (A.duel[0]) { const a = pc(A.duel[1], A.duel[0]); row('H4', 'Duel positions whose equilibrium split is mixed', P(a), '≥ 30%', [[a, 30, 100]]); }
  if (H.market.bidders) { const rho = spearman(H.market.pairs), lv = H.market.levels, tot = Object.values(lv).reduce((a, b) => a + b, 0), top = Object.keys(lv).sort((a, b) => lv[b] - lv[a])[0], a = pc(H.market.noBid, H.market.bidders), b = pc(lv[top], tot); row('H5', 'Market ρ(Lot value, winning bid); no-bid share; most common bid', f2(rho) + '; ' + P(a) + '; ' + top + ' (' + P(b) + ')', 'ρ ≥ 0.5; 10–40%; ≤ 50%', [[rho, .5, 1], [a, 10, 40], [b, 0, 50]]); }
  if (H.ward.waves) { const l = H.ward.light, lt = l.reduce((a, b) => a + b, 0), a = pc(H.ward.holds, H.ward.waves); row('H6', 'Warding hold rate per wave; waves where all commit the same; Light committed 0/1/2/3/4', P(a) + '; ' + P(pc(H.ward.same, H.ward.waves)) + '; ' + l.map(x => P(pc(x, lt))).join(' / '), '45–65%; (cut if > 60%)', [[a, 45, 65], [pc(H.ward.same, H.ward.waves), 0, 60]]); }
  if (H.beast.guesses) { const a = pc(H.beast.r1, H.beast.guesses), b = pc(H.beast.correct, H.beast.guesses), c = H.beast.testN && H.beast.noTestN ? H.beast.testScore / H.beast.testN - H.beast.noTestScore / H.beast.noTestN : null; row('H7', 'Beast round-1 guesses; correct guesses; Test gain (points)', P(a) + '; ' + P(b) + '; ' + f2(c), '10–40%; 35–60%; ≤ +2', [[a, 10, 40], [b, 35, 60], [c, -I, 2]]); }
  if (H.tug.n) { const a = pc(H.tug.allSame, H.tug.n); row('H8', 'Tugs where every player scores the same', P(a), '≤ 15%', [[a, 0, 15]]); }
  { const t = Object.values(H.plans).reduce((a, b) => a + b, 0), n = Object.values(H.plans).filter(x => x / t >= .1).length; row('H9', 'Finale plans played', Object.keys(H.plans).sort((a, b) => H.plans[b] - H.plans[a]).map(k => k + ' ' + P(pc(H.plans[k], t))).join(', '), '≥ 3 plans with ≥ 10%', [[n, 3, I]]); }
  const ft = A.fallToll, h = [1, 2, 3].map(t => pc(ft[t] || 0, A.done)).concat([pc(A.done - A.fallen, A.done)]); row('H10', 'Heart falls in toll 1 / 2 / 3 / survives', h.map(P).join(' / '), '≤ 5% / 30–50% / 35–55% / 5–20%', [[h[0], 0, 5], [h[1], 30, 50], [h[2], 35, 55], [h[3], 5, 20]]);
  const sd = (s1, s2, n) => Math.sqrt(Math.max(0, s2 / n - (s1 / n) ** 2));
  if (H.fin.n) { const a = sd(H.fin.s1, H.fin.s2, H.fin.n), b = sd(H.fin.p1, H.fin.p2, H.fin.n), c = pc(A.ll[1], A.ll[0]); row('H11', 'sd(finale Glow) / sd(pre-finale Glow); Last Light holder wins', f1(a) + ' / ' + f1(b) + ' = ' + f2(a / b) + '; ' + P(c), '≤ 0.70; ≤ 40%', [[a / b, 0, .7], [c, 0, 40]]); }
  { const a = pc(A.half[1], A.half[0]), b = pc(A.c1[1], A.c1[0]); row('H12', 'Halfway leader wins; leader after challenge 1 wins', P(a) + '; ' + P(b), '45–60%; 30–40%', [[a, 45, 60], [b, 30, 40]]); }
  if (H.pot.n) { const a = H.pot.sum / H.pot.n, b = quant(H.pot.hist, .95), c = A.pol.engine ? pc(A.pol.engine.w, A.pol.engine.n) : null; row('H13', 'Glow from potions per player (mean, p95); Engine bot win rate', f2(a) + ', ' + b + '; ' + (c == null ? 'not seated' : P(c)), '≤ 4, ≤ 8; ≤ 35%', [[a, 0, 4], [+b, 0, 8], [c, 0, 35]]); }
  if (Object.keys(A.amb).length) { const x = ambStats(A, base), mm = l => (l.length ? [Math.min(...l), Math.max(...l)] : [null, null]), a = mm(x.focus), b = mm(x.others); row('H14', 'Ambition achieved: Ambition bot / other bots (min–max); worst holder deviation', (a[0] == null ? 'not seated' : a[0].toFixed(0) + '–' + P(a[1])) + ' / ' + b[0].toFixed(0) + '–' + P(b[1]) + '; ' + f1(x.dev) + ' pp (' + x.devId + ')', '35–65% / 20–55%; ±4 pp', [[a[0], 35, 65], [a[1], 35, 65], [b[0], 20, 55], [b[1], 20, 55], [Math.abs(x.dev), 0, 4]]); }
  const hs = Object.keys(A.house); if (hs.length) { const r = hs.map(x => pc(A.house[x].w, A.house[x].n)); row('H15', 'House win rates', hs.map((x, i) => x + ' ' + P(r[i])).join(', '), '±3 pp of ' + base.toFixed(0) + '%', r.map(x => [Math.abs(x - base), 0, 3])); }
  const u = H.under, g0 = u.n[0] ? u.g[0] / u.n[0] : 0, u1 = u.n[1] ? u.g[1] / u.n[1] - g0 : null, u2 = u.n[2] ? (u.g[2] / u.n[2] - g0) / 2 : null, cl = pc(A.c1last[1], A.c1last[0]); row('H16', 'Last after challenge 1 reaches top 2; extra finale Glow per Underdog die (1 / 2 dice)', P(cl) + '; ' + f2(u1) + ' / ' + f2(u2), '≥ 25%; 1.2–2.0', [[cl, 25, 100], [u1, 1.2, 2], [u2, 1.2, 2]]);
  if (A.king.games) { const a = pc(A.king.flipGames, A.king.games), b = A.king.bright.sum / A.king.bright.n, c = quant(A.king.bright.hist, .99); row('H17', 'Games flipped by a targeted action of a player under 5% equity; such actions per game', P(a) + '; ' + f2(A.king.low / A.king.games), '≤ 5%', [[a, 0, 5]]); row('H18', 'Glow the Brightest loses to hexes per challenge (mean / p99)', f2(b) + ' / ' + c, '≤ 1.0 / ≤ 4', [[b, 0, 1], [+c, 0, 4]]); }
  if (H.rune.claims) { const pt = H.rune.patterns, tot = Object.values(pt).reduce((a, b) => a + b, 0), a = pc(H.rune.contested, H.rune.claims), b = pc((pt.run4 || 0) + (pt.four || 0), tot); row('H20', 'Rune contested claims; weaves with a Run of 4 or Four of a Kind', P(a) + '; ' + P(b), '20–45%; ≤ 10%', [[a, 20, 45], [b, 0, 10]]); }
  { const ks = Object.values(A.keeper), a = pc(ks.reduce((t, x) => t + x.w, 0), ks.reduce((t, x) => t + x.n, 0)), b = H.keeperGlow / A.done; row('H22', 'Keeper win rate; Keeper\'s Pride + creature Glow per game', P(a) + '; ' + f2(b), '≤ baseline + 5 pp; ≤ 6', [[a, 0, base + 5], [b, 0, 6]]); }
  { const vs = Object.keys(A.villain).sort(), d = vs.map(v => A.villain[v].dusk / A.villain[v].n); row('H23', 'Mean Dusk at the finale per villain', vs.map((v, i) => v + ' ' + f1(d[i])).join(', '), '4–9 each', d.map(x => [x, 4, 9])); }
  { const T = pace(A), a = A.perPlayerActs / A.done / T.at(.6), b = pc(A.tweaks - A.tweaksUsed, A.tweaks); row('H24', 'Decisions per player-minute (at 60% of timers); timer minutes if all run out; Tweak windows nobody used', f1(a) + '; ' + f1(T.max) + '; ' + P(b), '≥ 2.0; 24–32; < 50% empty', [[a, 2, I], [T.max, 24, 32], [b, 0, 50]]); }
  return out;
}
const verdict = r => (!r.of ? '–' : r.ok === r.of ? 'pass' : r.ok ? 'part (' + r.ok + '/' + r.of + ')' : 'miss');
function hypotheses(A, opt) {
  return ['### Hypotheses H1–H24 (RULES.md §15)', '| ID | metric | simulated | pass band | verdict |', '|---|---|---|---|---|'].concat(hypoRows(A, opt).map(r => '| ' + [r.id, r.what, r.val, r.band, verdict(r)].join(' | ') + ' |'));
}
'''
s=s[:i]+new+s[j:]
# ---- the suite
a="if (!isMainThread) {\n  parentPort.postMessage"
assert s.count(a)==1
s=s.replace(a,r'''/* softmax temperature that best explains who won, given the lanterns at each stage (one value per stage) */
function fitTau(snaps) {
  const out = []; const n = snaps.length ? Math.max(...snaps.map(x => x[0].length)) : 0;
  for (let t = 0; t < n; t++) { let best = 9, bl = Infinity; for (let tau = 2; tau <= 20; tau += .5) { let l = 0, c = 0; for (const [sn, w] of snaps) if (sn[t]) { l -= Math.log(Math.max(1e-9, equity(sn[t], w, tau))); c++; } if (c && l < bl) { bl = l; best = tau; } } out.push(best); }
  return out;
}
/* every table the bands need, then one pass/fail table: mixed tables of the 8 strategies next to four Experts */
async function runBands(opt) {
  const G = opt.games, N = opt.players, L = [], say = x => { L.push(x); if (!opt.quiet) console.log(x); };
  const run = (name, games, over) => { process.stderr.write(name + ' ' + games + ' games\n'); return runParallel(Object.assign({}, opt, { games: Math.max(40, Math.round(games)), check: false, king: false, die: false, duelStat: false }, over)); };
  const win = (A, p) => 100 * A.pol[p].w / A.pol[p].n, P = x => x.toFixed(1) + '%', first = (A, p, c) => 100 * A.chPol[p][c].first / A.chPol[p][c].n, gl = (A, p, c) => A.chPol[p][c].glow / A.chPol[p][c].n;
  const all = await run('mixed', G, { mix: 'all8' }), exp = await run('experts', G / 4, { mix: 'expert', duelStat: true });
  const tau = fitTau(all.snaps); while (tau.length < 6) tau.push(tau[tau.length - 1] || 6);
  const king = await run('kingmaking', G / 10, { mix: 'all8', king: true, tau }), kingX = await run('kingmaking (experts)', G / 20, { mix: 'expert', king: true, tau });
  all.king = king.king; exp.king = kingX.king;
  const die = [await run('extra die', G / 2, { mix: 'all8', die: true }), await run('extra die (experts)', G / 4, { mix: 'expert', die: true })].map(A => A.die[1][1] / A.die[1][0] - A.die[0][1] / A.die[0][0]);
  const three = 'expert'.concat(',expert'.repeat(N - 2)), vs = {}; for (const p of ['default', 'random']) vs[p] = win(await run(p + ' v Experts', G / 5, { mix: p + ',' + three }), p);
  const caut = win(await run('Expert v cautious', G / 5, { mix: 'expert' + ',cautious'.repeat(N - 1) }), 'expert');
  const duel = {}; for (const p of ['duelhigh', 'duellow', 'duelany']) duel[p] = first(await run('duel ' + p, G / 5, { players: 2, mix: 'expert,expert/' + p, timetable: ['duel'] }), 'expert/' + p, 'duel');
  const wd = {}; for (const p of ['ward0', 'ward2', 'ward3']) { const A = await run('warding ' + p, G / 10, { mix: 'expert/' + p + ',' + three, timetable: ['warding'] }); wd[p] = [gl(A, 'expert/' + p, 'warding'), gl(A, 'expert', 'warding')]; }
  const h9 = await runH9(Object.assign({}, opt, { games: Math.max(40, Math.round(G / 20)) }));
  say('# Bands H1–H24: ' + N + ' players, ' + G + ' mixed games' + (opt.set.length ? ', overrides `' + opt.set.join(' ') + '`' : '')); say('');
  for (const [nm, A] of [['mixed', all], ['experts', exp], ['kingmaking', king]]) say(nm + ': ' + A.games + ' games, stuck ' + A.stuck + ', refused ' + A.errN + ', invariant violations ' + A.invN);
  say('Win rates in mixed tables: ' + Object.keys(all.pol).sort((a, b) => win(all, b) - win(all, a)).map(p => p + ' ' + P(win(all, p))).join(', ') + ' (no strategy above 35%, Expert 38%).'); say('');
  say('| ID | metric | band | mixed tables | | four Experts | |'); say('|---|---|---|---|---|---|---|');
  const a = hypoRows(all, opt), b = hypoRows(exp, opt), extra = { H4: () => 'fixed splits against an Expert, share of duels won: high ' + P(duel.duelhigh) + ', low ' + P(duel.duellow) + ', random ' + P(duel.duelany) + ' (band ≤ 45%)', H6: () => 'Glow of always 0 / 2 / 3 Light against three Experts: ' + ['ward0', 'ward2', 'ward3'].map(p => wd[p][0].toFixed(2) + ' v ' + wd[p][1].toFixed(2)).join(', '), H16: () => 'one extra Resolve die given at random is worth ' + die[0].toFixed(2) + ' Glow (Experts ' + die[1].toFixed(2) + '; band 1.2–2.0)' };
  for (let i = 1; i <= 24; i++) {
    const id = 'H' + i, x = a.find(r => r.id === id), y = b.find(r => r.id === id), r = x || y;
    if (r) say('| ' + [id, r.what, r.band, x ? x.val : '–', x ? verdict(x) : '', y ? y.val : '–', y ? verdict(y) : ''].join(' | ') + ' |');
    if (id === 'H19') say('| H19 | Ghost against ' + (N - 1) + ' Experts; Random against the same | 3–8%, never above Random | ' + P(vs.default) + '; ' + P(vs.random) + ' | ' + (vs.default >= 3 && vs.default <= 8 && vs.default <= vs.random ? 'pass' : 'miss') + ' | | |');
    if (id === 'H21') say('| H21 | Random against ' + (N - 1) + ' Experts; Expert against ' + (N - 1) + ' Cautious | 5–12%; ≤ 45% | ' + P(vs.random) + '; ' + P(caut) + ' | ' + ((vs.random >= 5 && vs.random <= 12) + (caut <= 45)) + '/2 | | |');
    if (extra[id]) say('| ' + id + ' | ' + extra[id]() + ' | | | | | |');
  }
  say(''); say('Equity temperature per stage (fitted): ' + tau.join(', ') + '.'); say(''); say(h9Report(h9, Object.assign({}, opt, { games: Math.round(G / 20) })));
  return L.join('\n');
}
'''+a)
b="  if (opt.h9) {\n"
assert s.count(b)==1
s=s.replace(b,"  if (opt.bands) {\n    runBands(opt).then(txt => { if (opt.md) fs.writeFileSync(opt.md, txt + '\\n'); console.log('(' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)'); }).catch(e => { console.error(e); process.exit(1); });\n  } else if (opt.h9) {\n")
open(F,'w',encoding='utf-8').write(s)
