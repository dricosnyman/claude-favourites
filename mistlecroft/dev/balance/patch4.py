import sys
F='/home/user/claude-favourites/mistlecroft/src/10_engine.js'
s=open(F,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    c=s.count(a)
    if c!=n: print('COUNT',c,'expected',n,'::',a[:140]); sys.exit(1)
    s=s.replace(a,b)
rep("  const xBest = (vals, R, noise)","  /* the last solution of each kind is kept: every Expert at the table faces the same public game, so it is solved once */\n  const xMemo = {};\n  function xOnce(kind, key, fn) { const m = xMemo[kind]; if (m && m.key === key) return m.v; const v = fn(makeRng(hashStr(key), 3, 1, 4)); xMemo[kind] = { key, v }; return v; }\n  const xBest = (vals, R, noise)")
rep("  function wardSolve(g, ch, R) {\n    const k = kOf(g), d = ch.data, ids = g.order,","  const wardSolve = (g, ch) => xOnce('ward', [g.N, g.kkey, kOf(g).WARD_BASE, kOf(g).WARD_CRAVEN, kOf(g).WARD_VALIANT, kOf(g).WARD_HOLD, ch.round, g.seed, JSON.stringify([ch.data.light, ch.data.pts, ch.data.total])].join('|'), R => wardSolve_(g, ch, R));\n  function wardSolve_(g, ch, R) {\n    const k = kOf(g), d = ch.data, ids = g.order,")
rep("wardSolve(g, ch, R)[pid]","wardSolve(g, ch)[pid]")
rep("  let xFinKey = '', xFinSol = null;\n","")
rep("    if (key === xFinKey) return xFinSol;\n    const R = makeRng(hashStr(key), 3, 1, 4), N","    return xOnce('fin', key, R => finSolve_(g, T, R));\n  }\n  function finSolve_(g, T, R) {\n    const fin = g.fin, k = kOf(g), ids = g.order, N")
rep("    xFinKey = key; xFinSol = sol; return sol;","    return sol;")
rep("""      const k = kOf(g), o = ch.rd.offer, left = k.RUNE_ROUNDS - ch.round, G = {}, freq = {};""","""      const o = ch.rd.offer, freq = xOnce('rune', [g.seed, ch.round, o.join(''), JSON.stringify(ch.data.runes)].join('|'), R1 => runeSolve(g, ch, R1));
      const w = freq[pid].map(x => x - 1), t = sum(w); return { rune: xDraw(w.map(x => (x / t < .05 ? 0 : x)), R) };
    }
  };
  function runeSolve(g, ch, R) {
      const k = kOf(g), o = ch.rd.offer, left = k.RUNE_ROUNDS - ch.round, G = {}, freq = {};""")
rep("""freq[p][xBest(u, R, .02)]++; }
      const w = freq[pid].map(x => x - 1), t = sum(w); return { rune: xDraw(w.map(x => (x / t < .05 ? 0 : x)), R) };
    }
  };""","""freq[p][xBest(u, R, .02)]++; }
      return freq;
  }""")
rep("  function duelSolve(g, ch, iters) {","  const duelSolve = (g, ch) => xOnce('duel', [g.seed, ch.round, JSON.stringify(g.order.map(p => duelVals(ch, p)))].join('|'), () => duelSolve_(g, ch, 60));\n  function duelSolve_(g, ch, iters) {")
rep("duelSolve(g, ch, 60)[pid]","duelSolve(g, ch)[pid]")
open(F,'w',encoding='utf-8').write(s)
