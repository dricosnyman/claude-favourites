import sys
F='/home/user/claude-favourites/mistlecroft/src/10_engine.js'
s=open(F,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    c=s.count(a)
    if c!=n: print('COUNT',c,'expected',n,'::',a[:140]); sys.exit(1)
    s=s.replace(a,b)
X=open('/tmp/claude-0/s/935337507796/scratchpad/balance/expert.js',encoding='utf-8').read()
rep("  /* PREPARED attachments for a challenge Choose step","%%X%%\n  /* PREPARED attachments for a challenge Choose step")
s=s.replace("%%X%%",X)
rep("finale: 'expert', expert: true, pcast: .45 }","finale: 'nash', expert: true, pcast: .45 }")
rep("        const choice = CHB[ch.id](S, g, ch, pid, pol, R);\n        const prep = botPrepared(S, g, ch, pid, pol, R);","        const choice = ((pol.expert && XP[ch.id]) || CHB[ch.id])(S, g, ch, pid, pol, R);\n        const prep = botPrepared(S, g, ch, pid, pol, R, choice);")
rep("function botPrepared(S, g, ch, pid, pol, R) {","function botPrepared(S, g, ch, pid, pol, R, choice) {")
rep("""    const val = c => {
      switch (c.fx) {
        case 'glow': return 9;""","""    const last = xLastRound(g, ch, choice), wait = pol.expert && !pol.early && !last;   // the Expert keeps placement effects for the last round, when the standings are known
    const pp0 = pol.expert && !wait && !C.glowOf ? xPlaceP(g, ch, pid, R) : null;
    let shadeT = null;
    const val = c => {
      if (wait && ['lowlight', 'starlure', 'mirrorshade'].includes(c.fx)) return 0;
      if (pp0) switch (c.fx) {
        case 'lowlight': return (c.gold ? 4 : 3) * pp0.low * 1.25;
        case 'starlure': return (3 * pp0.first + (c.gold ? 1 * (1 - pp0.first) : 0)) * 1.25;
        case 'mirrorshade': { let b = 0; for (const p of rivals(g, pid)) if (pp0.aw[p] - pp0.aw[pid] > b) { b = pp0.aw[p] - pp0.aw[pid]; shadeT = p; } return b; }
      }
      switch (c.fx) {
        case 'glow': return 9;""")
rep("const x = fillParams(S, g, pid, c, pol, R, ch, lead);\n      if (x) casts.push(x);\n      if (casts.length >= 3) break;","const x = fillParams(S, g, pid, c, pol, R, ch, lead);\n      if (x && c.fx === 'mirrorshade' && shadeT) x.target = shadeT;\n      if (x) casts.push(x);\n      if (casts.length >= 3) break;")
rep("if (c.src === 'spell') { if (spells >= pp.limit - pp.cast) continue; if (v < 1 || R.next() > pol.pcast + (v - 1.4) * .3) continue; spells++; }\n      else if (c.src === 'potion') { if (c.fx !== 'glow' && (v < 1.2 || R.next() > .35 + v * .1 - pol.hoard * .3)) continue; }",
"const sure = pp0 && ['lowlight', 'starlure', 'mirrorshade'].includes(c.fx) ? v >= (g.ci >= g.nch - 1 ? .8 : 1.7) : null;   // the Expert casts these on their expected value, not on a coin\n      if (c.src === 'spell') { if (spells >= pp.limit - pp.cast) continue; if (sure === false || sure == null && (v < 1 || R.next() > pol.pcast + (v - 1.4) * .3)) continue; spells++; }\n      else if (c.src === 'potion') { if (sure === false || sure == null && c.fx !== 'glow' && (v < 1.2 || R.next() > .35 + v * .1 - pol.hoard * .3)) continue; }")
rep("    switch (pol.finale) {\n      case 'random'","    switch (pol.finale) {\n      case 'nash': { const x = finSolve(S, g)[pid]; n = x.opts[xDraw(x.w, R)]; break; }\n      case 'random'")
# policy variants
rep("    if (fin) p.finale = fin;\n","    if (fin && VARIANT[fin]) Object.assign(p, VARIANT[fin]); else if (fin) p.finale = fin;\n")
rep("  const POLX = {};\n","  const POLX = {};\n  /* test variants for the simulator: a fixed Duel split, a fixed Warding commitment, placement spells cast without waiting */\n  const VARIANT = { duelhigh: { split: 'high' }, duellow: { split: 'low' }, duelany: { split: 'any' }, ward0: { ward: 0 }, ward2: { ward: 2 }, ward3: { ward: 3 }, early: { early: true } };\n")
# doors: how likely am I to be alone?
rep("  function botDoors(S, g, pid, pol, R) {\n    const cor = g.cor, P = g.P[pid], N = g.N, D = cor.doors.length;","""  /* a quantal-response model of where rivals go, from public information only: door values if alone / shared, and Passages */
  function doorOdds(g, pid) {
    const cor = g.cor, k = kOf(g), ds = cor.doors, L = {}, H = {};
    const lone = { library: 3.6, greenhouse: 2.6, study: 2.8, well: k.WELL_LONE * .6 + k.WELL_LONE_GLOW, trophy: k.TROPHY_LONE, menagerie: k.MENAG_LONE_BOND * .7, apothecary: 3.2, bellrope: k.BELL_LONE_GLOW + .5 }, shared = { library: 1.7, greenhouse: .8, study: .6, well: .6, trophy: 1, menagerie: .7, apothecary: 1.5, bellrope: 1.1 };
    for (const d of ds) { L[d] = lone[d] || 2; H[d] = shared[d] || .7; if (d === cor.dark) { H[d] = L[d] - .4; L[d] = 2 * L[d] - .4; } if (d === 'crown') { L[d] = H[d] = Math.max(...ds.filter(x => x !== 'crown').map(x => lone[x] || 2)) - 1.6; } }
    let q = {}; for (const d of ds) q[d] = 1 / (ds.length + 1); let ps = 1 / (ds.length + 1);
    const others = rivals(g, pid), n = others.length, can = others.filter(p => g.P[p].passes > 0).length / Math.max(1, n);
    for (let it = 0; it < 12; it++) { const w = {}, wp = can * Math.exp(2.6); let t = wp; for (const d of ds) { const a = Math.pow(1 - q[d], n); w[d] = Math.exp(a * L[d] + (1 - a) * H[d]); t += w[d]; } for (const d of ds) q[d] = .5 * q[d] + .5 * w[d] / t; ps = .5 * ps + .5 * wp / t; }
    const o = {}; for (const d of ds) o[d] = Math.pow(1 - q[d], n); return o;
  }
  function botDoors(S, g, pid, pol, R) {
    const cor = g.cor, P = g.P[pid], N = g.N, D = cor.doors.length, odds = pol.expert ? doorOdds(g, pid) : null;""")
rep("const pAlone = d === 'library' ? .3 : Math.pow(1 - 1 / D, N - 1);","const pAlone = odds ? odds[d] : d === 'library' ? .3 : Math.pow(1 - 1 / D, N - 1);")
rep("choicesFor, castable, eventText, validateTweak, ownRefs }","choicesFor, castable, eventText, validateTweak, ownRefs, duelSolve, wardSolve, finSolve, mirrorMix }")
open(F,'w',encoding='utf-8').write(s)
