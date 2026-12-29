/* MISTLECROFT — The Warding (CHALLENGES builder). A dome of glass panes over the school: every Light poured in lights one pane in
   its giver's colour, and the villain's dusk creeps round the outer rim, die by die. The ward holds if the light reaches as far as
   the dusk; if the dusk outruns it, the dome cracks. Styles: src/42x_warding.css. */
(function () {
  'use strict';
  if (!UI.Table || !UI.registerChallenge || !UI.ChKit) return;
  const T = UI.Table, C = T.C, K = T.K, H = T.H, vars = Art.vars, isMe = T.isMe, P = T.P, snd = T.snd, buzz = T.buzz, icon = T.icon, anim = T.anim;
  const { node, locker, second, token, cols, pop, again, at, lastEv, later, k, sum, uid, ic, nm, clone } = UI.ChKit;
  const plural = T.plural, join = T.join;
  void C; void K; void icon; void token; void later; void ic; void clone;

  /* ------------------------------------------------------------------ the sums */
  const baseOf = N => { const b = k('WARD_BASE', 0); return typeof b === 'object' ? (b[N] || 0) : b; };
  const HOLD = () => k('WARD_HOLD', 4), VAL = () => k('WARD_VALIANT', 2), CRV = () => k('WARD_CRAVEN', 1);
  const minus = n => (n < 0 ? '−' + (-n) : String(n)), signed = n => (n < 0 ? '−' + (-n) : '+' + n);
  /** every Strength the wave can have: nd dice + base → { min, max, reach(i): chance it gets as far as pane i, hold(w): chance a ward of w holds } */
  function wave(nd, base) {
    let d = { 0: 1 }; for (let i = 0; i < nd; i++) { const n = {}; for (const s in d) for (let f = 1; f <= 6; f++) n[+s + f] = (n[+s + f] || 0) + d[s] / 6; d = n; }
    const p = {}; for (const s in d) p[+s + base] = d[s];
    const hold = w => { let x = 0; for (const s in p) if (+s <= w) x += p[s]; return x; }, q = f => { for (let s = nd + base; s <= 6 * nd + base; s++) if (hold(s) >= f) return s; return 6 * nd + base; };
    return { nd, base, min: nd + base, max: 6 * nd + base, hold, reach: i => 1 - hold(i - 1), mid: q(.5), lo: q(.25), hi: q(.75) };
  }
  const pc = x => (x >= .995 ? 'every time' : x < .005 ? 'never' : Math.max(1, Math.min(99, Math.round(x * 100))) + '% of the time');
  const rollEv = w => { const L = (Net.state && Net.state.log) || []; for (let i = L.length - 1; i >= 0; i--) if (L[i].t === 'ward-roll' && L[i].wave === w) return L[i]; return null; };

  /* ------------------------------------------------------------------ the dome: M panes of glass, M cells of dusk outside them */
  const CX = 180, CY = 192, R1 = 112, R2 = 146, D1 = 151, D2 = 166;
  function dome(M) {
    const g = uid('wd'), pt = (r, a) => (CX + r * Math.cos(a)).toFixed(1) + ' ' + (CY - r * Math.sin(a)).toFixed(1);
    const seg = (r1, r2, i, pad) => { const a0 = Math.PI * (1 - (i + pad) / M), a1 = Math.PI * (1 - (i + 1 - pad) / M); return `M${pt(r2, a0)}A${r2} ${r2} 0 0 1 ${pt(r2, a1)}L${pt(r1, a1)}A${r1} ${r1} 0 0 0 ${pt(r1, a0)}Z`; };
    let base = '', lit = '', dusk = '', tick = ''; const st = M > 22 ? 4 : M > 12 ? 5 : 2;
    for (let i = 0; i < M; i++) { const d = seg(R1, R2, i, .09); base += `<path d="${d}"/>`; lit += `<path class="wd-pl" d="${d}"/>`; dusk += `<path class="wd-dk" d="${seg(D1, D2, i, .04)}"/>`; }
    for (let t = st; t < M; t += st) { const a = Math.PI * (1 - t / M); tick += `<text x="${(CX + 179 * Math.cos(a)).toFixed(1)}" y="${(CY - 179 * Math.sin(a) + 5).toFixed(1)}">${t}</text>`; }
    const el = node(`<svg class="wd-svg" viewBox="0 0 360 200" aria-hidden="true"><defs>
      <radialGradient id="${g}" cx="50%" cy="100%" r="100%"><stop offset="0" stop-color="#fff6d2" stop-opacity=".95"/><stop offset=".5" stop-color="#ffc861" stop-opacity=".4"/><stop offset="1" stop-color="#ffb347" stop-opacity=".04"/></radialGradient>
      <radialGradient id="${g}d" cx="50%" cy="0%" r="100%"><stop offset="0" stop-color="#b78cff" stop-opacity=".85"/><stop offset=".6" stop-color="#5a2d94" stop-opacity=".6"/><stop offset="1" stop-color="#1a0b33" stop-opacity=".5"/></radialGradient>
      <linearGradient id="${g}k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3570"/><stop offset="1" stop-color="#15122e"/></linearGradient></defs>
      <path class="wd-sky" d="M10 192A170 170 0 0 1 350 192Z"/>
      <path class="wd-in" d="M68 192A112 112 0 0 1 292 192Z"/><path class="wd-gl" d="M68 192A112 112 0 0 1 292 192Z" fill="url(#${g})"/><path class="wd-fl" d="M68 192A112 112 0 0 1 292 192Z" fill="url(#${g}d)"/>
      <g class="wd-kp" transform="translate(-5 0)"><path d="M144 192v-26l7-8 7 8v8h8v-30l8-12 8 12v6h8v-18l8-13 8 13v30h8v-14l6-7 6 7v44Z" fill="url(#${g}k)"/><path class="wd-wi" d="M172 150h3v6h-3zM196 136h3v6h-3zM196 150h3v6h-3zM149 172h3v5h-3zM218 158h3v5h-3zM184 164h3v6h-3z"/></g>
      <g class="wd-pb">${base}</g><g class="wd-ps">${lit}</g><g class="wd-ds">${dusk}</g>
      <path class="wd-ck" d="M180 80l-9 20 13 15-11 19 10 15-6 17M171 100l-24 10-9 19M184 115l25 7 11 21M173 134l-19 12"/>
      <g class="wd-tk">${tick}</g><path class="wd-bs" d="M6 193H354"/>
      <text class="wd-lb" x="102" y="162">Ward</text><text class="wd-wn" x="102" y="188">0</text><text class="wd-lb d" x="258" y="162">Wave</text><text class="wd-sn" x="258" y="188">?</text></svg>`);
    const PL = [...el.querySelectorAll('.wd-pl')], DK = [...el.querySelectorAll('.wd-dk')], wn = el.querySelector('.wd-wn'), sn = el.querySelector('.wd-sn');
    return { el, M, wn, sn,
      /** list[i] = { c: colour, cls } for every lit pane, from the left */
      panes(list) { PL.forEach((p, i) => { const x = list[i]; p.setAttribute('class', 'wd-pl' + (x ? ' on' + (x.cls ? ' ' + x.cls : '') : '')); if (x) p.style.fill = x.c; }); },
      /** n cells of dusk for certain; beyond them `may(i)` is the chance that the wave gets as far as cell i */
      dusk(n, may) { DK.forEach((d, i) => { const on = n != null && i < n; d.classList.toggle('on', on); d.style.opacity = on ? '' : may ? (may(i + 1) * .42).toFixed(2) : '0'; }); },
      /** the two sums under the dome; x: a smaller suffix for Light that is not certain yet */
      nums(w, s, x) { wn.textContent = w; if (x) { const t = document.createElementNS('http://www.w3.org/2000/svg', 'tspan'); t.setAttribute('class', 'wd-x'); t.textContent = x; wn.appendChild(t); } sn.textContent = s; },
      paneEl: i => PL[clamp(i, 0, M - 1)], duskEl: i => DK[clamp(i, 0, M - 1)] };
  }
  const WHITE = '#f4ecff', CAP0 = 'To hold, the light must reach as far as the wave';

  UI.registerChallenge('warding', {
    pitch: ['Two waves break over the school. In secret, everyone pours Light into the dome.', 'If it holds, all who gave are paid and the Dusk falls by 1. If it breaks, the Dusk rises by 1 and whoever gave the least is Craven.'],
    caption: 'Give, or let the others give?',
    note(r) { const e = lastEv('ward'), L0 = k('WARD_LIGHT', 6); if (!e || !e.light || e.light[r.p] == null) return plural(r.score, 'point'); const kept = e.light[r.p]; return 'Poured ' + (L0 - kept) + ' Light, kept ' + kept + ' · ' + plural(r.score, 'point'); },

    mount(T, v) {
      const me = v.me, ord = T.order().map(p => p.id), riv = ord.slice(1), N = ord.length, nd = Math.max(1, N - 1), L0 = k('WARD_LIGHT', 6), WV = k('WARD_WAVES', 2), seat = {};
      const W = wave(nd, baseOf(N)), M = Math.max(W.max, 8), D = dome(M), el = h('div.wd', { 'data-n': riv.length, 'data-s': 'choose' });
      /* the top strip: which wave, and the villain's sum */
      const pips = h('span.wd-pp'), baseEl = h('b.wd-eb'), tot = h('b.wd-et', null, '?'), rng = h('span.wd-er'), ds = Math.min(40, Math.floor(196 / nd) - 6);
      const slots = Array.from({ length: nd }, (_, i) => { const die = T.die(1, { size: ds, color: 'sick', yaw: i % 2 ? -.12 : .12 }); return { die, el: h('span.wd-s.q', null, die, h('i', null, '?')) }; });
      const top = h('div.wd-t', null, h('div.wd-wv', null, h('span.lbl', null, 'Wave'), pips), h('div.wd-q', null, h('div.wd-e', null, slots.map(s => s.el), baseEl, h('i.wd-eq', null, '='), tot), rng));
      const verdict = h('div.wd-v'), capEl = h('p.wd-c'), dm = h('div.wd-dm', null, D.el, verdict), rv = h('div.wd-rv');
      riv.forEach(p => {
        const s = seat[p] = { p, pts: 0, light: L0 }; s.chip = h('b.wd-g.un', null, '?'); s.lk = h('span.wd-lk'); s.dots = h('span.wd-o', null, Array.from({ length: L0 }, () => h('i'))); s.pt = h('b.wd-pt', null, '0'); s.st = h('span.wd-st');
        s.el = vars(h('div.wd-r', { 'data-at': p }, h('span.wd-a', null, T.avatar(p, 34), s.pt), h('span.wd-gc', null, s.chip, s.lk), h('b.wd-n', null, nm(p)), s.dots, s.st), cols(p)); rv.appendChild(s.el);
      });
      const m = seat[me] = { p: me, pts: 0, light: L0 }; let onPour = null;
      m.orbs = Array.from({ length: L0 }, (_, i) => h('button.wd-ob', { type: 'button', 'aria-label': 'Light ' + (i + 1), onclick: () => { if (onPour) onPour(i); } }, h('i')));
      m.zero = h('button.wd-z', { type: 'button', onclick: () => { if (onPour) onPour(-1); } }, 'Give nothing'); m.pt = h('b.wd-pt', null, '0'); m.chip = h('b.wd-g'); m.note = h('p.wd-nt'); m.st = h('span.wd-st'); m.sp = h('div.wd-sp');
      m.el = vars(h('div.wd-m', { 'data-at': me }, h('div.wd-mh', null, h('span.lbl', null, 'Your Light'), m.chip, h('span.wd-mp', null, m.pt, h('i', null, 'wave points'))), h('div.wd-or', null, m.orbs, m.zero), m.sp, m.note, m.st), cols(me));
      el.append(top, dm, capEl, rv, m.el);

      const stack = cm => ord.filter(p => cm[p] != null).sort((a, b) => cm[a] - cm[b]);      // the least giver's panes come first
      const api = { el, seat, D, W, M, N, ord, hidesRivals: true, popY: '58%', ward: null, str: null, commit: null,
        stage(x) { el.dataset.s = x; },
        cap(t) { capEl.textContent = t || ''; capEl.classList.toggle('none', !t); },
        on(f) { onPour = f || null; el.classList.toggle('pick', !!f); },
        wave(r, waves, cur) { pips.innerHTML = ''; for (let i = 1; i <= WV; i++) { const w = (waves || [])[i - 1]; pips.appendChild(h('i' + (w ? w.hold ? '.held' : '.broke' : i === r ? '.cur' : ''), { title: w ? (w.hold ? 'Held' : 'Broke') : '' }, String(i))); } void cur; },
        light(p, n) { const s = seat[p]; if (!s) return; s.light = n; if (s.dots) [...s.dots.children].forEach((d, i) => d.classList.toggle('off', i >= n)); if (p === me) m.orbs.forEach((o, i) => o.classList.toggle('gone', i < L0 - n)); },
        pts(p, n, a) { const s = seat[p]; if (!s) return; const was = s.pts; s.pts = n; s.pt.textContent = minus(n); s.pt.classList.toggle('neg', n < 0); if (a && was !== n) again(s.pt, 'bump'); },
        chip(p, n, a) { const s = seat[p]; if (!s) return; s.chip.textContent = n == null ? (p === me ? '' : '?') : p === me ? 'Poured ' + n : String(n); s.chip.classList.toggle('un', n == null); s.chip.classList.toggle('zero', n === 0); if (a && n != null) pop(s.chip); },
        stamp(p, list) { const s = seat[p]; if (!s) return; s.st.innerHTML = ''; (list || []).forEach(x => s.st.appendChild(h('b.' + x[1], null, x[0]))); if (list && list.length) pop(s.st, 1.3); },
        /** my orbs while I choose: n poured of the ones I still have, at most max */
        pour(n, max) { const gone = L0 - m.light; m.orbs.forEach((o, i) => { const j = i - gone, can = j >= 0 && j < max; o.classList.toggle('on', n != null && j >= 0 && j < n); o.classList.toggle('nope', j >= max); if (can && onPour) o.dataset.pick = '1'; else delete o.dataset.pick; }); m.zero.classList.toggle('on', n === 0); if (onPour) m.zero.dataset.pick = '1'; else delete m.zero.dataset.pick; },
        unpick() { m.orbs.forEach(o => { delete o.dataset.pick; }); delete m.zero.dataset.pick; },
        note(list) { m.note.innerHTML = ''; (list || []).forEach(x => m.note.appendChild(h('span' + (x[1] ? '.' + x[1] : ''), null, x[0]))); },
        /** before the reveal: my own panes, and how far the dome would reach if the others gave as I do */
        ghost(n) { const L = []; if (n) { for (let i = 0; i < n; i++) L.push({ c: T.color(me).c, cls: 'me' }); for (let i = 0; i < n * (N - 1); i++) L.push({ c: WHITE, cls: 'hy' }); } D.panes(L); D.nums(n == null ? '?' : n, api.str == null ? '?' : api.str, n == null ? '' : '+?'); api.ward = null; },
        /** light the panes for these commitments; extra: my Sparks not yet sent */
        fill(cm, extra) { api.commit = Object.assign({}, cm); const L = []; for (const p of stack(cm)) for (let i = 0; i < cm[p]; i++) L.push({ c: T.color(p).c }); for (let i = 0; i < (extra || 0); i++) L.push({ c: T.color(me).c, cls: 'me' }); api.ward = sum(Object.values(cm)); D.panes(L); D.nums(api.ward, api.str == null ? '?' : api.str, extra ? '+' + extra : ''); api.side(extra || 0); },
        /** the dusk stands at n */
        dusk(n) { api.str = n; D.dusk(Math.max(0, n)); D.nums(api.ward == null ? '?' : api.ward, n); api.side(0); },
        side(extra) { const ok = api.ward != null && api.str != null; el.classList.toggle('short', ok && api.ward + extra < api.str); el.classList.toggle('safe', ok && api.ward + extra >= api.str); },
        unknown() { api.str = null; slots.forEach(s => s.el.classList.add('q')); tot.textContent = '?'; api.base(W.base); D.dusk(null, W.reach); el.classList.remove('short', 'safe'); rng.textContent = W.min + ' to ' + W.max + ', mostly ' + (W.lo === W.hi ? W.lo : W.lo + ' to ' + W.hi); },
        base(b) { baseEl.textContent = b ? (b > 0 ? '+ ' + b : '− ' + (-b)) : ''; },
        dice(faces, b, total) { faces.forEach((f, i) => { const s = slots[i]; if (!s) return; if (s.die.face !== f) s.die.set(f); s.el.classList.remove('q'); }); api.base(b); const t = total == null ? sum(faces) + b : total; tot.textContent = t; rng.textContent = 'The wave strikes for ' + t; api.dusk(t); },
        slots, tot, rng,
        verdict(hold, a, b) { verdict.innerHTML = ''; el.classList.remove('held', 'broke'); if (hold == null) return; el.classList.add(hold ? 'held' : 'broke'); verdict.append(h('b', null, hold ? 'The ward holds' : 'The ward breaks'), h('i', null, a + ' Light against ' + b)); },
        update(v2) { api.locks(v2); },
        sync(v2) {
          const ch = v2.ch; if (!ch || ch.id !== 'warding') return; const d = ch.data || {}, t = v2.step && v2.step.type; api.verdict(null); api.on(null); m.sp.innerHTML = ''; api.note(null);
          api.wave(Math.max(1, ch.round), d.waves);
          for (const p of ord) { api.light(p, d.light && d.light[p] != null ? d.light[p] : L0); api.pts(p, d.pts ? d.pts[p] || 0 : 0); api.stamp(p, null); }
          if (ch.revealed && ch.commit) { const e = rollEv(ch.round); api.stage(t === 'tweak' ? 'tweak' : 'open'); for (const p of ord) api.chip(p, ch.commit[p]); api.str = null; api.fill(ch.commit); if (ch.strength) api.dice(ch.strength, e ? e.base : W.base, e ? e.total : null); else api.unknown(); api.cap(''); }
          else { api.stage('choose'); for (const p of ord) api.chip(p, null); api.unknown(); api.ghost(null); api.commit = null; api.cap((d.waves || []).length ? 'Gold number: wave points. Small dots: Light left' : CAP0); }
          api.pour(null, 0); api.locks(v2);
        },
        destroy() { onPour = null; } };
      api.locks = locker(seat); api.unknown(); api.ghost(null); api.wave(1, []); return api;
    },

    steps: {
      choose: wardChoose,
      peek: second(wardChoose, Object.assign((B, info) => { for (const p in info) { const x = info[p].choice; if (x && B.seat[p]) { B.chip(p, x.light, true); B.seat[p].el.classList.add('seen'); } } }, { say: info => join(Object.keys(info).map(p => nm(p) + ' pours ' + ((info[p].choice || {}).light || 0))) })),
      tweak(T, c, v, B) {
        const S = T.sel, val = c.sparkLightValue || k('WARD_SPARK_LIGHT', 2), can = c.sparkLight && c.sparks > 0, cm = (v.ch && v.ch.commit) || B.commit || {}, nothing = !can && !(c.casts || []).length, box = B.seat[v.me].sp, btn = [];
        B.stage('tweak'); S.sp = Math.min(S.sp || 0, can ? c.sparks : 0); box.innerHTML = '';
        const gap = () => (B.str == null || B.ward == null ? 0 : B.str - B.ward);
        const paint = () => {
          btn.forEach((b, i) => { b.classList.toggle('mark', i < S.sp); b.classList.toggle('on', i < S.sp); }); B.fill(cm, S.sp * val); const g = gap() - S.sp * val;
          B.cap(gap() > 0 ? (g > 0 ? (S.sp ? 'Even with yours, ' + g + ' short' : g + ' short') + '. Others may add Sparks too' : 'Your ' + plural(S.sp, 'Spark') + ' would close the gap') : g === 0 ? 'The dome holds by a hair. Nothing to spare' : 'The dome stands, with ' + (-g) + ' to spare');
          T.say(nothing ? (gap() > 0 ? 'The wave is ' + gap() + ' ahead. Nothing left but hope' : 'The dome stands. Watching the others…') : !can ? 'Any last-moment magic?' : gap() > 0 ? gap() + ' short: each Spark pours ' + val + ' more Light' : 'It holds for now. A Spark adds ' + val + ' Light, if you want the glory');
        };
        if (can) { const n = Math.min(c.sparks, 5); for (let i = 0; i < n; i++) { const b = h('button.wd-sk.twk', { type: 'button', 'aria-label': 'Spend a Spark', html: Art.icon('sparkle', 22) }, h('b', null, '+' + val)); b.onclick = () => { if (T.ctl && T.ctl.locked) return; S.sp = S.sp === i + 1 ? i : i + 1; snd('spark'); buzz(10); paint(); T.changed(); }; btn.push(b); } box.append(h('span.wd-sl', null, 'Sparks: +' + val + ' Light each'), h('span.wd-sr', null, btn)); }
        paint(); if (can) setTimeout(() => { if (box.isConnected && T.ctl === ctl) box.scrollIntoView({ block: 'nearest' }); }, 460);
        const ctl = { kind: 'tweak', auto: true, wait: false, get lockedLabel() { return S.sp ? 'Sparks poured' : 'Standing fast'; }, valid: () => true, value: () => Object.assign({ rerolls: [] }, S.sp ? { sparks: S.sp } : null),
          label: () => (S.sp ? 'Pour ' + S.sp * val + ' more Light' : (S.casts || []).length ? 'Cast' : 'Stand fast'), sub: () => (S.sp ? plural(S.sp, 'Spark') : ''),
          destroy() { box.innerHTML = ''; if (B.commit) B.fill(cm, 0); } };
        if (nothing) ctl.pass = 700; return ctl;
      }
    },

    beats: {
      async reveal(T, b, B) {
        const e = b.find('reveal'), ch = b.ch; if (!e || !B) return; T.ctlEl.innerHTML = ''; B.on(null); B.verdict(null); B.stage('open'); B.cap(''); B.note(null); B.unpick();
        for (const p in B.seat) { const s = B.seat[p]; if (s.lk) { s.lk.innerHTML = ''; s.on = false; } s.el.classList.remove('sealed', 'seen'); B.chip(p, null); B.stamp(p, null); }
        B.str = null; B.ward = 0; B.D.panes([]); B.D.nums(0, '?'); T.say('Every hand opens…'); snd('heartbeat'); buzz(H.heart); await b.wait(600); snd('drumroll', { vol: .3 });
        const cm = {}, ids = B.ord.filter(p => e.choices[p]).sort((x, y) => e.choices[x].light - e.choices[y].light), st = Math.min(420, 1500 / Math.max(1, ids.length));
        for (let i = 0; i < ids.length; i++) {
          const p = ids[i], n = e.choices[p].light || 0, s = B.seat[p], was = B.ward || 0; await b.wait(800 + i * st); cm[p] = n; B.chip(p, n, true); if (ch && ch.data && ch.data.light) B.light(p, ch.data.light[p]); if (isMe(p)) B.pour(null, 0); B.fill(cm);
          if (n) { for (let j = 0; j < n; j++) Art.fx.glowTo(s.el, at(B.D.paneEl(was + j)), { color: T.color(p).l, count: 1 }); snd('point', { vol: .5, pitch: .8 + B.ward * .04 }); again(B.D.wn, 'bump'); if (isMe(p)) buzz(10); }
          else { snd('miss', { vol: .35 }); const q = at(s.chip); Art.fx.smoke(q.x, q.y, { count: 5, color: '#4a4560' }); }
        }
        await b.wait(2400); const zero = ids.filter(p => !e.choices[p].light); T.say(zero.length ? join(zero.map(T.name)) + (zero.length === 1 && !isMe(zero[0]) ? ' gives' : ' give') + ' nothing. ' + B.ward + ' Light in the dome' : B.ward + ' Light in the dome');
        snd('reveal', { vol: .6 }); await T.playCasts(b, b.all('cast').filter(x => x.when !== 'tweak'));
      },
      async roll(T, b, B) {
        const e = b.find('ward-roll'); if (!e || !B) return; T.ctlEl.innerHTML = ''; B.on(null); B.stage('roll'); B.cap(''); for (const p in e.commit) B.chip(p, e.commit[p]); B.str = null; B.fill(e.commit); B.D.dusk(0); B.D.nums(B.ward, 0);
        const vn = (C.villains[T.v.term.villain] || {}).name || 'The villain'; T.say(vn + ' gathers a wave…'); B.base(e.base); B.tot.textContent = '?'; B.rng.textContent = plural(e.strength.length, 'die', 'dice') + (e.base ? (e.base > 0 ? ' and ' + e.base + ' more' : ', less ' + (-e.base)) : '');
        await b.wait(300); B.slots.forEach(s => s.el.classList.remove('q')); snd('whoosh', { vol: .3 });
        await T.roll(e.strength.map((f, i) => ({ el: B.slots[i] && B.slots[i].die, face: f, color: 'sick', main: i === 0, delay: i * 80 })).filter(x => x.el), { duration: 1500 }); e.strength.forEach((f, i) => { const s = B.slots[i]; if (s && s.die.face !== f) s.die.set(f); });
        /* the dusk climbs the rim: first its own weight, then die by die */
        const parts = []; if (e.base > 0) parts.push([e.base, null]); e.strength.forEach((f, i) => parts.push([f, i])); if (e.base < 0) parts.push([e.base, null]);
        const st = Math.min(620, 2500 / parts.length); let cur = 0, passed = false;
        for (let i = 0; i < parts.length; i++) {
          await b.wait(2150 + i * st); const [n, di] = parts[i]; cur += n; B.dusk(cur); B.tot.textContent = cur; again(B.D.sn, 'bump'); if (di != null) again(B.slots[di].el, 'burst'); else again($('.wd-eb', B.el), 'burst');
          snd('hit', { vol: .35, pitch: .6 + i * .06 }); buzz(8); const q = at(B.D.duskEl(Math.max(0, cur - 1))); Art.fx.smoke(q.x, q.y, { count: 6, color: '#8b4fc4' });
          if (!passed && cur > B.ward) { passed = true; snd('heartbeat', { vol: 1 }); T.say('The wave is past the light…'); }
        }
        await b.wait(2200 + parts.length * st + 250); B.dice(e.strength, e.base, e.total); b.hurry(); const g = e.total - B.ward;
        T.say(g > 0 ? e.total + ' against ' + B.ward + ': the dome is ' + g + ' short' : g === 0 ? e.total + ' against ' + B.ward + ': it holds by a hair' : B.ward + ' against ' + e.total + ': the dome stands'); if (g > 0) { snd('miss', { vol: .5 }); buzz(H.thud); } else snd('glow', { vol: .6 });
        await b.wait(5800);
      },
      async score(T, b, B) {
        const e = b.find('ward'); if (!e || !B) return; T.ctlEl.innerHTML = ''; B.on(null); B.stage('score'); B.cap(''); B.note(null); const me = T.v.me, ch = b.ch, sp = b.all('spark-light'), m = B.seat[me]; if (m) m.sp.innerHTML = '';
        const r = b.find('ward-roll') || rollEv(e.wave); if (r) B.dice(r.strength, r.base, r.total); else B.dusk(e.strength);
        /* where the board stood before the Sparks: what it shows now, or the final sums without the Sparks */
        const cm = Object.assign({}, e.commit); for (const x of sp) cm[x.p] = Math.max(0, (cm[x.p] || 0) - x.light); for (const p in cm) B.chip(p, cm[p]); B.fill(cm);
        const tw = T.playTweaks(b, B); T.say(B.ward + ' Light against ' + e.strength + '…');
        for (const x of sp) { await b.sleep(180); cm[x.p] += x.light; const s = B.seat[x.p], was = B.ward; B.chip(x.p, cm[x.p], true); B.fill(cm); if (s) { T.float(s.el, '+' + x.light, 'gold'); for (let j = 0; j < x.light; j++) Art.fx.glowTo(s.el, at(B.D.paneEl(was + j)), { color: '#ffe38a', count: 1 }); } snd('spark', { vol: isMe(x.p) ? 1 : .6 }); }
        await Promise.race([tw, b.sleep(sp.length ? 500 : 900)]); for (const p in e.commit) B.chip(p, e.commit[p]); B.fill(e.commit); B.dusk(e.strength);
        await b.wait(1150); B.verdict(e.hold, e.ward, e.strength); const c = at(B.D.el);
        if (e.hold) { snd('success', { vol: .8 }); snd('gong', { vol: .35, pitch: 1.5 }); buzz(H.surge); Art.fx.burst(c.x, c.y, { color: '#ffd27a', radius: 170, count: 30 }); for (const p in e.commit) if (e.commit[p] >= 1 && B.seat[p]) T.float(B.seat[p].el, '+' + HOLD(), 'gold'); }
        else { snd('hit', { vol: .9, pitch: .6 }); snd('fizzle', { vol: .5 }); buzz([60, 40, 60, 40, 200]); Art.fx.smoke(c.x, c.y, { count: 22, color: '#6b3fa8' }); if (!T.calm()) { T.stage.classList.add('shake'); setTimeout(() => T.stage && T.stage.classList.remove('shake'), 600); } }
        B.wave(e.wave, ((ch && ch.data && ch.data.waves) || []).slice(0, e.wave - 1).concat([{ hold: e.hold }]));
        /* b.ch is the view after this wave, except for the last wave: then it is the one from before the scoring */
        await b.wait(2050); const d = ch && ch.data && ch.data.pts, incl = d && (ch.data.waves || []).length >= e.wave, start = {}; for (const p in B.seat) start[p] = B.seat[p].pts;
        const base = p => (d && d[p] != null ? (incl ? d[p] : d[p] + (e.gained[p] || 0)) : start[p] + (e.gained[p] || 0));
        for (const p of B.ord) { if (e.commit[p] == null) continue; const L = []; if (e.valiant.includes(p)) L.push(['Valiant +' + VAL(), 'val']); if (e.craven.includes(p)) L.push(['Craven −' + CRV(), 'crv']); B.stamp(p, L); B.pts(p, base(p), true); if (e.light && e.light[p] != null) B.light(p, e.light[p]); }
        if (e.valiant.length || e.craven.length) snd('seal', { vol: .7 }); const g = e.gained[me] || 0, gave = e.commit[me] >= 1, va = e.valiant.includes(me), cr = e.craven.includes(me);
        T.say(e.hold ? (gave ? 'It holds: +' + HOLD() + ' for you' + (va ? ', and +' + VAL() + ' for giving the most' : '') : 'It holds, but you gave nothing: no points for you') : va && cr ? 'It breaks. All gave alike: Valiant and Craven at once, ' + signed(g) : cr ? 'It breaks, and you gave the least: Craven, −' + CRV() : va ? 'It breaks, but you gave the most: Valiant, +' + VAL() : 'It breaks. No shame for you, and no glory');
        if (g > 0) snd('point'); else if (g < 0) { snd('miss', { vol: .6 }); buzz(H.thud); }
        b.hurry(); await b.wait(3900);
      }
    },

    demo(el, T) {
      return T.loop(el, async s => {
        const D = dome(16), cap = h('b.dm-c'), give = [3, 0, 4, 2], av = ['owl+beret', 'fox+none', 'hare+none', 'cat+none'], col = [0, 3, 1, 4].map(i => Art.playerColor(i));
        const tk = give.map((n, i) => { const g = h('b.wd-g.un', null, '?'), st = h('span.wd-st'); return { g, st, el: vars(h('div.wd-r', null, h('span.wd-a', null, Art.avatar(av[i], { size: 34, color: [0, 3, 1, 4][i] })), h('span.wd-gc', null, g), st), { '--pc': col[i].c, '--pd': col[i].d, '--pl': col[i].l }) }; });
        const box = h('div.wd.wd-demo', null, h('div.wd-dl', null, tk[0].el, tk[1].el), h('div.wd-dm', null, D.el), h('div.wd-dl', null, tk[2].el, tk[3].el)); el.append(box, cap);
        const panes = (L, extra) => { const o = []; [1, 3, 0, 2].forEach(i => { for (let j = 0; j < L[i]; j++) o.push({ c: col[i].c }); }); for (let j = 0; j < (extra || 0); j++) o.push({ c: '#ffe38a', cls: 'me' }); D.panes(o); };
        const reset = () => { box.classList.remove('held', 'broke', 'short', 'safe'); tk.forEach(t => { t.g.textContent = '?'; t.g.className = 'wd-g un'; t.st.innerHTML = ''; }); D.panes([]); D.dusk(null, i => (i <= 5 ? 1 : i >= 16 ? .1 : 1 - (i - 5) / 12)); D.nums('?', '?'); };
        reset(); cap.textContent = 'Everyone pours Light in secret: 0 to 4'; await s(2400);
        const L = [0, 0, 0, 0]; give.forEach((n, i) => { L[i] = n; tk[i].g.textContent = n; tk[i].g.className = 'wd-g' + (n ? '' : ' zero'); }); panes(L); D.nums(9, '?'); cap.textContent = 'Nine Light in the dome'; await s(1700);
        cap.textContent = 'The wave rolls its dice…'; for (const n of [2, 6, 10]) { D.dusk(n); D.nums(9, n); await s(520); } box.classList.add('short'); cap.textContent = '10 against 9: one short'; await s(1500);
        panes(L, 2); D.nums(11, 10); box.classList.remove('short'); cap.textContent = 'A Spark pours 2 more…'; await s(1300);
        box.classList.add('held'); cap.innerHTML = 'It holds: <u>+4</u> to all who gave'; tk[2].st.appendChild(h('b.val', null, 'Valiant +2')); await s(2600);
        reset(); give.forEach((n, i) => { const x = [2, 0, 1, 1][i]; L[i] = x; tk[i].g.textContent = x; tk[i].g.className = 'wd-g' + (x ? '' : ' zero'); }); panes(L); D.dusk(11); D.nums(4, 11); box.classList.add('short'); cap.textContent = 'Next wave, nobody gives much'; await s(1700);
        box.classList.add('broke'); tk[1].st.appendChild(h('b.crv', null, 'Craven −1')); cap.innerHTML = 'It breaks: the least is Craven, <u>−1</u>'; await s(2900);
      });
    }
  });

  function wardChoose(T, c, v, B) {
    const f = c.fields[0], S = T.sel, max = f.max, left = f.left == null ? B.seat[v.me].light : f.left, N = B.N, W = B.W, me = B.seat[v.me];
    B.stage('choose'); if (S.light != null) S.light = clamp(S.light, 0, max);
    /* if I give nothing: the most the others can still pour, against every wave the villain can roll */
    const without = () => { const most = sum(B.ord.filter(p => !isMe(p)).map(p => Math.min(k('WARD_MAX', 4), B.seat[p].light))), x = W.hold(most); return most < W.min ? 'Without you it cannot hold, unless Sparks or spells help' : x < .495 ? 'Without you, even the most they can pour holds only ' + pc(x) : 'Without you, the others need about ' + W.mid + ' Light'; };
    const paint = () => {
      const n = S.light; B.pour(n, max); B.ghost(n);
      if (n == null) { T.say('How much Light will you pour into the dome?'); B.cap(((v.ch.data || {}).waves || []).length ? 'Gold number: wave points. Small dots: Light left' : CAP0); B.note([['Light you keep: +1 each at the end', 'dim']]); return; }
      const kept = left - n; T.say(n ? 'You pour ' + n + ', and keep ' + kept : 'You give nothing, and keep all ' + kept);
      B.cap(n ? (N === 2 ? 'If you both pour ' + n : 'If all ' + N + ' pour ' + n) + ': a ward of ' + n * N + ' holds ' + pc(W.hold(n * N)) : without());
      B.note([['Kept +' + kept, kept ? 'good' : 'dim'], n ? ['Holds +' + HOLD(), 'good'] : ['Holds: 0 for you', 'dim'], n ? ['Top giver +' + VAL(), 'good.x'] : null, ['Breaks: least −' + CRV(), n ? 'dim' : 'bad']].filter(Boolean));
    };
    B.on(i => {
      if (T.ctl && T.ctl.locked) return; const gone = B.seat[v.me].orbs.length - me.light; let n; if (i < 0) n = 0; else { const j = i - gone; if (j < 0) return; if (j >= max) { UI.toast(max ? 'No more than ' + max + ' in one wave' : 'You have no Light left'); return; } n = S.light === j + 1 ? j : j + 1; }
      if (n === S.light) return; const up = S.light == null || n > S.light; S.light = n; snd(up ? 'glow' : 'tick', { vol: .5, pitch: .9 + n * .1 }); buzz(8); paint(); T.changed();
    });
    paint();
    return { valid: () => S.light != null, value: () => ({ light: S.light }), label: () => (S.light == null ? 'Pour your Light' : S.light ? 'Pour ' + S.light + ' Light' : 'Give nothing'), hint: 'Tap an orb to pour it, or give nothing',
      onLock() { B.el.classList.add('sent'); }, onUnlock() { B.el.classList.remove('sent'); },
      destroy() { B.on(null); B.el.classList.remove('sent'); B.unpick(); B.note(null); } };
  }
})();
