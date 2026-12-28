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
# ---- header
cut("/* Mistlecroft headless Monte Carlo","'use strict';","""/* Mistlecroft headless Monte Carlo simulator (RULES.md v2, bands H1-H24).
 *
 *   node tools/sim.js [--games 10000] [--players 4] [--mix balanced] [--seed 1] [--workers 4]
 *                     [--set KEY=VALUE ...] [--villain gloam] [--creature x] [--modifier x|none] [--length short|standard|long]
 *                     [--timetable duel,spire,...] [--check] [--json out.json] [--md out.md] [--quiet]
 *   node tools/sim.js --bands [--games 20000]   every table the H1-H24 bands need, and one pass/fail table
 *   node tools/sim.js --h9 --games 1000         finale best-response matrix between commitment plans
 *   node tools/sim.js --test                    the rules tests and the secrecy proof (tools/test.js)
 *
 * --mix   comma list of bot policies, one per seat, rotated every game so seats cancel out
 *         (a shorter list repeats). Special: "all8" = a random N of the 8 RULES §15 strategies each game;
 *         "field" = 1 random policy against N-1 'balanced'.
 *         Policies: default (the Ghost) balanced random greedy cautious hoarder aggressor ambition engine expert,
 *         "base/plan" swaps the finale plan (spread smart allin late burst nash random), and "expert/duelhigh", "expert/duellow",
 *         "expert/duelany", "expert/ward0", "expert/ward2", "expert/ward3", "expert/early" fix one decision for a test.
 * --set   tune constants: --set HEART_PER_DIE=5.5 --set "AWARDS.4=[7,5,3,1]" --set spells.brightspur.base.n=3
 *         (paths starting with a CONTENT table name - spells, potions, creatures, ... - edit CONTENT; others edit K)
 * --check run the invariant and secrecy checkers (slower) and a determinism replay on 1 game in 50.
 * --king  counterfactual replays for H17 (kingmaking) and H18 (what hexes cost the Brightest)
 * --die   gives a random seat one extra Resolve die in every second game (H16: what an Underdog die is worth)
 */
""")
rep("      case '--h9': o.h9 = true; break;","      case '--h9': o.h9 = true; break;\n      case '--bands': o.bands = true; break;\n      case '--king': o.king = true; break;\n      case '--die': o.die = true; break;")
rep("    if (P.lessons < 0 || P.lessons > k.LESSON_CAP) bad.push(p + ' lessons ' + P.lessons);\n","")
rep("    if (g.fin && g.fin.res[p] < 0) bad.push(p + ' resolve ' + g.fin.res[p]);\n  }","    if (g.fin && g.fin.res[p] < 0) bad.push(p + ' resolve ' + g.fin.res[p]);\n    if (P.glow !== Object.values(P.glowBy).reduce((a, b) => a + b, 0)) bad.push(p + ' glow ledger ' + P.glow);\n  }")
# ---- time accounting
cut("  const TYP = {","  const noteStep = () => {","  st.lead = 0; st.dur = {}; st.duel = [0, 0];\n")
rep("st.timerMax += lead + dur; st.timerTypical += lead + dur * (TYP[s.type] || .5);","st.timerMax += lead + dur; st.lead += lead; st.dur[s.type] = (st.dur[s.type] || 0) + dur;\n    if (s.type === 'choose' && S.g.ch.id === 'duel' && opt.duelStat) { const sol = E._.duelSolve(S.g, S.g.ch); for (const p of ids) { const w = [0, 0]; for (const a of sol[p]) w[a.s] += a.w - 1; const f = w[0] / (w[0] + w[1]); st.duel[0]++; if (f > .05 && f < .95) st.duel[1]++; } }")
rep("timerMax: 0, timerTypical: 0,","timerMax: 0,")
# ---- secrecy + king hooks
rep("    if (opt.check) { const b = checkInvariants(E, S, 'live');","    if (keep && gi % 100 === 0 && seq % 9 === 0 && S.g) for (const p of ids) { const l = leakOf(E, S, p); if (l) st.inv.push('SECRET ' + l.slice(0, 120)); }\n    if (opt.check) { const b = checkInvariants(E, S, 'live');")
rep("const ENGINE_PATH = path.join(__dirname, '..', 'src', '10_engine.js');","const ENGINE_PATH = path.join(__dirname, '..', 'src', '10_engine.js');\nconst { leakOf, runTests } = require('./test.js');")
rep("    if (keep) actions.push(a);","    if (keep || opt.king) actions.push(a);\n    if (opt.king && !sys && S.g && (S.phase === 'challenge' || S.phase === 'finale')) king.look(S, a, actions.length - 1);")
rep("  const act = (player, kind, payload, sys) => {","  const king = opt.king ? kingmaker(E, opt, ids) : null;\n  const act = (player, kind, payload, sys) => {")
rep("    if (sys) st.sys++; else {","    if (king) king.after(S, actions.length - 1);\n    if (sys) st.sys++; else {")
rep("  let guard = 0, stuck = false;\n  try {\n    while (S.phase !== 'over') {","  let guard = 0, stuck = false, died = false;\n  try {\n    while (S.phase !== 'over') {\n      if (opt.die && !died && S.phase === 'finale') { died = true; const i = Math.floor(gi / 2) % ids.length; st.die = [i, gi % 2]; if (gi % 2) { S.g.fin.res[ids[i]]++; S.g.fin.heart += Math.floor(S.g.fin.perDie); S.g.fin.heartMax = S.g.fin.heart; } }")
rep("  return summarise(E, S, seats, ids, st);\n}","  const out = summarise(E, S, seats, ids, st);\n  if (king && out.over) out.king = king.judge(S, actions);\n  return out;\n}\n"+r"""
/* ------------------------------------------------------------------ H17 / H18: what did one targeted action change?
   For every hex, Hushwater or Mirrorshade we keep the position just before it. After the game we replay the same recorded
   actions without that one cast, up to the end of that challenge (or of the finale), and take the difference in Glow.
   Kingmaking = the caster had under 5% equity (softmax of Glow, one temperature per stage) and without the cast somebody
   else would have won. */
const TAU = [9, 8, 7, 6, 5, 4];
function equity(glows, i, tau) { const mx = Math.max(...glows); let t = 0; for (const x of glows) t += Math.exp((x - mx) / tau); return Math.exp((glows[i] - mx) / tau) / t; }
function kingmaker(E, opt, ids) {
  const cand = [], glowAt = [], glows = S => ids.map(p => S.g.P[p].glow), tau = opt.tau || TAU;
  const targeted = (S, pid, c) => { if (!c || c.src === 'crest') return null; const g = S.g; const item = c.src === 'spell' ? g.P[pid].book.find(x => x.uid === c.uid) : c.src === 'potion' ? g.P[pid].pots.find(x => x.uid === c.uid) : null; const id = item ? item.id : c.power; if (!['tanglevine', 'thunderclap', 'thornwater', 'hushwater', 'mirrorshade', 'chex', 'cwhack', 'bramble'].includes(id) && !(c.src === 'creature' && c.target)) return null; return { id, target: c.target || null }; };
  return {
    look(S, a, i) {
      const casts = (a.payload && a.payload.casts) || []; if (!casts.length || !['lock', 'tweak'].includes(a.kind)) return;
      casts.forEach((c, j) => { const t = targeted(S, a.player, c); if (!t) return; const G = glows(S), me = ids.indexOf(a.player), stage = S.phase === 'finale' ? S.g.nch : S.g.ci; cand.push({ i, j, before: E._.cloneState(S), p: me, id: t.id, target: t.target ? ids.indexOf(t.target) : -1, eq: equity(G, me, tau[Math.min(stage, tau.length - 1)]), ci: S.phase === 'finale' ? 99 : S.g.ci, bright: S.g.ch ? S.g.ch.brightest.map(p => ids.indexOf(p)) : [] }); });
    },
    after(S, i) { if (S.g) glowAt[i] = { g: glows(S), ci: S.phase === 'finale' || S.phase === 'over' ? 99 : S.phase === 'corridor' ? S.g.ci + .5 : S.g.ci, over: S.phase === 'over' }; },
    judge(S, actions) {
      const final = glows(S), win = ids.indexOf(S.winner), out = { casts: 0, low: 0, flips: 0, bright: {}, ids: {} };
      for (const c of cand) {
        const T = c.before, act = (a) => { try { E._.applyMut(T, a); } catch (e) { /* the action no longer fits: skip it */ } };
        const a0 = actions[c.i], p0 = JSON.parse(JSON.stringify(a0.payload)); p0.casts.splice(c.j, 1);
        act(Object.assign({}, a0, { payload: p0 }));
        let i = c.i + 1; const inside = x => glowAt[x] && glowAt[x].ci === c.ci && !glowAt[x].over;
        for (; i < actions.length; i++) { act(actions[i]); if (!inside(i)) break; }
        let guard = 0; const done = () => T.phase === 'over' || (c.ci !== 99 && !(T.phase === 'challenge' && T.g.ci === c.ci));
        while (!done() && guard++ < 300) { let moved = false; for (const p of ids) { if (done()) break; const b = E.bot(T, p, 'balanced'); if (b) { act({ seq: T.seq + 1, player: p, kind: b.kind, payload: b.payload, entropy: 1 + guard * 7919 + c.i, at: T.at + 250 }); moved = true; } } if (!moved && !done()) act({ seq: T.seq + 1, player: ids[0], kind: 'timeout', payload: { step: T.step && T.step.id }, entropy: 5, at: Math.max(T.at, E.deadline(T) || 0) + 1 }); }
        const real = (glowAt[Math.min(i, actions.length - 1)] || { g: final }).g, alt = glows(T), delta = real.map((x, q) => x - alt[q]);
        const without = final.map((x, q) => x - delta[q]), best = Math.max(...without);
        out.casts++; out.ids[c.id] = out.ids[c.id] || [0, 0, 0]; out.ids[c.id][0]++; if (c.target >= 0) out.ids[c.id][1] -= delta[c.target]; out.ids[c.id][2] += delta[c.p];
        if (c.eq < .05) { out.low++; if (win !== c.p && without[win] < best) out.flips++; }
        if (c.target >= 0 && c.bright.includes(c.target)) out.bright[c.ci] = (out.bright[c.ci] || 0) + Math.max(0, -delta[c.target]);
      }
      return out;
    }
  };
}
""")
rep("(g.P[p].glowBy.lastLight || 0) + (g.P[p].glowBy.unspent || 0));","(g.P[p].glowBy.lastLight || 0) + (g.P[p].glowBy.unspent || 0) + (g.P[p].glowBy.shards || 0));\n  out.snaps = S.log.filter(e => e.t === 'awards').map(e => e.glow ? ids.map(p => e.glow[p]) : null);")
open(F,'w',encoding='utf-8').write(s)
