/* ==========================================================================
   MISTLECROFT — the last ten minutes (FINALE builder): the Long Bell, the Reckoning, the Cup and the Chronicle.
   Registers two phases with the table (read the header of src/41_table.js first). Styles: src/43_finale.css.
     finale  mount (the Heart bell and everybody's seat) · steps commit, peek, tweak · beats omen, reveal, roll, strike
     over    one show on the shared clock: the bell breaks or the villain endures, the lanterns are counted, the Cup is
             given; then the Chronicle stays until the host asks for another evening
   In this file: 1 villains and words · 2 the bell · 3 the board · 4 choosing · 5 the beats of a toll ·
                 6 the ending show · 7 the Reckoning · 8 the Cup and the Chronicle.
   The bell is drawn (SVG) and only ever moved with transform and opacity, so it is the same on every phone.
   Every moment is timed from the server clock: all phones see it together and a refresh lands in the right place.
   Things you can tap to choose carry data-pick, so the browser tests can play every screen.
   ========================================================================== */
(function () {
  'use strict';
  if (!UI.Table || !UI.registerPhase) return;
  const T = UI.Table, C = T.C, K = T.K, H = T.H, vars = Art.vars, isMe = T.isMe, P = T.P, snd = T.snd, buzz = T.buzz, icon = T.icon, anim = T.anim;
  const plural = T.plural, join = T.join, tapOn = T.tapOn, calm = T.calm, now = T.now, painted = T.painted, nameOf = T.nameOf, color = T.color, avatar = T.avatar;
  let uidN = 0; const uid = p => p + (++uidN).toString(36);
  const k = (key, d) => (K[key] == null ? d : K[key]);
  const sum = l => l.reduce((a, b) => a + b, 0);
  const node = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const cols = pid => ({ '--pc': color(pid).c, '--pd': color(pid).d, '--pl': color(pid).l });
  const nm = pid => P(pid).name, you = pid => (isMe(pid) ? 'You' : nm(pid));
  const names = l => join(l.map(you));
  const at = el => Art.fx.center(el);
  const rgb = c => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return 'rgb(' + x.map((q, i) => Math.round(q + (y[i] - q) * t)).join(',') + ')'; };
  const rnd = seed => { let a = seed >>> 0 || 1; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; };
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const lastEv = t => { const L = (Net.state && Net.state.log) || []; for (let i = L.length - 1; i >= 0; i--) if (L[i].t === t) return L[i]; return null; };

  /* ================================================================== 1. VILLAINS AND WORDS */
  const VIL = {
    gloam: { glow: '#9a6cff', hot: '#ffb070', come: 'It has come for the brightest flame.', short: 'Most dice thrown: 2s go dark too', fall: ['The Gloam comes apart', 'Every shadow in the school lets go at once.'], stay: ['The Gloam takes the night', 'It carries the bell off into the dark, humming.'] },
    choir: { glow: '#9cc6ee', hot: '#ffe9b0', come: 'They have come for every voice.', short: 'Top striker: no spells next toll', fall: ['The Hollow Choir falls silent', 'One by one, the stolen voices come home.'], stay: ['The Hollow Choir sings on', 'Nobody in Mistlecroft will sleep tonight.'] },
    warden: { glow: '#e0843e', hot: '#ffc266', come: 'It has come to lock the last door.', short: 'Faces 2, 3 and 4 deal nothing', fall: ['The Rust Warden falls to pieces', 'A thousand keys ring on the stones, and every door swings open.'], stay: ['The Rust Warden locks up', 'Every door in the school clicks shut behind it.'] },
    moth: { glow: '#e6cc86', hot: '#fff0b4', come: 'She has come to drink the last light.', short: 'Fewest thrown: lose a saved die', fall: ['The Moth Queen turns to dust', 'Moonlight drifts down over the roofs like snow.'], stay: ['The Moth Queen drinks deep', 'She leaves the lamps dry and the windows cold.'] },
    crown: { glow: '#ff6d2e', hot: '#ffc75e', come: 'It has come to collect what it is owed.', short: 'Each Ash darkens one more face', fall: ['The Ashen Crown goes out', 'Its bargains crumble. Nobody owes it anything.'], stay: ['The Ashen Crown keeps the change', 'It counts its cinders and settles down to wait.'] }
  };
  const TOLL = ['', 'The First Toll', 'The Second Toll', 'The Third Toll', 'The Fourth Toll'];
  const vil = v => v.term.villain, VL = v => C.villains[vil(v)] || {}, VI = v => VIL[vil(v)] || VIL.gloam;
  const keeper3 = v => (v.term.stage >= 3 ? v.term.keeper : null);
  const sigil = (id, s) => h('span.fn-sig', { html: `<svg viewBox="0 0 100 100" width="${s || 24}" height="${s || 24}" aria-hidden="true">${Art.motif({ gloam: 'eye', choir: 'choir', warden: 'key', moth: 'moth', crown: 'crown' }[id] || 'eye', { a: '#f0dcff', b: '#a06bdc', ink: '#1a0826', glow: '#fff' })}</svg>` });
  /* which faces are Eclipses for this player this toll, and what a throw is worth before spells and hexes (RULES §10) */
  const ecl = (v, p, hunted) => {
    const f = [1]; if ((hunted || []).includes(p)) f.push(2);
    if (vil(v) === 'crown') { const a = Math.min(3, P(p).ash || 0); for (let i = 2; i <= 1 + a; i++) if (!f.includes(i)) f.push(i); }
    return f;
  };
  const worth = (v, p, r, ef) => {
    const iron = vil(v) === 'warden', toad = keeper3(v) === p && v.term.creature === 'lanterntoad';
    const val = (f, own) => (own && ef.includes(f)) || (!own && f === 1) ? 0 : iron && f >= 2 && f <= 4 ? 0 : f === 12 && toad ? k('TOAD_FULLMOON', 14) : f;
    let s = 0; r.dice.forEach(f => { s += val(f, true); }); (r.extra || []).forEach(f => { s += val(f); }); (r.chains || []).forEach(c => c.forEach(f => { s += val(f); }));
    const dark = r.dice.some(f => ef.includes(f)) && !(keeper3(v) === p && v.term.creature === 'mosshorn');
    return { n: dark ? Math.floor(s / 2) : s, dark };
  };
  const kindOf = (v, f, own, ef) => (own && ef.includes(f)) || (!own && f === 1) ? 'ecl' : vil(v) === 'warden' && f >= 2 && f <= 4 ? 'dud' : f === 12 ? 'full' : '';

  function ruleSheet() {
    const v = T.v, L = VL(v), row = (ic, t, x) => h('div.fr-r', null, h('span.fr-i', null, typeof ic === 'string' ? h('span', { html: Art.icon(ic, 26) }) : ic), h('div', null, h('b', null, t), h('span', null, x)));
    snd('page');
    UI.sheet(h('div.stack', { style: { gap: '14px' } }, h('div.sh-t', null, h('span.lbl', null, L.name), h('div.t-h2', null, L.finale)), h('p.fr-p', null, L.finaleText),
      row(T.die(9, { size: 34, type: 'd12' }), 'Throw Moon dice', 'Your dice must last all ' + (v.fin ? v.fin.tolls : 3) + ' tolls. The sum strikes the bell.'),
      row(T.die(12, { size: 34, type: 'd12' }), 'Full Moon', 'A 12 rolls one more die for you.'),
      row(T.die(1, { size: 34, type: 'd12' }), 'Eclipse', 'A 1 counts nothing and halves your whole throw.'),
      row('star', 'Bell Shard, +' + k('SHARD', 2) + ' Glow', 'For the hardest blow of a toll.'),
      row('flame', 'Last Light, +' + k('LAST_LIGHT', 4) + ' Glow', 'For the hardest blow of the toll that breaks the bell.'),
      row('dice', 'Dice you never throw', 'Each is +1 Glow if the bell breaks, and −1 if it still rings.'),
      row('lantern', 'Valour', '1 Glow for every ' + k('VALOR_DIV', 8) + ' damage you deal over the whole Long Bell.'),
      row('spell', 'Spells', 'Each after-roll spell works once in the whole Long Bell.')));
  }

  /* ================================================================== 2. THE BELL
     The Heart: a bronze bell on its yoke. Cracks open with every blow and glow hotter, a piece falls from the lip for
     every Bell Shard, and at the end it breaks into twelve pieces in slow motion.
     makeBell(villain) → { el, set(c, quick) 0 whole … 1 broken · hp(n, ms) · toll(p) · hit(p, dir) · chip(n) · shatter() · gone() · point() } */
  const BODY = 'M0-84C34-84 40-50 44-14 48 26 62 44 84 72 88 80 84 86 76 86H-76C-84 86-88 80-84 72-62 44-48 26-44-14-40-50-34-84 0-84Z';
  const CRACKS = [['M6 6-6 20 2 34-12 50-6 70-14 86', .03], ['M6 6 18-10 12-28 22-46 16-66 20-84', .15], ['M-6 20-24 16-34 2-48-2', .28], ['M2 34 22 40 30 56 50 62 60 86', .4], ['M12-28-4-36-10-54-2-70-8-84', .52], ['M-12 50-34 54-46 70-66 74-80 86', .64], ['M18-10 34-6 40 12 50 16', .76], ['M22 40 36 30 48 34 58 46', .86]];
  const CHIPS = ['M-84 90-70 62-54 74-46 90Z', 'M40 90 50 70 66 60 84 78 80 90Z', 'M-22 90-12 72 6 76 14 90Z'];
  function makeBell(id) {
    const V = VIL[id] || VIL.gloam, u = uid('bl'), R = rnd(41), cells = [], NX = 3, NY = 4, X0 = -96, X1 = 96, Y0 = -90, Y1 = 96;
    /* twelve uneven pieces: a jittered grid over the bell */
    const pt = []; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) pt.push([X0 + (X1 - X0) * i / NX + (i && i < NX ? (R() - .5) * 34 : 0), Y0 + (Y1 - Y0) * j / NY + (j && j < NY ? (R() - .5) * 26 : 0)]);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = [pt[j * (NX + 1) + i], pt[j * (NX + 1) + i + 1], pt[(j + 1) * (NX + 1) + i + 1], pt[(j + 1) * (NX + 1) + i]]; cells.push({ q, cx: sum(q.map(p => p[0])) / 4, cy: sum(q.map(p => p[1])) / 4, r: R(), s: R() }); }
    const svg = `<svg class="bl-svg" viewBox="0 0 220 250" aria-hidden="true"><defs>
      <linearGradient id="${u}z" x1="0" x2="1"><stop offset="0" stop-color="#3d2412"/><stop offset=".2" stop-color="#d79a52"/><stop offset=".36" stop-color="#f1c27c"/><stop offset=".5" stop-color="#9a6230"/><stop offset=".76" stop-color="#4a2a16"/><stop offset=".92" stop-color="#8f7aa6"/><stop offset="1" stop-color="#2a1a18"/></linearGradient>
      <linearGradient id="${u}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a0d06" stop-opacity=".1"/><stop offset=".55" stop-color="#1a0d06" stop-opacity="0"/><stop offset="1" stop-color="#120806" stop-opacity=".62"/></linearGradient>
      <radialGradient id="${u}g" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6dc"/><stop offset=".3" stop-color="${V.hot}"/><stop offset="1" stop-color="${V.hot}" stop-opacity="0"/></radialGradient>
      <clipPath id="${u}c"><path d="${BODY}"/></clipPath>
      ${cells.map((c, i) => `<clipPath id="${u}f${i}"><path d="M${c.q.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}Z"/></clipPath>`).join('')}
      <g id="${u}b"><path d="${BODY}" fill="url(#${u}z)"/><g clip-path="url(#${u}c)">
        <path d="M-60-34Q0-24 60-34M-62-24Q0-14 62-24M-90 58Q0 72 90 58M-92 68Q0 82 92 68" fill="none" stroke="#2a160a" stroke-opacity=".55" stroke-width="2.4"/>
        <path d="M-60-31Q0-21 60-31M-90 61Q0 75 90 61" fill="none" stroke="#ffe2ae" stroke-opacity=".5" stroke-width="1.2"/>
        ${[-36, -18, 0, 18, 36].map((x, i) => `<path d="M${x} ${6 + Math.abs(i - 2) * -1.5}l2.6 5.6 5.8.6-4.4 3.9 1.3 5.9-5.3-3.1-5.3 3.1 1.3-5.900-4.400-3.900 5.800-.6z" fill="#ffe7b8" fill-opacity=".34"/>`).join('')}
        <path d="M-26-74C-34-44-40-12-58 46" fill="none" stroke="#fff1cf" stroke-opacity=".42" stroke-width="5" stroke-linecap="round"/>
        <path class="bl-heat" d="${BODY}" fill="${V.hot}"/><path d="${BODY}" fill="url(#${u}s)"/>
        <g class="bl-ck">${CRACKS.map(c => `<path class="bl-c1" pathLength="1" d="${c[0]}"/><path class="bl-c2" pathLength="1" d="${c[0]}"/>`).join('')}</g>
        ${CHIPS.map(d => `<path class="bl-chip" d="${d}"/>`).join('')}
      </g><path d="${BODY}" fill="none" stroke="#1d0f07" stroke-width="2"/></g></defs>
      <g transform="translate(110 132)">
        <ellipse class="bl-ember" cx="0" cy="92" rx="70" ry="26" fill="url(#${u}g)"/>
        <path d="M-12-92a12 13 0 0 1 24 0" fill="none" stroke="#7a5026" stroke-width="7"/><path d="M-12-92a12 13 0 0 1 24 0" fill="none" stroke="#f0c686" stroke-opacity=".5" stroke-width="1.6"/>
        <g class="bl-whole"><use href="#${u}b"/><path d="M0 84V104" stroke="#3a2210" stroke-width="5"/><circle cx="0" cy="108" r="9" fill="#5a3618" stroke="#1d0f07" stroke-width="1.6"/><circle class="bl-ember" cx="0" cy="108" r="15" fill="url(#${u}g)"/></g>
        <g class="bl-frags">${cells.map((c, i) => `<g class="bl-f"><use href="#${u}b" clip-path="url(#${u}f${i})"/></g>`).join('')}</g>
      </g></svg>`;
    const yoke = `<svg class="bl-yoke" viewBox="0 0 220 40" aria-hidden="true"><defs><linearGradient id="${u}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a4426"/><stop offset=".5" stop-color="#3a2212"/><stop offset="1" stop-color="#1c0f08"/></linearGradient></defs><rect x="14" y="8" width="192" height="20" rx="6" fill="url(#${u}w)" stroke="#120904" stroke-width="1.6"/><path d="M22 13H198" stroke="#b98a52" stroke-opacity=".5" stroke-width="1.4"/><rect x="34" y="5" width="12" height="26" rx="2" fill="#2c2f3d" stroke="#0e0f16"/><rect x="174" y="5" width="12" height="26" rx="2" fill="#2c2f3d" stroke="#0e0f16"/><rect x="100" y="4" width="20" height="30" rx="3" fill="#3a3d4e" stroke="#0e0f16"/></svg>`;
    const hpN = h('b', null, ''), hpEl = h('div.bl-hp', { 'aria-label': 'The Heart of the bell' }, hpN, h('i', null, 'Heart')), sw = h('div.bl-sw', { html: svg }), halo = h('div.bl-halo'), flash = h('div.bl-flash');
    sw.appendChild(hpEl); const el = vars(h('div.bl', { 'data-v': id }, halo, sw, h('div.bl-beam', { html: yoke }), flash), { '--vg': V.glow, '--vh': V.hot });
    const c1 = [...sw.querySelectorAll('.bl-c1')], c2 = [...sw.querySelectorAll('.bl-c2')], chips = [...sw.querySelectorAll('.bl-chip')], frags = [...sw.querySelectorAll('.bl-f')];
    let shown = null, cur = 0, swing = null, broken = false, raf = 0;
    const B = {
      el, id,
      /** how broken the Heart is: 0 whole … 1 at the point of breaking */
      set(c, quick) {
        cur = c = clamp(c, 0, 1); const col = mix(V.glow, V.hot, Math.min(1, c * 1.25));
        CRACKS.forEach((d, i) => { const p = c <= 0 ? 0 : clamp((c - d[1] + .02) / .2, 0, 1); for (const x of [c1[i], c2[i]]) { x.style.transition = quick ? 'none' : ''; x.style.strokeDashoffset = String(1 - p); x.style.opacity = p > 0 ? '1' : '0'; } });
        vars(el, { '--ck': col, '--heat': c.toFixed(3), '--glow': (.35 + .65 * c).toFixed(3) });
      },
      /** the number on the bell */
      hp(x, ms) {
        x = Math.max(0, Math.round(x)); const from = shown; shown = x; if (from == null || !ms || calm()) { hpN.textContent = String(x); return; }
        const t0 = performance.now(); (function go(t) { if (!hpN.isConnected || shown !== x) return; const q = clamp((t - t0) / ms, 0, 1); hpN.textContent = String(Math.round(from + (x - from) * (1 - Math.pow(1 - q, 3)))); if (q < 1) requestAnimationFrame(go); })(t0);
        anim(hpN, [{ transform: 'scale(1.3)', color: '#fff' }, { transform: 'none' }], { duration: 380, fill: 'none' });
      },
      /** the bell swings: p is how hard, dir which way (−1 or 1) */
      swing(p, dir, ms) {
        if (broken) return; const a = (calm() ? 2 : 13) * clamp(p, .15, 1.4) * (dir || 1); if (swing) try { swing.cancel(); } catch (e) {}
        swing = sw.animate([0, 1, -.72, .5, -.33, .2, -.1, 0].map(q => ({ transform: `rotate(${(q * a).toFixed(2)}deg)` })), { duration: calm() ? 500 : ms || 2100, easing: 'ease-in-out' });
      },
      toll(p) { B.swing(p || 1, Math.random() < .5 ? -1 : 1, 2600); anim(halo, [{ transform: 'scale(1)', opacity: .9 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 1100, fill: 'none' }); },
      hit(p, dir) { B.swing(.35 + .65 * p, dir || (Math.random() < .5 ? -1 : 1), 1500); anim(flash, [{ opacity: .25 + .6 * p }, { opacity: 0 }], { duration: 420, fill: 'none', easing: 'ease-out' }); anim(hpEl, [{ transform: 'translate(-50%,-50%) scale(1.18)' }, { transform: 'translate(-50%,-50%)' }], { duration: 300, fill: 'none' }); },
      /** n pieces have fallen from the lip (one per Bell Shard) */
      chip(n) { chips.forEach((c, i) => c.classList.toggle('on', i < n)); },
      point() { const b = sw.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * .56 }; },
      /** the bell breaks, slowly; resolves when the pieces are gone */
      shatter(ms) {
        if (broken) return Promise.resolve(); broken = true; if (swing) try { swing.cancel(); } catch (e) {} B.set(1, true); el.classList.add('broken');
        if (calm()) { el.classList.add('gone'); return pause(300); }
        const t0 = performance.now(), D = ms || 2600, st = frags.map((f, i) => { const c = cells[i], a = Math.atan2(c.cy - 14, c.cx) + (c.r - .5) * .7, sp = 70 + 130 * c.s; return { f, c, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, w: (c.r - .5) * 320 }; });
        return new Promise(res => { (function go(t) { const q = clamp((t - t0) / D, 0, 1), e = 1 - Math.pow(1 - q, 2.2), tt = e * 1.5; for (const s of st) { const x = s.vx * tt, y = s.vy * tt + 150 * tt * tt; s.f.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(s.w * tt).toFixed(1)} ${s.c.cx.toFixed(1)} ${s.c.cy.toFixed(1)})`); s.f.setAttribute('opacity', (1 - Math.pow(q, 3)).toFixed(3)); } if (q < 1 && el.isConnected) raf = requestAnimationFrame(go); else { el.classList.add('gone'); res(); } })(t0); });
      },
      /** already broken (a phone that arrives after the end) */
      gone() { broken = true; el.classList.add('broken', 'gone'); },
      destroy() { cancelAnimationFrame(raf); if (swing) try { swing.cancel(); } catch (e) {} }
    };
    B.set(0, true); return B;
  }

  /* ================================================================== 3. THE BOARD: the bell, and everybody's seat under it */
  const pouchSVG = `<svg viewBox="0 0 60 64" aria-hidden="true"><path class="pb" d="M14 24C4 34 2 60 30 61s26-27 16-37z"/><path class="ps" d="M14 24C6 33 3 50 13 57c-4-12 0-25 8-33z"/><path class="pn" d="M12 23c5-4 6-10 2-17 5 4 8 2 11-3 3 5 7 5 10 0 3 5 6 7 11 3-4 7-3 13 2 17-9 5-27 5-36 0z"/><path class="pr" d="M13 23c10 5 24 5 34 0"/></svg>`;
  function mount(TT, v) {
    const n = v.players.length, id = vil(v), bell = makeBell(id), S = {}, f0 = v.fin;
    const rule = tapOn(h('button.fn-rule', { 'aria-label': (VL(v).finale || 'The rule') + ': ' + (VL(v).finaleText || '') }, sigil(id, 26), h('span', null, h('b', null, VL(v).finale || ''), h('i', null, VI(v).short)), h('u', { html: Art.icon('help', 16) })), ruleSheet);
    const fl = (n < 4 ? [30, 70, 50] : n === 4 ? [30, 70, 50, 12] : [42, 75, 8, 58, 92, 25]).map(x => h('i.fn-fl', { style: { left: x + '%' } })), pips = h('div.fn-pips', { 'aria-hidden': 'true' }), hp2 = h('b.fn-hp2', { 'aria-hidden': 'true' }), sky = h('div.fn-sky', null, bell.el, fl), seats = h('div.fn-seats'), el = vars(h('div.fn', { 'data-n': n, 'data-v': id }, h('div.fn-top', null, rule, hp2, pips), sky, seats), { '--n': n, '--vg': VI(v).glow, '--vh': VI(v).hot });
    for (const p of T.order()) {
      const s = S[p.id] = { faces: null, lk: null };
      s.dmg = h('b.fn-dmg'); s.dice = h('div.fn-dice'); s.pouch = h('div.fn-pouch', { html: pouchSVG }); s.seal = h('span.fn-seal'); s.pouch.appendChild(s.seal); s.tag = h('span.fn-tag');
      s.res = h('span.fn-res', { title: 'Moon dice left' }, h('i.fn-orb'), h('b'));
      s.el = vars(h('div.fn-seat' + (isMe(p.id) ? '.me' : ''), { 'data-at': p.id }, h('div.fn-col', null, s.dmg, s.dice, s.pouch), s.tag, h('div.fn-a', null, avatar(p.id, n > 4 ? 36 : 42), s.res), h('b.fn-nm', null, isMe(p.id) ? 'You' : p.name)), cols(p.id));
      seats.appendChild(s.el);
    }
    let sig = '', size = 30;
    const wrap = (f, p, cls) => { const d = T.die(f, { size, type: 'd12', yaw: .12 }), w = h('span.fn-d' + (cls ? '.' + cls : ''), { 'data-f': f }, d); w.die = d; return w; };
    const B = {
      el, seats: S, hidesRivals: true, bell, popY: '30%', fl,
      /** the Heart: number and cracks */
      heart(x, max, ms) { bell.hp(x, ms); bell.set(1 - clamp(x / Math.max(1, max), 0, 1)); hp2.textContent = 'Heart ' + Math.max(0, Math.round(x)); },
      pips(f) { pips.replaceChildren(...Array.from({ length: f.tolls }, (_, i) => h('i' + (i + 1 < f.toll || f.over ? '.did' : i + 1 === f.toll ? '.now' : '')))); },
      /** the size of die at which `max` dice fit a seat's column */
      fit(max) {
        const W = seats.clientWidth || 340, cw = Math.max(36, Math.min(W / n - (n > 4 ? 6 : 12), (W - 4 * (n - 1)) / n - 4)), ha = clamp((innerHeight || 640) * (innerHeight < 501 ? .16 : innerHeight < 700 ? .085 : .125), 46, 124); size = 14;
        for (let z = n < 3 ? 40 : 34; z >= 14; z -= 2) { const per = Math.max(1, Math.floor((cw + 2) / (z + 2))); if (Math.ceil(max / per) * (z + 2) <= ha) { size = z; break; } }
        vars(el, { '--ds': size + 'px', '--dh': Math.round(ha) + 'px' }); return size;
      },
      /** unrolled dice: k moonlit orbs rise out of a pouch */
      orbs(p, n2, rise) { const L = Array.from({ length: n2 }, (_, i) => vars(h('i.fn-orb.big'), { '--i': i })); S[p].dice.replaceChildren(...L); S[p].faces = null; if (rise) L.forEach((o, i) => anim(o, [{ transform: 'translateY(26px) scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: i * 70 })); return L; },
      /** rolled dice → the die canvases (for T.roll) */
      dice(p, faces) { const L = faces.map(f => wrap(f, p)); S[p].dice.replaceChildren(...L); S[p].faces = faces.slice(); return L.map(w => w.die); },
      extra(p, faces) { return faces.map(f => { const w = wrap(f, p, 'bon'); S[p].dice.appendChild(w); return w; }); },
      /** Surge dice drop in (T.playLuck calls this) */
      bonus(p, faces) { if (!S[p]) return; B.extra(p, faces).forEach((w, i) => { anim(w, [{ transform: 'translateY(-70px) rotate(200deg) scale(1.5)', opacity: 0 }, { transform: 'translateY(3px)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 460, delay: i * 90 }); }); },
      /** Eclipses go dark, iron-plated faces go dull, Full Moons flare */
      mark(p, vv, hunted) { const v3 = vv || T.v, ef = ecl(v3, p, hunted || []); [...S[p].dice.children].forEach(w => { if (!w.dataset || w.dataset.f == null) return; const kk = kindOf(v3, +w.dataset.f, !w.classList.contains('bon'), ef); w.classList.remove('ecl', 'dud', 'full'); if (kk) w.classList.add(kk); }); },
      dmg(p, x, cls) { const d = S[p].dmg, t = x === '' || x == null ? '' : String(x); if (d.textContent !== t && t) anim(d, [{ transform: 'scale(.5)', opacity: 0 }, { transform: 'scale(1.2)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 380, fill: 'none' }); d.textContent = t; d.className = 'fn-dmg' + (cls ? ' ' + cls : ''); },
      tag(p, t, ic, cls) { const g = S[p].tag, key = (t || '') + (cls || ''); if (g.dataset.k === key) return; g.dataset.k = key; g.innerHTML = ''; g.className = 'fn-tag' + (t ? ' on' : '') + (cls ? ' ' + cls : ''); if (t) { if (ic) g.appendChild(h('span', { html: Art.icon(ic, 13) })); g.appendChild(document.createTextNode(t)); } },
      res(p, x) { const b = $('b', S[p].res); if (b.textContent !== String(x)) { const first = !b.textContent; b.textContent = String(x); if (!first) anim(S[p].res, [{ transform: 'scale(1.35)' }, { transform: 'none' }], { duration: 300, fill: 'none' }); } S[p].res.classList.toggle('none', !x); },
      sealed(p, on) { const s = S[p]; on = !!on; if (s.lk === on) return; const was = s.lk; s.lk = on; s.pouch.classList.toggle('sealed', on); s.seal.innerHTML = ''; if (on) { const x = Art.seal({ color: color(p).d, glyph: 'spark', size: 22 }); x.classList.add('seal-stamp'); s.seal.appendChild(x); if (was === false && !isMe(p)) snd('seal', { vol: .3 }); } },
      /** standing marks: who may not cast, who is hunted, who carries Ash */
      marks(v2) {
        const vid = vil(v2), rd = (v2.fin && v2.fin.rd) || {};
        for (const p of v2.players) { if (!S[p.id]) continue;
          if (vid === 'choir' && (rd.requiem || []).includes(p.id)) B.tag(p.id, 'No spells', 'hush', 'bad');
          else if (vid === 'gloam' && rd.revealed && (rd.hunted || []).includes(p.id)) B.tag(p.id, 'Hunted', 'eye', 'bad');
          else if (vid === 'moth' && rd.revealed && (rd.swarm || []).includes(p.id)) B.tag(p.id, 'Lost a die', null, 'bad');
          else if (vid === 'crown' && p.ash) B.tag(p.id, '1–' + (1 + Math.min(3, p.ash)) + ' dark', null, 'ash');
          else B.tag(p.id, ''); }
      },
      update(v2) {
        const st = v2.step, choosing = !!st && st.type === 'commit';
        for (const p of v2.players) { const s = S[p.id]; if (!s) continue; if (choosing) B.sealed(p.id, p.locked); if (!T.playing && v2.fin) B.res(p.id, v2.fin.res[p.id]); s.el.classList.toggle('busy', !!(st && st.who.includes(p.id) && !p.locked)); }
      },
      /** the resting state for view v2: a step opened, a refresh, a rejoin */
      sync(v2) {
        const f = v2.fin; if (!f) return; const rd = f.rd, st = v2.step, m = !rd || !st ? 'wait' : st.type === 'tweak' ? 'tweak' : 'choose', g = f.toll + m;
        B.update(v2); B.marks(v2); B.pips(f); if (m === 'tweak') el.classList.toggle('tight', !!(v2.choices && ((v2.choices.casts || []).length || v2.choices.undertow)));   // short phones: magic in the tray takes the bell's room for the whole step
        B.heart(f.heart, f.heartMax); bell.chip((f.log || []).filter(x => x.shard).length); el.dataset.mode = m;
        if (sig === g && m !== 'tweak') return; sig = g;
        for (const p in S) { S[p].el.classList.remove('top', 'low'); if (m !== 'tweak') { B.dmg(p, ''); S[p].dice.innerHTML = ''; S[p].faces = null; S[p].pouch.classList.remove('gone'); if (m === 'wait') B.sealed(p, false); } }
        if (m === 'tweak') {
          B.fit(Math.max(1, ...Object.values(rd.rolls).map(r => r.dice.length + (r.extra || []).length)) + 1);
          for (const p in S) { S[p].pouch.classList.add('gone'); const r = rd.rolls[p]; if (!r) { S[p].dice.innerHTML = ''; B.dmg(p, rd.commit && rd.commit[p] ? '' : '–', 'no'); continue; }
            if (JSON.stringify(S[p].faces) !== JSON.stringify(r.dice) || !S[p].dice.children.length) { B.dice(p, r.dice); if ((r.extra || []).length) B.extra(p, r.extra); }
            B.mark(p, v2, rd.hunted); const w = worth(v2, p, r, ecl(v2, p, rd.hunted)); B.dmg(p, w.n, w.dark ? 'dark' : ''); }
        }
      },
      destroy() { bell.destroy(); $$('.fn-omen,.fn-fall', T.el || document).forEach(x => x.remove()); if (T.el) T.el.classList.remove('fn-on'); }
    };
    if (T.el) { T.el.classList.add('fn-on'); vars(T.el, { '--vg': VI(v).glow }); }
    B.fit(Math.max(4, ...Object.values(f0.start || {}))); B.heart(f0.heart, f0.heartMax); B.pips(f0); B.update(v); B.marks(v); return B;
  }

  /* ================================================================== 4. CHOOSING: your own Moon dice on the velvet; lift as many as you dare */
  function pick(c, v, S, onChange) {
    const N = c.resolve, last = v.fin.toll >= v.fin.tolls, big = h('b'), rest = h('span'), row = h('div.fp-row', { role: 'group', 'aria-label': 'Your Moon dice' }), D = [], guess = h('p.fp-g');
    const dec = h('button.fp-b.fn-dec', { 'aria-label': 'One die fewer', html: Art.icon('minus', 22) }), inc = h('button.fp-b.fn-inc', { 'aria-label': 'One die more', html: Art.icon('plus', 22) });
    const el = h('div.fp', null, h('div.fp-t', null, big, rest), h('div.fp-h', null, dec, row, inc), guess);
    /* the dice lie in a fan: side by side when there is room, overlapping when there are many */
    const land = innerHeight < 501, sz = land ? 38 : innerHeight < 700 ? 42 : 50, room = Math.max(120, ((T.stage && T.stage.clientWidth) || Math.min(innerWidth, 560)) - 24 - 22 - 88 - 20), step = N > 1 ? Math.min(sz + 8, (room - sz) / (N - 1)) : 0;
    vars(row, { '--ps': sz + 'px', '--po': (step - sz).toFixed(1) + 'px' });
    const paint = () => {
      const n = S.dice, r = N - n; big.textContent = N === 0 ? 'No dice left' : n ? 'Hurl ' + n : 'Hold back';
      rest.textContent = N === 0 ? '' : r ? (last ? 'keep ' + r : 'save ' + r + ' for later') : 'everything you have';
      D.forEach((d, i) => { d.classList.toggle('up', i < n); d.setAttribute('aria-pressed', String(i < n)); }); dec.disabled = !n; inc.disabled = n >= N;
      guess.textContent = N === 0 ? 'Your dice are spent. Cheer for the others.' : last && r ? (r === 1 ? 'The one you keep' : 'Each one you keep') + ': +1 Glow if the bell breaks, −1 if it rings on.' : n ? 'Worth about ' + about(v, n) + ' against a Heart of ' + c.heart + '.' : 'Nothing thrown, nothing won this toll.';
    };
    const set = (n, quiet) => { n = clamp(n, 0, N); if (n === S.dice || (T.ctl && T.ctl.locked)) return; const up = n > S.dice; S.dice = n; paint(); if (!quiet) { snd('spark', { vol: .45, pitch: .8 + n * .07 }); buzz(up ? 12 : 6); } onChange(); };
    for (let i = 0; i < N; i++) { const d = h('button.fp-d', { 'data-pick': i + 1, 'aria-label': 'Hurl ' + (i + 1), 'aria-pressed': 'false' }, T.die(12, { size: sz, type: 'd12', yaw: (i % 3 - 1) * .2 })); d.addEventListener('click', () => set(i < S.dice ? (i === S.dice - 1 ? i : i + 1) : i + 1)); D.push(d); row.appendChild(d); }
    dec.addEventListener('click', () => set(S.dice - 1)); inc.addEventListener('click', () => set(S.dice + 1));
    paint(); return { el, set };
  }
  /* what n Moon dice deal on average: dark faces count nothing and one of them halves the throw; a Full Moon brings a bonus die */
  const about = (v, n) => { const ef = ecl(v, v.me, []), iron = vil(v) === 'warden'; let mu = 0; for (let f = 1; f <= 12; f++) mu += ef.includes(f) || (iron && f >= 2 && f <= 4) ? 0 : f; mu = mu / 12 + (iron ? 5.2 : 5.9) / 12; const q = (12 - ef.length) / 12; return Math.max(1, Math.round(n * mu * (.5 + .5 * Math.pow(q, n - 1)))); };
  const startDice = (c, v) => Math.min(c.resolve, Math.ceil(c.resolve / Math.max(1, v.fin.tolls - v.fin.toll + 1)));
  const steps = {
    commit(TT, c, v) {
      T.say(null); const S = T.sel; if (S.dice == null || S.dice > c.resolve) S.dice = startDice(c, v);
      const p = pick(c, v, S, () => T.changed());
      return { el: p.el, valid: () => true, value: () => ({ dice: S.dice }), label: () => c.resolve === 0 ? 'Watch the bell' : S.dice ? 'Seal the pouch' : 'Hold back', lockedLabel: 'Sealed' };
    },
    peek(TT, c, v) {
      T.say('Your Second Look'); snd('glow', { vol: .6 }); const S = T.sel, rd = v.fin.rd || {}, f = (c.fields || []).find(x => x.key === 'dice') || {}, max = f.max == null ? v.fin.res[v.me] : f.max;
      if (S.dice == null) S.dice = rd.commit && rd.commit[v.me] != null ? rd.commit[v.me] : 0; const was = S.dice;
      const cards = h('div.peeks', null, Object.keys(c.info || {}).map(p => { const x = c.info[p], n = typeof x === 'number' ? x : x.dice != null ? x.dice : x.commit; return h('div.peekc', null, avatar(p, 50), h('div', null, h('span.lbl', null, nm(p) + ' has sealed'), h('b', null, plural(n || 0, 'die', 'dice')))); }));
      const p = pick({ resolve: max, heart: v.fin.heart }, v, S, () => T.changed());
      return { el: h('div.gen', null, cards, p.el), valid: () => true, value: () => ({ dice: S.dice }), label: () => S.dice === was ? 'Keep my choice' : 'Change it', casts: false };
    },
    tweak(TT, c, v, B) {
      const r = v.fin.rd && v.fin.rd.rolls[v.me], hunted = (v.fin.rd && v.fin.rd.hunted) || [], D = [];
      const row = h('div.ft-row'), el = h('div.ft'), note = h('p.fp-g'); el.append(row, note);
      const n = (c.dice || []).length, tight = innerHeight < 700, sz = tight ? (n > 5 ? 38 : n > 3 ? 46 : 52) : n > 5 ? 44 : n > 3 ? 54 : 66;
      (c.dice || []).forEach((d, i) => { const die = T.die(d.v, { size: sz, type: 'd12', yaw: i % 2 ? -.14 : .14 }), kk = kindOf(v, d.v, true, ecl(v, v.me, hunted)), b = h('button.ft-d' + (kk ? '.' + kk : ''), { 'data-pick': d.ref, 'aria-label': 'Reroll the ' + d.v }, die); row.appendChild(b); D.push({ ref: d.ref, el: die, hit: b }); });
      const x = T.tweakCtl(c, { dice: D }), magic = (c.casts || []).length > 0; T.say(null);
      if (!r) note.textContent = magic ? 'You held back. Any last-moment magic?' : 'You held back. Watching the others…';
      else { const w = worth(v, v.me, r, ecl(v, v.me, hunted)); note.textContent = (w.dark ? 'An Eclipse halves your throw: it stands at ' + w.n + '.' : 'Your throw stands at ' + w.n + '.') + (c.sparks ? ' Tap a die to roll it again for a Spark.' : magic ? ' Any last-moment magic?' : ''); }
      if (x.el) el.appendChild(x.el); x.el = D.length || x.el ? el : null; return x;
    }
  };

  /* ================================================================== 5. THE BEATS OF A TOLL */
  const commitOf = n => { const L = (Net.state && Net.state.log) || []; for (let i = L.length - 1; i >= 0; i--) if (L[i].t === 'commit' && L[i].n === n) return L[i]; return null; };
  const huntedOf = n => { const e = commitOf(n); return (e && e.hunted) || []; };
  /** a card across the sky: T.el children, gone after ms */
  function card(cls, kids, ms) { $$('.' + cls.split('.')[0], T.el).forEach(x => x.remove()); const c = h('div.' + cls, { role: 'status' }, kids); T.el.appendChild(c); setTimeout(() => { c.classList.add('out'); setTimeout(() => c.remove(), 450); }, ms); return c; }
  /** a blow flies from a seat into the bell → resolves when it lands */
  function comet(from, to, col, big) {
    if (calm() || !T.el) return pause(60); const r = T.el.getBoundingClientRect(), a = at(from), s = 14 + 22 * big, c = vars(h('i.fn-comet'), { '--cc': col, '--cs': s + 'px' });
    c.style.left = (a.x - r.left) + 'px'; c.style.top = (a.y - r.top) + 'px'; T.el.appendChild(c); const dx = to.x - a.x, dy = to.y - a.y, ms = 300;
    const an = c.animate([{ transform: 'translate(-50%,-50%) scale(.5)', opacity: .2 }, { transform: `translate(calc(-50% + ${dx * .5}px), calc(-50% + ${dy * .5 - 26}px)) scale(1.2)`, opacity: 1, offset: .5 }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.9)`, opacity: 1 }], { duration: ms, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' });
    return new Promise(res => { const end = () => { c.remove(); res(); }; an.onfinish = end; setTimeout(end, ms + 120); });
  }
  const beats = {
    async omen(TT, b, B) {
      const e = b.find('toll') || {}, first = !!b.find('finale'), v = T.v, f = v.fin, V = VI(v), L = VL(v), n = e.n || (f && f.toll) || 1, last = f && n >= f.tolls; T.say(null);
      if (B && B.bell) { for (const p in B.seats) B.seats[p].el.classList.remove('top', 'struck'); B.sync(v); if (first) { B.bell.hp(0); B.bell.hp(e.heart == null ? f.heart : e.heart, 1500); } B.bell.toll(first ? 1.2 : .9); }
      card('fn-omen' + (first ? '.first' : '') + (last ? '.last' : ''), [sigil(vil(v), first ? 54 : 38), first ? h('span.lbl', null, L.name || '') : null, h('b', null, first ? 'The Long Bell' : last ? 'The Last Toll' : TOLL[n] || 'Toll ' + n), h('span', null, first ? V.come : 'The Heart stands at ' + (e.heart == null ? f.heart : e.heart)), h('i', null, e.requiem && e.requiem.length ? 'Requiem: ' + names(e.requiem) + ' cannot cast spells this toll.' : (L.finale || '') + ': ' + V.short + '.')], 2550);
      snd('toll', { vol: first ? 1 : .8 }); buzz(H.roll); if (last) setTimeout(() => { snd('heartbeat', { vol: .8 }); buzz(H.heart); }, 1300);
      await b.wait(2700);
    },
    async reveal(TT, b, B) {
      const e = b.main || b.find('commit'); if (!e || !B || !B.seats) return T.GEN.beats.reveal(T, b, B);
      const S = B.seats, cm = e.commit || {}, tot = sum(Object.values(cm)); T.say(null); B.fit(Math.max(1, ...Object.values(cm)) + 1); B.el.dataset.mode = 'reveal';
      for (const p in S) { B.sealed(p, true); B.dmg(p, ''); S[p].dice.innerHTML = ''; S[p].pouch.classList.remove('gone'); S[p].pouch.classList.add('shake'); }
      snd('heartbeat', { vol: .8 }); buzz(H.heart); await b.wait(620); snd('drumroll', { vol: .35 }); await b.wait(1050);
      for (const p in S) { S[p].pouch.classList.remove('shake'); S[p].pouch.classList.add('gone'); B.sealed(p, false); if (cm[p]) { B.orbs(p, cm[p], true); B.dmg(p, '×' + cm[p], 'n'); } else B.dmg(p, '–', 'no'); }
      snd('reveal'); snd('flip'); buzz(H.double); T.say(tot ? plural(tot, 'Moon die', 'Moon dice') + ' against the Heart' : 'Nobody throws a single die');
      await b.wait(1750);
      if ((e.hunted || []).length && vil(T.v) === 'gloam') { for (const p of e.hunted) { B.tag(p, 'Hunted', 'eye', 'bad'); T.float(S[p].el, 'Hunted', 'gloam'); } snd('whisper', { vol: .6 }); if (e.hunted.includes(T.v.me)) buzz(H.thud); }
      if ((e.swarm || []).length) { for (const p of e.swarm) { B.tag(p, 'Lost a die', null, 'bad'); T.float(S[p].el, '−1 die', 'bad'); const bb = $('b', S[p].res); B.res(p, Math.max(0, (+bb.textContent || 0) - 1)); } snd('hex', { vol: .5 }); if (e.swarm.includes(T.v.me)) buzz(H.thud); }
      await T.playCasts(b, b.all('cast').filter(x => x.when !== 'tweak'));
    },
    async roll(TT, b, B) {
      const e = b.main; if (!e || e.t !== 'moon-roll' || !B || !B.seats) return T.GEN.beats.roll(T, b, B);
      const S = B.seats, R = e.rolls || {}, slots = [], v = T.v, hunted = huntedOf(e.n), V = VI(v); T.say(null); B.el.dataset.mode = 'roll';
      B.fit(Math.max(1, ...Object.values(R).map(r => r.length)) + 1);
      for (const p in S) { S[p].pouch.classList.add('gone'); B.sealed(p, false); if (e.res && e.res[p] != null) B.res(p, e.res[p]); const r = R[p]; if (!r) { S[p].dice.innerHTML = ''; B.dmg(p, '–', 'no'); continue; } B.dmg(p, ''); B.dice(p, r).forEach((d, i) => slots.push({ el: d, face: r[i], type: 'd12', color: 'moon', main: isMe(p), delay: i * 60 })); }
      if (slots.length) await T.roll(slots, { duration: 1700 }); b.hurry();
      let dark = false, mine = false;
      for (const p in R) { const ef = ecl(v, p, hunted); [...S[p].dice.children].forEach(w => { const kk = kindOf(v, +w.dataset.f, true, ef); if (kk) w.classList.add(kk); if (kk === 'full') { const c = at(w); Art.fx.sparkle(c.x, c.y, { color: '#fff4d6', count: 8 }); } });
        const w = worth(v, p, { dice: R[p] }, ef); B.dmg(p, w.n, w.dark ? 'dark' : ''); if (w.dark) { dark = true; if (isMe(p)) mine = true; T.float(S[p].dmg, 'Halved', 'bad'); } }
      if (dark) { snd('fail', { vol: mine ? .8 : .4 }); if (mine) buzz(H.thud); anim(B.el, [{ opacity: 1 }, { opacity: .55 }, { opacity: 1 }], { duration: 520, fill: 'none' }); } else snd('count', { vol: .6 });
      void V; await b.sleep(500);
    },
    async strike(TT, b, B) {
      const e = b.find('strike'); if (!e) return; const v = T.v, V = VI(v), hunted = huntedOf(e.n), fin = v.fin || {}, max = fin.heartMax || e.heartBefore;
      if (!B || !B.bell) { T.ctlEl.innerHTML = ''; T.banner(e.broke ? 'The bell breaks' : 'The Heart: ' + Math.max(0, e.heartAfter), null, e.broke ? 'gold' : 'gloam', 2400); snd('gong'); await b.wait(4500); return; }
      const S = B.seats; T.ctlEl.innerHTML = ''; T.say(null); B.el.dataset.mode = 'strike';
      B.fit(Math.max(1, ...Object.values(e.rolls || {}).map(r => r.dice.length + r.extra.length + sum(r.chains.map(c => c.length)))) + 1);
      /* the dice as they stand after rerolls and spells; Surge dice drop in with T.playTweaks */
      for (const p in S) { const r = (e.rolls || {})[p]; S[p].pouch.classList.add('gone'); if (!r) { if (!S[p].dice.children.length) B.dmg(p, '–', 'no'); continue; }
        if (JSON.stringify(S[p].faces) !== JSON.stringify(r.dice)) { const was = S[p].faces; B.dice(p, r.dice); if (was) [...S[p].dice.children].forEach((w, i) => { if (was[i] !== r.dice[i]) anim(w, [{ transform: 'scale(.3) rotate(-160deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, fill: 'none' }); }); }
        [...S[p].dice.querySelectorAll('.bon')].forEach(x => x.remove()); if (r.extra.length) B.extra(p, r.extra); }
      const ef = p => ecl(v, p, hunted), remark = () => { for (const p in S) [...S[p].dice.children].forEach(w => { if (w.dataset.f == null) return; const kk = kindOf(v, +w.dataset.f, !w.classList.contains('bon'), ef(p)); w.classList.remove('ecl', 'dud', 'full'); if (kk) w.classList.add(kk); }); };
      const live = () => T.beat === b && B.el.isConnected, left = () => b.at + b.ms - now();
      remark(); await T.playTweaks(b, B); if (!live()) return; remark();
      for (const p in S) if ((e.rolls || {})[p]) B.dmg(p, e.dmg[p], e.rolls[p].halved ? 'dark' : '');
      await b.wait(1250); if (!live()) return;
      /* the blows, smallest first; the last one waits a beat. Everything must fit what is left of the beat */
      const blows = (e.blows || []).filter(x => x.dmg > 0), top = Math.max(1, ...blows.map(x => x.dmg)), room = left() - (e.broke ? 500 : e.shard ? 1150 : 500), gap = clamp(room / Math.max(1, blows.length) - 300, 0, 460), quick = room < blows.length * 320; let heart = e.heartBefore;
      T.say(blows.length ? 'The bell answers' : 'Not a scratch on the bell');
      for (let i = 0; i < blows.length; i++) {
        const x = blows[i], big = x.dmg / top, lastOne = i === blows.length - 1; if (lastOne && blows.length > 1 && gap > 200) await b.sleep(300);
        const to = B.bell.point(), from = at(S[x.p].dmg); S[x.p].el.classList.add('struck'); if (!quick) await comet(S[x.p].dmg, to, color(x.p).l, big); if (!live()) return;
        heart -= x.dmg; B.heart(Math.max(0, heart), max, 320); B.bell.hit(big, from.x < to.x ? 1 : -1); T.float(B.fl[i % B.fl.length], '−' + x.dmg, 'gold');
        snd('hit', { vol: .45 + .45 * big, pitch: .8 + i * .1 }); buzz(lastOne ? H.thud : 10); Art.fx.burst(to.x, to.y, { color: V.hot, radius: 40 + 80 * big, count: Math.round(6 + 14 * big) });
        if (gap > 20) await b.sleep(gap);
      }
      if (!live()) return;
      for (const p of e.top || []) S[p].el.classList.add('top');
      if (e.broke) {
        /* the breaking blow: the Heart stands white-hot and shaking until the ending takes over */
        B.heart(0, max); B.bell.el.classList.add('breaking'); T.say(null); snd('gong', { vol: .9 }); buzz(H.surge); Art.fx.flash('#fff4d6', 700);
      } else {
        if (e.shard) {
          const who = Object.keys(e.shard); B.bell.chip(((fin.log || []).filter(x => x.shard && x.n <= e.n)).length); snd('parry', { vol: .7 });
          T.banner('Bell Shard', names(who) + (who.length > 1 ? ' share the hardest blow' : ' struck hardest'), 'gold', 1400);
          for (const p of who) { comet(B.bell.el, at(S[p].el), V.hot, .5).then(() => { if (!live()) return; T.float(S[p].el, '+' + e.shard[p] + ' Glow', 'gold'); }); T.flyGlow(B.bell.el, p, e.shard[p]); }
        }
        T.say(Math.max(0, e.heartAfter) + ' of the Heart still stands');
      }
      b.hurry(); await b.wait(4500);
    }
  };

  /* ================================================================== 6. THE ENDING: one show on the shared clock
     The last strike, the finale awards, Keeper's Pride, the Ambitions and the winner are all decided by one action, so
     the phase is 'over' at once. The strike plays in its own beat; everything after it is this show, a list of cues
     timed from the end of that beat. A phone that arrives late is put where the others are, and anybody may skip. */
  const SRC = [['Challenges', ['awards', 'market', 'lots', 'bounty']], ['Corridors', ['doors', 'passages']], ['Magic', ['potions', 'spells', 'creature']], ['The Long Bell', ['valor', 'shards', 'lastLight', 'unspent']], ['Ambition', ['ambition']], ['Keeper', ['keeper']]];
  const cupSVG = s => `<svg viewBox="0 0 100 100" width="${s}" height="${s}" aria-hidden="true">${Art.motif('trophy', { a: '#f3d27c', b: '#fff1c4', ink: '#3a2408', glow: '#fff4d6' })}</svg>`;
  function ending(TT, v) {
    const r = v.result || {}, fin = v.fin || {}, ch = r.chronicle || {}, V = VI(v), L = VL(v), ST = (r.standings || []).slice(), ids = T.order().map(p => p.id), fallen = !!r.fallen;
    const wEv = lastEv('winner') || { at: now() - 6e4, seq: -1 }, tl = v.timeline, T0 = tl && tl.seq === wEv.seq && tl.marks && tl.marks.length ? Math.max(...tl.marks.map(m => m.at + m.ms)) : wEv.at + k('REVEAL_DELAY', 600) + k('A_STRIKE', 5000);
    const rows = ((lastEv('last-light') || lastEv('villain-endures') || {}).rows) || {}, kp = r.keeper && r.keeper.pride ? r.keeper : null, ambs = r.ambitions || [], amb = Object.fromEntries(ambs.map(a => [a.p, a])), AG = k('AMBITION_GLOW', 6);
    const final = Object.fromEntries(ST.map(s => [s.p, s.glow])), row = p => rows[p] || {}, glow = {};
    for (const p of ids) glow[p] = (final[p] || 0) - (row(p).valor || 0) - (row(p).lastLight || 0) - (row(p).unspent || 0) - (kp && kp.p === p ? kp.pride : 0) - (amb[p] && amb[p].met ? AG : 0);
    const top = Math.max(12, ...ids.map(p => Math.max(final[p] || 0, glow[p]))), bell = makeBell(vil(v)), timers = [];
    const skip = h('button.btn.small.glass.en-skip', { 'aria-label': 'Skip to the end' }, 'Skip'), stage = h('div.en-stage'), foot = h('div.en-foot');
    const el = vars(h('div.en', { 'data-act': 'fall', 'data-n': ids.length, 'data-v': vil(v) }, h('div.en-top', null, skip), stage, foot), { '--vg': V.glow, '--vh': V.hot });
    const alive = () => el.isConnected && T.el;
    let rested = false, quiet = true;   // quiet: a phone that is catching up shows where things stand, without sound or motion
    const sfx = (n, o) => { if (!quiet) snd(n, o); }, hz = p => { if (!quiet) buzz(p); };
    const hud = () => { for (const p of ids) try { T.setGlow(p, rested ? final[p] : glow[p], false); } catch (e) {} };

    /* ---- act 1: the bell breaks, or the villain endures */
    const fall = h('div.en-fall'), sky = h('div.fn-sky', null, bell.el), ft = h('div.en-ft');
    fall.append(sky, ft); bell.hp(Math.max(0, fin.heart || 0)); bell.set(fallen ? 1 : 1 - clamp((fin.heart || 0) / Math.max(1, fin.heartMax || 1), 0, 1), true); bell.chip((fin.log || []).filter(x => x.shard).length); if (fallen) bell.el.classList.add('breaking');
    const title = (a, b2) => { ft.replaceChildren(h('span.lbl', null, fallen ? 'The Heart is broken' : 'The Heart still beats'), h('div.t-title' + (fallen ? '.gold-text' : ''), null, a), h('p', null, b2)); };
    const lightRow = () => { const ll = r.lastLight || []; if (!fallen || !ll.length) return null; return h('div.en-ll', null, h('div.en-lla', null, ll.map(p => vars(h('span.en-llp', null, avatar(p, 54)), cols(p)))), h('div', null, h('span.lbl', null, 'Last Light'), h('b', null, names(ll) + (ll.length > 1 ? ' struck together' : ' struck the breaking blow')))); };

    /* ---- act 2: the Reckoning. Every lantern climbs its own lane to the height of its Glow */
    const reck = h('div.en-reck'), cap = h('div.en-cap'), lanes = h('div.en-lanes'), LN = {};
    for (const p of ids) { const l = LN[p] = {}; l.n = h('b.en-n', null, String(glow[p])); l.lan = Art.lantern({ color: P(p).color || 0, value: glow[p], max: top, size: ids.length > 4 ? 34 : 42 }); l.car = h('div.en-car', null, l.n, l.lan); l.plus = h('span.en-plus'); l.amb = h('span.en-amb');
      l.el = vars(h('div.en-lane' + (isMe(p) ? '.me' : ''), { 'data-at': p }, h('div.en-track', null, l.car, l.plus), h('div.en-who', null, avatar(p, ids.length > 4 ? 34 : 40), l.amb), h('b.fn-nm', null, isMe(p) ? 'You' : nm(p))), cols(p)); lanes.appendChild(l.el); }
    reck.append(cap, lanes);
    const place = (p, instant) => { const l = LN[p], tr = l.car.parentElement, hgt = Math.max(40, tr.clientHeight - l.car.offsetHeight - 4); l.car.style.transition = instant ? 'none' : ''; l.car.style.transform = `translateY(${(-clamp(glow[p] / top, 0, 1) * hgt).toFixed(1)}px)`; };
    const lead = () => { const mx = Math.max(...ids.map(p => glow[p])); for (const p of ids) LN[p].el.classList.toggle('lead', glow[p] === mx); };
    const caption = (lbl, big, text, extra) => { cap.replaceChildren(...[h('span.lbl', null, lbl), h('div.t-h2', null, big), text ? h('p', null, text) : null, extra].filter(Boolean)); if (!quiet) anim(cap, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 380, fill: 'none' }); };
    /** add Glow to some lanes: {pid: n} */
    const give = (map, instant) => {
      let any = false; for (const p of ids) { const d = map[p] || 0, l = LN[p]; if (!d) continue; any = true; const from = glow[p]; glow[p] += d; l.lan.set(glow[p], { animate: !instant }); place(p, instant);
        if (instant) l.n.textContent = String(glow[p]); else { Art.countUp(l.n, from, glow[p], 700); l.plus.textContent = (d > 0 ? '+' : '−') + Math.abs(d); l.plus.className = 'en-plus on' + (d < 0 ? ' bad' : ''); void l.plus.offsetWidth; l.plus.classList.add('go'); if (d > 0) l.lan.pulse(); } }
      lead(); hud(); if (any && !instant) { sfx(Object.values(map).some(d => d > 0) ? 'count' : 'fail', { vol: .7 }); hz(10); }
    };
    const ambCard = (a, instant) => {
      const A = C.ambitions[a.id] || {}, text = ambText(a), pr = a.progress || {}, l = LN[a.p];
      l.amb.className = 'en-amb on ' + (a.met ? 'met' : 'miss'); l.amb.innerHTML = Art.icon(a.met ? 'check' : 'close', 14); if (instant) { if (a.met) give({ [a.p]: AG }, true); return; }
      const stamp = h('b.en-stamp.' + (a.met ? 'met' : 'miss'), null, a.met ? 'Achieved  +' + AG + ' Glow' : 'Missed' + (pr.need > 1 ? ': ' + Math.min(pr.have, pr.need) + ' of ' + pr.need : ''));
      caption(you(a.p) === 'You' ? 'Your secret Ambition' : nm(a.p) + '’s secret Ambition', A.name || 'Ambition', text, stamp);
      sfx('flip'); stamp.style.opacity = '0'; timers.push(setTimeout(() => { if (!alive() || rested) return; stamp.style.opacity = ''; anim(stamp, [{ transform: 'scale(2.2) rotate(-8deg)', opacity: 0 }, { transform: 'scale(1) rotate(-3deg)', opacity: 1 }], { duration: 320, fill: 'none' }); sfx(a.met ? 'success' : 'miss', { vol: .7 }); hz(a.met ? H.double : 10); if (a.met) give({ [a.p]: AG }); }, 760));
    };

    /* ---- act 3: the Cup, and the Chronicle behind it */
    /** a button that ends the evening for the whole room asks once more before it does */
    function sure(tag, attrs, text, what) {
      let t = 0, at0 = 0; const b = h(tag, attrs || null, text), back = () => { t = 0; b.textContent = text; b.classList.remove('en-sure'); };
      b.addEventListener('click', () => { snd('tap'); if (!t) { buzz(H.double); at0 = Date.now(); b.textContent = 'Tap again: everyone returns to the lobby'; b.classList.add('en-sure'); t = setTimeout(back, 5000); return; } if (Date.now() - at0 < 450) return; clearTimeout(t); back(); Net.send('rematch', what); });
      return b;
    }
    function rest() {
      if (rested) return; rested = true; timers.forEach(clearTimeout); for (const p of ids) glow[p] = final[p] || 0; hud(); bell.destroy();
      el.dataset.act = 'cup'; skip.remove(); if (T.el) { T.el.classList.remove('fn-on'); T.scene(null); } try { Art.scene.mood(fallen ? 'dawn' : 'night', quiet ? 1 : 3000); Art.scene.camera(.55, 2500); } catch (e) {}
      const pages = [cupPage()].concat(chronicle()), pg = h('div.en-pg', { tabindex: '0' }, pages), dots = h('div.en-dots', null, pages.map((_, i) => h('i' + (i ? '' : '.on'))));
      const go = i => { const x = pages[clamp(i, 0, pages.length - 1)]; pg.scrollTo({ left: x.offsetLeft - pg.offsetLeft, behavior: calm() ? 'auto' : 'smooth' }); };
      let cur = 0; pg.addEventListener('scroll', () => { const i = Math.round(pg.scrollLeft / Math.max(1, pg.clientWidth)); if (i !== cur) { cur = i; [...dots.children].forEach((d, j) => d.classList.toggle('on', j === i)); prev.disabled = !i; next.disabled = i >= pages.length - 1; next.firstChild.textContent = i ? 'Next' : 'The Chronicle'; } }, { passive: true });
      const prev = h('button.btn.small.glass.en-nav', { disabled: true, 'aria-label': 'Back', onclick: () => { snd('page'); go(cur - 1); } }, 'Back'), next = h('button.btn.small.glass.en-nav', { 'data-pick': 'chronicle', onclick: () => { snd('page'); go(cur + 1); } }, h('span', null, 'The Chronicle'));
      stage.replaceChildren(pg); const host = v.host === v.me;
      foot.replaceChildren(h('div.en-navr', null, prev, dots, next), host ? sure('button.btn.big.block', { 'data-pick': 'again' }, 'Another evening', {}) : h('p.t-small.center', null, nm(v.host) + ' can start another evening.'));
      if (!quiet) { snd('fanfare'); buzz(H.surge); try { Art.fx.confetti(); Art.scene.release(10, color(v.winner).c); } catch (e) {} anim(pg, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 520, fill: 'none' }); }
    }
    const tie = () => {
      if (ST.length < 2 || ST[0].glow !== ST[1].glow) return null; const a = ST[0], b2 = ST[1];
      if (r.rolloff && r.rolloff[a.p]) return 'Level on everything: the Lantern roll-off decided it, ' + [a, b2].map(s => nm(s.p) + ' ' + (r.rolloff[s.p] || []).join(', ')).join(' against ') + '.';
      return 'Level on Glow: decided by ' + (a.firsts !== b2.firsts ? 'challenges won, ' + a.firsts + ' to ' + b2.firsts : a.finDmg !== b2.finDmg ? 'blows on the bell, ' + a.finDmg + ' to ' + b2.finDmg : 'Bond with the creature') + '.';
    };
    function cupPage() {
      const w = v.winner, sup = ch.superlatives || {};
      return h('section.en-p.en-cup', null, h('span.lbl', null, 'The Lantern Cup goes to'),
        vars(h('div.en-win', null, h('span.en-cupi', { html: cupSVG(84) }), h('span.en-wa', null, avatar(w, 92))), cols(w)), h('div.t-hero.gold-text.en-wn', null, nm(w)),
        tie() ? h('p.en-tie', null, tie()) : null,
        h('div.en-st', null, ST.map((s, i) => vars(h('div.en-sr' + (i ? '' : '.first') + (isMe(s.p) ? '.me' : ''), null, h('b.en-pl', null, T.ord(i + 1)), avatar(s.p, 38), h('div.en-sm', null, h('b', null, nm(s.p)), h('span', null, sup[s.p] || '')), h('b.en-sg', null, icon('flame', 16), String(s.glow))), Object.assign({ '--i': i }, cols(s.p))))));
    }

    /* ---- the cues */
    const cues = []; let tAt = 0; const cue = (ms, go) => { cues.push({ at: tAt, ms, go }); tAt += ms; };
    cue(700, i => { stage.replaceChildren(fall); el.dataset.act = 'fall'; if (T.el) { T.el.classList.add('fn-on'); T.scene('villain', vil(v), fallen ? 'play' : 'title'); } title('', ''); ft.style.opacity = '0'; if (!fallen && !i) { bell.toll(1); sfx('toll'); hz(H.roll); } });
    if (fallen) cue(4700, i => {
      ft.style.opacity = ''; title(V.fall[0], V.fall[1]); const ll = lightRow(); if (ll) ft.appendChild(ll); if (T.el) T.scene(null); try { Art.scene.mood('dawn', i ? 1 : 4000); } catch (e) {}
      if (i) { bell.gone(); return; } const c = bell.point(); bell.shatter(2600); sfx('shatter'); hz(H.surge); Art.fx.flash('#fff4d6', 900); Art.fx.burst(c.x, c.y, { color: V.hot, radius: 190, count: 40 }); Art.fx.sparkle(c.x, c.y, { color: '#fff4d6', count: 34 });
      anim(ft, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 0, transform: 'translateY(14px)', offset: .35 }, { opacity: 1, transform: 'none' }], { duration: 1900, fill: 'none' }); if (ll) { anim(ll, [{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], { duration: 2900, fill: 'none' }); timers.push(setTimeout(() => { if (alive() && !rested) { sfx('ignite'); (r.lastLight || []).forEach(p => { const a = $(`.en-llp [data-av="${p}"]`, ll); if (a) { const q = at(a); Art.fx.burst(q.x, q.y, { color: '#fff4d6', radius: 70, count: 14 }); } }); } }, 2100)); }
    });
    else cue(4700, i => {
      ft.style.opacity = ''; title(V.stay[0], V.stay[1]); ft.appendChild(h('p.en-one', null, 'But one flame is still alight, and the Cup must go to somebody.'));
      if (i) return; anim(ft, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 0, transform: 'translateY(14px)', offset: .5 }, { opacity: 1, transform: 'none' }], { duration: 2600, fill: 'none' });
      [900, 2100].forEach(ms => timers.push(setTimeout(() => { if (alive() && !rested) { bell.toll(.9); sfx('toll', { vol: .8 }); hz(H.roll); } }, ms)));
    });
    cue(900, i => { stage.replaceChildren(reck); el.dataset.act = 'reck'; bell.destroy(); for (const p of ids) place(p, true); lead(); caption('The Reckoning', 'The lanterns are counted', 'Every lantern stands at its Glow after the last toll, Bell Shards included.'); if (!i) sfx('page'); });
    const val = Object.fromEntries(ids.map(p => [p, row(p).valor || 0])), VD = k('VALOR_DIV', 8);
    if (ids.some(p => val[p])) cue(1800, i => { caption('For blows on the bell', 'Valour', '1 Glow for every ' + VD + ' damage dealt to the Heart.'); give(val, i); });
    if (fallen && ids.some(p => row(p).lastLight)) cue(1800, i => { caption('For the breaking blow', 'Last Light', names(r.lastLight || []) + (r.lastLight.length > 1 ? ' share ' : (isMe(r.lastLight[0]) ? ' take ' : ' takes ')) + k('LAST_LIGHT', 4) + ' Glow.'); give(Object.fromEntries(ids.map(p => [p, row(p).lastLight || 0])), i); });
    if (ids.some(p => row(p).unspent)) cue(1800, i => { caption('Moon dice never thrown', fallen ? 'Saved dice' : 'Wasted dice', fallen ? 'The bell broke: +1 Glow for each die kept back.' : 'The bell rang on: −1 Glow for each die kept back.'); give(Object.fromEntries(ids.map(p => [p, row(p).unspent || 0])), i); });
    if (kp) cue(1800, i => { caption('For the creature', 'Keeper’s Pride', you(kp.p) + (isMe(kp.p) ? ' keep' : ' keeps') + ' the ' + (C.creatures[v.term.creature] || {}).name + ': +' + kp.pride + ' Glow.'); give({ [kp.p]: kp.pride }, i); });
    for (const a of ambs) cue(2100, i => ambCard(a, i));
    if (r.rolloff) cue(2600, i => { const who = Object.keys(r.rolloff); caption('Level on everything', 'The Lantern roll-off', names(who) + ' roll a Moon die for it.', h('div.en-ro', null, who.map(p => h('span', null, avatar(p, 34), (r.rolloff[p] || []).map(f => T.die(f, { size: 34, type: 'd12' })))))); if (!i) sfx('shake'); });
    cue(1700, i => { el.dataset.act = 'hush'; caption('The Reckoning is done', 'The Lantern Cup goes to…', ''); if (!i) { sfx('drumroll', { vol: .5 }); hz(H.heart); } });
    cue(0, () => rest());
    const run = c => { if (c.done || rested || !alive()) return; c.done = true; try { c.go(quiet); } catch (e) { console.error('ending', e); } };
    const seek = () => {
      if (!alive()) return; const t = now() - T0; quiet = true;
      if (t >= tAt - 200) { rest(); return; }
      cues.forEach((c, i) => { const nx = cues[i + 1]; if (nx && t >= nx.at) run(c); else if (t >= c.at) { quiet = t - c.at > 500; run(c); quiet = false; } else { quiet = false; timers.push(setTimeout(() => run(c), c.at - t)); } });
    };
    tapOn(skip, () => { quiet = false; rest(); });
    let ro = null; const fitH = () => { if (alive()) el.style.height = Math.max(280, T.stage.clientHeight - 18) + 'px'; else if (ro && !el.isConnected && rested) ro.disconnect(); };
    if (window.ResizeObserver) { ro = new ResizeObserver(fitH); ro.observe(T.stage); } else window.addEventListener('resize', fitH);
    hud(); T.showRivals(false); stage.appendChild(fall); requestAnimationFrame(() => { if (alive()) { fitH(); seek(); } });
    return el;

    /* ================================================================== 8. THE CHRONICLE: pages that each make a good screenshot */
    function chronicle() {
      const page = (lbl, ttl, kids) => h('section.en-p.en-ch', null, h('div.en-chh', null, h('span.lbl', null, lbl), h('div.t-h2', null, ttl)), kids), who = (p, s) => vars(h('span.en-who2', null, avatar(p, s || 30), h('b', null, nm(p))), cols(p));
      const line = (a, b2, c2) => h('div.en-li', null, a ? h('span.en-lia', null, a) : null, h('div', null, h('b', null, b2), c2 ? h('span', null, c2) : null));
      const cr = C.creatures[ch.creature || v.term.creature] || {}, md = C.modifiers[ch.modifier || v.term.modifier] || {}, stageName = ['still an egg', 'hatched', 'grown', 'mighty'][ch.stage || 0], P1 = [], date = (() => { try { return new Date(ch.at || wEv.at || Date.now()).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return ''; } })();
      /* 1 the title page */
      P1.push(page(date || 'The Chronicle', ch.title || 'The Lantern Cup', [
        h('div.en-cast', null, (ch.players || []).map(x => vars(h('span.en-cp', null, avatar(x.p, 44), h('b', null, nm(x.p)), h('i', null, (C.houses[x.house] || {}).name || '')), cols(x.p)))),
        line(h('span.en-art', null, painted('villain', vil(v))), L.name || '', fallen ? V.fall[0] + ' in toll ' + (fin.toll || '') + '.' : V.stay[0] + '.'),
        line(h('span.en-art', null, painted('creature', ch.creature || v.term.creature)), 'The ' + (cr.name || 'creature') + ', ' + stageName, ch.keeper ? nm(ch.keeper) + ' was its Keeper.' : 'Nobody became its Keeper.'),
        md.name ? line(h('span.en-ic', { html: Art.icon('star', 22) }), md.name, md.text || '') : null]));
      /* 2 the final lanterns, and where each one's Glow came from */
      P1.push(page('Final lanterns', 'Where the Glow came from', ST.map(s => { const by = s.by || {}, parts = SRC.map(([t, ks]) => [t, sum(ks.map(x => by[x] || 0))]).filter(x => x[1]), known = sum(parts.map(x => x[1])), other = s.glow - known; if (other) parts.push(['Other', other]);
        return vars(h('div.en-by', null, h('div.en-byh', null, h('b.en-pl', null, T.ord(s.place)), avatar(s.p, 32), h('b', null, nm(s.p)), h('b.en-sg', null, icon('flame', 15), String(s.glow))), h('div.en-chips', null, parts.map(x => h('span', null, x[0] + ' ', h('b', null, (x[1] < 0 ? '−' : '') + Math.abs(x[1])))))), cols(s.p)); })));
      /* 3 one headline per challenge */
      if ((ch.headlines || []).length) P1.push(page('The term', 'Headlines', ch.headlines.map(x => line(h('span.en-art', null, painted('challenge', x.id)), (C.challenges[x.id] || {}).name || '', x.line.replace(/ and (?=[^.]* and )/g, ', ')))));
      /* 4 moments, recipes and the creature's diary */
      const M = ch.moments || {}, mom = [];
      if (M.biggestBlow) mom.push(line(who(M.biggestBlow.p), 'The hardest blow', M.biggestBlow.v + ' on the bell in one toll.'));
      if (M.longestSurge) mom.push(line(who(M.longestSurge.p), 'The longest Surge', plural(M.longestSurge.v, 'bonus die', 'bonus dice') + ' in a row.'));
      if (M.mostFizzles) mom.push(line(who(M.mostFizzles.p), 'The bravest crashes', plural(M.mostFizzles.v, 'Fizzle') + ', and still smiling.'));
      if (M.mostHexes) mom.push(line(who(M.mostHexes.p), 'The heaviest hand', plural(M.mostHexes.v, 'hex', 'hexes') + ' landed.'));
      if (M.closest && (C.challenges[M.closest.id] || {}).name) mom.push(line(h('span.en-ic', { html: Art.icon('swap', 22) }), 'The closest finish', (C.challenges[M.closest.id] || {}).name + (M.closest.margin ? ', won by ' + M.closest.margin + '.' : ', level at the top.')));
      for (const x of ch.recipes || []) mom.push(line(h('span.en-art', null, painted('potion', x.id)), x.name, 'First brewed in Corridor ' + x.cor + '.'));
      for (const x of ch.diary || []) { if (x.stage) mom.push(line(h('span.en-art', null, painted('creature', ch.creature || v.term.creature)), 'The ' + (cr.name || 'creature') + ' ' + ['', 'hatched', 'grew', 'grew mighty'][x.stage], 'After challenge ' + ((x.ci || 0) + 1) + '.')); }
      if (mom.length) P1.push(page('Tonight’s', 'Moments', mom));
      /* 5 the Long Bell, toll by toll */
      const bl = ch.bell; if (bl) P1.push(page('The Long Bell', 'A Heart of ' + bl.heart, bl.tolls.map(t => { const mx = Math.max(...Object.values(t.dmg)), tops = Object.keys(t.dmg).filter(p => t.dmg[p] === mx && mx > 0), tot = t.before - t.after;
        return h('div.en-toll', null, h('div.en-tollh', null, h('b', null, TOLL[t.n] || 'Toll ' + t.n), h('span', null, t.before + ' → ' + Math.max(0, t.after))), vars(h('div.en-bar', null, h('i'), h('u')), { '--a': clamp(Math.max(0, t.after) / bl.heart, 0, 1).toFixed(3), '--b': clamp(t.before / bl.heart, 0, 1).toFixed(3) }),
          h('p', null, tot ? tot + ' damage. ' + (tops.length ? names(tops).replace(/^You/, nm(v.me)) + ' struck hardest with ' + mx + (t.shard ? ' and took the Bell Shard.' : t.after <= 0 ? ': the Last Light.' : '.') : '') : 'Nobody threw a die.')); }).concat([h('p.en-note', null, bl.fallen ? 'The bell broke in toll ' + bl.tolls.length + '.' : 'The bell rang on, and the villain endured.')])));
      /* 6 Ambitions and titles */
      P1.push(page('Secret Ambitions', 'And a title for everybody', ST.map(s => { const a = amb[s.p] || {}, A = C.ambitions[a.id] || {}, sup = (ch.superlatives || {})[s.p];
        return vars(h('div.en-am', null, avatar(s.p, 36), h('div', null, h('b', null, nm(s.p) + (sup ? ', ' + sup : '')), h('span', null, (A.name || '') + ': ' + ambText(a))), h('i.' + (a.met ? 'met' : 'miss'), { html: Art.icon(a.met ? 'check' : 'close', 16) })), cols(s.p)); })));
      /* 7 the halfway snapshot, and the same term again */
      const hf = ch.halfway || [], last = [];
      if (hf.length) last.push(h('div.en-half', null, hf.map((x, i) => { const end = ST.find(s => s.p === x.p) || {}, d = (i + 1) - (end.place || i + 1); return vars(h('div.en-hr', null, h('b.en-pl', null, T.ord(i + 1)), avatar(x.p, 30), h('b', null, nm(x.p)), h('span', null, x.glow + ' Glow'), h('i.' + (d > 0 ? 'up' : d < 0 ? 'down' : 'same'), null, d > 0 ? 'finished ' + T.ord(end.place) + ', up ' + d : d < 0 ? 'finished ' + T.ord(end.place) + ', down ' + (-d) : 'held ' + T.ord(end.place))), cols(x.p)); })));
      last.push(h('p.en-note', null, 'Every evening at Mistlecroft is a new draw of villain, challenges and Ambitions.'));
      if (v.host === v.me) last.push(sure('button.btn.small.glass', null, 'Play this exact term again', { same: true }));
      P1.push(page('Halfway through', 'How it stood', last));
      return P1;
    }
  }
  /* an Ambition's card text with the numbers of this term's length (the engine keeps the long-term text) */
  function ambText(a) {
    const A = C.ambitions[a.id] || {}, base = A.text || '', v = T.v; if (v && v.you && a.p === v.me && v.you.ambition && v.you.ambition.id === a.id && v.you.ambition.text) return v.you.ambition.text;
    const need = a.progress && a.progress.need, std = (K.AMB || {})[a.id === 'shadow' ? 'shadowMiss' : a.id];
    if (a.id === 'shadow' && need) return base.replace(/\d+ of the \d+ Corridors/, need + ' of the ' + v.term.nch + ' Corridors');
    if (need == null || std == null || std === need) return base;
    return base.replace(new RegExp('(^|[^0-9])' + std + '(?![0-9])'), (m, q) => q + need).replace(/\b1 potions\b/, '1 potion').replace(/\b1 or more gold spells/, 'a gold spell').replace(/in 1 or more challenges/, 'in a challenge').replace(/\b1 or more Bounties/, 'a Bounty');
  }

  UI.registerPhase('finale', { mount, steps, beats });
  UI.registerPhase('over', { render: ending, holdsGlow: true });
})();
