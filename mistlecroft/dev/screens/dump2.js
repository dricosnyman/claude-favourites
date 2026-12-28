const E = require('/home/user/claude-favourites/mistlecroft/src/10_engine.js');
let S = E.lobby({ code: 'TEST', seed: 7 }); let n = 0, t = 1e12; const act = (p, kind, payload) => { n++; t += 1000; S = E.apply(S, { seq: (S.seq || 0) + 1, player: p, kind, payload: payload || {}, at: t, entropy: n * 7919 }) || S; };
for (const [p, m] of [['a', 'Ava'], ['b', 'Ben'], ['c', 'Cleo']]) act(p, 'join', { name: m, avatar: 'fox+none' });
act('a', 'start', { options: { timetable: ['duel'], challenges: 1 } }); let fin = 0;
for (let k = 0; k < 600 && S.phase !== 'over'; k++) {
  let did = false; for (const p of ['a', 'b', 'c']) { const x = E.bot(S, p, 'default'); if (x) { act(p, x.kind, x.payload); did = true; break; } } if (!did) { t += 60000; const to = E.timeout(S, t); if (to) S = E.apply(S, to); }
  if (S.phase === 'finale' && fin < 3 && S.step.type === 'tweak') { fin++; const v = E.view(S, 'a'); console.log('FIN', JSON.stringify(v.fin).slice(0, 1500)); }
}
for (const e of S.log.filter(e => ['finale', 'toll', 'commit', 'moon-roll', 'strike', 'over', 'end', 'cup', 'ambition', 'result'].includes(e.t) || S.phase === 'over' && e.seq === S.seq).slice(0, 40)) console.log(e.t, JSON.stringify(e).slice(0, 420));
const v = E.view(S, 'a'); console.log('RESULT', JSON.stringify(v.result).slice(0, 1800));
