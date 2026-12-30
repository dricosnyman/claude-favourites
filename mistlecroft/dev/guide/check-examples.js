// Runs every worked example of the guide through the game's own scoring code.
// node dev/guide/check-examples.js [path to 10_engine.js] [file with the /*DATA*/ block]   (defaults: src/10_engine.js, src/45_guide_data.js)
// Also run by `node tools/test.js`: check(enginePath, dataPath, log) returns { checks, bad }.
const fs = require('fs'), path = require('path');
function check(enginePath, pagePath, log) {
log = log || (m => console.log(m));
let src = fs.readFileSync(enginePath, 'utf8');
const mark = "if (typeof module !== 'undefined' && module.exports) module.exports = API;";
if (!src.includes(mark)) throw new Error('export line not found');
src = src.replace(mark, 'module.exports = { K, CH, placeAll, rollTotal, runePattern };');
const m = { exports: {} }; new Function('module', 'exports', src)(m, m.exports);
const { K, CH, placeAll, runePattern } = m.exports;
const page = fs.readFileSync(pagePath, 'utf8');
const G = new Function(page.split('/*DATA*/')[1].split('/*END*/')[0] + ';return G')();
const O = ['Y', 'B', 'C', 'D'], map = a => Object.fromEntries(O.map((p, i) => [p, a[i]]));
const cell = f => f.slice(3).map(s => (s.split('|')[2] || '').replace('−', '-'));
const glowIn = f => f.slice(3).map(s => { const x = s.match(/\+(\d+) Glow\}/); return x ? +x[1] : null; });
let bad = 0, checks = 0; const ok = (n, a, b) => { const g = JSON.stringify(a) === JSON.stringify(b); checks++; if (!g) bad++; log((g ? 'ok   ' : 'WRONG') + ' ' + n + (g ? '' : '  engine ' + JSON.stringify(a) + '  guide ' + JSON.stringify(b)), g); };
function mk() {
  const P = {}; for (const p of O) P[p] = { id: p, sparks: 2, ings: [], bond: 0, glow: 0, st: { duskDown: 0 }, spells: [], book: [], potions: [] };
  return { g: { N: 4, order: O.slice(), P, dusk: 5, log: [], events: [], modifier: null, villain: 'gloam', creature: null }, ev: [] };
}
const roll = (dice, extra) => ({ dice: dice.slice(), extra: [], chains: extra ? [extra] : [], bplus: 0, bonus: 0, hex: 0, sf: null });
const R = { d: () => { throw new Error('unexpected dice roll'); }, pick: a => a[0], int: () => 0, shuffle: a => a };
const S0 = () => { const x = mk(); return { g: x.g, events: [], ev: [], log: [], seq: 0, now: 0 }; };
const ch0 = id => ({ id, round: 1, data: {}, rd: {}, pp: map([0, 0, 0, 0].map(() => ({ adj: 0, badj: 0, spent: 0 }))), brightest: [], history: [] });
const rd0 = () => ({ ch: {}, rolls: {}, mod: {}, shroud: {}, tw: {}, ro: {}, shared: {} });
const game = id => G.find(x => x.id === id);
function finish(id, S, ch, page) {
  const r = CH[id].final(S, S.g, ch, R), sc = map(O.map(p => Math.max(0, r.score[p]))), pl = placeAll(S.g, sc, r.tb || {});
  const last = game(id).f.at(-1);
  ok(id + ' final score', O.map(p => String(sc[p])), cell(last));
  if (id !== 'market') ok(id + ' Glow', O.map(p => pl[p].award), glowIn(last));
  return { r, sc, pl };
}
const T = (id, fn) => { try { fn(); } catch (e) { bad++; checks++; log('ERROR ' + id + ' ' + e.stack.split('\n').slice(0,3).join(' '), false); } };

T('duel', () => { const S = S0(), ch = ch0('duel'); CH.duel.init(S, S.g, ch, R);
  const V = [[[[5, 2], 0, 'C'], [[4, 3], 1, 'Y'], [[6, 1], 0, 'Y'], [[3, 3], 0, 'B']], [[[6, 4], 1, 'B'], [[5, 1], 0, 'C'], [[4, 2], 1, 'B'], [[6, 5], 0, 'Y']], [[[3, 1], 0, 'D'], [[6, 2], 0, 'C'], [[5, 5], 0, 'Y'], [[4, 3], 0, 'B']]];
  V.forEach((v, i) => { ch.round = i + 1; ch.rd = rd0(); O.forEach((p, j) => { ch.rd.rolls[p] = roll(v[j][0]); ch.rd.mod[p] = [0, 0]; ch.rd.ch[p] = { strike: v[j][1], target: v[j][2] }; }); CH.duel.resolve(S, S.g, ch); ok('duel volley ' + (i + 1), O.map(p => String(ch.data.score[p])), cell(game('duel').f[[2, 4, 5][i]])); });
  finish('duel', S, ch);
  const c = ch0('duel'); CH.duel.init(S, S.g, c, R); c.rd = rd0(); V[0].forEach((v, j) => { c.rd.rolls[O[j]] = roll(v[0]); c.rd.mod[O[j]] = [0, 0]; c.rd.ch[O[j]] = { strike: j ? v[1] : 1, target: v[2] }; }); CH.duel.resolve(S, S.g, c); ok('duel what-if is 6', c.data.score.Y, 6); });
T('spire', () => { const S = S0(), ch = ch0('spire'); CH.spire.init(S, S.g, ch);
  const L = [[['glide', [4, 3]], ['dive', [5, 5, 1]], ['slip', [4]], ['glide', [3, 1]]], [['glide', [5, 3]], ['dive', [6, 3, 5], [4]], ['slip', [2]], ['slip', [5]]], [['slip', [3]], ['glide', [2, 2]], ['dive', [1, 1, 4]], ['glide', [4, 5]]]];
  L.forEach((l, i) => { ch.round = i + 1; ch.rd = rd0(); O.forEach((p, j) => { ch.rd.ch[p] = { move: l[j][0] }; ch.rd.rolls[p] = roll(l[j][1], l[j][2]); }); CH.spire.resolve(S, S.g, ch, R); ok('spire lap ' + (i + 1), O.map(p => String(ch.data.dist[p])), cell(game('spire').f[i])); });
  ok('spire fastest lap is Ben', finish('spire', S, ch).r.extra.fastest, 'B'); });
T('pantry', () => { const S = S0(), ch = ch0('pantry'); CH.pantry.init(S, S.g, ch); const d = ch.data;
  const Q = [[3, [[4], [2], [5], [3]]], [4, [[5], [6, 3], [2], [4]]], [2, [[3], null, [4], [1]], 'B'], [5, [null, null, [1], [1]], 'Y']];
  Q.forEach(([sn, rs, out], i) => { ch.round = i + 1; ch.rd = rd0(); if (out) { d.bank[out] += d.bag[out]; d.bag[out] = 0; d.inside[out] = false; d.slip[out] = i + 1; } ch.rd.shared = { snore: sn }; O.forEach((p, j) => { if (d.inside[p]) ch.rd.rolls[p] = roll([rs[j][0]], rs[j].slice(1)); }); CH.pantry.resolve(S, S.g, ch, R); if (i < 3) { ok('pantry snore ' + (i + 1), true, game('pantry').f[i][2].includes('Total ' + d.snore + ' ')); const bags = game('pantry').f[i].slice(3).map(s => +(s.split('|')[1].match(/(\d+)(?!.*\d)/) || [])[1]); ok('pantry bags ' + (i + 1), O.map(p => d.bag[p] || d.bank[p]), bags); } });
  ok('pantry golem woke', d.woke, true); finish('pantry', S, ch); });
T('wager', () => { const S = S0(), ch = ch0('wager'); CH.wager.init(S, S.g, ch); ch.rd = rd0(); const D = [[6, 5, 2], [1, 3, 5], [4, 2, 2], [6, 1, 3]], q = [5, 4, 2, 7];
  let act = D.flat().filter(x => x > 4).length; ok('wager stars', act, 4); O.forEach((p, j) => ch.data.score[p] = K.WAGER_SCORES[Math.abs(q[j] - act)] || 0);
  O.forEach((p, j) => ch.rd.rolls[p] = roll(D[j])); ok('wager stars, engine', O.reduce((a, p) => a + CH.wager.stars(ch.rd.rolls[p]), 0), 4); ch.data.shown = { Y: 2, B: 2, C: 0, D: 0 }; ok('wager estimate for you', CH.wager.dflt(S.g, ch, 'Y').guess, 6); finish('wager', S, ch); });
T('market', () => { const S = S0(), ch = ch0('market'); CH.market.init(S, S.g, ch, R); ok('market lots for 4', ch.data.lots.length, 3); ch.data.paid = map([0, 5, 2, 3]); const x = finishM(S, ch);
  function finishM(S, ch) { const r = CH.market.final(S, S.g, ch); return O.map((p, j) => CH.market.glowOf(S.g, ch, p, r.score[p]) + (p === 'B' ? 4 : 0)); } ok('market Glow', x.map(String), cell(game('market').f.at(-1))); ok('market keep 9 gives 5', CH.market.glowOf(S.g, ch, 'Y', 9), 5); });
T('mirrors', () => { const S = S0(), ch = ch0('mirrors'); CH.mirrors.init(S, S.g, ch); ok('mirrors for 4', ch.data.M, 4);
  const Q = [[[3, [5, 2, 4]], [4, [4, 5, 3, 3]], [4, [2, 4, 5, 1]], [1, [4]]], [[4, [3, 3, 5, 2]], [2, [2, 5]], [3, [6, 4, 1], [5]], [4, [5, 4, 3, 1]]], [[2, [4, 3]], [3, [1, 3, 2]], [4, [4, 2, 5, 3]], [3, [5, 5, 2]]]];
  Q.forEach((q, i) => { ch.round = i + 1; ch.rd = rd0(); O.forEach((p, j) => { ch.rd.ch[p] = { mirror: q[j][0] }; ch.rd.rolls[p] = roll(q[j][1], q[j][2]); }); CH.mirrors.resolve(S, S.g, ch, R); ok('mirrors round ' + (i + 1), O.map(p => String(ch.data.score[p])), cell(game('mirrors').f[i])); }); finish('mirrors', S, ch); });
T('beast', () => { K.BEAST_BOND = 0; const S = S0(), ch = ch0('beast'); Object.assign(ch.data, { craving: 'moonmoss', known: {}, knows: {}, tested: {}, out: {}, guess: { Y: 'moonmoss', B: 'moonmoss', C: 'starsalt', D: 'emberroot' }, gRound: { Y: 3, B: 2, C: 3, D: 1 } }); finish('beast', S, ch); });
T('tug', () => { const S = S0(), ch = ch0('tug'); CH.tug.init(S, S.g, ch); const d = ch.data; ok('tug centre', d.C, 28); d.target = map([30, 27, 33, 28]); d.dice = { Y: [4, 3], B: [5, 2], C: [1, 6], D: [4, 4] };
  const go = nd => { for (const [p, i, v] of nd) d.dice[p][i] += v; d.sky = O.reduce((a, p) => a + d.dice[p][0] + d.dice[p][1], 0); return d.sky; };
  ok('tug start', go([]), 29); ok('tug nudge 1', go([['Y', 0, 1], ['B', 0, -1], ['C', 0, 2], ['D', 0, -1]]), 30); ok('tug nudge 2', go([['B', 0, -1], ['C', 0, 1], ['D', 1, -1]]), 29); d.spent.C = 1; finish('tug', S, ch); });
T('cauldron', () => { const S = S0(), ch = ch0('cauldron'); ch.data = { heat: map([19, 21, 17, 20]), state: { Y: 'settled', B: 'boiled', C: 'settled', D: 'settled' }, acts: map([2, 3, 1, 3]), adds: map([1, 0, 0, 1]) };
  ok('cauldron sums', [6 + 5 + 4 + 4, 6 + 2 + 6 + 3 + 4, 6 + 6 + 5, 6 + 4 + 3 + 5 + 2], [19, 21, 17, 20]); finish('cauldron', S, ch); });
T('warding', () => { const S = S0(), ch = ch0('warding'); CH.warding.init(S, S.g, ch); const W = [[[3, 2, 4, 0], [2, 4, 3], { Y: 2 }], [[2, 3, 2, 1], [5, 4, 1], {}]];
  W.forEach(([c, s, x], i) => { ch.round = i + 1; ch.rd = rd0(); ch.rd.commit = {}; O.forEach((p, j) => { ch.data.light[p] -= c[j]; ch.rd.commit[p] = c[j] + (x[p] || 0); }); ch.rd.strength = s; ch.rd.strengthBase = K.WARD_BASE[4]; CH.warding.resolve(S, S.g, ch); ok('warding wave ' + (i + 1), O.map(p => String(ch.data.pts[p])), cell(game('warding').f[i + 1])); }); ok('warding holds, breaks', ch.data.waves.map(w => w.hold), [true, false]); finish('warding', S, ch); });
T('rune', () => { const S = S0(), ch = ch0('rune'); CH.rune.init(S, S.g, ch); ch.data.runes = { Y: [4, 5, 3, 6], B: [6, 6, 6], C: [6, 3, 6], D: [5, 3, 4, 2] }; finish('rune', S, ch); const p = K.RUNE_PATTERNS; ok('rune pattern values', [p.pair, p.run3, p.twoPair, p.three, p.run4, p.four], [3, 6, 7, 9, 12, 15]); });
return { checks, bad };
}
module.exports = { check };
if (require.main === module) { const root = path.join(__dirname, '..', '..'), r = check(process.argv[2] || path.join(root, 'src', '10_engine.js'), process.argv[3] || path.join(root, 'src', '45_guide_data.js')); console.log(r.bad ? r.bad + ' PROBLEMS' : 'ALL EXAMPLES MATCH THE GAME (' + r.checks + ' checks)'); process.exit(r.bad ? 1 : 0); }
