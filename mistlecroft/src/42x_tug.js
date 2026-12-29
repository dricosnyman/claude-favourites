/* MISTLECROFT — Stargazer's Tug (CHALLENGES builder). The slit of an observatory dome: a brass meridian runs up its edge and the
   Great Star rides at the height of the sky's count. Only my own phone shows my reticle on that scale and the light that tells
   what each height would pay me; everybody's two dice, and every pull they have made so far, lie open beside it.
   Styles: src/42x_tug.css. */
(function () {
  'use strict';
  if (!UI.Table || !UI.registerChallenge || !UI.ChKit) return;
  const T = UI.Table, C = T.C, K = T.K, H = T.H, vars = Art.vars, isMe = T.isMe, P = T.P, snd = T.snd, buzz = T.buzz, icon = T.icon, anim = T.anim;
  const { node, locker, second, token, cols, pop, again, at, lastEv, later, k, sum, uid, ic, nm, clone } = UI.ChKit;
  const plural = T.plural, join = T.join;
  void C; void K; void icon; void token; void later; void ic; void node; void uid; void P; void second;

  /* ------------------------------------------------------------------ the sums */
  const RNG = () => k('TUG_RANGE', 6), TOP = () => k('TUG_MAX', 10), PER = () => k('TUG_PER_STEP', 2), NR = () => k('TUG_NUDGE_ROUNDS', 2);
  const reach = () => Math.max(1, Math.ceil(TOP() / PER()));                       // this far from my number, the sky pays nothing
  const pay = (sky, t) => Math.max(0, TOP() - PER() * Math.abs(sky - t));
  /** how often n dice add up to each sum */
  const pmf = n => { let d = { 0: 1 }; for (let i = 0; i < n; i++) { const x = {}; for (const s in d) for (let f = 1; f <= 6; f++) x[+s + f] = (x[+s + f] || 0) + d[s] / 6; d = x; } return d; };
  const pc = x => (x >= .995 ? 'every time' : Math.max(1, Math.min(99, Math.round(x * 100))) + '% of the time');
  const ARW = (dir, s) => `<svg class="sg-a ${dir > 0 ? 'sg-u' : 'sg-dw'}" viewBox="0 0 12 12" width="${s || 12}" height="${s || 12}" aria-hidden="true"><path d="M6 1.200 11.300 10H.700Z" fill="currentColor"/></svg>`;
  const STAR = (s, cls) => `<svg class="${cls || ''}" viewBox="0 0 48 48" width="${s}" height="${s}" aria-hidden="true"><path class="sg-s2" d="M24 9 26.600 21.400 39 24 26.600 26.600 24 39 21.400 26.600 9 24 21.400 21.400Z" transform="rotate(45 24 24)"/><path class="sg-s1" d="M24 0 27.200 20.800 48 24 27.200 27.200 24 48 20.800 27.200 0 24 20.800 20.800Z"/><circle class="sg-s3" cx="24" cy="24" r="4.200"/></svg>`;
  /** tonight's Tug in the log: the opening roll and the nudge rounds that have landed since */
  const hist = () => { const L = (Net.state && Net.state.log) || [], out = { roll: null, nudges: [] }; for (let i = L.length - 1; i >= 0; i--) { if (L[i].t === 'tug-nudge') { if (!out.nudges[L[i].round - 1]) out.nudges[L[i].round - 1] = L[i]; } else if (L[i].t === 'tug-roll') { out.roll = L[i]; break; } } if (!out.roll) out.nudges = []; return out; };
  const USE = ['bonus', 'hex', 'hexAll', 'reroll', 'set', 'kindle', 'steadfast'];   // what CH.tug.castParams in the engine accepts from a quick spell
  /** my own number, for a board that was built in the middle of a beat (a refresh) */
  const ownNum = (b, B) => { const t = b.ch && b.ch.data && b.ch.data.mine ? b.ch.data.mine.target : null; if (typeof t === 'number' && B.tg !== t) B.target(t); };
  const pullText = (up, dn) => (up && dn ? plural(up, 'pull') + ' up, ' + dn + ' down' : up ? plural(up, 'pull') + ' up' : dn ? plural(dn, 'pull') + ' down' : 'Nobody pulls');

  /* ------------------------------------------------------------------ the slit: a scale of 2·(range + reach) + 1 heights around the centre */
  function slit(Cn) {
    const R = RNG(), W = reach(), hi = Cn + R + W, lo = Cn - R - W, n = hi - lo + 1, RW = {}, rows = h('div.sg-rows');
    for (let x = hi; x >= lo; x--) rows.appendChild(RW[x] = h('div.sg-rw' + (x === Cn ? '.sg-ctr' : '') + (Math.abs(x - Cn) <= R ? '.sg-rin' : ''), { 'data-n': x }, h('i.sg-ms'), h('b', null, String(x)), h('u')));
    const mv = cls => vars(h('div.sg-mv.sg-none.' + cls), { '--n': n, '--r': n / 2 });
    const band = mv('sg-bd'), ret = mv('sg-rt'), gh = mv('sg-gh'), star = mv('sg-st'), fl = h('div.sg-fl'), tr = h('div.sg-tr'), sn = h('b.sg-sn'), gn = h('b.sg-gn'), pu = h('span.sg-pu'), pd = h('span.sg-pd');
    band.append(h('i')); ret.append(h('i')); gh.append(h('i', { html: STAR(26) }), gn); star.append(h('i.sg-bm'), h('i.sg-halo'), h('span.sg-sv', { html: STAR(40) }), sn, pu, pd);
    const el = vars(h('div.sg-sl', null, h('div.sg-nt'), h('div.sg-in', null, rows, band, tr, ret, gh, star, fl)), { '--n': n, '--w': W - 1 });
    let sky = null, tgt = null, ghost = null, onPick = null, pmin = lo, pmax = hi, drag = false, touched = 0;
    const put = (e, x) => e.style.setProperty('--r', hi - clamp(x, lo, hi));
    /* which heights carry a number: the star's, mine, and as many of the rest as there is room for */
    const relabel = () => {
      const rh = (rows.clientHeight || n * 14) / n, step = Math.max(1, Math.ceil(17 / rh)), near = Math.max(0, Math.ceil(19 / rh) - 1), force = [];
      for (const x of [sky, tgt]) if (x != null && x >= lo && x <= hi && !force.some(y => y !== x && Math.abs(y - x) <= near) && !force.includes(x)) force.push(x);
      for (let x = lo; x <= hi; x++) { const r = RW[x], f = force.includes(x); r.classList.toggle('sg-lb', f || ((x - Cn) % step === 0 && !force.some(y => Math.abs(y - x) <= near))); r.classList.toggle('sg-at', x === sky); r.classList.toggle('sg-mine', x === tgt); }
    };
    const lit = () => { const p = tgt == null || sky == null ? 0 : pay(sky, tgt) / TOP(); star.style.setProperty('--lit', p.toFixed(2)); star.classList.toggle('sg-home', tgt != null && sky === tgt); };
    /* a finger is read where it lands (pointerdown). The click that follows is ignored: the page may have moved under it by then */
    rows.addEventListener('click', e => { if (Date.now() - touched < 700) return; const r = e.target.closest('.sg-rw'); if (r && onPick && r.classList.contains('sg-pk')) onPick(+r.dataset.n); });
    const fromY = e => { const b = rows.getBoundingClientRect(); return clamp(hi - Math.floor((e.clientY - b.top) / b.height * n), pmin, pmax); };
    el.addEventListener('pointerdown', e => { if (!onPick || (!e.clientX && !e.clientY)) return; drag = true; touched = Date.now(); try { el.setPointerCapture(e.pointerId); } catch (er) {} onPick(fromY(e)); });
    el.addEventListener('pointermove', e => { if (drag && onPick) onPick(fromY(e)); }); ['pointerup', 'pointercancel'].forEach(t => el.addEventListener(t, () => { drag = false; }));
    const api = { el, lo, hi, n, C: Cn, RW, star, ret,
      /** the Great Star at height x (null: not in the sky yet). o.quiet: no glide */
      sky(x, o) { sky = x; if (x != null) { if (o && o.quiet) star.classList.add('sg-jump'); put(star, x); star.classList.toggle('sg-over', x > hi); star.classList.toggle('sg-under', x < lo); sn.textContent = x; if (o && o.quiet) { void star.offsetWidth; star.classList.remove('sg-jump'); } } star.classList.toggle('sg-none', x == null); lit(); relabel(); },
      /** my secret number: the reticle, the light around it and what each height would pay */
      target(x) { tgt = x; band.classList.toggle('sg-none', x == null); ret.classList.toggle('sg-none', x == null); if (x != null) { put(band, x); put(ret, x); } for (let y = lo; y <= hi; y++) { const d = x == null ? 99 : Math.abs(y - x); RW[y].lastChild.textContent = d < W && d % 2 === 0 ? '+' + pay(y, x) : ''; RW[y].classList.toggle('sg-top', d === 0); } lit(); relabel(); },
      ghost(x) { ghost = x; el.classList.toggle('sg-pre', x != null); gh.classList.toggle('sg-none', x == null); if (x != null) { put(gh, x); gn.innerHTML = ARW(sky != null && x < sky ? -1 : 1, 10) + x; gn.className = 'sg-gn' + (sky != null && x < sky ? ' sg-dw' : ' sg-u'); } },
      trail(list) { tr.innerHTML = ''; (list || []).forEach(x => { if (x >= lo && x <= hi) tr.appendChild(vars(h('i'), { '--r': hi - x, '--n': n })); }); },
      mist(p) { let m = 0; if (p) for (let x = lo; x <= hi; x++) m = Math.max(m, p[x] || 0); for (let x = lo; x <= hi; x++) { const q = p && m ? (p[x] || 0) / m : 0, e = RW[x].firstChild; e.style.opacity = q ? (.25 + .6 * q).toFixed(2) : '0'; e.style.setProperty('--p', (.06 + .94 * q).toFixed(3)); } el.classList.toggle('sg-misty', !!p); },
      pick(f, a, b) { onPick = f || null; pmin = a == null ? lo : a; pmax = b == null ? hi : b; el.classList.toggle('sg-pick', !!f); for (let x = lo; x <= hi; x++) { const on = !!f && x >= pmin && x <= pmax; RW[x].classList.toggle('sg-pk', on); if (on) RW[x].dataset.pick = '1'; else delete RW[x].dataset.pick; } if (!f) api.sel(null); },
      sel(x) { for (let y = lo; y <= hi; y++) RW[y].classList.toggle('on', y === x); },
      /** a player's number, pinned on the scale at the end: {av, x, cols, me, score, a} */
      flag(o) { const near = [...fl.children].filter(c => Math.abs(+c.dataset.x - o.x) <= 1).length, inner = h('span.sg-fi', null, o.av), f = vars(h('span.sg-fg' + (o.me ? '.sg-me' : '') + (o.score >= TOP() ? '.sg-hit' : o.score ? '' : '.sg-zero'), { 'data-x': o.x }, inner), Object.assign({ '--r': hi - clamp(o.x, lo, hi), '--n': n, '--c': near }, o.cols || {})); fl.appendChild(f); if (o.a) pop(inner, 1.5); return f; },
      flags() { fl.innerHTML = ''; },
      /** who hangs on the star: above it those who pulled up, below it those who pulled down. o: {av, cols, dir, n, me, a} */
      tugger(o) { const t = vars(h('i.sg-tg' + (o.n > 1 ? '.sg-big' : '') + (o.me ? '.sg-me' : ''), null, o.av), o.cols || {}); (o.dir > 0 ? pu : pd).appendChild(t); if (o.a) pop(t, 1.5); return t; },
      tug(list) { pu.innerHTML = ''; pd.innerHTML = ''; (list || []).forEach(api.tugger); },
      relabel };
    return api;
  }

  UI.registerChallenge('tug', {
    pitch: ['Seal a secret number, then everyone rolls two dice into the shared sky.', 'Nudge your dice to pull the sky towards your number. Every pull you make is seen by all.'],
    caption: 'Pull, but do not look as if you are pulling.',
    note(r) { const e = lastEv('tug'); if (!e || !e.targets || e.targets[r.p] == null) return plural(r.score, 'point'); const d = Math.abs(e.sky - e.targets[r.p]); return 'Wanted ' + e.targets[r.p] + ', the sky came to ' + e.sky + (d ? ': ' + d + ' away' : ': spot on') + ' · ' + plural(r.score, 'point'); },

    mount(T, v) {
      const me = v.me, ord = T.order().map(p => p.id), riv = ord.slice(1), N = ord.length, d0 = (v.ch && v.ch.data) || {}, seat = {}, rounds = NR();
      const small = window.innerHeight < 700, land = window.innerWidth > window.innerHeight && window.innerHeight < 500;
      let SL = slit(d0.C || k('TUG_CENTRE_PER', 7) * N), onNudge = null, onStep = null;
      const hn = h('b.sg-hn', null, '?'), hl = h('span.lbl', null, 'The sky'), hd = h('i.sg-hdl'), ob = h('div.sg-ob', null, h('div.sg-hd', null, hl, hn, hd), SL.el), rv = h('div.sg-rv'), el = h('div.sg', { 'data-n': riv.length, 'data-s': 'target' });
      const mkd = (p, size) => { const die = [0, 1].map(i => T.die(null, { size, pid: p, yaw: i ? -.12 : .12 })), arr = [0, 1].map(() => h('i.sg-ar')), slot = die.map((x, i) => h('span.sg-d.sg-q', null, x, arr[i])); return { die, arr, slot }; };
      const tl = () => Array.from({ length: rounds }, (_, i) => h('i.sg-t1', { 'data-r': i + 1 }));
      riv.forEach(p => {
        const s = seat[p] = Object.assign({ p }, mkd(p, N === 2 ? 46 : riv.length > 3 || small || land ? 26 : 32)); s.lk = h('span.sg-lk'); s.tl = tl(); s.card = h('b.sg-tc', null, '?'); s.pt = h('i.sg-pt');
        s.el = vars(h('div.sg-r', { 'data-at': p }, h('span.sg-av', null, T.avatar(p, riv.length > 3 || small ? 28 : 34), s.lk), h('b.sg-nm', null, nm(p)), h('span.sg-dd', null, s.slot), h('span.sg-tl', null, s.tl), h('span.sg-cd', null, s.card, s.pt)), cols(p)); rv.appendChild(s.el);
      });
      const m = seat[me] = Object.assign({ p: me }, mkd(me, small ? 40 : land ? 44 : 56)); m.tl = tl();
      const nb = (i, dir) => h('button.sg-nb.' + (dir > 0 ? 'sg-u' : 'sg-dw'), { type: 'button', 'aria-label': 'Nudge die ' + (i + 1) + (dir > 0 ? ' up' : ' down'), html: ARW(dir, 18), onclick: () => { if (onNudge) onNudge(i, dir); } });
      m.up = [0, 1].map(i => nb(i, 1)); m.dn = [0, 1].map(i => nb(i, -1)); m.num = h('b.sg-mn', null, '?'); m.pt = h('i.sg-mp'); m.pips = h('div.sg-pp'); m.note = h('p.sg-no');
      const tdn = h('button.sp-b', { type: 'button', 'aria-label': 'One lower', html: Art.icon('minus', 24), onclick: () => { if (onStep) onStep(-1); } }), tup = h('button.sp-b', { type: 'button', 'aria-label': 'One higher', html: Art.icon('plus', 24), onclick: () => { if (onStep) onStep(1); } }), tn = h('b.sg-tn', null, '?');
      m.el = vars(h('div.sg-m', { 'data-at': me },
        h('div.sg-my', null, h('span.lbl', null, 'Your number'), m.num, m.pt),
        h('div.sg-ts', null, tdn, h('span.sg-tb', null, h('span.lbl', null, 'Your secret number'), tn), tup),
        h('div.sg-md', null, [0, 1].map(i => h('div.sg-dc', null, m.up[i], m.slot[i], m.dn[i]))),
        h('div.sg-mi', null, m.pips, h('span.sg-tl.sg-me', null, h('u', null, 'They saw you'), m.tl), m.note)), cols(me));
      el.append(ob, rv, m.el);

      const api = { el, seat, ord, N, hidesRivals: true, popY: '63%', skyN: null, tg: null,
        get SL() { return SL; },
        stage(x) { el.dataset.s = x; },
        /** which nudge round is being sealed or shown (0: none yet) */
        round(r) { el.dataset.r = r || 0; },
        /** the plaque above the slit: the count, and how far the last round moved it */
        head(n, delta) { hn.textContent = n == null ? '?' : n; hd.innerHTML = delta ? ARW(delta, 11) + Math.abs(delta) : ''; hd.className = 'sg-hdl' + (delta ? (delta > 0 ? ' sg-u' : ' sg-dw') : ''); },
        sky(n, o) { const was = api.skyN; api.skyN = n; SL.sky(n, o); hn.textContent = n == null ? '?' : n; if (!(o && o.keep)) { hd.innerHTML = ''; hd.className = 'sg-hdl'; } if (n != null && was !== n && !(o && o.quiet)) again(hn, 'sg-bump'); },
        dice(p, faces) { const s = seat[p]; if (!s) return; [0, 1].forEach(i => { const f = faces && faces[i] != null ? faces[i] : null; if (s.die[i].face !== f) s.die[i].set(f); s.slot[i].classList.toggle('sg-q', f == null); }); },
        /** the pulls on a player's two dice: list of {die, dir} */
        arrows(p, L, a) { const s = seat[p]; if (!s) return; [0, 1].forEach(i => { const up = L ? L.filter(x => x.die === i && x.dir > 0).length : 0, dn = L ? L.filter(x => x.die === i && x.dir < 0).length : 0, x = s.arr[i]; x.innerHTML = ARW(1, 11).repeat(up) + ARW(-1, 11).repeat(dn); x.className = 'sg-ar' + (up || dn ? ' sg-on' : '') + (up && !dn ? ' sg-u' : dn && !up ? ' sg-dw' : ''); if (a && (up || dn)) pop(x, 1.5); }); },
        /** what the table saw a player do in nudge round r: list of moves, [] for keeping still, null for nothing yet */
        tell(p, r, L, a) { const s = seat[p], x = s && s.tl[r - 1]; if (!x) return; if (L == null) { x.innerHTML = '<u>' + r + '</u>'; x.className = 'sg-t1'; return; } const up = L.filter(q => q.dir > 0).length, dn = L.length - up; x.innerHTML = !L.length ? '<s></s>' : (up ? ARW(1, 11) + (up > 1 ? '<b>' + up + '</b>' : '') : '') + (dn ? ARW(-1, 11) + (dn > 1 ? '<b>' + dn + '</b>' : '') : ''); x.className = 'sg-t1 sg-on' + (!L.length ? ' sg-z' : up && dn ? ' sg-x' : up ? ' sg-u' : ' sg-dw'); if (a) pop(x); },
        tells(list) { for (const p of ord) for (let r = 1; r <= rounds; r++) { const e = (list || [])[r - 1]; api.tell(p, r, e ? e.moves.filter(q => q.p === p) : null); } },
        /** a rival's sealed number: null hides it again */
        card(p, n, sc, a) { const s = seat[p]; if (!s) return; s.pt.textContent = sc == null ? '' : '+' + sc; s.pt.classList.toggle('sg-zero', sc === 0); s.el.classList.toggle('sg-hit', sc != null && sc >= TOP()); s.el.classList.toggle('sg-far', sc === 0); if (isMe(p)) { if (a && sc != null) pop(s.pt, 1.4); return; } s.card.textContent = n == null ? '?' : n; s.card.classList.toggle('sg-open', n != null); if (a && n != null) anim(s.card, [{ transform: 'rotateY(90deg) scale(1.2)' }, { transform: 'rotateY(0) scale(1.2)', offset: .6 }, { transform: 'none' }], { duration: 420, fill: 'none' }); },
        target(n) { api.tg = n == null ? null : n; SL.target(api.tg); m.num.textContent = n == null ? '?' : n; tn.textContent = n == null ? '?' : n; },
        pips(used, max, can, free) { m.pips.innerHTML = ''; if (used == null) return; for (let i = 0; i < max; i++) m.pips.appendChild(h('i' + (i < used ? '.sg-on' : '') + (i >= can ? '.sg-cant' : '') + (i < free ? '.sg-free' : ''), i < free ? null : { html: Art.icon('sparkle', 13) }, i < free ? 'Free' : null)); },
        note(list) { m.note.innerHTML = ''; (list || []).forEach(x => m.note.appendChild(h('span' + (x[1] ? '.sg-' + x[1] : ''), null, x[0]))); },
        /** o: {set, min, max, step} to choose a number on the scale, {nudge} to pull my dice; null: hands off */
        pick(o) { onNudge = (o && o.nudge) || null; onStep = (o && o.step) || null; el.classList.toggle('sg-pick', !!o); SL.pick(o && o.set, o && o.min, o && o.max); [tdn, tup].forEach(b => { if (onStep) b.dataset.pick = '1'; else delete b.dataset.pick; }); if (!onNudge) m.up.concat(m.dn).forEach(b => { delete b.dataset.pick; b.classList.remove('on', 'nope'); }); },
        step(dn, up) { tdn.disabled = dn === false; tup.disabled = up === false; },
        btn(i, dir, st) { const b = (dir > 0 ? m.up : m.dn)[i]; b.dataset.pick = '1'; b.classList.toggle('on', st === 'on'); b.classList.toggle('nope', st === 'nope'); },
        /** one player's pulls of a round on the star itself */
        tugger(p, L, a) { const up = L.filter(x => x.dir > 0).length, dn = L.length - up; if (up) SL.tugger({ av: T.avatar(p, 18), cols: cols(p), dir: 1, n: up, me: isMe(p), a }); if (dn) SL.tugger({ av: T.avatar(p, 18), cols: cols(p), dir: -1, n: dn, me: isMe(p), a }); },
        tug(e) { SL.tug(null); if (e) for (const p of ord) api.tugger(p, e.moves.filter(x => x.p === p)); },
        flag(p, x, sc, a) { return SL.flag({ av: T.avatar(p, 22), x, score: sc, cols: cols(p), me: isMe(p), a }); },
        unlock() { for (const p in seat) { const s = seat[p]; if (s.lk) { s.lk.innerHTML = ''; s.on = false; } s.el.classList.remove('sealed', 'sg-seen', 'sg-hit', 'sg-far'); } },
        dieEl: (p, ref) => seat[p] && seat[p].die[+String(ref)[1] || 0],
        update(v2) { api.locks(v2); },
        sync(v2) {
          const ch = v2.ch; if (!ch || ch.id !== 'tug') return; const d = ch.data || {}, t = v2.step && v2.step.type, has = !!d.dice && Object.keys(d.dice).length > 0;
          if (d.C && d.C !== SL.C) { const x = slit(d.C); ob.replaceChild(x.el, SL.el); SL = x; }
          el.classList.remove('sg-fin', 'sg-sent'); SL.flags(); SL.ghost(null); api.pips(null); api.note(null); api.pick(null); api.step(true, true);
          for (const p of ord) { api.card(p, null, null); api.arrows(p, null); seat[p].el.classList.remove('sg-seen'); }
          const mine = d.mine && d.mine.target != null ? d.mine.target : (ch.choices[me] || {}).target; api.target(typeof mine === 'number' ? mine : null);
          if (has) { const X = hist(), past = [X.roll && X.roll.sky].concat(X.nudges.map(e => e && e.sky)).filter(x => x != null && x !== d.sky); for (const p of ord) api.dice(p, d.dice[p]); SL.mist(null); api.sky(d.sky, { quiet: true }); SL.trail(past); api.tells(X.nudges); api.tug(X.nudges[X.nudges.length - 1]); const last = X.nudges[X.nudges.length - 1] ? X.nudges.length > 1 ? X.nudges[X.nudges.length - 2].sky : X.roll && X.roll.sky : null; api.head(d.sky, last != null ? d.sky - last : 0); api.stage(t === 'choose' || t === 'peek' ? 'nudge' : 'open'); api.round(Math.max(1, ch.round - 1)); }
          else { for (const p of ord) api.dice(p, null); api.sky(null, { quiet: true }); SL.trail(null); SL.mist(pmf(2 * N)); api.tells(null); api.tug(null); api.stage('target'); api.round(0); }
          api.locks(v2); requestAnimationFrame(() => SL.relabel());
        },
        destroy() { onNudge = onStep = null; SL.pick(null); } };
      api.locks = locker(seat); SL.mist(pmf(2 * N)); if (d0.mine && typeof d0.mine.target === 'number') api.target(d0.mine.target); return api;
    },

    steps: {
      choose: tugChoose,
      /* Second Look: the sealed pulls of whoever I watch lie open on their dice. "Keep" is measured against what I sealed, not against a draft */
      peek(T, c, v, B) {
        const own = ((v.ch && v.ch.choices[v.me]) || {}).nudges || [], S = T.sel, info = c.info || {}, r = Math.max(1, ((v.ch && v.ch.round) || 2) - 1), flat = L => JSON.stringify((L || []).map(x => [x.die, x.dir]));
        if (!S.__p) { S.nudges = clone(own); S.__p = 1; }
        const ctl = pickNudge(T, c, v, B), val = ctl.value, same = () => flat(val().nudges) === flat(own), said = [];
        for (const p in info) { const L = ((info[p] || {}).choice || {}).nudges || [], d = sum(L.map(x => x.dir)); if (!B.seat[p]) continue; B.arrows(p, L, true); B.tell(p, r, L, true); B.seat[p].el.classList.add('sg-seen'); said.push(nm(p) + (!L.length ? ' keeps still' : d ? ' pulls ' + (d > 0 ? 'up ' : 'down ') + Math.abs(d) : ' feints')); }
        snd('glow'); buzz(H.double); T.say('Second Look: ' + (said.length ? join(said) : 'nothing to see'));
        ctl.value = () => (same() ? null : val()); ctl.label = () => (same() ? 'Keep my choice' : 'Change it'); ctl.casts = false; return ctl;
      },
      react() { return { kind: 'ready', valid: () => true, value: () => null, label: 'Go on', pass: 600 }; }
    },

    beats: {
      /* everybody's two dice fall, and the star climbs to their sum, pair by pair */
      async roll(T, b, B) {
        const e = b.find('tug-roll'); if (!e || !B) return; T.ctlEl.innerHTML = ''; B.pick(null); B.unlock(); B.el.classList.remove('sg-sent', 'sg-fin'); B.note(null); B.stage('roll'); B.SL.flags(); B.SL.trail(null); B.SL.ghost(null); B.tells(null); B.tug(null); B.round(0);
        ownNum(b, B); for (const p of B.ord) { B.dice(p, null); B.arrows(p, null); } B.sky(null, { quiet: true }); B.head(null);
        T.say('Two dice each, into the open sky'); await b.wait(250); snd('whoosh', { vol: .3 });
        const ids = B.ord.filter(p => e.dice[p]), slots = []; ids.forEach((p, j) => e.dice[p].forEach((f, i) => { B.seat[p].slot[i].classList.remove('sg-q'); slots.push({ el: B.seat[p].die[i], face: f, color: T.dieColor(p), main: isMe(p), delay: j * 70 + i * 40 }); }));
        await T.roll(slots, { duration: 1600 }); for (const p of ids) B.dice(p, e.dice[p]); B.SL.mist(null); b.hurry();
        const st = Math.min(340, 1500 / Math.max(1, ids.length)); let s = 0;
        for (let i = 0; i < ids.length; i++) { await b.wait(2250 + i * st); const p = ids[i]; s += sum(e.dice[p]); B.sky(s); again(B.seat[p].el, 'sg-ping'); snd('point', { vol: .45, pitch: .7 + i * .08 }); if (isMe(p)) buzz(8); }
        await b.wait(2250 + ids.length * st + 350); B.sky(e.sky); const c = at(B.SL.star); Art.fx.sparkle(c.x, c.y, { color: '#ffe08a', count: 14 }); snd('glow', { vol: .6 });
        const g = B.tg == null ? null : e.sky - B.tg; T.say(g == null ? 'The sky opens at ' + e.sky : g === 0 ? 'The sky opens at ' + e.sky + ', on your number' : 'The sky opens at ' + e.sky + ', ' + Math.abs(g) + (g > 0 ? ' above' : ' below') + ' yours');
        if (b.events.some(x => x.t === 'surge' || x.t === 'fizzle')) await T.playLuck(b, B);
        await b.wait(5800);
      },
      /* all the sealed nudges at once: arrows on the dice, and the star gives way pull by pull */
      async reveal(T, b, B) {
        const e = b.find('reveal'); if (!e || !B) return; T.ctlEl.innerHTML = ''; const r = Math.max(1, e.round - 1), X = hist(), before = r <= 1 ? X.roll : X.nudges[r - 2]; if (!before) return;
        B.pick(null); B.unlock(); B.el.classList.remove('sg-sent', 'sg-fin'); B.stage('open'); B.note(null); B.pips(null); B.SL.ghost(null); B.SL.flags(); B.SL.mist(null); ownNum(b, B);
        const dice = clone(before.dice); for (const p of B.ord) { B.dice(p, dice[p]); B.arrows(p, null); } B.sky(before.sky, { quiet: true }); B.tells(X.nudges.slice(0, r - 1)); for (const p of B.ord) B.tell(p, r, null); B.tug(null); B.round(r);
        B.SL.trail([X.roll && X.roll.sky].concat(X.nudges.slice(0, r - 1).map(x => x.sky)).filter(x => x != null && x !== before.sky));
        T.say('Every pull at once…'); snd('heartbeat'); buzz(H.heart); await b.wait(520); snd('drumroll', { vol: .3 });
        const ids = B.ord.filter(p => e.choices[p]), st = Math.min(420, 1700 / Math.max(1, ids.length)); let sky = before.sky, up = 0, dn = 0;
        for (let i = 0; i < ids.length; i++) {
          const p = ids[i], L = (e.choices[p].nudges || []).filter(x => x && (x.die === 0 || x.die === 1)), s = B.seat[p]; await b.wait(650 + i * st); if (!s || !dice[p]) continue; let dv = 0;
          for (const x of L) { const was = dice[p][x.die]; dice[p][x.die] = clamp(was + x.dir, 1, 6); dv += dice[p][x.die] - was; if (x.dir > 0) up++; else dn++; }
          B.arrows(p, L, true); B.dice(p, dice[p]); B.tell(p, r, L, true); B.tugger(p, L, true);
          if (L.length) { sky += dv; B.sky(sky, { keep: true }); B.head(sky, sky - before.sky); snd('tick', { vol: .9, pitch: dv > 0 ? 1.5 : .75 }); if (isMe(p)) buzz(10); Art.fx.glowTo(s.el, at(B.SL.star), { color: dv > 0 ? '#ffd27a' : '#9fc8ff', count: 2 }); again(s.el, 'sg-ping'); }
          else snd('page', { vol: .3 });
        }
        await b.wait(650 + ids.length * st + 150); const dv = sky - before.sky; T.say(pullText(up, dn) + (up + dn ? (dv ? ': the sky ' + (dv > 0 ? 'climbs' : 'sinks') + ' to ' + sky : ': the sky stays at ' + sky) : '. The sky stays at ' + sky)); snd('reveal', { vol: .55 });
        await T.playCasts(b, b.all('cast').filter(x => x.when !== 'tweak'));
      },
      /* the sky comes to rest. After the last round every sealed number turns over, the farthest first */
      async score(T, b, B) {
        const e = b.find('tug-nudge'), fin = b.find('tug'); if (!B || (!e && !fin)) return; T.ctlEl.innerHTML = ''; B.pick(null); B.stage('open'); B.note(null); B.pips(null); B.SL.ghost(null); B.SL.mist(null); B.unlock(); ownNum(b, B); if (fin && typeof fin.targets[T.v.me] === 'number' && B.tg == null) B.target(fin.targets[T.v.me]);
        if (e) {
          const X = hist(), before = e.round <= 1 ? X.roll : X.nudges[e.round - 2], tw = T.playTweaks(b, B); B.tells(X.nudges.slice(0, e.round)); B.tug(e); B.round(e.round + 1);
          for (const p of B.ord) { const s = B.seat[p]; if (!s || !e.dice[p]) continue; const ch = e.dice[p].some((f, i) => s.die[i].face !== f), L = e.moves.filter(x => x.owner === p && (x.spell || x.p !== p)); B.dice(p, e.dice[p]); if (L.length) { B.arrows(p, e.moves.filter(x => x.owner === p), true); T.float(s.el, 'Spell nudge', 'gloam'); } else if (ch && B.skyN != null) again(s.el, 'sg-ping'); }
          B.sky(e.sky, { keep: true }); B.head(e.sky, before ? e.sky - before.sky : 0); await Promise.race([tw, b.sleep(500)]);
        }
        if (!fin) {
          const g = B.tg == null || !e ? null : e.sky - B.tg; T.say(g == null ? 'The sky stands at ' + (e ? e.sky : '?') : g === 0 ? 'The sky stands on your number' : 'The sky stands at ' + e.sky + ', ' + Math.abs(g) + (g > 0 ? ' above' : ' below') + ' yours');
          if (e && B.tg != null) B.note([['As it stands: +' + pay(e.sky, B.tg) + ' for you', pay(e.sky, B.tg) ? 'good' : 'flat'], ['One more round of pulls', 'dim']]); snd(g === 0 ? 'glow' : 'count', { vol: .5 }); b.hurry(); await b.wait(3700); return;
        }
        await b.wait(450); if (B.skyN !== fin.sky) B.sky(fin.sky, { keep: true }); B.el.classList.add('sg-fin'); T.say('The sky settles at ' + fin.sky + '. Whose is it?'); snd('gong', { vol: .4, pitch: 1.4 });
        const dist = p => Math.abs(fin.targets[p] - fin.sky), ids = B.ord.filter(p => fin.targets[p] != null).sort((x, y) => dist(y) - dist(x) || (isMe(x) ? 1 : -1)), st = Math.min(420, 1750 / Math.max(1, ids.length));
        for (let i = 0; i < ids.length; i++) {
          const p = ids[i], sc = fin.score[p] || 0, s = B.seat[p]; await b.wait(900 + i * st); const f = B.flag(p, fin.targets[p], sc, true); B.card(p, fin.targets[p], sc, true); snd('flip', { vol: .7, pitch: .9 + i * .06 });
          if (s) Art.fx.glowTo(s.el, at(f), { color: T.color(p).l, count: 1 }); if (sc >= TOP()) { const c = at(B.SL.star); Art.fx.burst(c.x, c.y, { color: '#ffd27a', radius: 120, count: 22 }); snd('point', { vol: .8 }); } if (isMe(p)) buzz(sc ? H.double : H.thud);
        }
        await b.wait(900 + ids.length * st + 150); const best = Math.max(...ids.map(p => fin.score[p] || 0)), won = ids.filter(p => (fin.score[p] || 0) === best), me = T.v.me, mine = fin.score[me];
        T.say(best >= TOP() ? join(won.map(T.name)) + (won.length === 1 && !isMe(won[0]) ? ' has' : ' have') + ' the sky exactly: +' + best : best > 0 ? 'Nobody has it exactly. Closest: ' + join(won.map(T.name)) + ', +' + best : 'The sky got away from everyone');
        if (mine != null) { if (mine >= TOP()) { snd('success'); buzz(H.surge); } else if (mine > 0) snd('point'); else snd('miss', { vol: .5 }); }
        b.hurry(); await b.wait(3900);
      }
    },

    demo(el, T) {
      return T.loop(el, async s => {
        const SL = slit(28), cap = h('b.dm-c'), hn = h('b.sg-hn', null, '27'), F = [[4, 3], [2, 5], [6, 1], [3, 3]], ci = [0, 3, 1, 4], av = ['owl+beret', 'fox+none', 'hare+none', 'cat+none'], want = [30, 28, 25, 31];
        const st = F.map((f, i) => { const c = Art.playerColor(ci[i]), die = f.map(x => Art.die(x, { size: 24, color: 'p' + ci[i], yaw: .1 })), arr = f.map(() => h('i.sg-ar')), card = h('b.sg-tc', null, '?'), pt = h('i.sg-pt'), cs = { '--pc': c.c, '--pd': c.d, '--pl': c.l };
          return { f: f.slice(), die, arr, card, pt, cs, i, el: vars(h('div.sg-r', null, h('span.sg-av', null, Art.avatar(av[i], { size: 26, color: ci[i] })), h('span.sg-dd', null, die.map((d, j) => h('span.sg-d', null, d, arr[j]))), h('span.sg-cd', null, card, pt)), cs) }; });
        el.append(h('div.sg.sg-demo', null, h('div.sg-ob', null, h('div.sg-hd', null, h('span.lbl', null, 'The sky'), hn), SL.el), h('div.sg-rv', null, st.map(x => x.el))), cap);
        let sky = 27; const tot = () => { hn.textContent = sky; SL.sky(sky); }, nudge = (i, j, dir) => { const x = st[i]; x.f[j] += dir; x.die[j].set(x.f[j]); x.arr[j].innerHTML = ARW(dir, 11); x.arr[j].className = 'sg-ar sg-on ' + (dir > 0 ? 'sg-u' : 'sg-dw'); sky += dir; tot(); SL.tugger({ av: Art.avatar(av[i], { size: 15, color: ci[i] }), cols: x.cs, dir, n: 1, me: i === 0, a: true }); };
        SL.sky(27, { quiet: true }); requestAnimationFrame(() => SL.relabel()); cap.textContent = 'Eight dice make the sky: 27'; await s(2100);
        SL.target(30); st[0].card.classList.add('sg-mine'); st[0].card.textContent = '30'; cap.textContent = 'Your secret number is 30. Theirs are sealed'; await s(2500);
        nudge(0, 1, 1); await s(450); nudge(3, 0, 1); cap.textContent = 'Nudge a die: the sky moves, and all see who pulled'; await s(2500);
        st.forEach(x => x.arr.forEach(a => { a.className = 'sg-ar'; })); SL.tug(null); nudge(1, 0, 1); await s(400); nudge(2, 0, -1); await s(400); nudge(0, 0, 1); cap.textContent = 'One more round of pulls: 30'; await s(2100);
        SL.el.classList.add('sg-done'); for (const i of [2, 1, 3, 0]) { const sc = pay(30, want[i]), x = st[i]; x.card.textContent = want[i]; x.card.classList.add('sg-open'); x.pt.textContent = '+' + sc; x.pt.classList.toggle('sg-zero', !sc); SL.flag({ av: Art.avatar(av[i], { size: 20, color: ci[i] }), x: want[i], score: sc, cols: x.cs, me: i === 0, a: true }); await s(480); }
        cap.innerHTML = 'On your number: <u>+10</u>. Two less for every step away'; await s(3300);
      });
    }
  });

  function tugChoose(T, c, v, B, peek) { const f = (c.fields || [])[0] || {}; return f.type === 'number' ? pickTarget(T, c, v, B) : pickNudge(T, c, v, B, peek); }

  /* round 1: my secret number, on the scale itself */
  function pickTarget(T, c, v, B) {
    const f = c.fields[0], S = T.sel, mid = f.centre != null ? f.centre : Math.round((f.min + f.max) / 2), D = pmf(2 * B.N);
    const within = (n, w) => { let x = 0; for (let s = n - w; s <= n + w; s++) x += D[s] || 0; return x; };
    B.stage('target'); B.SL.mist(D); if (S.target != null) S.target = clamp(S.target, f.min, f.max);
    const paint = () => {
      const n = S.target == null ? null : S.target; B.target(n); B.SL.sel(n); B.step(n == null || n > f.min, n == null || n < f.max);
      if (n == null) { T.say('Choose your secret number'); B.note([[plural(2 * B.N, 'die', 'dice') + ' will open the sky, most often near ' + mid, ''], ['On your number: +' + TOP() + '. Every step away: ' + PER() + ' less', 'dim']]); return; }
      const d = Math.abs(n - mid);
      T.say(d === 0 ? 'Dead centre: where the dice tend to open' : d <= 2 ? 'Near the centre: the dice often open close by' : d <= 4 ? 'Off-centre: you may have to pull' : 'Far from where the dice tend to open: expect to pull');
      B.note([['The dice open within 2 of ' + n + ' ' + pc(within(n, 2)), 'good'], ['Nobody sees your number until the end', 'dim']]);
    };
    const set = n => { if (T.ctl && T.ctl.locked) return; n = clamp(n, f.min, f.max); if (n === S.target) return; S.target = n; snd('tick', { vol: .7, pitch: .8 + (n - f.min) / Math.max(1, f.max - f.min) * .8 }); buzz(6); paint(); T.changed(); };
    B.pick({ set, min: f.min, max: f.max, step: d => set(S.target == null ? mid : S.target + d) }); paint();
    return { valid: () => S.target != null, value: () => ({ target: S.target }), label: () => (S.target == null ? 'Choose your number' : 'Seal ' + S.target + ' in secret'), hint: 'Tap a number on the scale', lockedLabel: 'Sealed', casts: false,
      onLock() { B.el.classList.add('sg-sent'); }, onUnlock() { B.el.classList.remove('sg-sent'); },
      destroy() { B.pick(null); B.el.classList.remove('sg-sent'); B.note(null); } };
  }

  /* the nudge rounds: an arrow above and below each of my dice. The first pull is free, the others cost a Spark each */
  function pickNudge(T, c, v, B) {
    const f = (c.fields || [])[0] || {}, S = T.sel, me = v.me, dice = f.dice || [], free = f.free == null ? 1 : f.free, cost = f.cost || 1, max = f.max || 1, sky = f.sky == null ? B.skyN : f.sky, tg = B.tg;
    if (!Array.isArray(S.nudges)) S.nudges = [];
    /* the view offers every quick spell here, but the engine refuses those that are neither a nudge, a reroll nor a set ("That has no use here"): keep them off the tray */
    if (Array.isArray(c.casts)) c.casts = c.casts.filter(x => !((x.timing === 'Q' || x.fx === 'kindle') && !USE.includes(x.fx)));
    /* the view names my two dice for a reroll or a set without their faces: the tray would draw two ones and preselect nothing */
    (c.casts || []).forEach(x => (x.params || []).forEach(q => (q.dice || []).forEach(d => { const i = /^d[01]$/.test(d.ref) ? +d.ref[1] : -1; if (d.v == null && i >= 0 && dice[i] != null) { d.v = dice[i]; if (!d.sides) d.sides = 6; } })));
    const afford = () => Math.min(max, free + Math.floor(((v.you && v.you.sparks) || 0) / cost));
    const net = i => S.nudges.filter(x => x.die === i).reduce((a, x) => a + x.dir, 0), has = (i, dir) => S.nudges.some(x => x.die === i && x.dir === dir), face = (i, dir) => dice[i] + net(i) + dir;
    const can = (i, dir) => has(i, -dir) || (S.nudges.length < afford() && face(i, dir) >= 1 && face(i, dir) <= 6);
    const last = ((v.ch && v.ch.round) || 2) >= 1 + NR(); B.stage('nudge');
    const paint = () => {
      const L = S.nudges, dv = net(0) + net(1), extra = Math.max(0, L.length - free), now = sky + dv;
      B.dice(me, dice.map((d, i) => clamp(d + net(i), 1, 6))); B.arrows(me, L); B.SL.ghost(dv ? now : null); B.pips(L.length, max, afford(), free);
      [0, 1].forEach(i => [1, -1].forEach(dir => B.btn(i, dir, has(i, dir) ? 'on' : can(i, dir) ? '' : 'nope')));
      const gap = tg == null ? null : sky - tg;
      if (!L.length) T.say(gap == null ? 'Nudge a die, or keep still' : gap === 0 ? 'The sky sits on your number' : 'The sky is ' + Math.abs(gap) + (gap > 0 ? ' above' : ' below') + ' your number');
      else T.say(dv === 0 ? 'A feint: one up, one down' : 'You pull the sky ' + (dv > 0 ? 'up' : 'down') + ' by ' + Math.abs(dv));
      const N = []; if (tg != null) { const a = pay(sky, tg), z = pay(now, tg); N.push(dv ? ['At ' + sky + ': +' + a + '. At ' + now + ': +' + z, z > a ? 'good' : z < a ? 'bad' : ''] : ['As the sky stands: +' + a + ' for you', a ? 'good' : 'flat']); }
      N.push([(extra ? plural(extra * cost, 'Spark') + ' for the extra ' + (extra > 1 ? 'pulls' : 'pull') + '. ' : '') + (last ? 'Last round: nobody can answer it' : L.length ? 'All will see it, and may pull back' : 'One more round follows this one'), 'dim']); B.note(N);
    };
    const mv = (i, dir) => {
      if (T.ctl && T.ctl.locked) return; const j = S.nudges.findIndex(x => x.die === i && x.dir === -dir);
      if (j >= 0) S.nudges.splice(j, 1); else if (can(i, dir)) S.nudges.push({ die: i, dir });
      else { UI.toast(face(i, dir) > 6 ? 'A die cannot go above 6' : face(i, dir) < 1 ? 'A die cannot go below 1' : S.nudges.length >= max ? 'No more than ' + plural(max, 'nudge') + ' a round' : 'Another nudge needs a Spark'); return; }
      snd('tick', { vol: .8, pitch: dir > 0 ? 1.45 : .78 }); buzz(8); paint(); T.changed();
    };
    B.pick({ nudge: mv }); paint();
    return { valid: () => true, value: () => ({ nudges: S.nudges.map(x => ({ die: x.die, dir: x.dir })) }),
      label: () => { const n = S.nudges.length, dv = net(0) + net(1); return !n ? 'Keep still' : dv ? 'Pull ' + (dv > 0 ? 'up ' : 'down ') + Math.abs(dv) : 'Send the feint'; },
      sub: () => { const x = Math.max(0, S.nudges.length - free) * cost; return x ? plural(x, 'Spark') : ''; }, hint: 'Tap an arrow by one of your dice', lockedLabel: 'Sealed',
      onLock() { B.el.classList.add('sg-sent'); }, onUnlock() { B.el.classList.remove('sg-sent'); },
      destroy() { B.pick(null); B.el.classList.remove('sg-sent'); B.SL.ghost(null); B.note(null); B.pips(null); } };
  }
})();
