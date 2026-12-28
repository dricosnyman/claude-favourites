#!/usr/bin/env node
/* Mistlecroft headless Monte Carlo simulator and rules test-suite (ENGINE builder).
 *
 *   node tools/sim.js [--games 10000] [--players 4] [--mix balanced] [--seed 1] [--workers 4]
 *                     [--set KEY=VALUE ...] [--villain gloam] [--creature x] [--modifier x|none] [--length short|standard|long]
 *                     [--timetable duel,spire,...] [--check] [--json out.json] [--md out.md] [--quiet]
 *   node tools/sim.js --test            unit tests for the tricky rules + invariant checker
 *   node tools/sim.js --h9 --games 1000 finale best-response matrix between commitment plans (CRITIQUE H9)
 *
 * --mix   comma list of bot policies, one per seat, rotated every game so seats cancel out
 *         (a shorter list repeats). Special: "all8" = a random 4 of the 8 RULES §15 strategies each game;
 *         "field" = 1 random policy against N-1 'balanced'.
 *         Policies: default balanced random greedy cautious hoarder aggressor ambition engine expert,
 *         or "base/plan" to swap only the finale plan (spread smart allin late expert random), e.g. balanced/allin
 * --set   tune constants: --set HEART_BASE=21 --set "AWARDS.4=[7,5,3,1]" --set spells.brightspur.base.n=3
 *         (paths starting with a CONTENT table name - spells, potions, creatures, ... - edit CONTENT; others edit K)
 * --check run the invariant checker after every action (slower) and a determinism replay on 1 game in 50.
 */
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const ENGINE_PATH = path.join(__dirname, '..', 'src', '10_engine.js');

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
    if (P.lessons < 0 || P.lessons > k.LESSON_CAP) bad.push(p + ' lessons ' + P.lessons);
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
  const st = { acts: 0, sys: 0, errors: [], inv: [], steps: 0, timerMax: 0, timerTypical: 0, perPlayer: ids.map(() => 0) };
  const actions = [];
  const keep = opt.check && gi % 50 === 0;
  let lastStepId = null, tweakFrom = -1;
  st.tweaks = 0; st.tweaksUsed = 0;
  const TYP = { choose: .55, tweak: .45, doors: .55, workshop: .5, loot: .5, commit: .6, peek: .6, react: .6, talk: .6, brief: .5, term: .5, rite: .5, draft: .5, shush: .5, hunger: .5 };
  const noteStep = () => {
    const s = S.step;
    if (s && s.id === lastStepId) return;
    if (tweakFrom >= 0) { st.tweaks++; for (let i = tweakFrom; i < S.log.length; i++) { const e = S.log[i]; if (e.t === 'spark-reroll' || e.t === 'hush' || e.t === 'spark-light' || (e.t === 'cast' && e.when === 'tweak')) { st.tweaksUsed++; break; } } tweakFrom = -1; }
    if (!s) return;
    lastStepId = s.id; st.steps++;
    if (s.type === 'tweak') tweakFrom = S.log.length;
    const lead = Math.max(0, s.opensAt - S.at), dur = s.deadline != null ? s.deadline - s.opensAt : 0;
    st.timerMax += lead + dur; st.timerTypical += lead + dur * (TYP[s.type] || .5);
  };
  const act = (player, kind, payload, sys) => {
    seq++; at += 250;
    const a = { seq, player, kind, payload, entropy: Math.floor(R.next() * 4503599627370496), at };
    if (keep) actions.push(a);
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
    if (sys) st.sys++; else { st.acts++; const i = ids.indexOf(player); if (i >= 0) st.perPlayer[i]++; }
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
  let guard = 0, stuck = false;
  try {
    while (S.phase !== 'over') {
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
  return summarise(E, S, seats, ids, st);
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
  out.finGlow = ids.map(p => (g.P[p].glowBy.valor || 0) + (g.P[p].glowBy.lastLight || 0) + (g.P[p].glowBy.unspent || 0));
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
  m.spire = { glide: 0, dive: 0, slip: 0 };
  m.pantry = { raids: 0, wakes: 0, rounds: 0, choices: 0 };
  m.caul = { glow: [0, 0, 0, 0, 0], n: [0, 0, 0, 0, 0], perfect: 0, contests: 0 };
  m.market = { pairs: [], noBid: 0, bidders: 0, levels: {} };
  m.ward = { waves: 0, holds: 0 };
  m.beast = { r1: 0, guesses: 0, correct: 0, testScore: 0, testN: 0, noTestScore: 0, noTestN: 0 };
  m.tug = { n: 0, allSame: 0 };
  m.rune = { claims: 0, contested: 0, patterns: {} };
  m.hexB = [];
  let caulIngs = null, wager = null;
  const tested = {};
  for (const e of S.log) {
    switch (e.t) {
      case 'challenge': brightBy[e.ci] = e.brightest || []; break;
      case 'spire': for (const p in e.choice) m.spire[e.choice[p]]++; break;
      case 'pantry-roll': m.pantry.rounds++; break;
      case 'golem-wakes': m.pantry.wakes++; break;
      case 'reveal': if (e.id === 'pantry') m.pantry.choices += Object.keys(e.choices).length; break;
      case 'cauldron-start': caulIngs = e.ings; m.caul.contests += Object.keys(e.ings).length; break;
      case 'perfect20': m.caul.perfect++; break;
      case 'market-bids': for (const p in e.bids) { m.market.bidders++; const b = e.bids[p]; if (b.every(x => !x)) m.market.noBid++; for (const x of b) if (x) m.market.levels[x] = (m.market.levels[x] || 0) + 1; } break;
      case 'market': for (const w of e.wins) m.market.pairs.push([LOTV[w.lot] || 0, w.bid]); break;
      case 'ward': m.ward.waves++; if (e.hold) m.ward.holds++; break;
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
function newAgg() { return { polFin: {}, tweaks: 0, tweaksUsed: 0, h: { spire: { glide: 0, dive: 0, slip: 0 }, pantry: { raids: 0, wakes: 0, rounds: 0, choices: 0 }, caul: { glow: [0, 0, 0, 0, 0], n: [0, 0, 0, 0, 0], perfect: 0, contests: 0 }, market: { pairs: [], noBid: 0, bidders: 0, levels: {} }, ward: { waves: 0, holds: 0 }, beast: { r1: 0, guesses: 0, correct: 0, testScore: 0, testN: 0, noTestScore: 0, noTestN: 0 }, tug: { n: 0, allSame: 0 }, rune: { claims: 0, contested: 0, patterns: {} }, hexB: { n: 0, sum: 0, hist: {} }, fin: { n: 0, s1: 0, s2: 0, p1: 0, p2: 0 }, under: { g: [0, 0, 0], n: [0, 0, 0] }, pot: { sum: 0, n: 0, hist: {} }, keeperGlow: 0 }, games: 0, done: 0, errors: {}, errN: 0, inv: {}, invN: 0, stuck: 0, pol: {}, src: {}, srcN: 0, half: [0, 0], c1: [0, 0], c1last: [0, 0], ll: [0, 0], finTop: [0, 0], fallen: 0, fallToll: {}, tolls: 0, ch: {}, amb: {}, house: {}, keeper: {}, creature: {}, villain: {}, modifier: {}, spell: {}, acts: 0, sys: 0, steps: 0, tMax: 0, tTyp: 0, perPlayerActs: 0, glowSum: 0, glowN: 0, winGlow: 0, margin: 0, rolloff: 0, ev: {}, glowHist: {} }; }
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
    const bp = x.byPol[r.seats[i]] || (x.byPol[r.seats[i]] = { n: 0, met: 0 }); bp.n++; if (a.met) bp.met++;
    bump(A.house, r.houses[i], i === w ? 1 : 0);
    for (const s of new Set(r.spells[i])) bump(A.spell, s, i === w ? 1 : 0);
  }
  if (r.keeper >= 0) bump(A.keeper, r.creature + ':' + ['egg', 'young', 'grown', 'mighty'][r.cstage], r.keeper === w ? 1 : 0);
  bump(A.creature, r.creature, 0);
  const v = A.villain[r.villain] || (A.villain[r.villain] = { n: 0, dusk: 0, fallen: 0 }); v.n++; v.dusk += r.duskFinale; v.fallen += r.fallen ? 1 : 0;
  bump(A.modifier, r.modifier || 'none', r.fallen ? 1 : 0);
  A.acts += r.st.acts; A.sys += r.st.sys; A.steps += r.st.steps; A.tMax += r.st.timerMax; A.tTyp += r.st.timerTypical;
  A.perPlayerActs += r.st.acts / N;
  A.tweaks += r.st.tweaks || 0; A.tweaksUsed += r.st.tweaksUsed || 0;
  const m = r.m, H = A.h;
  if (m) {
    for (const k of ['glide', 'dive', 'slip']) H.spire[k] += m.spire[k];
    for (const k in m.pantry) H.pantry[k] += m.pantry[k];
    for (let i = 0; i < 5; i++) { H.caul.glow[i] += m.caul.glow[i]; H.caul.n[i] += m.caul.n[i]; }
    H.caul.perfect += m.caul.perfect; H.caul.contests += m.caul.contests;
    if (H.market.pairs.length < 20000) H.market.pairs.push(...m.market.pairs);
    H.market.noBid += m.market.noBid; H.market.bidders += m.market.bidders; for (const l in m.market.levels) H.market.levels[l] = (H.market.levels[l] || 0) + m.market.levels[l];
    H.ward.waves += m.ward.waves; H.ward.holds += m.ward.holds;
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
  const num = (a, b) => { for (const k in b) { if (k === 'pairs') { a[k] = (a[k] || []).concat(b[k]).slice(0, 40000); continue; } if (typeof b[k] === 'number') a[k] = (a[k] || 0) + b[k]; else if (Array.isArray(b[k])) { a[k] = a[k] || b[k].map(() => 0); b[k].forEach((v, i) => a[k][i] += v); } else if (b[k] && typeof b[k] === 'object') { a[k] = a[k] || {}; num(a[k], b[k]); } } };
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
  tgt('Most finale Glow wins the game', pct(A.finTop[1], A.finTop[0]), '35–55%');
  tgt('Last Light winner wins the game', pct(A.ll[1], A.ll[0]), '≤ 45%');
  tgt('Heart falls', pct(A.fallen, A.done), '75–90%');
  const ft = A.fallToll; tgt('…in toll 1 / 2 / 3 / 4 (of games)', [1, 2, 3, 4].map(t => pct(ft[t] || 0, A.done)).join(' / '), '≤10% / 35–50% / 40–55%');
  tgt('Final roll-off needed', pct(A.rolloff, A.done), 'rare');
  L.push('');
  L.push('### Challenges');
  L.push('| challenge | games | mean score | mean spread (max−min) | 1st-place ties | game winner placed 1st | winner Glow − others | top strategy share of 1sts |'); L.push('|---|---|---|---|---|---|---|---|');
  for (const id of Object.keys(A.ch).sort()) {
    const x = A.ch[id]; const tops = Object.keys(x.firstBy).sort((a, b) => x.firstBy[b] - x.firstBy[a]); const fb = tops.length ? tops[0] + ' ' + pct(x.firstBy[tops[0]], Object.values(x.firstBy).reduce((a, b) => a + b, 0)) : '';
    L.push('| ' + id + ' | ' + x.n + ' | ' + (x.scoreSum / x.n).toFixed(1) + ' | ' + (x.spread / x.n).toFixed(1) + ' | ' + pct(x.ties, x.n) + ' | ' + pct(x.winnerWins, x.n) + ' | ' + ((x.glowW - x.glowO) / x.n).toFixed(2) + ' | ' + fb + ' |');
  }
  L.push('');
  L.push('### Ambitions');
  const pols = Object.keys(A.pol);
  L.push('| ambition | held | achieved | holder win rate | achieved by policy |'); L.push('|---|---|---|---|---|');
  for (const id of Object.keys(A.amb).sort()) { const x = A.amb[id]; L.push('| ' + id + ' | ' + x.n + ' | ' + pct(x.met, x.n) + ' | ' + pct(x.win, x.n) + ' | ' + pols.filter(p => x.byPol[p]).map(p => p + ' ' + pct(x.byPol[p].met, x.byPol[p].n)).join(', ') + ' |'); }
  L.push('');
  L.push('### Houses, Keepers, villains, modifiers');
  L.push('| item | n | win rate / note |'); L.push('|---|---|---|');
  for (const h of Object.keys(A.house).sort()) L.push('| house ' + h + ' | ' + A.house[h].n + ' | ' + pct(A.house[h].w, A.house[h].n) + ' |');
  for (const h of Object.keys(A.keeper).sort()) L.push('| keeper ' + h + ' | ' + A.keeper[h].n + ' | ' + pct(A.keeper[h].w, A.keeper[h].n) + ' |');
  for (const v of Object.keys(A.villain).sort()) L.push('| villain ' + v + ' | ' + A.villain[v].n + ' | mean Dusk at finale ' + (A.villain[v].dusk / A.villain[v].n).toFixed(1) + ', Heart falls ' + pct(A.villain[v].fallen, A.villain[v].n) + ' |');
  for (const m of Object.keys(A.modifier).sort()) L.push('| modifier ' + m + ' | ' + A.modifier[m].n + ' | Heart falls ' + pct(A.modifier[m].w, A.modifier[m].n) + ' |');
  L.push('');
  L.push('### Spells owned at the end (win rate of owners, baseline ' + (100 * base).toFixed(1) + '%)');
  L.push(Object.keys(A.spell).sort((a, b) => A.spell[b].w / A.spell[b].n - A.spell[a].w / A.spell[a].n).map(s => s + ' ' + pct(A.spell[s].w, A.spell[s].n)).join(' · '));
  L.push('');
  L.push('### Pace');
  const mins = A.tTyp / A.done / 60000, minsMax = A.tMax / A.done / 60000;
  L.push('Player actions per game ' + (A.acts / A.done).toFixed(0) + ' (' + (A.perPlayerActs / A.done).toFixed(0) + ' per player), system actions ' + (A.sys / A.done).toFixed(1) + ', steps ' + (A.steps / A.done).toFixed(0) + '. ' +
    'Timer budget per game: **' + minsMax.toFixed(1) + ' min** if every timer runs out (target 26–34), **' + mins.toFixed(1) + ' min** typical (animations + about half of each decision timer). Decisions per player per typical minute: ' + ((A.perPlayerActs / A.done) / mins).toFixed(1) + ' (target ≥ 2).');
  L.push('');
  L.push(hypotheses(A, opt).join('\n'));
  if (A.errN || A.invN) {
    L.push(''); L.push('### Errors and invariant violations');
    for (const e in A.errors) L.push('- ' + A.errors[e] + '× ' + e);
    for (const e in A.inv) L.push('- ' + A.inv[e] + '× ' + e);
  }
  return L.join('\n');
}

function quant(hist, q) { const ks = Object.keys(hist).map(Number).sort((a, b) => a - b); const tot = ks.reduce((t, k) => t + hist[k], 0); let c = 0; for (const k of ks) { c += hist[k]; if (c >= q * tot) return k; } return ks.length ? ks[ks.length - 1] : 0; }
function hypotheses(A, opt) {
  const H = A.h, L = [], row = (id, what, val, band) => L.push('| ' + id + ' | ' + what + ' | ' + val + ' | ' + band + ' |');
  L.push('### Critic hypotheses (CRITIQUE.md §6) under the current rules and bots');
  L.push('| ID | metric | simulated | pass band |'); L.push('|---|---|---|---|');
  const sp = H.spire, spT = sp.glide + sp.dive + sp.slip;
  if (spT) row('H1', 'Spire Glide / Dive / Slip share', [sp.glide, sp.dive, sp.slip].map(x => pct(x, spT)).join(' / '), 'each 15–60%');
  if (H.pantry.rounds) { const raids = A.ch.pantry ? A.ch.pantry.n : 0; row('H2', 'Pantry wake rate; rounds per raid; real choices per player', pct(H.pantry.wakes, raids) + '; ' + (H.pantry.rounds / Math.max(1, raids)).toFixed(1) + '; ' + (H.pantry.choices / Math.max(1, raids * opt.players)).toFixed(1), 'wake 15–35%; 3.0–4.5; ≥ 2.0'); }
  if (H.caul.contests) { const g = i => H.caul.n[i] ? (H.caul.glow[i] / H.caul.n[i]).toFixed(2) : '–'; row('H3', 'Cauldron Glow holding 0/1/2/3/4+ ingredients; Perfect 20 rate', [0, 1, 2, 3, 4].map(g).join(' / ') + '; ' + pct(H.caul.perfect, H.caul.contests), 'gap (4+ − 0) ≤ 1.0; Perfect 15–35%'); }
  row('H4', 'Duel of Lanterns split mix', 'n/a (challenge not in v1.0 rules)', '≥ 30% mixed');
  if (H.market.bidders) { const rho = spearman(H.market.pairs); const lv = H.market.levels, tot = Object.values(lv).reduce((a, b) => a + b, 0), top = Object.keys(lv).sort((a, b) => lv[b] - lv[a])[0]; row('H5', 'Market ρ(Lot value, winning bid); no-bid share; most common bid', (rho == null ? '–' : rho.toFixed(2)) + '; ' + pct(H.market.noBid, H.market.bidders) + '; ' + (top ? top + ' (' + pct(lv[top], tot) + ')' : '–'), 'ρ ≥ 0.5; 10–40%; ≤ 50%'); }
  if (H.ward.waves) row('H6', 'Warding hold rate per wave', pct(H.ward.holds, H.ward.waves), '45–65%');
  if (H.beast.guesses) row('H7', 'Beast round-1 guesses; correct guesses; Test gain (points)', pct(H.beast.r1, H.beast.guesses) + '; ' + pct(H.beast.correct, H.beast.guesses) + '; ' + (H.beast.testN && H.beast.noTestN ? (H.beast.testScore / H.beast.testN - H.beast.noTestScore / H.beast.noTestN).toFixed(2) : '–'), '10–40%; 35–60%; ≤ +2');
  if (H.tug.n) row('H8', 'Tugs where every player scores the same', pct(H.tug.allSame, H.tug.n), '≤ 15%');
  row('H9', 'Finale: pure policy best-replies to itself?', 'run `--h9` (matrix)', 'no pure symmetric NE');
  const ft = A.fallToll; row('H10', 'Heart falls in toll 1 / 2 / 3 / survives', [1, 2, 3].map(t => pct(ft[t] || 0, A.done)).join(' / ') + ' / ' + pct(A.done - A.fallen, A.done), '≤5% / 30–50% / 35–55% / 5–20%');
  const sd = (s1, s2, n) => Math.sqrt(Math.max(0, s2 / n - (s1 / n) ** 2));
  if (H.fin.n) { const a = sd(H.fin.s1, H.fin.s2, H.fin.n), b = sd(H.fin.p1, H.fin.p2, H.fin.n); row('H11', 'sd(finale Glow) / sd(pre-finale Glow); Last Light holder wins', a.toFixed(1) + ' / ' + b.toFixed(1) + ' = ' + (a / b).toFixed(2) + '; ' + pct(A.ll[1], A.ll[0]), '≤ 0.70; ≤ 40%'); }
  row('H12', 'Halfway leader wins; leader after challenge 1 wins', pct(A.half[1], A.half[0]) + '; ' + pct(A.c1[1], A.c1[0]), '45–60%; 30–40%');
  if (H.pot.n) row('H13', 'Glow from potions per player (mean, p95); Engine bot win rate', (H.pot.sum / H.pot.n).toFixed(2) + ', ' + quant(H.pot.hist, .95) + '; ' + (A.pol.engine ? pct(A.pol.engine.w, A.pol.engine.n) : 'not seated'), '≤ 4, ≤ 8; ≤ 35%');
  const ambs = Object.keys(A.amb), base = 100 / opt.players;
  if (ambs.length) { const af = ambs.map(id => A.amb[id].byPol.ambition ? 100 * A.amb[id].byPol.ambition.met / A.amb[id].byPol.ambition.n : null).filter(x => x != null); const dev = Math.max(...ambs.map(id => Math.abs(100 * A.amb[id].win / A.amb[id].n - base))); row('H14', 'Ambition achieved by the Ambition bot (min–max); worst holder win-rate deviation', (af.length ? Math.min(...af).toFixed(0) + '–' + Math.max(...af).toFixed(0) + '%' : 'not seated') + '; ' + dev.toFixed(1) + ' pp', '35–65%; ±4 pp'); }
  const hs = Object.keys(A.house); if (hs.length) row('H15', 'House win rates', hs.map(h => h + ' ' + pct(A.house[h].w, A.house[h].n)).join(', '), '±3 pp of ' + base.toFixed(0) + '%');
  const u = H.under, g0 = u.n[0] ? u.g[0] / u.n[0] : 0; row('H16', 'Last after challenge 1 reaches top 2; finale Glow per Underdog die (1 / 2 dice)', pct(A.c1last[1], A.c1last[0]) + '; ' + (u.n[1] ? (u.g[1] / u.n[1] - g0).toFixed(2) : '–') + ' / ' + (u.n[2] ? ((u.g[2] / u.n[2] - g0) / 2).toFixed(2) : '–'), '≥ 25%; 1.2–2.0');
  row('H17', 'Kingmaking flips', 'not measured (needs equity estimates)', '≤ 5%');
  if (H.hexB.n) row('H18', 'Hex pips against the Brightest per challenge (mean / p99)', (H.hexB.sum / H.hexB.n).toFixed(2) + ' / ' + quant(H.hexB.hist, .99), '≤ 1 Glow / ≤ 4 Glow (pips here)');
  row('H19', 'Ghost (default) vs 3 Experts', 'run `--mix default,expert,expert,expert`', '3–8%, ≤ Random');
  if (H.rune.claims) { const pt = H.rune.patterns, tot = Object.values(pt).reduce((a, b) => a + b, 0); row('H20', 'Rune contested claims; Run of 4 + Four of a Kind', pct(H.rune.contested, H.rune.claims) + '; ' + pct((pt.run4 || 0) + (pt.four || 0), tot), '20–45%; ≤ 10%'); }
  row('H21', 'Random vs 3 Experts; Expert vs 3 Cautious', 'run the two mixes', 'Random 5–12%; Expert ≤ 45%');
  const kp = Object.keys(A.keeper).reduce((t, k) => t + A.keeper[k].n, 0), kw = Object.keys(A.keeper).reduce((t, k) => t + A.keeper[k].w, 0);
  row('H22', 'Keeper win rate; Keeper\'s Pride + creature Glow per game', pct(kw, kp) + '; ' + (H.keeperGlow / A.done).toFixed(2), '≤ baseline + 5 pp; ≤ 6');
  row('H23', 'Mean Dusk at the finale per villain', Object.keys(A.villain).sort().map(v => v + ' ' + (A.villain[v].dusk / A.villain[v].n).toFixed(1)).join(', '), '4–9 each');
  const mins = A.tTyp / A.done / 60000; row('H24', 'Decisions per player-minute; max timer minutes; empty Tweak windows', ((A.perPlayerActs / A.done) / mins).toFixed(1) + '; ' + (A.tMax / A.done / 60000).toFixed(1) + '; ' + pct(A.tweaks - A.tweaksUsed, A.tweaks), '≥ 2.0; 24–32; auto-skip if ≥ 50%');
  return L;
}

/* ------------------------------------------------------------------ H9: finale best-response matrix */
async function runH9(opt) {
  const plans = ['spread', 'smart', 'allin', 'late', 'expert'];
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

/* ------------------------------------------------------------------ unit tests */
function runTests(E) {
  let pass = 0, fail = 0;
  const ok = (cond, name, extra) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (extra ? ' — ' + extra : '')); } };
  const mk = (n, options, seed) => {
    const R = E._.makeRng(seed || 7, 3, 3, 3);
    let S = E.lobby({ code: 'TST', seed: seed || 99 }), seq = 0, at = 1e12;
    const ids = []; for (let i = 0; i < n; i++) ids.push('p' + i);
    const T = {
      ids, R,
      get S() { return S; }, set S(v) { S = v; },
      act(p, kind, payload, entropy) { seq++; at += 100; const a = { seq, player: p, kind, payload, entropy: entropy != null ? entropy : Math.floor(R.next() * 4503599627370496), at }; S = E.apply(S, a); return S; },
      timeAdvance(ms) { at += ms; },
      atNow: () => at,
      botAll(policy, untilFn, max) { for (let g = 0; g < (max || 3000); g++) { if (untilFn && untilFn(S)) return true; if (S.phase === 'over') return false; let moved = false; for (const p of ids) { const a = E.bot(S, p, policy || 'balanced'); if (a) { const before = S; T.act(p, a.kind, a.payload); if (S !== before && !S.lastError) moved = true; } } if (!moved) { const d = E.deadline(S); if (d == null) return false; at = Math.max(at, d); T.act(ids[0], 'timeout', { step: S.step.id }); } } return false; }
    };
    ids.forEach(p => T.act(p, 'join', { name: p.toUpperCase(), avatar: 'owl' }));
    if (options) T.act('p0', 'start', { options });
    return T;
  };
  const toChallenge = (T, id) => T.botAll('balanced', S => S.g && S.g.ch && S.g.ch.id === id && S.step && S.step.type === 'choose');
  const pass1 = name => (S => S.step && S.step.type === name);

  // lobby
  { const T = mk(3); ok(T.S.players.length === 3 && T.S.host === 'p0', 'lobby: join and host');
    T.act('p1', 'start', { options: {} }); ok(T.S.phase === 'lobby' && T.S.lastError && T.S.lastError.player === 'p1', 'lobby: only the host starts');
    T.act('p0', 'kick', { player: 'p2' }); ok(T.S.players.length === 2, 'lobby: kick');
    T.act('p0', 'leave', {}); ok(T.S.host === 'p1', 'lobby: host hand-over');
    const T2 = mk(1); T2.act('p0', 'start', { options: {} }); ok(T2.S.phase === 'lobby', 'lobby: needs 2 players');
    const T7 = mk(6); T7.act('p6', 'join', { name: 'X' }); ok(T7.S.players.length === 6 && T7.S.lastError, 'lobby: max 6');
  }
  // immutability and determinism
  { const T = mk(4, {}); const snap = JSON.stringify(T.S); const a = E.bot(T.S, 'p0', 'balanced'); const S2 = E.apply(T.S, { seq: 999, player: 'p0', kind: a.kind, payload: a.payload, entropy: 5, at: 2e12 }); ok(JSON.stringify(T.S) === snap && S2 !== T.S, 'apply never mutates its input');
    const S3 = E.apply(T.S, { seq: 999, player: 'p0', kind: a.kind, payload: a.payload, entropy: 5, at: 2e12 }); ok(JSON.stringify(S2) === JSON.stringify(S3), 'apply is deterministic'); }
  // stale system actions are harmless
  { const T = mk(4, {}); const st = T.S.step.id; const S0 = T.S; T.act('p1', 'timeout', { step: st }); ok(T.S === S0, 'timeout before the deadline is ignored');
    T.timeAdvance(10 * 60 * 1000); T.act('p1', 'timeout', { step: st }); ok(T.S.step && T.S.step.id !== st && T.S.g.P.p0.house, 'timeout after the deadline applies defaults');
    const S1 = T.S; T.act('p1', 'timeout', { step: st }); ok(T.S === S1, 'duplicate timeout is ignored');
    const S2 = T.S; T.act('p1', 'bot', { for: 'p2', action: { kind: 'lock', payload: { step: 1, house: 'nope' } } }); ok(T.S === S2, 'stale bot action is ignored'); }
  // view redaction
  { const T = mk(4, {}); const v = E.view(T.S, 'p0'); const o = v.players.find(p => p.id === 'p1');
    ok(v.you && v.you.houseOffer.length === 2 && typeof o.ings === 'number' && o.spells.list.every(s => s.id === null || s.shown), 'view: rivals\' secrets redacted');
    ok(v.choices && v.choices.kind === 'lock' && v.choices.fields[0].options.length === 2, 'view: choices for the Lantern Rite');
    ok(!JSON.stringify(E.view(T.S, 'p0').players).includes(T.S.g.P.p1.amb || 'zzz'), 'view: no ambition leak'); }
  // full games end with exactly one winner, at 2 and 6 players
  for (const n of [2, 6]) { const T = mk(n, {}); T.botAll('balanced'); ok(T.S.phase === 'over' && T.ids.includes(T.S.winner) && T.S.g.result.standings.length === n, n + ' players: the game terminates with one winner'); }
  // simultaneous reveal: choices hidden until reveal
  { const T = mk(4, { timetable: ['spire'], villain: 'gloam', modifier: 'none' }, 11); toChallenge(T, 'spire');
    T.act('p0', 'lock', { step: T.S.step.id, choice: { move: 'dive' } });
    const v = E.view(T.S, 'p1'); ok(!v.ch.choices.p0 && v.players.find(p => p.id === 'p0').locked, 'reveal: locked choice hidden, lock light shown');
    for (const p of ['p1', 'p2', 'p3']) T.act(p, 'lock', { step: T.S.step.id, choice: { move: 'glide' } });
    const v2 = E.view(T.S, 'p1'); ok(v2.ch.choices.p0 && v2.ch.choices.p0.move === 'dive' && T.S.step.type === 'tweak', 'reveal: all flip together, then the Tweak window'); }
  // Standard Awards ties
  { const g = { N: 4, order: ['a', 'b', 'c', 'd'], kkey: null };
    const pl = E._.placeAll(g, { a: 10, b: 10, c: 5, d: 1 }, {}); ok(pl.a.award === 6 && pl.b.award === 6 && pl.a.pos === 1 && pl.c.award === 3 && pl.d.award === 1, 'awards: tie shares averaged, rounded up');
    const pl2 = E._.placeAll(g, { a: 3, b: 3, c: 3, d: 3 }, {}); ok(pl2.a.award === 4 && pl2.d.pos === 1 && pl2.d.end === 4, 'awards: four-way tie');
    const pl3 = E._.placeAll(g, { a: 5, b: 5, c: 2, d: 2 }, { a: [3], b: [1] }); ok(pl3.a.pos === 1 && pl3.b.pos === 2 && pl3.c.award === 2, 'awards: tie-break splits a tie');
    const g2 = { N: 2, order: ['a', 'b'], kkey: null }; const p2 = E._.placeAll(g2, { a: 4, b: 4 }, {}); ok(p2.a.award === 4 && p2.b.award === 4, 'awards: 2-player tie'); }
  // Rune patterns
  { const k = E.K; const rp = r => E._.runePattern(r, k);
    ok(rp([3, 4, 5, 6]).name === 'run4' && rp([2, 2, 2, 2]).name === 'four' && rp([1, 1, 5, 5]).name === 'twoPair' && rp([1, 2, 3, 6]).name === 'run3' && rp([6, 6, 6, 1]).name === 'three' && rp([1, 3, 5, 6]).v === 0, 'rune patterns'); }
  // shared door: Library shared in Priority order with ranked picks; Greenhouse leftovers
  { const T = mk(4, { timetable: ['market', 'warding'], villain: 'warden', modifier: 'none' }, 21);
    T.botAll('balanced', pass1('doors'));
    const shelf = T.S.g.cor.shelf.slice(), pr = E._.priority(T.S.g);
    const other = T.S.g.cor.doors.find(d => d !== 'library');
    for (const p of T.ids) T.act(p, 'lock', { step: T.S.step.id, door: p === 'p3' ? other : 'library' });
    ok(T.S.step.type === 'loot' && T.S.step.who.length === 3, 'shared Library opens ranked picks for the 3 sharers');
    const before = {}; for (const p of T.ids) before[p] = T.S.g.P[p].book.length;
    const less = {}; for (const p of T.ids) less[p] = T.S.g.P[p].lessons;
    for (const p of T.S.step.who) T.act(p, 'lock', { step: T.S.step.id, picks: [[0, 1, 2, 3]], drop: T.S.g.P[p].book.length >= 4 ? [T.S.g.P[p].book[0].uid] : [] });
    const first = pr.filter(p => p !== 'p3')[0];
    ok(T.S.g.P[first].book.some(s => s.id === shelf[0]), 'shared Library: the first in Priority order gets their top pick');
    const got = pr.filter(p => p !== 'p3').map(p => T.S.g.P[p].book.length - before[p] + (T.S.g.P[p].lessons > less[p] ? 10 : 0));
    ok(shelf.length === 3 ? got.every(x => x === 1 || x === 0) : true, 'shared Library: one spell each'); }
  // Mirrorshade: takes the named rival's placement Glow when placing below them
  { const T = mk(4, { timetable: ['mirrors'], villain: 'warden', modifier: 'none' }, 31); toChallenge(T, 'mirrors');
    const P = T.S.g.P.p3; P.pots.push({ uid: 'pX', id: 'mirrorshade' }); P.book = []; T.S.g.ch.pp.p3.cast = 0;
    T.act('p3', 'lock', { step: T.S.step.id, choice: { mirror: 1 }, casts: [{ src: 'potion', uid: 'pX', target: 'p0' }] });
    ok(!T.S.lastError, 'Mirrorshade attaches', T.S.lastError && T.S.lastError.message);
    T.botAll('balanced', S => S.phase === 'corridor');
    const aw = T.S.log.filter(e => e.t === 'awards').pop(); const r3 = aw.rows.find(r => r.p === 'p3'), r0 = aw.rows.find(r => r.p === 'p0');
    ok(r3.pos > r0.pos ? (r3.mirror === 'p0' && r3.glow - (r3.bounty || 0) === r0.award) : !r3.mirror, 'Mirrorshade: Glow of the rival\'s placement', JSON.stringify([r3, r0])); }
  // Last Light: highest blow of the breaking toll, split rounded up; unspent dice +1 each
  { const T = mk(4, { timetable: ['warding'], villain: 'warden', modifier: 'none' }, 41);
    T.botAll('balanced', pass1('commit'));
    const fin = T.S.g.fin; fin.heart = 1; fin.heartMax = 1;
    for (const p of T.ids) fin.res[p] = 5;
    T.act('p0', 'lock', { step: T.S.step.id, dice: 3 }); T.act('p1', 'lock', { step: T.S.step.id, dice: 3 }); T.act('p2', 'lock', { step: T.S.step.id, dice: 0 }); T.act('p3', 'lock', { step: T.S.step.id, dice: 1 });
    for (const p of T.ids) T.act(p, 'tweak', { step: T.S.step.id, rerolls: [], casts: [] });
    const strike = T.S.log.filter(e => e.t === 'strike').pop(), ll = T.S.log.filter(e => e.t === 'last-light').pop();
    const mx = Math.max(...T.ids.map(p => strike.dmg[p]));
    ok(T.S.phase === 'over' && ll && mx > 0 && ll.lastLight.every(p => strike.dmg[p] === mx), 'Last Light goes to the hardest blow of the breaking toll');
    ok(ll && ll.lastLight.every(p => ll.rows[p].lastLight === Math.ceil(E.K.LAST_LIGHT / ll.lastLight.length)), 'Last Light split rounded up');
    ok(ll && ll.rows.p2.unspent === 5 * E.K.UNSPENT_WIN, 'unspent dice +1 each when the Heart falls'); }
  // villain endures: unspent dice cost Glow
  { const T = mk(3, { timetable: ['warding'], villain: 'gloam', modifier: 'none' }, 43);
    T.botAll('balanced', pass1('commit')); T.S.g.fin.heart = 9999;
    for (let t = 0; t < 3; t++) { for (const p of T.ids) T.act(p, 'lock', { step: T.S.step.id, dice: p === 'p0' ? 1 : 0 }); for (const p of T.ids) T.act(p, 'tweak', { step: T.S.step.id, rerolls: [], casts: [] }); }
    const ve = T.S.log.filter(e => e.t === 'villain-endures').pop(); ok(T.S.phase === 'over' && ve && ve.rows.p1.unspent < 0, 'villain endures: unspent dice cost Glow'); }
  // Eclipse halves; Steadfast prevents halving (direct dice test through the finale resolver)
  { const T = mk(2, { timetable: ['warding'], villain: 'gloam', modifier: 'none' }, 45);
    T.botAll('balanced', pass1('commit')); const fin = T.S.g.fin; fin.heart = 9999; fin.res.p0 = 4; fin.res.p1 = 4;
    T.act('p0', 'lock', { step: T.S.step.id, dice: 2 }); T.act('p1', 'lock', { step: T.S.step.id, dice: 0 });
    const r = T.S.g.fin.rd.rolls.p0; r.dice = [1, 10];
    const P = T.S.g.P.p0; P.book.push({ uid: 'sSF', id: 'steadfast', gold: false, shown: false });
    T.act('p1', 'tweak', { step: T.S.step.id, rerolls: [], casts: [] }); T.act('p0', 'tweak', { step: T.S.step.id, rerolls: [], casts: [{ src: 'spell', uid: 'sSF' }] });
    const st = T.S.log.filter(e => e.t === 'strike').pop(); ok(st && st.raw.p0 === 14, 'Steadfast: an Eclipse counts 4 and does not halve', st && JSON.stringify(st.raw));
    T.act('p0', 'lock', { step: T.S.step.id, dice: 2 }); T.act('p1', 'lock', { step: T.S.step.id, dice: 0 });
    T.S.g.fin.rd.rolls.p0.dice = [1, 10]; T.act('p0', 'tweak', { step: T.S.step.id, rerolls: [], casts: [] }); T.act('p1', 'tweak', { step: T.S.step.id, rerolls: [], casts: [] });
    const st2 = T.S.log.filter(e => e.t === 'strike').pop(); ok(st2 && st2.raw.p0 === 5, 'Eclipse halves the toll (10 → 5)', st2 && JSON.stringify(st2.raw)); }
  // Pantry: golem wakes, inside players drop their bags
  { const T = mk(3, { timetable: ['pantry'], villain: 'warden', modifier: 'none' }, 51);
    T.botAll('balanced', S => S.g && S.g.ch && S.g.ch.id === 'pantry' && S.step && S.step.type === 'tweak');
    T.S.g.ch.data.snore = 11; T.S.g.ch.data.bag.p0 = 9; T.S.g.ch.rd.shared.snore = 3;
    for (const p of T.ids) T.act(p, 'tweak', { step: T.S.step.id, rerolls: [], casts: [] });
    const w = T.S.log.filter(e => e.t === 'golem-wakes').pop(); ok(w && w.lost.p0 === 9, 'Pantry: the golem wakes and bags are lost'); }
  // Duel parry
  { const T = mk(3, { timetable: ['duel'], villain: 'warden', modifier: 'none' }, 61); toChallenge(T, 'duel');
    T.act('p0', 'lock', { step: T.S.step.id, choice: { form: 'ward', target: 'p1' } });
    T.act('p1', 'lock', { step: T.S.step.id, choice: { form: 'flare', target: 'p0' } });
    T.act('p2', 'lock', { step: T.S.step.id, choice: { form: 'flare', target: 'p0' } });
    for (const p of T.ids) T.act(p, 'tweak', { step: T.S.step.id, rerolls: [], casts: [] });
    const d = T.S.log.filter(e => e.t === 'duel').pop(); ok(d && d.parries.p0 === 2 && d.out.p0 === 'hit' && d.out.p1 === 'parried', 'Duel: Ward parries both Flares (+3 each) and hits the Flare it aimed at', d && JSON.stringify(d.out)); }
  // Glimmerward blocks a hex and pays a Spark
  { const T = mk(2, { timetable: ['mirrors'], villain: 'warden', modifier: 'none' }, 71); toChallenge(T, 'mirrors');
    const g = T.S.g; g.P.p0.book = [{ uid: 'sG', id: 'glimmerward', gold: false, shown: false }]; g.P.p1.book = [{ uid: 'sT', id: 'tanglevine', gold: false, shown: false }];
    T.act('p0', 'lock', { step: T.S.step.id, choice: { mirror: 3 }, casts: [{ src: 'spell', uid: 'sG' }] }); T.act('p1', 'lock', { step: T.S.step.id, choice: { mirror: 1 } });
    const sp = T.S.g.P.p0.sparks;
    T.act('p1', 'tweak', { step: T.S.step.id, rerolls: [], casts: [{ src: 'spell', uid: 'sT', target: 'p0' }] }); T.act('p0', 'tweak', { step: T.S.step.id, rerolls: [], casts: [] });
    ok(T.S.log.some(e => e.t === 'hex-fail' && e.target === 'p0') && T.S.g.P.p0.sparks >= Math.min(5, sp + 1), 'Glimmerward: the hex fails and pays a Spark'); }
  // one spell per challenge
  { const T = mk(2, { timetable: ['mirrors'], villain: 'warden', modifier: 'none' }, 72); toChallenge(T, 'mirrors');
    const g = T.S.g; g.P.p0.book = [{ uid: 'sA', id: 'lowlight', gold: false, shown: false }, { uid: 'sB', id: 'brightspur', gold: false, shown: false }];
    T.act('p0', 'lock', { step: T.S.step.id, choice: { mirror: 3 }, casts: [{ src: 'spell', uid: 'sA' }] }); T.act('p1', 'lock', { step: T.S.step.id, choice: { mirror: 1 } });
    T.act('p0', 'tweak', { step: T.S.step.id, rerolls: [], casts: [{ src: 'spell', uid: 'sB' }] });
    ok(T.S.lastError && /already cast/.test(T.S.lastError.message), 'one spell per challenge (PREPARED then QUICK is refused)'); }
  // 2-player and 6-player scaling numbers
  { const T = mk(2, {}); const g = T.S.g; ok(g.P.p0.houseOffer.length === 2 && E.K.AWARDS[2].join() === '6,2', '2 players: awards 6-2');
    const T6 = mk(6, {}); ok(Object.keys(T6.S.g.P).length === 6, '6 players start'); }
  // Kindlewink mutual watch: both may change
  { const T = mk(2, { timetable: ['duel'], villain: 'warden', modifier: 'none' }, 81); toChallenge(T, 'duel');
    const g = T.S.g; g.P.p0.book = [{ uid: 'k0', id: 'kindlewink', gold: false, shown: false }]; g.P.p1.book = [{ uid: 'k1', id: 'kindlewink', gold: false, shown: false }];
    T.act('p0', 'lock', { step: T.S.step.id, choice: { form: 'flare' }, casts: [{ src: 'spell', uid: 'k0', targets: ['p1'] }] });
    T.act('p1', 'lock', { step: T.S.step.id, choice: { form: 'ward' }, casts: [{ src: 'spell', uid: 'k1', targets: ['p0'] }] });
    ok(T.S.step.type === 'peek' && T.S.step.who.length === 2, 'Kindlewink: mutual watchers both get the 8 s window');
    const v = E.view(T.S, 'p0'); ok(v.step.info && v.step.info.p1 && v.step.info.p1.choice.form === 'ward' && !E.view(T.S, 'p1').step.info.p1, 'Kindlewink: each sees only the watched choice');
    T.act('p0', 'lock', { step: T.S.step.id, choice: { form: 'trick' } }); T.act('p1', 'lock', { step: T.S.step.id });
    ok(T.S.g.ch.rd.ch.p0.form === 'trick', 'Kindlewink: the watcher may change'); }
  // finale scaling and Resolve
  { const T = mk(6, { villain: 'warden', modifier: 'none', timetable: ['warding'] }, 91); T.botAll('balanced', pass1('commit'));
    const f = T.S.g.fin; ok(f.heartMax === 6 * (E.K.WARDEN_HEART_BASE + T.S.g.dusk), '6 players: Heart = N × (base + Dusk)'); ok(Object.values(f.start).every(r => r >= E.K.RESOLVE_BASE), 'Resolve ≥ base'); }
  // rematch keeps players
  { const T = mk(3, { length: 'short' }); T.botAll('balanced'); T.act('p1', 'rematch', {}); ok(T.S.phase === 'lobby' && T.S.players.length === 3, 'rematch returns to the lobby with the same players'); }
  // pause shifts the deadline
  { const T = mk(3, {}); const d0 = E.deadline(T.S); T.act('p0', 'pause', { on: true }); ok(E.deadline(T.S) === null, 'pause: no deadline'); T.timeAdvance(5000); T.act('p0', 'pause', { on: false }); ok(E.deadline(T.S) >= d0 + 5000, 'pause: the deadline moves on'); }
  // gifts cannot reach the Brightest; Shushed cannot trade
  { const T = mk(3, { timetable: ['mirrors', 'spire'], villain: 'warden', modifier: 'none' }, 101); T.botAll('default', pass1('workshop'));
    const g = T.S.g; g.P.p1.glow = 30; g.P.p0.sparks = 3;
    T.act('p0', 'gift', { step: T.S.step.id, to: 'p1', items: ['spark'] }); ok(T.S.lastError && /Brightest/.test(T.S.lastError.message), 'no gifts to the Brightest');
    g.P.p2.shushUntil = 99; T.act('p2', 'trade', { step: T.S.step.id, to: 'p0', give: ['spark'], get: [] }); ok(T.S.lastError && /Shushed/.test(T.S.lastError.message), 'Shushed players cannot trade'); }
  console.log(pass + ' passed, ' + fail + ' failed');
  return fail;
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
  const selfBR = r.plans.filter(p => best[p] === p);
  L.push(''); L.push('Plans that are a best reply to themselves (pure symmetric equilibria): ' + (selfBR.length ? selfBR.join(', ') : 'none') + '.');
  const hc = r.plans.map(p => { const c = r.M[p + '|' + p]; const ft = c.ht || {}; return p + ': ' + [1, 2, 3].map(t => (100 * (ft[t] || 0) / c.done).toFixed(0) + '%').join('/'); });
  L.push('Heart falls in toll 1/2/3 when everyone plays the same plan — ' + hc.join('; ') + '.');
  return L.join('\n');
}
if (!isMainThread) {
  parentPort.postMessage(runRange(workerData.opt, workerData.from, workerData.to));
} else {
  const opt = parseArgs(process.argv.slice(2));
  if (opt.test) { const E = require(ENGINE_PATH); applyOverrides(E, opt.set); process.exit(runTests(E) ? 1 : 0); }
  const t0 = Date.now();
  if (opt.h9) {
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
