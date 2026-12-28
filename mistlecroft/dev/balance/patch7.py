import sys
F='/home/user/claude-favourites/mistlecroft/src/10_engine.js'
s=open(F,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    c=s.count(a)
    if c!=n: print('COUNT',c,'expected',n,'::',a[:140]); sys.exit(1)
    s=s.replace(a,b)
rep("""    let gilded = 0;   // gild first""","""    const kept = [];   // a Collector still building the set spends only duplicates (unless it can no longer finish)
    if (P.amb === 'collector' && !P.st.collector && !(cor.last && new Set(ings).size < k.AMB.collector) && R.next() < .3 + pol.amb) for (const x of new Set(ings)) { kept.push(x); removeOne(ings, x); }
    let gilded = 0;   // gild first""")
rep("    while (ings.length > satchelCap(g)) { const x = ings.slice().sort(","    while (ings.length && ings.length + kept.length > satchelCap(g)) { const x = ings.slice().sort(")
open(F,'w',encoding='utf-8').write(s)
F='/home/user/claude-favourites/mistlecroft/tools/sim.js'
s=open(F,encoding='utf-8').read()
rep("|| (x.byPol[r.seats[i]] = { n: 0, met: 0 }); bp.n++; if (a.met) bp.met++;","|| (x.byPol[r.seats[i]] = { n: 0, met: 0, win: 0 }); bp.n++; if (a.met) bp.met++; if (i === w) bp.win++;")
rep("for (const id of ids) { const d = 100 * A.amb[id].win / A.amb[id].n - base;","for (const id of ids) { const x = A.amb[id]; let ex = 0; for (const p in x.byPol) ex += x.byPol[p].n * A.pol[p].w / A.pol[p].n; const d = 100 * (x.win - ex) / x.n; void base;   // against the same bots' own average, so a badly played seat does not count against its Ambition\n    ")
rep("| ambition | held | achieved | holder win rate | achieved by policy |'); L.push('|---|---|---|---|---|');","| ambition | held | achieved | holder win rate | versus the same bots on average | achieved by policy |'); L.push('|---|---|---|---|---|---|');\n  const abs = ambStats(A, 100 / N);")
rep("' | ' + pct(x.win, x.n) + ' | ' + pols.filter(p => x.byPol[p])","' | ' + pct(x.win, x.n) + ' | ' + abs.rows[id][2].toFixed(1) + ' pp | ' + pols.filter(p => x.byPol[p])")
open(F,'w',encoding='utf-8').write(s)
