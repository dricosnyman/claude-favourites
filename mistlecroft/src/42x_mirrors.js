/* MISTLECROFT — Hall of Mirrors (CHALLENGES builder). A gallery of arched mirrors, each deeper than the last: you tap a
   glass and your reflection steps into it. At the reveal every familiar walks into its mirror at once, crowded glass
   cracks, and after the roll the best reflection shines while the others mist over. Styles: src/42x_mirrors.css. */
(function () {
  'use strict';
  if (!UI.Table || !UI.registerChallenge || !UI.ChKit) return;
  const T = UI.Table, C = T.C, K = T.K, H = T.H, vars = Art.vars, isMe = T.isMe, P = T.P, snd = T.snd, buzz = T.buzz, icon = T.icon, anim = T.anim;
  const { keepIt, node, locker, second, token, cols, pop, again, at, lastEv, later, k, sum, uid, ic, nm, clone } = UI.ChKit;
  const plural = T.plural, join = T.join;
  void C; void K; void icon; void token; void later; void uid; void clone;

  const NAMES = ['Honest', 'Laughing', 'Vain', 'Deep', 'Endless'], WORD = ['one die', 'two dice', 'three dice', 'four dice', 'five dice'];
  const PERK = { spark: ['sparkle', '+1 Spark', 'spark'], ingredient: ['leaf', '+1 herb', 'verd'] };
  const perkOf = (m, N) => m === 1 ? 'spark' : m === 2 ? 'ingredient' : m === 3 && N >= k('MIRROR3_SPARK_FROM', 5) ? 'spark' : null;
  const mName = m => 'the ' + NAMES[m - 1] + ' Mirror';
  const flat = r => [].concat(r.extra || [], ...(r.chains || []));
  const tot = r => Math.max(0, sum(r.dice) + sum(flat(r)) + (r.bonus || 0) - (r.hex || 0));
  /* what m dice bring on average, Surges included: 4.2 a die, or 4.4 in Comet Season (no chain limit, +1 for every bonus die) */
  const avg = m => { const comet = !!(T.v && T.v.term && T.v.term.modifier === 'comet'), n = comet ? k('SURGE_UNLIMITED', 12) : k('SURGE_CHAIN_MAX', 2); let x = 3.5, p = 1; for (let i = 0; i < n; i++) { p /= 6; x += p * (3.5 + (comet ? 1 : 0)); } return Math.round(m * x); };
  /* the nested arches that make a mirror look deep: one for every die it rolls */
  const arches = n => { let s = ''; for (let i = 1; i <= n; i++) { const d = i * 5.4, w = 60 - 2 * d, r = w / 2; s += `<path d="M${d} 100V${(d * 1.25 + r).toFixed(1)}a${r} ${r} 0 0 1 ${w} 0V100" fill="rgba(8,8,34,${(.1 + i * .035).toFixed(2)})" stroke="#e6ecff" stroke-opacity="${(.36 - i * .04).toFixed(2)}" stroke-width="1.2" vector-effect="non-scaling-stroke"/>`; } return s; };
  const CRACK = 'M32 0 27 19 37 36 25 55 34 74 28 100M27 19 10 28M37 36 53 44M25 55 8 67M34 74 50 84M37 36 31 44';
  /** one mirror: {el, inn (reflections), ec (afterimages), pl (plaque)} */
  function mirror(m, perk, tag) {
    const inn = h('span.mr-in'), ec = h('span.mr-ec'), gh = h('span.mr-gh', null, Array.from({ length: m }, () => h('i')));
    const gl = h('span.mr-gl', null, node(`<svg class="mr-dp" viewBox="0 0 60 100" preserveAspectRatio="none" aria-hidden="true">${arches(m)}<path class="mr-ck" d="${CRACK}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linejoin="bevel" vector-effect="non-scaling-stroke"/></svg>`), gh, ec, inn, h('i.mr-fog'), h('i.mr-shn'));
    const pk = PERK[perk], pl = h('span.mr-pl', null, h('b', null, NAMES[m - 1]), pk ? h('i.pk.' + perk, null, ic(pk[0], 13), pk[1]) : h('i', null, 'about ' + avg(m)));
    const el = vars(h((tag || 'button') + '.mr-m', { 'data-m': m, 'aria-label': NAMES[m - 1] + ' Mirror: ' + WORD[m - 1] + (pk ? ', and ' + pk[1] : '') }, h('span.mr-cr', null, h('b', null, String(m)), h('i', null, m === 1 ? 'die' : 'dice')), h('span.mr-fr', null, gl), pl), { '--k': m });
    return { el, inn, ec, pl, gl, m };
  }
  /* where everybody stood in the earlier rounds of this challenge, from the log: [{round, at:{pid: mirror}, scored}] */
  const history = () => { const L = (Net.state && Net.state.log) || [], out = []; let ci = null; for (let i = L.length - 1; i >= 0; i--) { const e = L[i]; if (e.t !== 'mirrors') continue; if (ci == null) ci = e.ci; if (e.ci !== ci) break; out.unshift(e); } return out; };

  UI.registerChallenge('mirrors', {
    pitch: ['The deeper the mirror, the more dice you roll.', 'Stand alone and the whole roll is yours. Share a mirror, and only its best roller scores.'],
    caption: 'Go deep, or go alone?',
    note: r => { const e = lastEv('mirrors'); if (!e) return ''; const hs = history().filter(x => x.at[r.p] != null), won = hs.filter(x => x.scored[r.p] > 0).length; return 'Mirrors ' + hs.map(x => x.at[r.p]).join(', ') + ' · scored in ' + won + ' of ' + hs.length + ' · ' + plural(r.score, 'point'); },
    mount(T, v) {
      const me = v.me, M = v.ch.data.M, N = v.players.length, riv = T.rivals().map(p => p.id), W = window.innerWidth, Hh = window.innerHeight, land = W > Hh && Hh < 500, small = !land && Hh < 700;
      const el = h('div.mr', { 'data-m': M, 'data-r': riv.length }), hall = h('div.mr-hall'), floor = h('div.mr-floor'), seat = {}, mir = {}, occ = {};
      let onPick = null;
      for (let m = 1; m <= M; m++) { const x = mir[m] = mirror(m, perkOf(m, N)); x.el.type = 'button'; x.el.dataset.pick = '1'; x.el.addEventListener('click', () => { if (onPick) onPick(m); }); hall.appendChild(x.el); }
      riv.forEach(p => { const s = seat[p] = { p, die: [], slot: [], xs: [], n: 0 }; s.sc = h('b.mr-sc', null, '0'); s.d = h('div.mr-sd'); s.lk = h('span.mr-lk'); s.av = T.avatar(p, 30); s.el = vars(h('div.mr-seat', { 'data-at': p }, h('div.mr-sh', null, s.av, h('span.mr-sn', null, nm(p)), s.sc), s.d, s.lk), cols(p)); floor.appendChild(s.el); });
      const m0 = seat[me] = { p: me, die: [], slot: [], xs: [], n: 0 }; m0.sc = h('b.mr-sc', null, '0'); m0.d = h('div.mr-md'); m0.cap = h('p.mr-cap'); m0.rd = h('span.mr-rd'); m0.tt = h('b.mr-tt');
      m0.el = vars(h('div.mr-me', { 'data-at': me }, h('div.mr-mh', null, m0.rd, h('span.mr-ms', null, h('i', null, 'Your points'), m0.sc)), h('div.mr-mr', null, m0.d, m0.tt), m0.cap), cols(me)); m0.av = m0.el;
      el.append(hall, floor, m0.el);
      const dsz = (p, n) => p === me ? (land ? (n > 4 ? 38 : n > 3 ? 44 : 50) : small ? (n > 4 ? 38 : n > 3 ? 42 : 48) : (n > 4 ? 52 : n > 3 ? 58 : 66)) : riv.length === 1 ? 30 : riv.length > 3 ? 18 : 22;
      const count = () => { for (const m in mir) { const n = mir[m].inn.children.length; mir[m].el.dataset.c = n; mir[m].el.classList.toggle('has', n > 0); } };
      const api = { el, seat, mir, occ, hidesRivals: true, popY: '46%', isMirrors: true,
        on(f) { onPick = f; el.classList.toggle('picking', !!f); },
        stage(x) { el.dataset.s = x; },
        cap(t) { if (m0.cap.dataset.t === t) return; m0.cap.dataset.t = t || ''; m0.cap.innerHTML = t || ''; },
        round(n) { const R = k('MIRRORS_ROUNDS', 3); m0.rd.innerHTML = ''; m0.rd.append(h('span', null, 'Round ' + n + ' of ' + R), h('span.mr-pp', null, Array.from({ length: R }, (_, i) => h('i' + (i < n - 1 ? '.done' : i === n - 1 ? '.now' : ''))))); },
        score(p, n, a) { const s = seat[p]; if (!s) return; if (a && n !== s.n) { Art.countUp(s.sc, s.n, n, 520); again(s.sc, 'bump'); } else s.sc.textContent = n; s.n = n; },
        where: p => occ[p] ? occ[p].m : null,
        /** a player's reflection steps into mirror m (and leaves the one it stood in) */
        place(p, m, o) {
          o = o || {}; let x = occ[p]; if (x && x.m === m) { x.el.classList.toggle('peek', !!o.peek); return x.el; } if (x) x.el.remove();
          const c = vars(h('span.mr-o' + (isMe(p) ? '.me' : '') + (o.peek ? '.peek' : '') + (o.hid ? '.hid' : ''), { 'data-p': p }, h('span.mr-oa', null, T.avatar(p, 34), o.peek ? h('i.mr-ey', { html: Art.icon('eye', 13) }) : null), h('b.mr-t')), cols(p));
          if (isMe(p)) mir[m].inn.prepend(c); else mir[m].inn.appendChild(c); occ[p] = { el: c, m, t: null }; count(); if (!o.quiet && !o.hid) pop(c); return c;
        },
        unplace(p) { if (occ[p]) { occ[p].el.remove(); delete occ[p]; count(); } },
        /** alone, crowded or empty: what the reveal makes of every mirror */
        verdict(loud) { for (const m in mir) { const n = mir[m].inn.querySelectorAll('.mr-o:not(.peek)').length, e = mir[m].el, was = e.classList.contains('crowd'); e.classList.toggle('alone', n === 1); e.classList.toggle('crowd', n > 1); e.classList.toggle('empty', n === 0); if (loud && n > 1 && !was) again(e, 'crk'); } el.classList.add('open'); },
        /** a token walks from a seat to its reflection */
        fly(p, m, delay) {
          const s = seat[p], chip = api.place(p, m, { hid: true, quiet: true }); if (!s) return chip;
          const land2 = () => { chip.style.transition = 'none'; chip.classList.remove('hid'); void chip.offsetWidth; chip.style.transition = ''; anim(chip, [{ transform: 'scale(1.32)' }, { transform: 'none' }], { duration: 320, fill: 'none' }); };
          if (T.calm()) { land2(); return chip; }
          setTimeout(() => { if (!chip.isConnected) return; const a = (isMe(p) ? s.d : s.av).getBoundingClientRect(), b = chip.getBoundingClientRect(), r = el.getBoundingClientRect(), f = vars(h('span.mr-fly', null, T.avatar(p, 34)), cols(p)); f.style.left = (b.left - r.left + b.width / 2 - 17) + 'px'; f.style.top = (b.top - r.top) + 'px'; el.appendChild(f);
            const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top - b.top; const an = anim(f, [{ transform: `translate(${dx}px,${dy}px) scale(.7)`, opacity: 0 }, { transform: `translate(${dx * .86}px,${dy * .9}px) scale(.9)`, opacity: 1, offset: .15 }, { transform: `translate(${dx * .25}px,${dy * .3 - 22}px) scale(1.18)`, opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 640, easing: 'cubic-bezier(.3,.7,.3,1)' });
            const done = () => { f.remove(); if (chip.isConnected) land2(); }; an.finished.then(done, done); }, delay || 0);
          return chip;
        },
        /** dice on a seat: mine big, a rival's small. Returns the die elements for T.roll */
        deal(p, faces, extra) {
          const s = seat[p]; if (!s) return []; const key = faces.join('') + '/' + (extra || []).join(''); if (s.key === key && s.die.length === faces.length) return s.die; s.key = key; s.d.innerHTML = ''; s.xs = []; s.xk = '';
          const sz = dsz(p, faces.length); s.die = faces.map((f, i) => T.die(f, { size: sz, pid: p, yaw: i % 2 ? -.13 : .13 })); s.slot = s.die.map((d, i) => h('span.mr-dw', { 'data-i': i }, d)); s.d.append(...s.slot); s.d.dataset.n = faces.length; s.base = (extra || []).slice(); api.extras(p, s.base); return s.die;
        },
        /** bonus dice of a Surge, in gold */
        extras(p, list) { const s = seat[p]; if (!s || !s.die.length) return; const key = list.join(''); if (s.xk === key) return; s.xk = key; s.xs.forEach(x => x.remove()); const sz = Math.round(dsz(p, s.die.length + list.length) * (isMe(p) ? .78 : 1)); s.xs = list.map(f => { const w = h('span.mr-dw.x', null, T.die(f, { size: sz, pid: p, color: 'gold' })); s.d.appendChild(w); pop(w); return w; }); },
        bonus(p, extra) { const s = seat[p]; if (s) api.extras(p, (s.base || []).concat(extra)); },
        undeal() { for (const p in seat) { const s = seat[p]; s.d.innerHTML = ''; s.die = []; s.slot = []; s.xs = []; s.key = s.xk = null; s.d.removeAttribute('data-n'); } m0.tt.textContent = ''; },
        /** k ghost dice in my tray: what this mirror would let me roll */
        ghosts(n) { if (m0.gn === n && m0.d.querySelector('.mr-g')) return; m0.gn = n; m0.d.innerHTML = ''; m0.die = []; m0.slot = []; m0.key = null; if (!n) return; m0.d.dataset.n = n; const sz = dsz(me, n); for (let i = 0; i < n; i++) { const g = vars(h('i.mr-g', null, h('u')), { '--z': sz + 'px', '--i': i }); m0.d.appendChild(g); } },
        /** the number under a reflection (and beside my own dice) */
        total(p, n, a) { const x = occ[p]; if (!x) return; const t = $('.mr-t', x.el); if (x.t === n) return; const was = x.t; x.t = n; if (n == null) { t.textContent = ''; } else if (a && !T.calm()) { Art.countUp(t, was || 0, n, 450); pop(t, 1.3); } else t.textContent = n; if (isMe(p)) m0.tt.textContent = n == null ? '' : n; },
        /** who is ahead in every shared mirror, for now */
        leads() { for (const m in mir) { const cs = [...mir[m].inn.querySelectorAll('.mr-o:not(.peek)')], ts = cs.map(c => (occ[c.dataset.p] || {}).t), mx = Math.max(...ts.filter(x => x != null)); cs.forEach((c, i) => { const on = cs.length > 1 && ts[i] != null; c.classList.toggle('lead', on && ts[i] === mx); c.classList.toggle('trail', on && ts[i] !== mx); }); } },
        /** faint afterimages: where everyone stood last round */
        echo(prev) { for (const m in mir) mir[m].ec.innerHTML = ''; el.classList.toggle('echo', !!prev); if (!prev) return; T.order().forEach(p => { const m = prev.at[p.id]; if (mir[m]) mir[m].ec.appendChild(vars(h('span.mr-e' + (prev.scored[p.id] > 0 ? '.won' : ''), null, T.avatar(p.id, 22)), cols(p.id))); }); },
        /** on every rival's seat: the mirrors they chose in the earlier rounds, and what each paid */
        past(hs) { for (const p of riv) { const s = seat[p]; if (s.die.length) continue; s.d.innerHTML = ''; hs.forEach(e => { if (e.at[p] == null) return; const g = e.scored[p] || 0; s.d.appendChild(h('span.mr-hb' + (g ? '.won' : ''), { title: 'Round ' + e.round }, h('u', null, String(e.at[p])), h('b', null, g ? '+' + g : '0'))); }); } },
        clear() { for (const p in occ) occ[p].el.remove(); for (const p in occ) delete occ[p]; $$('.mr-fly', el).forEach(x => x.remove()); for (const m in mir) mir[m].el.classList.remove('alone', 'crowd', 'empty', 'paid', 'on', 'crk', 'mine', 'dim'); el.classList.remove('open', 'shut'); count(); },
        /** what my own situation is, in words: for the narrator and the tweak window */
        mine(v2, totals) {
          const m = api.where(me); if (!m) return ''; const others = Object.keys(occ).filter(p => p !== me && occ[p].m === m && !occ[p].el.classList.contains('peek')), mt = totals ? totals[me] : (occ[me] || {}).t;
          if (mt == null) return others.length ? join(others.map(nm)) + (others.length > 1 ? ' crowd' : ' crowds') + ' into your mirror: only the best roll scores' : 'You have ' + mName(m) + ' to yourself';
          const six = [me].concat(others).some(p => seat[p] && seat[p].die.some(d => d.face === 6)) ? '. A six still Surges' : '';
          if (!others.length) return 'Alone in ' + mName(m) + ': all ' + mt + ' would be yours' + six;
          const best = others.slice().sort((a, b) => (occ[b].t || 0) - (occ[a].t || 0))[0], bt = occ[best].t || 0;
          return (mt > bt ? 'Your ' + mt + ' leads ' + mName(m) + (others.length > 1 ? '' : ' over ' + nm(best) + '’s ' + bt) : mt === bt ? 'Level with ' + nm(best) + ' at ' + mt + ': a tie halves it' : nm(best) + '’s ' + bt + ' beats your ' + mt + ', for now') + six;
        },
        dieEl: (p, ref) => seat[p] && seat[p].die[+ref[1]],
        update(v2) { api.locks(v2); },
        sync(v2) {
          const ch = v2.ch; if (!ch || ch.id !== 'mirrors') return; const st = v2.step, t = st && st.type; $$('.mr-fly', el).forEach(x => x.remove()); $$('.mr-o.hid', el).forEach(x => x.classList.remove('hid'));
          api.round(ch.round); for (const p in seat) api.score(p, (ch.data.score || {})[p] || 0);
          if (!ch.revealed) {
            api.stage('choose'); const keep = t === 'peek' ? Object.keys(occ).filter(p => occ[p].el.classList.contains('peek')).map(p => [p, occ[p].m]) : []; api.clear(); api.undeal(); const own = ch.choices[me]; if (own && own.mirror) { api.place(me, own.mirror, { quiet: true }); mir[own.mirror].el.classList.add('mine'); api.ghosts(own.mirror); } else api.ghosts(0);
            keep.forEach(x => api.place(x[0], x[1], { peek: true, quiet: true })); const hs = history().filter(e => e.round < ch.round && (!v2.term || v2.term.ci == null || e.ci === v2.term.ci)); api.echo(hs.length ? hs[hs.length - 1] : null); api.past(hs);
            api.cap(own && own.mirror ? 'You wait at ' + mName(own.mirror) : 'Alone, the whole roll is yours. Shared, only the best roller scores.');
          } else {
            const rolled = Object.keys(ch.rolls || {}).length > 0; api.stage(t === 'tweak' ? 'tweak' : rolled ? 'roll' : 'open'); api.echo(null); for (const m in mir) mir[m].el.classList.remove('on', 'mine', 'paid');
            for (const p in occ) if (!ch.choices[p]) api.unplace(p); for (const p in ch.choices) { const c = api.place(p, ch.choices[p].mirror, { quiet: true }); c.classList.remove('win', 'lost', 'peek'); } api.verdict();
            if (rolled) { for (const p in ch.rolls) { const r = ch.rolls[p]; api.deal(p, r.dice, flat(r)); api.total(p, tot(r)); } api.leads(); } else { api.undeal(); api.ghosts(0); }
            api.cap(api.capNow());
          }
          api.locks(v2);
        },
        capNow() { const m = api.where(me); if (!m) return ''; const n = Object.keys(occ).filter(p => p !== me && occ[p].m === m).length; return '<b>' + NAMES[m - 1] + ' Mirror</b> · ' + (n ? 'shared with ' + plural(n, 'rival') : 'yours alone'); },
        destroy() { onPick = null; }
      };
      api.locks = locker(seat); api.round(v.ch.round); api.stage('choose'); count(); return api;
    },
    steps: {
      choose: pickMirror,
      peek: second(pickMirror, Object.assign((B, info) => { for (const p in info) { const x = info[p] && info[p].choice; if (x && x.mirror && B.mir[x.mirror]) B.place(p, x.mirror, { peek: true }); } }, { say: info => join(Object.keys(info).filter(p => info[p] && info[p].choice).map(p => nm(p) + ' waits at Mirror ' + info[p].choice.mirror)) })),
      react(T, c, v, B) { const f = (c.fields || [])[0]; if (!f || !f.fields) return { valid: () => true, value: () => null, label: 'Go on' }; const own = (v.ch.choices[v.me] || {}).mirror; if (T.sel.mirror == null) T.sel.mirror = (f.current && f.current.mirror) || own; const ctl = pickMirror(T, { fields: f.fields }, v, B, 'react'); ctl.label = () => T.sel.mirror === own ? 'Stay where I am' : 'Slip into Mirror ' + T.sel.mirror; ctl.casts = false; return ctl; },
      tweak(T, c, v, B) {
        const s = B.seat[v.me]; B.stage('tweak'); const line = B.mine(v), can = c.sparks > 0 && c.dice.some(d => d.spark);
        const ctl = T.tweakCtl(c, { dice: s.die.map((d, i) => ({ ref: 'd' + i, el: d, hit: s.slot[i] })), title: line ? line + (can ? '. Reroll a die for a Spark?' : '') : can ? 'Reroll a die for a Spark?' : '' }); B.cap(B.capNow()); return keepIt(ctl, s.die.length);
      }
    },
    beats: {
      async reveal(T, b, B) {
        const e = b.find('reveal'); if (!e || !B) return; const me = T.v.me; T.ctlEl.innerHTML = ''; B.on(null); B.el.classList.remove('shut'); B.stage('open'); B.echo(null); B.ghosts(0); for (const p in B.seat) if (B.seat[p].lk) { B.seat[p].lk.innerHTML = ''; B.seat[p].on = false; B.seat[p].el.classList.remove('sealed'); }
        for (const p of Object.keys(B.occ)) if (!isMe(p) || !e.choices[p] || B.occ[p].m !== e.choices[p].mirror) B.unplace(p); for (const m in B.mir) B.mir[m].el.classList.remove('on', 'mine'); B.el.classList.add('hush');
        T.say('Everyone steps up to the glass…'); B.cap(''); snd('heartbeat'); buzz(H.heart); await b.wait(600); snd('heartbeat', { vol: 1.15 }); snd('drumroll', { vol: .3 }); await b.wait(1050);
        B.el.classList.remove('hush'); const ids = T.order().map(p => p.id).filter(p => e.choices[p]); ids.forEach((p, i) => { if (B.where(p) === e.choices[p].mirror) { anim(B.occ[p].el, [{ transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 320, fill: 'none' }); return; } B.fly(p, e.choices[p].mirror, i * 70); }); snd('reveal', { vol: .7 }); snd('whoosh', { vol: .35 }); buzz(H.double);
        await b.wait(1050 + 660 + ids.length * 70); B.verdict(true); const crowd = Object.keys(B.mir).some(m => B.mir[m].el.classList.contains('crowd')); if (crowd) { snd('shatter', { vol: .4 }); buzz(H.thud); } else snd('chime', { vol: .5 });
        if (e.choices[me]) { T.say(B.mine(T.v)); B.cap(B.capNow()); } await b.wait(2650); await T.playCasts(b, b.all('cast').filter(x => x.when !== 'tweak'));
      },
      async roll(T, b, B) {
        const e = b.find('roll'), me = T.v.me; if (!e || !B) return; B.stage('roll'); B.on(null); B.echo(null); $$('.mr-fly', B.el).forEach(x => x.remove()); $$('.mr-o.hid', B.el).forEach(x => x.classList.remove('hid'));
        for (const p in e.at) { if (B.where(p) !== e.at[p]) B.place(p, e.at[p], { quiet: true }); B.occ[p].el.classList.remove('peek', 'win', 'lost'); B.total(p, null); } B.verdict(); B.cap(B.capNow());
        const slots = []; for (const p of T.order().map(x => x.id)) { const r = e.rolls[p]; if (!r) continue; B.seat[p].key = null; B.deal(p, r.dice, flat(r)).forEach((d, i) => slots.push({ el: d, face: r.dice[i], color: T.dieColor(p), main: isMe(p), delay: (isMe(p) ? 0 : 140) + i * 60 })); }
        T.say(e.rolls[me] ? 'Your mirror hands you ' + WORD[e.rolls[me].dice.length - 1] : 'The mirrors roll'); await b.wait(250); if (slots.length) await T.roll(slots, { duration: 1800 });
        for (const p in e.rolls) B.total(p, tot(e.rolls[p]), true); B.leads(); snd('count', { vol: .6 }); b.hurry(); T.say(B.mine(T.v) || null); await b.wait(4200); if (b.events.some(x => ['surge', 'fizzle'].includes(x.t))) await T.playLuck(b, B);
      },
      async tweaks(T, b, B) {
        const ch = b.ch; if (!B || !ch) return; const show = T.playTweaks(b, B).catch(() => {}), re = [];
        for (const p in ch.rolls || {}) { const s = B.seat[p], r = ch.rolls[p]; if (s && s.die.length === r.dice.length) r.dice.forEach((f, i) => { if (s.die[i].face !== f) re.push({ el: s.die[i], face: f, color: T.dieColor(p), main: isMe(p), delay: i * 50 }); }); }
        if (re.length) { await b.sleep(200); await T.roll(re, { duration: 950 }); } else await Promise.race([show, b.sleep(1200)]); for (const p in ch.rolls || {}) { B.total(p, tot(ch.rolls[p]), true); } B.leads();
      },
      async score(T, b, B) {
        const e = b.find('mirrors'), me = T.v.me; if (!e || !B) return; T.ctlEl.innerHTML = ''; B.on(null); B.stage('score'); B.echo(null);
        for (const p in e.at) { if (B.where(p) !== e.at[p]) B.place(p, e.at[p], { quiet: true }); B.occ[p].el.classList.remove('peek', 'hid'); } B.verdict();
        const show = T.playTweaks(b, B).catch(() => {}), re = [];
        for (const p in e.rolls) { const s = B.seat[p], r = e.rolls[p]; if (!s) continue; if (s.die.length !== r.dice.length) { s.key = null; B.deal(p, r.dice, []); } else r.dice.forEach((f, i) => { if (s.die[i].face !== f) re.push({ el: s.die[i], face: f, color: T.dieColor(p), main: isMe(p), delay: i * 50 }); }); }
        if (re.length) { T.say('Sparks fly: dice roll again'); await b.sleep(120); await Promise.race([T.roll(re, { duration: 820 }), b.sleep(1050)]); } else await Promise.race([show, b.sleep(500)]);
        for (const p in e.rolls) { B.extras(p, flat(e.rolls[p])); B.total(p, e.totals[p], true); } B.leads();
        const ms = Object.keys(B.mir).map(Number).filter(m => Object.keys(e.at).some(p => e.at[p] === m)), t0 = re.length ? 1350 : 800, st = Math.min(600, (3050 - t0) / Math.max(1, ms.length)), N = Object.keys(e.at).length, base = {}; for (const p in e.score) base[p] = e.score[p] - (e.scored[p] || 0);
        T.say('The mirrors pay out');
        for (let i = 0; i < ms.length; i++) {
          await b.wait(t0 + i * st); const m = ms[i], ps = Object.keys(e.at).filter(p => e.at[p] === m), X = B.mir[m], win = ps.filter(p => e.scored[p] > 0 || ps.length === 1), tie = win.length > 1; X.el.classList.add('paid'); again(X.el, 'pay');
          for (const p of ps) { const c = B.occ[p].el, w = win.includes(p), s = B.seat[p]; c.classList.remove('lead', 'trail'); c.classList.add(w ? 'win' : 'lost'); if (w) { const q = at(c); Art.fx.burst(q.x, q.y, { color: T.color(p).l, count: isMe(p) ? 22 : 12, radius: isMe(p) ? 90 : 56 }); $('.mr-t', c).textContent = '+' + (e.scored[p] || 0); B.occ[p].t = e.scored[p] || 0; if (isMe(p)) B.seat[p].tt.textContent = e.scored[p] || 0; if (tie) T.float(X.gl, 'Tie: half each', 'soot'); if (e.scored[p]) { T.float(s.el, '+' + e.scored[p], 'gold'); B.score(p, base[p] + e.scored[p], true); } } }
          const pk = PERK[perkOf(m, N)]; if (pk) T.float(X.pl, pk[1] + (ps.length > 1 ? ' each' : ''), pk[2], { below: true });
          const mine = ps.includes(me); snd(win.length ? 'point' : 'miss', { vol: mine ? .9 : .5, pitch: .8 + m * .08 }); if (ps.length > win.length) snd('whoosh', { vol: .2, pitch: .7 }); if (mine) buzz(win.includes(me) ? H.double : H.thud);
        }
        await b.wait(t0 + ms.length * st + 100); for (const p in e.score) B.score(p, e.score[p]);
        if (e.at[me]) { const m = e.at[me], ps = Object.keys(e.at).filter(p => e.at[p] === m && p !== me), g = e.scored[me], top = ps.slice().sort((x, y) => e.totals[y] - e.totals[x])[0], tied = !!ps.length && e.totals[top] === e.totals[me];
          T.say(!ps.length ? 'Alone in ' + mName(m) + ': +' + g : tied ? 'Tied at ' + e.totals[me] + ': half each' + (e.totals[me] % 2 ? ', rounded up' : '') + ', +' + g : g ? 'Your ' + e.totals[me] + ' takes ' + mName(m) + ': +' + g : nm(top) + '’s ' + e.totals[top] + ' takes ' + mName(m) + '. Nothing for you');
          B.cap(g ? '<b>+' + g + '</b> this round' : 'Your reflection mists over'); if (g) { snd('success', { vol: .7 }); buzz(H.surge); } else snd('miss', { vol: .5 }); }
        b.hurry(); await b.wait(3900);
      }
    },
    demo(el, T) {
      return T.loop(el, async s => {
        const cap = h('b.dm-c'), M = [1, 2, 3, 4].map(m => mirror(m, null, 'span')), hall = h('div.mr-hall'), wrap = h('div.mr.mr-dm', { 'data-m': 4 }, hall); M.forEach(x => hall.appendChild(x.el)); el.append(wrap, cap);
        const put = (m, av, col, cls) => { const c = Art.playerColor(col), o = vars(h('span.mr-o' + (cls || ''), null, h('span.mr-oa', null, Art.avatar(av, { size: 34, color: col })), h('b.mr-t')), { '--pc': c.c, '--pd': c.d, '--pl': c.l }); M[m - 1].inn.appendChild(o); M[m - 1].el.classList.add('has'); M[m - 1].el.dataset.c = M[m - 1].inn.children.length; pop(o); return o; };
        cap.textContent = 'Deeper mirrors roll more dice'; for (let i = 0; i < 4; i++) { again(M[i].el, 'pay'); await s(520); } await s(700);
        cap.textContent = 'Everyone secretly steps up to one'; await s(900); const fox = put(4, 'fox+beret', 0), owl = put(4, 'owl+wizard', 3), hare = put(3, 'hare+none', 1); wrap.classList.add('open'); M[3].el.classList.add('crowd', 'crk'); M[2].el.classList.add('alone'); M[0].el.classList.add('empty'); M[1].el.classList.add('empty'); await s(1700);
        cap.textContent = 'Two share the deep one: 15 against 12'; $('.mr-t', fox).textContent = '15'; $('.mr-t', owl).textContent = '12'; $('.mr-t', hare).textContent = '11'; fox.classList.add('lead'); owl.classList.add('trail'); await s(2600);
        cap.innerHTML = 'Only the best roll scores: <u>+15</u>'; fox.classList.remove('lead'); fox.classList.add('win'); owl.classList.remove('trail'); owl.classList.add('lost'); M[3].el.classList.add('paid'); again(M[3].el, 'pay'); await s(2600);
        cap.innerHTML = 'Alone at mirror 3: the whole <u>11</u>'; hare.classList.add('win'); M[2].el.classList.add('paid'); again(M[2].el, 'pay'); await s(2500); cap.textContent = 'Go deep, or go alone?'; await s(2200);
      });
    }
  });

  /* choosing happens on the hall itself: tap a mirror and my reflection steps into it. mode: true = Second Look, 'react' = Undertow */
  function pickMirror(T, c, v, B, mode) {
    const S = T.sel, me = v.me, f = c.fields[0], opt = m => f.options.find(o => o.v === m), react = mode === 'react', hs = history().filter(e => e.round < v.ch.round && (!v.term || v.term.ci == null || e.ci === v.term.ci)), N = v.players.length;
    if (S.mirror != null && !opt(S.mirror)) S.mirror = null;
    const paint = quiet => {
      const m = S.mirror; for (const x in B.mir) { B.mir[x].el.classList.toggle('on', +x === m); B.mir[x].el.setAttribute('aria-pressed', String(+x === m)); }
      if (m == null) { B.unplace(me); B.ghosts(0); B.cap('Alone, the whole roll is yours. Shared, only the best roller scores.'); T.say(react ? 'Undertow: slip into another mirror?' : v.ch.round > 1 && hs.length ? 'Which mirror this time? The glass remembers last round' : 'Which mirror do you step into?'); return; }
      B.place(me, m, { quiet }); if (react) { B.verdict(); B.cap(B.capNow()); T.say('Undertow: ' + B.mine(v)); return; } B.ghosts(m);
      const o = opt(m) || {}, pk = PERK[o.perk || perkOf(m, N)]; B.cap('<b>' + plural(m, 'die', 'dice') + '</b> · about ' + avg(m) + ' · every 6 Surges' + (pk ? ' · <u>' + pk[1] + ' for sure</u>' : ''));
      if (mode !== true) T.say(m === 1 ? 'The Honest Mirror: one die, and a Spark whatever happens' : m === f.options.length ? 'The deepest glass: ' + WORD[m - 1] + ', if nobody outrolls you' : m === 2 ? 'The Laughing Mirror: two dice and a herb' : cap1(WORD[m - 1]) + ', if you are alone or the best there');
    };
    const tap = m => { if ((T.ctl && T.ctl.locked) || !opt(m) || S.mirror === m) return; S.mirror = m; snd('chime', { vol: .45, pitch: .8 + m * .1 }); buzz(10); paint(); const q = at(B.mir[m].gl); Art.fx.sparkle(q.x, q.y, { color: T.color(me).l, count: 8 }); T.changed(); };
    B.on(tap); B.el.classList.remove('shut'); paint(true);
    return { valid: () => S.mirror != null, value: () => ({ mirror: S.mirror }), label: () => S.mirror == null ? 'Choose a mirror' : 'Step into Mirror ' + S.mirror, hint: 'Tap a mirror first', lockedLabel: 'Stepped up',
      onLock() { B.on(null); B.el.classList.add('shut'); if (S.mirror) B.cap('You wait at ' + mName(S.mirror)); }, onUnlock() { B.el.classList.remove('shut'); B.on(tap); },
      destroy() { B.on(null); B.el.classList.remove('shut'); for (const x in B.mir) B.mir[x].el.classList.remove('on'); } };
  }
  const cap1 = s => s[0].toUpperCase() + s.slice(1);
})();
