import sys
F='/home/user/claude-favourites/mistlecroft/src/10_engine.js'
s=open(F,encoding='utf-8').read()
i=s.index("    beast(S, g, ch, pid, pol, R) {\n      const k = kOf(g), c = CH.beast.candidates(ch, pid), P = g.P[pid], pay =")
j=s.index("    cauldron(S, g, ch, pid, pol, R) {",i)
s=s[:i]+"""    beast(S, g, ch, pid, pol, R) {
      const k = kOf(g), c = CH.beast.candidates(ch, pid), P = g.P[pid], n = c.length, f = beastSolve(g);
      const testable = Array.from(new Set(P.ings)).filter(x => c.includes(x)), can = ch.data.tested[pid] < k.BEAST_TESTS && testable.length > 0;
      const go = ch.round >= k.BEAST_ROUNDS || n === 1 ? 1 : ch.round === 1 ? f[0] : sum(f.slice(Math.min(5, n))) / Math.max(1e-9, sum(f.slice(1)));
      if (R.next() < go) return { guess: R.pick(c) };
      return can ? { sniff: true, test: R.pick(testable) } : { sniff: true };
    },
"""+s[j:]
# solver placed before wardSolve
a="  const wardSolve = (g, ch) => xOnce("
assert s.count(a)==1
s=s.replace(a,"""  /* The Beast: policy 0 guesses at once; policy n (1–5) sniffs, then guesses in round 2 if at most n ingredients are left. Fictitious play on placement awards. */
  const beastSolve = g => xOnce('beast', [g.N, g.kkey, kOf(g).BEAST_TWO_FROM, kOf(g).BEAST_TESTS, kOf(g).BEAST_START_CLUES].join('|'), R => {
    const k = kOf(g), S = k.BEAST_SCORES, two = (7 - k.BEAST_TWO_FROM) / 6, f = Array(6).fill(1), u = Array(6).fill(0);
    const play = a => {
      let n = 6 - k.BEAST_START_CLUES, t = k.BEAST_TESTS; if (a === 0) return R.next() < 1 / n ? S[0] : 0;
      const sniff = () => { if (t > 0) { t--; n = R.next() < 1 / n ? 1 : Math.max(1, n - 1); } n = Math.max(1, n - (R.next() < two ? 2 : 1)); };
      sniff(); if (n <= a) return R.next() < 1 / n ? S[1] : 0; sniff(); return R.next() < 1 / n ? S[2] : 0;
    };
    const place = (mine, o) => { let hi = 0, eq = 1; for (const x of o) { if (x > mine) hi++; else if (x === mine) eq++; } let v = 0; for (let i = hi; i < hi + eq; i++) v += k.AWARDS[g.N][i] || 0; return v / eq; };
    for (let it = 0; it < 150; it++) { for (let a = 0; a < 6; a++) u[a] = 0; for (let m = 0; m < 60; m++) { const o = []; for (let j = 1; j < g.N; j++) o.push(play(xDraw(f, R))); for (let a = 0; a < 6; a++) u[a] += place(play(a), o); } f[u.indexOf(Math.max(...u))] += 1 + it * .05; }
    return f.map(x => Math.max(0, x - 1));
  });
"""+a)
s=s.replace("BEAST_TESTS: 1,","BEAST_TESTS: 1, BEAST_START_CLUES: 1, BEAST_TWO_FROM: 4,")
open(F,'w',encoding='utf-8').write(s)
