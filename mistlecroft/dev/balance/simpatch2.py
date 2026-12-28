import sys,re
F='/home/user/claude-favourites/mistlecroft/tools/sim.js'
s=open(F,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    c=s.count(a)
    if c!=n: print('COUNT',c,'expected',n,'::',a[:140]); sys.exit(1)
    s=s.replace(a,b)
def cut(a,b,new):
    global s
    i=s.index(a); j=s.index(b,i); s=s[:i]+new+s[j:]
rep("\n  out.snaps = S.log.filter(e => e.t === 'awards').map(e => e.glow ? ids.map(p => e.glow[p]) : null);","")
rep("    lastStepId = s.id; st.steps++;","    lastStepId = s.id; st.steps++;\n    if (s.type === 'brief') st.snaps.push(ids.map(p => S.g.P[p].glow));")
rep("  st.lead = 0; st.dur = {}; st.duel = [0, 0];","  st.lead = 0; st.dur = {}; st.duel = [0, 0]; st.snaps = [];")
# ---- metrics
rep("  m.spire = { glide: 0, dive: 0, slip: 0 };","  m.spire = { glide: 0, dive: 0, slip: 0, mg: 0, md: 0, ms: 0 };")
rep("m.ward = { waves: 0, holds: 0 };","m.ward = { waves: 0, holds: 0, same: 0, light: [0, 0, 0, 0, 0] };\n  m.plans = {}; m.unspent = 0;")
rep("for (const p in e.choice) m.spire[e.choice[p]]++; break;","for (const p in e.choice) { m.spire[e.choice[p]]++; m.spire['m' + e.choice[p][0]] += e.moves[p]; } break;")
rep("case 'ward': m.ward.waves++; if (e.hold) m.ward.holds++; break;","case 'ward-roll': { const v = Object.values(e.commit); m.ward.waves++; if (v.every(x => x === v[0])) m.ward.same++; for (const x of v) m.ward.light[x]++; break; }\n      case 'ward': if (e.hold) m.ward.holds++; break;\n      case 'commit': for (const p in e.commit) (plan[p] = plan[p] || []).push(e.commit[p]); break;")
rep("  let caulIngs = null, wager = null;","  let caulIngs = null; const plan = {};")
rep("  const fin = g.fin, pre = g.snaps.prefin;","  const fin = g.fin, pre = g.snaps.prefin;\n  for (const p in plan) { const D = fin.start[p] || 1, f = plan[p].map(x => x / D), mx = Math.max(...f), i = f.indexOf(mx), used = f.reduce((a, b) => a + b, 0); const name = used < .5 ? 'holds back' : mx / used < .5 ? 'spreads' : ['early', 'middle', 'late', 'last'][i]; m.plans[name] = (m.plans[name] || 0) + 1; }")
# ---- aggregation
rep("spire: { glide: 0, dive: 0, slip: 0 }, pantry","spire: { glide: 0, dive: 0, slip: 0, mg: 0, md: 0, ms: 0 }, plans: {}, pantry")
rep("ward: { waves: 0, holds: 0 }, beast","ward: { waves: 0, holds: 0, same: 0, light: [0, 0, 0, 0, 0] }, beast")
rep("tMax: 0, tTyp: 0,","tMax: 0, lead: 0, dur: {}, duel: [0, 0], king: { games: 0, casts: 0, low: 0, flips: 0, flipGames: 0, bright: { n: 0, sum: 0, hist: {} }, ids: {} }, die: [[0, 0], [0, 0]], snaps: [], chPol: {},")
rep("A.tMax += r.st.timerMax; A.tTyp += r.st.timerTypical;","""A.tMax += r.st.timerMax; A.lead += r.st.lead; for (const t in r.st.dur) A.dur[t] = (A.dur[t] || 0) + r.st.dur[t]; A.duel[0] += r.st.duel[0]; A.duel[1] += r.st.duel[1];
  if (r.st.die) { const [i, on] = r.st.die, mean = r.finGlow.reduce((a, b) => a + b, 0) / N; A.die[on][0]++; A.die[on][1] += r.finGlow[i]; void mean; }
  if (A.snaps.length < 6000) A.snaps.push([r.st.snaps.concat([r.m.pre]), w]);
  if (r.king) { const Z = A.king; Z.games++; Z.casts += r.king.casts; Z.low += r.king.low; Z.flips += r.king.flips; if (r.king.flips) Z.flipGames++; for (const id in r.king.ids) { const z = Z.ids[id] || (Z.ids[id] = [0, 0, 0]); r.king.ids[id].forEach((v, i) => { z[i] += v; }); } for (let c = 0; c < r.challenges.length; c++) { const v = Math.round((r.king.bright[c] || 0) * 10) / 10; Z.bright.n++; Z.bright.sum += v; Z.bright.hist[v] = (Z.bright.hist[v] || 0) + 1; } }
  for (const c of r.challenges) c.pos.forEach((p, i) => { const o = A.chPol[r.seats[i]] || (A.chPol[r.seats[i]] = {}), x = o[c.id] || (o[c.id] = { n: 0, first: 0, glow: 0, score: 0 }); x.n++; const tie = c.pos.filter(q => q === 1).length; if (p === 1) x.first += 1 / tie; x.score += c.score[i]; });
  r.challenges.forEach((c, ci) => { for (let i = 0; i < N; i++) A.chPol[r.seats[i]][c.id].glow += r.chGlow[i][ci] || 0; });""")
rep("    for (const k of ['glide', 'dive', 'slip']) H.spire[k] += m.spire[k];","    for (const k in m.spire) H.spire[k] += m.spire[k];\n    for (const k in m.plans) H.plans[k] = (H.plans[k] || 0) + m.plans[k];")
rep("H.ward.holds += m.ward.holds;","H.ward.holds += m.ward.holds; H.ward.same += m.ward.same; m.ward.light.forEach((v, i) => { H.ward.light[i] += v; });")
rep("if (k === 'pairs') {","if (k === 'snaps') { a[k] = (a[k] || []).concat(b[k]).slice(0, 24000); continue; } if (k === 'pairs') {")
# ---- report
rep("tgt('Most finale Glow wins the game', pct(A.finTop[1], A.finTop[0]), '35–55%');\n  tgt('Last Light winner wins the game', pct(A.ll[1], A.ll[0]), '≤ 45%');\n  tgt('Heart falls', pct(A.fallen, A.done), '75–90%');","tgt('Most finale Glow wins the game', pct(A.finTop[1], A.finTop[0]), '(no band)');\n  tgt('Last Light winner wins the game', pct(A.ll[1], A.ll[0]), '≤ 40%');\n  tgt('Heart falls', pct(A.fallen, A.done), '80–95%');")
rep("'≤10% / 35–50% / 40–55%'","'≤ 5% / 30–50% / 35–55%'")
cut("  const mins = A.tTyp / A.done / 60000, minsMax","  L.push('');\n  L.push(hypotheses","""  const T = pace(A);
  L.push('Player actions per game ' + (A.acts / A.done).toFixed(0) + ' (' + (A.perPlayerActs / A.done).toFixed(0) + ' per player), system actions ' + (A.sys / A.done).toFixed(1) + ', steps ' + (A.steps / A.done).toFixed(0) + '. ' +
    'Timer budget per game: **' + T.max.toFixed(1) + ' min** if every timer runs out; animations ' + T.lead.toFixed(1) + ' min of that. Players who use 60% of each timer: **' + T.at(.6).toFixed(1) + ' min**. Decisions per player-minute at 60%: ' + ((A.perPlayerActs / A.done) / T.at(.6)).toFixed(1) + '.');
  L.push('Minutes of timer per game by step: ' + Object.keys(A.dur).sort((a, b) => A.dur[b] - A.dur[a]).map(t => t + ' ' + (A.dur[t] / A.done / 60000).toFixed(1)).join(', ') + '.');
""")
rep("function quant(hist, q) {","""function pace(A) { const n = A.done * 60000, d = Object.values(A.dur).reduce((a, b) => a + b, 0) / n, lead = A.lead / n; return { max: A.tMax / n, lead, at: f => lead + f * d }; }
function quant(hist, q) {""")
rep("each 15–60%');\n  if (H.pantry","each 15–60%; ±1');\n  if (H.pantry")
rep("row('H1', 'Spire Glide / Dive / Slip share', [sp.glide, sp.dive, sp.slip].map(x => pct(x, spT)).join(' / '),","row('H1', 'Spire Glide / Dive / Slip share; mean lap', [sp.glide, sp.dive, sp.slip].map(x => pct(x, spT)).join(' / ') + '; ' + [sp.mg / sp.glide, sp.md / sp.dive, sp.ms / sp.slip].map(x => x.toFixed(1)).join(' / '),")
rep("  row('H4', 'Duel of Lanterns split mix', 'n/a (challenge not in v1.0 rules)', '≥ 30% mixed');","  if (A.duel[0]) row('H4', 'Duel positions whose equilibrium split is mixed', pct(A.duel[1], A.duel[0]), '≥ 30%');")
rep("row('H6', 'Warding hold rate per wave', pct(H.ward.holds, H.ward.waves), '45–65%');","row('H6', 'Warding hold rate per wave; everyone commits the same; Light committed 0/1/2/3/4', pct(H.ward.holds, H.ward.waves) + '; ' + pct(H.ward.same, H.ward.waves) + '; ' + H.ward.light.map(x => pct(x, H.ward.light.reduce((a, b) => a + b, 0))).join(' / '), '45–65%');")
rep("  row('H9', 'Finale: pure policy best-replies to itself?', 'run `--h9` (matrix)', 'no pure symmetric NE');","  { const t = Object.values(H.plans).reduce((a, b) => a + b, 0); row('H9', 'Finale plans played', Object.keys(H.plans).sort((a, b) => H.plans[b] - H.plans[a]).map(k => k + ' ' + pct(H.plans[k], t)).join(', '), '≥ 3 plans with ≥ 10%'); }")
cut("  if (ambs.length) {","  const hs = Object.keys(A.house);","""  if (ambs.length) { const x = ambStats(A, base); row('H14', 'Ambition achieved: Ambition bot / other bots (min–max); worst holder deviation', (x.focus.length ? Math.min(...x.focus).toFixed(0) + '–' + Math.max(...x.focus).toFixed(0) + '%' : 'not seated') + ' / ' + Math.min(...x.others).toFixed(0) + '–' + Math.max(...x.others).toFixed(0) + '%; ' + x.dev.toFixed(1) + ' pp (' + x.devId + ')', '35–65% / 20–55%; ±4 pp'); }
""")
rep("  row('H17', 'Kingmaking flips', 'not measured (needs equity estimates)', '≤ 5%');\n  if (H.hexB.n)","  if (A.king.games) row('H17', 'Games flipped by a targeted action of a player under 5% equity; such actions per game', pct(A.king.flipGames, A.king.games) + '; ' + (A.king.low / A.king.games).toFixed(2), '≤ 5%');\n  if (A.king.games) row('H18', 'Glow the Brightest loses to hexes per challenge (mean / p99)', (A.king.bright.sum / A.king.bright.n).toFixed(2) + ' / ' + quant(A.king.bright.hist, .99), '≤ 1 / ≤ 4');\n  else if (H.hexB.n)")
rep("'≤ 1 Glow / ≤ 4 Glow (pips here)'","'(pips; run --king for Glow)'")
rep("  row('H19', 'Ghost (default) vs 3 Experts', 'run `--mix default,expert,expert,expert`', '3–8%, ≤ Random');\n","")
rep("  row('H21', 'Random vs 3 Experts; Expert vs 3 Cautious', 'run the two mixes', 'Random 5–12%; Expert ≤ 45%');\n","")
cut("  const mins = A.tTyp / A.done / 60000; row('H24'","  return L;\n}","""  const T = pace(A); row('H24', 'Decisions per player-minute (60% of timers); timer minutes if all run out; Tweak windows nobody used', ((A.perPlayerActs / A.done) / T.at(.6)).toFixed(1) + '; ' + T.max.toFixed(1) + '; ' + pct(A.tweaks - A.tweaksUsed, A.tweaks), '≥ 2.0; 24–32; auto-skip working');
""")
rep("function hypotheses(A, opt) {","""function ambStats(A, base) {
  const ids = Object.keys(A.amb), rate = (x, ps) => { let n = 0, m = 0; for (const p in x.byPol) if (ps(p)) { n += x.byPol[p].n; m += x.byPol[p].met; } return n ? 100 * m / n : null; };
  const o = { focus: ids.map(id => rate(A.amb[id], p => p === 'ambition')).filter(x => x != null), others: ids.map(id => rate(A.amb[id], p => p !== 'ambition' && p !== 'random')).filter(x => x != null), dev: 0, devId: '', rows: {} };
  for (const id of ids) { const d = 100 * A.amb[id].win / A.amb[id].n - base; o.rows[id] = [rate(A.amb[id], p => p === 'ambition'), rate(A.amb[id], p => p !== 'ambition' && p !== 'random'), d]; if (Math.abs(d) > Math.abs(o.dev)) { o.dev = d; o.devId = id; } }
  return o;
}
function hypotheses(A, opt) {""")
rep("### Critic hypotheses (CRITIQUE.md §6) under the current rules and bots","### Hypotheses H1–H24 (RULES.md §15)")
# ---- H9
rep("const plans = ['spread', 'smart', 'allin', 'late', 'expert'];","const plans = ['spread', 'smart', 'allin', 'burst', 'late', 'nash'];")
rep("const selfBR = r.plans.filter(p => best[p] === p);","const selfBR = r.plans.filter(p => best[p] === p && p !== 'nash');")
# ---- tests now live in tools/test.js
cut("/* ------------------------------------------------------------------ unit tests */","/* ------------------------------------------------------------------ main / workers */","")
open(F,'w',encoding='utf-8').write(s)
