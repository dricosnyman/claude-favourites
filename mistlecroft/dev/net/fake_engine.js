/* FAKE ENGINE for NET tests only (scratchpad). Injected after the main script: Object.assign(Engine, Fake).
   Game: lobby -> N rounds. Each round: a SECRET step (everyone picks 1..3 at once, hidden until all are in
   or the deadline passes; a die is rolled from entropy) then a TURN step (the round's player adds 1 or 2).
   Pure and deterministic: no Date.now, no Math.random. 'tap' is deliberately non-idempotent (dup test). */
(function () {
  const SECRET_MS = 5000, TURN_MS = 4000;
  const clone = s => JSON.parse(JSON.stringify(s));
  function rng(seed) { let a = (Number(seed) % 4294967296) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const strHash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const isP = (s, id) => s.players.some(p => p.id === id);
  function beginSecret(s, at) { s.stepKind = 'secret'; s.step++; s.picks = {}; s.deadline = at + SECRET_MS; }
  function beginTurn(s, at) { s.stepKind = 'turn'; s.step++; s.turnPlayer = s.players[(s.round - 1) % s.players.length].id; s.deadline = at + TURN_MS; }
  function resolveSecret(s, a, timedOut) {
    const r = rng(a.entropy), die = 1 + Math.floor(r() * 6);
    let best = 0, bestId = null, tie = false;
    for (const p of s.players) { const n = s.picks[p.id] || 0; s.count += n; if (n > best) { best = n; bestId = p.id; tie = false; } else if (n === best) tie = true; }
    if (bestId && !tie) s.players.find(p => p.id === bestId).score += best;
    if (die === 6) s.players.forEach(p => { p.score += 1; });
    s.dice.push(die);
    s.history.push({ round: s.round, picks: clone(s.picks), die, timedOut: !!timedOut, by: a.player, at: a.at });
    beginTurn(s, a.at);
  }
  function resolveTurn(s, a, n, timedOut) {
    s.players.find(p => p.id === s.turnPlayer).score += n; s.count += n;
    s.history.push({ round: s.round, turn: s.turnPlayer, n, timedOut: !!timedOut, at: a.at });
    s.round++;
    if (s.round > s.rounds) {
      s.phase = 'over'; s.stepKind = null; s.deadline = null;
      let w = s.players[0]; for (const p of s.players) if (p.score > w.score) w = p;
      s.winner = w.id;
    } else beginSecret(s, a.at);
  }
  const Fake = {
    CONTENT: { fake: true },
    lobby(opts) { return { phase: 'lobby', players: [], host: null, seed: (opts && opts.seed) || 0, rounds: 12, round: 0, step: 0, stepKind: null, deadline: null, turnPlayer: null, picks: {}, count: 0, dice: [], taps: {}, history: [], winner: null, lastError: null }; },
    apply(s0, a0) {
      const err = msg => { const r = clone(s0); r.lastError = { player: a0.player, kind: a0.kind, seq: a0.seq, msg }; return r; };
      let a = a0;
      if (a0.kind === 'bot') {
        const f = a0.payload && a0.payload.for, inner = a0.payload && a0.payload.action;
        if (!f || !inner || !isP(s0, f)) return err('bad bot');
        a = { seq: a0.seq, player: f, kind: inner.kind, payload: inner.payload || {}, entropy: a0.entropy, at: a0.at };
      }
      const s = clone(s0); s.lastError = null;
      const P = a.payload || {};
      switch (a.kind) {
        case 'join':
          if (s.phase !== 'lobby') return err('already started');
          if (isP(s, a.player)) return err('already in');
          if (s.players.length >= 6) return err('full');
          s.players.push({ id: a.player, name: String(P.name || '?').slice(0, 24), score: 0 });
          if (!s.host) s.host = a.player;
          return s;
        case 'leave':
          if (s.phase !== 'lobby' || !isP(s, a.player)) return err('cannot leave now');
          s.players = s.players.filter(p => p.id !== a.player);
          if (s.host === a.player) s.host = s.players.length ? s.players[0].id : null;
          return s;
        case 'start':
          if (s.phase !== 'lobby' || a.player !== s.host || s.players.length < 2) return err('cannot start');
          s.phase = 'play'; s.round = 1;
          if (P.options && P.options.rounds) s.rounds = Math.max(1, Math.min(60, P.options.rounds | 0));
          beginSecret(s, a.at);
          return s;
        case 'pick': {
          const n = P.n | 0;
          if (s.phase !== 'play' || s.stepKind !== 'secret' || !isP(s, a.player) || s.picks[a.player] != null || n < 1 || n > 3) return err('cannot pick');
          s.picks[a.player] = n;
          if (s.players.every(p => s.picks[p.id] != null)) resolveSecret(s, a, false);
          return s;
        }
        case 'add': {
          const n = P.n | 0;
          if (s.phase !== 'play' || s.stepKind !== 'turn' || s.turnPlayer !== a.player || n < 1 || n > 2) return err('cannot add');
          resolveTurn(s, a, n, false);
          return s;
        }
        case 'tap':
          if (!isP(s, a.player)) return err('not a player');
          s.taps[a.player] = (s.taps[a.player] || 0) + 1;
          return s;
        case 'timeout':
          if (s.phase !== 'play' || P.step !== s.step || s.deadline == null || a.at < s.deadline) return err('stale timeout');
          if (s.stepKind === 'secret') { for (const p of s.players) if (s.picks[p.id] == null) s.picks[p.id] = 1; resolveSecret(s, a, true); }
          else resolveTurn(s, a, 1, true);
          return s;
        default: return err('unknown action');
      }
    },
    view(s, pid) {
      const v = clone(s);
      if (v.stepKind === 'secret') for (const k in v.picks) if (k !== pid) v.picks[k] = '?';
      v.choices = Fake.legal(s, pid);
      return v;
    },
    legal(s, pid) {
      if (s.phase === 'lobby') return s.host === pid && s.players.length >= 2 ? [{ kind: 'start', payload: {} }] : [];
      if (s.phase !== 'play' || !isP(s, pid)) return [];
      if (s.stepKind === 'secret' && s.picks[pid] == null) return [1, 2, 3].map(n => ({ kind: 'pick', payload: { n } }));
      if (s.stepKind === 'turn' && s.turnPlayer === pid) return [1, 2].map(n => ({ kind: 'add', payload: { n } }));
      return [];
    },
    deadline(s) { return s.phase === 'play' ? s.deadline : null; },
    timeout(s, now) { return s.phase === 'play' && s.deadline != null && now >= s.deadline ? { kind: 'timeout', payload: { step: s.step } } : null; },
    bot(s, pid) {
      if (s.phase !== 'play' || !isP(s, pid)) return null;
      if (s.stepKind === 'secret' && s.picks[pid] == null) return { kind: 'pick', payload: { n: 1 + strHash(pid + ':' + s.step) % 3 } };
      if (s.stepKind === 'turn' && s.turnPlayer === pid) return { kind: 'add', payload: { n: 1 + s.step % 2 } };
      return null;
    },
    log(s) { return s.history; }
  };
  Object.assign(Engine, Fake);
})();
