import sys
F='/home/user/claude-favourites/mistlecroft/src/10_engine.js'
s=open(F,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    c=s.count(a)
    if c!=n: print('COUNT',c,'expected',n,'::',a[:140]); sys.exit(1)
    s=s.replace(a,b)
rep("WARD_BASE: 2, WARD_HOLD: 4, WARD_CRAVEN: 3,","WARD_BASE: { 2: 4, 3: 3, 4: 2, 5: 0, 6: -3 }, WARD_HOLD: 4, WARD_CRAVEN: 1,")
rep("  const CH = {","  const wardBase = g => { const b = kOf(g).WARD_BASE; return typeof b === 'object' ? (b[g.N] || 0) : b; };\n  const CH = {",1) if s.count("  const CH = {")==1 else None
s=s.replace("rd.strengthBase = k.WARD_BASE;","rd.strengthBase = wardBase(g);").replace("base: k.WARD_BASE, total: sum(rd.strength) + k.WARD_BASE });","base: rd.strengthBase, total: sum(rd.strength) + rd.strengthBase });")
s=s.replace("[g.N, g.kkey, kOf(g).WARD_BASE,","[g.N, g.kkey, wardBase(g),").replace("let str = k.WARD_BASE; for","let str = wardBase(g); for")
open(F,'w',encoding='utf-8').write(s)
