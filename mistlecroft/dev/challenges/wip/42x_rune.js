/* MISTLECROFT — Rune Weaving (CHALLENGES builder). A loom: this round's runes hang from its beam as stone tablets on threads, each
   tagged with what it would add to my weave and with a dot for every rival it suits best. Claims drop under the runes, tangles roll
   off in the weavers' own frames, and every frame shows four slots, the pattern in it and its worth. Styles: src/42x_rune.css. */
(function () {
  'use strict';
  if (!UI.Table || !UI.registerChallenge || !UI.ChKit) return;
  const T = UI.Table, C = T.C, K = T.K, H = T.H, vars = Art.vars, isMe = T.isMe, P = T.P, snd = T.snd, buzz = T.buzz, icon = T.icon, anim = T.anim;
  const { node, locker, second, token, cols, pop, again, at, lastEv, later, k, sum, uid, ic, nm, clone } = UI.ChKit;
  const plural = T.plural, join = T.join;
  void C; void K; void P; void icon; void node; void uid; void ic; void clone;

  /* ------------------------------------------------------------------ the sums */
  const PAT = () => k('RUNE_PATTERNS', { pair: 3, twoPair: 7, run3: 6, three: 9, run4: 12, four: 15 }), ROUNDS = () => k('RUNE_ROUNDS', 4);
  const LADDER = ['pair', 'run3', 'twoPair', 'three', 'run4', 'four'], RANK = ['four', 'run4', 'three', 'twoPair', 'run3', 'pair'];
  const NAME = { pair: 'Pair', twoPair: 'Two Pair', run3: 'Run of 3', three: 'Three of a Kind', run4: 'Run of 4', four: 'Four of a Kind' };
  const SHORT = { pair: 'Pair', twoPair: 'Two Pair', run3: 'Run of 3', three: '3 of a Kind', run4: 'Run of 4', four: '4 of a Kind' };
  const FCOL = [null, '#8fbcff', '#63dccb', '#a4e37c', '#ffd75e', '#ffa45c', '#ff86b0'];
  /** a weave read like the engine does: every pattern in it, the best one, which runes make it, and its worth */
  function read(runes) {
    const cnt = {}; for (const f of runes) cnt[f] = (cnt[f] || 0) + 1;
    const c = Object.values(cnt).sort((a, b) => b - a), faces = Object.keys(cnt).map(Number).sort((a, b) => a - b), Pt = PAT();
    let run = 1, best = faces.length ? 1 : 0, end = faces[0]; for (let i = 1; i < faces.length; i++) { run = faces[i] === faces[i - 1] + 1 ? run + 1 : 1; if (run > best) { best = run; end = faces[i]; } }
    const has = { pair: c[0] >= 2, twoPair: c[0] >= 2 && c[1] >= 2, run3: best >= 3, three: c[0] >= 3, run4: best >= 4, four: c[0] >= 4 };
    let name = null, v = 0; for (const n of RANK) if (has[n] && Pt[n] > v) { v = Pt[n]; name = n; }
    let inn = runes.map(() => false);
    if (name === 'run3' || name === 'run4') { const used = {}; inn = runes.map(f => { if (f > end - best && f <= end && !used[f]) { used[f] = 1; return true; } return false; }); }
    else if (name === 'twoPair') inn = runes.map(f => cnt[f] >= 2);
    else if (name) { const top = faces.filter(f => cnt[f] === c[0]).pop(); inn = runes.map(f => f === top); }
    return { has, name, v, inn, sum: sum(runes), total: sum(runes) + v };
  }
  /** every pattern that this weave can still become with `left` more runes */
  const reachMemo = {};
  function reach(runes, left) {
    left = Math.max(0, Math.min(left, 4 - runes.length)); const key = runes.slice().sort().join('') + '/' + left; if (reachMemo[key]) return reachMemo[key];
    const out = {}, go = (r, n) => { if (!n) { const x = read(r).has; for (const q in x) if (x[q]) out[q] = 1; return; } for (let f = 1; f <= 6; f++) go(r.concat([f]), n - 1); };
    go(runes, left); return (reachMemo[key] = out);
  }
  const logEv = (t, round) => { const L = (Net.state && Net.state.log) || []; for (let i = L.length - 1; i >= 0; i--) if (L[i].t === t && L[i].round === round) return L[i]; return null; };
  const evOf = (b, t) => b.find(t) || later(t);
  const names = (ids, me) => join(ids.map(p => (isMe(p) ? (me || 'you') : nm(p))));
  const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);

  /** a rune: a stone tablet with its number and as many beads */
  const tab = (f, cls) => h('span.rn-t' + (cls ? '.' + cls : ''), { 'data-f': f || 0 }, h('b', null, f ? String(f) : ''), h('i', null, Array.from({ length: f || 0 }, () => h('u'))));
  const LEN = [16, 30, 10, 24, 14, 32, 20];

  UI.registerChallenge('rune', {
    pitch: ['Runes tumble onto the loom and everyone secretly claims one. Two claims on the same rune mean a roll-off.', 'Weave up to four runes into pairs, sets and runs: their sum, plus your best pattern.'],
    caption: 'Claim what the others will not, and weave a pattern.',
    note(r) { const e = lastEv('rune-final'); if (!e || !e.runes || !e.runes[r.p]) return plural(r.score, 'point'); const u = e.runes[r.p].slice().sort((a, b) => a - b), pt = (e.patterns || {})[r.p], mg = r.score - ((e.score || {})[r.p] == null ? r.score : e.score[r.p]);   // spells cast without a roll-off count at the very end
      return (u.length ? 'Wove ' + u.join(' ') : 'Wove nothing') + (pt && pt.name ? ', ' + NAME[pt.name] + ' +' + pt.v : '') + (mg ? ', magic ' + T.signed(mg) : '') + ' · ' + plural(r.score, 'point'); },

    mount(T, v) {
      const me = v.me, ord = T.order().map(p => p.id), riv = ord.slice(1), N = ord.length, R = ROUNDS(), seat = {};
      const el = h('div.rn', { 'data-n': riv.length, 'data-s': 'choose' }), pips = h('span.rn-pp'), inf = h('span.rn-inf');
      const row = h('div.rn-row'), capEl = h('p.rn-c'), fx = h('div.rn-fx'), rv = h('div.rn-rv', { 'data-c': Math.min(3, riv.length) });
      const loom = h('div.rn-loom', null, h('div.rn-beam', null, h('i'), h('i')), row);
      let onPick = null, hang = [];
      const mk = p => { const s = seat[p] = { p, runes: [] }; s.slots = Array.from({ length: 4 }, () => h('span.rn-s')); s.wv = h('div.rn-wv', null, s.slots); s.pat = h('span.rn-pat'); s.pt = h('b.rn-pt', null, '0'); s.db = h('span.rn-db'); s.lk = h('span.rn-lk'); return s; };
      riv.forEach(p => { const s = mk(p); s.el = vars(h('div.rn-r', { 'data-at': p }, h('div.rn-rh', null, T.avatar(p, 26), h('b.rn-nm', null, nm(p)), s.lk, s.pt), s.wv, s.pat, s.db), cols(p)); rv.appendChild(s.el); });
      const m = mk(me); m.sumEl = h('span.rn-sum'); m.lad = h('div.rn-lad', null, LADDER.map(n => h('span', { 'data-p': n }, h('i', null, SHORT[n]), h('b', null, '+' + PAT()[n]))));
      m.el = vars(h('div.rn-me', { 'data-at': me }, h('div.rn-mh', null, h('span.lbl', null, 'Your weave'), m.sumEl, m.pt), h('div.rn-mw', null, m.wv, m.db), m.pat, m.lad), cols(me));
      el.append(h('div.rn-top', null, h('span.lbl', null, 'Round'), pips, inf), loom, capEl, rv, m.el, fx);
      /* my frame folds into one line where room is short: small phones, landscape, or two rows of rivals */
      const mq = window.matchMedia ? window.matchMedia('(max-height:700px) and (orientation:portrait),(orientation:landscape) and (max-height:500px)') : null, fit = () => el.classList.toggle('rn-cm', riv.length >= 4 || !!(mq && mq.matches));
      fit(); if (mq && mq.addEventListener) mq.addEventListener('change', fit);

      const api = { el, seat, ord, N, R, fx, hidesRivals: true, popY: '47%', round: 0, offerRound: 0, left: R, hang,
        stage(x) { el.dataset.s = x; },
        cap(t) { capEl.textContent = t || ''; capEl.classList.toggle('rn-none', !t); },
        on(f) { onPick = f || null; el.classList.toggle('rn-pick', !!f); hang.forEach(x => { if (f && !x.taken) x.el.dataset.pick = '1'; else delete x.el.dataset.pick; }); },
        rounds(r) { api.round = r; pips.innerHTML = ''; for (let i = 1; i <= R; i++) pips.appendChild(h('i' + (i < r ? '.rn-done' : i === r ? '.rn-cur' : ''), null, String(i))); inf.textContent = r >= R ? 'the last one' : 'of ' + R; },
        /** hang these runes on the loom */
        offer(faces, round) {
          row.innerHTML = ''; hang = api.hang = (faces || []).map((f, i) => { const x = { i, face: f, n: 0, who: [], want: [], tab: tab(f), gain: h('b.rn-g'), eye: h('span.rn-eye'), cl: h('span.rn-cl') };
            x.el = vars(h('button.rn-h', { type: 'button', 'data-i': i, 'aria-label': 'Rune of ' + f, onclick: () => { if (onPick) onPick(i); } }, h('i.rn-th'), x.tab, h('span.rn-u', null, x.gain, x.eye, x.cl)), { '--l': LEN[i % LEN.length], '--sw': (i * 0.37 % 1).toFixed(2) }); row.appendChild(x.el); return x; });
          row.dataset.k = hang.length; if (round != null) api.offerRound = round;
        },
        /** under every rune: what it adds to my weave now, and a dot for each rival who gains most from it */
        gains(sel) {
          const base = read(m.runes).total, best = {};
          riv.forEach(p => { if (api.seen && api.seen[p] != null) return; const b0 = read(seat[p].runes).total; let mx = -1, L = []; hang.forEach(x => { const g = read(seat[p].runes.concat([x.face])).total - b0; if (g > mx) { mx = g; L = [x.i]; } else if (g === mx) L.push(x.i); }); L.forEach(i => (best[i] = best[i] || []).push(p)); });
          hang.forEach(x => { const g = read(m.runes.concat([x.face])).total - base, r = read(m.runes.concat([x.face])); x.g = g; x.gain.textContent = '+' + g; x.gain.classList.toggle('rn-gp', r.v > read(m.runes).v); x.want = best[x.i] || []; x.eye.innerHTML = ''; x.want.slice(0, 5).forEach(p => x.eye.appendChild(vars(h('i'), cols(p)))); x.el.classList.toggle('on', sel === x.i); });
          el.classList.add('rn-gn');
        },
        clearGains() { hang.forEach(x => { x.gain.textContent = ''; x.eye.innerHTML = ''; x.el.classList.remove('on'); }); el.classList.remove('rn-gn'); },
        /** everyone's token under the rune they claimed. a: true pops them all, a player id pops that one. soft: leave the others bright */
        claims(map, a, soft) {
          map = map || {}; hang.forEach(x => { x.cl.innerHTML = ''; x.n = 0; x.who = []; });
          for (const p of ord) { const x = hang[map[p]]; if (map[p] == null || !x) continue; const t = token(p, 24, 'rn-tk' + (isMe(p) ? '.rn-tkme' : '')); x.cl.appendChild(t); x.n++; x.who.push(p); if (a === true || a === p) pop(t); }
          const any = Object.keys(map).length > 0; hang.forEach(x => { x.el.classList.toggle('rn-knot', x.n > 1); x.el.classList.toggle('rn-lone', x.n === 1); x.el.classList.toggle('rn-none', any && !soft && !x.n); x.el.classList.toggle('rn-mine', x.who.includes(me)); x.cl.dataset.n = x.n; });
          api.claimed = map;
        },
        /** the tablet has left the loom for somebody's weave */
        take(i) { const x = hang[i]; if (x) { x.taken = true; x.el.classList.add('rn-taken'); delete x.el.dataset.pick; } },
        /** a seat's four slots. o: { ghost: a face I am thinking of, fresh: the face that has just arrived } */
        weave(p, runes, o) {
          const s = seat[p]; if (!s) return; o = o || {}; s.runes = (runes || []).slice();
          const L = s.runes.map(f => ({ f })); if (o.ghost) L.push({ f: o.ghost, gh: 1 }); const r = read(L.map(x => x.f)); L.forEach((x, j) => { x.inn = r.inn[j]; }); L.sort((x, y) => x.f - y.f);
          let fresh = null; s.slots.forEach((sl, j) => { sl.innerHTML = ''; const x = L[j]; sl.classList.toggle('rn-full', !!x); if (!x) return; const t = tab(x.f, [x.gh && 'rn-gh', x.inn && 'rn-in'].filter(Boolean).join('.')); sl.appendChild(t); if (o.fresh === x.f && !fresh) fresh = t; }); if (fresh) pop(fresh, 1.25);
          const mine = p === me; s.pat.textContent = r.name ? (mine ? NAME : SHORT)[r.name] + ' +' + r.v : mine ? (L.length ? 'No pattern yet' : 'No runes yet') : ''; s.pat.classList.toggle('rn-has', !!r.name); s.wv.classList.toggle('rn-wp', !!r.name); s.pat.classList.toggle('rn-pre', !!o.ghost);
          s.pt.textContent = r.total; s.pt.classList.toggle('rn-pre', !!o.ghost); s.total = r.total;
          if (mine) { m.sumEl.textContent = L.length ? (o.ghost ? 'would be ' : '') + r.sum + (r.v ? ' + ' + r.v : '') + ' =' : ''; const rc = reach(L.map(x => x.f), api.left - (o.ghost ? 1 : 0) + (m.pend ? 1 : 0)); [...m.lad.children].forEach(c => { const n = c.dataset.p; c.classList.toggle('rn-has', !!r.has[n]); c.classList.toggle('rn-best', r.name === n); c.classList.toggle('rn-shut', !r.has[n] && !rc[n]); }); }
        },
        /** a roll-off die in a seat: die(p) clears it, die(p, face, rune) shows it */
        die(p, face, rune) {
          const s = seat[p]; if (!s) return null; if (face === undefined) { const had = s.die; s.db.innerHTML = ''; s.die = null; s.pend = false; s.el.classList.remove('rn-ro', 'rn-lead', 'rn-tie', 'rn-won', 'rn-lost', 'rn-top1'); if (had && p === me) api.weave(me, m.runes); return null; }
          if (!s.die) { s.die = T.die(face == null ? 1 : face, { size: p === me ? 46 : 30, pid: p, yaw: p === me ? .14 : -.1 }); s.db.innerHTML = ''; s.db.append(s.die, rune ? h('i', { 'data-f': rune }, h('span', null, 'for the '), h('b', null, String(rune))) : ''); s.el.classList.add('rn-ro'); s.pend = true; if (p === me) api.weave(me, m.runes); } else if (face != null && s.die.face !== face) s.die.set(face);
          return s.die;
        },
        dieEl: p => seat[p] && seat[p].die,
        /** who is ahead in every roll-off, as the dice lie. ros: {key: {players, dice}} or a list */
        lead(ros) { for (const ro of Object.values(ros || {})) { const mx = Math.max(...ro.players.map(p => ro.dice[p])), tops = ro.players.filter(p => ro.dice[p] === mx); ro.players.forEach(p => { const s = seat[p]; if (!s) return; s.el.classList.toggle('rn-lead', tops.length === 1 && tops[0] === p); s.el.classList.toggle('rn-tie', tops.length > 1 && tops.includes(p)); }); } },
        /** a thread runs from a weaver to the rune they claim, and fades */
        thread(p, i) {
          const x = hang[i], s = seat[p]; if (!x || !s || T.calm()) return; const r0 = el.getBoundingClientRect(), a = s.el.getBoundingClientRect(), b = x.tab.getBoundingClientRect(); if (!a.width || !b.width) return;
          const x1 = a.left + a.width / 2 - r0.left, y1 = a.top + 8 - r0.top, x2 = b.left + b.width / 2 - r0.left, y2 = b.bottom - r0.top, len = Math.hypot(x2 - x1, y2 - y1), ang = Math.atan2(y2 - y1, x2 - x1).toFixed(3);
          const t = vars(h('i.rn-thr'), cols(p)); t.style.left = x1.toFixed(1) + 'px'; t.style.top = y1.toFixed(1) + 'px'; t.style.width = len.toFixed(1) + 'px'; fx.appendChild(t);
          anim(t, [{ transform: `rotate(${ang}rad) scaleX(0)`, opacity: 1 }, { transform: `rotate(${ang}rad) scaleX(1)`, opacity: 1, offset: .4 }, { transform: `rotate(${ang}rad) scaleX(1)`, opacity: .9, offset: .75 }, { transform: `rotate(${ang}rad) scaleX(1)`, opacity: 0 }], { duration: 1100, fill: 'forwards' }); setTimeout(() => t.remove(), 1200);
        },
        unseal() { for (const p in seat) { const s = seat[p]; if (s.lk) { s.lk.innerHTML = ''; s.on = false; } s.el.classList.remove('sealed'); } },
        update(v2) { api.locks(v2); },
        sync(v2) {
          const ch = v2.ch; if (!ch || ch.id !== 'rune') return; const d = ch.data || {}, t = v2.step && v2.step.type, r = Math.max(1, ch.round), pre = !ch.revealed;
          api.on(null); api.seen = null; fx.innerHTML = ''; api.rounds(r); api.left = R - r + (pre || t === 'react' ? 1 : 0); api.offer(ch.offer || [], r);
          for (const p of ord) { api.die(p); api.weave(p, (d.runes && d.runes[p]) || []); }
          if (pre) { api.stage('choose'); api.claims({}); api.gains(null); api.cap(''); }
          else {
            const map = {}; for (const p in ch.choices) if (ch.choices[p]) map[p] = ch.choices[p].rune; api.clearGains(); api.claims(map); api.stage(t === 'react' ? 'react' : t === 'tweak' ? 'tweak' : 'open');
            if (t !== 'react') hang.forEach(x => { if (x.n === 1) api.take(x.i); });
            for (const key in ch.rolloffs || {}) { const ro = ch.rolloffs[key]; for (const p of ro.players) api.die(p, ro.dice[p], ro.face); } api.lead(ch.rolloffs); api.cap(tangles(api));
          }
          api.locks(v2);
        },
        destroy() { onPick = null; if (mq && mq.removeEventListener) mq.removeEventListener('change', fit); } };
      api.locks = locker(seat); api.rounds(1); api.cap(''); for (const p of ord) api.weave(p, []); api.sync(v); return api;
    },

    steps: {
      choose: runeChoose,
      peek: second(runeChoose, Object.assign((B, info) => { const map = {}; for (const p in info) { const x = info[p] && info[p].choice; if (x && x.rune != null) map[p] = x.rune; } B.seen = map; B.claims(map, true, true); if (B.repaint) B.repaint(); }, { say: info => join(Object.keys(info).map(p => nm(p) + ' reaches for the ' + (((UI.Table.board || {}).hang || [])[(info[p].choice || {}).rune] || {}).face)) })),
      /* Undertow: all the claims lie open, and I may move mine */
      react(T, c, v, B) {
        const S = T.sel, own = (v.ch.choices[v.me] || {}).rune, f = (c.fields || [])[0]; if (!f) return { valid: () => true, value: () => null, label: 'Go on' };
        if (S.rune == null || !B.hang[S.rune]) S.rune = own; B.stage('react'); const others = {}; for (const p in v.ch.choices) if (!isMe(p) && v.ch.choices[p]) others[p] = v.ch.choices[p].rune;
        const paint = () => { const map = Object.assign({}, others); map[v.me] = S.rune; B.claims(map); const x = B.hang[S.rune], me = B.seat[v.me]; B.hang.forEach(y => y.el.classList.toggle('on', y.i === S.rune)); B.weave(v.me, me.runes, x ? { ghost: x.face } : null); const ri = x ? x.who.filter(p => !isMe(p)) : []; T.say('Undertow: move your claim?'); B.cap(x ? (ri.length ? 'On the ' + x.face + ' you roll off against ' + names(ri) : 'Nobody else is on the ' + x.face + ': it would be yours') : ''); };
        B.on(i => { if ((T.ctl && T.ctl.locked) || S.rune === i) return; S.rune = i; snd('flip', { vol: .6 }); buzz(8); paint(); T.changed(); }); paint();
        return { valid: () => S.rune != null, value: () => ({ rune: S.rune }), label: () => (S.rune === own ? 'Keep my claim' : 'Move to the ' + B.hang[S.rune].face), hint: 'Tap a rune on the loom', casts: false, destroy() { B.on(null); B.hang.forEach(y => y.el.classList.remove('on')); } };
      },
      tweak(T, c, v, B) {
        const me = B.seat[v.me], ro = Object.values((v.ch && v.ch.rolloffs) || {}).find(x => x.players.includes(v.me)), can = c.sparks > 0, magic = (c.casts || []).length > 0; B.stage('tweak');
        const dice = ro && me.die ? [{ ref: 'o:r' + ro.rune, el: me.die, hit: me.db }] : [];
        const ctl = T.tweakCtl(c, { dice, title: ro ? (can ? 'Reroll your die for a Spark?' : magic ? 'No Sparks for your die. Any magic?' : 'No Sparks: your die stands') : magic ? 'Your rune is home. Any magic?' : 'Your rune is home' });
        if (ctl.pass) T.say(ro ? 'No Sparks: your die stands' : Object.keys((v.ch && v.ch.rolloffs) || {}).length ? 'Your rune is home. Watching the tangles…' : 'No tangles this round');
        const lab = ctl.label; ctl.label = () => { const s = lab(); return s === 'Keep them' ? 'Keep my roll' : s; }; ctl.lockedLabel = 'Standing by'; return ctl;
      }
    },

    beats: {
      async reveal(T, b, B) {
        const e = b.find('reveal'); if (!e || !B) return; T.ctlEl.innerHTML = ''; B.on(null); prep(B, e.round); B.stage('open'); B.cap(''); B.clearGains(); B.unseal(); B.weave(T.v.me, B.seat[T.v.me].runes);
        B.claims({}); T.say('Every claim on the loom…'); snd('heartbeat'); buzz(H.heart); await b.wait(450); snd('drumroll', { vol: .3 });
        const map = {}, ids = B.ord.filter(p => e.choices[p] && e.choices[p].rune != null).sort((x, y) => e.choices[x].rune - e.choices[y].rune), st = Math.min(330, 1350 / Math.max(1, ids.length));
        for (let j = 0; j < ids.length; j++) {
          await b.wait(600 + j * st); const p = ids[j], i = e.choices[p].rune; map[p] = i; B.thread(p, i); B.claims(map, p, true); const x = B.hang[i];
          if (x && x.n > 1) { again(x.el, 'rn-jolt'); snd('hit', { vol: .4, pitch: 1.2 }); buzz(14); } else snd('tick', { vol: .6, pitch: .8 + j * .08 });
        }
        await b.wait(600 + ids.length * st + 200); B.claims(map); const t = tangles(B, true); T.say(t || 'No tangles: every claim holds'); snd('reveal', { vol: .6 }); if (t) buzz(H.double);
        await T.playCasts(b, b.all('cast').filter(x => x.when !== 'tweak'));
      },
      /* two kinds of roll: new runes tumble onto the loom, or the claims are settled and the tangles roll off */
      async roll(T, b, B) {
        if (!B) return; const seq = T.playing || T.v.seq, tl = T.v.timeline, ms = (tl && tl.marks) || [], i = ms.findIndex(x => x.t === 'roll' && x.at === b.at);
        /* the claims of a round are settled in the first roll of their script (the anchor table of 41_table.js does not know 'rune-claims', so the beat's own events do not say) */
        const settle = T.eventsOf(seq).some(x => x.t === 'rune-claims') && (i >= 0 ? i === ms.findIndex(x => x.t === 'roll') : B.settled !== seq);
        if (settle) { B.settled = seq; return rollClaims(T, b, B); } return rollOffer(T, b, B);
      },
      async score(T, b, B) {
        const e = evOf(b, 'rune'), fin = evOf(b, 'rune-final'); if (!e || !B) return; T.ctlEl.innerHTML = ''; B.on(null); const me = T.v.me, R = B.R, c0 = logEv('rune-claims', e.round), ros = e.rolloffs || [];
        if (prep(B, e.round) || !B.claimed || !Object.keys(B.claimed).length) { if (c0) { B.claims(c0.claims); B.hang.forEach(x => { if (x.n === 1) B.take(x.i); }); } }
        B.stage('score'); B.clearGains(); B.cap('');
        /* the dice as they lay before the Sparks, then as they ended */
        const slots = []; for (const ro of ros) for (const p of ro.players) { let d = B.seat[p] && B.seat[p].die; if (!d) d = B.die(p, c0 && c0.rolloffs && c0.rolloffs['r' + ro.rune] ? c0.rolloffs['r' + ro.rune].dice[p] : ro.dice[p], ro.face); if (d && d.face !== ro.dice[p]) slots.push({ el: d, face: ro.dice[p], color: T.dieColor(p), main: isMe(p) }); }
        const tw = T.playTweaks(b, B), ties = T.eventsOf(T.playing || T.v.seq).filter(x => x.t === 'rolloff-tie'); if (ties.length) T.say('A tie! The dice are thrown again…'); else if (ros.length) T.say('The tangles are settled…');
        if (slots.length) { await b.sleep(b.all('spark-reroll').length ? 300 : 60); await T.roll(slots, { duration: 750 }); slots.forEach(s => { if (s.el.face !== s.face) s.el.set(s.face); }); } else await Promise.race([tw, b.sleep(ros.length ? 500 : 250)]);
        await b.wait(ros.length ? 1250 : 500);
        for (const ro of ros) {
          const w = ro.winner, x = B.hang[ro.rune];
          for (const p of ro.players) { const s = B.seat[p]; if (!s) continue; s.el.classList.remove('rn-lead', 'rn-tie'); s.el.classList.add(p === w ? 'rn-won' : 'rn-lost'); if (p !== w && k('RUNE_LOSER_SPARK', 1) > 0) T.float(s.el, '+' + plural(k('RUNE_LOSER_SPARK', 1), 'Spark'), 'spark'); }
          if (x && B.seat[w]) { Art.fx.glowTo(x.tab, at(B.seat[w].wv), { color: FCOL[ro.face], count: 4 }); B.take(ro.rune); x.el.classList.remove('rn-knot'); }
        }
        const got = {}; ros.forEach(ro => { got[ro.winner] = ro.face; }); B.left = R - e.round; for (const p of B.ord) B.seat[p].pend = false; for (const p of B.ord) B.weave(p, e.runes[p] || [], got[p] ? { fresh: got[p] } : null);
        const mine = ros.find(ro => ro.players.includes(me));
        if (mine) { if (mine.winner === me) { snd('success', { vol: .7 }); buzz(H.surge); T.say('The ' + mine.face + ' is yours'); } else { snd('miss', { vol: .5 }); buzz(H.thud); T.say(nm(mine.winner) + ' takes the ' + mine.face + (k('RUNE_LOSER_SPARK', 1) > 0 ? '. A Spark for your trouble' : '')); } }
        else if (ros.length) { snd('point', { vol: .6 }); T.say(ros.length === 1 ? nm(ros[0].winner) + ' wins the ' + ros[0].face : names(ros.map(x => x.winner)) + ' win their roll-offs'); }
        else T.say(e.round >= R ? 'The last runes are woven' : 'Round ' + e.round + ' is woven');
        if (!fin) { b.hurry(); await b.wait(3900); return; }
        /* the last round: every weave is counted */
        await b.wait(ros.length ? 2350 : 1300); B.stage('final'); const wv = fin.score || {}, aw = later('awards'), rows = (aw && aw.rows) || [], sc = Object.assign({}, wv); for (const x of rows) sc[x.p] = x.score;   // the awards count the magic too, and the higher pattern wins a tie
        const mx = Math.max(...Object.values(sc)), level = Object.keys(sc).filter(p => sc[p] === mx), first = rows.filter(x => x.pos === 1).map(x => x.p), tops = first.length ? first : level;
        for (const p of B.ord) { const s = B.seat[p]; if (!s) continue; s.el.classList.remove('rn-ro', 'rn-won', 'rn-lost'); s.db.innerHTML = ''; s.die = null; s.pt.textContent = sc[p] == null ? s.total : sc[p]; s.el.classList.toggle('rn-top1', tops.includes(p)); again(s.pt, 'rn-bump'); const mg = (sc[p] || 0) - (wv[p] || 0); if (s.sumEl && mg) s.sumEl.textContent = s.sumEl.textContent.replace(/ ?=?$/, (mg < 0 ? ' − ' : ' + ') + Math.abs(mg) + ' magic ='); }
        const pt = (fin.patterns || {})[tops[0]], c = at(B.seat[tops[0]] ? B.seat[tops[0]].wv : B.el); Art.fx.burst(c.x, c.y, { color: '#ffd27a', radius: 120, count: 22 }); snd('gong', { vol: .35, pitch: 1.5 });
        T.say(tops.length < level.length ? 'Level on ' + mx + ': ' + (tops.length > 1 ? 'the higher pattern puts ' + names(tops) + ' first' : (isMe(tops[0]) ? 'your' : nm(tops[0]) + '’s') + ' higher pattern decides it') : tops.length > 1 ? cap1(names(tops)) + ' share the win with ' + mx : wv[tops[0]] < Math.max(...Object.values(wv)) || sc[tops[0]] !== wv[tops[0]] ? T.name(tops[0]) + (isMe(tops[0]) ? ' win with ' : ' wins with ') + mx + ', magic included' : (isMe(tops[0]) ? 'Your weave is the best' : nm(tops[0]) + ' has the best weave') + (pt && pt.name ? ', a ' + NAME[pt.name] : '') + ': ' + mx);
        if (tops.includes(me)) { snd('success'); buzz(H.surge); } else snd('point', { vol: .6 }); b.hurry(); await b.wait(3900);
      }
    },

    demo(el, T) {
      return T.loop(el, async s => {
        const cap = h('b.dm-c'), faces = [2, 4, 4, 5, 6], av = ['fox+beret', 'owl+none', 'hare+none', 'cat+none'], ci = [0, 3, 1, 4], col = ci.map(i => Art.playerColor(i));
        const tk = i => vars(h('span.ctk.rn-tk', null, Art.avatar(av[i], { size: 24, color: ci[i] })), { '--pc': col[i].c, '--pd': col[i].d, '--pl': col[i].l });
        const hg = faces.map((f, i) => { const cl = h('span.rn-cl'), e2 = vars(h('span.rn-h', null, h('i.rn-th'), tab(f), h('span.rn-u', null, cl)), { '--l': LEN[i], '--sw': (i * .37 % 1).toFixed(2) }); return { el: e2, cl }; });
        const slots = Array.from({ length: 4 }, () => h('span.rn-s')), wv = h('div.rn-wv', null, slots), box = h('div.rn.rn-demo', null, h('div.rn-loom', null, h('div.rn-beam', null, h('i'), h('i')), h('div.rn-row', { 'data-k': 5 }, hg.map(x => x.el))), wv); el.append(box, cap);
        const fill = L => { wv.classList.toggle('rn-wp', L.some(x => x[1])); slots.forEach((sl, j) => { sl.innerHTML = ''; sl.classList.toggle('rn-full', L[j] != null); if (L[j] != null) sl.appendChild(tab(L[j][0], L[j][1])); }); };
        fill([]); cap.textContent = 'Four weavers, five runes on the loom'; await s(2000);
        cap.textContent = 'Everyone claims one, in secret…'; await s(1500);
        hg[4].cl.append(tk(0), tk(1)); hg[4].el.classList.add('rn-knot'); hg[1].cl.append(tk(2)); hg[1].el.classList.add('rn-lone'); hg[3].cl.append(tk(3)); hg[3].el.classList.add('rn-lone'); [0, 2].forEach(i => hg[i].el.classList.add('rn-none')); cap.textContent = 'Two claims on the 6: a roll-off'; await s(1900);
        const d1 = Art.die(5, { size: 26, color: 'p0', yaw: .1 }), d2 = Art.die(2, { size: 26, color: 'p3', yaw: -.1 }); d1.classList.add('die'); d2.classList.add('die'); hg[4].cl.append(h('span.rn-dd', null, d1, d2)); pop(d1); pop(d2); cap.textContent = 'High roll wins it. The loser gets a Spark, but no rune'; await s(2100);
        hg[1].el.classList.add('rn-taken'); hg[3].el.classList.add('rn-taken'); hg[4].el.classList.add('rn-taken'); cap.textContent = 'The quiet 4 goes home untouched'; fill([[4]]); await s(1700);
        fill([[3], [4], [5]]); cap.textContent = 'Round by round, a weave grows…'; await s(1500);
        fill([[3, 'rn-in'], [4, 'rn-in'], [5, 'rn-in'], [6, 'rn-in']]); slots.forEach(sl => pop(sl.firstChild)); cap.innerHTML = '3 4 5 6, a Run of 4: <u>+12</u>'; await s(2900);
      });
    }
  });

  /** what is tangled now, in a line: my own tangle first */
  function tangles(B, short) {
    const kn = (B.hang || []).filter(x => x.n > 1 && !x.taken); if (!kn.length) return '';
    const mine = kn.find(x => x.who.some(isMe)), x = mine || kn[0], who = x.who.filter(p => !isMe(p));
    const first = mine ? (who.length > 2 ? 'You and ' + who.length + ' others' : cap1(names([T.v.me].concat(who)))) + (who.length === 1 ? ' both' : ' all') + ' want the ' + x.face : (who.length > 3 ? plural(who.length, 'weaver') : names(who)) + ' tangle over the ' + x.face;
    if (short) return mine || kn.length === 1 ? first : 'Tangles over the ' + join(kn.map(y => String(y.face)));   // one line above the board
    return first + (kn.length > 1 ? ', and ' + (kn.length === 2 ? 'one more tangle' : (kn.length - 1) + ' more tangles') : mine ? ': a roll-off' : '');
  }
  /** make sure the loom shows the runes of this round (a phone that has just come back may be a round ahead). → true when it had to be rebuilt */
  function prep(B, round) {
    if (B.offerRound === round && B.hang.length) return false; const o = logEv('rune-offer', round); if (!o) return false;
    B.offer(o.offer, round); B.rounds(round); B.claims({}); const prev = round > 1 ? logEv('rune', round - 1) : null; for (const p of B.ord) { B.die(p); B.weave(p, prev ? prev.runes[p] || [] : []); } return true;
  }

  async function rollOffer(T, b, B) {
    const all = T.eventsOf(T.playing || T.v.seq).filter(x => x.t === 'rune-offer'), e = all[all.length - 1] || b.find('rune-offer'); if (!e) return;
    T.ctlEl.innerHTML = ''; B.on(null); B.fx.innerHTML = ''; B.stage('offer'); B.cap(''); B.unseal(); B.rounds(e.round); B.left = B.R - e.round + 1;
    const d = b.ch && b.ch.round === e.round && b.ch.data && b.ch.data.runes, prev = e.round > 1 ? logEv('rune', e.round - 1) : null;
    for (const p of B.ord) { B.die(p); B.weave(p, d ? d[p] || [] : prev ? prev.runes[p] || [] : e.round === 1 ? [] : B.seat[p].runes); }
    B.offer(e.offer, e.round); B.claims({}); B.clearGains(); B.hang.forEach(x => x.el.classList.add('rn-wait'));
    T.say(e.round === 1 ? 'Runes tumble onto the loom…' : e.round >= B.R ? 'The last runes tumble down…' : 'New runes tumble onto the loom…');
    const n = e.offer.length, st = Math.min(250, 1400 / n);
    for (let j = 0; j < n; j++) {
      await b.wait(350 + j * st); const x = B.hang[j], q = j % 2 ? 1 : -1; x.el.classList.remove('rn-wait');
      anim(x.el, [{ transform: `translateY(-64px) rotate(${q * 16}deg)`, opacity: 0 }, { transform: `translateY(5px) rotate(${-q * 6}deg)`, opacity: 1, offset: .55 }, { transform: `translateY(-2px) rotate(${q * 3}deg)`, opacity: 1, offset: .8 }, { transform: 'none', opacity: 1 }], { duration: 640, fill: 'none', easing: 'ease-out' });
      snd('tick', { vol: .6, pitch: .7 + x.face * .09 }); buzz(5);
    }
    await b.wait(350 + n * st + 520); B.hang.forEach(x => x.el.classList.remove('rn-wait')); B.gains(null); snd('glow', { vol: .4 }); b.hurry();
    const hi = Math.max(...e.offer), nh = e.offer.filter(f => f === hi).length; T.say((e.round >= B.R ? 'Last round: ' : 'Round ' + e.round + ': ') + (nh > 1 ? plural(nh, 'rune') + ' of ' + hi + ' at the top' : 'one ' + hi + ' at the top. Who dares?'));
    await b.wait(3300);
  }

  async function rollClaims(T, b, B) {
    const e = evOf(b, 'rune-claims'); if (!e) return; T.ctlEl.innerHTML = ''; B.on(null); prep(B, e.round); B.stage('open'); B.clearGains(); B.unseal(); B.cap('');
    const prev = e.round > 1 ? logEv('rune', e.round - 1) : null, start = {}; for (const p of B.ord) { B.die(p); start[p] = prev ? (prev.runes[p] || []).slice() : e.round === 1 ? [] : B.seat[p].runes.filter((f, i) => !(e.took[p] != null && i === B.seat[p].runes.length - 1 && f === e.took[p])); B.weave(p, start[p]); }
    B.left = B.R - e.round; B.claims(e.claims); B.hang.forEach(x => { x.taken = false; x.el.classList.remove('rn-taken'); });
    const lone = B.ord.filter(p => e.took[p] != null), keys = Object.keys(e.rolloffs || {}), me = T.v.me, st = Math.min(360, 1200 / Math.max(1, lone.length));
    T.say(keys.length ? (lone.length ? 'Lone claims go home…' : 'Every claim is tangled!') : 'No tangles: every rune goes home');
    for (let j = 0; j < lone.length; j++) {
      await b.wait(300 + j * st); const p = lone[j], x = B.hang[e.claims[p]], s = B.seat[p];
      if (x && s) { Art.fx.glowTo(x.tab, at(s.wv), { color: FCOL[e.took[p]], count: 3 }); B.take(x.i); } B.weave(p, start[p].concat([e.took[p]]), { fresh: e.took[p] }); snd('point', { vol: .45, pitch: .8 + j * .08 }); if (isMe(p)) buzz(10);
    }
    const t0 = 300 + lone.length * st;
    if (!keys.length) { await b.wait(t0 + 500); b.hurry(); const r = read(B.seat[me].runes); T.say(e.took[me] != null ? 'The ' + e.took[me] + ' is yours' + (r.name ? ': ' + NAME[r.name] + ' +' + r.v : '') : 'Every rune is home'); await b.wait(t0 + 1900); return; }
    await b.wait(t0 + 350); const slots = [];
    for (const key of keys) { const ro = e.rolloffs[key], x = B.hang[+key.slice(1)]; if (x) again(x.el, 'rn-jolt'); ro.players.forEach((p, j) => { const d = B.die(p, null, ro.face); if (d) slots.push({ el: d, face: ro.dice[p], color: T.dieColor(p), main: isMe(p), delay: j * 80 }); }); }
    const mine = Object.values(e.rolloffs).find(ro => ro.players.includes(me)), first = mine || e.rolloffs[keys[0]];
    T.say(first.players.length > 3 ? plural(first.players.length, 'weaver') + ' roll off for the ' + first.face : cap1(names(first.players)) + ' roll off for the ' + first.face); snd('whoosh', { vol: .3 });
    await T.roll(slots, { duration: 1400 }); slots.forEach(s => { if (s.el.face !== s.face) s.el.set(s.face); });
    await b.wait(t0 + 2150); B.lead(e.rolloffs); b.hurry();
    const mx = Math.max(...first.players.map(p => first.dice[p])), tops = first.players.filter(p => first.dice[p] === mx);
    if (tops.length > 1) { T.say(cap1(names(tops)) + ' tie on ' + mx + ': unless a Spark turns it, they roll again'); snd('tick'); }
    else if (mine) { if (tops[0] === me) { T.say('You lead with a ' + mx + '. Sparks may still turn it'); snd('point', { vol: .6 }); } else { T.say(nm(tops[0]) + ' leads with a ' + mx + ' against your ' + mine.dice[me]); snd('miss', { vol: .4 }); buzz(H.thud); } }
    else { T.say(nm(tops[0]) + ' leads for the ' + first.face + ', with a ' + mx); snd('tick'); }
    await b.wait(t0 + 3500);
  }

  function runeChoose(T, c, v, B) {
    const f = (c.fields || [])[0] || { options: [] }, S = T.sel, me = B.seat[v.me];
    B.stage('choose'); if (S.rune != null && !B.hang[S.rune]) delete S.rune; void f;
    const paint = () => {
      const i = S.rune, x = i == null ? null : B.hang[i]; B.gains(i); B.weave(v.me, me.runes, x ? { ghost: x.face } : null);
      if (!x) { T.say(me.runes.length ? 'Which rune joins your weave?' : 'Claim one rune for your weave'); B.cap('The number is your gain. Dots: rivals it suits best'); return; }
      const r = read(me.runes.concat([x.face])), b0 = read(me.runes), w = x.want || [], seen = B.seen || {}, here = Object.keys(seen).filter(p => seen[p] === i);
      T.say('The ' + x.face + (r.v > b0.v ? ' makes a ' + NAME[r.name] + ': +' + x.g : ': +' + x.g + ' for your weave'));
      B.cap(here.length ? cap1(names(here)) + (here.length === 1 ? ' has' : ' have') + ' claimed this one: a roll-off, unless you move' : w.length ? 'It suits ' + (w.length > 2 ? plural(w.length, 'rival') : names(w)) + ' best too: a roll-off is more likely' : B.N > 1 ? 'It suits no rival best: less likely to be contested' : '');
    };
    B.on(i => { if ((T.ctl && T.ctl.locked) || S.rune === i || !B.hang[i]) return; S.rune = i; snd('flip', { vol: .6, pitch: .8 + B.hang[i].face * .07 }); buzz(8); paint(); pop(B.hang[i].tab, 1.12); T.changed(); });
    B.repaint = paint; paint();
    return { valid: () => S.rune != null && !!B.hang[S.rune], value: () => ({ rune: S.rune }), label: () => (S.rune == null ? 'Claim a rune' : 'Claim the ' + B.hang[S.rune].face), hint: 'Tap a rune on the loom',
      onLock() { B.el.classList.add('rn-sent'); }, onUnlock() { B.el.classList.remove('rn-sent'); },
      destroy() { B.on(null); B.repaint = null; B.el.classList.remove('rn-sent'); } };
  }
})();
