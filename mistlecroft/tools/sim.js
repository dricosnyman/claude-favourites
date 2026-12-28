#!/usr/bin/env node
/* Mistlecroft headless Monte Carlo simulator (RULES.md v2, bands H1-H24).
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
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const ENGINE_PATH = path.join(__dirname, '..', 'src', '10_engine.js');
const { leakOf, runTests } = require('./test.js');

/* ------------------------------------------------------------------ args */
function parseArgs(argv) {
  const o = { games: 2000, players: 4, mix: 'balanced', seed: 1, workers: Math.min(os.cpus().length || 1, 8), set: [], check: false, quiet: false, json: null, md: null, test: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], v = () => argv[++i];
    switch (a) {
      case '--games': o.games = +v(); break;
      case '--players': o.players = +v(); break;
      case '--mix': o.mix = v(); break;
      case '--seed': o.seed = +v(); break;
      case '--workers': o.workers = Math.max(1, +v()); break;
      case '--set': o.set.push(v()); break;
      case '--check': o.check = true; break;
      case '--quiet': o.quiet = true; break;
      case '--json': o.json = v(); break;
      case '--md': o.md = v(); break;
      case '--test': o.test = true; break;
      case '--h9': o.h9 = true; break;
      case '--bands': o.bands = true; break;
      case '--king': o.king = true; break;
      case '--die': o.die = true; break;
      case '--villain': o.villain = v(); break;
      case '--creature': o.creature = v(); break;
      case '--modifier': o.modifier = v(); break;
      case '--length': o.length = v(); break;
      case '--timetable': o.timetable = v().split(','); break;
      default: if (a.startsWith('--')) { console.error('unknown option ' + a); process.exit(2); }
    }
  }
  return o;
}
function applyOverrides(E, sets) {
  for (const s of sets) {
    const i = s.indexOf('='); if (i < 0) throw new Error('bad --set ' + s);
    const key = s.slice(0, i), raw = s.slice(i + 1);
    let val; try { val = JSON.parse(raw); } catch (e) { val = raw; }
    const parts = key.split('.');
    let root = E.K;
    if (parts[0] === 'CONTENT') parts.shift();
    if (E.CONTENT[parts[0]] && !(parts[0] in E.K)) root = E.CONTENT;
    let o = root;
    for (let j = 0; j < parts.length - 1; j++) { if (o[parts[j]] == null) throw new Error('no such constant path ' + key); o = o[parts[j]]; }
    if (!(parts[parts.length - 1] in o)) throw new Error('no such constant ' + key);
    o[parts[parts.length - 1]] = val;
  }
}

/* ------------------------------------------------------------------ one game */
const ALL8 = ['random', 'greedy', 'cautious', 'hoarder', 'aggressor', 'ambition', 'engine', 'expert'];
function seatsFor(opt, gi, R) {
  const N = opt.players;
  if (opt.mix === 'all8') { const pick = R.shuffle(ALL8).slice(0, N); return pick; }
  if (opt.mix === 'field') { const p = R.pick(ALL8); const s = Array(N).fill('balanced'); s[gi % N] = p; return s; }
  const list = opt.mix.split(',').map(x => x.trim()).filter(Boolean);
  const seats = []; for (let i = 0; i < N; i++) seats.push(list[(i + gi) % list.length]);
  return seats;
}
function checkInvariants(E, S, where) {
  const g = S.g, bad = [];
  if (!g) return bad;
  const k = E.K;
  const ch = g.ch;
  for (const p of g.order) {
    const P = g.P[p];
    if (!(P.glow >= 0)) bad.push(p + ' glow ' + P.glow);
    const over = ch && ch.pp[p] && ch.pp[p].overcap || g.fin && g.fin.overcap && g.fin.overcap[p];
    if (P.sparks < 0 || (!over && P.sparks > k.SPARK_CAP)) bad.push(p + ' sparks ' + P.sparks);
    if (P.bond < 0) bad.push(p + ' bond ' + P.bond);
    if (P.passes < 0) bad.push(p + ' passes ' + P.passes);
    if (P.crest < 0) bad.push(p + ' crest ' + P.crest);
    if (P.ings.some(x => !E.CONTENT.ingredients[x])) bad.push(p + ' bad ingredient');
    if (where === 'quiet') {
      const sat = g.modifier === 'harvest' ? k.HARVEST_SATCHEL : k.SATCHEL_CAP;
      if (P.ings.length > sat) bad.push(p + ' satchel ' + P.ings.length);
      if (P.pots.length > k.POTION_CAP) bad.push(p + ' potions ' + P.pots.length);
      if (P.book.length > k.BOOK_CAP) bad.push(p + ' book ' + P.book.length);
    }
    if (g.fin && g.fin.res[p] < 0) bad.push(p + ' resolve ' + g.fin.res[p]);
    if (P.glow !== Object.values(P.glowBy).reduce((a, b) => a + b, 0)) bad.push(p + ' glow ledger ' + P.glow);
  }
  if (g.dusk < 0 || g.dusk > k.DUSK_MAX) bad.push('dusk ' + g.dusk);
  if (where === 'quiet') {
    let n = g.deck.length;
    for (const p of g.order) n += g.P[p].book.length + g.P[p].draftOffer.length;
    if (g.cor) n += g.cor.shelf.length;
    const total = Object.keys(E.CONTENT.spells).reduce((t, id) => t + (k.DECK_COPIES[E.CONTENT.spells[id].rarity] || 1), 0);
    if (n !== total) bad.push('spell conservation ' + n + ' != ' + total);
  }
  return bad;
}
function playGame(E, opt, gi) {
  const R = E._.makeRng(opt.seed >>> 0, gi >>> 0, 0xa11ce, opt.players);
  const seats = seatsFor(opt, gi, R);
  const ids = seats.map((_, i) => 'p' + i);
  let S = E.lobby({ code: 'SIM', seed: (opt.seed * 1000003 + gi) % 2147483647 });
  let seq = 0, at = 1e12;
  const st = { acts: 0, sys: 0, errors: [], inv: [], steps: 0, timerMax: 0, perPlayer: ids.map(() => 0) };
  const actions = [];
  const keep = opt.check && gi % 50 === 0;
  let lastStepId = null, tweakFrom = -1;
  st.tweaks = 0; st.tweaksUsed = 0;
  st.lead = 0; st.dur = {}; st.duel = [0, 0]; st.snaps = [];
  const noteStep = () => {
    const s = S.step;
    if (s && s.id === lastStepId) return;
    if (tweakFrom >= 0) { st.tweaks++; for (let i = tweakFrom; i < S.log.length; i++) { const e = S.log[i]; if (e.t === 'spark-reroll' || e.t === 'hush' || e.t === 'spark-light' || (e.t === 'cast' && e.when === 'tweak')) { st.tweaksUsed++; break; } } tweakFrom = -1; }
    if (!s) return;
    lastStepId = s.id; st.steps++;
    if (s.type === 'brief') st.snaps.push(ids.map(p => S.g.P[p].glow));
    if (s.type === 'tweak') tweakFrom = S.log.length;
    const lead = Math.max(0, s.opensAt - S.at), dur = s.deadline != null ? s.deadline - s.opensAt : 0;
    st.timerMax += lead + dur; st.lead += lead; st.dur[s.type] = (st.dur[s.type] || 0) + dur;
    if (s.type === 'choose' && S.g.ch.id === 'duel' && opt.duelStat) { const sol = E._.duelSolve(S.g, S.g.ch); for (const p of ids) { const w = [0, 0]; for (const a of sol[p]) w[a.s] += a.w - 1; const f = w[0] / (w[0] + w[1]); st.duel[0]++; if (f > .05 && f < .95) st.duel[1]++; } }
  };
  const king = opt.king ? kingmaker(E, opt, ids) : null;
  const act = (player, kind, payload, sys) => {
    seq++; at += 250;
    const a = { seq, player, kind, payload, entropy: Math.floor(R.next() * 4503599627370496), at };
    if (keep || opt.king) actions.push(a);
    if (opt.king && !sys && S.g && (S.phase === 'challenge' || S.phase === 'finale')) king.look(S, a, actions.length - 1);
    if (kind === 'ws') {
      const ns = E.apply(S, a);
      if (ns.lastError && ns.lastError.seq === seq) { st.errors.push((ns.lastError.internal ? 'INTERNAL ' : '') + kind + ': ' + ns.lastError.message); return false; }
      S = ns;
    } else {
      try { E._.applyMut(S, a); }
      catch (e) {
        if (e === E._.STALE) return false;
        if (e instanceof E._.RuleError) { st.errors.push(kind + ' rejected: ' + e.message + ' [' + (S.step && S.step.type) + '/' + (S.g && S.g.ch && S.g.ch.id) + '] ' + JSON.stringify(payload).slice(0, 160)); return false; }
        st.errors.push('INTERNAL ' + kind + ': ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | '));
        throw e;
      }
    }
    if (king) king.after(S, actions.length - 1);
    if (sys) st.sys++; else { st.acts++; const i = ids.indexOf(player); if (i >= 0) st.perPlayer[i]++; }
    if (keep && gi % 100 === 0 && seq % 9 === 0 && S.g) for (const p of ids) { const l = leakOf(E, S, p); if (l) st.inv.push('SECRET ' + l.slice(0, 120)); }
    if (opt.check) { const b = checkInvariants(E, S, 'live'); if (b.length) st.inv.push(...b.map(x => 'live ' + x)); }
    if (opt.check && !S.step && S.phase === 'over') { const b = checkInvariants(E, S, 'quiet'); if (b.length) st.inv.push(...b.map(x => 'end ' + x)); }
    if (opt.check && S.step && S.step.type === 'brief') { const b = checkInvariants(E, S, 'quiet'); if (b.length) st.inv.push(...b.map(x => 'brief ' + x)); }
    noteStep();
    return true;
  };
  ids.forEach((p, i) => act(p, 'join', { name: seats[i] + i, avatar: 'fox' }));
  const options = {};
  if (opt.villain) options.villain = opt.villain;
  if (opt.creature) options.creature = opt.creature;
  if (opt.modifier) options.modifier = opt.modifier;
  if (opt.length) options.length = opt.length;
  if (opt.timetable) options.timetable = opt.timetable;
  act(ids[0], 'start', { options });
  let guard = 0, stuck = false, died = false;
  try {
    while (S.phase !== 'over') {
      if (opt.die && !died && S.phase === 'finale') { died = true; const i = Math.floor(gi / 2) % ids.length; st.die = [i, gi % 2]; if (gi % 2) { S.g.fin.res[ids[i]]++; S.g.fin.heart += Math.floor(S.g.fin.perDie); S.g.fin.heartMax = S.g.fin.heart; } }
      if (++guard > 4000) { stuck = true; break; }
      let moved = false;
      for (let i = 0; i < ids.length; i++) {
        const a = E.bot(S, ids[i], seats[i]);
        if (!a) continue;
        if (act(ids[i], a.kind, a.payload)) moved = true;
        else {   // the bot's action was refused: play the safe default for that seat so the game continues
          const d = E.deadline(S);
          if (d != null && S.step) { at = Math.max(at, d); if (act(ids[0], 'timeout', { step: S.step.id }, true)) moved = true; }
        }
        if (S.phase === 'over') break;
      }
      if (!moved && S.phase !== 'over') { const d = E.deadline(S); if (d == null) { stuck = true; break; } at = Math.max(at, d); act(ids[0], 'timeout', { step: S.step.id }, true); }
    }
  } catch (e) { stuck = true; }
  if (stuck) st.errors.push('STUCK/CRASH at ' + S.phase + '/' + (S.step && S.step.type));
  if (opt.check && S.phase === 'over') { const b = checkInvariants(E, S, 'quiet'); if (b.length) st.inv.push(...b); }
  if (keep && S.phase === 'over') {   // determinism: replay with the cloning apply and compare
    let T = E.lobby({ code: 'SIM', seed: (opt.seed * 1000003 + gi) % 2147483647 });
    for (const a of actions) T = E.apply(T, a);
    const x = JSON.stringify(Object.assign({}, T, { lastError: null })), y = JSON.stringify(Object.assign({}, S, { lastError: null }));
    if (x !== y) st.inv.push('DETERMINISM: replay differs');
  }
  const out = summarise(E, S, seats, ids, st);
  if (king && out.over) out.king = king.judge(S, actions);
  return out;
}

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


/* ------------------------------------------------------------------ per-game summary (small, mergeable) */
function summarise(E, S, seats, ids, st) {
  const g = S.g, out = { seats, st, over: S.phase === 'over' };
  if (!out.over || !g || !g.result) return out;
  const res = g.result, fin = g.fin;
  const idx = p => ids.indexOf(p);
  out.N = ids.length;
  out.winner = idx(res.winner);
  out.glow = ids.map(p => g.P[p].glow);
  out.by = ids.map(p => Object.assign({}, g.P[p].glowBy));
  out.houses = ids.map(p => g.P[p].house);
  out.amb = ids.map(p => ({ id: g.P[p].amb, met: res.ambitions.find(a => a.p === p).met }));
  out.keeper = g.keeper ? idx(g.keeper) : -1;
  out.cstage = g.cstage;
  out.villain = g.villain; out.creature = g.creature; out.modifier = g.modifier;
  const fe = S.log.find(e => e.t === 'finale'); out.duskFinale = fe ? fe.dusk : 0;
  out.fallen = !!(fin && fin.fallen); out.fallToll = fin && fin.fallen ? fin.toll : 0; out.tolls = fin ? fin.tolls : 0;
  out.lastLight = fin ? fin.lastLight.map(idx) : [];
  out.finDmg = ids.map(p => fin ? fin.dmg[p] : 0);
  out.finGlow = ids.map(p => (g.P[p].glowBy.valor || 0) + (g.P[p].glowBy.lastLight || 0) + (g.P[p].glowBy.unspent || 0) + (g.P[p].glowBy.shards || 0));
  const lead = snap => { if (!snap) return null; const mx = snap[0].glow; const l = snap.filter(x => x.glow === mx).map(x => idx(x.p)); return l; };
  out.half = lead(g.snaps.half); out.c1 = lead(g.snaps.c1);
  out.c1last = g.snaps.c1 ? (() => { const mn = Math.min(...g.snaps.c1.map(x => x.glow)); return g.snaps.c1.filter(x => x.glow === mn).map(x => idx(x.p)); })() : null;
  out.place = ids.map(p => res.standings.find(s => s.p === p).place);
  out.challenges = (g.results || []).map(r => ({ id: r.id, pos: ids.map(p => r.pos[p]), score: ids.map(p => r.score[p]) }));
  out.chGlow = ids.map(p => g.P[p].st.ch.map(c => c.glow));
  out.spells = ids.map(p => g.P[p].book.map(s => s.id));
  out.rolloff = !!res.rolloff;
  out.m = gameMetrics(E, S, ids);
  out.events = {};
  for (const e of S.log) out.events[e.t] = (out.events[e.t] || 0) + 1;
  return out;
}

/* ------------------------------------------------------------------ per-game hypothesis metrics (CRITIQUE.md §6) */
function gameMetrics(E, S, ids) {
  const g = S.g, idx = p => ids.indexOf(p), m = {};
  const LOTV = E._.LOT_V || {};
  const brightBy = {};
  m.spire = { glide: 0, dive: 0, slip: 0, mg: 0, md: 0, ms: 0 };
  m.pantry = { raids: 0, wakes: 0, rounds: 0, choices: 0 };
  m.caul = { glow: [0, 0, 0, 0, 0], n: [0, 0, 0, 0, 0], perfect: 0, contests: 0 };
  m.market = { pairs: [], noBid: 0, bidders: 0, levels: {} };
  m.ward = { waves: 0, holds: 0, same: 0, light: [0, 0, 0, 0, 0] };
  m.plans = {}; m.unspent = 0;
  m.beast = { r1: 0, guesses: 0, correct: 0, testScore: 0, testN: 0, noTestScore: 0, noTestN: 0 };
  m.tug = { n: 0, allSame: 0 };
  m.rune = { claims: 0, contested: 0, patterns: {} };
  m.hexB = [];
  let caulIngs = null; const plan = {};
  const tested = {};
  for (const e of S.log) {
    switch (e.t) {
      case 'challenge': brightBy[e.ci] = e.brightest || []; break;
      case 'spire': for (const p in e.choice) { m.spire[e.choice[p]]++; m.spire['m' + e.choice[p][0]] += e.moves[p]; } break;
      case 'pantry-roll': m.pantry.rounds++; break;
      case 'golem-wakes': m.pantry.wakes++; break;
      case 'reveal': if (e.id === 'pantry') m.pantry.choices += Object.keys(e.choices).length; break;
      case 'cauldron-start': caulIngs = e.ings; m.caul.contests += Object.keys(e.ings).length; break;
      case 'perfect20': m.caul.perfect++; break;
      case 'market-bids': for (const p in e.bids) { m.market.bidders++; const b = e.bids[p]; if (b.every(x => !x)) m.market.noBid++; for (const x of b) if (x) m.market.levels[x] = (m.market.levels[x] || 0) + 1; } break;
      case 'market': for (const w of e.wins) m.market.pairs.push([LOTV[w.lot] || 0, w.bid]); break;
      case 'ward-roll': { const v = Object.values(e.commit); m.ward.waves++; if (v.every(x => x === v[0])) m.ward.same++; for (const x of v) m.ward.light[x]++; break; }
      case 'ward': if (e.hold) m.ward.holds++; break;
      case 'commit': for (const p in e.commit) (plan[p] = plan[p] || []).push(e.commit[p]); break;
      case 'beast': for (const p in e.tested || {}) if (e.tested[p]) tested[p] = true; for (const p in e.score) { const r = e.rounds[p]; if (e.guesses[p]) { m.beast.guesses++; if (r === 1) m.beast.r1++; if (e.guesses[p] === e.craving) m.beast.correct++; } if (tested[p]) { m.beast.testScore += e.score[p]; m.beast.testN++; } else { m.beast.noTestScore += e.score[p]; m.beast.noTestN++; } } for (const p in tested) delete tested[p]; break;
      case 'tug': { m.tug.n++; const v = Object.values(e.score); if (v.every(x => x === v[0])) m.tug.allSame++; break; }
      case 'rune-claims': m.rune.claims += Object.keys(e.claims).length; for (const k in e.rolloffs) m.rune.contested += e.rolloffs[k].players.length; break;
      case 'rune-final': for (const p in e.patterns) { const n = e.patterns[p].name || 'none'; m.rune.patterns[n] = (m.rune.patterns[n] || 0) + 1; } break;
      case 'hex': { const b = brightBy[e.ci] || []; if (b.includes(e.target)) { m.hexB[e.ci] = (m.hexB[e.ci] || 0) + e.n; } break; }
      case 'awards': if (e.id === 'cauldron' && caulIngs) { for (const r of e.rows) { const b = Math.min(4, caulIngs[r.p] || 0); m.caul.glow[b] += r.glow; m.caul.n[b]++; } caulIngs = null; } break;
    }
  }
  m.hexB = Object.keys(brightBy).map(ci => (brightBy[ci].length ? (m.hexB[ci] || 0) : null)).filter(x => x != null);
  const fin = g.fin, pre = g.snaps.prefin;
  for (const p in plan) { const D = fin.start[p] || 1, f = plan[p].map(x => x / D), mx = Math.max(...f), i = f.indexOf(mx), used = f.reduce((a, b) => a + b, 0); const name = used < .5 ? 'holds back' : mx / used < .5 ? 'spreads' : ['early', 'middle', 'late', 'last'][i]; m.plans[name] = (m.plans[name] || 0) + 1; }
  m.pre = ids.map(p => pre ? pre.find(x => x.p === p).glow : 0);
  m.under = ids.map(p => fin ? fin.why[p].underdog : 0);
  m.potions = ids.map(p => g.P[p].glowBy.potions || 0);
  m.keeperGlow = ids.reduce((t, p) => t + (g.P[p].glowBy.keeper || 0) + (g.P[p].glowBy.creature || 0), 0);
  return m;
}
function spearman(pairs) {
  if (pairs.length < 3) return null;
  const rank = a => { const o = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]); const r = new Array(a.length); let i = 0; while (i < o.length) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let q = i; q <= j; q++) r[o[q][1]] = (i + j) / 2; i = j + 1; } return r; };
  const x = rank(pairs.map(p => p[0])), y = rank(pairs.map(p => p[1])), n = x.length;
  const mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}

/* ------------------------------------------------------------------ aggregation */
function newAgg() { return { seat: {}, polFin: {}, tweaks: 0, tweaksUsed: 0, h: { spire: { glide: 0, dive: 0, slip: 0, mg: 0, md: 0, ms: 0 }, plans: {}, pantry: { raids: 0, wakes: 0, rounds: 0, choices: 0 }, caul: { glow: [0, 0, 0, 0, 0], n: [0, 0, 0, 0, 0], perfect: 0, contests: 0 }, market: { pairs: [], noBid: 0, bidders: 0, levels: {} }, ward: { waves: 0, holds: 0, same: 0, light: [0, 0, 0, 0, 0] }, beast: { r1: 0, guesses: 0, correct: 0, testScore: 0, testN: 0, noTestScore: 0, noTestN: 0 }, tug: { n: 0, allSame: 0 }, rune: { claims: 0, contested: 0, patterns: {} }, hexB: { n: 0, sum: 0, hist: {} }, fin: { n: 0, s1: 0, s2: 0, p1: 0, p2: 0 }, under: { g: [0, 0, 0], n: [0, 0, 0] }, pot: { sum: 0, n: 0, hist: {} }, keeperGlow: 0 }, games: 0, done: 0, errors: {}, errN: 0, inv: {}, invN: 0, stuck: 0, pol: {}, src: {}, srcN: 0, half: [0, 0], c1: [0, 0], c1last: [0, 0], ll: [0, 0], finTop: [0, 0], fallen: 0, fallToll: {}, tolls: 0, ch: {}, amb: {}, house: {}, keeper: {}, creature: {}, villain: {}, modifier: {}, spell: {}, acts: 0, sys: 0, steps: 0, tMax: 0, lead: 0, dur: {}, duel: [0, 0], king: { games: 0, casts: 0, low: 0, flips: 0, flipGames: 0, bright: { n: 0, sum: 0, hist: {} }, ids: {} }, die: { 0: [0, 0], 1: [0, 0] }, snaps: [], chPol: {}, perPlayerActs: 0, glowSum: 0, glowN: 0, winGlow: 0, margin: 0, rolloff: 0, ev: {}, glowHist: {} }; }
function bump(o, key, w, d) { const x = o[key] || (o[key] = { n: 0, w: 0 }); x.n += d == null ? 1 : d; x.w += w; }
function addGame(A, r) {
  A.games++;
  for (const e of r.st.errors) { A.errN++; const key = e.replace(/\d+/g, '#').slice(0, 140); A.errors[key] = (A.errors[key] || 0) + 1; }
  for (const e of r.st.inv) { A.invN++; const key = e.replace(/\d+/g, '#').slice(0, 140); A.inv[key] = (A.inv[key] || 0) + 1; }
  if (!r.over) { A.stuck++; return; }
  A.done++;
  const N = r.N, w = r.winner;
  r.seats.forEach((p, i) => { bump(A.pol, p, i === w ? 1 : 0); const f = A.polFin[p] || (A.polFin[p] = { s: 0, n: 0, g: 0 }); f.s += r.finGlow[i]; f.g += r.glow[i]; f.n++; });
  for (let i = 0; i < N; i++) { for (const s in r.by[i]) A.src[s] = (A.src[s] || 0) + r.by[i][s]; A.glowSum += r.glow[i]; A.glowN++; }
  A.srcN += N;
  A.winGlow += r.glow[w];
  const sorted = r.glow.slice().sort((a, b) => b - a); A.margin += sorted[0] - (sorted[1] || 0);
  if (r.half && r.half.length === 1) { A.half[0]++; if (r.half[0] === w) A.half[1]++; }
  if (r.c1 && r.c1.length === 1) { A.c1[0]++; if (r.c1[0] === w) A.c1[1]++; }
  if (r.c1last) for (const p of r.c1last) { A.c1last[0]++; if (r.place[p] <= 2) A.c1last[1]++; }
  if (r.fallen) { A.fallen++; A.fallToll[r.fallToll] = (A.fallToll[r.fallToll] || 0) + 1; if (r.lastLight.length) { A.ll[0]++; if (r.lastLight.includes(w)) A.ll[1] += 1; } }
  A.tolls += r.tolls;
  const ft = Math.max(...r.finGlow), tops = r.finGlow.map((x, i) => x === ft ? i : -1).filter(i => i >= 0);
  A.finTop[0]++; if (tops.includes(w)) A.finTop[1] += 1 / tops.length * (tops.length);
  for (const c of r.challenges) {
    const x = A.ch[c.id] || (A.ch[c.id] = { n: 0, spread: 0, spread2: 0, winnerWins: 0, firstBy: {}, glowW: 0, glowO: 0, ties: 0, zero: 0, scoreSum: 0 });
    x.n++;
    const mx = Math.max(...c.score), mn = Math.min(...c.score); x.spread += mx - mn; x.spread2 += (mx - mn) * (mx - mn);
    x.scoreSum += c.score.reduce((a, b) => a + b, 0) / N;
    const firsts = c.pos.map((p, i) => p === 1 ? i : -1).filter(i => i >= 0);
    if (firsts.length > 1) x.ties++;
    if (firsts.includes(w)) x.winnerWins++;
    for (const f of firsts) x.firstBy[r.seats[f]] = (x.firstBy[r.seats[f]] || 0) + 1 / firsts.length;
    if (mx === 0) x.zero++;
  }
  r.challenges.forEach((c, ci) => { const x = A.ch[c.id]; for (let i = 0; i < N; i++) { const gl = r.chGlow[i][ci] || 0; if (i === w) x.glowW += gl; else x.glowO += gl / (N - 1); } });
  for (let i = 0; i < N; i++) {
    const a = r.amb[i]; const x = A.amb[a.id] || (A.amb[a.id] = { n: 0, met: 0, win: 0, byPol: {} });
    x.n++; if (a.met) x.met++; if (i === w) x.win++;
    const bp = x.byPol[r.seats[i]] || (x.byPol[r.seats[i]] = { n: 0, met: 0, win: 0 }); bp.n++; if (a.met) bp.met++; if (i === w) bp.win++;
    bump(A.house, r.houses[i], i === w ? 1 : 0); bump(A.seat, 'seat ' + (i + 1), i === w ? 1 : 0);
    for (const s of new Set(r.spells[i])) bump(A.spell, s, i === w ? 1 : 0);
  }
  if (r.keeper >= 0) bump(A.keeper, r.creature + ':' + ['egg', 'young', 'grown', 'mighty'][r.cstage], r.keeper === w ? 1 : 0);
  bump(A.creature, r.creature, 0);
  const v = A.villain[r.villain] || (A.villain[r.villain] = { n: 0, dusk: 0, fallen: 0 }); v.n++; v.dusk += r.duskFinale; v.fallen += r.fallen ? 1 : 0;
  bump(A.modifier, r.modifier || 'none', r.fallen ? 1 : 0);
  A.acts += r.st.acts; A.sys += r.st.sys; A.steps += r.st.steps; A.tMax += r.st.timerMax; A.lead += r.st.lead; for (const t in r.st.dur) A.dur[t] = (A.dur[t] || 0) + r.st.dur[t]; A.duel[0] += r.st.duel[0]; A.duel[1] += r.st.duel[1];
  if (r.st.die) { const [i, on] = r.st.die, d = A.die[on]; d[0]++; d[1] += r.finGlow[i]; }
  if (A.snaps.length < 6000) A.snaps.push([r.st.snaps.concat([r.m.pre]), w]);
  if (r.king) { const Z = A.king; Z.games++; Z.casts += r.king.casts; Z.low += r.king.low; Z.flips += r.king.flips; if (r.king.flips) Z.flipGames++; for (const id in r.king.ids) { const z = Z.ids[id] || (Z.ids[id] = [0, 0, 0]); r.king.ids[id].forEach((v, i) => { z[i] += v; }); } for (let c = 0; c < r.challenges.length; c++) { const v = Math.round((r.king.bright[c] || 0) * 10) / 10; Z.bright.n++; Z.bright.sum += v; Z.bright.hist[v] = (Z.bright.hist[v] || 0) + 1; } }
  for (const c of r.challenges) c.pos.forEach((p, i) => { const o = A.chPol[r.seats[i]] || (A.chPol[r.seats[i]] = {}), x = o[c.id] || (o[c.id] = { n: 0, first: 0, glow: 0, score: 0 }); x.n++; const tie = c.pos.filter(q => q === 1).length; if (p === 1) x.first += 1 / tie; x.score += c.score[i]; });
  r.challenges.forEach((c, ci) => { for (let i = 0; i < N; i++) A.chPol[r.seats[i]][c.id].glow += r.chGlow[i][ci] || 0; });
  A.perPlayerActs += r.st.acts / N;
  A.tweaks += r.st.tweaks || 0; A.tweaksUsed += r.st.tweaksUsed || 0;
  const m = r.m, H = A.h;
  if (m) {
    for (const k in m.spire) H.spire[k] += m.spire[k];
    for (const k in m.plans) H.plans[k] = (H.plans[k] || 0) + m.plans[k];
    for (const k in m.pantry) H.pantry[k] += m.pantry[k];
    for (let i = 0; i < 5; i++) { H.caul.glow[i] += m.caul.glow[i]; H.caul.n[i] += m.caul.n[i]; }
    H.caul.perfect += m.caul.perfect; H.caul.contests += m.caul.contests;
    if (H.market.pairs.length < 20000) H.market.pairs.push(...m.market.pairs);
    H.market.noBid += m.market.noBid; H.market.bidders += m.market.bidders; for (const l in m.market.levels) H.market.levels[l] = (H.market.levels[l] || 0) + m.market.levels[l];
    H.ward.waves += m.ward.waves; H.ward.holds += m.ward.holds; H.ward.same += m.ward.same; m.ward.light.forEach((v, i) => { H.ward.light[i] += v; });
    for (const k in m.beast) H.beast[k] += m.beast[k];
    H.tug.n += m.tug.n; H.tug.allSame += m.tug.allSame;
    H.rune.claims += m.rune.claims; H.rune.contested += m.rune.contested; for (const k in m.rune.patterns) H.rune.patterns[k] = (H.rune.patterns[k] || 0) + m.rune.patterns[k];
    for (const x of m.hexB) { H.hexB.n++; H.hexB.sum += x; H.hexB.hist[x] = (H.hexB.hist[x] || 0) + 1; }
    for (let i = 0; i < N; i++) {
      H.fin.n++; H.fin.s1 += r.finGlow[i]; H.fin.s2 += r.finGlow[i] ** 2; H.fin.p1 += m.pre[i]; H.fin.p2 += m.pre[i] ** 2;
      const u = Math.min(2, m.under[i]); H.under.g[u] += r.finGlow[i]; H.under.n[u]++;
      H.pot.sum += m.potions[i]; H.pot.n++; H.pot.hist[Math.min(30, m.potions[i])] = (H.pot.hist[Math.min(30, m.potions[i])] || 0) + 1;
    }
    H.keeperGlow += m.keeperGlow;
  }
  if (r.rolloff) A.rolloff++;
  for (const k in r.events) A.ev[k] = (A.ev[k] || 0) + r.events[k];
  const b = Math.floor(r.glow[w] / 5) * 5; A.glowHist[b] = (A.glowHist[b] || 0) + 1;
}
function mergeAgg(A, B) {
  const num = (a, b) => { for (const k in b) { if (k === 'snaps') { a[k] = (a[k] || []).concat(b[k]).slice(0, 24000); continue; } if (k === 'pairs') { a[k] = (a[k] || []).concat(b[k]).slice(0, 40000); continue; } if (typeof b[k] === 'number') a[k] = (a[k] || 0) + b[k]; else if (Array.isArray(b[k])) { a[k] = a[k] || b[k].map(() => 0); b[k].forEach((v, i) => a[k][i] += v); } else if (b[k] && typeof b[k] === 'object') { a[k] = a[k] || {}; num(a[k], b[k]); } } };
  num(A, B); return A;
}

/* ------------------------------------------------------------------ report */
const pct = (a, b) => b ? (100 * a / b).toFixed(1) + '%' : 'n/a';
function report(A, opt, secs) {
  const L = [], N = opt.players, base = 1 / N;
  const tgt = (label, val, band) => L.push('| ' + label + ' | ' + val + ' | ' + band + ' |');
  L.push('## Simulation: ' + A.games + ' games, ' + N + ' players, mix `' + opt.mix + '`' + (opt.set.length ? ', overrides `' + opt.set.join(' ') + '`' : '') + (opt.villain ? ', villain ' + opt.villain : '') + (opt.modifier ? ', modifier ' + opt.modifier : ''));
  L.push('');
  L.push('Completed ' + A.done + ', stuck/crashed ' + A.stuck + ', bot actions refused ' + A.errN + ', invariant violations ' + A.invN + '. ' + (secs ? (A.games / secs).toFixed(0) + ' games/s.' : ''));
  L.push('');
  L.push('### Win rate per strategy (baseline ' + (100 * base).toFixed(1) + '%)');
  L.push('| strategy | seats | wins | win rate |'); L.push('|---|---|---|---|');
  for (const p of Object.keys(A.pol).sort((a, b) => A.pol[b].w / A.pol[b].n - A.pol[a].w / A.pol[a].n)) L.push('| ' + p + ' | ' + A.pol[p].n + ' | ' + A.pol[p].w + ' | ' + pct(A.pol[p].w, A.pol[p].n) + ' |');
  L.push('');
  L.push('### Glow per player by source (mean)');
  L.push('| source | mean Glow | share |'); L.push('|---|---|---|');
  const tot = Object.values(A.src).reduce((a, b) => a + b, 0);
  for (const s of Object.keys(A.src).sort((a, b) => A.src[b] - A.src[a])) L.push('| ' + s + ' | ' + (A.src[s] / A.srcN).toFixed(2) + ' | ' + pct(A.src[s], tot) + ' |');
  L.push('| **total** | **' + (A.glowSum / A.glowN).toFixed(1) + '** | winner mean ' + (A.winGlow / A.done).toFixed(1) + ', 1st–2nd margin ' + (A.margin / A.done).toFixed(1) + ' |');
  L.push('');
  L.push('### Key rates versus the RULES §15 targets');
  L.push('| metric | simulated | target |'); L.push('|---|---|---|');
  tgt('Halfway leader (unique) wins', pct(A.half[1], A.half[0]), '45–60%');
  tgt('Leader after challenge 1 (unique) wins', pct(A.c1[1], A.c1[0]), '30–40%');
  tgt('Last after challenge 1 finishes top 2', pct(A.c1last[1], A.c1last[0]), '≥ 25%');
  tgt('Most finale Glow wins the game', pct(A.finTop[1], A.finTop[0]), '(no band)');
  tgt('Last Light winner wins the game', pct(A.ll[1], A.ll[0]), '≤ 40%');
  tgt('Heart falls', pct(A.fallen, A.done), '80–95%');
  const ft = A.fallToll; tgt('…in toll 1 / 2 / 3 / 4 (of games)', [1, 2, 3, 4].map(t => pct(ft[t] || 0, A.done)).join(' / '), '≤ 5% / 30–50% / 35–55%');
  tgt('Final roll-off needed', pct(A.rolloff, A.done), 'rare');
  L.push('');
  L.push('### Challenges');
  L.push('| challenge | games | mean score | mean spread (max−min) | 1st-place ties | game winner placed 1st | winner Glow − others | top strategy share of 1sts |'); L.push('|---|---|---|---|---|---|---|---|');
  for (const id of Object.keys(A.ch).sort()) {
    const x = A.ch[id]; const tops = Object.keys(x.firstBy).sort((a, b) => x.firstBy[b] - x.firstBy[a]); const fb = tops.length ? tops[0] + ' ' + pct(x.firstBy[tops[0]], Object.values(x.firstBy).reduce((a, b) => a + b, 0)) : '';
    L.push('| ' + id + ' | ' + x.n + ' | ' + (x.scoreSum / x.n).toFixed(1) + ' | ' + (x.spread / x.n).toFixed(1) + ' | ' + pct(x.ties, x.n) + ' | ' + pct(x.winnerWins, x.n) + ' | ' + ((x.glowW - x.glowO) / x.n).toFixed(2) + ' | ' + fb + ' |');
  }
  { const ps = Object.keys(A.chPol).sort(), cs = Object.keys(A.ch).sort();
    if (ps.length > 1) { L.push(''); L.push('Mean Glow from each challenge by strategy (awards, Lots, Bounty and spells):'); L.push('| challenge | ' + ps.join(' | ') + ' |'); L.push('|---|' + ps.map(() => '---').join('|') + '|'); for (const c of cs) L.push('| ' + c + ' | ' + ps.map(p => { const x = A.chPol[p][c]; return x && x.n ? (x.glow / x.n).toFixed(2) : '–'; }).join(' | ') + ' |'); } }
  L.push('');
  L.push('### Ambitions');
  const pols = Object.keys(A.pol);
  L.push('| ambition | held | achieved | holder win rate | versus the same bots on average | achieved by policy |'); L.push('|---|---|---|---|---|---|');
  const abs = ambStats(A, 100 / N);
  for (const id of Object.keys(A.amb).sort()) { const x = A.amb[id]; L.push('| ' + id + ' | ' + x.n + ' | ' + pct(x.met, x.n) + ' | ' + pct(x.win, x.n) + ' | ' + abs.rows[id][2].toFixed(1) + ' pp | ' + pols.filter(p => x.byPol[p]).map(p => p + ' ' + pct(x.byPol[p].met, x.byPol[p].n)).join(', ') + ' |'); }
  L.push('');
  L.push('### Houses, Keepers, villains, modifiers');
  L.push('| item | n | win rate / note |'); L.push('|---|---|---|');
  for (const h of Object.keys(A.house).sort()) L.push('| house ' + h + ' | ' + A.house[h].n + ' | ' + pct(A.house[h].w, A.house[h].n) + ' |');
  for (const h of Object.keys(A.seat).sort()) L.push('| ' + h + ' (joining order) | ' + A.seat[h].n + ' | ' + pct(A.seat[h].w, A.seat[h].n) + ' |');
  for (const h of Object.keys(A.keeper).sort()) L.push('| keeper ' + h + ' | ' + A.keeper[h].n + ' | ' + pct(A.keeper[h].w, A.keeper[h].n) + ' |');
  for (const v of Object.keys(A.villain).sort()) L.push('| villain ' + v + ' | ' + A.villain[v].n + ' | mean Dusk at finale ' + (A.villain[v].dusk / A.villain[v].n).toFixed(1) + ', Heart falls ' + pct(A.villain[v].fallen, A.villain[v].n) + ' |');
  for (const m of Object.keys(A.modifier).sort()) L.push('| modifier ' + m + ' | ' + A.modifier[m].n + ' | Heart falls ' + pct(A.modifier[m].w, A.modifier[m].n) + ' |');
  L.push('');
  L.push('### Spells owned at the end (win rate of owners, baseline ' + (100 * base).toFixed(1) + '%)');
  L.push(Object.keys(A.spell).sort((a, b) => A.spell[b].w / A.spell[b].n - A.spell[a].w / A.spell[a].n).map(s => s + ' ' + pct(A.spell[s].w, A.spell[s].n)).join(' · '));
  L.push('');
  L.push('### Pace');
  const T = pace(A);
  L.push('Player actions per game ' + (A.acts / A.done).toFixed(0) + ' (' + (A.perPlayerActs / A.done).toFixed(0) + ' per player), system actions ' + (A.sys / A.done).toFixed(1) + ', steps ' + (A.steps / A.done).toFixed(0) + '. ' +
    'Timer budget per game: **' + T.max.toFixed(1) + ' min** if every timer runs out; animations ' + T.lead.toFixed(1) + ' min of that. Players who use 60% of each timer: **' + T.at(.6).toFixed(1) + ' min**. Decisions per player-minute at 60%: ' + ((A.perPlayerActs / A.done) / T.at(.6)).toFixed(1) + '.');
  L.push('Minutes of timer per game by step: ' + Object.keys(A.dur).sort((a, b) => A.dur[b] - A.dur[a]).map(t => t + ' ' + (A.dur[t] / A.done / 60000).toFixed(1)).join(', ') + '.');
  L.push('');
  L.push(hypotheses(A, opt).join('\n'));
  if (A.errN || A.invN) {
    L.push(''); L.push('### Errors and invariant violations');
    for (const e in A.errors) L.push('- ' + A.errors[e] + '× ' + e);
    for (const e in A.inv) L.push('- ' + A.inv[e] + '× ' + e);
  }
  return L.join('\n');
}

function pace(A) { const n = A.done * 60000, d = Object.values(A.dur).reduce((a, b) => a + b, 0) / n, lead = A.lead / n; return { max: A.tMax / n, lead, at: f => lead + f * d }; }
function quant(hist, q) { const ks = Object.keys(hist).map(Number).sort((a, b) => a - b); const tot = ks.reduce((t, k) => t + hist[k], 0); let c = 0; for (const k of ks) { c += hist[k]; if (c >= q * tot) return k; } return ks.length ? ks[ks.length - 1] : 0; }
function ambStats(A, base) {
  const ids = Object.keys(A.amb), rate = (x, ps) => { let n = 0, m = 0; for (const p in x.byPol) if (ps(p)) { n += x.byPol[p].n; m += x.byPol[p].met; } return n ? 100 * m / n : null; };
  const o = { focus: ids.map(id => rate(A.amb[id], p => p === 'ambition')).filter(x => x != null), others: ids.map(id => rate(A.amb[id], p => p !== 'ambition' && p !== 'random')).filter(x => x != null), dev: 0, devId: '', rows: {} };
  for (const id of ids) { const x = A.amb[id]; let ex = 0; for (const p in x.byPol) ex += x.byPol[p].n * A.pol[p].w / A.pol[p].n; const d = 100 * (x.win - ex) / x.n; void base;   // against the same bots' own average, so a badly played seat does not count against its Ambition
     o.rows[id] = [rate(A.amb[id], p => p === 'ambition'), rate(A.amb[id], p => p !== 'ambition' && p !== 'random'), d]; if (Math.abs(d) > Math.abs(o.dev)) { o.dev = d; o.devId = id; } }
  return o;
}
/* One row per hypothesis: what it measures, the numbers, and which of them are inside the RULES §15 band. */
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

/* ------------------------------------------------------------------ H9: finale best-response matrix */
async function runH9(opt) {
  const plans = ['spread', 'smart', 'allin', 'burst', 'late', 'nash'];
  const per = opt.games;
  const M = {};
  for (const me of plans) for (const field of plans) {
    const o = Object.assign({}, opt, { mix: ['balanced/' + me].concat(Array(opt.players - 1).fill('balanced/' + field)).join(','), games: per, quiet: true });
    const A = await runParallel(o);
    const meName = 'balanced/' + me;
    const pf = A.polFin[meName] || { s: 0, n: 1, g: 0 };
    M[me + '|' + field] = { win: A.pol[meName] ? A.pol[meName].w / A.pol[meName].n : 0, fin: pf.s / pf.n, glow: pf.g / pf.n, ht: A.fallToll, done: A.done };
  }
  return { plans, M };
}

/* ------------------------------------------------------------------ main / workers */
function runRange(opt, from, to) {
  const E = require(ENGINE_PATH);
  applyOverrides(E, opt.set);
  const A = newAgg();
  for (let gi = from; gi < to; gi++) addGame(A, playGame(E, opt, gi));
  return A;
}
function runParallel(opt) {
  const W = Math.max(1, Math.min(opt.workers, Math.ceil(opt.games / 200)));
  const per = Math.ceil(opt.games / W);
  const jobs = [];
  for (let w = 0; w < W; w++) {
    const from = w * per, to = Math.min(opt.games, from + per);
    if (from >= to) break;
    if (W === 1) { jobs.push(Promise.resolve(runRange(opt, from, to))); break; }
    jobs.push(new Promise((res, rej) => { const wk = new Worker(__filename, { workerData: { opt, from, to } }); wk.on('message', res); wk.on('error', rej); }));
  }
  return Promise.all(jobs).then(parts => parts.reduce((a, b) => mergeAgg(a, b), newAgg()));
}
function h9Report(r, opt) {
  const L = ['### H9: finale commitment plans, best-response matrix (' + opt.players + ' players, ' + opt.games + ' games per cell, all other play "balanced")', '',
    'Cell = my mean finale Glow (my game win rate) when I play the row plan and every rival plays the column plan. **Bold** = best reply to that column.', '',
    '| me \\ field | ' + r.plans.join(' | ') + ' |', '|---|' + r.plans.map(() => '---').join('|') + '|'];
  const best = {};
  for (const f of r.plans) { let b = null; for (const m of r.plans) if (!b || r.M[m + '|' + f].fin > r.M[b + '|' + f].fin) b = m; best[f] = b; }
  for (const m of r.plans) L.push('| ' + m + ' | ' + r.plans.map(f => { const c = r.M[m + '|' + f]; const t = c.fin.toFixed(1) + ' (' + (100 * c.win).toFixed(0) + '%)'; return best[f] === m ? '**' + t + '**' : t; }).join(' | ') + ' |');
  const selfBR = r.plans.filter(p => best[p] === p && p !== 'nash');
  L.push(''); L.push('Plans that are a best reply to themselves (pure symmetric equilibria): ' + (selfBR.length ? selfBR.join(', ') : 'none') + '.');
  const hc = r.plans.map(p => { const c = r.M[p + '|' + p]; const ft = c.ht || {}; return p + ': ' + [1, 2, 3].map(t => (100 * (ft[t] || 0) / c.done).toFixed(0) + '%').join('/'); });
  L.push('Heart falls in toll 1/2/3 when everyone plays the same plan — ' + hc.join('; ') + '.');
  return L.join('\n');
}
/* softmax temperature that best explains who won, given the lanterns at each stage (one value per stage) */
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
  const die = [await run('extra die', G / 4, { mix: 'all8', die: true }), await run('extra die (experts)', G / 4, { mix: 'expert', die: true })].map(A => A.die[1][1] / A.die[1][0] - A.die[0][1] / A.die[0][0]);
  const three = 'expert'.concat(',expert'.repeat(N - 2)), vs = {}; for (const p of ['default', 'random']) vs[p] = win(await run(p + ' v Experts', G / 5, { mix: p + ',' + three }), p);
  const caut = win(await run('Expert v cautious', G / 5, { mix: 'expert' + ',cautious'.repeat(N - 1) }), 'expert');
  const duel = {}; for (const p of ['duelhigh', 'duellow', 'duelany']) duel[p] = first(await run('duel ' + p, G / 5, { players: 2, mix: 'expert,expert/' + p, timetable: ['duel'] }), 'expert/' + p, 'duel');
  const wd = {}; for (const p of ['ward0', 'ward2', 'ward3']) { const A = await run('warding ' + p, G / 10, { mix: 'expert/' + p + ',' + three, timetable: ['warding'] }); wd[p] = [gl(A, 'expert/' + p, 'warding'), gl(A, 'expert', 'warding')]; }
  const h9 = await runH9(Object.assign({}, opt, { games: Math.max(40, Math.round(G / 40)) }));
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
  say(''); say('Equity temperature per stage (fitted): ' + tau.join(', ') + '.'); say(''); say(h9Report(h9, Object.assign({}, opt, { games: Math.max(40, Math.round(G / 40)) })));
  return L.join('\n');
}
if (!isMainThread) {
  parentPort.postMessage(runRange(workerData.opt, workerData.from, workerData.to));
} else {
  const opt = parseArgs(process.argv.slice(2));
  if (opt.test) { const E = require(ENGINE_PATH); applyOverrides(E, opt.set); process.exit(runTests(E) ? 1 : 0); }
  const t0 = Date.now();
  if (opt.bands) {
    runBands(opt).then(txt => { if (opt.md) fs.writeFileSync(opt.md, txt + '\n'); console.log('(' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)'); }).catch(e => { console.error(e); process.exit(1); });
  } else if (opt.h9) {
    runH9(opt).then(r => { const txt = h9Report(r, opt); console.log(txt); if (opt.md) fs.writeFileSync(opt.md, txt + '\n'); console.log('(' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)'); }).catch(e => { console.error(e); process.exit(1); });
  } else runParallel(opt).then(A => {
    const secs = (Date.now() - t0) / 1000;
    const txt = report(A, opt, secs);
    if (!opt.quiet) console.log(txt);
    if (opt.md) fs.writeFileSync(opt.md, txt + '\n');
    if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(A, null, 1));
    if (opt.quiet) console.log('games ' + A.games + ' done ' + A.done + ' errors ' + A.errN + ' invariants ' + A.invN + ' in ' + secs.toFixed(1) + ' s');
    process.exit(A.stuck || A.invN ? 1 : 0);
  }).catch(e => { console.error(e); process.exit(1); });
}
