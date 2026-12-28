const E = require('/home/user/claude-favourites/mistlecroft/src/10_engine.js');
for (const id of ['pantry', 'market', 'mirrors', 'beast', 'tug', 'cauldron', 'warding', 'rune', 'spire', 'wager']) {
  let S = E.lobby({ code: 'TEST', seed: 7 }); let n = 0, t = 1e12; const act = (p, kind, payload) => { n++; t += 1000; const a = { seq: (S.seq || 0) + 1, player: p, kind, payload: payload || {}, at: t, entropy: n * 7919 }; S = E.apply(S, a) || S; };
  try {
    act('a', 'join', { name: 'Ava', avatar: 'fox+none' }); act('b', 'join', { name: 'Ben', avatar: 'owl+none' }); act('c', 'join', { name: 'Cleo', avatar: 'cat+none' });
    act('a', 'start', { options: { timetable: [id], challenges: 1 } }); let seen = 0;
    for (let k = 0; k < 400 && S.phase !== 'over'; k++) {
      let did = false; for (const p of ['a', 'b', 'c']) { const x = E.bot(S, p, 'default'); if (x) { act(p, x.kind, x.payload); did = true; break; } } if (!did) { t += 60000; const to = E.timeout(S, t); if (to) S = E.apply(S, to); }
      const v = E.view(S, 'a'); if (v.ch && v.step && v.step.type === 'choose' && v.ch.round >= 2) { console.log(id, 'r' + v.ch.round, JSON.stringify(v.ch.data).slice(0, 700)); break; }
    }
  } catch (e) { console.log(id, 'ERR', e.message); }
}
