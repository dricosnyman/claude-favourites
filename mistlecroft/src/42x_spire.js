/* MISTLECROFT — Spire Race (CHALLENGES builder). A night course over the rooftops: every rider has a flight lane, and a
   spire with a lantern stands at every ten. The three flight plans draw on my own lane how far each could carry me; the
   dice fall into the lanes, a ghost shows where everybody would land, and then the whole field flies at once.
   Styles: src/42x_spire.css. */
(function () {
  'use strict';
  if (!UI.Table || !UI.registerChallenge || !UI.ChKit) return;
  const T = UI.Table, C = T.C, K = T.K, H = T.H, vars = Art.vars, isMe = T.isMe, P = T.P, snd = T.snd, buzz = T.buzz, icon = T.icon, anim = T.anim;
  const { keepIt, node, locker, second, token, cols, pop, again, at, lastEv, later, k, sum, uid, ic, nm, clone } = UI.ChKit;
  const plural = T.plural, join = T.join;
  void C; void K; void icon; void token; void lastEv; void ic; void clone; void locker;

  /* ================================================================== THE RULES, AS THE SCREEN NEEDS THEM */
  const comet = () => !!(T.v && T.v.term && T.v.term.modifier === 'comet');   // Comet Season: Surges without end, and +1 for every bonus die
  const KK = () => ({ g: k('SPIRE_GLIDE', 2), gb: k('SPIRE_GLIDE_BONUS', 2), d: k('SPIRE_DIVE', 3), one: k('SPIRE_DIVE_ONE', -3), s: k('SPIRE_SLIP', 1), laps: k('SPIRE_LAPS', 3), chain: comet() ? k('SURGE_UNLIMITED', 12) : k('SURGE_CHAIN_MAX', 2), plus: comet() ? 1 : 0 });
  const MOVES = ['glide', 'dive', 'slip'], NAME = { glide: 'Glide', dive: 'Dive', slip: 'Slipstream' }, VERB = { glide: ['glide', 'glides'], dive: ['dive', 'dives'], slip: ['slipstream', 'slipstreams'] };
  const GLY = {
    glide: '<path d="M3 15C8 11 14 9.500 20 9.500"/><path d="M16.500 6 20.500 9.500 16.500 13"/>',
    dive: '<path d="M3 4C8 4 8 19 13 19 17 19 18.500 13 20.500 8"/><path d="M16.600 9.800 20.700 7.500 22 12"/>',
    slip: '<path d="M3 8H20M17 5 20.500 8 17 11" opacity=".5"/><path d="M3 17C8 17 9 13 14.500 13M11.500 10 14.800 13 11.500 16"/>'
  };
  const gly = (m, s) => `<svg class="sx-i" viewBox="0 0 24 24" width="${s || 16}" height="${s || 16}" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GLY[m] || ''}</svg>`;
  const you = p => (isMe(p) ? 'You' : nm(p));
  const faces = r => (r ? r.dice.concat(r.extra || [], ...(r.chains || [])) : []);
  /** what everybody flies with the dice as they lie now: Gliders and Divers first, then the Slipstreamers in their wake */
  function project(kinds, rolls) {
    const kk = KK(), own = {}, mv = {}; let best = null, lead = null;
    for (const p in kinds) { const r = rolls[p]; if (!r) continue; own[p] = sum(faces(r).map(f => (kinds[p] === 'dive' && f === 1 ? kk.one : f))) + (kinds[p] === 'glide' ? kk.gb : 0) + (r.bonus || 0) - (r.hex || 0); }
    for (const p in own) if (kinds[p] !== 'slip') { mv[p] = Math.max(0, own[p]); if (best == null || mv[p] > best) { best = mv[p]; lead = p; } }
    const wake = best == null ? 0 : Math.floor(best / 2);
    for (const p in own) if (kinds[p] === 'slip') mv[p] = Math.max(0, own[p] + wake);
    return { mv, own, best, lead, wake };
  }
  /** the wake as it was really flown */
  function wakeOf(kinds, moves) { let best = null, lead = null; for (const p in moves) if (kinds[p] !== 'slip' && (best == null || moves[p] > best)) { best = moves[p]; lead = p; } return { best, lead, wake: best == null ? 0 : Math.floor(best / 2) }; }
  /** how far each plan usually carries: the middle half of all flights (a…b) and the middle four fifths (lo…hi), Surges included */
  let ODDS = null;
  function odds() {
    const kk = KK(); if (ODDS && ODDS.key === kk.plus) return ODDS;
    const die = one => { const o = {}; const rec = (acc, p, dep) => { for (let f = 1; f <= 6; f++) { const v = acc + (f === 1 ? one : f) + (dep ? kk.plus : 0), q = p / 6; if (f === 6 && dep < kk.chain) rec(v, q, dep + 1); else o[v] = (o[v] || 0) + q; } }; rec(0, 1, 0); return o; };
    const conv = (a, b) => { const o = {}; for (const x in a) for (const y in b) { const v = +x + +y; o[v] = (o[v] || 0) + a[x] * b[y]; } return o; };
    const many = (d, n) => { let o = { 0: 1 }; for (let i = 0; i < n; i++) o = conv(o, d); return o; };
    const q = (d, add) => { const o = {}; for (const x in d) { const v = Math.max(0, +x + add); o[v] = (o[v] || 0) + d[x]; } const ks = Object.keys(o).map(Number).sort((a, b) => a - b), f = t => { let c = 0; for (const x of ks) { c += o[x]; if (c >= t - 1e-9) return x; } return ks[ks.length - 1]; }; return { lo: f(.1), a: f(.25), b: f(.75), hi: f(.9) }; };
    return (ODDS = { key: kk.plus, glide: q(many(die(1), kk.g), kk.gb), dive: q(many(die(kk.one), kk.d), 0), slip: { lo: kk.s, a: kk.s, b: 6 * kk.s, hi: 6 * kk.s + 9 } });
  }
  /** the stretch of sky the course shows: from just behind the last rider to well ahead of the first */
  const camOf = (dist, head) => { const ds = Object.values(dist), mn = Math.min(...ds), mx = Math.max(...ds), lo = Math.max(0, 5 * Math.floor((mn - 3) / 5)); return { lo, hi: Math.max(lo + 30, 5 * Math.ceil((mx + (head == null ? 20 : head)) / 5)) }; };
  /** the laps already flown in this challenge, from tonight's log: {pid: [{m: 'dive', n: 14}, …]} */
  const hist = ci => { const o = {}; for (const e of (Net.state && Net.state.log) || []) if (e.t === 'spire' && e.ci === ci) for (const p in e.moves) (o[p] = o[p] || [])[e.round - 1] = { m: e.choice[p], n: e.moves[p] }; return o; };
  const standing = (dist, me) => { const riv = Object.keys(dist).filter(p => p !== me), top = Math.max(...riv.map(p => dist[p])), d = dist[me] - top, who = riv.filter(p => dist[p] === top); return { d, who }; };
  const gapText = (dist, me) => { const s = standing(dist, me), n = s.who.length > 2 ? plural(s.who.length, 'rival') : join(s.who.map(nm)); return s.d > 0 ? 'you lead by ' + s.d : s.d < 0 ? 'you are ' + (-s.d) + ' behind ' + n : 'you are level with ' + n; };

  /* ================================================================== DRAWN PARTS */
  function broom() {
    const g = uid('sb');
    return `<svg class="sx-bm" viewBox="0 0 64 30" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b98432"/><stop offset=".7" stop-color="#f0cd78"/><stop offset="1" stop-color="#fff0b8"/></linearGradient></defs>
      <path d="M21 17.500C14 13.500 6.500 12 1 13.500 3.200 16.500 3.600 21.500 1.400 26 7 26.800 14.500 25 21 22Z" fill="url(#${g})" stroke="#2c1a06" stroke-width="1.100" stroke-linejoin="round"/>
      <path d="M4.500 15.800 17 18.600M4.200 19.800H17M4.500 23.600 17 21" stroke="#7c5216" stroke-width=".9" fill="none" stroke-linecap="round"/>
      <rect x="18.600" y="16.600" width="4.600" height="6.400" rx="1.300" fill="var(--pc)" stroke="#2c1a06" stroke-width=".9"/>
      <path d="M23 19.800 61 16.800" stroke="#2c1a06" stroke-width="4.600" stroke-linecap="round"/><path d="M23 19.500 60.600 16.500" stroke="#c0884a" stroke-width="2.400" stroke-linecap="round"/><path d="M26 18.700 58 16.200" stroke="#f1cd96" stroke-width=".8" stroke-linecap="round" opacity=".7"/>
      <path class="sx-sc" d="M33 9.500C28 6 24.500 11.500 19 8.500 20.500 12 18 14.500 15 13.500 20 18.500 27 13 33 14.500Z" fill="var(--pc)" stroke="#2c1a06" stroke-width=".9" stroke-linejoin="round"/></svg>`;
  }
  /** a rider: the avatar on a broom. `av` is an avatar element */
  const rider = av => h('span.sx-rb', null, h('span.sx-ri', null, h('i.sx-st'), node(broom()), h('span.sx-av', null, av)));
  /** the picture on a flight card */
  const PIC = {
    glide: '<path class="sx-p" d="M8 30C34 24 60 21 88 20"/><path class="sx-p" d="M80 14 89 20 80.500 27"/><circle class="sx-o" cx="8" cy="30" r="3.500"/><path class="sx-w" d="M20 38h14M44 36h18"/>',
    dive: '<path class="sx-p" d="M8 8C28 8 26 38 48 38 66 38 74 24 88 10"/><path class="sx-p" d="M78 12 89 9 90 20"/><circle class="sx-o" cx="8" cy="8" r="3.500"/><path class="sx-w" d="M36 26v-8M43 30v-10M29 21v-6"/>',
    slip: '<path class="sx-q" d="M8 16C36 13 62 12 90 11"/><path class="sx-q" d="M82 6 91 11 82.500 17"/><circle class="sx-q sx-o2" cx="64" cy="12.500" r="4"/><path class="sx-p" d="M8 36C28 36 36 23 52 21"/><path class="sx-p" d="M45 15 53 21 45.500 27"/><circle class="sx-o" cx="8" cy="36" r="3.500"/>'
  };
  const pic = m => `<svg class="sx-g" viewBox="0 0 96 44" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PIC[m]}</svg>`;

  /* ================================================================== THE BOARD */
  function mount(T, v) {
    const me = v.me, order = T.rivals().map(p => p.id).concat([me]), N = order.length, kk = KK(), seat = {};
    const small = window.innerHeight < 700 || N > 4, SZ = small ? 22 : 24, BIG = window.innerHeight < 500 ? 46 : window.innerHeight < 700 ? (N > 4 ? 46 : 52) : N > 4 ? 54 : 62;
    const lapn = h('b'), ld = h('span.sx-ld'), postsEl = h('div.sx-posts'), lanes = h('div.sx-lanes'), course = h('div.sx-course', null, postsEl, lanes);
    const sky = h('div.sx-sky', null, h('div.sx-top', null, h('span.sx-lapn', null, lapn, h('i', null, 'of ' + kk.laps)), ld), course, h('div.sx-roofs'));
    /* the pit under the course: three flight cards while I choose, my own dice afterwards */
    const cards = h('div.sx-cards'), card = {}; let onPick = null;
    const RULE = { glide: '+' + kk.gb + ' on top', dive: 'each 1 costs ' + (-kk.one), slip: '+ half the fastest' };
    MOVES.forEach(m => {
      const n = m === 'glide' ? kk.g : m === 'dive' ? kk.d : kk.s, o = odds()[m], od = h('span.sx-co', null, m === 'slip' ? 'the wake decides' : 'often ' + o.a + ' to ' + o.b);
      const b = card[m] = h('button.sx-c', { 'data-m': m, 'data-pick': m, 'aria-pressed': 'false', onclick: () => { if (onPick) onPick(m); } },
        h('span.sx-cp', { html: pic(m) }), h('b', null, NAME[m]), h('span.sx-cd', null, Array.from({ length: n }, () => h('i')), h('u', null, plural(n, 'die', 'dice'))), h('span.sx-cr', null, RULE[m]), od);
      b.od = od; cards.appendChild(b);
    });
    const hd = h('div.sx-hd'), hk = h('i.sx-hk'), mvn = h('b.sx-mv'), fx = h('p.sx-fx'), hand = h('div.sx-hand', null, h('div.sx-hw', null, hk, hd, h('div.sx-hr', null, mvn, h('span', null, 'this lap'))), fx);
    const el = h('div.sx', { 'data-n': N, 'data-s': 'plan' }, sky, h('div.sx-pit', null, cards, hand));
    order.forEach((p, i) => {
      const s = seat[p] = { p, d: 0, n: 0, m: null, die: [], xd: [], big: [], bx: [], on: false, g: null };
      s.laps = h('span.sx-laps'); s.kd = h('i.sx-kd'); s.gp = h('span.sx-gp'); s.dc = h('span.sx-dc'); s.eq = h('b.sx-eq'); s.tot = h('b.sx-tot', null, '0'); s.pn = h('span.sx-pn'); s.lk = h('span.sx-lk'); s.gh = h('span.sx-gh'); s.fl = h('span.sx-fl');
      s.rd = h('span.sx-rd', { 'data-at': p }, rider(T.avatar(p, small ? 22 : 24)), s.pn, s.lk);
      s.air = h('div.sx-air', null, h('i.sx-tr'), h('i.sx-pj'), isMe(p) ? [h('i.sx-bw'), h('i.sx-bc')] : null, s.gh, s.rd, s.fl);
      s.el = vars(h('div.sx-lane' + (isMe(p) ? '.sx-me' : ''), { 'data-p': p }, h('div.sx-h', null, h('b.sx-nm', null, you(p)), s.laps, s.kd, s.dc, s.eq, h('span.sx-tt', null, s.gp, h('i.sx-kg', { html: Art.icon('crown', 15) }), s.tot)), s.air), Object.assign({ '--i': i }, cols(p)));
      lanes.appendChild(s.el);
    });
    const posts = {}, f2 = x => (Math.round(x * 100) / 100).toString();
    const api = {
      el, seat, hidesRivals: true, popY: '64%', cam: null, lap: 0, dealt: 0, fin: null, me,
      pct: d => (d - api.cam.lo) / (api.cam.hi - api.cam.lo) * 100,
      /** do something without the gliding transitions: a resting state, not a flight */
      quiet(fn) { if (api.q) return fn(); api.q = 1; el.classList.add('sx-now'); try { fn(); } finally { void el.offsetWidth; el.classList.remove('sx-now'); api.q = 0; } },
      stage(x) { el.dataset.s = x; },
      /** move the camera: the lantern spires and everything in the lanes slide to their new places together */
      setCam(c) {
        const old = api.cam; let fresh = false;
        for (let d = 0; d <= c.hi + 30; d += 10) if (!posts[d]) { fresh = true; posts[d] = h('i.sx-po', null, h('b', null, String(d))); if (old) vars(posts[d], { '--x': f2(api.pct(d)) }); postsEl.appendChild(posts[d]); }
        if (old && fresh) void el.offsetWidth; api.cam = c; el.dataset.z = c.hi - c.lo > 45 ? 'far' : 'near';
        for (const d in posts) { const x = api.pct(+d); vars(posts[d], { '--x': f2(x) }); posts[d].classList.toggle('sx-off', x < -2 || x > 103 || (c.hi - c.lo > 65 && d % 20 > 0)); }
        for (const p in seat) { api.at(p, seat[p].d); api.ghost(p, seat[p].g); } api.band(api.bandM);
      },
      at(p, d) { const s = seat[p]; s.d = d; vars(s.air, { '--x': f2(api.pct(d)), '--a': f2(Math.max(-16, api.pct(0))) }); },
      total(p, n, count) { const s = seat[p]; if (count && n !== s.n) { Art.countUp(s.tot, s.n, n, 700); again(s.tot, 'sx-bump'); } else s.tot.textContent = n; s.n = n; },
      laps(p, list, round) { const s = seat[p]; s.laps.innerHTML = ''; for (let i = 0; i < kk.laps; i++) { const x = list[i]; s.laps.appendChild(x ? h('span.sx-lp', { 'data-m': x.m || '', html: (x.m ? gly(x.m, 14) : '') + '<u>' + x.n + '</u>' }) : h('span.sx-lp.' + (i === round - 1 ? 'sx-cur' : 'sx-nil'))); } },
      lapNo(r) { api.lap = r; lapn.textContent = r >= kk.laps ? 'Last lap' : 'Lap ' + r; $('.sx-lapn i', el).textContent = r >= kk.laps ? '' : 'of ' + kk.laps; },
      /** who is in front, and by how much. won: the winners, once the race is over (a faster last lap decides between level riders) */
      rank(dist, won) {
        const ds = Object.values(dist), mx = Math.max(...ds), w = Object.keys(dist).filter(p => dist[p] === mx), any = ds.some(d => d < mx), second2 = Math.max(...ds.filter(d => d < mx), 0);
        for (const p in seat) { seat[p].el.classList.toggle('sx-lead', won && won.length < w.length ? won.includes(p) : any && w.includes(p)); const g = dist[p] - dist[me]; if (!isMe(p)) seat[p].gp.textContent = !mx ? '' : g > 0 ? g + ' ahead' : g < 0 ? -g + ' behind' : 'level'; }
        ld.textContent = won && won.length < w.length ? join(w.map(you)) + ' level on ' + mx : !any ? (mx ? 'All level' : 'Everyone on the line') : w.length > 1 ? (w.length > 2 ? plural(w.length, 'rider') : join(w.map(you))) + ' share the lead' : you(w[0]) + (isMe(w[0]) ? ' lead by ' : ' leads by ') + (mx - second2);
      },
      /** a rider's flight plan: how the broom sits, and the pennant ahead of it. how: 'pop' | 'peek' */
      plan(p, m, how) { const s = seat[p]; if (!s) return; m = m || null; const ch = s.m !== m; s.m = m; MOVES.forEach(x => s.rd.classList.toggle('sx-' + x, x === m)); if (m) api.seal(p, false); s.pn.dataset.m = s.kd.dataset.m = m || ''; s.pn.classList.toggle('sx-peek', how === 'peek'); if (ch || how) { s.pn.innerHTML = m ? gly(m, 15) : ''; s.kd.innerHTML = m ? gly(m, 15) : ''; if (m && how) pop(s.pn, 1.3); } },
      /** my own lane shows how far the chosen plan usually carries */
      band(m) {
        const s = seat[me], o = m && odds()[m]; api.bandM = m || null; s.air.dataset.b = s.gp.dataset.b = m || ''; s.gp.textContent = o ? (m === 'slip' ? '+' + kk.s + ' to ' + 5 * kk.s + ' or a Surge, and the wake' : 'often +' + o.a + ' to ' + o.b) : ''; if (!o || !api.cam) return;
        vars(s.air, { '--w0': f2(api.pct(s.d + o.lo)), '--w1': f2(api.pct(s.d + o.hi)), '--c0': f2(api.pct(s.d + o.a)), '--c1': f2(api.pct(s.d + o.b)) });
      },
      cards: { on(f) { onPick = f; cards.classList.toggle('sx-live', !!f); }, set(m) { for (const x in card) { card[x].classList.toggle('on', x === m); card[x].setAttribute('aria-pressed', String(x === m)); } cards.classList.toggle('sx-set', !!m); }, slip(t) { card.slip.od.textContent = t; } },
      /** put this lap's dice into the lanes (and mine, big, into my hand). Returns the slots for T.roll */
      deal(rolls, instant) {
        const slots = [], mine = seat[me].m; api.dealt = api.lap; hd.innerHTML = ''; mvn.textContent = ''; fx.textContent = ''; hk.dataset.m = mine || ''; hk.innerHTML = mine ? gly(mine, 22) : '';
        for (const p of order) {
          const s = seat[p], r = rolls[p]; s.dc.innerHTML = ''; s.die = []; s.xd = []; s.big = []; s.bx = []; s.eq.textContent = ''; if (!r) continue;
          r.dice.forEach((f, i) => { const d = T.die(instant ? f : null, { size: SZ, pid: p, yaw: i % 2 ? -.12 : .12 }); s.die.push(d); s.dc.appendChild(h('span.sx-d', null, d)); if (!isMe(p) && !instant) slots.push({ el: d, face: f, color: T.dieColor(p), delay: 120 + i * 60 }); });
          if (isMe(p)) r.dice.forEach((f, i) => { const d = T.die(instant ? f : null, { size: BIG, pid: p, yaw: [-.14, .1, .18][i % 3] }), slot = h('span.sx-ds', null, d, h('i.sx-dt')); hd.appendChild(slot); s.big.push({ el: d, slot }); if (!instant) slots.push({ el: d, face: f, color: T.dieColor(p), main: true, delay: i * 90, onLand: () => { if (s.die[i]) s.die[i].set(f); } }); });
          if (instant) api.dice(p, r, true);
        }
        hd.dataset.c = hd.children.length; return slots;
      },
      /** the dice as they lie now: rerolled faces, extra dice, Surge dice. Never adds a die twice */
      dice(p, r, quiet) {
        const s = seat[p]; if (!s || !r) return; r.dice.forEach((f, i) => { if (s.die[i] && s.die[i].face !== f) s.die[i].set(f); if (s.big[i] && s.big[i].el.face !== f) s.big[i].el.set(f); });
        const ex = (r.extra || []).concat(...(r.chains || []));
        while (s.xd.length < ex.length) { const f = ex[s.xd.length], d = T.die(f, { size: SZ, color: 'gold' }), w = h('span.sx-d.sx-x', null, d); s.xd.push(d); s.dc.appendChild(w); if (!quiet) pop(w, 1.4);
          if (isMe(p)) { const b = T.die(f, { size: Math.round(BIG * .72), color: 'gold' }), w2 = h('span.sx-ds.sx-x', null, b, h('i.sx-dt')); s.bx.push({ el: b, slot: w2 }); hd.appendChild(w2); hd.dataset.c = hd.children.length; if (!quiet) pop(w2, 1.3); } }
      },
      bonus(p) { if (api.fin && api.fin[p]) api.dice(p, api.fin[p]); },
      dieEl: (p, ref) => seat[p] && seat[p].die[+String(ref).slice(1)],
      ghost(p, g) { const s = seat[p]; s.g = g == null ? null : g; s.air.classList.toggle('sx-proj', g != null && g !== s.d); if (g == null || !api.cam) return; vars(s.air, { '--g': f2(api.pct(g)) }); s.gh.textContent = g; },
      /** the sums beside the dice and the ghosts where everybody would land. moves: what was really flown, once known */
      read(kinds, rolls, moves) {
        const pr = project(kinds, rolls), mv = moves || pr.mv, wk = moves ? wakeOf(kinds, moves) : pr;
        for (const p of order) {
          const s = seat[p], r = rolls[p]; if (!r) continue; const m = kinds[p], mark = (w, f, base) => { w.classList.toggle('sx-bad', m === 'dive' && f === 1 && !r.sf); w.classList.toggle('sx-six', f === 6 && base); };
          s.die.forEach((d, i) => mark(d.parentNode, r.dice[i], true)); s.xd.forEach(d => mark(d.parentNode, d.face, false));
          s.eq.textContent = '+' + mv[p]; s.eq.classList.toggle('sx-wk', m === 'slip'); s.el.classList.toggle('sx-fast', wk.lead === p && Object.values(kinds).includes('slip')); api.ghost(p, s.d + mv[p]);
          if (!isMe(p)) continue;
          s.big.forEach((b, i) => { const f = r.dice[i], t = $('.sx-dt', b.slot); mark(b.slot, f, true); t.textContent = m === 'dive' && f === 1 && !r.sf ? String(kk.one).replace('-', '−') : f === 6 && !(r.chains || []).length ? 'Surge' : ''; });
          s.bx.forEach(b => { mark(b.slot, b.el.face, false); $('.sx-dt', b.slot).textContent = m === 'dive' && b.el.face === 1 && !r.sf ? String(kk.one).replace('-', '−') : ''; });
          mvn.textContent = '+' + mv[p]; if (moves) again(mvn, 'sx-bump');
          const fs = faces(r), ones = m === 'dive' && !r.sf ? fs.filter(f => f === 1).length : 0, parts = fs.map(f => (m === 'dive' && f === 1 && !r.sf ? kk.one : f)), txt = parts.map((x, i) => (i ? (x < 0 ? ' − ' : ' + ') : x < 0 ? '−' : '') + Math.abs(x)).join('');
          const com = kk.plus * sum((r.chains || []).map(c => c.length)), magic = mv[p] - Math.max(0, sum(parts) + com + (m === 'glide' ? kk.gb : 0) + (m === 'slip' ? wk.wake : 0)), tail = (com ? ', and ' + com + ' by the comet' : '') + (magic ? (magic > 0 ? ', and ' + magic + ' by magic' : ', less ' + (-magic) + ' by magic') : '');
          fx.textContent = m === 'glide' ? txt + ', and ' + kk.gb + ' for the glide' + tail : m === 'dive' ? txt + (ones ? ': ' + (ones > 1 ? 'the 1s drag' : 'the 1 drags') + ' you back' : ': a clean dive') + tail
            : wk.best == null ? txt + ': nobody to follow' + tail : txt + ', and ' + wk.wake + ' from ' + (wk.lead ? nm(wk.lead) + '’s' : 'the') + ' wake (half of ' + wk.best + ')' + tail;
        }
        return { mv, wk };
      },
      /** one rider flies to a new place; the trail grows behind, the total counts up */
      fromD: p => seat[p].d0,
      fly(p, to, ms) { const s = seat[p]; s.d0 = s.d; const ri = $('.sx-ri', s.rd), dy = s.m === 'dive' ? 9 : s.m === 'slip' ? 3 : -5; if (to !== s.d) anim(ri, [{ transform: 'translateY(0)' }, { transform: `translateY(${dy}px) rotate(${s.m === 'dive' ? 10 : -3}deg)`, offset: .42 }, { transform: 'translateY(0)' }], { duration: ms, easing: 'ease-in-out', fill: 'none' }); vars(s.air, { '--T': ms + 'ms' }); s.rd.classList.add('sx-fly'); s.air.classList.remove('sx-proj'); s.g = null; api.at(p, to); api.total(p, to, true); setTimeout(() => { s.rd.classList.remove('sx-fly'); s.air.style.removeProperty('--T'); if (el.isConnected && to !== api.fromD(p)) { const c = at(s.rd); Art.fx.sparkle(c.x, c.y, { color: T.color(p).l, count: 5 }); } }, ms + 60); },
      flag(p, text, kind) { const s = seat[p]; s.fl.innerHTML = ''; s.fl.dataset.k = kind || ''; s.fl.classList.toggle('sx-rt', api.pct(s.d) < 52); if (text) { const x = h('b', null, text); s.fl.appendChild(x); pop(x, 1.2); } },
      /** the resting course for a set of distances: camera, riders, totals, lap chips. Clears plans, dice and ghosts */
      base(dist, round, ci) {
        const hs = hist(ci); api.fin = null; api.dealt = 0;
        api.quiet(() => { for (const p of order) { const s = seat[p]; s.d = dist[p] || 0; s.g = null; s.air.classList.remove('sx-proj'); s.el.classList.remove('sx-fast'); s.rd.classList.remove('sx-fly'); api.flag(p, ''); } el.classList.remove('sx-rev'); api.bandM = null; api.setCam(camOf(dist));
          for (const p of order) { const s = seat[p]; api.total(p, dist[p] || 0); api.laps(p, (hs[p] || []).slice(0, round - 1), round); api.plan(p, null); s.dc.innerHTML = ''; s.die = []; s.xd = []; s.big = []; s.bx = []; s.eq.textContent = ''; }
          api.lapNo(round); api.rank(dist); hd.innerHTML = ''; hk.innerHTML = ''; mvn.textContent = ''; fx.textContent = ''; });
      },
      /** a wax seal on a rival's flight plan: who has locked in (never what) */
      seal(p, on, stamp) { const s = seat[p]; on = !!on; if (!s || isMe(p) || s.on === on) return; s.on = on; s.lk.innerHTML = ''; s.el.classList.toggle('sx-sealed', on); if (!on) return; const x = Art.seal({ color: T.color(p).d, glyph: 'spark', size: 30 }); if (stamp) { x.classList.add('seal-stamp'); snd('seal', { vol: .3 }); } s.lk.appendChild(x); },
      unseal() { for (const p in seat) api.seal(p, false); },
      locks(v2) { const st = v2.step, t = st && st.type, open = v2.ch && v2.ch.id === 'spire' && !v2.ch.revealed; for (const p of order) api.seal(p, open && (t === 'choose' ? P(p).locked && st.who.includes(p) : t === 'peek' && !seat[p].m), t === 'choose'); },
      update(v2) { api.locks(v2); },
      sync(v2) {
        const ch = v2.ch; if (!ch || ch.id !== 'spire') return; const st = v2.step, t = st && st.type, own = ch.choices[me], hs = hist(v2.term.ci);
        api.quiet(() => { api.base(ch.data.dist, ch.round, v2.term.ci); api.cards.set(own ? own.move : null); el.classList.remove('locked');
        const prev = ch.round > 1 ? Math.max(-1, ...order.filter(p => p !== me && hs[p] && hs[p][ch.round - 2] && hs[p][ch.round - 2].m !== 'slip').map(p => hs[p][ch.round - 2].n)) : -1;
        api.cards.slip(prev >= 0 ? 'last lap: +' + Math.floor(prev / 2) : 'the wake decides');
        if (ch.revealed) {
          const kinds = {}; for (const p of order) if (ch.choices[p]) { kinds[p] = ch.choices[p].move; api.plan(p, kinds[p]); }
          if (ch.rolls && Object.keys(ch.rolls).length) { api.stage('roll'); api.quiet(() => { api.deal(ch.rolls, true); api.read(kinds, ch.rolls); }); } else api.stage('wait');
        } else { api.stage('plan'); if (own) { api.plan(me, own.move); if (!(v2.choices && ['choose', 'peek'].includes(t))) { el.classList.add('locked'); api.band(own.move); } } }
        }); api.locks(v2);
      },
      destroy() { onPick = null; }
    };
    api.setCam(camOf(Object.fromEntries(order.map(p => [p, 0])))); api.lapNo(1);
    return api;
  }

  /* ================================================================== CHOOSING */
  const SAY = { glide: () => 'Glide: ' + plural(KK().g, 'die', 'dice') + ' and a steady +' + KK().gb, dive: () => 'Dive: ' + plural(KK().d, 'die', 'dice') + ', but every 1 drags you back ' + (-KK().one), slip: () => 'Slipstream: one die, plus half the fastest Glide or Dive' };
  const TINT = { glide: '#7fe3cf', dive: '#ffa05a', slip: '#c9adff' };
  const GO = { glide: 'Glide this lap', dive: 'Dive this lap', slip: 'Ride the slipstream' };
  function choose(T, c, v, B, looking) {
    const S = T.sel, ch = v.ch, me = v.me, last = ch.round >= KK().laps;
    const paint = how => { B.cards.set(S.move || null); B.plan(me, S.move || null, how); B.band(S.move || null);
      if (!looking || how) T.say(S.move ? SAY[S.move]() : ch.round === 1 ? 'Three laps over the rooftops. How will you fly the first?' : (last ? 'Last lap: ' : 'Lap ' + ch.round + ': ') + gapText(ch.data.dist, me)); };
    B.stage('plan'); B.cards.on(m => { if ((T.ctl && T.ctl.locked) || S.move === m) return; S.move = m; snd(m === 'dive' ? 'whoosh' : 'flip', { vol: .6, pitch: m === 'slip' ? 1.3 : 1 }); buzz(8); paint('pop'); T.changed(); }); paint();
    return { valid: () => !!S.move, value: () => ({ move: S.move }), label: () => (S.move ? GO[S.move] : 'Choose your flight'), hint: 'Tap Glide, Dive or Slipstream', lockedLabel: 'Flight plan sealed',
      onLock() { B.el.classList.add('locked'); }, onUnlock() { B.el.classList.remove('locked'); }, destroy() { B.cards.on(null); B.el.classList.remove('locked'); B.band(null); } };
  }
  const look = Object.assign((B, info) => { for (const p in info) if (info[p] && info[p].choice) B.plan(p, info[p].choice.move, 'peek'); }, { say: info => join(Object.keys(info).filter(p => info[p] && info[p].choice).map(p => nm(p) + ' will ' + VERB[info[p].choice.move][0])) });

  /* ================================================================== THE BEATS */
  /* "You dive. Ben glides. Cleo and Dev slipstream." */
  function called(choices, me) {
    const out = [], mine = choices[me] && choices[me].move; if (mine) out.push('You ' + VERB[mine][0]);
    for (const m of MOVES) { const w = Object.keys(choices).filter(p => p !== me && choices[p].move === m); if (w.length) out.push((w.length > 2 ? plural(w.length, 'rider') : join(w.map(nm))) + ' ' + VERB[m][w.length > 1 ? 0 : 1]); }
    return Object.keys(choices).every(p => choices[p].move === 'slip') ? 'Everyone slipstreams, and there is nobody to follow!' : out.join('. ') + '.';
  }
  const landing = (B, mv, me) => { const tot = {}; for (const p in B.seat) tot[p] = B.seat[p].d + (mv[p] || 0); return tot; };
  const beats = {
    async reveal(T, b, B) {
      const e = b.find('reveal'), ch = b.ch; if (!e || !B || !ch) return; T.ctlEl.innerHTML = ''; const me = T.v.me, mine = e.choices[me] && e.choices[me].move;
      B.base(ch.data.dist, e.round, e.ci); B.stage('wait'); B.el.classList.add('locked'); B.cards.set(mine || null); if (mine) B.plan(me, mine);
      for (const p in B.seat) if (e.choices[p]) B.seal(p, true);
      T.say('Brooms up…'); B.el.classList.add('sx-rev'); snd('heartbeat'); buzz(H.heart); await b.wait(750); snd('heartbeat', { vol: 1.15 }); snd('drumroll', { vol: .3 }); await b.wait(1350);
      B.unseal(); B.el.classList.remove('sx-rev'); Object.keys(B.seat).forEach((p, i) => { if (e.choices[p]) setTimeout(() => { if (!B.el.isConnected) return; B.plan(p, e.choices[p].move, 'pop'); const c = at(B.seat[p].pn); Art.fx.sparkle(c.x, c.y, { color: TINT[e.choices[p].move], count: 7 }); }, i * 70); });
      snd('reveal', { vol: .7 }); snd('whoosh', { vol: .4 }); buzz(H.double); T.say(called(e.choices, me)); await b.wait(2100); await T.playCasts(b, b.all('cast').filter(x => x.when !== 'tweak'));
    },
    async roll(T, b, B) {
      const e = b.find('roll'), ch = b.ch; if (!e || !B || !ch) return; T.ctlEl.innerHTML = ''; const me = T.v.me, m = e.moves[me];
      B.base(ch.data.dist, e.round, e.ci); for (const p in e.moves) B.plan(p, e.moves[p]); B.cards.set(m || null); B.stage('roll'); const slots = B.deal(e.rolls);
      T.say(m ? SAY[m]() : 'The dice fly'); await b.wait(250); snd('whoosh', { vol: .3 }); await T.roll(slots, { duration: 1700 }); for (const p in e.rolls) B.dice(p, e.rolls[p], true);
      const r = B.read(e.moves, e.rolls), tot = landing(B, r.mv, me), six = e.rolls[me] && e.rolls[me].dice.includes(6); snd('count', { vol: .5 }); b.hurry();
      if (m) T.say('You would land on ' + tot[me] + ': ' + gapText(tot, me).replace(/^you are /, '').replace(/^you lead/, 'in front') + (six ? '. And a six will Surge' : '')); await b.wait(5700);
    },
    async tweaks(T, b, B) { await T.playTweaks(b, B); },
    async score(T, b, B) {
      const e = b.find('spire'); if (!e || !B) return; T.ctlEl.innerHTML = ''; const me = T.v.me, kk = KK(), last = e.round >= kk.laps, before = {}, ids = Object.keys(B.seat).filter(p => e.moves[p] != null); for (const p of ids) before[p] = e.dist[p] - e.moves[p];
      /* a phone that comes in here (a refresh, or a board that never saw the roll) is set up as the roll left it */
      if (B.lap !== e.round || B.dealt !== e.round) { B.base(before, e.round, e.ci); for (const p of ids) B.plan(p, e.choice[p]); B.cards.set(e.choice[me] || null); B.quiet(() => B.deal(e.rolls, true)); }
      B.stage('go'); B.el.classList.add('locked'); B.fin = e.rolls;
      /* 1. what the Tweak window did: rerolled dice tumble again, then Surge dice drop in beside them */
      const luck = b.events.some(x => x.t === 'surge' || x.t === 'fizzle'), quiet = Object.assign(Object.create(b), { events: b.events.filter(x => x.t !== 'surge' && x.t !== 'fizzle'), all: t => (t === 'surge' || t === 'fizzle' ? [] : b.all(t)) });
      T.playTweaks(quiet, B).catch(() => {}); let t = 120;
      const re = []; for (const p of ids) { const s = B.seat[p], r = e.rolls[p]; r.dice.forEach((f, i) => { if (isMe(p) && s.big[i] && s.big[i].el.face !== f) re.push({ el: s.big[i].el, face: f, color: T.dieColor(p), main: true, onLand: () => { if (s.die[i]) s.die[i].set(f); } }); else if (!isMe(p) && s.die[i] && s.die[i].face !== f) re.push({ el: s.die[i], face: f, color: T.dieColor(p) }); }); }
      if (re.length) { T.say('Sparks fly: some dice roll again'); T.roll(re, { duration: 600 }).catch(() => {}); t = 780; }
      if (luck) { await b.wait(t); T.playLuck(b, B).catch(() => {}); t += 420; }
      await b.wait(t); for (const p of ids) B.dice(p, e.rolls[p]); const wk = B.read(e.choice, e.rolls, e.moves).wk; for (const p of ids) if (e.choice[p] === 'dive' && !e.rolls[p].sf && faces(e.rolls[p]).includes(1)) { const c = at(B.seat[p].rd); Art.fx.smoke(c.x, c.y, { count: isMe(p) ? 9 : 5, color: '#7a4a52' }); } t += re.length || luck ? 240 : 130;
      /* 2. Gliders and Divers fly together, and the camera follows the field */
      const first = ids.filter(p => e.choice[p] !== 'slip'), slip = ids.filter(p => e.choice[p] === 'slip'), F1 = 820, F2 = 700;
      await b.wait(t); B.setCam(camOf(e.dist, last ? 8 : 20)); for (const p of first) B.fly(p, e.dist[p], F1);
      if (first.length) { t += F1; snd('whoosh', { vol: .7 }); if (first.includes(me)) buzz(H.double); T.say(slip.length ? 'Gliders and Divers go first…' : last ? 'The last lap!' : 'Away they go!'); }
      /* 3. then the Slipstreamers, each pulled along by the fastest of them */
      if (slip.length) {
        await b.wait(t + 40);
        if (wk.lead && B.seat[wk.lead]) { const from = B.seat[wk.lead].rd; for (const p of slip) Art.fx.glowTo(from, B.seat[p].rd, { count: 4, color: T.color(wk.lead).l }); T.say(you(wk.lead) + (isMe(wk.lead) ? ' leave' : ' leaves') + ' a wake worth +' + wk.wake); } else T.say('Nobody to follow: the Slipstreamers drift');
        await b.wait(t + 260); for (const p of slip) B.fly(p, e.dist[p], F2); snd('whoosh', { vol: .55, pitch: 1.35 }); if (slip.includes(me)) buzz(H.double); t += 260 + F2;
      }
      await b.wait(t + 80);
      /* 4. where that leaves everybody */
      const hs = hist(e.ci); for (const p of ids) B.laps(p, (hs[p] || []).slice(0, e.round), e.round + 1); const mx = Math.max(...ids.map(p => e.dist[p])), level = ids.filter(p => e.dist[p] === mx), quick = Math.max(...level.map(p => e.moves[p])), win = level.filter(p => e.moves[p] === quick), mv = e.moves[me]; B.rank(e.dist, last ? win : null); snd('count', { vol: .6 });
      if (last) {
        for (const p of win) { const c = at(B.seat[p].rd); Art.fx.burst(c.x, c.y, { color: T.color(p).c, radius: 120, count: 26 }); B.flag(p, 'Home first', 'win'); } const f = later('fastest-lap'), sp = '+' + plural(k('SPIRE_FASTEST_SPARK', 1), 'Spark'); if (f && B.seat[f.p] && !win.includes(f.p)) B.flag(f.p, 'Fastest lap: ' + sp, 'fast'); else if (f && B.seat[f.p]) B.flag(f.p, 'Home first · fastest lap', 'win');
        const end = win.length < level.length ? 'Level on ' + mx + ': ' + (win.length > 1 ? 'the faster last lap puts ' + join(win.map(T.name)) + ' first' : (isMe(win[0]) ? 'your' : nm(win[0]) + '’s') + ' faster last lap decides it') : win.length > 1 ? join(win.map(you)) + ' cross the last spire together' : isMe(win[0]) ? 'You win the race with ' + mx + '!' : nm(win[0]) + ' wins the race with ' + mx; T.say(end + (f && win.includes(f.p) ? (/!$/.test(end) ? ' ' : '. ') + 'Fastest lap: ' + sp : '')); if (win.includes(me)) { snd('success'); buzz(H.surge); } else snd('gong', { vol: .35, pitch: 1.4 });
      } else if (mv != null) T.say('You fly ' + mv + ': ' + gapText(e.dist, me));
      b.hurry(); await b.wait(3950);
    }
  };

  /* ================================================================== THE TITLE CARD */
  function demo(el, T) {
    return T.loop(el, async s => {
      const cap = h('b.dm-c'), course = h('div.sx-course.sx-dmc'), L = [['owl+none', 3, 'glide'], ['fox+beret', 0, 'dive'], ['hare+none', 1, 'slip']].map(([a, c, m], i) => {
        const col = Art.playerColor(c), dc = h('span.sx-dc'), pn = h('span.sx-pn', { html: gly(m, 15) }), rd = h('span.sx-rd', null, rider(Art.avatar(a, { size: 22, color: c })), pn), air = vars(h('div.sx-air', null, h('i.sx-tr'), rd, dc), { '--x': 0, '--a': 0, '--pc': col.c, '--pd': col.d, '--pl': col.l, '--i': i });
        return { air, dc, rd, show() { pn.dataset.m = m; rd.classList.add('sx-' + m); pop(pn, 1.3); }, to(x, ms) { vars(air, { '--x': x, '--T': ms + 'ms' }); rd.classList.add('sx-fly'); setTimeout(() => rd.classList.remove('sx-fly'), ms); }, dice(fs, bad) { dc.innerHTML = ''; fs.forEach((f, j) => { const w = h('span.sx-d' + (bad === j ? '.sx-bad' : ''), null, Art.die(f, { size: 22, color: 'p' + c, yaw: .1 })); dc.appendChild(w); pop(w, 1.3); }); } };
      });
      course.append(h('div.sx-posts', null, [0, 5, 10].map(d => vars(h('i.sx-po', null, h('b', null, String(d))), { '--x': d / 13 * 100 }))), h('div.sx-lanes', null, L.map(l => l.air)));
      el.append(h('div.sx.sx-dm', null, course), cap); const X = n => n / 13 * 100;
      cap.textContent = 'Each lap, everyone picks a flight in secret'; await s(2400);
      cap.innerHTML = 'Glide: 4 + 3, and a steady +2: <u>9</u>'; L[0].show(); L[0].dice([4, 3]); await s(900); L[0].to(X(9), 900); await s(2300);
      cap.innerHTML = 'Dive: 5 + 5, but the 1 drags you back 3: <u>7</u>'; L[1].show(); L[1].dice([5, 5, 1], 2); await s(1000); L[1].to(X(7), 900); await s(2500);
      cap.innerHTML = 'Slipstream: 4, plus half the fastest: <u>8</u>'; L[2].show(); L[2].dice([4]); await s(900); const c = Art.fx.center(L[0].rd); if (el.isConnected && c.x) Art.fx.glowTo(L[0].rd, L[2].rd, { count: 3, color: '#d3e4ff' }); await s(450); L[2].to(X(8), 800); await s(2300);
      cap.textContent = 'Three laps. The farthest flyer wins.'; await s(2100);
    });
  }

  UI.registerChallenge('spire', {
    pitch: ['Three laps over the rooftops. Each lap you secretly Glide, Dive or Slipstream.', 'Diving throws three dice, but every 1 drags you back. Slipstreaming rides the wake of the fastest flyer.'],
    caption: 'Safe, bold, or sneaky?',
    note(r, e) { const hs = hist(e.ci)[r.p] || [], laps = hs.filter(Boolean); if (!laps.length) return ''; return laps.map(x => NAME[x.m] + ' ' + x.n).join(', ') + (e.extra && e.extra.fastest === r.p ? ' · fastest lap' : ''); },
    demo, mount,
    steps: {
      choose,
      /* the Second Look. "Keep" is measured against the choice the table holds, so a change survives a refresh */
      peek(T, c, v, B) { const ctl = second(choose, look)(T, c, v, B), own = (v.ch.choices[v.me] || {}).move, same = () => T.sel.move === own; ctl.value = () => (same() ? null : { move: T.sel.move }); ctl.label = () => (same() ? 'Keep my choice' : 'Change it'); return ctl; },
      tweak(T, c, v, B) {
        const s = B.seat[v.me], r = v.ch.rolls[v.me], m = (v.ch.choices[v.me] || {}).move, one = m === 'dive' && r && r.dice.includes(1);
        return T.tweakCtl(c, { dice: s.big.map((d, i) => ({ ref: 'd' + i, el: d.el, hit: d.slot })), title: !(c.sparks > 0) ? 'Any last-moment magic?' : one ? 'That 1 drags you back. Reroll it for a Spark?' : 'Tap a die to reroll it for a Spark' });
      }
    },
    watch: { peek(T) { T.say('Somebody is taking a second look…'); return { text: 'Hold your breath' }; } },
    beats
  });
})();
