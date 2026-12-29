/* =====================================================================
   MISTLECROFT — NET (NET builder). Backends (Supabase | Local), the ordered
   action log with full replay, identity + rejoin, presence, the referee
   (timeouts + ghost bots) and reconnect. Contract: ARCH.md "Net API".

   Public (ARCH):  Net.init  createRoom  joinRoom  leave  send  on  state  me  online
   Additions:      Net.off  now()  status  room  roomId  seed  seq  log  invite  backend
                   ghosts  referee  seats()  seated()  view()  lastRoom()  rejoin()
                   practice  seatBots(list)
                   watch(code)  shareUrl()  hash()  debug()  config
   Events:         'state' (state, {actions, replay, seq})   'presence' (online, {ghosts, referee})
                   'error' ({message, code, ...})              'status' ('idle'|'connecting'|'live'|'reconnecting'|'offline')
   ===================================================================== */
(function () {
  const SB_URL = 'https://dczcuklexllvrnoniecw.supabase.co';
  const SB_KEY = 'sb_publishable_kekfXNNv1D5tga_C1L8uCA_L_s2WvRj';
  const RT_URL = SB_URL.replace(/^http/, 'ws') + '/realtime/v1';

  /* tunables (Net.config; tests may change them before joining) */
  const CFG = {
    botAfter: 20000,     // a seated player offline this long becomes a "ghost" the referee plays for
    idleAfter: 10000,    // a connected player who missed the last timer and has not touched the screen since: the ghost waits this long per choice
    idleHidden: 3000,    // the same, when that phone's screen is off or the game is in the background
    grace: 700,          // the referee waits this long past a deadline before posting `timeout`
    backupStep: 3500,    // each backup referee (2nd, 3rd... online seat) waits this much longer
    gapWait: 300,        // wait for a missing seq this long before fetching it
    idleResync: 9000,    // with no traffic for this long, fetch anyway (catches silently dropped events)
    pollEvery: 2500,     // fetch this often while realtime is down
    sendGiveUp: 30000,   // a player's send is abandoned (and reported) after this long
    sysGiveUp: 6000,     // a referee post is abandoned after this long (it will be re-evaluated)
    httpTimeout: 12000,  // per HTTP request
    hbEvery: 8000,       // presence heartbeat (re-track); local backend: 2000
    staleAfter: 22000,   // a player not heard from this long is offline even if the server still lists them
                         // (Supabase alone notices an abrupt network loss only after ~65 s); local: 7000
    wakeRestart: 30000,  // hidden longer than this: rebuild the realtime socket on return
    maxPayload: 15000    // bytes; the server rejects bigger payloads
  };

  const Q = (() => { try { return new URLSearchParams(location.search); } catch (e) { return new URLSearchParams(''); } })();
  const DEBUG = /^(1|true|yes|net|all)$/i.test(Q.get('debug') || '');
  /* ?practice=1: a game against bots on this phone alone. Local backend, no timeouts; every seat whose id starts with "bot-" is
     online and played by Engine.bot, sent as that player. The setup screen and the tips are in 44_practice.js. */
  const PRACTICE = Q.get('practice') === '1', isBot = pid => PRACTICE && /^bot-/.test(pid);
  const dlog = DEBUG ? (...a) => console.log('%c[net ' + new Date().toISOString().slice(11, 23) + ']', 'color:#d4a73c', ...a) : () => {};
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const hidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';
  const navOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

  /* ---------- small helpers ---------- */
  const rbytes = n => { const a = new Uint8Array(n); try { crypto.getRandomValues(a); } catch (e) { for (let i = 0; i < n; i++) a[i] = Math.random() * 256 | 0; } return a; };
  const rid = n => Array.from(rbytes(n), b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
  const rand53 = () => { const b = rbytes(7); let v = b[0] & 0x1f; for (let i = 1; i < 7; i++) v = v * 256 + b[i]; return v; };
  const jclone = v => v === undefined ? null : JSON.parse(JSON.stringify(v));
  const setEq = (a, b) => { if (a.size !== b.size) return false; for (const x of a) if (!b.has(x)) return false; return true; };
  const normCode = c => { const s = String(c == null ? '' : c).toUpperCase().replace(/[^A-Z0-9]/g, ''); return s.length === 4 ? s : null; };

  /* Canonical key order = Postgres jsonb order (shorter keys first, then bytewise). Every action,
     whatever its source (REST, realtime, own echo, local), is normalised so all phones hand the
     engine byte-identical objects. */
  const ENC = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
  const ASCII = /^[\x00-\x7f]*$/;
  function keyCmp(a, b) {
    if (ASCII.test(a) && ASCII.test(b)) return a.length - b.length || (a < b ? -1 : a > b ? 1 : 0);
    const x = ENC ? ENC.encode(a) : a, y = ENC ? ENC.encode(b) : b;
    if (x.length !== y.length) return x.length - y.length;
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return (ENC ? x[i] - y[i] : (x[i] < y[i] ? -1 : 1));
    return 0;
  }
  function canon(v) {
    if (Array.isArray(v)) return v.map(canon);
    if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v).sort(keyCmp)) o[k] = canon(v[k]); return o; }
    return v;
  }
  /* timestamptz -> ms, identical for every textual variant of the same instant (REST/realtime differ) */
  function parseTs(s) {
    if (typeof s === 'number') return s;
    const m = /^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d):(\d\d)(?:\.(\d+))?\s*(Z|[+-]\d\d(?::?\d\d)?)?$/i.exec(String(s || '').trim());
    if (!m) { const t = Date.parse(s); return isNaN(t) ? 0 : t; }
    let t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6], m[7] ? +(m[7] + '00').slice(0, 3) : 0);
    const z = m[8];
    if (z && z.toUpperCase() !== 'Z') { const d = z.replace(':', ''), sg = d[0] === '-' ? -1 : 1; t -= sg * ((+d.slice(1, 3)) * 60 + (d.length >= 5 ? +d.slice(3, 5) : 0)) * 60000; }
    return t;
  }
  /* stable JSON + 64-bit FNV-style hash: Net.hash(state) is identical on every phone iff states match */
  function stableStr(v) {
    if (v === null || typeof v !== 'object') return (typeof v === 'number' && !isFinite(v)) || v === undefined || typeof v === 'function' ? 'null' : JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(stableStr).join(',') + ']';
    const ks = Object.keys(v).filter(k => v[k] !== undefined && typeof v[k] !== 'function').sort();
    return '{' + ks.map(k => JSON.stringify(k) + ':' + stableStr(v[k])).join(',') + '}';
  }
  function hash(v) {
    const s = typeof v === 'string' ? v : stableStr(v);
    let a = 0x811c9dc5, b = 0x9e3779b9 ^ s.length;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 2246822519); b ^= b >>> 15; }
    return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
  }
  function mkErr(message, code, status, retry) { const e = new Error(message || 'Network error'); e.code = code || ''; e.status = status || 0; e.retry = retry; return e; }
  const netErr = m => mkErr(m || 'Network error', '', 0, true);

  /* =====================================================================
     State
     ===================================================================== */
  const S = {
    inited: false, be: null, beName: null,
    room: null, epoch: 0, gen: 0, asMe: null,
    log: [], buf: new Map(), applied: 0, nonces: new Map(), firstJoin: new Map(), dups: 0, unverified: new Map(), verifying: false,
    state: null, synced: false, syncP: null, syncRes: null,
    sub: null, subOk: false, presenceSince: 0, presMeta: new Map(), offSince: new Map(), acted: new Map(), heard: new Map(), hbSeen: new Map(), hbN: 0, lastTrack: 0,
    fetching: null, fetchAgain: false, lastFetch: 0, fetchFails: 0, lastEvent: 0, gapT: null,
    outbox: [], pumping: false, waiters: [],
    clock: null, lb: -Infinity,
    ref: new Map(), need: new Map(), refPosts: 0, hbBase: rid(4), status: 'idle', errors: [], simOffline: false, hiddenAt: 0,
    stats: { ack: [], sends: 0, retries: 0, fetches: 0, resubs: 0 }, joining: null
  };
  S.clock = (() => { const c = Store.get('net.clock', null); return c && isFinite(c.off) && Date.now() - (c.t || 0) < 864e5 ? { off: c.off, unc: c.unc + 50, t: c.t, n: 0 } : { off: 0, unc: 1e9, t: 0, n: 0 }; })();

  /* ---------- events ---------- */
  const H = {};
  function on(ev, cb) { (H[ev] = H[ev] || []).push(cb); return () => off(ev, cb); }
  function off(ev, cb) { if (H[ev]) H[ev] = H[ev].filter(f => f !== cb); }
  function emit(ev, a, b) {
    (H[ev] || []).slice().forEach(f => { try { f(a, b); } catch (e) { console.error('Net ' + ev + ' handler', e); } });
    try { Bus.emit('net:' + ev, a); } catch (e) {}
  }
  function report(message, extra) {
    const e = Object.assign({ message: String(message), at: Date.now() }, extra || {});
    S.errors.push(e); if (S.errors.length > 40) S.errors.shift();
    dlog('ERROR', e.message, e);
    emit('error', e);
  }
  function setStatus(s) { if (S.status === s) return; S.status = s; Net.status = s; dlog('status', s); emit('status', s); }
  function isOffline() { return S.simOffline || (navOffline() && !PRACTICE); }
  function recomputeStatus() {
    if (!S.room) return setStatus('idle');
    if (isOffline()) return setStatus('offline');
    if (!S.synced || (!S.subOk && Date.now() - S.openedAt < 8000 && !S.everSub)) return setStatus('connecting');
    setStatus(S.subOk ? 'live' : 'reconnecting');
  }

  /* ---------- clock: server time = Date.now() + off ---------- */
  function clockSample(at, t0, t1) {
    if (!at || PRACTICE) return;                                // this phone is the server, and its samples must not reach real games
    const unc = Math.max(1, (t1 - t0) / 2), off = at - (t0 + t1) / 2, c = S.clock;
    const aged = c.unc + (Date.now() - (c.t || 0)) / 2000;    // trust in an old sample decays (0.5 ms/s)
    if (unc <= aged || c.n < 1) { c.off = off; c.unc = unc; c.t = Date.now(); }
    c.n++;
    if (c.off < S.lb) c.off = S.lb;
    Store.set('net.clock', { off: c.off, unc: c.unc, t: c.t });
  }
  function clockLowerBound(at, recv) {           // a live event cannot be stamped after we received it
    if (PRACTICE) return;
    const lb = at - recv; if (lb > S.lb) S.lb = lb;
    if (S.clock.off < S.lb - 5) { S.clock.off = S.lb; }
  }
  const serverNow = () => Date.now() + S.clock.off;

  /* ---------- identity (per room code; sessionStorage first so tabs differ, localStorage to survive closing) ---------- */
  const SS = (() => { try { sessionStorage.setItem('mc.__t', '1'); sessionStorage.removeItem('mc.__t'); return sessionStorage; } catch (e) { return null; } })();
  const perTab = () => S.beName === 'local' || Q.has('tab');
  function idGet(code) {
    try { const v = SS && SS.getItem('mc.net.id.' + code); if (v) return v; } catch (e) {}
    if (!perTab()) { const v = Store.get('net.id.' + code, null); if (v) return v; }
    return null;
  }
  function idSet(code, pid) {
    try { if (SS) SS.setItem('mc.net.id.' + code, pid); } catch (e) {}
    if (perTab()) return;
    Store.set('net.id.' + code, pid);
    const idx = (Store.get('net.ids', []) || []).filter(x => x && x.code !== code);
    idx.push({ code, t: Date.now() });
    while (idx.length > 24) { const o = idx.shift(); Store.del('net.id.' + o.code); }
    Store.set('net.ids', idx);
  }
  /* the last room (for "Rejoin"); per tab where identities are per tab */
  const lastGet = () => { if (perTab()) { try { return JSON.parse(SS && SS.getItem('mc.net.last') || 'null'); } catch (e) { return null; } } return Store.get('net.last', null); };
  const lastSet = v => { if (perTab()) { try { if (SS) { if (v) SS.setItem('mc.net.last', JSON.stringify(v)); else SS.removeItem('mc.net.last'); } } catch (e) {} } else if (v) Store.set('net.last', v); else Store.del('net.last'); };
  function remember(code, name) { lastSet({ code, name: name || '', backend: S.beName, at: Date.now() }); }
  function lastRoom() {
    const r = lastGet();
    if (!r || !r.code || Date.now() - (r.at || 0) > 18 * 3600e3) return null;
    if (S.beName && r.backend && r.backend !== S.beName) return null;
    return r;
  }
  function setUrlRoom(code) {
    try {
      const u = new URL(location.href);
      if (code) u.searchParams.set('room', code); else u.searchParams.delete('room');
      if (u.href !== location.href) history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    } catch (e) {}
  }
  function shareUrl(code) {
    code = code || Net.room;
    try {
      const u = new URL(location.href); u.search = ''; u.hash = '';
      if (code) u.searchParams.set('room', code);
      if (S.beName === 'local') u.searchParams.set('local', '1');
      return u.toString();
    } catch (e) { return location.href; }
  }

  /* =====================================================================
     Seats, presence, ghosts
     ===================================================================== */
  function playerIds(st) {
    const P = st && st.players;
    if (Array.isArray(P)) return P.filter(p => !(p && typeof p === 'object' && (p.left === true || p.kicked === true)))
      .map(p => p && typeof p === 'object' ? (p.id != null ? p.id : p.pid != null ? p.pid : p.player) : p).filter(x => typeof x === 'string');
    if (P && typeof P === 'object') return Object.keys(P);
    return [];
  }
  /* seated players in seat order (= order of first join in the log) */
  function seats() {
    const ids = playerIds(S.state), base = ids.length ? ids : Array.from(S.firstJoin.keys());
    const pos = pid => S.firstJoin.has(pid) ? S.firstJoin.get(pid) : 1e12 + base.indexOf(pid);
    return base.slice().sort((a, b) => pos(a) - pos(b));
  }
  /* how long a seated player has been absent: presence-based, but a player who acted recently is alive
     (their own actions beat a lagging presence feed, e.g. right after they rejoin) */
  function offlineFor(pid) {
    if (Net.online.has(pid) || !S.presenceSince) return 0;
    const t = Date.now(), byPresence = t - Math.max(S.offSince.get(pid) || 0, S.presenceSince);
    const lastAct = S.acted.get(pid);
    return lastAct == null ? byPresence : Math.min(byPresence, Math.max(0, serverNow() - lastAct));
  }
  function visOf(pid) {
    if (pid === Net.me) return !hidden();
    const m = S.presMeta.get(pid); return m ? m.vis !== false : true;
  }
  /* RULES §4 Ghost: after a missed timer the ghost plays the seat until the player is back. A touch of the screen
     (tch = the miss it answers, shared through presence) or a move of their own brings them back. */
  function missedOf(pid) { const g = S.state && S.state.g, P = g && g.P && g.P[pid]; return (P && S.state.phase !== 'over' && P.missed) || 0; }
  function idleSeat(pid) {
    const n = missedOf(pid); if (!n) return false;
    return (pid === Net.me ? S.tch : (S.presMeta.get(pid) || {}).tch || 0) !== n;
  }
  function touched() {
    if (!S.room || !Net.me) return;
    const n = missedOf(Net.me); if (!n || S.tch === n) return;
    S.tch = n; retrack(); presenceChanged(false);
  }
  function refInfo() {
    const seat = seats();
    const cand = seat.filter(pid => Net.online.has(pid) && !isBot(pid));
    cand.sort((a, b) => (visOf(b) - visOf(a)) || (seat.indexOf(a) - seat.indexOf(b)));   // awake phones first, then seat order
    return { seat, cand, referee: cand[0] || null, rank: Net.me ? cand.indexOf(Net.me) : -1 };
  }
  /* backends report pid -> {vis, hb}; hb changes with every heartbeat of that phone */
  function onPresence(map) {
    const t = Date.now();
    for (const [pid, m] of map) if (!S.heard.has(pid) || S.hbSeen.get(pid) !== m.hb) { S.hbSeen.set(pid, m.hb); S.heard.set(pid, t); }
    S.presMeta = map;
    refreshOnline();
  }
  function refreshOnline() {
    if (!S.subOk) return;                     // while this phone is disconnected it cannot judge others: keep the last view
    const t = Date.now(), on = new Set();
    for (const pid of S.presMeta.keys()) if (t - (S.heard.get(pid) || 0) < CFG.staleAfter) on.add(pid);
    if (Net.me && S.subOk && !isOffline()) on.add(Net.me);
    if (PRACTICE) for (const pid of seats()) if (isBot(pid)) on.add(pid);
    if (setEq(on, Net.online)) return;
    for (const pid of Net.online) if (!on.has(pid)) S.offSince.set(pid, S.presMeta.has(pid) ? (S.heard.get(pid) || t) : t);  // silent: since last heard
    for (const pid of on) S.offSince.delete(pid);
    Net.online = on;
    dlog('presence', Array.from(on));
    presenceChanged(true);
    scheduleRef();
  }
  function presenceChanged(force) {
    const ri = S.room ? refInfo() : { seat: [], referee: null };
    let g = Net.ghosts;
    if (S.subOk) { g = new Set(); for (const pid of ri.seat) if (pid !== Net.me && (offlineFor(pid) >= CFG.botAfter || idleSeat(pid))) g.add(pid); }
    if (Net.me && S.tch && !missedOf(Net.me)) S.tch = 0;
    const asleep = !!(Net.me && S.room && idleSeat(Net.me));
    const changed = !setEq(g, Net.ghosts) || ri.referee !== Net.referee || asleep !== Net.asleep;
    Net.ghosts = g; Net.referee = ri.referee; Net.asleep = asleep;
    if (changed || force) emit('presence', Net.online, { ghosts: Net.ghosts, referee: Net.referee });
  }
  function retrack() {
    if (!S.sub || !S.room) return;
    if (Net.me) { S.lastTrack = Date.now(); S.sub.track({ vis: !hidden(), hb: S.hbBase + (++S.hbN), tch: S.tch || 0 }); }
    refreshOnline();
  }

  /* =====================================================================
     Ordered log: ingest -> buffer -> apply strictly in seq order
     ===================================================================== */
  function toAction(r) {
    return { seq: +r.seq, player: r.player_id, kind: r.kind, payload: canon(r.payload == null ? {} : r.payload), entropy: Number(r.entropy), at: parseTs(r.created_at), raw: r };
  }
  function engineAction(a) {
    let p = a.payload;
    if (p && typeof p === 'object' && !Array.isArray(p) && '_n' in p) { p = Object.assign({}, p); delete p._n; }
    return { seq: a.seq, player: a.player, kind: a.kind, payload: p, entropy: a.entropy, at: a.at };
  }
  function freshState(room) {
    try { const s = Engine.lobby({ code: room.code, seed: room.seed, room: room.id }); if (s) return s; } catch (e) { console.error('[net] Engine.lobby', e); }
    return { phase: 'lobby', players: [] };
  }
  const fingerprint = r => hash([r.player_id, r.kind, canon(r.payload == null ? {} : r.payload), Number(r.entropy), parseTs(r.created_at)]);
  /* src: 'fetch' | 'live' (postgres_changes) | 'self' (own ack) are authoritative; 'relay' (a peer's
     broadcast right after its ack, ~1 hop faster) is applied at once but verified against the database copy */
  function ingest(rows, src) {
    if (!S.room) return;
    const recv = Date.now();
    for (const r of rows || []) {
      if (!r || r.seq == null || (r.room_id && r.room_id !== S.room.id)) continue;
      const seq = +r.seq;
      if (src !== 'relay') {
        if (seq <= S.applied) {
          const u = S.unverified.get(seq);
          if (u) { S.unverified.delete(seq); if (u.fp !== fingerprint(r)) return hardResync('relayed action #' + seq + ' differs from the database'); }
          continue;
        }
        const b = S.buf.get(seq);
        if (b && b.relay) { if (b.fp === fingerprint(r)) { b.relay = false; continue; } S.buf.delete(seq); }
      }
      if (!(seq > S.applied) || S.buf.has(seq)) continue;
      const a = toAction(r);
      if (src === 'relay') { a.relay = true; a.fp = fingerprint(r); }
      S.buf.set(seq, a);
      if (src === 'live') clockLowerBound(a.at, recv);
    }
    drain();
  }
  function verifySweep() {
    if (!S.unverified.size || S.verifying || !S.synced || !S.room || S.simOffline) return;
    let min = Infinity, oldest = Infinity;
    for (const [seq, u] of S.unverified) { if (seq < min) min = seq; if (u.t < oldest) oldest = u.t; }
    if (Date.now() - oldest < 8000) return;
    const ep = S.epoch; S.verifying = true;
    S.be.fetch(S.room.id, min - 1).then(rows => {
      if (ep !== S.epoch) return;
      ingest(rows, 'fetch');
      const top = rows.length ? +rows[rows.length - 1].seq : 0;
      for (const [seq, u] of S.unverified) if (seq <= top || Date.now() - u.t > 30000) return hardResync('relayed action #' + seq + ' is not in the database');
    }).catch(() => {}).then(() => { S.verifying = false; });
  }
  /* rebuild the whole state from the database log (only after an integrity problem) */
  function hardResync(why) {
    if (!S.room) return;
    report('Re-syncing the game: ' + why, { code: 'resync' });
    S.asMe = Net.me || null; S.gen++;
    S.log = []; S.buf.clear(); S.applied = 0; S.nonces.clear(); S.firstJoin.clear(); S.acted.clear(); S.unverified.clear(); S.dups = 0;
    S.state = Net.state = freshState(S.room); Net.seq = 0; S.synced = false;
    catchUp('resync');
  }
  function applyOne(a) {
    S.log.push(a);
    if (a.kind === 'join' && !S.firstJoin.has(a.player)) S.firstJoin.set(a.player, a.seq);
    if (a.kind !== 'bot' && a.kind !== 'timeout') S.acted.set(a.player, a.at);
    const n = a.payload && a.payload._n;
    if (n != null) {                                  // duplicate protection: a retried send that landed twice
      const k = a.player + '\u0001' + n;
      if (S.nonces.has(k)) { a.dup = S.nonces.get(k); S.dups++; dlog('duplicate ignored', a.seq, '=', a.dup); return; }
      S.nonces.set(k, a.seq);
    }
    let ns;
    try { ns = Engine.apply(S.state, engineAction(a)); }
    catch (e) { console.error('[net] Engine.apply threw at seq ' + a.seq, e); report('Rules error at action ' + a.seq + ': ' + (e && e.message), { code: 'engine', seq: a.seq }); return; }
    if (ns && typeof ns === 'object') S.state = ns;
  }
  function drain() {
    const fresh = [];
    while (S.buf.has(S.applied + 1)) {
      const a = S.buf.get(S.applied + 1); S.buf.delete(a.seq);
      applyOne(a); S.applied = a.seq; fresh.push(a);
      if (a.relay) S.unverified.set(a.seq, { fp: a.fp, t: Date.now() });
    }
    Net.seq = S.applied;
    if (S.buf.size && S.synced) scheduleGap();
    if (!fresh.length) return;
    S.lastEvent = Date.now();
    Net.state = S.state;
    resolveWaiters();
    if (S.synced) emitState(fresh.filter(a => a.dup == null), false);
    scheduleRef();
  }
  function emitState(fresh, replay) {
    Net.state = S.state;
    emit('state', S.state, { actions: fresh.map(engineAction), replay: !!replay, seq: S.applied });
  }
  function scheduleGap() {
    if (S.gapT) return;
    const wait = Math.max(CFG.gapWait, S.fetchFails ? Math.min(15000, CFG.pollEvery * Math.pow(2, S.fetchFails - 1)) : 0);
    S.gapT = setTimeout(() => { S.gapT = null; if (S.buf.size) { dlog('gap after', S.applied, 'buffered', Array.from(S.buf.keys())); catchUp('gap'); } }, wait);
  }
  function waitApplied(seq, ms) {
    if (S.applied >= seq) return Promise.resolve(true);
    return new Promise(res => {
      const w = { seq, res, t: setTimeout(() => { S.waiters = S.waiters.filter(x => x !== w); res(false); }, ms || 8000) };
      S.waiters.push(w);
    });
  }
  function resolveWaiters() {
    if (!S.waiters.length) return;
    const keep = [];
    for (const w of S.waiters) { if (S.applied >= w.seq) { clearTimeout(w.t); w.res(true); } else keep.push(w); }
    S.waiters = keep;
  }

  /* fetch everything after the last applied seq (also the initial full replay) */
  function catchUp(why) {
    if (!S.room || !S.be) return Promise.resolve();
    if (S.fetching) { S.fetchAgain = true; return S.fetching; }
    const ep = S.epoch, room = S.room;
    S.lastFetch = Date.now();
    S.fetching = (async () => {
      await null;                                  // run after S.fetching is assigned (a synchronous failure would otherwise leave it stuck)
      try {
        do {
          S.fetchAgain = false;
          if (S.simOffline) throw netErr('offline (simulated)');
          S.stats.fetches++;
          const g = S.gen;
          const rows = await S.be.fetch(room.id, S.applied);
          if (ep !== S.epoch) return;
          if (g !== S.gen) { S.fetchAgain = true; continue; }        // the log was reset meanwhile: fetch again from 0
          ingest(rows, 'fetch');
          if (g !== S.gen) { S.fetchAgain = true; continue; }
          S.fetchFails = 0;
          if (!S.synced) markSynced();
        } while (S.fetchAgain && ep === S.epoch);
      } catch (e) {
        if (ep !== S.epoch) return;
        S.fetchFails++;
        dlog('fetch failed (' + why + ')', e.message);
        // no 'error' event: the 'status' event ('reconnecting' / 'offline') already tells the UI
      } finally {
        if (ep === S.epoch) { S.fetching = null; recomputeStatus(); }
      }
    })();
    return S.fetching;
  }
  function markSynced() {
    S.synced = true;
    const pid = S.asMe;
    if (pid === 'auto') { const id = S.subKey; Net.me = S.log.some(a => a.player === id) ? id : null; }
    else Net.me = pid || null;
    dlog('synced', S.room.code, 'seq', S.applied, 'me', Net.me);
    if (Net.me) retrack();
    emitState(S.log.filter(a => a.dup == null), true);
    if (S.buf.size) scheduleGap();
    presenceChanged(true);
    recomputeStatus();
    if (S.syncRes) S.syncRes(true);
  }

  /* =====================================================================
     Room lifecycle
     ===================================================================== */
  function subHandlers(ep) {
    return {
      rows: (rows, src) => { if (ep === S.epoch && !S.simOffline) ingest(rows, src || 'live'); },
      presence: map => { if (ep === S.epoch && !S.simOffline) onPresence(map); },
      status: (ok, why) => { if (ep === S.epoch) onSubStatus(ok, why); },
      known: () => ep === S.epoch && S.room ? [{ room: { id: S.room.id, code: S.room.code, seed: S.room.seed, created_at: S.room.created_at || new Date().toISOString() }, rows: S.log.map(a => a.raw) }] : []
    };
  }
  function onSubStatus(ok, why) {
    dlog('realtime', ok ? 'SUBSCRIBED' : 'down', why || '');
    const was = S.subOk; S.subOk = !!ok;
    if (ok) {
      S.everSub = true;
      const t = Date.now();
      if (!S.presenceSince) S.presenceSince = t;    // absence is measured from our first subscribe in this room
      if (!was) {
        S.stats.resubs++;
        S.settleUntil = t + 3000;                   // let the presence snapshot arrive before judging anyone
        for (const pid of S.presMeta.keys()) S.heard.set(pid, t);
      }
      catchUp('subscribed');
      retrack();
    }
    recomputeStatus();
    presenceChanged(false);
  }
  function openRoomObj(room, key, asMe) {
    closeRoom(true);
    const ep = ++S.epoch;
    const rows = room.rows; room = { id: room.id, code: room.code, seed: room.seed, created_at: room.created_at };
    S.room = room; S.asMe = asMe; S.subKey = key || ('spec' + rid(8));
    Net.room = room.code; Net.roomId = room.id; Net.seed = room.seed; Net.me = null;
    S.log = []; S.buf.clear(); S.applied = 0; S.nonces.clear(); S.firstJoin.clear(); S.dups = 0;
    S.synced = false; S.fetchFails = 0; S.lastEvent = Date.now(); S.ref.clear(); S.need.clear(); S.offSince.clear(); S.acted.clear(); S.unverified.clear(); S.presMeta = new Map(); S.heard.clear(); S.hbSeen.clear();
    S.presenceSince = 0; S.tch = 0; Net.asleep = false; S.subOk = false; S.everSub = false; S.openedAt = Date.now();
    S.state = Net.state = freshState(room); Net.seq = 0;
    S.syncP = new Promise(r => { S.syncRes = r; });
    dlog('open room', room.code, room.id, 'key', S.subKey, 'as', asMe);
    try { S.sub = S.be.subscribe(room, S.subKey, subHandlers(ep)); }
    catch (e) { S.sub = null; report('Live updates unavailable: ' + e.message, { code: 'realtime' }); }
    recomputeStatus();
    if (Array.isArray(rows)) { S.lastFetch = Date.now(); ingest(rows, 'fetch'); markSynced(); }    // room + log came in one request
    else catchUp('open');
    return S.syncP;
  }
  function closeRoom(silent) {
    if (!S.room) return;
    dlog('close room', S.room.code);
    S.epoch++;
    try { if (S.sub) S.sub.close(); } catch (e) {}
    S.sub = null; S.subOk = false; S.room = null; S.synced = false;
    clearTimeout(S.gapT); S.gapT = null;
    S.fetching = null;
    for (const it of S.outbox.splice(0)) it.reject(new Error('Left the room'));
    for (const w of S.waiters.splice(0)) { clearTimeout(w.t); w.res(false); }
    if (S.syncRes) S.syncRes(false);
    S.state = Net.state = null; Net.me = null; Net.room = null; Net.roomId = null; Net.seed = null; Net.seq = 0;
    Net.online = new Set(); Net.ghosts = new Set(); Net.referee = null;
    if (!silent) { emit('state', null, { actions: [], replay: false, seq: 0 }); emit('presence', Net.online, { ghosts: Net.ghosts, referee: null }); }
    recomputeStatus();
  }
  async function withRetry(fn, tries) {
    let last;
    for (let i = 0; i < (tries || 4); i++) {
      if (S.simOffline) throw netErr('You are offline');
      try { return await fn(); } catch (e) { last = e; if (!isRetriable(e)) throw e; await sleep(400 * Math.pow(2, i)); }
    }
    throw last;
  }
  async function waitSync(ms) {
    if (S.synced) return true;
    const ok = await Promise.race([S.syncP, sleep(ms || 15000).then(() => false)]);
    if (!ok) throw mkErr('Could not reach the room. Check your connection and try again.', 'sync', 0, true);
    return true;
  }
  async function findOpen(code, key, asMe) {
    if (S.room && S.room.code === code) {
      if (key && S.subKey !== key) { S.subKey = key; if (S.sub) S.sub.setKey(key); }
      if (asMe && !S.synced) S.asMe = asMe;
      else if (asMe && asMe !== 'auto') Net.me = asMe;
      return waitSync();
    }
    const room = await withRetry(() => S.be.findRoom(code, true));
    if (!room) throw mkErr('No room with the code ' + code + '. Check the code with the host.', 'no-room', 404, false);
    await openRoomObj(room, key, asMe);
    return waitSync();
  }

  /* =====================================================================
     Sending: serial outbox, retry with backoff, idempotent via nonce
     ===================================================================== */
  function isRetriable(e) {
    if (!e) return true;
    if (e.retry === true) return true;
    if (e.retry === false) return false;
    return !e.code || /^(23505|40001|40P01|57014|53300|08\d{3}|PGRST00\d)$/.test(e.code) || e.status >= 500 || e.status === 429 || !e.status;
  }
  function send(kind, payload, opt) {
    opt = opt || {};
    if (!S.room) return Promise.reject(new Error('Not in a room'));
    const who = opt.as || Net.me;
    if (!who) return Promise.reject(new Error('Join the room first'));
    if (typeof kind !== 'string' || !kind || kind.length > 64) return Promise.reject(new TypeError('Bad action kind'));
    let p = payload == null ? {} : payload;
    if (typeof p !== 'object' || Array.isArray(p)) return Promise.reject(new TypeError('Action payload must be an object'));
    p = canon(jclone(p));
    p._n = opt.nonce || rid(10);
    if (JSON.stringify(p).length > CFG.maxPayload) return Promise.reject(new Error('Action too large'));
    return new Promise((resolve, reject) => {
      S.outbox.push({ kind, payload: p, who, sys: !!opt.system, t0: Date.now(), tries: 0, resolve, reject, ep: S.epoch, room: S.room });
      pump();
    });
  }
  async function pump() {
    if (S.pumping) return;
    S.pumping = true;
    try {
      while (S.outbox.length) {
        const it = S.outbox[0];
        if (it.ep !== S.epoch) { S.outbox.shift(); it.reject(new Error('Left the room')); continue; }
        const t0 = Date.now();
        try {
          if (S.simOffline) throw netErr('offline (simulated)');
          const res = await S.be.append(it.room.id, it.who, it.kind, it.payload);
          const t1 = Date.now();
          if (S.outbox[0] === it) S.outbox.shift();
          S.stats.sends++; S.stats.ack.push(t1 - t0); if (S.stats.ack.length > 200) S.stats.ack.shift();
          const at = parseTs(res.created_at);
          if (!res.dup) clockSample(at, t0, t1);
          const row = { room_id: it.room.id, seq: +res.seq, player_id: it.who, kind: it.kind, payload: it.payload, entropy: res.entropy, created_at: res.created_at };
          if (it.ep === S.epoch) { ingest([row], 'self'); if (!res.dup && S.sub && S.sub.relay) S.sub.relay(row); }
          dlog('sent', it.kind, '#' + res.seq, (t1 - t0) + 'ms');
          waitApplied(+res.seq, 10000).then(() => it.resolve({ seq: +res.seq, at, ms: t1 - t0 }));
        } catch (e) {
          if (it.ep !== S.epoch) continue;
          const age = Date.now() - it.t0;
          if (!isRetriable(e) || age > (it.sys ? CFG.sysGiveUp : CFG.sendGiveUp)) {
            if (S.outbox[0] === it) S.outbox.shift();
            const msg = isRetriable(e) ? 'Could not send your move (no connection)' : 'The server refused this move: ' + e.message;
            if (!it.sys) report(msg, { code: e.code || 'send', kind: it.kind, retry: false });
            else dlog('referee post dropped', it.kind, e.message);
            it.reject(e);
            continue;
          }
          it.tries++; S.stats.retries++;
          const wait = Math.min(8000, 300 * Math.pow(2, it.tries - 1)) * (0.75 + Math.random() * 0.5);
          dlog('send failed, retry in', Math.round(wait), e.message);
          await sleep(wait);
          if (it.ep !== S.epoch) continue;
          try { await catchUp('send-retry'); } catch (_) {}
          const landed = S.nonces.get(it.who + '\u0001' + it.payload._n);
          if (landed != null) {                       // the first attempt did land (lost reply): do not post twice
            if (S.outbox[0] === it) S.outbox.shift();
            dlog('send had landed as #' + landed);
            it.resolve({ seq: landed, at: (S.log[landed - 1] || {}).at, ms: Date.now() - it.t0, recovered: true });
          }
        }
      }
    } finally { S.pumping = false; }
  }

  /* =====================================================================
     Referee: lowest-seated online (awake) player posts timeouts and plays ghosts.
     Backups wait backupStep x rank longer, so a silent referee is replaced fast.
     ===================================================================== */
  let refT = null;
  function scheduleRef() { if (!refT) refT = setTimeout(() => { refT = null; refTick(); }, 30); }
  function refAllowed(key) { const r = S.ref.get(key); return !r || Date.now() >= r.next; }
  function refMark(key) {
    const r = S.ref.get(key) || { n: 0 }; r.n++;
    r.next = Date.now() + Math.min(30000, 1500 * Math.pow(2, r.n - 1));
    S.ref.set(key, r);
    if (S.ref.size > 300) S.ref.delete(S.ref.keys().next().value);
  }
  function refPost(kind, payload, why) {
    S.refPosts++;
    dlog('referee posts', kind, why, payload);
    send(kind, payload, { system: true }).catch(() => {});
  }
  /* practice: a bot thinks for one to three seconds after a choice opens, then moves as itself */
  function botTurn(pid, st, now) {
    let a = null; try { a = Engine.bot(st, pid, 'balanced'); } catch (e) { console.error('[net] Engine.bot', e); }
    if (!a || !a.kind) return false;
    const key = 'P|' + pid + '|' + (st.step && st.step.id);
    if (!S.need.has(key)) { S.need.set(key, Math.max(now, (st.step && st.step.opensAt) || 0) + 1000 + Math.random() * 2200); if (S.need.size > 300) S.need.delete(S.need.keys().next().value); }
    if (now < S.need.get(key)) return false;
    S.need.set(key, now + 700);                                // a Workshop takes several moves
    S.refPosts++; send(a.kind, a.payload || {}, { system: true, as: pid }).catch(() => {});
    return true;
  }
  /* practice: seat exactly n bots (only before a game) */
  async function seatBots(list) {
    if (!PRACTICE || !S.room || !Net.me) throw new Error('Not in a practice game');
    const want = new Set(list.map(b => 'bot-' + b.id));
    for (const pid of seats()) if (isBot(pid) && !want.has(pid)) await send('leave', {}, { system: true, as: pid });
    for (const b of list) await send('join', { name: b.name, avatar: b.avatar }, { system: true, as: 'bot-' + b.id });
    refreshOnline();
  }
  function refTick() {
    if (!S.room || !S.synced || !Net.me || !S.subOk || isOffline()) return;
    presenceChanged(false);                                    // ghosts always reflect what the referee acts on
    const ri = refInfo();
    if (ri.rank < 0) return;                                   // not seated or not online
    if (S.outbox.some(it => it.sys)) return;                   // one system post in flight at a time
    const delay = ri.rank * CFG.backupStep, st = S.state, now = serverNow();
    let dl = null;
    try { dl = Engine.deadline(st); } catch (e) { dl = null; }
    if (!PRACTICE && dl != null && isFinite(dl) && now >= dl + CFG.grace + delay) {
      const key = 'T|' + dl;
      if (refAllowed(key)) {
        let a = null; try { a = Engine.timeout(st, now); } catch (e) { console.error('[net] Engine.timeout', e); }
        if (a) { refMark(key); return refPost(a.kind || 'timeout', a.payload || {}, 'deadline ' + Math.round(now - dl) + 'ms ago'); }
      }
    }
    if (Date.now() < (S.settleUntil || 0)) return;
    for (const pid of ri.seat) {
      if (pid === Net.me) continue;
      if (isBot(pid)) { if (botTurn(pid, st, now)) return; continue; }
      const gone = !Net.online.has(pid) && offlineFor(pid) >= CFG.botAfter, idle = !gone && idleSeat(pid);
      if (!gone && !idle) continue;
      let a = null; try { a = Engine.bot(st, pid, 'default'); } catch (e) { console.error('[net] Engine.bot', e); }
      if (!a || !a.kind) continue;
      const act = { kind: a.kind, payload: a.payload || {} };
      const key = 'B|' + pid + '|' + JSON.stringify(act) + '|' + dl;
      if (!S.need.has(key)) { S.need.set(key, Date.now()); if (S.need.size > 300) S.need.delete(S.need.keys().next().value); }
      if (Date.now() - S.need.get(key) < delay) continue;      // backups give the referee time to handle this decision
      if (idle) {                                              // connected but not playing: leave a moment to come back
        const ik = 'I|' + pid + '|' + dl;
        if (!S.need.has(ik)) S.need.set(ik, Date.now() + Math.max(0, ((st.step && st.step.opensAt) || 0) - now));   // count from when the choice opens, not during the reveal before it
        if (Date.now() - S.need.get(ik) < delay + (Net.online.has(pid) && visOf(pid) ? CFG.idleAfter : CFG.idleHidden)) continue;
      }
      if (!refAllowed(key)) continue;
      refMark(key);
      return refPost('bot', { for: pid, action: act }, 'ghost ' + pid);
    }
  }

  /* =====================================================================
     Backend: Supabase (REST via supabase-js, realtime via a fresh RealtimeClient per connection)
     ===================================================================== */
  function SupabaseBackend() {
    if (typeof supabase === 'undefined' || !supabase.createClient) throw new Error('the Supabase library did not load');
    const tfetch = (url, o) => {
      o = o || {};
      const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const tm = ac && setTimeout(() => ac.abort(), CFG.httpTimeout);
      if (ac && o.signal) { if (o.signal.aborted) ac.abort(); else o.signal.addEventListener('abort', () => ac.abort()); }
      return fetch(url, ac ? Object.assign({}, o, { signal: ac.signal }) : o).finally(() => clearTimeout(tm));
    };
    const sb = supabase.createClient(SB_URL, SB_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'mc-net-auth' },
      global: { fetch: tfetch }
    });
    const fail = (error, status) => {
      const m = (error && (error.message || error.details)) || 'Network error';
      return mkErr(m, error && error.code || '', status || 0, undefined);
    };
    const row1 = d => Array.isArray(d) ? d[0] : d;
    const presMap = st => { const m = new Map(); for (const k in st) { const metas = st[k] || []; m.set(k, { vis: metas.some(x => x && x.vis !== false), hb: metas.map(x => x && x.hb).join(','), tch: Math.max(0, ...metas.map(x => (x && x.tch) || 0)) }); } return m; };

    return {
      name: 'supabase',
      async createRoom() {
        const { data, error, status } = await sb.rpc('create_room');
        if (error) throw fail(error, status);
        const r = row1(data); if (!r || !r.id) throw mkErr('Could not create a room', 'create', 500, true);
        return { id: r.id, code: r.code, seed: Number(r.seed), created_at: new Date().toISOString() };
      },
      async findRoom(code, withLog) {
        let q = sb.from('rooms').select('id,code,seed,created_at' + (withLog ? ',actions(room_id,seq,player_id,kind,payload,entropy,created_at)' : ''))
          .eq('code', code).order('created_at', { ascending: false }).limit(1);
        if (withLog) q = q.order('seq', { referencedTable: 'actions', ascending: true });
        const { data, error, status } = await q;
        if (error) throw fail(error, status);
        const r = data && data[0];
        if (!r) return null;
        const rows = withLog && Array.isArray(r.actions) ? r.actions.slice().sort((a, b) => a.seq - b.seq) : undefined;
        return { id: r.id, code: r.code, seed: Number(r.seed), created_at: r.created_at, rows };
      },
      async fetch(roomId, after) {
        let out = [], from = after;
        for (let page = 0; page < 50; page++) {
          const { data, error, status } = await sb.from('actions').select('room_id,seq,player_id,kind,payload,entropy,created_at')
            .eq('room_id', roomId).gt('seq', from).order('seq', { ascending: true }).limit(1000);
          if (error) throw fail(error, status);
          const rows = data || [];
          out = out.concat(rows);
          if (rows.length < 200) break;                 // (also robust to a server max-rows cap below 1000)
          from = rows[rows.length - 1].seq;
        }
        return out;
      },
      async append(roomId, player, kind, payload) {
        const { data, error, status } = await sb.rpc('append_action', { p_room: roomId, p_player: player, p_kind: kind, p_payload: payload });
        if (error) throw fail(error, status);
        const r = row1(data); if (!r || r.seq == null) throw mkErr('Empty reply from server', 'empty', 502, true);
        return r;
      },
      subscribe(room, key, h) {
        let rt = null, ch = null, closed = false, paused = false, gen = 0, tries = 0, retryAt = 0;
        const sub = { ok: false, key, meta: null };
        const teardown = () => {
          const r = rt, c = ch; rt = null; ch = null;
          if (c) { try { c.unsubscribe(); } catch (e) {} }
          if (r) { setTimeout(() => { try { r.disconnect(); } catch (e) {} }, c ? 300 : 0); }
        };
        const doTrack = () => { const c = ch; if (c && sub.meta && sub.ok) c.track(sub.meta).then(r => { if (r !== 'ok') dlog('track:', r); }).catch(() => {}); };
        const down = why => { if (sub.ok) { sub.ok = false; retryAt = Math.max(retryAt, Date.now() + 2500); h.status(false, why); } };
        function connect(why) {
          if (closed || paused) return;
          teardown();
          const my = ++gen;
          sub.ok = false;
          retryAt = Date.now() + Math.min(20000, 6000 * Math.pow(1.6, tries)); tries++;
          dlog('realtime connect #' + my, why);
          try {
            rt = new supabase.RealtimeClient(RT_URL, { params: { apikey: SB_KEY }, heartbeatIntervalMs: 15000, timeout: 10000 });
            ch = rt.channel('mc-room-' + room.id, { config: { presence: { key: sub.key }, broadcast: { self: false } } });
            ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'actions', filter: 'room_id=eq.' + room.id }, p => {
              if (my === gen && p && p.new) h.rows([p.new]);
            });
            ch.on('presence', { event: 'sync' }, () => { if (my === gen && ch) h.presence(presMap(ch.presenceState())); });
            ch.on('broadcast', { event: 'row' }, m => { if (my === gen && m && m.payload) h.rows([m.payload], 'relay'); });
            ch.subscribe((status, err) => {
              if (my !== gen || closed) return;
              if (status === 'SUBSCRIBED') { tries = 0; if (!sub.ok) { sub.ok = true; h.status(true); } doTrack(); }
              else down(status + (err ? ': ' + err.message : ''));
            });
          } catch (e) { dlog('realtime error', e); h.status(false, e.message); }
        }
        sub.track = meta => { sub.meta = meta; doTrack(); };
        sub.relay = row => { const c = ch; if (c && sub.ok) { try { const p = c.send({ type: 'broadcast', event: 'row', payload: row }); if (p && p.catch) p.catch(() => {}); } catch (e) {} } };
        sub.setKey = k => { if (k && k !== sub.key) { sub.key = k; connect('presence key'); } };
        sub.restart = why => connect(why || 'restart');
        sub.suspend = () => { paused = true; teardown(); down('suspended'); };
        sub.resume = () => { paused = false; connect('resume'); };
        sub.close = () => { closed = true; teardown(); sub.ok = false; };
        sub.bye = () => {};
        sub.healthy = () => !!(sub.ok && ch && ch.state === 'joined' && rt && rt.isConnected());
        sub.watchdog = () => {
          if (closed || paused) return;
          if (sub.healthy()) return;
          if (sub.ok && ch && ch.state !== 'joined') down('channel ' + ch.state);
          else if (sub.ok && rt && !rt.isConnected()) down('socket closed');
          if (!sub.ok && Date.now() >= retryAt) connect('watchdog');
        };
        connect('open');
        return sub;
      }
    };
  }

  /* =====================================================================
     Backend: Local (?local=1). All tabs of one browser form one "server":
     one tab is elected (Web Locks) and assigns seq, entropy and created_at;
     BroadcastChannel carries requests, inserts and presence; localStorage persists.
     ===================================================================== */
  function LocalBackend() {
    if (typeof BroadcastChannel === 'undefined') throw new Error('this browser has no BroadcastChannel (local mode needs it)');
    const bc = new BroadcastChannel('mc-local-v1');
    const cid = rid(8), pend = new Map(), subs = new Set();
    let reqN = 0;
    const post = m => { try { bc.postMessage(m); } catch (e) { dlog('bc post failed', e); } };
    const known = () => { const out = []; for (const s of subs) out.push(...s.h.known()); return out; };
    const deliver = row => { if (S.simOffline) return; for (const s of subs) if (!s.paused && s.room.id === row.room_id) s.h.rows([row]); };
    const server = LocalServer(post, deliver, known, () => { for (const s of subs) setTimeout(() => { if (!s.closed && !s.paused) s.h.status(true, 'became server'); }, 450); });

    function request(op, args) {
      if (S.simOffline) return Promise.reject(netErr('offline (simulated)'));
      return new Promise((resolve, reject) => {
        const id = cid + ':' + (++reqN), msg = { t: 'req', id, from: cid, op, args };
        let tries = 0;
        const p = { resolve, reject, timer: null };
        const settle = res => { if (!pend.has(id)) return; pend.delete(id); clearTimeout(p.timer); res.ok ? resolve(res.data) : reject(mkErr(res.error.message, res.error.code, 400, /^(23505|40001)$/.test(res.error.code))); };
        p.settle = settle;
        const fire = () => {
          if (S.simOffline) { pend.delete(id); clearTimeout(p.timer); return reject(netErr('offline (simulated)')); }
          if (++tries > 7) { pend.delete(id); return reject(netErr('the local server tab is not answering')); }
          p.timer = setTimeout(fire, 800);
          if (server.active) server.handle(msg).then(res => setTimeout(() => settle(res), 0));
          else post(msg);
        };
        pend.set(id, p);
        fire();
      });
    }
    bc.onmessage = ev => {
      const m = ev.data; if (!m || typeof m !== 'object') return;
      server.onMessage(m);
      if (S.simOffline) return;
      if (m.t === 'res') { if (m.to === cid) { const p = pend.get(m.id); if (p) p.settle(m); } return; }
      if (m.t === 'ins') { deliver(m.row); return; }
      if (m.t === 'pres') { for (const s of subs) if (s.room.id === m.room && !s.paused) s.peer(m.pid, m.vis, m.tch); return; }
      if (m.t === 'bye') { for (const s of subs) if (s.room.id === m.room && s.peers.delete(m.pid)) s.emitPres(); return; }
      if (m.t === 'srv-hello') {                       // a new server tab took over: tell it what we know, then catch up
        if (!server.active) post({ t: 'have', rooms: known() });
        for (const s of subs) setTimeout(() => { if (!s.closed && !s.paused) s.h.status(true, 'new server'); }, 450);
      }
    };

    return {
      name: 'local',
      async createRoom() { const r = await request('create', {}); return { id: r.id, code: r.code, seed: r.seed, created_at: r.created_at }; },
      async findRoom(code, withLog) { const r = await request('find', { code, withLog: !!withLog }); return r ? { id: r.id, code: r.code, seed: r.seed, created_at: r.created_at, rows: r.rows } : null; },
      fetch(roomId, after) { return request('fetch', { room: roomId, after }); },
      append(roomId, player, kind, payload) { return request('append', { room: roomId, player, kind, payload }); },
      subscribe(room, key, h) {
        const sub = { ok: false, key, meta: null, room, h, peers: new Map(), paused: false, closed: false, lastBeat: 0, retryAt: 0 };
        const beat = () => {
          if (!sub.meta || !sub.key || sub.paused || sub.closed || S.simOffline) return;
          sub.lastBeat = Date.now();
          post({ t: 'pres', room: room.id, pid: sub.key, vis: !!sub.meta.vis, tch: sub.meta.tch || 0 });
        };
        sub.emitPres = () => { const m = new Map(); for (const [pid, v] of sub.peers) m.set(pid, { vis: v.vis, hb: v.t, tch: v.tch }); h.presence(m); };
        sub.peer = (pid, vis, tch) => {
          const old = sub.peers.get(pid);
          sub.peers.set(pid, { t: Date.now(), vis: vis !== false, tch: tch || 0 });
          if (!old) beat();                    // greet newcomers at once
          sub.emitPres();
        };
        const ping = () => {
          sub.retryAt = Date.now() + 1500;
          request('ping', {}).then(() => { if (!sub.closed && !sub.paused && !sub.ok) { sub.ok = true; h.status(true); } })
            .catch(e => { if (sub.ok) { sub.ok = false; h.status(false, e.message); } });
        };
        sub.track = meta => { sub.meta = meta; beat(); };
        sub.setKey = k => { if (sub.key && sub.meta) post({ t: 'bye', room: room.id, pid: sub.key }); sub.key = k; beat(); };
        sub.bye = () => { if (sub.meta && sub.key && !sub.paused) post({ t: 'bye', room: room.id, pid: sub.key }); };
        sub.close = () => { sub.bye(); sub.closed = true; subs.delete(sub); };
        sub.restart = () => { ping(); beat(); };
        sub.suspend = () => { sub.paused = true; if (sub.ok) { sub.ok = false; h.status(false, 'suspended'); } };
        sub.resume = () => { sub.paused = false; ping(); beat(); };
        sub.healthy = () => sub.ok && !sub.paused;
        sub.watchdog = () => {
          if (sub.closed || sub.paused) return;
          let gone = false; const t = Date.now();
          for (const [pid, v] of sub.peers) if (t - v.t > 120000) { sub.peers.delete(pid); gone = true; }
          if (gone) sub.emitPres();
          if (!sub.ok && t >= sub.retryAt) ping();
        };
        subs.add(sub);
        ping();
        return sub;
      }
    };
  }

  function LocalServer(post, deliverSelf, knownRooms, onBecome) {
    const LS = (() => { try { return window.localStorage; } catch (e) { return null; } })();
    const K = 'mc.local.';
    const srv = { active: false };
    let rooms = new Map(), logs = new Map(), nidx = new Map(), recent = new Map(), ready = Promise.resolve();
    const lsGet = k => { try { const v = LS && LS.getItem(K + k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } };
    const lsSet = (k, v) => { try { if (LS) LS.setItem(K + k, JSON.stringify(v)); } catch (e) {} };
    const lsDel = k => { try { if (LS) LS.removeItem(K + k); } catch (e) {} };
    const sErr = (m, code) => { const e = new Error(m); e.code = code; return e; };
    function index(row) {
      let m = nidx.get(row.room_id); if (!m) nidx.set(row.room_id, m = new Map());
      const n = row.payload && row.payload._n;
      if (n != null) { const k = row.player_id + '\u0001' + n; if (!m.has(k)) m.set(k, row); }
    }
    function addRoom(r) {
      if (!r || !r.id) return;
      if (!rooms.has(r.id)) { rooms.set(r.id, { id: r.id, code: r.code, seed: r.seed, created_at: r.created_at || new Date().toISOString() }); lsSet('rooms', Array.from(rooms.values())); }
      if (!logs.has(r.id)) logs.set(r.id, []);
    }
    function pushRow(row) {
      const L = logs.get(row.room_id);
      if (!L || row.seq !== L.length + 1) return false;
      L.push(row); index(row);
      lsSet('r.' + row.room_id + '.' + row.seq, row); lsSet('n.' + row.room_id, row.seq);
      return true;
    }
    function load() {
      rooms = new Map(); logs = new Map(); nidx = new Map();
      const list = lsGet('rooms') || [], keep = [], cutoff = Date.now() - 3 * 864e5;
      for (const r of list) {
        if (!r || !r.id) continue;
        const n = +lsGet('n.' + r.id) || 0;
        if (Date.parse(r.created_at) < cutoff) { for (let i = 1; i <= n; i++) lsDel('r.' + r.id + '.' + i); lsDel('n.' + r.id); continue; }
        keep.push(r); rooms.set(r.id, r);
        const L = []; logs.set(r.id, L);
        for (let i = 1; i <= n; i++) { const row = lsGet('r.' + r.id + '.' + i); if (!row) break; L.push(row); index(row); }
      }
      if (keep.length !== list.length) lsSet('rooms', keep);
    }
    function merge(list) {
      for (const it of list || []) {
        if (!it || !it.room) continue;
        addRoom(it.room);
        const rows = (it.rows || []).filter(Boolean).slice().sort((a, b) => a.seq - b.seq);
        for (const row of rows) if (row.seq === logs.get(it.room.id).length + 1) pushRow(row);
      }
    }
    function become() {
      if (srv.active) return;
      srv.active = true; load(); merge(knownRooms());
      dlog('local server: this tab now serves', rooms.size, 'rooms');
      post({ t: 'srv-hello' });
      ready = sleep(300);
      onBecome();
    }
    function op(name, a) {
      switch (name) {
        case 'ping': return { ok: 1 };
        case 'create': {
          const taken = new Set(Array.from(rooms.values(), r => r.code)); let code;
          do { code = Array.from(rbytes(4), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[b % 24]).join(''); } while (taken.has(code));
          const r = { id: 'loc-' + rid(12), code, seed: rand53(), created_at: new Date().toISOString() };
          addRoom(r); return r;
        }
        case 'find': {
          let best = null; for (const r of rooms.values()) if (r.code === a.code && (!best || r.created_at > best.created_at)) best = r;
          return best && a.withLog ? Object.assign({ rows: (logs.get(best.id) || []).slice() }, best) : best;
        }
        case 'fetch': { const L = logs.get(a.room) || []; return L.slice(Math.max(0, a.after | 0)); }
        case 'append': {
          const L = logs.get(a.room);
          if (!L) throw sErr('room not found', 'P0001');
          if (typeof a.player !== 'string' || a.player.length < 4 || a.player.length > 64) throw sErr('new row violates check constraint "actions_player_id_check"', '23514');
          if (typeof a.kind !== 'string' || !a.kind || a.kind.length > 64) throw sErr('new row violates check constraint "actions_kind_check"', '23514');
          const payload = canon(jclone(a.payload == null ? {} : a.payload));
          if (JSON.stringify(payload).length > 16000) throw sErr('new row violates check constraint "actions_payload_check"', '23514');
          const n = payload._n, ix = nidx.get(a.room), hit = n != null && ix && ix.get(a.player + '\u0001' + n);
          if (hit) return { seq: hit.seq, entropy: hit.entropy, created_at: hit.created_at, dup: true };
          const row = { room_id: a.room, seq: L.length + 1, player_id: a.player, kind: a.kind, payload, entropy: rand53(), created_at: new Date().toISOString() };
          pushRow(row); post({ t: 'ins', row }); deliverSelf(row);
          return { seq: row.seq, entropy: row.entropy, created_at: row.created_at };
        }
      }
      throw sErr('unknown op ' + name, 'PGRST202');
    }
    srv.handle = async m => {
      await ready;
      if (recent.has(m.id)) return recent.get(m.id);
      let res;
      try { res = { t: 'res', id: m.id, to: m.from, ok: true, data: op(m.op, m.args || {}) }; }
      catch (e) { res = { t: 'res', id: m.id, to: m.from, ok: false, error: { message: e.message, code: e.code || '' } }; }
      recent.set(m.id, res); if (recent.size > 600) recent.delete(recent.keys().next().value);
      return res;
    };
    srv.onMessage = m => {
      if (!srv.active) return;
      if (m.t === 'req') srv.handle(m).then(post);
      else if (m.t === 'have') merge(m.rooms);
    };
    /* election: Web Locks (held until the tab dies), else a localStorage lease */
    if (typeof navigator !== 'undefined' && navigator.locks && navigator.locks.request) {
      navigator.locks.request('mc-local-server', { mode: 'exclusive' }, () => { become(); return new Promise(() => {}); }).catch(e => dlog('lock failed', e));
    } else {
      const me = rid(8);
      const lease = () => {
        let cur = null; try { cur = JSON.parse(LS.getItem(K + 'leader') || 'null'); } catch (e) {}
        const t = Date.now();
        if (!cur || t - cur.t > 3500 || cur.id === me) { lsSet('leader', { id: me, t }); if (!srv.active) setTimeout(() => { const c = lsGet('leader'); if (c && c.id === me) become(); }, 250); }
        else if (srv.active) srv.active = false;
      };
      setInterval(lease, 1000); lease();
    }
    return srv;
  }

  /* =====================================================================
     Public API
     ===================================================================== */
  let ticker = null;
  function tick() {
    if (!S.room) return;
    const t = Date.now();
    if (S.sub && S.sub.watchdog && !S.simOffline) { try { S.sub.watchdog(); } catch (e) { dlog('watchdog', e); } }
    const backoff = S.fetchFails ? Math.min(15000, CFG.pollEvery * Math.pow(2, S.fetchFails - 1)) : CFG.pollEvery;
    if (!S.fetching && !S.simOffline) {
      if ((!S.synced || !S.subOk) && t - S.lastFetch >= backoff) catchUp(S.synced ? 'poll' : 'initial');
      else if (S.subOk && t - Math.max(S.lastEvent, S.lastFetch) >= CFG.idleResync) catchUp('idle');
    }
    if (S.outbox.length && !S.pumping) pump();
    verifySweep();
    if (Net.me && S.subOk && !S.simOffline && t - S.lastTrack >= CFG.hbEvery) retrack();
    refreshOnline();
    presenceChanged(false);
    refTick();
    recomputeStatus();
  }
  function wake(why, rebuild) {
    if (!S.room || S.simOffline) return;
    const recent = Date.now() - (S.lastRestart || 0) < 2500;      // wake signals come in bursts (resume + online + focus)
    dlog('wake:', why, rebuild ? '(rebuild socket)' : '', recent ? '(coalesced)' : '');
    if (S.sub && !recent && (rebuild || !S.sub.healthy())) { S.lastRestart = Date.now(); S.sub.restart(why); }
    catchUp(why);
    retrack();
    if (S.outbox.length) pump();
  }
  function init(opts) {
    opts = opts || {};
    if (S.inited) return;
    S.inited = true;
    if (opts.config) Object.assign(CFG, opts.config);
    const want = PRACTICE || opts.backend === 'local' || (!opts.backend && Q.get('local')) ? 'local' : 'supabase';
    S.beName = want; Net.backend = want;
    if (want === 'local' && !(opts.config && opts.config.hbEvery)) { CFG.hbEvery = 2000; CFG.staleAfter = 7000; }
    try { S.be = want === 'local' ? LocalBackend() : SupabaseBackend(); }
    catch (e) { S.be = null; report('Could not start the connection: ' + e.message, { code: 'init', fatal: true }); return; }
    dlog('init', want, 'debug on');
    if (typeof document !== 'undefined') {
      for (const t of ['pointerdown', 'keydown']) document.addEventListener(t, () => { try { touched(); } catch (e) {} }, { capture: true, passive: true });
      document.addEventListener('visibilitychange', () => {
        if (hidden()) { S.hiddenAt = Date.now(); retrack(); return; }
        const away = S.hiddenAt ? Date.now() - S.hiddenAt : 0; S.hiddenAt = 0;
        wake('visible after ' + Math.round(away / 1000) + 's', away > CFG.wakeRestart);
      });
      document.addEventListener('freeze', () => { S.frozenAt = Date.now(); });            // Chrome freezes background tabs
      document.addEventListener('resume', () => { const away = S.frozenAt ? Date.now() - S.frozenAt : 0; S.frozenAt = 0; wake('resumed after freeze', away > 5000); });
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => { recomputeStatus(); wake('online', true); });
      window.addEventListener('offline', () => recomputeStatus());
      window.addEventListener('pageshow', e => { if (e.persisted) wake('restored from cache', true); });
      window.addEventListener('pagehide', () => { try { if (S.sub && S.sub.bye) S.sub.bye(); } catch (e) {} });
      window.addEventListener('focus', () => { if (S.room && Date.now() - S.lastFetch > 3000) catchUp('focus'); });
    }
    if (PRACTICE) S.clock = { off: 0, unc: 1, t: 0, n: 0 };
    ticker = setInterval(tick, 400);
    const code = normCode(Q.get('room'));
    if (code) {
      Net.invite = code;
      const pid = idGet(code);
      (pid ? resume(code) : watch(code)).catch(e => report(e.message, { code: e.code || 'open', room: code }));
    }
  }
  const ensure = () => { if (!S.inited) init({}); if (!S.be) throw new Error('No connection backend'); };

  /* the id this phone will use in a room it has not joined yet (also its silent presence key while watching,
     so joining later needs no reconnect) */
  function futureId(code) {
    if (!S.future || S.future.code !== code) S.future = { code, pid: 'p' + rid(12) };
    return S.future.pid;
  }
  /* open a room without joining (spectator / join screen preview) */
  async function watch(code) {
    ensure();
    code = normCode(code); if (!code) throw mkErr('Room codes have 4 letters', 'bad-code', 400, false);
    await findOpen(code, idGet(code) || futureId(code), null);
    return code;
  }
  /* reopen a room as this phone's stored player (no new join action) */
  async function resume(code) {
    ensure();
    code = normCode(code); if (!code) throw mkErr('Room codes have 4 letters', 'bad-code', 400, false);
    const pid = idGet(code);
    if (!pid) return watch(code);
    await findOpen(code, pid, 'auto');
    if (Net.me) { const last = lastRoom(); remember(code, nameOf(pid) || (last && last.code === code ? last.name : '')); setUrlRoom(code); }
    return code;
  }
  function nameOf(pid) {
    const P = S.state && S.state.players; let p = null;
    if (Array.isArray(P)) p = P.find(x => x && typeof x === 'object' && (x.id === pid || x.pid === pid)); else if (P && typeof P === 'object') p = P[pid];
    return p && typeof p.name === 'string' ? p.name : '';
  }
  const errText = e => !e ? '' : typeof e === 'string' ? e : String(e.msg || e.message || e.error || e.reason || e.text || '');
  /* post `join` as pid. Net.me is only set once the seat is really ours, so the UI never sees a seatless "me". */
  async function claimSeat(code, pid, name, extra) {
    if (!seats().includes(pid)) {
      const r = await send('join', Object.assign({ name: String(name || '').trim().slice(0, 40) }, extra || {}), { as: pid });
      if (S.applied < r.seq) await waitApplied(r.seq, 15000);
      if (!seats().includes(pid)) {
        const le = S.state && S.state.lastError, why = le && (le.player == null || le.player === pid) ? errText(le) : '';
        throw mkErr('Could not join room ' + code + (why ? ': ' + why : ' (the game may have started already)'), 'join-refused', 409, false);
      }
    }
    Net.me = pid; S.asMe = pid;
    retrack(); presenceChanged(true);
    remember(code, name || nameOf(pid)); setUrlRoom(code);
    emitState([], false);                       // same state, now seen as this player
  }
  async function createRoom(name, extra) {
    ensure();
    const room = await withRetry(() => S.be.createRoom(), 3);
    const pid = 'p' + rid(12);
    idSet(room.code, pid);
    await openRoomObj(Object.assign({ rows: [] }, room), pid, null);    // a brand-new room has an empty log
    await waitSync();
    await claimSeat(room.code, pid, name, extra);
    return room.code;
  }
  function joinRoom(code, name, extra) {
    const c = normCode(code);
    if (S.joining && S.joining.code === c) return S.joining.p;
    const p = (async () => {
      ensure();
      if (!c) throw mkErr('Room codes have 4 letters', 'bad-code', 400, false);
      const pid = idGet(c) || futureId(c);
      idSet(c, pid);
      await findOpen(c, pid, null);
      await claimSeat(c, pid, name, extra);
      return c;
    })();
    S.joining = { code: c, p };
    p.then(() => { if (S.joining && S.joining.p === p) S.joining = null; }, () => { if (S.joining && S.joining.p === p) S.joining = null; });
    return p;
  }
  async function leave() {
    if (!S.room) return;
    const code = S.room.code;
    try { if (Net.me && seats().includes(Net.me)) await Promise.race([send('leave', {}), sleep(2500)]); } catch (e) {}
    closeRoom(false);
    Net.invite = null;
    const last = lastGet();
    if (last && last.code === code) lastSet(null);
    setUrlRoom(null);
  }
  /* the UI's "Rejoin" / "Try again": reconnect hard if already in a room, else reopen the remembered room */
  function rejoin(extra) {
    if (S.room && Net.me) { wake('manual retry', true); return Promise.resolve(S.room.code); }
    const r = lastRoom(); if (!r) return Promise.reject(new Error('No room to rejoin'));
    return idGet(r.code) ? resume(r.code) : joinRoom(r.code, r.name, extra);
  }
  function view() { try { return Engine.view(Net.state, Net.me); } catch (e) { return Net.state; } }
  function simOffline(on) {
    on = !!on; if (S.simOffline === on) return;
    S.simOffline = on; dlog('simulated offline:', on);
    if (S.sub) { if (on) S.sub.suspend(); else S.sub.resume(); }
    if (on) onSubStatus(false, 'simulated offline'); else { catchUp('back online'); pump(); }
    recomputeStatus();
  }
  function debug() {
    const ri = S.room ? refInfo() : null, ack = S.stats.ack.slice().sort((a, b) => a - b);
    const d = {
      backend: S.beName, status: S.status, room: Net.room, roomId: Net.roomId, me: Net.me, seq: S.applied,
      buffered: Array.from(S.buf.keys()), outbox: S.outbox.map(it => it.kind + (it.tries ? '(retry ' + it.tries + ')' : '')),
      online: Array.from(Net.online), ghosts: Array.from(Net.ghosts), seats: ri && ri.seat, referee: ri && ri.referee, myRank: ri && ri.rank,
      realtime: S.subOk, synced: S.synced, clockOffsetMs: Math.round(S.clock.off), clockUncMs: Math.round(S.clock.unc),
      deadlineIn: (() => { try { const d = Engine.deadline(S.state); return d == null ? null : d - serverNow(); } catch (e) { return null; } })(),
      sends: S.stats.sends, retries: S.stats.retries, fetches: S.stats.fetches, resubscribes: S.stats.resubs, refereePosts: S.refPosts, duplicatesIgnored: S.dups,
      ackMs: ack.length ? { n: ack.length, p50: ack[ack.length >> 1], p90: ack[Math.floor(ack.length * 0.9)], max: ack[ack.length - 1] } : null,
      stateHash: S.state ? hash(S.state) : null,
      logHash: hash(S.log.map(a => [a.seq, a.player, a.kind, a.payload, a.entropy, a.at])),
      errors: S.errors.slice(-5).map(e => e.message),
      tail: S.log.slice(-8).map(a => '#' + a.seq + ' ' + a.player + ' ' + a.kind + (a.kind === 'bot' ? '>' + (a.payload && a.payload.for) : '') + (a.dup != null ? ' (dup)' : ''))
    };
    if (DEBUG) console.log('[net] debug', d);
    return d;
  }

  Object.assign(Net, {
    init, createRoom, joinRoom, leave, send: (kind, payload) => send(kind, payload), on, off,
    watch, resume, rejoin, lastRoom, shareUrl, view,
    seats, seated: pid => seats().includes(pid || Net.me), now: serverNow, hash, debug,
    practice: PRACTICE, seatBots,
    config: CFG, status: 'idle', backend: null, room: null, roomId: null, seed: null, seq: 0, invite: null,
    online: new Set(), ghosts: new Set(), referee: null, asleep: false,
    _send: send, _simOffline: simOffline
  });
  Object.defineProperty(Net, 'log', { get: () => S.log, enumerable: true, configurable: true });
})();
