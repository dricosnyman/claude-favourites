/* MISTLECROFT — Cauldron Contest (CHALLENGES builder). Everybody brews in a cauldron of smoked glass: the brew stands as
   high as its heat, the iron brim is 20 and everything above it is foam. Ladle, herbs and lid are the three moves, and each
   says what it would do before you lock it. A brass rule beside my pot carries a peg for every rival. Styles: src/42x_cauldron.css. */
(function () {
  'use strict';
  if (!UI.Table || !UI.registerChallenge || !UI.ChKit) return;
  const T = UI.Table, C = T.C, K = T.K, H = T.H, vars = Art.vars, isMe = T.isMe, P = T.P, snd = T.snd, buzz = T.buzz, icon = T.icon, anim = T.anim;
  const { node, locker, second, token, cols, pop, again, at, lastEv, later, k, sum, uid, ic, nm, clone } = UI.ChKit;
  const plural = T.plural, join = T.join;
  const TOP = () => k('CAULDRON_TARGET', 20), ROUNDS = () => k('CAULDRON_ROUNDS', 4);
  const ING = id => C.ingredients[id] || { name: String(id || 'herb'), heat: 0, color: '#fff4d6' };
  const rollOf = r => (r ? sum(r.dice || []) + sum(r.extra || []) : 0);

  /* ================================================================== THE POT
     One drawing for every size. In the drawing (220 × 250) the brew is a tall block that only ever slides up and down
     behind the glass: heat 0 is the bottom (y 206), the brim is 20 (y 76), and above the rim every point of heat is
     another 6.5 units of foam. */
  const Y = hh => 206 - 6.5 * clamp(hh, 0, 20), YO = hh => 64 - 6.5 * (clamp(hh, 20, 26) - 20), YY = hh => (hh > 20 ? YO(hh) : Y(hh));
  const BODY = 'M34 76C16 106 10 152 34 186C54 214 166 214 186 186C210 152 204 106 186 76Z';
  const WAVE = 'M-80 0' + 'q10-4 20 0t20 0'.repeat(10) + 'V14H-80Z';
  const LADLE = '<svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><path d="M22.500 3.500c3.200-.4 5 2.800 3 5.600L16 22" fill="none" stroke="currentColor" stroke-width="2.700" stroke-linecap="round"/><path d="M4.500 19.500h15a7.500 7.500 0 0 1-15 0z" fill="currentColor"/></svg>';
  const LID = '<svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true"><path d="M4.500 21.500C5.500 13 10 9.500 16 9.500s10.500 3.500 11.500 12z" fill="currentColor"/><rect x="2" y="22.500" width="28" height="4.600" rx="2.300" fill="currentColor"/><circle cx="16" cy="6.300" r="3" fill="currentColor"/></svg>';
  const PIP = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  const face = (f, cls) => node(`<i class="cu-f ${cls || ''}"><svg viewBox="0 0 20 20" aria-hidden="true">${PIP[f].map(i => `<circle cx="${4.6 + (i % 3) * 5.4}" cy="${4.6 + Math.floor(i / 3) * 5.4}" r="2"/>`).join('')}</svg></i>`);
  function potSVG(g, big) {
    return `<svg class="cu-v" viewBox="0 0 220 250" aria-hidden="true"><defs><clipPath id="${g}c"><path d="${BODY}"/></clipPath>
      <linearGradient id="${g}l" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--pl)"/><stop offset=".05" style="stop-color:var(--pc)"/><stop offset=".42" style="stop-color:var(--pd)"/></linearGradient>
      <linearGradient id="${g}g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#40396f"/><stop offset=".3" stop-color="#1d1940"/><stop offset=".78" stop-color="#110e28"/><stop offset="1" stop-color="#2d2757"/></linearGradient>
      <linearGradient id="${g}i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a09cbb"/><stop offset=".4" stop-color="#55516f"/><stop offset="1" stop-color="#1d1b31"/></linearGradient>
      <linearGradient id="${g}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe0"/><stop offset=".06" stop-color="#ffd562"/><stop offset=".45" stop-color="#b9741a"/></linearGradient>
      <pattern id="${g}h" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="11" height="11" style="fill:var(--pc)" fill-opacity=".2"/><rect width="5" height="11" style="fill:var(--pl)" fill-opacity=".5"/></pattern>
      <pattern id="${g}r" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="11" height="11" fill="#ff4d3d" fill-opacity=".25"/><rect width="5" height="11" fill="#ff9282" fill-opacity=".62"/></pattern></defs>
      <ellipse class="cu-eg" cx="110" cy="238" rx="74" ry="11"/>
      <g class="cu-fi"><path d="M74 247c-12-14 0-22 4-34 8 10 14 20 8 34z" fill="#ff8a3c"/><path d="M110 249c-16-18-2-30 4-44 10 14 18 26 8 44z" fill="#ffb347"/><path d="M146 247c-10-12 0-22 4-32 8 8 12 20 6 32z" fill="#ff8a3c"/><path d="M111 249c-8-10-2-16 2-24 6 8 8 14 4 24z" fill="#fff1b8"/></g>
      <path d="M52 194l-11 33h15l8-24zM168 194l11 33h-15l-8-24z" fill="#26233d" stroke="#0d0b1c" stroke-width="2.500" stroke-linejoin="round"/>
      <circle cx="13" cy="116" r="9.500" fill="none" stroke="#0d0b1c" stroke-width="7"/><circle cx="13" cy="116" r="9.500" fill="none" stroke="#6d6a88" stroke-width="3.500"/><circle cx="207" cy="116" r="9.500" fill="none" stroke="#0d0b1c" stroke-width="7"/><circle cx="207" cy="116" r="9.500" fill="none" stroke="#6d6a88" stroke-width="3.500"/>
      <path d="${BODY}" fill="url(#${g}g)" fill-opacity=".93"/>
      <g class="cu-la"><path d="M118 200L164 32c3-11 15-11 17-2" fill="none" stroke="#0d0b1c" stroke-width="10" stroke-linecap="round"/><path d="M118 200L164 32c3-11 15-11 17-2" fill="none" stroke="#8f8bab" stroke-width="5.500" stroke-linecap="round"/><path d="M121 180L165 34" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.600" stroke-linecap="round"/></g>
      <g clip-path="url(#${g}c)"><g class="cu-lq" style="transform:translateY(${Y(0)}px)"><rect x="0" y="0" width="220" height="230" fill="url(#${g}l)"/><rect class="cu-au" x="0" y="0" width="220" height="230" fill="url(#${g}a)"/><rect class="cu-mk" x="0" y="0" width="220" height="230" fill="#5d6a45"/>
        <path class="cu-wv" d="${WAVE}"/><circle class="cu-bb" cx="56" cy="14" r="4.500"/><circle class="cu-bb" cx="92" cy="20" r="3.200"/><circle class="cu-bb" cx="132" cy="12" r="5.200"/><circle class="cu-bb" cx="166" cy="18" r="3.400"/><circle class="cu-bb" cx="112" cy="26" r="4"/></g>
        <rect class="cu-gh" x="0" y="0" width="220" height="0" fill="url(#${g}h)"/><rect class="cu-gt" x="0" y="0" width="220" height="3"/>
        ${big ? `<path d="M0 ${Y(5)}h220M0 ${Y(10)}h220M0 ${Y(15)}h220" fill="none" stroke="#fff4d6" stroke-opacity=".2" stroke-width="1.500" stroke-dasharray="3 7"/>` : ''}</g>
      <path d="${BODY}" fill="none" stroke="#0d0b1c" stroke-width="3.500"/>
      <path d="M35 98C24 124 23 156 40 180" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="5.500" stroke-linecap="round"/><path d="M186 104c7 20 7 40 0 60" fill="none" stroke="#fff" stroke-opacity=".1" stroke-width="4" stroke-linecap="round"/>
      <rect class="cu-ov" x="44" y="30" width="132" height="34" rx="12" fill="url(#${g}r)"/>
      <g class="cu-sm"><path d="M78 57q-9-9 0-18t0-17"/><path d="M112 55q9-10 0-20t0-19"/><path d="M146 57q-8-9 0-18t0-15"/></g>
      <rect x="24" y="64" width="172" height="13" rx="6.500" fill="url(#${g}i)" stroke="#0d0b1c" stroke-width="2.500"/><path d="M34 68.500h152" stroke="#fff" stroke-opacity=".4" stroke-width="2" stroke-linecap="round"/><path class="cu-br" d="M42 78h136" fill="none" stroke-width="2.600" stroke-linecap="round"/>
      <g class="cu-fm"><path d="M30 84c-4 18-13 32-10 54 1 10 13 10 14 0 2-20 6-32 8-54zM190 84c5 20 14 38 10 64-2 10-14 8-14-2 0-22-6-38-8-62zM96 84c-2 14-6 20-4 36 1 8 11 8 12 0 1-14 2-22 2-36zM140 84c1 10 4 14 3 24-1 7-10 7-10 0 0-10-2-14-3-24z"/><path d="M22 74c-9-10 4-24 16-18 1-13 21-17 29-6 7-13 27-13 33 0 8-11 27-9 31 4 10-9 27-2 27 10 13 0 16 14 5 20H28c-10-1-13-7-6-10z"/><circle cx="52" cy="62" r="6"/><circle cx="118" cy="56" r="7.500"/><circle cx="160" cy="66" r="5"/><circle cx="86" cy="70" r="4"/></g>
      <g class="cu-ld"><path d="M28 70C34 38 186 38 192 70Z" fill="url(#${g}i)" stroke="#0d0b1c" stroke-width="2.500" stroke-linejoin="round"/><path d="M48 60C64 46 112 43 152 47" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="3.500" stroke-linecap="round"/><rect x="21" y="64" width="178" height="14" rx="7" fill="url(#${g}i)" stroke="#0d0b1c" stroke-width="2.500"/><path d="M32 68.500h156" stroke="#fff" stroke-opacity=".4" stroke-width="2" stroke-linecap="round"/><path d="M102 46v-8h16v8z" fill="#3b3857" stroke="#0d0b1c" stroke-width="2.500"/><ellipse cx="110" cy="33" rx="15" ry="8.500" fill="#d9b25a" stroke="#0d0b1c" stroke-width="2.500"/><path d="M100 31c5-3 14-3 19-.5" fill="none" stroke="#fff6d2" stroke-width="2" stroke-linecap="round"/></g></svg>`;
  }
  /** o: {big, die: size, color: die colour}. Everything a pot can show goes through this. */
  function pot(o) {
    o = o || {}; const g = uid('cu'), num = h('b.cu-n'), sub = o.big ? h('span.cu-u', null, 'heat') : null, die = h('span.cu-die'), tag = h('span.cu-tag'), svg = node(potSVG(g, o.big));
    const el = h('div.cu-p' + (o.big ? '.cu-big' : ''), { 'data-s': 'in' }, svg, o.big ? [5, 10, 15].map(n => h('i.cu-e', { style: { top: (Y(n) / 250 * 100).toFixed(1) + '%', left: [18, 12, 15][n / 5 - 1] + '%' } }, String(n))) : null, o.big ? h('i.cu-e.cu-e20', null, String(TOP())) : null, num, sub, die, tag);
    const dieEl = Art.die(null, { size: o.die || 28, color: o.color || 'wand', yaw: .12 }); dieEl.classList.add('die'); die.appendChild(dieEl);
    const lq = $('.cu-lq', svg), gh = $('.cu-gh', svg), gt = $('.cu-gt', svg), ov = $('.cu-ov', svg);
    const api = { el, die, dieEl, heat: null, shown: null,
      level(hh) { lq.style.transform = `translateY(${Y(hh)}px)`; },
      /** the heat that stands in the pot */
      set(hh, animate) { const was = api.heat == null ? 0 : api.heat; api.heat = hh; api.level(hh); api.num(hh, animate ? was : null); el.classList.toggle('cu-hot', hh >= TOP() - 3 && hh <= TOP()); el.classList.toggle('cu-at20', hh === TOP()); el.classList.remove('cu-pj', 'cu-p20'); api.over(); },
      /** a herb or a hex has taken it past the brim: it trembles until the round is settled */
      over() { const o = api.heat > TOP() && el.dataset.s !== 'boiled'; el.classList.toggle('cu-rk', o); if (o) api.ghost(TOP(), api.heat); return o; },
      num(n, from) { if (from != null && from !== n) { Art.countUp(num, from, n, 650); again(num, 'cu-bump'); } else num.textContent = n; api.shown = n; },
      /** empty and unlit, without a slide: the first frame of the kindling */
      cold() { lq.style.transition = 'none'; api.heat = 0; api.level(0); num.textContent = '0'; void lq.getBoundingClientRect(); lq.style.transition = ''; },
      /** a ghost of what may come: from heat a up to heat b. Above the brim it turns to red foam */
      ghost(a, b) { const top = Y(Math.min(b, TOP())); gh.setAttribute('y', top); gh.setAttribute('height', Math.max(0, Y(a) - top)); gt.setAttribute('y', top - 1); el.classList.toggle('cu-g1', b > a && a < TOP()); const over = b > TOP(); if (over) { const y = YO(b); ov.setAttribute('y', y); ov.setAttribute('height', 66 - y); } el.classList.toggle('cu-g2', over); },
      noGhost() { el.classList.remove('cu-g1', 'cu-g2'); },
      /** the die is in: the number shows where it would take the brew, not yet for certain */
      proj(tot) { api.ghost(api.heat, tot); api.num(tot); el.classList.add('cu-pj'); el.classList.toggle('cu-rk', tot > TOP()); el.classList.toggle('cu-p20', tot === TOP()); if (sub) sub.textContent = api.heat + ' + ' + (tot - api.heat); },
      sub(t) { if (sub) sub.textContent = t || { settled: 'settled', boiled: 'boiled over' }[el.dataset.s] || 'heat'; },
      state(s) { el.dataset.s = s || 'in'; api.lid(s === 'settled' ? 'on' : ''); if (s === 'boiled') { el.classList.remove('cu-pj', 'cu-rk', 'cu-p20', 'cu-at20', 'cu-hot'); api.noGhost(); } api.sub(); },
      lid(m) { if (m) el.dataset.lid = m; else delete el.dataset.lid; },
      /** stir: the ladle goes round · add: the herb waits over the pot · settle is the lid */
      act(a, ing, dropped) { el.dataset.act = a || ''; tag.innerHTML = ''; if (a === 'add' && ing && C.ingredients[ing]) { tag.append(T.token('ingredient', ing, o.big ? 34 : 22), h('b', null, '+' + ING(ing).heat)); tag.classList.toggle('cu-in', !!dropped); } },
      stamp(t, cls) { tag.innerHTML = ''; tag.className = 'cu-tag cu-in ' + (cls || ''); if (t) tag.append(h('b', null, t)); },
      setDie(f) { if (dieEl.face !== f) dieEl.set(f); dieEl.style.visibility = ''; },
      /** the die drops into the brew */
      sink() { if (dieEl.face == null) return; const a = anim(dieEl, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(46%) scale(.45) rotate(50deg)', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.5,0,.9,.4)', fill: 'forwards' }); const end = () => { dieEl.set(null); try { a.cancel(); } catch (e) {} }; if (a.finished) a.finished.then(end, end); else end(); },
      /** back to a quiet pot between rounds */
      rest() { api.act(null); api.noGhost(); api.setDie(null); tag.className = 'cu-tag'; el.classList.remove('cu-pj', 'cu-rk', 'cu-p20', 'cu-win'); api.sub(); if (api.heat != null) { api.num(api.heat); api.over(); } }
    };
    return api;
  }
  function rail() {
    let t = ''; for (let i = 0; i <= 26; i++) { const y = YY(i), maj = i % 5 === 0; t += `<path d="M${maj ? 5 : 8} ${y}h${maj ? 14 : 8}" class="${i > 20 ? 'cu-ho' : i === 20 ? 'cu-go' : ''}"/>`; }
    return node(`<svg class="cu-rl" viewBox="0 0 48 250" aria-hidden="true"><path class="cu-ln" d="M12 ${Y(20)}V${Y(0)}"/><path class="cu-ln cu-ho" d="M12 ${YO(26)}V${YO(20)}"/><g class="cu-tks">${t}</g><g class="cu-pgs"></g><path class="cu-mp" d="M-2-7L10 0-2 7Z"/></svg>`);
  }

  /* ================================================================== THE BOARD */
  const verb = (l, one, many) => (l.length ? (l.length > 2 ? l.length + ' brewers ' + many : join(l.map(T.name)) + ' ' + (l.length === 1 && !isMe(l[0]) ? one : many)) : null);
  UI.registerChallenge('cauldron', {
    pitch: ['Stir your brew towards a perfect 20, and never past it.', 'Each round in secret: stir for one more die, add a herb for its exact heat (once), or put the lid on.'],
    caption: 'Twenty is perfect. Twenty-one is a mess.',
    note(r, e) { const hh = ((e.extra || {}).heat || {})[r.p]; if (hh == null) return ''; return hh > TOP() ? 'Boiled over at ' + hh : hh === TOP() ? 'A perfect ' + TOP() + ', and ' + plural(k('CAULDRON_PERFECT_SPARKS', 1), 'Spark') : 'Brewed to ' + hh; },
    mount(T, v) {
      const me = v.me, riv = T.rivals().map(p => p.id), small = window.innerHeight < 781, seat = {}, el = h('div.cu', { 'data-n': riv.length, 'data-m': 'wait' });
      const rv = h('div.cu-rv'), rd = h('span.lbl.cu-rd'), rl = rail(), tl = h('div.cu-tl'), lg = h('div.cu-lg'), pq = h('div.cu-pq'), bench = h('div.cu-bn', null, tl, lg, pq);
      riv.forEach(p => { const s = seat[p] = { pot: pot({ die: riv.length === 1 ? 40 : riv.length > 3 ? 24 : 28, color: T.dieColor(p) }), lk: h('span.cu-lk'), hp: h('i.cu-hp', { html: Art.icon('leaf', 14) }) }; s.el = vars(h('div.cu-r', { 'data-at': p }, s.pot.el, h('div.cu-nm', null, T.avatar(p, riv.length > 3 ? 20 : 24), h('b', null, nm(p)), s.hp, s.lk)), cols(p)); rv.appendChild(s.el); });
      const mine = pot({ big: true, die: small ? 40 : 54, color: T.dieColor(me) }), hero = vars(h('div.cu-hero', { 'data-at': me }, rd, mine.el, rl, h('span.cu-cap', null, riv.length > 1 ? 'Rivals' : 'Rival')), cols(me)); seat[me] = { pot: mine, el: hero };
      el.append(rv, hero, bench);
      const pgs = $('.cu-pgs', rl), mp = $('.cu-mp', rl), peg = {}; riv.forEach(p => { const c = node('<svg><g class="cu-pg"><circle r="6.500"/><path d="M-6.500-6.500C-5-13 5-13 6.500-6.500Z"/></g></svg>').firstChild; vars(c, cols(p)); peg[p] = c; pgs.appendChild(c); });
      const row = (p, c, r, base, fin, few) => {
        const f = r && r.dice[0], out = fin && fin.state[p] === 'boiled', tot = fin ? fin.heat[p] : base[p] + rollOf(r), I = isMe(p), s = I ? '' : 's';
        const t = c.act === 'stir' ? (few ? 'stir' + s + (f ? (I ? ', and roll a ' : ', rolls a ') + f : '') : 'stir' + s + (f ? ': ' + f : '')) : c.act === 'add' ? 'add' + s + ' ' + (few ? ING(c.ing).name : '+' + ING(c.ing).heat) : c.act === 'settle' ? (few ? 'put' + s + ' the lid on' : 'settle' + s) : 'find' + s + ' no herb';
        return vars(h('div.cu-lr' + (isMe(p) ? '.cu-lme' : ''), { 'data-p': p }, T.avatar(p, 24), h('span', null, h('b', null, T.name(p)), ' ' + t), h('em' + (out || (!fin && tot > TOP()) ? '.cu-ho' : tot === TOP() ? '.cu-go' : ''), null, out ? 'Boiled' : tot + (!fin && r ? '?' : ''))), cols(p));
      };
      const api = { el, seat, tl, lg, hidesRivals: true, popY: window.innerHeight > 500 && window.innerHeight < 781 ? '8%' : '84%', kindled: false, last: null,
        mode(m) { el.dataset.m = m; api.fit(); },
        round(n) { rd.textContent = n ? 'Round ' + Math.min(n, ROUNDS()) + ' of ' + ROUNDS() : ''; },
        /** the brass rule: where every rival stands beside my own brew */
        pegs(heat, state) { const used = {}; riv.slice().sort((a, b) => heat[a] - heat[b]).forEach(p => { const hh = Math.min(heat[p], 26), n = used[hh] = (used[hh] || 0) + 1, c = peg[p]; c.style.transform = `translate(${26 + (n - 1) * 9}px,${YY(hh)}px)`; c.setAttribute('class', 'cu-pg' + (state[p] === 'settled' ? ' cu-set' : state[p] === 'boiled' ? ' cu-out' : '')); }); mp.style.transform = `translate(0px,${YY(Math.min(heat[me], 26))}px)`; },
        herbs(v2, d) { for (const p of riv) seat[p].hp.classList.toggle('on', d.state[p] === 'in' && (d.adds[p] || 0) < k('CAULDRON_ADD_MAX', 1) && (P(p).ings || 0) > 0); },
        /** this round in words */
        log(ch, rolls, base, fin) { lg.innerHTML = ''; api.last = ch; const ids = T.order().map(p => p.id).filter(p => ch[p]); lg.dataset.k = ids.length; ids.forEach(p => lg.appendChild(row(p, ch[p], rolls && rolls[p], base, fin, ids.length < 5))); },
        logAdd(p, c, base) { api.last = api.last || {}; api.last[p] = c; const r = row(p, c, null, base, null, (api.many || 0) < 5); lg.appendChild(r); lg.dataset.k = lg.children.length; anim(r, [{ opacity: 0, transform: 'translateY(10px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 320, fill: 'none' }); },
        word(t, x) { pq.innerHTML = ''; if (t) pq.append(h('b', null, t), h('span', null, x || '')); },
        plaque(d) { const s = d.state[me], hh = d.heat[me]; if (s === 'in') api.word(); else api.word(s === 'boiled' ? 'Boiled over at ' + hh : hh === TOP() ? 'A perfect ' + hh + ' under the lid' : 'Your lid is on at ' + hh, s === 'boiled' ? 'Nothing left to save. Enjoy the others sweating.' : 'Nothing can touch it now. Watch them push their luck.'); },
        /** one player's move, as the reveal shows it */
        show(p, c, heat, live) {
          const s = seat[p]; if (!s || !c) return; const po = s.pot; po.noGhost(); po.lid(''); po.sub();
          if (c.act === 'settle') { const was = po.el.dataset.s; po.state('settled'); if (live && was !== 'settled') { snd('bonk', { vol: isMe(p) ? .8 : .45, pitch: .8 }); if (isMe(p)) buzz(H.thud); } return; }
          if (c.act === 'stir') { po.act('stir'); if (live) snd('bubble', { vol: isMe(p) ? .7 : .35 }); if (heat != null && heat !== po.heat) { if (live) T.float(po.el, (heat > po.heat ? '+' : '−') + Math.abs(heat - po.heat) + ' heat', heat > po.heat ? 'bad' : 'verd'); po.set(heat, live); } else po.over(); return; }
          po.act(c.act === 'add' ? 'add' : null, c.ing, true); const to = heat != null ? heat : po.heat + (c.act === 'add' ? ING(c.ing).heat : 0);
          if (live && c.act === 'add') { const tg = $('.cu-tag', po.el); anim(tg, [{ transform: 'translate(-50%,-190%) scale(1.5)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: 420, fill: 'none' }); snd('plop', { vol: isMe(p) ? .9 : .5 }); const q = at(po.die); setTimeout(() => { if (el.isConnected) Art.fx.sparkle(q.x, q.y + 20, { color: ING(c.ing).color, count: isMe(p) ? 14 : 7 }); }, 260); if (isMe(p)) buzz(H.double); }
          if (to !== po.heat) po.set(to, live); else po.over();
        },
        /** a phone that arrives in the middle of a beat: the pots it has not seen yet */
        prime(heat, state) { for (const p in seat) { const po = seat[p].pot; if (po.heat != null) continue; po.set(heat[p] || 0); po.state(state && state[p] ? state[p] : 'in'); } if (heat[me] != null) api.pegs(heat, state || {}); },
        /** the fires are lit: 6 and a die each */
        kindle(heat) { api.kindled = true; for (const p in seat) { const po = seat[p].pot; po.cold(); po.set(heat[p] || 0, true); } snd('ignite', { vol: .6 }); snd('bubble', { vol: .4 }); },
        dieEl: (p, ref) => seat[p] && seat[p].pot.dieEl,
        update(v2) { api.locks(v2); },
        sync(v2) {
          const ch = v2.ch; if (!ch || ch.id !== 'cauldron' || !ch.data || !ch.data.heat) return; const d = ch.data; api.round(ch.round); el.classList.remove('locked');
          for (const p in seat) { const s = seat[p], po = s.pot; po.rest(); if (po.heat !== d.heat[p]) po.set(d.heat[p] || 0); po.state(d.state[p] || 'in'); po.over(); if (s.el) s.el.classList.remove('cu-pk'); }
          if (ch.revealed) { for (const p in ch.choices) { const c = ch.choices[p], s = seat[p]; if (!s || !c) continue; if (c.act === 'stir' || c.act === 'add') s.pot.act(c.act, c.ing, true); const r = ch.rolls[p]; if (r) { s.pot.setDie(r.dice[0]); s.pot.proj(d.heat[p] + rollOf(r)); } } api.log(ch.choices, ch.rolls, d.heat, null); api.mode('look'); }
          else { lg.innerHTML = ''; api.last = null; api.plaque(d); api.mode(d.state[me] !== 'in' ? 'out' : 'wait'); const c = ch.choices[me]; if (c && v2.step && v2.step.type === 'peek') { mine.act(c.act === 'settle' ? null : c.act, c.ing); mine.lid(c.act === 'settle' ? 'on' : ''); if (c.act !== 'settle') mine.ghost(d.heat[me], d.heat[me] + (c.act === 'add' ? ING(c.ing).heat : 6)); } }
          api.pegs(d.heat, d.state); api.herbs(v2, d); api.locks(v2); api.fit();
        },
        /* the pot takes the room the stage has left (a magic tray makes the stage shorter) */
        fit() { const st = T.stage; if (!st || !el.isConnected) return; const wh = window.innerHeight, low = wh <= 500 ? 28 : wh <= 700 ? 36 : 50, room = wh <= 500 ? 54 : 78, act = $('.tb-act', T.el), ah = act ? act.offsetHeight : 0, rh = rv.offsetHeight;
          /* the room for the button is always kept, so the pot does not grow and shrink as the button comes and goes */
          const sh = st.clientHeight + ah - Math.max(ah, room) - Math.max(low, T.sayEl && T.sayEl.isConnected ? T.sayEl.offsetHeight : 0); if (sh > 0 && (sh !== api.sh || rh !== api.rh)) { api.sh = sh; api.rh = rh; vars(el, { '--sh': sh + 'px', '--rh': rh + 'px' }); } },
        destroy() { if (ro) ro.disconnect(); }
      };
      let ro = null; try { ro = new ResizeObserver(() => api.fit()); ro.observe(T.stage); ro.observe(rv); ro.observe(el); } catch (e) {}
      api.locks = locker(seat); return api;
    },
    steps: {
      choose: brew,
      peek: second(brew, Object.assign((B, info) => { for (const p in info) { const c = info[p] && info[p].choice, s = B.seat[p]; if (!c || !s) continue; s.el.classList.add('cu-pk'); s.pot.act(c.act === 'settle' ? null : c.act, c.ing); s.pot.lid(c.act === 'settle' ? 'hover' : ''); if (c.act === 'add') s.pot.ghost(s.pot.heat, s.pot.heat + ING(c.ing).heat); } }, { say: info => 'you see what ' + join(Object.keys(info).map(nm)) + (Object.keys(info).length > 1 ? ' are' : ' is') + ' up to' })),
      tweak(T, c, v, B) {
        const me = v.me, s = B.seat[me], r = v.ch.rolls[me], d = (c.dice || [])[0]; B.mode('look');
        const ctl = T.tweakCtl(c, { dice: r && d ? [{ ref: d.ref, el: s.pot.dieEl, hit: s.pot.die }] : [] });
        if (r) { const f = r.dice[0], tot = v.ch.data.heat[me] + rollOf(r), can = c.sparks > 0 && d && d.spark; T.say(tot > TOP() ? 'Your ' + f + ' makes ' + tot + ': it boils over' + (can ? '. Tap the die to reroll it for a Spark' : '!') : tot === TOP() ? 'Your ' + f + ' makes a perfect ' + tot + (can ? '. Leave that die alone!' : '') : 'Your ' + f + ' makes ' + tot + (can ? '. Tap the die to reroll it for a Spark' : '')); }
        else if (v.ch.data.state[me] === 'in' && v.ch.data.heat[me] > TOP()) T.say('Your brew stands at ' + v.ch.data.heat[me] + ': it boils over, unless magic cools it');
        else if (!(c.casts || []).length) T.say(Object.keys(v.ch.rolls).length ? 'Will their brews hold?' : 'The pots simmer on');
        if (r && d) { const lb = ctl.label; ctl.label = () => { const t = lb(); return t === 'Keep them' ? 'Keep the ' + r.dice[0] : t === 'Reroll 1' ? 'Reroll the ' + r.dice[0] : t; }; }
        return ctl;
      }
    },
    watch: {
      choose(T, st, v, B) { if (B) { B.mode('out'); } T.say(v.ch && v.ch.data.state[v.me] === 'boiled' ? 'The others brew on without you' : 'You have settled' + (v.ch && v.ch.data.heat && v.ch.data.heat[v.me] != null ? ' at ' + v.ch.data.heat[v.me] : '') + '. Watching the others'); return {}; },
      peek(T, st, v, B) { if (B && v.ch && v.ch.data.state[v.me] === 'in') { B.word('Your move is sealed', 'Someone is taking a second look at the table.'); B.mode('out'); } T.say('Someone is taking a second look…'); return {}; }
    },
    beats: {
      /* the challenge opens with nothing but a fizzled starting die to tell: light the fires here as well */
      async tweaks(T, b, B) { const e = b.find('cauldron-start'); if (!B) return; if (e) { B.round(1); B.kindle(e.heat); B.pegs(e.heat, {}); T.say('The fires are lit: ' + k('CAULDRON_START', 6) + ' and one die each'); } await T.playTweaks(b, B); },
      async reveal(T, b, B) {
        const e = b.find('reveal'); if (!e || !B) return; const ch = e.choices || {}, rl = later('roll'), st = (b.ch && b.ch.data && b.ch.data.state) || {}; T.ctlEl.innerHTML = ''; B.el.classList.remove('locked');
        if (rl) { const h0 = {}; for (const p in rl.heat) h0[p] = rl.heat[p] - (ch[p] && ch[p].act === 'add' ? ING(ch[p].ing).heat : 0); const s0 = {}; for (const p in rl.heat) s0[p] = ch[p] ? 'in' : st[p]; B.prime(h0, s0); }
        for (const p in B.seat) { const s = B.seat[p]; s.pot.rest(); if (s.el) s.el.classList.remove('cu-pk'); if (s.lk) { s.lk.innerHTML = ''; s.on = false; s.el.classList.remove('sealed'); } if (ch[p]) s.pot.state('in'); }
        B.round(e.round); B.lg.innerHTML = ''; B.last = null; B.many = Object.keys(ch).length; B.mode('look'); T.say(ch[T.v.me] ? 'Ladle, herb or lid?' : st[T.v.me] === 'settled' ? 'You have settled. Watching the others' : 'Watching the others brew on'); snd('heartbeat'); buzz(H.heart); await b.wait(650); snd('heartbeat', { vol: 1.1 }); snd('drumroll', { vol: .3 }); await b.wait(1150);
        const ids = T.order().map(p => p.id).filter(p => ch[p] && B.seat[p]), gap = Math.min(260, 1000 / Math.max(1, ids.length)); snd('reveal', { vol: .6 }); buzz(H.double);
        for (let i = 0; i < ids.length; i++) { const p = ids[i]; await b.wait(1150 + i * gap); B.show(p, ch[p], rl ? rl.heat[p] : null, true); const now = {}; for (const q in B.seat) now[q] = B.seat[q].pot.heat; B.logAdd(p, ch[p], now); }
        const of = a => ids.filter(p => ch[p].act === a); T.say([verb(of('stir'), 'stirs', 'stir'), verb(of('add'), 'adds a herb', 'add a herb'), verb(of('settle'), 'settles', 'settle')].filter(Boolean).join(' · ') || 'Nobody moves');
        await b.wait(2350); await T.playCasts(b, b.all('cast').filter(x => x.when !== 'tweak'));
      },
      async roll(T, b, B) {
        const e = b.find('roll'); if (!e || !B) return; const me = T.v.me, R = e.rolls || {}, ch = e.choices || {}, st = (b.ch && b.ch.data && b.ch.data.state) || {}; T.ctlEl.innerHTML = ''; B.mode('look'); B.round(e.round);
        B.prime(e.heat, st); for (const p in ch) B.show(p, ch[p], e.heat[p], false); B.log(ch, null, e.heat, null); B.pegs(e.heat, st);
        const ids = T.order().map(p => p.id).filter(p => R[p] && B.seat[p]);
        if (!ids.length) { T.say('Nobody stirs: the pots simmer on'); await b.wait(1500); return; }
        T.say(ids.length === 1 ? T.name(ids[0]) + (isMe(ids[0]) ? ' stir' : ' stirs') + ': one die into the pot' : 'One die for every ladle'); await b.wait(250); snd('whoosh', { vol: .3 });
        await T.roll(ids.map((p, i) => ({ el: B.seat[p].pot.dieEl, face: R[p].dice[0], color: T.dieColor(p), main: isMe(p), delay: (isMe(p) ? 0 : 140) + i * 70 })), { duration: 1750 });
        const over = []; for (const p of ids) { const po = B.seat[p].pot, tot = e.heat[p] + rollOf(R[p]); po.setDie(R[p].dice[0]); po.proj(tot); if (tot > TOP()) over.push(p); } B.log(ch, R, e.heat, null); b.hurry();
        if (R[me]) { const f = R[me].dice[0], tot = e.heat[me] + rollOf(R[me]); T.say(tot > TOP() ? 'A ' + f + ': that makes ' + tot + '. It is about to boil over!' : tot === TOP() ? 'A ' + f + ': a perfect ' + tot + ', if nobody meddles' : 'A ' + f + ': that makes ' + tot); if (tot > TOP()) { snd('fail', { vol: .6 }); buzz(H.thud); } else if (tot === TOP()) { snd('success', { vol: .6 }); buzz(H.double); } else snd('point', { vol: .5 }); }
        else T.say(over.length ? join(over.map(nm)) + (over.length > 1 ? ' are' : ' is') + ' about to boil over' : 'The dice are in. Will the brews hold?');
        if (b.events.some(x => x.t === 'fizzle' || x.t === 'surge')) await T.playLuck(b, B); await b.wait(3900);
      },
      async score(T, b, B) {
        const e = b.find('cauldron'); if (!e || !B) return; const me = T.v.me, R = e.rolls || {}, top = TOP(); T.ctlEl.innerHTML = ''; B.mode('look');
        const h0 = {}, s0 = {}; for (const p in e.heat) { h0[p] = Math.max(0, e.heat[p] - rollOf(R[p])); s0[p] = e.boiled.includes(p) ? 'in' : e.state[p]; } B.prime(h0, s0);
        /* last-moment magic: a hex here adds heat, so it is told in heat and not as the usual minus */
        const hx = b.all('hex'), rest = b.events.filter(x => x.t !== 'hex'), b2 = Object.assign(Object.create(b), { events: rest, all: t => rest.filter(x => x.t === t), find: t => rest.find(x => x.t === t) });
        const busy = b.events.some(x => ['spark-reroll', 'cast', 'hex', 'hex-fail', 'fizzle', 'surge'].includes(x.t)), tw = T.playTweaks(b2, B).catch(() => {});
        for (const x of hx) { const s = B.seat[x.target]; if (!s) continue; const c = at(s.pot.el); Art.fx.smoke(c.x, c.y, { color: '#8b4fc4', count: 10 }); snd('hex', { vol: isMe(x.target) ? 1 : .6 }); if (isMe(x.target)) buzz(H.thud); }
        const re = []; for (const p in R) { const s = B.seat[p]; if (!s) continue; if (s.pot.dieEl.face == null) s.pot.setDie(R[p].dice[0]); else if (s.pot.dieEl.face !== R[p].dice[0]) re.push({ el: s.pot.dieEl, face: R[p].dice[0], color: T.dieColor(p), main: isMe(p) }); }
        if (re.length) { await b.sleep(250); await Promise.race([T.roll(re, { duration: 900 }), b.sleep(1400)]); } else if (busy) await Promise.race([tw, b.sleep(1000)]);
        T.say(Object.keys(R).length ? 'In they go…' : 'The pots simmer on'); await b.wait(re.length ? 1400 : busy ? 1150 : 450);
        const ids = T.order().map(p => p.id).filter(p => B.seat[p] && e.heat[p] != null), was = {}; let moved = false;
        for (const p of ids) { const po = B.seat[p].pot, r = R[p], nw = e.heat[p]; was[p] = po.heat; po.noGhost(); po.el.classList.remove('cu-pj', 'cu-rk', 'cu-p20'); po.sub(); if (r) { po.setDie(r.dice[0]); po.sink(); po.act(null); }
          const d = nw - (was[p] + (r ? sum(r.dice) : 0)); if (d) T.float(po.el, (d > 0 ? '+' : '−') + Math.abs(d) + ' heat', e.boiled.includes(p) ? 'bad' : d > 0 ? 'gold' : 'verd'); if (nw !== po.heat) { po.set(nw, true); moved = true; } else po.num(nw); }
        if (moved) { snd('brew', { vol: .6 }); snd('plop', { vol: .5, pitch: .8 }); } B.pegs(e.heat, s0); await b.sleep(moved ? 720 : 150);
        const perf = [], out = e.boiled.filter(p => B.seat[p]);
        for (const p of ids) { const po = B.seat[p].pot, c = at(po.el);
          if (e.boiled.includes(p)) { po.state('boiled'); po.stamp(isMe(p) ? 'Boiled over' : 'Boiled!', 'cu-ho'); again(po.el, 'cu-shk'); Art.fx.smoke(c.x, c.y - 20, { color: '#9fb56a', count: isMe(p) ? 18 : 9 }); }
          else { if (e.state[p] !== po.el.dataset.s) po.state(e.state[p]); if (e.heat[p] === top && was[p] !== top) { perf.push(p); po.stamp(isMe(p) ? 'Perfect ' + top : 'Perfect!', 'cu-go'); Art.fx.burst(c.x, c.y, { color: '#ffd76a', radius: isMe(p) ? 130 : 70, count: isMe(p) ? 26 : 12 }); } } }
        if (out.length) { snd('fizzle', { vol: .8 }); snd('kazoo', { vol: out.includes(me) ? .8 : .45 }); if (out.includes(me)) { buzz([60, 40, 60, 40, 160]); const bn = T.banner('Boiled over!', e.heat[me] + ' is past the brim', 'bad', 1500); if (bn) bn.style.top = window.innerHeight <= 500 ? '2%' : '70%'; } } if (perf.length) { snd(perf.includes(me) ? 'success' : 'gild', { vol: .7 }); if (perf.includes(me)) buzz(H.surge); }
        B.pegs(e.heat, e.state); if (B.last) B.log(B.last, R, h0, e); else if (Object.keys(R).length) B.log(Object.fromEntries(Object.keys(R).map(p => [p, { act: 'stir' }])), R, h0, e);
        const live = ids.filter(p => e.state[p] === 'in').length, rivals = out.filter(p => !isMe(p)), over = !live || e.round >= ROUNDS(), ok = ids.filter(p => e.state[p] !== 'boiled'), best = ok.length ? Math.max(...ok.map(p => e.heat[p])) : null;
        if (over) for (const p of ok) if (e.heat[p] === best) B.seat[p].pot.el.classList.add('cu-win');
        T.say(out.includes(me) ? 'You boil over at ' + e.heat[me] + '!' : perf.includes(me) ? 'A perfect ' + top + '. Hands off the ladle!' : rivals.length ? join(rivals.map(nm)) + (rivals.length > 1 ? ' boil over!' : ' boils over!') : perf.length ? join(perf.map(nm)) + (perf.length > 1 ? ' brew' : ' brews') + ' a perfect ' + top : over ? (best == null ? 'Every pot has boiled over' : 'The fires die down: the best brew stands at ' + best) : R[me] ? 'You stand at ' + e.heat[me] : moved ? 'The brews thicken' : 'Nothing stirs');
        b.hurry(); await b.wait(3900);
      }
    },
    demo(el, T) {
      return T.loop(el, async s => {
        const cap = h('b.dm-c'), mk = (col, hh) => { const c = Art.playerColor(col), p = pot({ die: 26, color: 'p' + col }); vars(p.el, { '--pc': c.c, '--pd': c.d, '--pl': c.l }); p.set(hh); return p; };
        const a = mk(3, 17), m = mk(1, 12), z = mk(0, 19); el.append(h('div.dm.cu-dm', null, a.el, m.el, z.el), cap); cap.textContent = 'Every brew climbs towards 20'; await s(2300);
        m.act('add', 'emberroot'); cap.textContent = 'Add a herb for its exact heat'; await s(1300); m.act('add', 'emberroot', true); m.set(17, true); cap.innerHTML = 'Emberroot: exactly <u>+5</u>'; await s(1900);
        a.act('stir'); cap.textContent = 'Or stir, and roll one more die'; await s(1700); a.setDie(4); a.proj(21); cap.textContent = 'A 4 on top of 17…'; await s(1500);
        a.act(null); a.sink(); a.noGhost(); a.set(21); a.state('boiled'); again(a.el, 'cu-shk'); cap.innerHTML = 'Past the brim: <u>boiled over</u>'; await s(2300);
        z.state('settled'); cap.textContent = 'Or settle: the lid goes on'; await s(1700); z.el.classList.add('cu-win'); cap.innerHTML = 'The best brew still standing wins: <u>19</u>'; await s(2500);
      });
    }
  });

  /* ================================================================== CHOOSING
     Three tools on the bench. Each already says what it would do; tapping one shows it on the pot itself. */
  function brew(T, c, v, B) {
    const f = c.fields[0], S = T.sel, me = v.me, po = B.seat[me].pot, d = v.ch.data, top = f.target, H0 = f.heat, add = f.options.find(o => o.v === 'add') || {}, used = !!add.disabled, ings = used ? [] : add.ings || [], boil = clamp(H0 + 6 - top, 0, 6);
    const riv = T.rivals().map(p => p.id).filter(p => d.state[p] !== 'boiled'), best = riv.length ? Math.max(...riv.map(p => d.heat[p])) : null, lead = riv.filter(p => d.heat[p] === best);
    const done = lead.length === 1 && d.state[lead[0]] === 'settled', tie = H0 === best && done ? Math.sign((d.acts[lead[0]] || 0) - (d.acts[me] || 0)) : null;   // a tie goes to whoever stirred and added less
    const rank = best == null ? 'Nobody left to beat' : H0 > best ? 'In the lead, for now' : H0 === best ? (tie == null ? 'Level with ' + (lead.length > 1 ? lead.length + ' others' : nm(lead[0])) : tie > 0 ? 'Wins the tie with ' + nm(lead[0]) : tie < 0 ? nm(lead[0]) + ' wins the tie' : 'A dead heat with ' + nm(lead[0])) : (lead.length > 1 ? lead.length + ' brews stand at ' : nm(lead[0]) + ' has ') + best;
    let dead = false; const locked = () => !!(T.ctl && T.ctl.locked);
    const pick = (a, ing) => { if (dead || locked()) return; if (a === 'add' && !ing) { if (ings.length !== 1) return; ing = ings[0].v; } if (S.act === a && (a !== 'add' || S.ing === ing)) return; S.act = a; if (a === 'add') S.ing = ing; else delete S.ing; snd(a === 'stir' ? 'bubble' : a === 'add' ? 'plop' : 'bonk', { vol: .6, pitch: a === 'settle' ? .9 : 1 }); buzz(8); paint(true); T.changed(); };
    const stir = h('button.cu-t', { 'data-pick': 1, 'data-a': 'stir', onclick: () => pick('stir') }, h('span.cu-th', null, h('span.cu-ti', { html: LADLE }), h('b.cu-tt', null, 'Stir')), h('span.cu-tk.cu-fs', null, [1, 2, 3, 4, 5, 6].map(n => face(n, H0 + n > top ? 'cu-ho' : H0 + n === top ? 'cu-go' : ''))), h('span.cu-tx', null, boil === 0 ? 'No face boils over' : boil === 6 ? 'Every face boils over' : boil + ' in 6 boil over'));
    const herbs = ings.map(x => h('button.cu-hb' + (H0 + x.heat > top ? '.cu-ho' : H0 + x.heat === top ? '.cu-go' : ''), { 'data-pick': 1, 'data-v': x.v, 'aria-label': 'Add ' + ING(x.v).name + ', plus ' + x.heat, onclick: e => { e.stopPropagation(); pick('add', x.v); } }, T.token('ingredient', x.v, 38), h('b', null, '+' + x.heat)));
    const addEl = h('div.cu-t' + (ings.length ? '' : '.nope'), { 'data-a': 'add', onclick: () => pick('add') }, h('span.cu-th', null, h('span.cu-ti', { html: Art.icon('leaf', 24) }), h('b.cu-tt', null, 'Add')), ings.length ? h('span.cu-tk.cu-hs', { 'data-k': ings.length }, herbs) : null, h('span.cu-tx', null, used ? 'Herb already in' : ings.length ? 'Once only' : 'No herbs to add'));
    const lid = h('button.cu-t', { 'data-pick': 1, 'data-a': 'settle', onclick: () => pick('settle') }, h('span.cu-th', null, h('span.cu-ti', { html: LID }), h('b.cu-tt', null, 'Settle')), h('b.cu-tk.cu-tn', null, String(H0)), h('span.cu-tx', null, rank));
    B.tl.replaceChildren(stir, addEl, lid); B.mode('pick'); if (S.act === 'add' && !ings.some(x => x.v === S.ing)) { delete S.act; delete S.ing; }
    function paint(tap) {
      const a = S.act, hh = a === 'add' ? ING(S.ing).heat : 0; $$('.cu-t', B.tl).forEach(x => x.classList.toggle('on', x.dataset.a === a)); $$('.cu-hb', B.tl).forEach(x => x.classList.toggle('on', a === 'add' && x.dataset.v === S.ing));
      po.act(a === 'settle' ? null : a, S.ing); po.lid(a === 'settle' ? (locked() ? 'on' : 'hover') : '');
      if (a === 'stir') { po.ghost(H0, H0 + 6); po.sub('+1 to +6'); T.say(boil === 0 ? 'Stir: one more die, and no face can boil you over' : boil === 6 ? 'Stir: every face of the die boils you over' : 'Stir: ' + boil + ' of the 6 faces boil you over' + (H0 + 6 >= top && H0 < top ? ', a ' + (top - H0) + ' is perfect' : '')); }
      else if (a === 'add') { po.ghost(H0, H0 + hh); po.sub('+' + hh + ' makes ' + (H0 + hh)); T.say(H0 + hh > top ? ING(S.ing).name + ' makes ' + (H0 + hh) + ': that boils over' : H0 + hh === top ? ING(S.ing).name + ': exactly +' + hh + ', a perfect ' + top : ING(S.ing).name + ': exactly +' + hh + ', to ' + (H0 + hh)); if (tap) pop($('.cu-tag', po.el), 1.25); }
      else if (a === 'settle') { po.noGhost(); po.sub('settle here'); T.say(H0 === best ? 'Settle at ' + H0 + ': a tie goes to whoever stirred and added less' : 'Settle at ' + H0 + ': the lid goes on, and it stays on'); }
      else { po.noGhost(); po.sub(); T.say((v.ch.round >= ROUNDS() ? 'Last round' : 'Round ' + v.ch.round + ' of ' + ROUNDS()) + ': ladle, herb or lid?'); }
    }
    paint(); if (v.ch.round === 1 && !B.kindled && !c.done && T.now() < c.opensAt + 2500) B.kindle(d.heat); B.kindled = true;
    return { valid: () => S.act === 'stir' || S.act === 'settle' || (S.act === 'add' && !!S.ing), value: () => (S.act === 'add' ? { act: 'add', ing: S.ing } : { act: S.act }),
      label: () => (S.act === 'stir' ? 'Stir the pot' : S.act === 'add' ? 'Add ' + ING(S.ing).name : S.act === 'settle' ? 'Settle at ' + H0 : 'Ladle, herb or lid?'), sub: () => (S.act === 'stir' ? (boil ? boil + ' in 6 boils over' : 'no face boils over') : S.act === 'add' ? 'exactly ' + (H0 + ING(S.ing).heat) : S.act === 'settle' ? 'the lid stays on' : ''),
      hint: 'Tap the ladle, a herb or the lid', onLock() { B.el.classList.add('locked'); if (S.act === 'settle') po.lid('on'); }, onUnlock() { B.el.classList.remove('locked'); paint(); },
      destroy() { dead = true; B.el.classList.remove('locked'); $$('[data-pick]', B.tl).forEach(x => x.removeAttribute('data-pick')); } };
  }
})();
