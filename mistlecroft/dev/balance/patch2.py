import sys
F='/home/user/claude-favourites/mistlecroft/src/10_engine.js'
s=open(F,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    c=s.count(a)
    if c!=n: print('COUNT',c,'expected',n,'::',a[:140]); sys.exit(1)
    s=s.replace(a,b)
rep("""      case 'library': task(g, pid, { t: 'take', from: drawN(g, R, 1), n: 1, src: 'tailwind' }); break;
      case 'greenhouse': case 'apothecary': addIngs(g, pid, randIngs(R, 1)); break;""","""      case 'library': task(g, pid, { t: 'take', from: drawN(g, R, k.SHELF[g.N] || 3), n: 1, src: 'tailwind' }); break;   // "each takes 1" from a shelf
      case 'greenhouse': task(g, pid, { t: 'ings', n: 1, src: 'tailwind' }); break;
      case 'apothecary': addIngs(g, pid, randIngs(R, 1)); break;""")
open(F,'w',encoding='utf-8').write(s)
