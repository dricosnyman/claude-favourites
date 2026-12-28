  /* ------------------------------------------------------------------ the Expert (RULES §15, bot 8)
     Looks ahead with small Monte Carlo rollouts and solves the simultaneous games (Duel, Mirrors, Warding, Runes, doors,
     the tolls) by fictitious play, so that its choices are close to an equilibrium. It reads only what its own seat may
     know: rivals' hidden items, spells and Ambitions are never looked at (tools/test.js proves it). */
  const xWand = R => { let t = R.d(6); if (t === 6) { const a = R.d(6); t += a; if (a === 6) t += R.d(6); } return t; };
  function xAward(g, sc, pid) {   // Glow for the placement `sc` gives, ties shared
    const A = kOf(g).AWARDS[g.N] || kOf(g).AWARDS[4]; let up = 0, tie = 0;
    for (const p of g.order) if (p !== pid) { if (sc[p] > sc[pid]) up++; else if (sc[p] === sc[pid]) tie++; }
    let t = 0; for (let i = up; i <= up + tie; i++) t += A[i] || 0;
    return t / (tie + 1) + (up + 1 > g.N / 2 ? .5 : 0);   // the consolation Spark is worth about half a Glow
  }
  const xBest = (vals, R, noise) => { let b = 0, bv = -1e9; vals.forEach((v, i) => { const x = v + R.next() * (noise || 0); if (x > bv) { bv = x; b = i; } }); return b; };
  const xDraw = (w, R) => { let x = R.next() * sum(w); for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; } return w.length - 1; };

  /* the Duel: fictitious play on the public dice. Returns, per player, the frequency of every (target, strike) pair. */
  function duelSolve(g, ch, iters) {
    const ids = g.order, V = {}, act = {}; let n = 0;
    for (const p of ids) { V[p] = duelVals(ch, p); act[p] = []; for (const t of ids) if (t !== p) for (const s of [0, 1]) act[p].push({ t, s, w: 1 }); }
    n = 2 * (ids.length - 1);
    for (let it = 0; it < (iters || 60); it++) for (const p of ids) {
      const low = {}; for (const t of ids) if (t !== p) { low[t] = [0, 0]; for (const a of act[t]) low[t][a.s] += a.w / n; }   // how often t strikes with die 0 / 1
      const def = [0, 0]; for (const r of ids) if (r !== p) for (const a of act[r]) if (a.t === p) for (const s of [0, 1]) if (V[r][a.s] <= V[p][1 - s]) def[s] += a.w / n;
      let best = null, bv = -1;
      for (const a of act[p]) { const u = low[a.t][0] * (V[p][a.s] > V[a.t][1] ? 1 : 0) + low[a.t][1] * (V[p][a.s] > V[a.t][0] ? 1 : 0) + def[a.s] - a.w * 1e-6; if (u > bv) { bv = u; best = a; } }
      best.x = (best.x || 0) + 1;
      if (p === ids[ids.length - 1]) { for (const q of ids) for (const a of act[q]) if (a.x) { a.w += a.x; a.x = 0; } n++; }
    }
    return act;
  }
  /* Hall of Mirrors: the symmetric equilibrium of one round, per (N, M), from a fixed-seed table of expected scores */
  const xMirrorCache = {};
  function mirrorMix(N, M) {
    const key = N + '/' + M; if (xMirrorCache[key]) return xMirrorCache[key];
    const R = makeRng(N, M, 77, 5), E = [], S = 1500;
    for (let m = 1; m <= M; m++) { E[m] = []; for (let k = 0; k < N; k++) { let t = 0; for (let i = 0; i < S; i++) { let me = 0; for (let j = 0; j < m; j++) me += xWand(R); let lose = false, tie = false; for (let q = 0; q < k; q++) { let o = 0; for (let j = 0; j < m; j++) o += xWand(R); if (o > me) lose = true; else if (o === me) tie = true; } t += lose ? 0 : tie ? Math.ceil(me / 2) : me; } E[m][k] = t / S + (m <= 2 ? 1 : 0); } }
    let w = Array(M).fill(1 / M);
    const binom = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
    for (let it = 0; it < 400; it++) { const u = w.map((pm, i) => { let v = 0; for (let k = 0; k < N; k++) v += binom(N - 1, k) * Math.pow(pm, k) * Math.pow(1 - pm, N - 1 - k) * E[i + 1][k]; return v; }); const mean = sum(u.map((x, i) => x * w[i])); w = w.map((p, i) => p * Math.exp(.03 * (u[i] - mean))); const s = sum(w); w = w.map(x => x / s); }
    return (xMirrorCache[key] = w);
  }
  /* Rune Weaving: the value of a loom with cards still to come, assuming the better of two random runes each round */
  let xRuneCache = {}, xRuneKey = '';
  function runeWorth(k, mine, left) {
    const pk = JSON.stringify(k.RUNE_PATTERNS); if (pk !== xRuneKey) { xRuneCache = {}; xRuneKey = pk; }
    if (left <= 0) return runePattern(mine, k).v + sum(mine);
    const key = mine.slice().sort().join('') + '/' + left; if (xRuneCache[key] != null) return xRuneCache[key];
    const v = [0]; for (let f = 1; f <= 6; f++) v[f] = runeWorth(k, mine.concat([f]), left - 1);
    let t = 0; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) t += Math.max(v[a], v[b]);
    return (xRuneCache[key] = t / 36);
  }
  /* The Warding: one wave as a game between all seats (commit 0-4), solved by sampled fictitious play */
  function wardSolve(g, ch, R) {
    const k = kOf(g), d = ch.data, ids = g.order, last = ch.round >= k.WARD_WAVES, left = {}, base = {};
    for (const p of ids) { left[p] = Math.min(k.WARD_MAX, d.light[p]); base[p] = d.pts[p]; }
    const LV = [-.8, 1, 2.3, 3.4, 4.3, 5.2, 6.1], lightV = l => (last ? l : l > 6 ? l : LV[l]);   // what Light kept for the next wave is worth
    const freq = {}, avg = {}; for (const p of ids) { freq[p] = Array(left[p] + 1).fill(0); freq[p][Math.min(2, left[p])] = 1; freq[p][Math.min(3, left[p])] += 1; avg[p] = null; }
    const M = 20, sc = {};
    for (let it = 0; it < 40; it++) for (const p of ids) {
      const u = Array(left[p] + 1).fill(0);
      for (let s = 0; s < M; s++) {
        const cm = {}; for (const q of ids) if (q !== p) cm[q] = xDraw(freq[q], R);
        let str = k.WARD_BASE; for (let i = 0; i < Math.max(1, g.N - 1); i++) str += R.d(6);
        for (let c = 0; c <= left[p]; c++) {
          cm[p] = c; let w = 0, mx = 0, mn = 99; for (const q of ids) { w += cm[q]; mx = Math.max(mx, cm[q]); mn = Math.min(mn, cm[q]); }
          const hold = w >= str;
          for (const q of ids) sc[q] = Math.max(last ? 0 : -9, base[q] + (hold ? (cm[q] >= 1 ? k.WARD_HOLD : 0) : cm[q] === mn ? -k.WARD_CRAVEN : 0) + (cm[q] === mx && mx >= 1 ? k.WARD_VALIANT : 0) + lightV(d.light[q] - cm[q])) + (last ? (d.total[q] + cm[q]) * .01 : 0);
          u[c] += last ? xAward(g, sc, p) : xSoftRank(g, sc, p);
        }
      }
      freq[p][xBest(u, R, 1e-3)]++;
    }
    return freq;
  }
  function xSoftRank(g, sc, pid) { const A = kOf(g).AWARDS[g.N]; let up = 0; for (const p of g.order) if (p !== pid) up += 1 / (1 + Math.exp((sc[pid] - sc[p]) / 2)); const i = Math.floor(up), f = up - i; return A[i] * (1 - f) + (A[i + 1] == null ? A[i] : A[i + 1]) * f; }

  /* The Long Bell: every seat's commitment this toll, solved together by sampled fictitious play. The pay-off is a soft
     "who is ahead at the end" (own share of exp(Glow/3)), so leaders protect and trailing players gamble. */
  const xDmg = {};
  function dmgTable(faces, plate, sparks, n) {   // 256 sampled tolls of n Moon dice: Eclipses halve, sparks reroll the worst dice
    const key = faces.join('') + (plate ? 'p' : '') + sparks + '/' + n; if (xDmg[key]) return xDmg[key];
    const R = makeRng(n + 1, sparks + 7, faces.length * 13 + (plate ? 5 : 0), 99), out = [];
    for (let s = 0; s < 256; s++) {
      const d = []; for (let i = 0; i < n; i++) d.push(R.d(12)); d.sort((a, b) => a - b);
      for (let i = 0; i < Math.min(sparks, n); i++) if (faces.includes(d[i]) || d[i] <= 4) d[i] = R.d(12);
      let t = 0, half = false; for (const f of d) { if (faces.includes(f)) { half = true; continue; } if (plate && f >= 2 && f <= 4) continue; t += f; if (f === 12) { let c = R.d(12); t += c === 1 ? 0 : c; if (c === 12) { c = R.d(12); t += c === 1 ? 0 : c; } } }
      out.push(half ? Math.floor(t / 2) : t);
    }
    return (xDmg[key] = out);
  }
  let xFinKey = '', xFinSol = null;
  function finSolve(S, g) {
    const fin = g.fin, k = kOf(g), ids = g.order, T = fin.tolls - fin.toll + 1, key = [g.seed, S.room && S.room.seed, fin.toll, fin.heart, ids.map(p => fin.res[p] + '.' + g.P[p].glow + '.' + g.P[p].sparks).join()].join('|');
    if (key === xFinKey) return xFinSol;
    const R = makeRng(hashStr(key), 3, 1, 4), N = ids.length, D = ids.map(p => fin.res[p]), G = ids.map(p => g.P[p].glow + (g.keeper === p ? k.KEEPER_PRIDE[g.cstage] : 0));
    const opts = D.map(d => { const o = []; for (let n = 0; n <= d; n++) if (d <= 5 || n <= 1 || n === d || n % 2 === d % 2 || n === Math.round(d / 2)) o.push(n); return o; });
    const faces = ids.map(p => eclipseFaces(g, p)), plate = g.villain === 'warden', sp = ids.map(p => Math.min(3, g.P[p].sparks));
    const hit = (i, n, late) => { if (!n) return 0; const t = dmgTable(faces[i], plate, late ? Math.min(1, sp[i]) : sp[i], n); return t[R.int(256)]; };
    const freq = opts.map(o => o.map(() => 1)), dm = Array(N), glow = Array(N), left = Array(N), val = Array(N);
    const end = (heart, first, n0) => {   // plays out the rest of the finale; `first` holds this toll's damage
      const tot = ids.map(p => fin.dmg[p] || 0); for (let i = 0; i < N; i++) { glow[i] = G[i]; left[i] = D[i] - n0[i]; dm[i] = first[i]; }
      for (let t = T; t >= 1; t--) {
        if (t < T) for (let i = 0; i < N; i++) { const n = t === 1 ? left[i] : [0, Math.ceil(left[i] / 2), left[i]][R.int(3)]; left[i] -= n; dm[i] = hit(i, n, true); }
        let h = heart, mx = 0; for (let i = 0; i < N; i++) { h -= dm[i]; tot[i] += dm[i]; mx = Math.max(mx, dm[i]); }
        const tops = dm.filter(x => x === mx).length;
        if (h <= 0) { for (let i = 0; i < N; i++) { if (dm[i] === mx && mx > 0) glow[i] += Math.floor(k.LAST_LIGHT / tops + .5); glow[i] += Math.floor(tot[i] / k.VALOR_DIV) + left[i] * k.UNSPENT_WIN; } return; }
        for (let i = 0; i < N; i++) if (dm[i] === mx && mx > 0) glow[i] += Math.floor(k.SHARD / tops + .5);
        heart = h;
      }
      for (let i = 0; i < N; i++) glow[i] += Math.floor(tot[i] / k.VALOR_DIV) - left[i] * k.UNSPENT_LOSE;
    };
    const share = i => { let mx = -1e9; for (const x of glow) mx = Math.max(mx, x); let t = 0; for (const x of glow) t += Math.exp((x - mx) / 3); return Math.exp((glow[i] - mx) / 3) / t; };
    const n0 = Array(N), first = Array(N), IT = 28, M = 10;
    for (let it = 0; it < IT; it++) for (let i = 0; i < N; i++) {
      const u = opts[i].map(() => 0);
      for (let s = 0; s < M; s++) {
        for (let j = 0; j < N; j++) if (j !== i) { n0[j] = opts[j][xDraw(freq[j], R)]; first[j] = hit(j, n0[j]); }
        const f0 = first.slice();
        for (let a = 0; a < opts[i].length; a++) { n0[i] = opts[i][a]; for (let j = 0; j < N; j++) first[j] = f0[j]; first[i] = hit(i, n0[i]); end(fin.heart, first, n0); u[a] += share(i); }
      }
      freq[i][xBest(u, R, 1e-4)] += 1 + it / 10;
    }
    const sol = {}; ids.forEach((p, i) => { const w = freq[i].map(x => Math.max(0, x - 1)); const t = sum(w) || 1; sol[p] = { opts: opts[i], w: w.map(x => (x / t < .04 ? 0 : x / t)) }; });
    xFinKey = key; xFinSol = sol; return sol;
  }

  const XP = {
    duel(S, g, ch, pid, pol, R) {
      const act = duelSolve(g, ch, 60)[pid].map(a => Object.assign({}, a, { w: Math.max(0, a.w - 1) }));
      if (pol.split) { const v = duelVals(ch, pid), hi = v[0] >= v[1] ? 0 : 1, s = pol.split === 'high' ? hi : pol.split === 'low' ? 1 - hi : R.int(2); const l = act.filter(a => a.s === s); const a = l[xDraw(l.map(x => x.w + .01), R)]; return { target: a.t, strike: a.s }; }
      const a = act[xDraw(act.map(x => x.w), R)]; return { target: a.t, strike: a.s };
    },
    spire(S, g, ch, pid, pol, R) {
      const k = kOf(g), d = ch.data, M = ['glide', 'dive', 'slip'], u = [0, 0, 0], riv = rivals(g, pid), left = k.SPIRE_LAPS - ch.round;
      const move = m => { if (m === 'glide') return xWand(R) + xWand(R) + k.SPIRE_GLIDE_BONUS; let t = 0; if (m === 'dive') { for (let i = 0; i < k.SPIRE_DIVE; i++) { const x = xWand(R); t += x === 1 ? k.SPIRE_DIVE_ONE : x; } return Math.max(0, t); } return xWand(R); };
      const lap = (sc, mv) => { let best = 0; const x = {}; for (const p of g.order) { x[p] = move(mv[p]); if (mv[p] !== 'slip') best = Math.max(best, x[p]); } for (const p of g.order) sc[p] += x[p] + (mv[p] === 'slip' ? Math.floor(best / 2) : 0); };
      const mix = [.42, .25, .33];
      for (let s = 0; s < 70; s++) { const rv = {}; for (const p of riv) rv[p] = M[xDraw(mix, R)]; for (let a = 0; a < 3; a++) { const sc = Object.assign({}, d.dist); lap(sc, Object.assign({ [pid]: M[a] }, rv)); for (let l = 0; l < left; l++) { const mv = {}; for (const p of g.order) mv[p] = M[xDraw(mix, R)]; lap(sc, mv); } u[a] += xAward(g, sc, pid) / 70; } }
      return { move: M[softPick(R, u, .12)] };
    },
    pantry(S, g, ch, pid, pol, R) {
      const d = ch.data, k = kOf(g), W = k.SNORE_WAKE; let stay = -1e9, slip = 0; const n = 50;
      const run = (first, thr) => { let t = 0; for (let s = 0; s < n; s++) { let sn = d.snore, r = ch.round; const bag = {}, bank = {}, ins = {}, th = {}; for (const p of g.order) { bag[p] = d.bag[p]; bank[p] = d.bank[p]; ins[p] = d.inside[p]; th[p] = p === pid ? thr : 5 + R.int(4); }
        for (;; r++) { for (const p of g.order) if (ins[p] && (p === pid && r === ch.round ? first === 'slip' : sn > th[p])) { ins[p] = false; bank[p] += bag[p] + r * .01; bag[p] = 0; } if (!g.order.some(p => ins[p]) || r > k.PANTRY_MAX_ROUNDS) break; let x = R.d(6); if (sn + x >= W && g.order.some(p => ins[p] && g.P[p].sparks > 0 && bag[p] >= 3)) x = R.d(6); sn += x; if (sn >= W) { for (const p of g.order) if (ins[p]) { bag[p] = 0; ins[p] = false; } break; } for (const p of g.order) if (ins[p]) bag[p] += xWand(R); }
        for (const p of g.order) if (ins[p]) bank[p] += bag[p]; t += xAward(g, bank, pid); } return t / n; };
      slip = run('slip', 0) + .4; for (const th of [d.snore, 6, 7, 8]) stay = Math.max(stay, run('stay', th));
      return { act: stay + (R.next() - .5) * .3 > slip ? 'stay' : 'slip' };
    },
    wager(S, g, ch, pid) {   // Stars are 5s and 6s; the shown die tells something about the other two if it was the lowest
      const mine = CH.wager.stars(ch.rd.rolls[pid]); let e = mine;
      for (const p of rivals(g, pid)) { const i = ch.data.shown[p], f = i == null ? null : ch.rd.rolls[p].dice[i]; if (f == null) { e += 1; continue; } e += (f >= 5 ? 1 : 0) + (f >= 5 ? 2 * (.35 * 1 / 3 + .65 * (f === 5 ? .7 : .6)) : 2 * (.25 / 3 + .75 * 2 / (7 - f))); }
      return { guess: clampN(Math.round(e), 0, 3 * g.N) };
    },
    market(S, g, ch, pid, pol, R) {
      const d = ch.data, k = kOf(g), L = d.lots.length, B = k.MARKET_BUDGET, my = d.lots.map(l => lotValue(g, pid, l, pol)), pub = d.lots.map(l => LOT_V[l] || 2), n = 60;
      const bidOf = v => { const o = v.map(() => 0), agg = .3 + 1.3 * R.next(); let left = B; const ord = v.map((_, i) => i).sort((a, b) => v[b] * (.6 + .8 * R.next()) - v[a]); for (const i of ord) { const b = clampN(Math.round(v[i] * agg + (R.next() - .5) * 1.5), 0, left); if (b > 2 * v[i]) continue; o[i] = b; left -= b; } return o; };
      const field = []; for (let s = 0; s < n; s++) field.push(rivals(g, pid).map(() => bidOf(pub)));
      const cand = [d.lots.map(() => 0)]; for (let i = 0; i < 28; i++) cand.push(bidOf(my));
      const u = cand.map(b => { let t = 0; for (const f of field) { let kept = B; for (let i = 0; i < L; i++) { if (!b[i]) continue; let mx = 0, tie = 1; for (const r of f) { if (r[i] > mx) { mx = r[i]; tie = 1; } else if (r[i] === mx) tie++; } if (b[i] > mx) { t += my[i]; kept -= b[i]; } else if (b[i] === mx && R.next() < 1 / (tie + 1)) { t += my[i]; kept -= b[i]; } } t += Math.ceil(kept / k.MARKET_GLOW_DIV); } return t / n; });
      return { bids: cand[softPick(R, u, .12)] };
    },
    mirrors(S, g, ch, pid, pol, R) {
      const M = ch.data.M, w = mirrorMix(g.N, M), k = kOf(g), u = Array(M).fill(0), n = 60, left = k.MIRRORS_ROUNDS - ch.round;
      const play = (sc, at) => { const by = {}; for (const p of g.order) (by[at[p]] = by[at[p]] || []).push(p); for (const m in by) { let mx = -1, tie = 0; const t = by[m].map(() => { let x = 0; for (let i = 0; i < +m; i++) x += xWand(R); if (x > mx) { mx = x; tie = 1; } else if (x === mx) tie++; return x; }); by[m].forEach((p, i) => { if (by[m].length === 1) sc[p] += t[i]; else if (t[i] === mx) sc[p] += tie > 1 ? Math.ceil(mx / 2) : mx; }); } };
      for (let s = 0; s < n; s++) { const at = {}, later = []; for (const p of rivals(g, pid)) at[p] = 1 + xDraw(w, R); for (let l = 0; l < left; l++) { const o = {}; for (const p of g.order) o[p] = 1 + xDraw(w, R); later.push(o); } for (let m = 1; m <= M; m++) { const sc = Object.assign({}, ch.data.score); play(sc, Object.assign({ [pid]: m }, at)); for (const o of later) play(sc, o); u[m - 1] += (xAward(g, sc, pid) + (m <= 2 ? .45 : 0)) / n; } }
      return { mirror: 1 + softPick(R, u, .15) };
    },
    beast(S, g, ch, pid, pol, R) {
      const k = kOf(g), c = CH.beast.candidates(ch, pid), P = g.P[pid], pay = k.BEAST_SCORES.map((s, i) => 6.1 - i), zero = 1.9;   // about what a right guess / a miss places for
      const guessV = (r, n) => zero + (pay[r - 1] - zero) / n;
      const W = (r, n, test) => { if (n <= 1) return pay[Math.min(r, k.BEAST_ROUNDS) - 1]; if (r >= k.BEAST_ROUNDS) return guessV(r, n); return Math.max(guessV(r, n), sniffV(r, n, test)); };
      const sniffV = (r, n, test) => { const nx = (m, t) => .5 * W(r + 1, Math.max(1, m - 1), t) + .5 * W(r + 1, Math.max(1, m - 2), t); return .08 + (test ? 1 / n * pay[r] + (1 - 1 / n) * nx(n - 1, false) : nx(n, false)); };
      const testable = Array.from(new Set(P.ings)).filter(x => c.includes(x)), can = ch.data.tested[pid] < k.BEAST_TESTS && testable.length > 0;
      if (ch.round >= k.BEAST_ROUNDS || c.length === 1) return { guess: R.pick(c) };
      const a = guessV(ch.round, c.length), b = sniffV(ch.round, c.length, can) - (can ? .3 : 0);
      if (R.next() < 1 / (1 + Math.exp((b - a) / .35))) return { guess: R.pick(c) };
      return can ? { sniff: true, test: R.pick(testable) } : { sniff: true };
    },
    cauldron(S, g, ch, pid, pol, R) {
      const k = kOf(g), d = ch.data, T = k.CAULDRON_TARGET, P = g.P[pid], n = 60, heatOf = x => CONTENT.ingredients[x].heat;
      const canAdd = d.adds[pid] < k.CAULDRON_ADD_MAX, acts = [{ act: 'settle' }, { act: 'stir' }]; if (canAdd) for (const x of new Set(P.ings)) if (d.heat[pid] + heatOf(x) <= T) acts.push({ act: 'add', ing: x });
      const val = (a, thr) => { let t = 0; for (let s = 0; s < n; s++) { const h = {}, st = {}, ac = {}, th = {}, adds = {}; for (const p of g.order) { h[p] = d.heat[p]; st[p] = d.state[p]; ac[p] = d.acts[p]; th[p] = p === pid ? thr : 14 + R.int(4); adds[p] = d.adds[p] < k.CAULDRON_ADD_MAX && p !== pid && g.P[p].ings.length > 0 ? 1 : 0; } let mine = canAdd && a.act !== 'add' ? P.ings.map(heatOf) : [];
        for (let r = ch.round; r <= k.CAULDRON_ROUNDS; r++) for (const p of g.order) { if (st[p] !== 'in') continue; const first = p === pid && r === ch.round;
          if (first ? a.act === 'settle' : false) { st[p] = 'settled'; continue; }
          if (first && a.act === 'add') { h[p] += heatOf(a.ing); ac[p]++; continue; }
          if (!first) { const gap = T - h[p]; if (p === pid && mine.includes(gap)) { h[p] = T; ac[p]++; mine = []; continue; } if (adds[p] && gap <= 6 && gap > 0 && R.next() < .3) { h[p] += gap - (R.next() < .5 ? 0 : 1); adds[p] = 0; ac[p]++; continue; } if (h[p] > th[p]) { st[p] = 'settled'; continue; } }
          h[p] += R.d(6); ac[p]++; if (h[p] > T) st[p] = 'boiled'; }
        const sc = {}; for (const p of g.order) sc[p] = st[p] === 'boiled' ? 0 : h[p] - ac[p] * .01; t += xAward(g, sc, pid) + (sc[pid] > T - .5 ? .5 : 0); } return t / n; };
      const u = acts.map(a => (a.act === 'settle' ? val(a, 0) : Math.max(val(a, 14), val(a, 15), val(a, 16))) - (a.act === 'add' ? .35 : 0));
      return acts[softPick(R, u, .1)];
    },
    warding(S, g, ch, pid, pol, R) {
      if (pol.ward != null) return { light: Math.min(pol.ward, ch.data.light[pid]) };
      const f = wardSolve(g, ch, R)[pid].map((x, i) => Math.max(0, x - (i === 2 || i === 3 ? 1 : 0))), t = sum(f), w = f.map(x => (x / t < .05 ? 0 : x)); return { light: xDraw(w, R) };
    },
    rune(S, g, ch, pid, pol, R) {
      const k = kOf(g), o = ch.rd.offer, left = k.RUNE_ROUNDS - ch.round, G = {}, freq = {};
      for (const p of g.order) { const mine = ch.data.runes[p], none = runeWorth(k, mine, left); G[p] = o.map(f => runeWorth(k, mine.concat([f]), left) - none); freq[p] = o.map(() => 1); }
      const chance = (p, i) => { let dist = [1]; for (const q of g.order) if (q !== p) { const x = freq[q][i] / sum(freq[q]), nd = Array(dist.length + 1).fill(0); dist.forEach((v, j) => { nd[j] += v * (1 - x); nd[j + 1] += v * x; }); dist = nd; } return dist.reduce((t, v, j) => t + v / (j + 1), 0); };
      let u; for (let it = 0; it < 45; it++) for (const p of g.order) { u = o.map((_, i) => { const c = chance(p, i); return c * G[p][i] + (1 - c) * .6; }); freq[p][xBest(u, R, .02)]++; }
      const w = freq[pid].map(x => x - 1), t = sum(w); return { rune: xDraw(w.map(x => (x / t < .05 ? 0 : x)), R) };
    }
  };
  /* PREPARED spells and Mirrorshade that pay on the final placement: how likely am I to end where they pay? */
  const xLastRound = (g, ch, choice) => { const k = kOf(g); switch (ch.id) { case 'duel': return ch.round >= k.DUEL_VOLLEYS; case 'spire': return ch.round >= k.SPIRE_LAPS; case 'mirrors': return ch.round >= k.MIRRORS_ROUNDS; case 'warding': return ch.round >= k.WARD_WAVES; case 'rune': return ch.round >= k.RUNE_ROUNDS; case 'tug': return ch.round >= 1 + k.TUG_NUDGE_ROUNDS; case 'beast': return ch.round >= k.BEAST_ROUNDS || !!(choice && choice.guess); case 'pantry': return !!(choice && choice.act === 'slip') || ch.data.snore >= 5; case 'cauldron': return ch.round >= k.CAULDRON_ROUNDS || !!(choice && choice.act === 'settle'); } return true; };
  function xStanding(g, ch) {   // the public running score of the challenge, or null
    const d = ch.data, k = kOf(g), o = {};
    for (const p of g.order) switch (ch.id) { case 'spire': o[p] = d.dist[p]; break; case 'duel': case 'mirrors': o[p] = d.score[p]; break; case 'pantry': o[p] = d.bank[p] + d.bag[p]; break; case 'cauldron': o[p] = d.state[p] === 'boiled' ? 0 : d.heat[p]; break; case 'warding': o[p] = d.pts[p] + d.light[p]; break; case 'rune': o[p] = runeWorth(k, d.runes[p], k.RUNE_ROUNDS - ch.round + 1); break; default: return null; }
    return o;
  }
  const xSpread = { spire: 5, duel: 4, mirrors: 7, pantry: 5, cauldron: 2.5, warding: 3.5, rune: 6 };
  function xPlaceP(g, ch, pid, R) {   // [P(1st), P(bottom half), {rival: expected award}] from the standing plus noise
    const st = xStanding(g, ch); let first = 0, low = 0; const aw = {}; for (const p of g.order) aw[p] = 0; const n = 60, sd = xSpread[ch.id] || 3;
    for (let s = 0; s < n; s++) { const sc = {}; for (const p of g.order) sc[p] = (st ? st[p] : 0) + (R.next() + R.next() + R.next() - 1.5) * 2 * sd; let up = 0; for (const p of g.order) if (p !== pid && sc[p] > sc[pid]) up++; if (!up) first++; if (up + 1 > g.N / 2) low++; for (const p of g.order) if (p === pid || sc[p] > sc[pid]) aw[p] += xAward(g, sc, p) / n; else aw[p] += xAward(g, sc, pid) / n; }
    return { first: first / n, low: low / n, aw };
  }
