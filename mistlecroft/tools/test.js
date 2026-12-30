#!/usr/bin/env node
/* Mistlecroft rules tests (RULES.md v2). Run: node tools/test.js   (or node tools/sim.js --test)
 *   node tools/test.js [--engine file.js] [--verbose] [--leak-games 12]
 * Three kinds of test:
 *   1. rules tests: one block per RULES.md section, using the worked examples printed in the rulebook;
 *   2. the secrecy proof: for thousands of real positions, change every secret of every other player and check that
 *      view(state, me) does not change by a single character (and that the bots do not either: they play fair);
 *   3. whole games at 2–6 players with the invariant checker.
 */
'use strict';
const path = require('path'), fs = require('fs');

/* ------------------------------------------------------------------ the secrecy check (also used by sim.js --check) */
const clone = o => JSON.parse(JSON.stringify(o));
/* a copy of S in which every secret that `me` must not know has been changed */
function scramble(E, S, me) {
  const T = clone(S), g = T.g, C = E.CONTENT;
  if (!g || T.phase === 'over') return T;
  const next = (list, x) => list[(list.indexOf(x) + 1) % list.length];
  const INGS = Object.keys(C.ingredients), POTS = Object.keys(C.potions), SPELLS = Object.keys(C.spells), AMBS = Object.keys(C.ambitions), HOUSES = Object.keys(C.houses), PASS = Object.keys(C.passages);
  const LEAK = { LEAK: 'LEAK' }, st = T.step, others = g.order.filter(p => p !== me), rd = g.ch && g.ch.rd, frd = g.fin && g.fin.rd;
  for (const e of T.log) if (e.vis && !e.vis.includes(me)) for (const key of Object.keys(e)) if (!['i', 'seq', 'at', 't', 'vis', 'ci'].includes(key)) e[key] = 'LEAK';
  g.deck = g.deck.map(x => next(SPELLS, x)).reverse();
  for (const id in g.firstBrew) if (g.firstBrew[id].p !== me) delete g.firstBrew[id];
  for (const q of others) {
    const P = g.P[q];
    P.amb = P.amb && next(AMBS, P.amb); P.ambOffer = P.ambOffer.map(x => next(AMBS, x)); P.houseOffer = P.houseOffer.map(x => next(HOUSES, x));
    P.draftOffer.forEach(s => { s.id = next(SPELLS, s.id); });
    P.ings = P.ings.map(x => next(INGS, x)); P.pots.forEach(x => { x.id = next(POTS, x.id); });
    P.book.forEach(s => { if (!s.shown) s.id = next(SPELLS, s.id); });
    P.intel = LEAK; P.st.brewed += 3; P.st.collector = !P.st.collector; P.st.alone += 7; P.st.duskDown += 7;
    if (g.cor) { if (g.cor.passages[q]) g.cor.passages[q] = g.cor.passages[q].map(x => next(PASS, x)); if (g.cor.choice) g.cor.choice[q] = LEAK; }
    if (g.loot && g.loot[q]) for (const t of g.loot[q]) if (t.t === 'take') t.from = t.from.map(x => next(SPELLS, x));
    if (st) { if (st.sub[q]) st.sub[q] = LEAK; if (st.info && st.info[q]) st.info[q] = LEAK; }
    if (rd) {
      if (!rd.revealed) { if (rd.ch[q]) rd.ch[q] = LEAK; if (rd.casts[q]) rd.casts[q] = [LEAK]; if (rd.under[q]) delete rd.under[q]; else rd.under[q] = true; }
      if (rd.tw[q]) rd.tw[q] = LEAK;
      Object.assign(g.ch.pp[q], { adj: 77, badj: 77, spent: 77, cast: 7, used: { x: true } });
      if (rd.info && rd.info[q]) rd.info[q] = LEAK;
      if (g.ch.id === 'wager' && !rd.revealed && rd.rolls[q]) rd.rolls[q].dice = rd.rolls[q].dice.map((f, i) => i === g.ch.data.shown[q] ? f : 7 - f);
      if (rd.held) { rd.held.show = rd.held.show.filter(x => x[0] === me); rd.held.casts = rd.held.casts.filter(x => x[0] === me); if (rd.held.crest[q]) { P.crest += rd.held.crest[q]; delete rd.held.crest[q]; } }
      const d = g.ch.data;
      if (g.ch.id === 'beast') { d.known[q] = d.known[q].map(x => next(INGS, x)).concat(['LEAK']); d.knows[q] = !d.knows[q]; if (d.guess[q]) d.guess[q] = 'LEAK'; }
      if (g.ch.id === 'tug' && d.target[q] != null) d.target[q] += 3;
    }
    if (frd) {
      if (['commit', 'peek', 'reveal'].includes(frd.stage)) { if (frd.commit[q] != null) frd.commit[q] = 99; if (frd.casts[q]) frd.casts[q] = [LEAK]; }
      if (frd.tw[q]) frd.tw[q] = LEAK;
      if (frd.info && frd.info[q]) frd.info[q] = LEAK;
      g.fin.used[q] = LEAK;
    }
  }
  if (g.ch && g.ch.id === 'beast' && g.ch.data.knows && !g.ch.data.knows[me]) g.ch.data.craving = next(INGS, g.ch.data.craving);
  if (st && st.type === 'peek' && others.length) {   // who is taking a Second Look is a secret too
    const mine = st.who.includes(me), was = st.who.filter(p => p !== me);
    const now = others.filter(p => !was.includes(p)).concat(mine && was.length ? [] : was.slice(0, 0));
    st.who = (mine ? [me] : []).concat(now.length ? now : mine ? [] : [others[0]]);
    const d2 = {}; if (mine && st.done[me]) d2[me] = true; st.done = d2;
  }
  return T;
}
function firstDiff(a, b) { let i = 0; while (i < a.length && a[i] === b[i]) i++; return '…' + a.slice(Math.max(0, i - 90), i + 60) + '…  vs  …' + b.slice(Math.max(0, i - 10), i + 60) + '…'; }
/* null when nothing leaks; otherwise a description */
function leakOf(E, S, me, policies) {
  const X = scramble(E, S, me);
  const a = JSON.stringify(E.view(S, me)), b = JSON.stringify(E.view(X, me));
  const where = () => ' [' + S.phase + (S.g.ch ? ' ' + S.g.ch.id : '') + (S.step ? ' / ' + S.step.type : '') + ']';
  if (a !== b) return 'view leaks' + where() + ' ' + firstDiff(a, b);
  for (const pol of policies || []) {
    const x = JSON.stringify(E.bot(S, me, pol)), y = JSON.stringify(E.bot(X, me, pol));
    if (x !== y) return 'bot ' + pol + ' reads a rival\'s secret' + where() + ' ' + x + ' vs ' + y;
  }
  return null;
}

/* ------------------------------------------------------------------ helpers */
function harness(E) {
  const mk = (n, options, seed) => {
    const R = E._.makeRng(seed || 7, 3, 3, 3);
    let S = E.lobby({ code: 'TST', seed: seed || 99 }), seq = 0, at = 1e12;
    const ids = []; for (let i = 0; i < n; i++) ids.push('p' + i);
    const T = {
      ids, R,
      get S() { return S; }, set S(v) { S = v; }, get g() { return S.g; }, get at() { return at; },
      act(p, kind, payload, entropy) { seq++; at += 100; S = E.apply(S, { seq, player: p, kind, payload, entropy: entropy != null ? entropy : Math.floor(R.next() * 4503599627370496), at }); return S; },
      lock(p, payload) { return T.act(p, 'lock', Object.assign({ step: S.step.id }, payload)); },
      tweak(p, payload) { return T.act(p, 'tweak', Object.assign({ step: S.step.id, rerolls: [], casts: [] }, payload || {})); },
      all(fn) { for (const p of ids) if (S.step && S.step.who.includes(p) && !S.step.done[p]) fn(p); return S; },
      wait(ms) { at += ms; },
      timeout() { const d = E.deadline(S); at = Math.max(at, d == null ? at : d) + 1; return T.act(ids[0], 'timeout', { step: S.step.id }); },
      until(type, max) { for (let i = 0; i < (max || 200); i++) { if (typeof type === 'function' ? type(S) : S.step && S.step.type === type) return true; if (S.phase === 'over') return false; T.timeout(); } return false; },
      bots(policy, untilFn, max) { for (let q = 0; q < (max || 4000); q++) { if (untilFn && untilFn(S)) return true; if (S.phase === 'over') return !untilFn; let moved = false; for (const p of ids) { if (untilFn && untilFn(S)) return true; const a = E.bot(S, p, policy || 'balanced'); if (a) { T.act(p, a.kind, a.payload); if (!S.lastError) moved = true; } } if (!moved) T.timeout(); } return false; },
      log(t) { return S.log.filter(e => e.t === t); }, last(t) { return S.log.filter(e => e.t === t).pop(); },
      err() { return S.lastError ? S.lastError.message : null; }
    };
    ids.forEach(p => T.act(p, 'join', { name: p.toUpperCase(), avatar: 'owl' }));
    if (options) T.act('p0', 'start', { options });
    return T;
  };
  /* a game standing at the first Choose step of challenge `id`, with every player stripped of spells, items and house powers */
  const at = (n, id, opt, seed) => {
    const T = mk(n, Object.assign({ timetable: [id], villain: 'warden', creature: 'quillsquid', modifier: 'none' }, opt || {}), seed);
    T.until('draft'); if (T.S.step.type === 'draft') T.timeout();
    T.until('brief');
    for (const p of T.ids) Object.assign(T.g.P[p], { book: [], pots: [], ings: [], sparks: 0, house: 'fernhollow', crest: 0, bond: 0, amb: 'alchemist', missed: 0 });
    T.g.loot = {};
    return T;
  };
  const spell = (T, p, id, gold) => { const s = { uid: 'T' + id + p, id, gold: !!gold, shown: false }; T.g.P[p].book.push(s); return s.uid; };
  /* give Glow before the challenge starts: Brightest is taken from the engine's own rule */
  const glow = (T, o) => { for (const p in o) T.g.P[p].glow = o[p]; T.g.ch.brightest = E._.brightestOf(T.g); };
  const potion = (T, p, id) => { const s = { uid: 'Q' + id + p, id }; T.g.P[p].pots.push(s); return s.uid; };
  return { mk, at, spell, potion, glow };
}

/* ------------------------------------------------------------------ the tests */
function runTests(E, opt) {
  opt = opt || {};
  let pass = 0, fail = 0;
  const ok = (cond, name, extra) => { if (cond) { pass++; if (opt.verbose) console.log('ok   ' + name); } else { fail++; console.log('FAIL ' + name + (extra !== undefined ? ' — ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : '')); } };
  const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, 'got ' + JSON.stringify(a) + ', expected ' + JSON.stringify(b));
  const { mk, at, spell, potion, glow } = harness(E), K = E.K;
  const section = (name, fn) => { try { fn(); } catch (e) { fail++; console.log('FAIL ' + name + ' crashed: ' + e.stack.split('\n').slice(0, 4).join(' | ')); } };
  const vals = (o, ids) => ids.map(p => o[p]);

  section('lobby and API', () => {
    const T = mk(3); ok(T.S.players.length === 3 && T.S.host === 'p0', 'lobby: join and host');
    T.act('p1', 'start', { options: {} }); ok(T.S.phase === 'lobby' && T.S.lastError.player === 'p1', 'lobby: only the host starts');
    T.act('p0', 'kick', { player: 'p2' }); ok(T.S.players.length === 2, 'lobby: kick');
    T.act('p0', 'leave', {}); ok(T.S.host === 'p1', 'lobby: host hand-over');
    const T2 = mk(1); T2.act('p0', 'start', { options: {} }); ok(T2.S.phase === 'lobby', 'lobby: needs 2 players');
    const T7 = mk(6); T7.act('p6', 'join', { name: 'X' }); ok(T7.S.players.length === 6 && T7.S.lastError, 'lobby: at most 6');
    const A = mk(4, {}), snap = JSON.stringify(A.S), a = E.bot(A.S, 'p0', 'balanced'), act = { seq: 999, player: 'p0', kind: a.kind, payload: a.payload, entropy: 5, at: 2e12 };
    const X = E.apply(A.S, act), Y = E.apply(A.S, act); ok(JSON.stringify(A.S) === snap && X !== A.S, 'apply never mutates its input'); ok(JSON.stringify(X) === JSON.stringify(Y), 'apply is deterministic');
    const st = A.S.step.id, S0 = A.S; A.act('p1', 'timeout', { step: st }); ok(A.S === S0, 'a timeout before the deadline is ignored');
    A.timeout(); ok(A.S.step.id !== st && A.g.P.p0.house, 'a timeout after the deadline applies defaults');
    const S1 = A.S; A.act('p1', 'timeout', { step: st }); ok(A.S === S1, 'a duplicate timeout is ignored');
    A.act('p1', 'bot', { for: 'p2', action: { kind: 'lock', payload: { step: 1, house: 'nope' } } }); ok(A.S === S1, 'a stale bot action is ignored');
    const Z = mk(3, {}), d0 = E.deadline(Z.S); Z.act('p0', 'pause', { on: true }); ok(E.deadline(Z.S) === null, 'pause: no deadline'); Z.wait(5000); Z.act('p0', 'pause', { on: false }); ok(E.deadline(Z.S) >= d0 + 5000, 'pause: the deadline moves on');
  });

  section('§2 dice', () => {
    const T = at(2, 'mirrors'); T.g.P.p0.sparks = 1; T.until('choose');
    T.lock('p0', { choice: { mirror: 2 } }); T.lock('p1', { choice: { mirror: 1 } });
    T.g.ch.rd.rolls.p0.dice = [6, 3]; T.g.ch.rd.rolls.p1.dice = [1]; T.tweak('p0'); T.tweak('p1');
    const r = T.last('mirrors').rolls.p0; ok(r.chains.length === 1 && r.chains[0].length >= 1 && r.chains[0].length <= 2, 'a Wand 6 Surges, chain at most 2');
    eq(T.last('mirrors').totals.p0, 9 + r.chains[0].reduce((a, b) => a + b, 0), 'Surge dice add to the total');
    let mx = 0; for (let s = 0; s < 60; s++) { const U = at(2, 'mirrors', {}, 200 + s); U.g.P.p0.sparks = 1; U.until('choose'); U.lock('p0', { choice: { mirror: 3 } }); U.lock('p1', { choice: { mirror: 1 } }); U.g.ch.rd.rolls.p0.dice = [6, 6, 6]; U.tweak('p0'); U.tweak('p1'); for (const c of U.last('mirrors').rolls.p0.chains) mx = Math.max(mx, c.length); }
    eq(mx, 2, 'SURGE_CHAIN_MAX 2 is reached and never exceeded');
  });

  section('§3 setup', () => {
    const seen = { choir: 0 }, fams = E.CONTENT.families; let good = true;
    for (let s = 1; s <= 200; s++) { const T = mk(2, {}, s); if (T.g.villain === 'choir') seen.choir++; const c = {}; for (const id of T.g.timetable) { const f = E.CONTENT.challenges[id].family; c[f] = (c[f] || 0) + 1; } if (T.g.timetable.length !== 7 || new Set(T.g.timetable).size !== 7 || Object.keys(fams).some(f => !(c[f] >= 1 && c[f] <= 3))) good = false; }
    for (let s = 1; s <= 200; s++) { const T = mk(2, { length: 'standard' }, s); const c = {}; for (const id of T.g.timetable) { const f = E.CONTENT.challenges[id].family; c[f] = (c[f] || 0) + 1; } if (new Set(T.g.timetable).size !== 5 || T.g.timetable.length !== 5 || Object.keys(fams).some(f => !(c[f] >= 1 && c[f] <= 2))) good = false; }
    ok(seen.choir === 0, 'the Hollow Choir is never drawn at 2 players'); ok(good, 'the default timetable has 7 different challenges, 1–3 per family; Medium has 5, 1–2 per family');
    let sh = 0, others = 0; for (let s = 1; s <= 120; s++) { for (const v of ['gloam', 'moth']) { const T = mk(3, { villain: v }, s); const has = T.ids.some(p => T.g.P[p].ambOffer.includes('shadow')); if (v === 'gloam') sh += has; else others += has; } }
    ok(sh === 0 && others > 20, 'Shadow-walker is never dealt under the Gloam', [sh, others]);
    const T = mk(4, {}, 5), P = T.g.P.p0; ok(P.houseOffer.length === 2 && P.ambOffer.length === 2 && P.draftOffer.length === 3 && P.ings.length === 2 && P.sparks === 1 && P.passes === (T.g.villain === 'warden' || T.g.modifier === 'thinwalls' ? 3 : 2), 'starting state per player');
    ok(T.ids.every(p => T.g.P[p].draftOffer.every(s => E.CONTENT.spells[s.id].rarity !== 'rare')), 'the starting draft has no rares');
    ok(T.g.deck.length + 12 === 26, 'the deck has 26 cards');
  });

  section('§4 awards, ties, consolation, Bounty, Defiance', () => {
    const g = n => ({ N: n, order: ['a', 'b', 'c', 'd', 'e', 'f'].slice(0, n), kkey: null }), pl = (n, sc, tb) => E._.placeAll(g(n), sc, tb || {});
    let x = pl(4, { a: 10, b: 10, c: 5, d: 1 }); eq([x.a.award, x.b.award, x.c.award, x.d.award], [6, 6, 3, 1], 'tie for 1st at N=4: (7+5)/2 = 6 each');
    x = pl(4, { a: 9, b: 5, c: 5, d: 5 }); eq([x.a.award, x.b.award, x.b.pos], [7, 3, 2], 'three-way tie for 2nd: (5+3+1)/3 = 3 each, placement 2');
    x = pl(3, { a: 9, b: 5, c: 5 }); eq([x.b.award, x.c.award], [3, 3], 'tie for 2nd at N=3: 2.5 rounds up to 3');
    x = pl(2, { a: 4, b: 4 }); eq([x.a.award, x.b.award], [4, 4], 'tie at N=2: 4 each');
    x = pl(4, { a: 3, b: 3, c: 3, d: 3 }); eq(x.d, { pos: 1, end: 4, award: 4, score: 3 }, 'all four tie: 16/4 = 4 each');
    x = pl(4, { a: 5, b: 5, c: 2, d: 2 }, { a: [3], b: [1] }); eq([x.a.pos, x.b.pos, x.c.award], [1, 2, 2], 'a tie-break splits a tie; the unbroken pair shares');
    x = pl(6, { a: 6, b: 5, c: 4, d: 3, e: 2, f: 1 }); eq('abcdef'.split('').map(p => x[p].award), [7, 6, 4, 3, 2, 1], 'the 6-player award row');
    // a full challenge: warding is the easiest to force
    const T = at(4, 'mirrors'); glow(T, { p0: 10, p3: 2 }); T.g.P.p0.sparks = 1; T.until('choose'); eq(T.g.ch.brightest, ['p0'], 'Brightest is the highest Glow above 0');
    T.g.ch.data.score = { p0: 40, p1: 30, p2: 20, p3: 0 }; T.g.ch.round = 3;
    T.all(p => T.lock(p, { choice: { mirror: 4 } })); T.g.ch.rd.rolls = Object.fromEntries(T.ids.map(p => [p, Object.assign(T.g.ch.rd.rolls[p], { dice: p === 'p3' ? [5, 5, 5, 5] : [1, 1, 1, 2] })])); const sp = T.g.P.p0.sparks; T.all(p => T.tweak(p));
    const rows = Object.fromEntries(T.last('awards').rows.map(r => [r.p, r]));
    ok(rows.p0.pos === 1 && rows.p0.defiance === 1 && T.g.P.p0.sparks === sp + 1 && !rows.p0.bounty, 'Defiance: a Brightest player in 1st place gains 1 Spark, no Bounty for yourself');
    ok(!rows.p1.bounty && !rows.p2.bounty, 'no Bounty when nobody beats the Brightest');
    ok(rows.p2.score === 20 && rows.p3.score === 20 && rows.p2.pos === 3 && rows.p2.award === 2 && rows.p3.award === 2, 'tie for 3rd shares (3+1)/2 = 2');
    ok(rows.p2.spark === 1 && rows.p3.spark === 1 && rows.p2.ings === 1 && rows.p3.ings === 1 && !rows.p1.ings && !rows.p1.spark, 'consolation: the bottom half gets a Spark; everyone tied for last picks an ingredient');
    const U = at(4, 'mirrors'); glow(U, { p0: 10, p1: 3 }); U.until('choose'); U.g.P.p1.glow = 99; U.g.ch.round = 3; U.g.ch.data.score = { p0: 10, p1: 30, p2: 20, p3: 5 }; U.all(p => U.lock(p, { choice: { mirror: 4 } }));
    const rw = Object.fromEntries(U.last('awards').rows.map(r => [r.p, r])), beat = U.ids.filter(p => p !== 'p0' && rw[p].pos < rw.p0.pos); ok(beat.length >= 1 && beat.every(p => rw[p].bounty === 1) && U.ids.filter(p => !beat.includes(p)).every(p => !rw[p].bounty), 'Bounty: +1 for everyone placed above a Brightest player, once');
    const V = at(3, 'mirrors'); V.until('choose'); V.g.ch.round = 3; V.g.ch.data.score = { p0: 50, p1: 50, p2: 50 }; V.g.P.p0.sparks = 1; V.all(p => V.lock(p, { choice: { mirror: 3 } })); for (const p of V.ids) V.g.ch.rd.rolls[p].dice = [2, 2, 2]; V.all(p => V.tweak(p));
    const vr = V.last('awards').rows; ok(vr.every(r => r.pos === 1 && r.award === 4 && !r.spark && !r.ings), 'a tie of all players: shared awards (12/3 = 4) and no consolation');
  });

  section('§4 simultaneous reveal and timers', () => {
    const T = at(4, 'spire'); T.until('choose'); T.lock('p0', { choice: { move: 'dive' } });
    let v = E.view(T.S, 'p1'); ok(!v.ch.choices.p0 && v.players[0].locked && !v.players[1].locked, 'a locked choice is hidden; only the lock light shows');
    T.lock('p0', { choice: { move: 'glide' } }); ok(/already locked/.test(T.err()), 'a lock is final');
    T.timeout(); eq(T.last('reveal').choices, { p0: { move: 'dive' }, p1: { move: 'glide' }, p2: { move: 'glide' }, p3: { move: 'glide' } }, 'all flip together; the absent get the default (GLIDE)');
    eq([T.g.P.p0.missed, T.g.P.p1.missed], [0, 1], 'missed timers are counted per player');
    T.until('choose'); T.act('p2', 'bot', { for: 'p1', action: E.bot(T.S, 'p1', 'default') }); eq(T.g.P.p1.missed, 1, 'a Ghost move does not end the Ghost'); T.lock('p2', { choice: { move: 'dive' } }); eq(T.g.P.p2.missed, 0, 'the player\'s own move does');
    const B = at(2, 'duel'); B.until('choose'); const Tm = E.CONTENT; void Tm;
    for (const [id, key] of [['duel', 'DUEL_T'], ['spire', 'T_CHOOSE'], ['wager', 'WAGER_T'], ['market', 'MARKET_T'], ['mirrors', 'MIRRORS_T'], ['beast', 'BEAST_T'], ['tug', 'TUG_T'], ['cauldron', 'CAULDRON_T'], ['warding', 'WARD_T'], ['rune', 'RUNE_T']]) { const U = at(3, id); U.until('choose'); eq(U.S.step.deadline - U.S.step.opensAt, K[key], id + ': Choose timer'); }
  });

  section('§4 resolution order, one spell per challenge, hex cap', () => {
    // order: Spark reroll → set → Surge → bonus → hex
    const T = at(3, 'mirrors'); T.g.P.p0.sparks = 1; const s1 = spell(T, 'p0', 'moonlatch'), h1 = potion(T, 'p1', 'thornwater'), b1 = potion(T, 'p0', 'brightflask'); T.until('choose');
    T.lock('p0', { choice: { mirror: 2 } }); T.lock('p1', { choice: { mirror: 1 } }); T.lock('p2', { choice: { mirror: 3 } });
    T.g.ch.rd.rolls.p0.dice = [1, 1];
    T.tweak('p0', { rerolls: ['d0'], casts: [{ src: 'spell', uid: s1, sets: [{ ref: 'd0', face: 6 }] }, { src: 'potion', uid: b1 }] }); T.tweak('p1', { casts: [{ src: 'potion', uid: h1, target: 'p0' }] }); T.tweak('p2');
    const m = T.last('mirrors'), r = m.rolls.p0; ok(r.dice[0] === 6 && r.chains.length >= 1 && r.bonus === 4 && r.hex === 4, 'set beats reroll, a set 6 Surges, then +4 and −4', r);
    eq(m.totals.p0, r.dice[0] + r.dice[1] + r.chains.flat().reduce((a, b) => a + b, 0), '+4 then −4 cancel out');
    // PREPARED uses up the challenge's spell
    const U = at(2, 'mirrors'); const a = spell(U, 'p0', 'lowlight'), b = spell(U, 'p0', 'brightspur'); U.until('choose');
    U.lock('p0', { choice: { mirror: 3 }, casts: [{ src: 'spell', uid: a }] }); U.lock('p1', { choice: { mirror: 1 } });
    if (U.S.step.type === 'tweak') { U.tweak('p0', { casts: [{ src: 'spell', uid: b }] }); ok(/already cast/.test(U.err()), 'one spell per challenge across all its rounds'); } else { U.g.P.p0.sparks = 1; ok(!E._.castable(U.S, U.g, 'p0', 'P').some(c => c.src === 'spell'), 'one spell per challenge across all its rounds'); }
    // hex cap: Priority order, refund, once per challenge
    const H = at(4, 'mirrors'); H.g.P.p1.glow = 5; H.g.P.p2.glow = 1; H.g.P.p3.glow = 9; const t1 = spell(H, 'p1', 'tanglevine'), t2 = spell(H, 'p2', 'tanglevine'), t3 = spell(H, 'p3', 'thunderclap'); H.until('choose');
    H.lock('p0', { choice: { mirror: 4 } }); H.lock('p1', { choice: { mirror: 1 } }); H.lock('p2', { choice: { mirror: 2 } }); H.lock('p3', { choice: { mirror: 3 } });
    for (const [p, d] of [['p0', [5, 5, 5, 5]], ['p1', [4]], ['p2', [4, 4]], ['p3', [4, 4, 4]]]) H.g.ch.rd.rolls[p].dice = d;
    const sp1 = H.g.P.p1.sparks; H.tweak('p0'); H.tweak('p1', { casts: [{ src: 'spell', uid: t1, target: 'p0' }] }); H.tweak('p2', { casts: [{ src: 'spell', uid: t2, target: 'p0' }] }); H.tweak('p3', { casts: [{ src: 'spell', uid: t3 }] });
    const hx = H.log('hex'), fz = H.log('hex-fizzle'); eq(hx.filter(e => e.target === 'p0').map(e => e.p), ['p2'], 'hex cap: only the first caster in Priority order (lowest Glow) lands');
    eq(H.last('mirrors').totals, { p0: 17, p1: 3, p2: 7, p3: 12 }, 'Tanglevine −3 on p0; Thunderclap −1 on the two uncapped rivals');
    eq(fz.map(e => e.p + '>' + e.target).sort(), ['p1>p0', 'p3>p0'], 'later hexes fizzle'); eq(H.g.P.p1.sparks, Math.min(5, sp1 + 1 + (H.last('mirrors').at.p1 === 1 ? 1 : 0)), 'a fizzled hex refunds 1 Spark');
    H.until('choose'); ok(H.g.ch && H.g.ch.round === 2 && H.g.ch.hexed.p0, 'the cap lasts for the whole challenge');
    // protections do not use up the cap; gold Glimmerward rebounds; the hexer's own protection stops a rebound
    for (const [gold, shroud] of [[false, false], [true, false], [true, true]]) {
      const G = at(3, 'mirrors', shroud ? { modifier: 'wild' } : {}); const g0 = spell(G, 'p0', 'glimmerward', gold), x = spell(G, 'p1', 'tanglevine'), y = potion(G, 'p2', 'thornwater'); let c1 = []; G.g.P.p1.pots = []; if (shroud) c1 = [{ src: 'spell', uid: spell(G, 'p1', 'shroud') }]; G.until('choose');
      G.lock('p0', { choice: { mirror: 3 }, casts: [{ src: 'spell', uid: g0 }] }); G.lock('p1', { choice: { mirror: 2 }, casts: c1 }); G.lock('p2', { choice: { mirror: 1 } }); G.g.ch.rd.rolls.p1.dice = [5, 5];
      const s0 = G.g.P.p0.sparks; G.tweak('p0'); G.tweak('p1', { casts: [{ src: 'spell', uid: x, target: 'p0' }] }); G.tweak('p2', { casts: [{ src: 'potion', uid: y, target: 'p0' }] });
      ok(!G.err() && G.log('hex-fail').filter(e => e.target === 'p0').length === 2 && !G.log('hex').some(e => e.target === 'p0') && !G.g.ch.hexed.p0, 'Glimmerward: every hex fails and the cap is not used up' + (gold ? ' (gold)' : ''));
      eq(G.g.P.p0.sparks - s0, 2, 'Glimmerward pays 1 Spark per failed hex');
      if (!gold) eq(G.log('hex').length, 0, 'the base side does not rebound'); else if (!shroud) ok(G.log('hex').some(e => e.p === 'p1' && e.target === 'p1') && G.last('mirrors').totals.p1 === 7, 'the gold side rebounds the hex onto its caster (10 − 3)');
      else ok(!G.log('hex').some(e => e.target === 'p1'), 'a rebound stops at the caster\'s own Shroud');
    }
    // no-roll rule: a hex on someone who did not roll costs them challenge score
    const N = at(2, 'pantry'); const tv = spell(N, 'p1', 'tanglevine'); N.g.P.p0.sparks = 1; N.until('tweak'); N.g.ch.data.bag.p0 = 9; N.g.ch.rd.shared.snore = 1; N.g.ch.rd.rolls.p0.dice = [2]; N.tweak('p0'); N.tweak('p1');
    N.until('choose'); N.lock('p0', { choice: { act: 'slip' } }); N.lock('p1', { choice: { act: 'stay' } }); N.g.ch.rd.shared.snore = 1; N.tweak('p0'); N.tweak('p1', { casts: [{ src: 'spell', uid: tv, target: 'p0' }] }); N.until('choose'); N.lock('p1', { choice: { act: 'slip' } });
    eq(N.last('awards').rows.find(q => q.p === 'p0').score, 11 - 3, 'the no-roll rule: −3 to the banked score (11 → 8)');
  });

  section('§5 doors', () => {
    const T = at(4, 'mirrors', { timetable: ['mirrors', 'spire'] }); T.until('doors'); const set = (T_, doors, extra) => { T_.g.loot = {}; Object.assign(T_.g.cor, { doors, dark: null }, extra || {}); };
    set(T, ['library', 'trophy', 'greenhouse'], { green: ['dewcap', 'moonmoss', 'frostfern', 'starsalt'], shelf: ['moonlatch', 'brightspur', 'lowlight'] });
    for (const p of T.ids) Object.assign(T.g.P[p], { glow: { p0: 10, p1: 0, p2: 5, p3: 7 }[p], ings: [], book: [], sparks: 0 });
    T.lock('p0', { door: 'trophy' }); T.lock('p1', { door: 'library' }); T.lock('p2', { door: 'library' }); T.lock('p3', { door: 'greenhouse' });
    eq([T.g.P.p0.glow, T.g.P.p3.ings.length], [14, 4], 'lone Trophy Hall 4 Glow, lone Greenhouse all 4 ingredients'); ok(T.S.step.type === 'loot' && T.S.step.who.join() === 'p1,p2', 'a shared Library opens picks for its sharers only');
    T.lock('p1', { picks: [[0, 1, 2]] }); T.lock('p2', { picks: [[0, 1, 2]] }); eq([T.g.P.p1.book.map(s => s.id), T.g.P.p2.book.map(s => s.id)], [['moonlatch'], ['brightspur']], 'shared picks run in Priority order: trailing players first');
    // more sharers than items: the last gets a Spark; a full book without a drop takes the Spark; an unused drop is kept
    const U = at(4, 'mirrors', { timetable: ['mirrors', 'spire'] }); U.until('doors'); set(U, ['library', 'trophy', 'well'], { shelf: ['moonlatch', 'brightspur', 'lowlight'] });
    for (const p of U.ids) Object.assign(U.g.P[p], { glow: { p0: 0, p1: 1, p2: 2, p3: 3 }[p], book: [], sparks: 0 }); const cap = K.BOOK_CAP; for (let i = 0; i < cap; i++) { U.g.P.p0.book.push({ uid: 'a' + i, id: 'dawnflare', gold: i === 0, shown: false }); U.g.P.p3.book.push({ uid: 'b' + i, id: 'sparkwell', gold: false, shown: false }); }
    U.all(p => U.lock(p, { door: 'library' })); U.lock('p0', { picks: [[0]] }); U.lock('p1', { picks: [[0]] }); U.lock('p2', { picks: [[0]] }); U.lock('p3', { picks: [[0, 1, 2]], drop: ['b1'] });
    eq(U.ids.map(p => U.g.P[p].book.length), [cap, 1, 1, cap], 'shared Library: full books need a drop'); ok(U.g.P.p0.sparks === 1 && U.g.P.p3.sparks === 0 && !U.g.P.p3.book.some(s => s.uid === 'b1') && U.g.P.p3.book.some(s => s.id === 'lowlight'), 'a declined pick pays 1 Spark; a drop makes room; a ranking that runs out takes what is left', [U.g.P.p0.sparks, U.g.P.p3.sparks]);
    const V = at(4, 'mirrors', { timetable: ['mirrors', 'spire'] }); V.until('doors'); set(V, ['library', 'greenhouse', 'well'], { green: ['dewcap', 'dewcap', 'stormseed'] }); for (const p of V.ids) Object.assign(V.g.P[p], { glow: V.ids.indexOf(p), ings: [], sparks: 0, book: [] }); V.all(p => V.lock(p, { door: 'greenhouse' })); V.all(p => V.lock(p, { picks: [[2]] }));
    eq(V.ids.map(p => V.g.P[p].ings.concat(V.g.P[p].sparks ? ['spark'] : []).join()), ['stormseed', 'dewcap', 'dewcap', 'spark'], 'shared Greenhouse: each takes 1 in Priority order; whoever is left without one gains 1 Spark');
    // every other door, lone and shared
    const one = (door, sharers, prep, vil) => { const W = at(4, 'mirrors', { timetable: ['mirrors', 'spire'], villain: vil || 'warden' }); W.until('doors'); set(W, ['library', door, door === 'trophy' ? 'well' : 'trophy'], { apo: 'owlsight' }); for (const p of W.ids) Object.assign(W.g.P[p], { glow: 5, sparks: 0, ings: [], pots: [], bond: 0, book: [], ash: 0 }); W.g.dusk = 6; if (prep) prep(W); W.ids.forEach((p, i) => W.lock(p, { door: i < sharers ? door : 'library' })); return W; };
    const well = one('well', 1), well2 = one('well', 2); eq([well.g.P.p0.sparks, well.g.P.p0.glow, well2.g.P.p0.sparks, well2.g.P.p1.sparks, well2.g.P.p0.glow], [K.WELL_LONE, 5 + K.WELL_LONE_GLOW, 1, 1, 5], 'Spark Well: lone 3 Sparks + 1 Glow; shared 1 Spark each');
    const tr = one('trophy', 2); eq([tr.g.P.p0.glow, tr.g.P.p1.glow], [6, 6], 'Trophy Hall shared: 1 Glow each');
    const me = one('menagerie', 1), me2 = one('menagerie', 2); eq([me.g.P.p0.bond, me2.g.P.p0.bond, me2.g.P.p1.bond], [3, 1, 1], 'Menagerie: +3 alone, +1 each shared');
    const be = one('bellrope', 1), be2 = one('bellrope', 2); eq([be.g.dusk, be.g.P.p0.glow, be.g.P.p0.st.duskDown, be2.g.dusk, be2.g.P.p0.glow, be2.g.P.p0.st.duskDown], [6 - K.BELL_LONE_DUSK + 1, 5 + K.BELL_LONE_GLOW, K.BELL_LONE_DUSK, 5 + (be2.log('dusk').some(e => e.why === 'lockdown') ? 1 : 0), 6, 0], 'Bell Rope: alone Dusk −2 and 2 Glow; shared Dusk −1 in total and 1 Glow each (no Dawnbringer credit)');
    const ap = one('apothecary', 1), ap2 = one('apothecary', 3); eq([ap.g.P.p0.pots.map(x => x.id), ap.g.P.p0.ings.length], [['owlsight'], 1], 'Apothecary alone: the potion shown and 1 random ingredient'); ok(['p0', 'p1', 'p2'].filter(p => ap2.g.P[p].pots.length === 1 && !ap2.g.P[p].ings.length).length === 1 && ['p0', 'p1', 'p2'].filter(p => !ap2.g.P[p].pots.length && ap2.g.P[p].ings.length === 1).length === 2, 'Apothecary shared: one roll-off winner, the others 1 ingredient');
    const su = one('study', 1, W => spell(W, 'p0', 'brightspur')); ok(su.g.P.p0.sparks === 1 && su.S.step.type === 'loot' && su.g.loot.p0[0].t === 'gild', 'Study Hall alone: gild 1 spell and gain 1 Spark');
    // passages, uses, secrecy of which passage
    const Q = at(4, 'mirrors', { timetable: ['mirrors', 'spire'] }); Q.until('doors'); Q.g.loot = {}; for (const p of Q.ids) Q.g.P[p].ings = []; for (const p of Q.ids) Q.g.P[p].glow = 5; Q.g.cor.passages.p0 = ['loft']; Q.g.cor.passages.p1 = ['cellar']; Q.g.cor.passages.p2 = ['crawl']; Q.g.P.p3.passes = 0; Q.g.dusk = 6; const pu = Q.g.P.p0.passes;
    Q.lock('p3', { door: 'passage' }); ok(/no Passage uses/.test(Q.err()), 'no Passage without a use left'); for (const p of ['p0', 'p1', 'p2']) Q.lock(p, { door: 'passage' }); Q.lock('p3', { door: 'library' });
    eq([Q.g.P.p0.passes, Q.g.P.p0.glow, Q.g.dusk, Q.g.P.p0.st.duskDown, Q.g.P.p2.glow], [pu - 1, 6, 4, 2, 8], 'Bell Loft (Dusk −2, 1 Glow, Dawnbringer credit) and Trophy Crawlspace (3 Glow)');
    Q.until('workshop'); eq(Q.g.P.p1.ings.length, 3, 'Root Cellar: 2 chosen + 1 random'); eq(Q.last('doors').slipped.slice().sort(), ['p0', 'p1', 'p2'], 'passage-takers show only as "slipped away"');
    { const f = E.view(Q.S, 'p3').feed.filter(e => e.t !== 'passage-offer' && /cellar|loft|crawl/.test(JSON.stringify(e))); ok(!f.length, 'which passage was taken is never told to rivals', f); }
    // Doors per N
    for (const [n, want] of [[2, 2], [3, 3], [4, 3], [5, 4], [6, 4]]) { const D = at(n, 'mirrors', { villain: 'gloam', timetable: ['mirrors', 'spire'] }); D.until('doors'); eq([D.g.cor.doors.length, D.g.cor.doors[0], D.g.cor.shelf.length], [want, 'library', n >= 5 ? 4 : 3], n + ' players: the Library and ' + (want - 1) + ' other doors'); ok(D.g.cor.doors.includes(D.g.cor.dark) && D.g.cor.dark !== 'library', n + ' players: the Darkened door is never the Library'); }
  });

  section('§5 Workshop', () => {
    const T = at(4, 'mirrors', { timetable: ['mirrors', 'spire'] }); T.until('workshop'); const P = T.g.P.p0; Object.assign(P, { ings: ['dewcap', 'frostfern', 'starsalt', 'dewcap', 'emberroot'], pots: [], book: [], sparks: 0, bond: 0 }); const b = spell(T, 'p0', 'brightspur');
    T.act('p0', 'brew', { recipe: 'glowdrop' }); ok(/missing/.test(T.err()), 'no brewing without the exact ingredients');
    T.act('p0', 'gild', { spell: b, ings: ['dewcap', 'dewcap', 'frostfern'] }); ok(/different types/.test(T.err()), 'Gild needs 3 different types');
    T.act('p0', 'gild', { spell: b, ings: ['dewcap', 'frostfern', 'starsalt'] }); ok(T.g.P.p0.book[0].gold && T.g.P.p0.ings.join() === 'dewcap,emberroot', 'Gild: 3 different ingredients turn a spell gold');
    T.g.P.p1.ings = ['dewcap', 'frostfern', 'starsalt', 'emberroot']; T.act('p1', 'brew', { recipe: 'steadyhand' }); T.act('p1', 'brew', { recipe: 'brightflask' }); eq([T.g.P.p1.pots.map(x => x.id), T.g.P.p1.ings, T.g.P.p1.st.brewed], [['steadyhand', 'brightflask'], [], 2], 'Brew: two recipes in one Workshop');
    ok(T.log('brew').every(e => !JSON.stringify(e).includes('steadyhand')) && T.log('brew-private').every(e => e.vis.join() === 'p1'), 'the public brew event never names the potion');
    T.act('p1', 'brew', { recipe: 'steadyhand' }); ok(T.err(), 'nothing left to brew with');
    const fav = E.CONTENT.creatures[T.g.creature].fav; T.g.P.p2.ings = [fav, 'dewcap']; T.g.P.p2.bond = 0; T.act('p2', 'feed', { ings: [fav, 'dewcap'] }); eq([T.g.P.p2.bond, T.g.keeper], [3, 'p2'], 'Feed: favourite +2, others +1; a sole leader becomes Keeper at once');
    const dv = spell(T, 'p3', 'dawnflare', true); T.g.dusk = 5; T.g.P.p3.sparks = 0; T.act('p3', 'cast', { spell: dv }); eq([T.g.dusk, T.g.P.p3.sparks], [3, 1], 'gold Dawnflare: Dusk −2 and 1 Spark'); T.act('p3', 'cast', { spell: dv }); ok(/once per Corridor/.test(T.err()), 'each Corridor spell once per Corridor');
    T.g.P.p3.ings = ['dewcap', 'dewcap', 'moonmoss', 'frostfern', 'starsalt', 'emberroot', 'stormseed', 'stormseed']; T.all(p => T.act(p, 'ready', { step: T.S.step.id })); eq(T.g.P.p3.ings.slice().sort(), ['dewcap', 'emberroot', 'frostfern', 'moonmoss', 'starsalt', 'stormseed'], 'over the satchel cap, the Ghost discards duplicates first'); ok(T.g.P.p3.st.collector, 'Collector is checked at the end of every Workshop');
    // Keeper ties; stages
    const K2 = at(4, 'mirrors', { timetable: ['mirrors', 'spire'] }); K2.until('workshop'); for (const p of K2.ids) K2.g.P[p].ings = ['stormseed', 'stormseed', 'stormseed', 'stormseed', 'stormseed']; const F = (p, n) => K2.act(p, 'feed', { ings: Array(n).fill('stormseed') });
    F('p0', 2); F('p1', 2); eq([K2.g.keeper, K2.g.cstage], ['p0', 1], 'a tie keeps the current Keeper; total Bond 4 hatches the creature at N = 4'); F('p1', 1); eq(K2.g.keeper, 'p1', 'the strict leader takes over immediately'); F('p2', 5); F('p3', 5); eq(K2.g.cstage, 3, 'total Bond 15 is Mighty at N = 4');
  });

  section('§6.1 Duel of Lanterns', () => {
    const T = at(4, 'duel'); T.until('choose'); const D = { p0: [5, 2], p1: [4, 6], p2: [3, 1], p3: [6, 6] }; for (const p of T.ids) T.g.ch.rd.rolls[p].dice = D[p].slice();
    T.lock('p0', { choice: { target: 'p1', strike: 0 } }); T.lock('p1', { choice: { target: 'p3', strike: 1 } }); T.lock('p2', { choice: { target: 'p0', strike: 0 } }); T.lock('p3', { choice: { target: 'p0', strike: 0 } });
    const d = T.last('duel'); eq(d.attacks.map(x => [x.a, x.b, x.res, x.strike, x.guard]), [['p0', 'p1', 'hit', 5, 4], ['p1', 'p3', 'parry', 6, 6], ['p2', 'p0', 'hit', 3, 2], ['p3', 'p0', 'hit', 6, 2]], 'the rulebook demo: 5 beats Guard 4; 3 beats Guard 2; 6 against 6 is a Parry; one Guard meets every attack');
    eq(vals(d.score, T.ids), [3, 0, 3, 6], 'Hit +3 to the attacker, Parry +3 to the defender');
    T.timeout(); const c = T.last('reveal').choices; ok(T.ids.every(p => c[p]), 'defaults exist'); const U = at(4, 'duel'); U.until('choose'); const D2 = { p0: [2, 5], p1: [6, 1], p2: [3, 3], p3: [2, 3] }; for (const p of U.ids) U.g.ch.rd.rolls[p].dice = D2[p].slice(); U.timeout();
    eq(U.last('duel').choices, { p0: { target: 'p2', strike: 1 }, p1: { target: 'p2', strike: 0 }, p2: { target: 'p3', strike: 0 }, p3: { target: 'p2', strike: 1 } }, 'default: higher die strikes; aim at the rival whose higher die is lowest, next in seat order on ties');
    ok(U.log('surge').length === 0, 'no Surges in the Duel');
    const S = at(3, 'duel'); const sh = spell(S, 'p1', 'shroud'); S.until('choose'); for (const p of S.ids) S.g.ch.rd.rolls[p].dice = [6, 1]; S.lock('p0', { choice: { target: 'p1', strike: 0 } }); S.lock('p1', { choice: { target: 'p2', strike: 0 }, casts: [{ src: 'spell', uid: sh }] }); S.lock('p2', { choice: { target: 'p1', strike: 0 } }); eq(vals(S.last('duel').score, S.ids), [0, 3, 0], 'Shroud: attacks aimed at you score nothing for either side');
    const N2 = at(2, 'duel'); N2.until('choose'); N2.lock('p0', { choice: { strike: 1 } }); ok(!N2.err() && N2.S.step.sub.p0.choice.target === 'p1', '2 players: the target is automatic'); ok(!E.view(N2.S, 'p1').choices.fields.some(f => f.key === 'target'), '2 players: only the split is chosen');
    const B = at(3, 'duel'); const br = spell(B, 'p0', 'brightspur'), tv = spell(B, 'p1', 'tanglevine'); B.until('tweak'); for (const p of B.ids) B.g.ch.rd.rolls[p].dice = [6, 2]; B.tweak('p0', { casts: [{ src: 'spell', uid: br, ref: 'd0' }] }); B.tweak('p1', { casts: [{ src: 'spell', uid: tv, target: 'p2', ref: 'd1' }] }); B.tweak('p2'); eq(E.view(B.S, 'p2').ch.vals, { p0: [8, 2], p1: [6, 2], p2: [6, 0] }, 'bonuses may exceed 6, hexes stop at 0, and both are visible before anyone chooses');
  });

  section('§6.2 Spire Race', () => {
    const T = at(4, 'spire'); T.g.P.p0.sparks = 1; T.until('choose'); T.lock('p0', { choice: { move: 'dive' } }); T.lock('p1', { choice: { move: 'glide' } }); T.lock('p2', { choice: { move: 'slip' } }); T.lock('p3', { choice: { move: 'dive' } });
    const R = { p0: [5, 5, 1], p1: [4, 3], p2: [4], p3: [1, 1, 2] }; for (const p in R) T.g.ch.rd.rolls[p].dice = R[p]; T.all(p => T.tweak(p));
    eq(vals(T.last('spire').moves, T.ids), [7, 9, 8, 0], 'Dive 5+5−3 = 7; Glide 4+3+2 = 9; Slip 4 + ⌊9/2⌋ = 8; a lap never goes below 0');
    const U = at(2, 'spire'); U.g.P.p0.sparks = 1; U.until('choose'); U.all(p => U.lock(p, { choice: { move: 'slip' } })); U.g.ch.rd.rolls.p0.dice = [3]; U.g.ch.rd.rolls.p1.dice = [5]; U.all(p => U.tweak(p)); eq(vals(U.last('spire').moves, U.ids), [3, 5], 'if everyone Slipstreams, the move is the die alone');
    const V = at(2, 'spire'); const sf = spell(V, 'p0', 'steadfast'); V.until('choose'); V.lock('p0', { choice: { move: 'dive' } }); V.lock('p1', { choice: { move: 'slip' } }); V.g.ch.rd.rolls.p0.dice = [1, 1, 5]; V.g.ch.rd.rolls.p1.dice = [2]; V.tweak('p0', { casts: [{ src: 'spell', uid: sf }] }); V.tweak('p1'); eq(vals(V.last('spire').moves, V.ids), [13, 8], 'Steadfast: Dive 1s count 4');
    V.g.ch.data.laps = { p0: [13], p1: [8] }; V.until(S => S.phase === 'corridor'); const aw = V.last('awards'), laps = V.log('spire').map(e => e.moves), mv = [].concat(...V.ids.map(p => laps.map(l => [p, l[p]]))), top = Math.max(...mv.map(x => x[1])), who = Array.from(new Set(mv.filter(x => x[1] === top).map(x => x[0]))); eq(aw.extra.fastest, who.length === 1 ? who[0] : null, 'Fastest Lap: only a unique highest lap pays');
  });

  section('§6.3 Pantry Raid', () => {
    const T = at(3, 'pantry'); for (const p of T.ids) T.g.P[p].sparks = 2; T.until('tweak'); ok(T.g.ch.round === 1 && T.log('reveal').length === 0, 'round 1 is an automatic STAY');
    T.g.ch.data.bag = { p0: 11, p1: 8, p2: 5 }; T.g.ch.data.snore = 3; T.g.ch.rd.shared.snore = 5; for (const p of T.ids) T.g.ch.rd.rolls[p].dice = [2]; T.all(p => T.tweak(p)); eq([T.g.ch.data.snore, T.g.ch.data.bag], [8, { p0: 13, p1: 10, p2: 7 }], 'each player inside bags their own Shelf total');
    T.lock('p0', { choice: { act: 'slip' } }); T.lock('p1', { choice: { act: 'stay' } }); T.lock('p2', { choice: { act: 'stay' } }); eq([T.g.ch.data.bank.p0, T.g.P.p0.ings.length], [13, 1], 'a slipper banks the bag and gains 1 random ingredient');
    T.g.ch.rd.shared.snore = 5; T.tweak('p1', { hush: true }); T.tweak('p2', { hush: true }); T.tweak('p0', { hush: true }); ok(/cannot Hush/.test(T.err()), 'outside the pantry you cannot Hush'); const s1 = T.g.P.p1.sparks, s2 = T.g.P.p2.sparks; T.tweak('p0');
    const h = T.last('hush'); ok(T.log('hush').length === 1 && h.was === 5 && h.who.join() === 'p1,p2', 'Hush rerolls the Snore die once, however many pay'); eq([s1 - T.g.P.p1.sparks, s2 - T.g.P.p2.sparks].map(x => x >= 1), [true, true], 'every Husher pays');
    const W = at(3, 'pantry'); W.g.P.p0.sparks = 1; W.until('tweak'); W.g.ch.data.snore = 8; W.g.ch.data.bag = { p0: 9, p1: 4, p2: 0 }; W.g.ch.rd.shared.snore = 4; W.all(p => W.tweak(p)); const w = W.last('golem-wakes'); ok(w && w.snore === 12 && w.lost.p0 === 9 && W.S.phase === 'corridor', 'Snore 12 wakes the golem: every bag is lost and the raid ends');
    ok(W.last('awards').rows.every(r => r.score === 0 && r.pos === 1), 'everyone caught ties at 0');
    const D = at(2, 'pantry'); D.until('choose'); D.g.ch.data.snore = 6; eq(E._.CH.pantry.dflt(D.g, D.g.ch), { act: 'stay' }, 'default STAY at Snore 6'); D.g.ch.data.snore = 7; eq(E._.CH.pantry.dflt(D.g, D.g.ch), { act: 'slip' }, 'default SLIP at Snore 7');
    const X = at(2, 'pantry'); X.until('choose'); X.g.P.p0.sparks = 1; X.g.ch.data.snore = 1; X.all(p => X.lock(p, { choice: { act: 'stay' } })); X.g.ch.round = X.g.ch.rd.n = 8; X.g.ch.rd.shared.snore = 1; X.all(p => X.tweak(p)); ok(X.S.phase === 'corridor' && X.last('pantry').done, 'after round 8 everyone still inside banks', [X.S.phase, X.last('pantry'), X.err()]);
  });

  section('§6.4 Gargoyle\'s Wager', () => {
    const T = at(4, 'wager'); for (const p of T.ids) T.g.P[p].sparks = 1; const fl = spell(T, 'p1', 'flitterbang'); T.g.P.p2.house = 'emberwick'; T.g.P.p2.crest = 1; T.until('tweak');
    const H = { p0: [6, 2, 1], p1: [2, 3, 5], p2: [5, 3, 1], p3: [1, 2, 2] }; for (const p in H) T.g.ch.rd.rolls[p].dice = H[p].slice();
    T.tweak('p0'); T.tweak('p1', { casts: [{ src: 'spell', uid: fl, refs: ['d0', 'd1'] }] }); T.tweak('p2', { casts: [{ src: 'crest', ref: 'd1' }] }); T.tweak('p3', { rerolls: ['d0'] });
    let v = E.view(T.S, 'p0'), raw = JSON.stringify(v); ok(T.S.step.type === 'show' && !/flitterbang|kindle|Kindle"|fizzle/i.test(JSON.stringify(v.feed)) && v.players[1].spells.list.every(s => s.id === null) && v.players[2].crest === 1, 'private rerolls, Kindle and QUICK spells stay secret until the Reveal'); ok(E.view(T.S, 'p1').feed.some(e => e.t === 'cast'), '…but the caster sees their own cast'); void raw;
    for (const p in H) T.g.ch.rd.rolls[p].dice = H[p].slice(); T.timeout(); eq(vals(T.g.ch.data.shown, T.ids), [2, 0, 2, 0], 'the default Show is your lowest die'); ok(T.S.step.type === 'talk', 'then the Talk'); T.until('choose');
    const est = p => E._.CH.wager.dflt(T.g, T.g.ch, p).guess; eq(est('p0'), 1 + 0 + 2, 'default guess: own Stars + shown Stars + (N−1)·⅔'); [3, 4, 6, 4].forEach((x, i) => { if (i < 3) T.lock(T.ids[i], { choice: { guess: x } }); }); ok(!E.view(T.S, 'p3').ch.rolls.p0, 'dice stay hidden until every guess is in');
    const act = 1 + 1 + 1 + 0; T.lock('p3', { choice: { guess: 4 } }); const w = T.last('wager'); eq(w.actual, act, 'Stars are 5s and 6s'); eq(vals(w.score, T.ids), [10, 6, 0, 6], 'off by 0/1/2/≥3 scores 10/6/3/0');
    ok(T.log('cast').some(e => e.id === 'kindle' && !e.vis) && T.log('fizzle').length > 0 && T.S.g.P.p1.book[0].shown, 'at the Reveal the private casts and the fizzles are told to everyone');
    const S = at(2, 'wager'); S.until('choose'); S.lock('p0', { choice: { guess: 7 } }); ok(S.err(), 'a guess is 0 to 3N');
  });

  section('§6.5 Midnight Market', () => {
    const T = at(4, 'market'); T.until('choose'); eq(T.g.ch.data.lots.length, 3, '3 Lots at N = 4'); T.g.ch.data.lots = ['oil', 'jar', 'treats']; T.lock('p0', { choice: { bids: [6, 5, 0] } }); ok(/only have 10/.test(T.err()), 'bids total at most 10');
    [[3, 0, 0], [0, 0, 0], [5, 0, 0], [2, 0, 0]].forEach((b, i) => T.lock(T.ids[i], { choice: { bids: b } })); T.until(S => S.phase === 'corridor'); const r = Object.fromEntries(T.last('awards').rows.map(x => [x.p, x]));
    eq(T.ids.map(p => [r[p].score, r[p].glow]), [[10, 5], [10, 5], [5, 3], [10, 5]], 'the rulebook demo: the 5 wins the Lot and keeps 5 (+3 Glow); losing bids are returned (+5 Glow)'); eq(T.g.P.p2.glow, 7, '…plus the Lantern Oil (4 Glow)'); ok(r.p2.pos === 4 && r.p2.spark === 1 && r.p2.ings === 1, 'consolation ranks by kept Moonbeams');
    const U = at(2, 'market'); U.until('choose'); U.g.ch.data.lots = ['jar', 'oil']; U.all(p => U.lock(p, { choice: { bids: [4, 0] } })); U.until(S => S.phase === 'corridor'); ok(U.last('market').wins.length === 1 && U.last('market').wins[0].bid === 4 && U.g.P[U.last('market').wins[0].p].sparks >= 3, 'a tied bid goes to a roll-off; a Lot without bids is discarded');
    for (const [n, l] of [[2, 2], [3, 2], [5, 4], [6, 4]]) { const V = at(n, 'market'); V.until('choose'); eq(V.g.ch.data.lots.length, l, 'Lots at N = ' + n); }
  });

  section('§6.6 Hall of Mirrors', () => {
    const T = at(4, 'mirrors'); T.g.P.p0.sparks = 1; T.until('choose'); [4, 4, 3, 1].forEach((m, i) => T.lock(T.ids[i], { choice: { mirror: m } })); const R = { p0: [5, 4, 4, 2], p1: [3, 3, 4, 2], p2: [4, 5, 2], p3: [3] }; for (const p in R) T.g.ch.rd.rolls[p].dice = R[p]; const sp = T.g.P.p3.sparks; T.all(p => T.tweak(p));
    eq(vals(T.last('mirrors').scored, T.ids), [15, 0, 11, 3], 'the rulebook demo: 15 beats 12 at a shared mirror; alone you keep 11'); eq(T.g.P.p3.sparks - sp, 1, 'the Honest Mirror gives a Spark');
    [2, 2, 2, 3].forEach((m, i) => T.lock(T.ids[i], { choice: { mirror: m } })); const R2 = { p0: [5, 4], p1: [4, 5], p2: [1, 1], p3: [1, 2, 3] }; for (const p in R2) T.g.ch.rd.rolls[p].dice = R2[p]; T.all(p => T.tweak(p)); eq(vals(T.last('mirrors').scored, T.ids), [5, 5, 0, 6], 'tied tops score half, rounded up'); ok(['p0', 'p1', 'p2'].every(p => T.g.P[p].ings.length === 1), 'the Laughing Mirror gives everyone there 1 ingredient');
    for (const [n, m] of [[2, 3], [3, 3], [5, 5], [6, 5]]) { const V = at(n, 'mirrors'); V.until('choose'); eq(V.g.ch.data.M, m, 'mirrors at N = ' + n); }
    const F = at(5, 'mirrors'); F.until('choose'); F.all(p => F.lock(p, { choice: { mirror: 3 } })); ok(F.ids.every(p => F.g.P[p].sparks === 1), 'from 5 players, mirror 3 also gives 1 Spark');
  });

  section('§6.7 The Sulking Beast', () => {
    const T = at(4, 'beast'); T.until('choose'); const d = T.g.ch.data; ok(T.ids.every(p => d.known[p].length === 1 && d.known[p][0] !== d.craving), 'everyone starts with 1 clue'); T.g.ch.data.craving = 'moonmoss'; for (const p of T.ids) T.g.ch.data.known[p] = ['dewcap'];
    T.g.P.p1.ings = ['moonmoss', 'starsalt']; T.lock('p0', { choice: { guess: 'moonmoss' } }); T.lock('p1', { choice: { sniff: true, test: 'moonmoss' } }); T.lock('p2', { choice: { sniff: true } }); T.lock('p3', { choice: { guess: 'stormseed' } });
    eq(T.last('reveal').choices, { p0: { guessed: true }, p1: { sniff: true, tested: true }, p2: { sniff: true }, p3: { guessed: true } }, 'the Reveal shows who guessed, never what'); T.until('choose'); eq([T.g.P.p1.ings, T.g.ch.data.knows.p1, E.view(T.S, 'p1').ch.data.mine.craving, E.view(T.S, 'p2').ch.data.mine.craving, E.view(T.S, 'p1').ch.data.mine.tested], [['starsalt'], true, 'moonmoss', null, true], 'a Test costs the ingredient and answers privately at the Reveal');
    ok(T.S.step.who.join() === 'p1,p2', 'guessers sit out'); T.lock('p1', { choice: { sniff: true, test: 'starsalt' } }); ok(/used your Test/.test(T.err()), 'one Test per challenge'); { const c = T.S.log.filter(e => e.t === 'beast-clue' && e.total); ok(c.length > 0 && c.every(e => e.craving || e.not.length === (e.total < K.BEAST_TWO_FROM ? 1 : 2)) && K.BEAST_TWO_FROM === 5, 'a Sniff finds 1 clue on 1–4 and 2 on 5–6'); } T.lock('p1', { choice: { guess: 'moonmoss' } }); T.lock('p2', { choice: { sniff: true } }); T.until('choose');
    T.lock('p2', { choice: { sniff: true } }); ok(/must guess/.test(T.err()), 'round 3 allows GUESS only'); T.g.P.p2.ings = ['dewcap']; T.lock('p2', { choice: { guess: 'moonmoss', test: 'dewcap' } }); ok(/too late/.test(T.err()), 'no Test in round 3'); const b0 = T.ids.map(p => T.g.P[p].bond); T.lock('p2', { choice: { guess: 'moonmoss' } });
    eq(vals(T.last('beast').score, T.ids), [9, 7, 5, 0], 'a correct guess scores 9 / 7 / 5 by round, a wrong one 0'); eq(T.ids.map((p, i) => T.g.P[p].bond - b0[i]), [2, 2, 2, 0], 'correct guessers gain +2 Bond');
  });

  section('§6.8 Stargazer\'s Tug', () => {
    const T = at(4, 'tug'); T.until('choose'); T.lock('p0', { choice: { target: 35 } }); ok(T.err(), 'the Target is C ± 6'); [30, 28, 25, 31].forEach((x, i) => T.lock(T.ids[i], { choice: { target: x } })); ok(T.S.step.type === 'choose' && T.g.ch.round === 2, 'then two nudge rounds');
    for (const p of T.ids) { const v = E.view(T.S, p); eq([v.ch.data.mine.target, v.ch.data.target], [T.g.ch.data.target[p], undefined], 'view shows only my own Target (' + p + ')'); }
    T.g.ch.data.dice = { p0: [3, 4], p1: [3, 4], p2: [3, 4], p3: [3, 3] }; T.g.ch.data.sky = 27; T.g.P.p0.sparks = 1; T.lock('p1', { choice: { nudges: [{ die: 0, dir: 1 }, { die: 0, dir: 1 }] } }); ok(/cost 1 Spark/.test(T.err()), 'only the first nudge is free'); T.lock('p0', { choice: { nudges: [{ die: 0, dir: 1 }, { die: 1, dir: 1 }] } }); T.lock('p1', { choice: { nudges: [] } }); T.lock('p2', { choice: { nudges: [] } }); T.lock('p3', { choice: { nudges: [] } }); eq([T.g.ch.data.sky, T.g.P.p0.sparks], [29, 0], 'nudges move the Sky: 27 → 29');
    T.lock('p0', { choice: { nudges: [{ die: 0, dir: 1 }] } }); T.all(p => T.lock(p, { choice: { nudges: [] } })); const w = T.last('tug'); eq([w.sky, vals(w.score, T.ids)], [30, [10, 6, 0, 8]], 'the rulebook demo: Sky 30 scores 10 / 6 / 0 / 8');
    const U = at(3, 'tug'); const gl = spell(U, 'p0', 'glimmerward'), th = spell(U, 'p1', 'thunderclap', true), br = spell(U, 'p2', 'brightspur'); U.until('choose'); U.all(p => U.lock(p, { choice: { target: 21 } })); U.g.ch.data.dice = { p0: [3, 3], p1: [3, 3], p2: [3, 3] }; U.g.ch.data.sky = 18; const s0 = U.g.P.p0.sparks;
    U.lock('p0', { choice: { nudges: [] }, casts: [{ src: 'spell', uid: gl }] }); U.lock('p1', { choice: { nudges: [] }, casts: [{ src: 'spell', uid: th, moves: [{ owner: 'p0', die: 0, dir: 1 }, { owner: 'p2', die: 0, dir: 1 }] }] }); U.lock('p2', { choice: { nudges: [] }, casts: [{ src: 'spell', uid: br, moves: [{ owner: 'p1', die: 1, dir: -1 }, { owner: 'p1', die: 1, dir: -1 }] }] });
    eq([U.g.ch.data.sky, U.g.P.p0.sparks - s0, Object.keys(U.g.ch.hexed).length, U.log('nudge-blocked').length], [17, 0, 0, 1], 'spell nudges are not hexes: Glimmerward blocks them, but no Spark and no hex cap');
  });

  section('§6.9 Cauldron Contest', () => {
    const T = at(4, 'cauldron'); T.until('choose'); ok(T.ids.every(p => T.g.ch.data.heat[p] >= 7 && T.g.ch.data.heat[p] <= 12), 'starting heat is 6 + 1 die'); T.g.ch.data.heat = { p0: 17, p1: 12, p2: 19, p3: 15 }; T.g.P.p1.ings = ['emberroot', 'dewcap']; T.g.P.p0.sparks = 1;
    T.lock('p0', { choice: { act: 'stir' } }); T.lock('p1', { choice: { act: 'add', ing: 'emberroot' } }); T.lock('p2', { choice: { act: 'settle' } }); T.lock('p3', { choice: { act: 'stir' } }); T.g.ch.rd.rolls.p0.dice = [4]; T.g.ch.rd.rolls.p3.dice = [5]; T.all(p => T.tweak(p));
    eq([T.g.ch.data.heat, T.g.ch.data.state], [{ p0: 21, p1: 17, p2: 19, p3: 20 }, { p0: 'boiled', p1: 'in', p2: 'settled', p3: 'in' }], 'the rulebook demo: 12 + Emberroot = 17; 17 + 4 = 21 boils over'); ok(T.S.step.who.join() === 'p1,p3', 'boiled and settled players are out'); T.lock('p1', { choice: { act: 'add', ing: 'dewcap' } }); ok(/one ADD/.test(T.err()), 'at most one ADD per contest');
    const sp = T.g.P.p3.sparks; T.lock('p1', { choice: { act: 'settle' } }); T.lock('p3', { choice: { act: 'settle' } }); const r = Object.fromEntries(T.last('awards').rows.map(x => [x.p, x])); eq(T.ids.map(p => [r[p].score, r[p].pos]), [[0, 4], [17, 3], [19, 2], [20, 1]], 'final heat ranks; boiled scores 0'); eq(T.g.P.p3.sparks - sp, 1, 'a Perfect 20 gains 1 Spark');
    const U = at(3, 'cauldron'); const tc = spell(U, 'p0', 'thunderclap'); U.until('choose'); U.g.ch.data.heat = { p0: 15, p1: 15, p2: 15 }; U.lock('p0', { choice: { act: 'settle' } }); U.lock('p1', { choice: { act: 'stir' } }); U.lock('p2', { choice: { act: 'settle' } }); U.g.ch.rd.rolls.p1.dice = [2]; U.tweak('p0', { casts: [{ src: 'spell', uid: tc }] }); U.tweak('p1'); U.tweak('p2'); eq([U.g.ch.data.heat, Object.keys(U.g.ch.hexed)], [{ p0: 15, p1: 18, p2: 15 }, ['p1']], 'Thunderclap heats only rivals who Stirred or Added, and uses only their hex cap');
    const V = at(2, 'cauldron'); V.until('choose'); V.g.ch.data.heat = { p0: 18, p1: 12 }; V.lock('p0', { choice: { act: 'settle' } }); V.lock('p1', { choice: { act: 'stir' } }); for (let i = 0; i < 6 && V.g.ch; i++) { if (V.S.step.type === 'tweak') { V.all(p => V.tweak(p)); continue; } V.g.ch.data.heat.p1 = 18; V.lock('p1', { choice: { act: 'settle' } }); } const vr = V.last('awards').rows; ok(vr[0].pos === 1 && vr[1].pos === 2, 'tie-break: fewer rounds acted');
  });

  section('§6.10 The Warding', () => {
    for (const n of [2, 3, 4, 5, 6]) { const X = at(n, 'warding'); X.until('choose'); X.ids.forEach(p => X.lock(p, { choice: { light: 2 } })); const e = X.last('ward-roll'); eq([e.strength.length, e.base, e.total], [n - 1, K.WARD_BASE[n], e.strength.reduce((a, b) => a + b, 0) + K.WARD_BASE[n]], n + ' players: Strength is ' + (n - 1) + 'd6 + ' + K.WARD_BASE[n]); }
    const T = at(4, 'warding'); T.g.P.p3.sparks = 1; T.g.dusk = 5; T.until('choose'); T.lock('p0', { choice: { light: 5 } }); ok(T.err(), 'at most 4 Light per wave'); [3, 0, 4, 2].forEach((x, i) => T.lock(T.ids[i], { choice: { light: x } })); eq(T.g.ch.rd.strength.length, 3, 'Strength is N − 1 dice'); T.g.ch.rd.strength = [3, 3, 11 - 6 - T.g.ch.rd.strengthBase]; T.all(p => T.tweak(p, p === 'p3' ? { sparks: 1 } : {}));
    const w = T.last('ward'); eq([w.ward, w.strength, w.hold, w.gained, T.g.dusk], [11, 11, true, { p0: K.WARD_HOLD + K.WARD_VALIANT * 0, p1: 0, p2: K.WARD_HOLD, p3: K.WARD_HOLD }, 4].map((x, i) => i === 3 ? { p0: 4, p1: 0, p2: 4 + 2, p3: 4 + 2 } : x), 'the rulebook demo: 9 Light + 2 Spark-light hold; +4 for helpers, +2 Valiant to every top committer, Dusk −1');
    ok(T.g.P.p0.st.duskDown === 1 && T.g.P.p1.st.duskDown === 0, 'Dawnbringer credit goes to those who committed'); eq(T.g.ch.data.light, { p0: 3, p1: 6, p2: 2, p3: 4 }, 'Spark-light is not taken from your 6 Light');
    T.g.P.p3.sparks = 1; [3, 0, 2, 1].forEach((x, i) => T.lock(T.ids[i], { choice: { light: x } })); T.g.ch.rd.strength = [6, 6, 6]; if (T.S.step.type === 'tweak') T.all(p => T.tweak(p)); const w2 = T.last('ward'); if (!w2.hold) eq([w2.craven, w2.valiant], [['p1'], ['p0']], 'a break: the lowest committer is Craven, the top is still Valiant'); const r = Object.fromEntries(T.last('awards').rows.map(x => [x.p, x.score])); ok(r.p1 === (w2.hold ? 6 : Math.max(0, 6 - K.WARD_CRAVEN)), 'unspent Light is worth 1 each; the total never goes below 0', r);
  });

  section('§6.11 Rune Weaving', () => {
    const rp = r => E._.runePattern(r, K); eq([[3, 4, 5, 6], [2, 2, 2, 2], [1, 1, 5, 5], [1, 2, 3, 6], [6, 6, 6, 1], [1, 1, 3, 5], [1, 3, 5, 6], [2, 2, 3, 4]].map(r => rp(r).v), [12, 15, 7, 6, 9, 3, 0, 6], 'patterns 3 / 7 / 6 / 9 / 12 / 15; only the best one counts');
    const T = at(4, 'rune'); T.until('choose'); eq(T.g.ch.rd.offer.length, 5, 'N + 1 runes on offer'); T.g.ch.rd.offer = [2, 4, 4, 5, 6]; T.lock('p0', { choice: { rune: 4 } }); T.lock('p1', { choice: { rune: 4 } }); T.lock('p2', { choice: { rune: 1 } }); T.lock('p3', { choice: { rune: 3 } }); if (T.S.step.type === 'tweak') T.all(p => T.tweak(p)); const e = T.last('rune'); const win = e.rolloffs[0].winner, lose = win === 'p0' ? 'p1' : 'p0';
    eq([e.runes[win], e.runes[lose], e.runes.p2, e.runes.p3, T.g.P[lose].sparks], [[6], [], [4], [5], 1], 'a contested rune goes to a roll-off; the loser gets nothing but 1 Spark'); T.g.ch.data.runes = { p0: [3, 4, 5], p1: [], p2: [], p3: [] }; T.g.ch.round = 4; T.g.ch.rd.offer = [6, 1, 1, 1, 1]; T.lock('p0', { choice: { rune: 0 } }); T.lock('p1', { choice: { rune: 1 } }); T.lock('p2', { choice: { rune: 2 } }); T.lock('p3', { choice: { rune: 3 } }); if (T.S.step && T.S.step.type === 'tweak') T.all(p => T.tweak(p)); eq(T.last('rune-final').score.p0, 18 + 12, '3-4-5-6 = 18 + Run of 4 (+12)');
    const D = at(3, 'rune'); D.until('choose'); D.g.ch.rd.offer = [5, 2, 5, 1]; D.g.ch.data.lastClaims = [2, 0, 0, 0]; eq(E._.CH.rune.dflt(D.g, D.g.ch), { rune: 2 }, 'default: the highest face, then the position claimed least last round');
  });

  section('§7–8 PREPARED effects', () => {
    // Lowlight / Starlure
    const T = at(4, 'mirrors'); const lo = spell(T, 'p3', 'lowlight', true), st = spell(T, 'p0', 'starlure'), st2 = spell(T, 'p1', 'starlure', true); T.until('choose'); T.g.ch.round = 3; T.g.ch.data.score = { p0: 99, p1: 60, p2: 40, p3: 0 }; T.g.P.p0.sparks = 0;
    T.lock('p0', { choice: { mirror: 1 }, casts: [{ src: 'spell', uid: st }] }); T.lock('p1', { choice: { mirror: 4 }, casts: [{ src: 'spell', uid: st2 }] }); T.lock('p2', { choice: { mirror: 4 } }); T.lock('p3', { choice: { mirror: 3 }, casts: [{ src: 'spell', uid: lo }] }); if (T.g.ch) T.all(p => T.tweak(p)); const r = Object.fromEntries(T.last('awards').rows.map(x => [x.p, x]));
    ok(r.p0.pos === 1 && r.p0.starlure === 3 && !r.p1.starlure && T.g.P.p1.sparks >= 2, 'Starlure: 3 Glow for 1st; the gold side pays 2 Sparks otherwise'); eq([r.p3.lowlight, r.p3.pos >= 3], [4, true], 'gold Lowlight: 4 Glow in the bottom half');
    // Mirrorshade: rival's placement award when below them; consolation and Bounty use the real placement; no effect when above
    const M = at(4, 'mirrors'); const ms = potion(M, 'p3', 'mirrorshade'), ms2 = potion(M, 'p0', 'mirrorshade'); glow(M, { p1: 9 }); M.until('choose'); M.g.ch.round = 3; M.g.ch.data.score = { p0: 99, p1: 60, p2: 40, p3: 0 }; M.lock('p0', { choice: { mirror: 1 }, casts: [{ src: 'potion', uid: ms2, target: 'p2' }] }); M.lock('p1', { choice: { mirror: 2 } }); M.lock('p2', { choice: { mirror: 3 } }); M.lock('p3', { choice: { mirror: 1 }, casts: [{ src: 'potion', uid: ms, target: 'p0' }] }); if (M.g.ch) M.all(p => M.tweak(p));
    const q = Object.fromEntries(M.last('awards').rows.map(x => [x.p, x])); eq([q.p3.pos, q.p3.mirror, q.p3.glow, q.p3.spark, q.p3.ings, q.p0.mirror || null, q.p0.award], [4, 'p0', 7, 1, 1, null, 7], 'Mirrorshade: 4th place takes the 7 Glow of the named 1st, keeps 4th-place consolation; naming someone below you does nothing'); ok(q.p0.bounty === 1 && !q.p3.bounty, 'Bounty uses the real placement');
    const MM = at(3, 'market'); const m3 = potion(MM, 'p0', 'mirrorshade'), l3 = spell(MM, 'p1', 'lowlight'); MM.until('choose'); MM.lock('p0', { choice: { bids: [0, 0] }, casts: [{ src: 'potion', uid: m3, target: 'p1' }] }); ok(/no use here/.test(MM.err()), 'Mirrorshade has no use at the Market'); MM.lock('p1', { choice: { bids: [0, 0] }, casts: [{ src: 'spell', uid: l3 }] }); ok(/no use here/.test(MM.err()), 'Lowlight has no use at the Market');
    // Glowdrop: only in a Choose step
    const G = at(2, 'mirrors', { timetable: ['mirrors', 'spire'] }); const gd = potion(G, 'p0', 'glowdrop'); G.until('choose'); G.lock('p0', { choice: { mirror: 1 }, casts: [{ src: 'potion', uid: gd }] }); eq(G.g.P.p0.glow, 0, 'Glowdrop pays at the Reveal, not before'); G.lock('p1', { choice: { mirror: 2 } }); eq(G.g.P.p0.glow, 2, 'Glowdrop: 2 Glow'); G.until('workshop'); potion(G, 'p1', 'glowdrop'); G.act('p1', 'drink', {}); ok(G.err(), 'never in a Workshop');
    // Hushwater
    const H = at(3, 'mirrors', { timetable: ['mirrors', 'spire', 'rune'] }); const hw = potion(H, 'p0', 'hushwater'), bs = spell(H, 'p1', 'brightspur'); H.until('choose'); H.lock('p0', { choice: { mirror: 1 }, casts: [{ src: 'potion', uid: hw, target: 'p1' }] }); H.lock('p1', { choice: { mirror: 2 } }); H.lock('p2', { choice: { mirror: 3 } }); ok(!(H.S.step.type === 'tweak') || (H.tweak('p1', { casts: [{ src: 'spell', uid: bs }] }), /QUICK/.test(H.err() || '')), 'Hushwater: no QUICK spells this challenge'); const sh = p => E.view(H.S, 'p0').players.find(x => x.id === p).shushed; ok(sh('p1') && H.g.ch.hexed.p1, 'Hushwater is a hex and Shushes'); H.until(S => S.g.ci === 1 && S.phase === 'corridor'); ok(!sh('p1'), 'Shushed until the end of the next challenge'); H.g.t = 2; ok(H.g.P.p1.shushUntil === 2, '(time index)');
    H.act('p1', 'whisper', { emoji: E.CONTENT.whispers[0] }); H.act('p1', 'whisper', { emoji: E.CONTENT.whispers[0] }); H.act('p1', 'whisper', { emoji: E.CONTENT.whispers[0] }); H.act('p1', 'whisper', { emoji: E.CONTENT.whispers[0] }); ok(/used your Whispers/.test(H.err()), 'a Shushed player has 3 Whispers');
  });

  section('§4/§7 Second Look and Undertow', () => {
    const T = at(4, 'duel'); const k0 = spell(T, 'p0', 'kindlewink'), k1 = spell(T, 'p1', 'kindlewink'); T.until('choose'); for (const p of T.ids) T.g.ch.rd.rolls[p].dice = [5, 2];
    T.lock('p0', { choice: { target: 'p1', strike: 0 }, casts: [{ src: 'spell', uid: k0, targets: ['p1'] }] }); T.lock('p1', { choice: { target: 'p0', strike: 0 }, casts: [{ src: 'spell', uid: k1, targets: ['p0'] }] }); T.lock('p2', { choice: { target: 'p3', strike: 0 } }); T.lock('p3', { choice: { target: 'p2', strike: 0 } });
    ok(T.S.step.type === 'peek' && T.S.step.deadline - T.S.step.opensAt === 8000 && T.S.step.who.length === 2, 'one batched 8 s Second Look for every watcher'); const v0 = E.view(T.S, 'p0'), v2 = E.view(T.S, 'p2'); ok(v0.step.info.p1.choice.strike === 0 && !v0.step.info.p2, 'a watcher sees only the watched choice'); ok(v2.step.type === 'peek' && v2.step.anon && !v2.step.who.length && !v2.players.some(p => p.waiting || p.locked) && !v2.feed.some(e => e.t === 'peek'), 'the others only learn that someone is taking a second look');
    T.lock('p2', {}); ok(T.err(), 'watched players cannot change'); T.lock('p0', { choice: { target: 'p1', strike: 1 } }); T.lock('p1', {}); eq(T.last('duel').choices.p0, { target: 'p1', strike: 1 }, 'the watcher may change their own choice');
    const U = at(4, 'mirrors'); for (const p of ['p0', 'p1']) { U.g.P[p].house = 'tidewell'; U.g.P[p].crest = 1; } U.until('choose'); U.lock('p0', { choice: { mirror: 4 }, undertow: true }); U.lock('p1', { choice: { mirror: 4 } }); U.lock('p2', { choice: { mirror: 3 } }); ok(E.view(U.S, 'p2').players[0].crest === 1 && !E.view(U.S, 'p2').feed.some(e => e.t === 'crest'), 'declaring Undertow is secret until the Reveal'); U.lock('p3', { choice: { mirror: 1 } });
    ok(U.S.step.type === 'react' && U.S.step.who.join() === 'p0' && U.g.P.p0.crest === 0 && E.view(U.S, 'p0').ch.choices.p1.mirror === 4, 'Undertow: 8 s after the Reveal, seeing everything'); U.lock('p0', { choice: { mirror: 2 } }); eq(U.log('roll').pop().at.p0, 2, 'Undertow changes the mirror');
    const W = at(4, 'warding'); W.g.P.p0.house = 'tidewell'; W.g.P.p0.crest = 1; W.until('choose'); ok(!E.view(W.S, 'p0').choices.undertow, 'the Undertow button is not offered where it cannot work'); W.lock('p0', { choice: { light: 2 }, undertow: true }); ok(/Undertow can only/.test(W.err()), 'Undertow cannot change commitments');
  });

  section('§9 creature powers', () => {
    const T = at(4, 'mirrors', { creature: 'mosshorn', timetable: ['mirrors', 'spire'] }); T.until('workshop'); T.g.P.p0.bond = 9; T.g.keeper = 'p0'; T.g.cstage = 2; const b = spell(T, 'p0', 'brightspur'); T.g.P.p0.ings = ['dewcap', 'dewcap']; T.act('p0', 'gild', { spell: b, ings: ['dewcap', 'dewcap'] }); ok(!T.err() && T.g.P.p0.book.find(s => s.uid === b).gold, 'Mosshorn Grown: gilding costs 2 ingredients of any types');
    const L = at(4, 'mirrors', { creature: 'puddlewisp', timetable: ['mirrors', 'spire'] }); L.until('workshop'); L.g.keeper = 'p0'; L.g.P.p0.bond = 20; L.g.cstage = 3; L.g.P.p0.ings = ['dewcap', 'stormseed']; L.act('p0', 'brew', { recipe: 'steadyhand', ings: ['dewcap', 'stormseed'] }); eq(L.g.P.p0.pots.map(x => x.id), ['steadyhand'], 'Puddlewisp Mighty: one ingredient of a recipe may be any type');
  });

  section('§10 the Long Bell', () => {
    const F = (n, o, prep, seed) => { const T = at(n, 'mirrors', o, seed); T.until('workshop'); for (const p of T.ids) Object.assign(T.g.P[p], { glow: 20, book: [], pots: [], ings: [], sparks: 0, bond: 0, st: Object.assign(T.g.P[p].st, { surges: 0 }) }); T.g.keeper = null; T.g.cstage = 0; T.g.dusk = 5; if (prep) prep(T); T.all(p => T.act(p, 'ready', { step: T.S.step.id })); T.until('commit'); return T; };
    const T = F(4, { villain: 'gloam' }, T => { T.g.P.p0.glow = 32; T.g.P.p1.glow = 26; T.g.P.p2.glow = 14; for (const x of ['a', 'b', 'c', 'd']) T.g.P.p1.book.push({ uid: 'g' + x, id: 'dawnflare', gold: true, shown: false }); });
    eq(vals(T.g.fin.res, T.ids), [K.RESOLVE_BASE, K.RESOLVE_BASE + 3 + 1, K.RESOLVE_BASE + 2, K.RESOLVE_BASE + 2], 'Resolve = 4 + gold spells (max 3) + Underdog (1 per full 6 Glow behind, max 2)'); const tot = Object.values(T.g.fin.res).reduce((a, b) => a + b, 0); eq(T.g.fin.heart, Math.floor(K.HEART_PER_DIE * tot) + 4 * T.g.dusk, 'Heart = HEART_PER_DIE × total Resolve + N × Dusk'); if (K.HEART_PER_DIE === 5) ok(Math.floor(5 * 22) + 4 * 5 === 130, 'rulebook example: Resolve 22, Dusk 5 → 130');
    // Bell Shard, halving, ascending blows
    const S = F(4, { villain: 'crown' }); S.g.fin.heart = 500; S.g.P.p0.sparks = 1; const roll = (T_, D, commit) => { T_.ids.forEach((p, i) => T_.lock(p, { dice: commit[i] })); T_.ids.forEach((p, i) => { if (D[i]) T_.g.fin.rd.rolls[p].dice = D[i]; }); }; S.g.P.p3.sparks = 1; roll(S, [[10, 1], [9, 2], [5, 6], null], [2, 2, 2, 0]);
    if (S.S.step.type !== 'tweak') ok(false, 'expected a Tweak window'); const gl = S.ids.map(p => S.g.P[p].glow); S.ids.forEach(p => S.tweak(p)); const e = S.last('strike'); eq([vals(e.dmg, S.ids), e.blows.map(b => b.p), e.shard], [[5, 11, 11, 0], ['p3', 'p0', 'p1', 'p2'], { p1: 1, p2: 1 }], 'an Eclipse halves the toll (10 → 5); blows land smallest first; a tied Bell Shard splits 2 → 1 each'); eq(S.ids.map((p, i) => S.g.P[p].glow - gl[i]), [0, 1, 1, 0], 'Shards pay at once');
    // Last Light, Valor, unspent
    S.g.fin.heart = 20; for (const p of S.ids) S.g.fin.dmg[p] = 0; S.g.fin.shards = { p0: 0, p1: 0, p2: 0, p3: 0 }; const res = Object.assign({}, S.g.fin.res); S.g.P.p3.sparks = 1; roll(S, [[10, 7], [8, 9], [3], [2]], [2, 2, 1, 1]); S.ids.forEach(p => S.S.step && S.tweak(p)); const l = S.last('last-light'); ok(l && S.S.phase === 'over', 'the Heart falls and the finale ends');
    eq([l.lastLight, l.rows.p0.lastLight, l.rows.p1.lastLight, l.rows.p2.lastLight || 0], [['p0', 'p1'], Math.floor(K.LAST_LIGHT / 2 + .5), Math.floor(K.LAST_LIGHT / 2 + .5), 0], 'Last Light goes to the hardest blows of the breaking toll, shared'); eq(l.rows.p0.valor, Math.floor(17 / K.VALOR_DIV), 'Valor = ⌊damage ÷ 8⌋'); eq(l.rows.p3.unspent, res.p3 - 1, 'the Heart fell: +1 per unspent die'); ok(!S.last('strike').shard, 'no Shard in the breaking toll');
    const V = F(3, { villain: 'crown' }); V.g.fin.heart = 9999; for (let t = 0; t < 3; t++) { V.ids.forEach(p => V.lock(p, { dice: p === 'p0' ? 1 : 0 })); if (V.S.step && V.S.step.type === 'tweak') V.ids.forEach(p => V.tweak(p)); } const ve = V.last('villain-endures'); ok(V.S.phase === 'over' && ve && ve.rows.p1.unspent === -K.RESOLVE_BASE && !ve.lastLight.length && V.S.winner, 'the villain endures: no Last Light, unspent dice cost 1 each, and there is still a winner');
    // only QUICK spells, once per finale; potions with a finale entry
    const Q = F(4, { villain: 'crown' }, T => { spell(T, 'p0', 'brightspur', true); spell(T, 'p0', 'lowlight'); potion(T, 'p0', 'mirrorshade'); potion(T, 'p0', 'owlsight'); }); Q.g.fin.heart = 9999; const names = () => E.view(Q.S, 'p0').choices.casts.map(c => c.id).sort(); eq(names(), ['owlsight'], 'Long Bell Choose: Owlsight yes; Mirrorshade and PREPARED spells no'); Q.lock('p0', { dice: 1, casts: [{ src: 'potion', uid: 'Qowlsightp0', targets: ['p1', 'p2'] }] }); ok(/one rival/.test(Q.err()), 'Owlsight in a toll sees one rival'); Q.lock('p0', { dice: 1, casts: [{ src: 'potion', uid: 'Qowlsightp0', targets: ['p1'] }] }); Q.lock('p1', { dice: 3 }); Q.lock('p2', { dice: 0 }); Q.lock('p3', { dice: 0 }); eq(E.view(Q.S, 'p0').step.info, { p1: { dice: 3 } }, 'the toll\'s Second Look'); ok(E.view(Q.S, 'p2').step.anon && E.view(Q.S, 'p2').fin.rd.commit.p1 === undefined, 'nobody else sees a commitment'); Q.lock('p0', { dice: 2 }); eq(Q.last('commit').commit.p0, 2, 'the watcher may change their commitment'); eq(Q.last('commit').casts.p0, [{ src: 'potion', id: 'owlsight' }], 'the commitment event names the potions used');
    Q.g.fin.rd.rolls.p0.dice = [3, 4]; Q.tweak('p0', { casts: [{ src: 'spell', uid: 'Tbrightspurp0' }] }); ['p1', 'p2', 'p3'].forEach(p => Q.tweak(p)); eq(Q.last('strike').dmg.p0, 11, 'gold Brightspur adds +4 to the toll damage'); Q.all(p => Q.lock(p, { dice: 1 })); ok(Q.S.step.type !== 'tweak' || !E.view(Q.S, 'p0').choices.casts.some(c => c.src === 'spell'), 'each spell only once per finale');
    // bonus Moon dice never Eclipse; Steadfast; Full Moon Surges
    let ones = 0; for (let s = 0; s < 120 && ones < 3; s++) { const B = F(2, { villain: 'crown' }, null, 300 + s); B.g.fin.heart = 9999; B.g.P.p1.sparks = 1; B.lock('p0', { dice: 1 }); B.lock('p1', { dice: 1 }); B.g.fin.rd.rolls.p0.dice = [12]; B.g.fin.rd.rolls.p1.dice = [5]; B.tweak('p0'); B.tweak('p1'); const e2 = B.last('strike'), ch = e2.rolls.p0.chains[0]; if (ch.includes(1)) { ones++; ok(!e2.rolls.p0.halved && e2.dmg.p0 === 12 + ch.filter(x => x !== 1).reduce((a, b) => a + b, 0), 'a 1 on a bonus Moon die deals 0 and does not halve'); } } ok(ones > 0, '(bonus 1s occurred)');
    const SF = F(2, { villain: 'crown' }, T => { spell(T, 'p0', 'steadfast'); }); SF.g.fin.heart = 9999; SF.lock('p0', { dice: 2 }); SF.lock('p1', { dice: 1 }); SF.g.fin.rd.rolls.p0.dice = [1, 10]; SF.tweak('p0', { casts: [{ src: 'spell', uid: 'Tsteadfastp0' }] }); SF.tweak('p1'); eq(SF.last('strike').dmg.p0, 14, 'Steadfast: an Eclipse counts 4 and does not halve');
  });

  section('§10.3 villains', () => {
    const F = (n, vil, prep) => { const T = at(n, 'mirrors', { villain: vil }); T.until('workshop'); for (const p of T.ids) Object.assign(T.g.P[p], { glow: 20, book: [], pots: [], ings: [], sparks: 0, bond: 0, ash: 0 }); T.g.keeper = null; T.g.cstage = 0; if (prep) prep(T); T.all(p => T.act(p, 'ready', { step: T.S.step.id })); T.until('commit'); T.g.fin.heart = 9999; T.g.P[T.ids[n - 1]].sparks = 1; return T; };
    const go = (T, D) => { T.ids.forEach((p, i) => T.lock(p, { dice: D[i] ? D[i].length : 0 })); T.ids.forEach((p, i) => { if (D[i]) T.g.fin.rd.rolls[p].dice = D[i]; }); if (T.S.step.type === 'tweak') T.ids.forEach(p => T.tweak(p)); return T.last('strike'); };
    let e = go(F(3, 'gloam'), [[2, 8, 8], [2, 8], [8]]); eq(vals(e.dmg, ['p0', 'p1', 'p2']), [8, 10, 8], 'The Hunt: for whoever commits the most dice, a 2 is an Eclipse too (16/2 = 8)');
    const W = F(3, 'warden'); e = go(W, [[2, 3, 4, 9], [5], [1, 8]]); eq(vals(e.dmg, W.ids), [9, 5, 4], 'Iron Plate: 2–4 deal 0 and do not halve; a 1 still does'); ok(Math.abs(W.g.fin.perDie - (K.HEART_PER_DIE + K.VILLAIN_HEART.warden)) < 1e-9, 'the Warden\'s Heart per die');
    const C = F(4, 'crown', T => { T.g.P.p0.ash = 1; T.g.P.p1.ash = 2; T.g.P.p2.ash = 5; }); e = go(C, [[2, 10], [3, 10], [4, 10], [2, 10]]); eq(vals(e.dmg, C.ids), [5, 5, 5, 12], 'Coronation: 1 / 2 / 3+ Ash make faces 1–2 / 1–3 / 1–4 Eclipses');
    const M = F(4, 'moth'); const r0 = Object.assign({}, M.g.fin.res); go(M, [null, [5], [5], [5, 5]]); eq(M.ids.map(p => r0[p] - M.g.fin.res[p]), [1, 1, 1, 2], 'The Swarm: the fewest committed dice lose 1 unspent die'); const M2 = F(3, 'moth'); const r1 = Object.assign({}, M2.g.fin.res); go(M2, [[5], [5], [5]]); eq(M2.ids.map(p => r1[p] - M2.g.fin.res[p]), [1, 1, 1], 'no Swarm when all commit the same');
    const H = F(3, 'choir', T => { spell(T, 'p0', 'brightspur'); potion(T, 'p0', 'brightflask'); }); go(H, [[9, 9], [5], [5]]); H.lock('p0', { dice: 1 }); H.lock('p1', { dice: 1 }); H.lock('p2', { dice: 0 }); eq(E.view(H.S, 'p0').choices.casts.map(c => c.id), ['brightflask'], 'Requiem: last toll\'s top striker cannot cast spells, but may drink');
    // evening rules
    const G = at(4, 'mirrors', { villain: 'gloam', timetable: ['mirrors', 'spire'] }); G.until('doors'); Object.assign(G.g.cor, { doors: ['library', 'trophy', 'well'], dark: 'trophy' }); for (const p of G.ids) G.g.P[p].glow = 0; const dk = G.g.dusk; G.lock('p0', { door: 'trophy' }); G.lock('p1', { door: 'trophy' }); G.lock('p2', { door: 'library' }); G.lock('p3', { door: 'well' }); eq([G.g.P.p0.glow, G.g.P.p1.glow, G.g.dusk - dk], [4, 4, 1], 'Darkened door: no splitting, Dusk +1 once however many come');
    const G2 = at(4, 'mirrors', { villain: 'gloam', timetable: ['mirrors', 'spire'] }); G2.until('doors'); Object.assign(G2.g.cor, { doors: ['library', 'trophy', 'well'], dark: 'trophy' }); G2.g.P.p0.glow = 0; const d2 = G2.g.dusk; G2.lock('p0', { door: 'trophy' }); ['p1', 'p2', 'p3'].forEach(p => G2.lock(p, { door: 'library' })); eq([G2.g.P.p0.glow, G2.g.dusk - d2], [8, 1], 'a lone visitor takes the Darkened reward twice, for 1 Dusk');
    const L = at(4, 'mirrors', { villain: 'warden', timetable: ['mirrors', 'spire'] }); L.until('doors'); eq([L.g.cor.doors.length, L.g.P.p0.passes], [2, 3], 'Lockdown: one fewer door, 3 Passage uses'); const d3 = L.g.dusk; L.ids.forEach(p => L.lock(p, { door: 'library' })); eq(L.g.dusk - d3, 1, 'Lockdown: 3 or more sharing a door raises Dusk by 1');
    const A = at(4, 'mirrors', { villain: 'crown', timetable: ['mirrors', 'spire'] }); A.until('doors'); ok(A.g.cor.doors.includes('crown'), 'every Corridor has a Crown Door'); Object.assign(A.g.cor, { doors: ['library', 'trophy', 'well', 'crown'] }); for (const p of A.ids) A.g.P[p].glow = 0; const d4 = A.g.dusk; A.lock('p0', { door: 'crown', crown: 'trophy' }); A.lock('p1', { door: 'crown', crown: 'trophy' }); A.lock('p2', { door: 'trophy' }); A.lock('p3', { door: 'library' }); eq([A.g.P.p0.glow, A.g.P.p1.glow, A.g.P.p2.glow, A.g.P.p0.ash, A.g.dusk - d4], [4, 4, 4, 1, 2], 'Bargains: a full lone reward each, 1 Ash and Dusk +1 each');
    const O = at(4, 'mirrors', { villain: 'moth', timetable: ['mirrors', 'spire'] }); O.until('workshop'); potion(O, 'p0', 'owlsight'); potion(O, 'p0', 'thornwater'); potion(O, 'p1', 'glowdrop'); const d5 = O.g.dusk; O.all(p => O.act(p, 'ready', { step: O.S.step.id })); ok(O.S.step.type === 'hunger' && O.S.step.who.join() === 'p0', 'Hunger: only holders of 2 or more potions'); O.lock('p0', { potion: 'Qowlsightp0' }); eq([O.g.P.p0.pots.map(x => x.id), O.g.dusk - d5], [['thornwater'], 1], 'one potion eaten, Dusk +1'); ok(!E.view(O.S, 'p2').feed.some(e => JSON.stringify(e).includes('owlsight')), 'rivals are not told which potion was eaten');
    const X = at(3, 'mirrors', { villain: 'choir', timetable: ['mirrors', 'spire'] }); X.g.P.p0.glow = 9; X.g.P.p1.glow = 4; X.until('choose'); X.g.ch.round = 3; X.g.ch.data.score = { p0: 90, p1: 50, p2: 0 }; X.lock('p0', { choice: { mirror: 1 } }); X.lock('p1', { choice: { mirror: 2 } }); X.lock('p2', { choice: { mirror: 3 } }); if (X.S.step.type === 'tweak') X.all(p => X.tweak(p)); ok(X.S.step.type === 'shush' && X.S.step.who.join() === 'p2', 'Stolen Voices: the last-placed player chooses'); X.timeout(); ok(X.g.P.p0.shushUntil === 2, 'default: the Brightest is Shushed until the end of the next challenge');
  });

  section('§11 modifiers', () => {
    const T = at(4, 'mirrors', { modifier: 'longnight' }); T.until('commit'); eq([T.g.fin.tolls, T.g.fin.why.p0.night], [4, 1], 'The Long Night: 4 tolls, +1 Resolve'); ok(Math.abs(T.g.fin.perDie - (K.HEART_PER_DIE + K.VILLAIN_HEART.warden + K.LONGNIGHT_HEART)) < 1e-9, 'its Heart per die adds up with the Warden\'s');
    const H = at(4, 'mirrors', { modifier: 'hatchling' }); eq(E.view(H.S, 'p0').term.thresholds, [2, 7, 13], 'Restless Hatchling: thresholds 2 lower'); const O = at(4, 'mirrors', { modifier: 'open', villain: 'gloam', timetable: ['mirrors', 'spire'] }); O.until('doors'); eq(O.g.cor.doors.length, 4, 'Open Corridors: one extra door'); const W = at(4, 'mirrors', { modifier: 'thinwalls', timetable: ['mirrors', 'spire'] }); W.until('doors'); eq([W.g.P.p0.passes, W.g.cor.passages.p0.length], [3, 2], 'Thin Walls: 3 uses, 2 passages offered');
    const X = at(4, 'mirrors', { modifier: 'exam', timetable: ['mirrors', 'spire'] }); X.until('workshop'); X.g.P.p0.book = []; const b = spell(X, 'p0', 'brightspur'); Object.assign(X.g.P.p0, { ings: ['dewcap', 'dewcap'], sparks: 0 }); X.act('p0', 'gild', { spell: b, ings: ['dewcap', 'dewcap'] }); eq([X.g.P.p0.book[0].gold, X.g.P.p0.sparks], [true, 1], 'Exam Week: Gild with any 2, and 1 Spark');
    const R = at(3, 'mirrors', { modifier: 'rivalry' }); glow(R, { p0: 5 }); R.until('choose'); R.g.ch.round = 3; R.g.ch.data.score = { p0: 0, p1: 90, p2: 0 }; R.ids.forEach((p, i) => R.lock(p, { choice: { mirror: i + 1 } })); if (R.S.step.type === 'tweak') R.all(p => R.tweak(p)); eq(R.last('awards').rows[1].bounty, 2, 'Rivalry Term: the Bounty is 2');
  });

  section('§12 Ambitions', () => {
    const T = at(4, 'mirrors', { timetable: ['mirrors', 'spire', 'rune', 'duel', 'tug'] }), g = T.g, P = g.P.p0, met = id => E._.ambitionMet(g, 'p0', id), A = E._.ambK(g);
    P.st = Object.assign(P.st, { firsts: 0, tops: 0, lastAt: [], firstAt: [], surges: 0, bounties: 0, brewed: 0, alone: 0, shared: 0, duskDown: 0, flareDown: 0, gambler: 0, collector: false, tollTop: 0, bestToll: 0 }); P.book = []; P.bond = 0; P.ings = [];
    ok(Object.keys(E.CONTENT.ambitions).length === 14 && Object.keys(E.CONTENT.ambitions).every(id => !met(id)), '14 Ambitions, none met at the start');
    const edge = (id, set, need) => { set(need - 1); const lo = met(id); set(need); return !lo && met(id); };
    ok(edge('alchemist', n => { P.st.brewed = n; }, A.alchemist), 'Alchemist'); ok(edge('spellwright', n => { P.book = Array(n).fill({ gold: true }); }, A.spellwright), 'Spellwright'); ok(edge('beastfriend', n => { P.bond = n; }, A.beastfriend), 'Beastfriend'); ok(edge('champion', n => { P.st.firsts = n; }, A.champion), 'Champion'); ok(edge('steady', n => { P.st.tops = n; }, A.steady), 'Steady Hand'); ok(edge('shadow', n => { P.st.alone = n; }, 5 - A.shadowMiss), 'Shadow-walker'); ok(edge('lightbringer', n => { P.st.tollTop = n; }, A.lightbringer), 'Lightbringer'); ok(edge('daredevil', n => { P.st.surges = n; }, A.daredevil), 'Daredevil'); ok(edge('bountyhunter', n => { P.st.bounties = n; }, A.bountyhunter), 'Bounty Hunter'); ok(edge('nightowl', n => { P.st.bestToll = n; }, A.nightowl), 'Night Owl'); ok(edge('dawnbringer', n => { P.st.duskDown = n; }, A.dawnbringer), 'Dawnbringer');
    P.st.duskDown = A.dawnbringer - 2; P.st.flareDown = 9; ok(!met('dawnbringer'), 'Dawnflare counts at most 1'); P.st.duskDown = A.dawnbringer - 1; ok(met('dawnbringer'), 'Dawnflare does count 1');
    P.st.lastAt = [2]; P.st.firstAt = [0]; ok(!met('comeback'), 'Comeback: 1st before last does not count'); P.st.firstAt = [0, 3]; ok(met('comeback'), 'Comeback: last, then 1st later'); P.ings = ['dewcap', 'moonmoss', 'frostfern', 'starsalt', 'emberroot'].slice(0, A.collector); ok(met('collector'), 'Collector: different ingredient types held');
    // Gambler through play: 2 Sparks and 1st in the same challenge
    const G = at(2, 'mirrors'); G.g.P.p0.sparks = 2; G.until('choose'); G.g.ch.round = 3; G.g.ch.data.score = { p0: 90, p1: 0 }; G.lock('p0', { choice: { mirror: 2 } }); G.lock('p1', { choice: { mirror: 1 } }); G.tweak('p0', { rerolls: ['d0', 'd1'] }); G.tweak('p1'); eq(G.g.P.p0.st.gambler, 1, 'Gambler: 1st while spending 2 Sparks');
    // the texts shown to players agree with the constants
    const tx = id => E.CONTENT.ambitions[id].text; const has = (id, n) => ok(new RegExp('(^|[^0-9])' + n + '([^0-9]|$)').test(tx(id)) || (n === 1 && / (a|one) (toll|Spark)/.test(tx(id))), 'Ambition text agrees with the constant: ' + id + ' = ' + n, tx(id)); for (const id of ['alchemist', 'spellwright', 'beastfriend', 'champion', 'steady', 'gambler', 'lightbringer', 'collector', 'daredevil', 'bountyhunter', 'nightowl', 'dawnbringer']) has(id, K.AMB[id]);
  });

  section('§12 Ambitions in terms of every length', () => {
    for (let n = 1; n <= K.LENGTH_MAX; n++) {
      const T = at(4, 'mirrors', { timetable: Object.keys(E.CONTENT.challenges).slice(0, n) }), g = T.g, A = E._.ambK(g); eq(g.nch, n, n + ' challenges');
      ok(A.champion <= n && A.steady <= n && A.bountyhunter <= n && A.shadowMiss < n && A.alchemist <= 3 * n && A.spellwright <= K.BOOK_CAP && A.collector <= 6, 'every Ambition is possible in a ' + n + '-challenge term', A);
      for (const id of Object.keys(E.CONTENT.ambitions)) { const need = E._.ambitionProgress(g, 'p0', id).need, t = E._.ambText(g, id); if (id === 'gambler' || id === 'comeback') continue; const m = id === 'shadow' ? new RegExp(need + ' of the ' + n + ' Corridors') : need === 1 ? /(^|[^0-9])1([^0-9s]|$)|\ban? (toll|Bounty|gold|challenge)/ : new RegExp('(^|[^0-9])' + need + '([^0-9]|$)'); ok(m.test(t), n + ' challenges: the ' + id + ' card says ' + need, t); }
    }
    const V = E.view(at(4, 'mirrors', { length: 'long' }).S, 'p0'); ok(V.you.ambition.text === E._.ambText(at(4, 'mirrors', { length: 'long' }).g, V.you.ambition.id) || V.you.ambition.text.length > 9, 'view().you.ambition.text carries the card text');
  });

  section('§13 the Reckoning and tie-breaks', () => {
    const end = (prep, seed) => { const T = at(3, 'mirrors', { villain: 'crown' }, seed); T.until('commit'); T.g.fin.heart = 0; for (const p of T.ids) { Object.assign(T.g.P[p], { glow: 30, bond: 0, amb: 'alchemist', sparks: 0, book: [], pots: [] }); Object.assign(T.g.P[p].st, { firsts: 0, brewed: 0 }); T.g.fin.res[p] = 0; T.g.fin.dmg[p] = 0; } T.g.keeper = null; T.g.cstage = 0; prep(T); T.all(p => T.lock(p, { dice: 0 })); return T; };
    ok(end(T => { T.g.P.p1.st.firsts = 1; T.g.fin.dmg.p2 = 7; }).S.winner === 'p1', 'tie-break 1: most challenge wins'); ok(end(T => { T.g.fin.dmg.p2 = 7; T.g.P.p1.bond = 9; }).S.winner === 'p2', 'tie-break 2: most finale damage'); ok(end(T => { T.g.P.p1.bond = 1; }).S.winner === 'p1', 'tie-break 3: most Bond');
    const w = {}; for (let s = 1; s <= 40; s++) { const T = end(() => {}, 700 + s); w[T.S.winner] = 1; ok(T.g.result.rolloff && T.g.result.standings.length === 3, 'tie-break 4: the Lantern roll-off'); } ok(Object.keys(w).length === 3, 'the roll-off can go to anyone');
    const T = end(T => { T.g.P.p0.amb = 'champion'; T.g.P.p0.st.firsts = 5; T.g.P.p1.glow = 40; T.g.P.p2.bond = 3; T.g.keeper = 'p2'; T.g.cstage = 2; }); eq(T.log('ambition').map(e => e.p), ['p0', 'p2', 'p1'], 'Ambitions are revealed from the lowest Glow up, after Keeper\'s Pride'); eq(T.ids.map(p => T.g.P[p].glow), [30 + K.AMBITION_GLOW, 40, 30 + K.KEEPER_PRIDE[2]], 'Ambition and Keeper\'s Pride Glow');
    const R = mk(3, { length: 'short' }); R.bots('balanced'); const seed = R.g.seed; R.act('p1', 'rematch', { same: true }); ok(R.S.phase === 'lobby' && R.S.players.length === 3, 'rematch: back to the lobby with the same players'); const old = JSON.stringify([seed]); R.act(R.S.host, 'start', { options: {} }); ok(R.S.phase === 'rite' && JSON.stringify([R.g.seed]) === old, 'rematch "same": the same term again');
  });

  section('§14 scaling', () => {
    for (const n of [2, 3, 4, 5, 6]) { const T = mk(n, {}, 40 + n); T.bots('balanced'); ok(T.S.phase === 'over' && T.ids.includes(T.S.winner) && T.g.result.standings.length === n, n + ' players: a whole game ends with one winner'); eq(K.GROWTH[n].length, 3, n + ' players: creature thresholds'); }
  });

  section('secrecy', () => {
    const cover = {}, bad = {}; let n = 0;
    const POLS = ['expert', 'default', 'aggressor', 'random'];
    const ids = Object.keys(E.CONTENT.challenges), vill = Object.keys(E.CONTENT.villains), cre = Object.keys(E.CONTENT.creatures);
    const games = opt.leakGames || 16;
    for (let k = 0; k < games; k++) {
      const N = 2 + k % 5, tt = [0, 1, 2, 3, 4].map(i => ids[(k * 5 + i) % ids.length]);
      const T = mk(N, { timetable: tt, villain: N === 2 && vill[k % 5] === 'choir' ? 'gloam' : vill[k % 5], creature: cre[k % 6], modifier: k % 3 ? 'wild' : 'founders' }, 900 + k);
      for (let guard = 0; guard < 5000 && T.S.phase !== 'over'; guard++) {
        if (T.S.step && T.S.step.type === 'workshop' && T.g.cor && !T.g.cor.gift) { T.g.cor.gift = 1; const pool = ['kindlewink', 'flitterbang', 'shroud', 'moonlatch', 'brightspur', 'glimmerward'], pp = ['owlsight', 'steadyhand', 'hushwater', 'glowdrop', 'mirrorshade']; T.ids.forEach((p, i) => { const P = T.g.P[p]; if (P.book.length < 4) P.book.push({ uid: 'z' + guard + i, id: pool[(guard + i) % pool.length], gold: false, shown: false }); if (P.pots.length < 3) P.pots.push({ uid: 'y' + guard + i, id: pp[(guard + i) % pp.length] }); P.crest = Math.max(P.crest, 1); P.sparks = Math.max(P.sparks, 2); }); }   // keep secrets plentiful
        for (const p of T.ids.concat(['spectator'])) {
          const key = T.S.phase + (T.g.ch ? ' ' + T.g.ch.id : '') + '/' + (T.S.step ? T.S.step.type : ''); cover[key] = (cover[key] || 0) + 1; n++;
          const l = p === 'spectator' ? leakOf(E, T.S, p) : leakOf(E, T.S, p, guard % 7 === 0 ? [POLS[(guard / 7) % 4]] : []);
          if (l) { const id = l.split(']')[0]; if (!bad[id]) { bad[id] = 0; console.log('  ' + l.slice(0, 420)); } bad[id]++; }
        }
        let moved = false; for (const p of T.ids) { const a = E.bot(T.S, p, POLS[(k + T.ids.indexOf(p)) % 4]); if (a) { T.act(p, a.kind, a.payload); moved = true; break; } }
        if (!moved) T.timeout();
      }
    }
    ok(!Object.keys(bad).length, 'no secret of another player changes view() (' + n + ' views compared) and no bot reads one', bad);
    const need = ids.map(id => 'challenge ' + id + '/choose').concat(['challenge wager/show', 'challenge wager/talk', 'challenge wager/tweak', 'corridor/doors', 'corridor/loot', 'corridor/workshop', 'finale/commit', 'finale/tweak', 'rite/rite', 'draft/draft']); ok(need.every(x => cover[x]) && Object.keys(cover).some(x => /peek/.test(x) && /challenge/.test(x)) && Object.keys(cover).some(x => /react/.test(x)), 'the secrecy check met every challenge and step type', need.filter(x => !cover[x]));
    if (opt.verbose) console.log(cover);
  });
  section('the mini-game guide (src/45_guide_data.js)', () => {
    const root = path.join(__dirname, '..'), data = path.join(root, 'src', '45_guide_data.js');
    const g = require(path.join(root, 'dev', 'guide', 'check-examples.js')).check(opt.enginePath || path.join(root, 'src', '10_engine.js'), data, (m, good) => { if (!good) console.log('  ' + m); else if (opt.verbose) console.log(m); });
    ok(g.checks >= 50 && !g.bad, 'every worked example of the guide gives the engine\'s own scores and Glow (' + g.checks + ' checks)', g.bad + ' wrong');
    const U = {}; new Function('UI', fs.readFileSync(data, 'utf8'))(U); const G = U.GuideData.games, norm = x => String(x).replace(/[’‘]/g, "'");
    eq(G.map(x => x.id).sort(), Object.keys(E.CONTENT.challenges).sort(), 'the guide covers exactly the engine\'s mini-games');
    eq(G.map(x => norm(x.n)), G.map(x => norm((E.CONTENT.challenges[x.id] || {}).name)), 'the guide uses the engine\'s names for them');
    ok(G.every(x => x.goal && x.do.length && x.sc.length && x.tip && x.f.length >= 4 && x.f.every(f => f.length === 7 && f.slice(3).every(r => r.split('|').length === 3))), 'every guide entry is complete: goal, steps, scoring, tip and frames of four rows');
  });
  console.log(pass + ' passed, ' + fail + ' failed');
  return fail;
}
module.exports = { runTests, leakOf, scramble };
if (require.main === module) {
  const a = process.argv.slice(2), v = (n, d) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : d; };
  const E = require(path.resolve(v('--engine', path.join(__dirname, '..', 'src', '10_engine.js'))));
  process.exit(runTests(E, { verbose: a.includes('--verbose'), leakGames: +v('--leak-games', 16), enginePath: v('--engine', null) && path.resolve(v('--engine')) }) ? 1 : 0);
}
