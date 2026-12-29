/* fast-forward: play a whole evening with bots in Node and hand the action log to the browser */
const path = require('path');
const E = require('../../src/10_engine.js');
const NAMES = ['Ava', 'Ben', 'Cleo', 'Dev', 'Esme', 'Finn'], AV = ['fox+beret', 'owl+wizard', 'cat+none', 'toad+none', 'hare+none', 'moth+none'];
function rnd(seed) { let a = seed >>> 0 || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/** o: {n, seed, start:{…}, stop(state, engine) → bool, policy, names} → {room, rows, state, pids} */
function gen(o) {
  const R = rnd(o.seed || 1), room = { id: 'loc-gen' + (o.seed || 1) + '-' + Math.floor(Math.random() * 1e9), code: o.code || 'TEST', seed: Math.floor(R() * 9e15) }; let S = E.lobby({ code: room.code, seed: room.seed, room: room.id }), t = 1e12, seq = 0; const rows = [];
  const pids = Array.from({ length: o.n }, (_, i) => 'player-' + (i + 1) + '-gen'), names = o.names || NAMES;
  const act = (p, kind, payload) => { const a = { seq: ++seq, player: p, kind, payload: Object.assign({}, payload, { _n: 'g' + seq }), entropy: Math.floor(R() * 9007199254740991), at: t }; const pl = Object.assign({}, a.payload); delete pl._n; const N = E.apply(S, Object.assign({}, a, { payload: pl })); if (N.lastError && N.lastError.seq === seq) { console.error('gen error', JSON.stringify(N.lastError)); } S = N; rows.push({ room_id: room.id, seq, player_id: p, kind, payload: a.payload, entropy: a.entropy, at: t }); };
  pids.forEach((p, i) => { act(p, 'join', { name: names[i], avatar: AV[i] }); t += 900; });
  act(pids[0], 'start', { options: Object.assign({ length: 'short', pace: 'normal' }, o.start || {}) });
  const pol = p => typeof o.policy === 'function' ? o.policy(p, S) : Array.isArray(o.policy) ? o.policy[pids.indexOf(p) % o.policy.length] : o.policy || 'balanced';
  let guard = 0;
  while (guard++ < 6000) {
    if (o.stop && o.stop(S, E)) break; if (S.phase === 'over') break; if (!S.step) break;
    const p = S.step.who.find(x => !S.step.done[x]); if (!p) break; t = Math.max(t + 400, S.step.opensAt + 900);
    if (o.before && o.before(S, E, act)) continue;
    const a = (o.act && o.act(S, p, E)) || E.bot(S, p, pol(p)); if (!a) break; act(p, a.kind, a.payload);
  }
  return { room, rows, state: S, pids, last: t };
}
/** rows as the local server stores them, shifted so that the last action happened `ago` ms before now */
function rowsFor(G, ago) { const d = Date.now() - (ago || 0) - G.last; return G.rows.map(r => { const x = Object.assign({}, r, { created_at: new Date(r.at + d).toISOString() }); delete x.at; return x; }); }
module.exports = { gen, rowsFor, E, NAMES };
if (require.main === module) {
  const out = []; for (const n of [2, 4, 6]) for (const v of Object.keys(E.CONTENT.villains)) { const G = gen({ n, seed: 7, start: { villain: v } }); const r = G.state.g.result, f = G.state.g.fin; out.push([n, v, G.state.g.villain, G.rows.length, f.fallen, f.log.map(x => x.heartAfter).join('/'), f.heartMax, r.standings.map(s => s.glow).join(','), JSON.stringify(r.rolloff)].join(' ')); }
  console.log(out.join('\n'));
}
