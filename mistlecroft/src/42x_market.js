/* MISTLECROFT — Midnight Market (CHALLENGES builder). A row of lantern-lit stalls, one per Lot: tap a stall and a Moonbeam
   leaves your purse for its counter. The purse is five lanterns over five pairs of Moonbeams, so you always see what stays
   lit. At the reveal every bid rises as a stack of coins under the awning, and the tallest is sold. Styles: src/42x_market.css. */
(function () {
  'use strict';
  if (!UI.Table || !UI.registerChallenge || !UI.ChKit) return;
  const T = UI.Table, C = T.C, K = T.K, H = T.H, vars = Art.vars, isMe = T.isMe, P = T.P, snd = T.snd, buzz = T.buzz, icon = T.icon, anim = T.anim;
  const { keepIt, node, locker, second, token, cols, pop, again, at, lastEv, later, k, sum, uid, ic, nm, clone } = UI.ChKit;
  const plural = T.plural, join = T.join;

  /* ------------------------------------------------------------------ the Lots: awning colours, short words, drawings */
  const LN = () => C.LOT_N || {};
  /* the numbers of this game: the host may have changed them for tonight */
  const kk = (key, d) => { try { const o = T.st && T.st.g && T.st.g.kkey ? JSON.parse(T.st.g.kkey) : null; if (o && o[key] != null) return o[key]; } catch (e) {} return k(key, d); };
  const budget = () => kk('MARKET_BUDGET', 10), per = () => Math.max(1, kk('MARKET_GLOW_DIV', 2));
  const glowOf = kept => Math.ceil(Math.max(0, kept) / per());
  const WIN_ALL = 'Glow if you win them all';
  const lotName = id => (C.lots[id] || {}).name || String(id);
  const LOT = {
    tome: { hue: ['#ee6f62', '#5c2a52'], say: n => 'Pick 1 of ' + n.tomeSee + ' spells, already gilded' },
    crate: { hue: ['#a98bf0', '#3b2a7a'], say: n => plural(n.crate, 'potion') + ', at random' },
    jar: { hue: ['#ffd84a', '#8a4f0e'], say: n => plural(n.jar, 'Spark') },
    herbs: { hue: ['#9bd45c', '#1f5a44'], say: n => n.herbs + ' herbs that you choose' },
    tutor: { hue: ['#ff9ec4', '#7c1f36'], say: n => 'Gild up to ' + n.tutorGild + ' of your spells' },
    treats: { hue: ['#52cfd6', '#1d5a50'], say: n => '+' + n.treatsBond + ' Bond for the creature' },
    oil: { hue: ['#ff9a3d', '#8a3210'], say: n => n.oil + ' Glow, on the spot' },
    key: { hue: ['#86a8ff', '#27336e'], say: n => plural(n.keyUses, 'Passage use') + ' and ' + plural(n.keySparks, 'Spark') },
    sealed: { hue: ['#cdb38a', '#4a3a2a'], say: n => 'Roll for herbs, a potion, a gold spell or ' + n.sealedGlow + ' Glow', more: n => 'Sealed Crate, on two dice: 2–\u20605 herbs · 6–\u20608 a potion · 9–\u206011 a gold spell · 12 is ' + n.sealedGlow + ' Glow' }
  };
  const lot = id => LOT[id] || LOT.sealed;
  /** the whole rule of a Lot in one line, for the line above the board */
  const full = id => { const m = lot(id); if (m.more) return m.more(LN()); const t = String((C.lots[id] || {}).text || '').replace(/\.$/, ''); return lotName(id) + ': ' + (t.charAt(0).toLowerCase() + t.slice(1)).replace(/\bingredients\b/g, 'herbs'); };
  const INK = '#1b1430', G = (d, o) => `<g stroke="${INK}" stroke-width="${o || 1.8}" stroke-linejoin="round" stroke-linecap="round">${d}</g>`;
  const ART = {
    tome: G('<path d="M13 15h33a6 6 0 0 1 6 6v36H19a6 6 0 0 1-6-6Z" fill="#6d3d10"/><path d="M17 51h35v6H19a3 3 0 0 1-2-6Z" fill="#f6ead2"/><path d="M13 13a6 6 0 0 1 6-6h31v43H19a6 6 0 0 0-6 6Z" fill="#e0a93a"/>') + '<path d="M20.500 8v41" stroke="#8f6620" stroke-width="3.400"/><path d="M26 12.500h19M26 44.500h19" stroke="#fff0bd" stroke-width="1.500" stroke-linecap="round" opacity=".8"/><path d="M35.500 17.500l2.700 6.300 6.800.6-5.200 4.400 1.600 6.700-5.900-3.600-5.900 3.600 1.600-6.700-5.200-4.400 6.800-.6Z" fill="#fff3c8" stroke="#7c5719" stroke-width="1.300" stroke-linejoin="round"/><path d="M44 51.500v3M39 51.500v3" stroke="#c9b07a" stroke-width="1.200"/>',
    crate: G('<rect x="15.500" y="7.500" width="5" height="6" rx="1.500" fill="#e8d3a2"/><rect x="29.500" y="2.500" width="5" height="6" rx="1.500" fill="#e8d3a2"/><rect x="43.500" y="8.500" width="5" height="6" rx="1.500" fill="#e8d3a2"/><path d="M15 12h6v6c0 3 5 4 5 9v6H10v-6c0-5 5-6 5-9Z" fill="#b06be0"/><path d="M29 7h6v7c0 3 5 4 5 9v10H24V23c0-5 5-6 5-9Z" fill="#5fd0b6"/><path d="M43 13h6v5c0 3 5 4 5 9v6H38v-6c0-5 5-6 5-9Z" fill="#ff9d5c"/><path d="M6 29h52l-3 28H9Z" fill="#9a6b3c"/>') + '<path d="M7.500 38.500h49M8.500 48h47M23 29l1 28M41 29l-1 28" stroke="' + INK + '" stroke-width="1.400"/><path d="M11 33.500h8M27 33.500h10M45 33.500h8" stroke="#d2a877" stroke-width="2" stroke-linecap="round"/><path d="M13.500 26c0-2 1.200-3.200 2.500-4.200M27.500 22c0-2 1.200-3.200 2.500-4.200M41.500 26c0-2 1.200-3.200 2.500-4.200" stroke="#fff" stroke-width="1.600" stroke-linecap="round" opacity=".6" fill="none"/>',
    jar: G('<path d="M21 15h22v5c7 3 10 9 10 17 0 12-7 20-21 20S11 49 11 37c0-8 3-14 10-17Z" fill="#273560"/><rect x="18" y="7" width="28" height="9" rx="3" fill="#c99a63"/>') + '<path d="M32 24l2.500 6.500L41 33l-6.500 2.500L32 42l-2.500-6.500L23 33l6.500-2.500Z" fill="#ffe38a"/><path d="M21.500 40l1.300 3.200 3.200 1.300-3.200 1.300-1.300 3.200-1.300-3.200-3.200-1.300 3.200-1.300Z" fill="#fff4d6"/><path d="M43 40l1.300 3.200 3.200 1.300-3.200 1.300-1.300 3.200-1.300-3.200-3.200-1.300 3.200-1.300Z" fill="#ffd27a"/><path d="M16.500 32c1-4.500 3-7 5.500-8.500" stroke="#cfe0ff" stroke-width="2.200" fill="none" stroke-linecap="round" opacity=".75"/><path d="M22 11.500h20" stroke="#f0d3a4" stroke-width="1.600" stroke-linecap="round"/>',
    herbs: G('<path d="M31 41C20 35 13 24 16 9c10 4 16 13 15 26Z" fill="#3f9a6c"/><path d="M33 41c11-6 18-17 15-32-10 4-16 13-15 26Z" fill="#6cc493"/><path d="M32 43c-5-12-4-27 0-38 4 11 5 26 0 38Z" fill="#a9e0b4"/><path d="M27 42h10l4 16H23Z" fill="#5f8a55"/><rect x="23" y="40" width="18" height="6.500" rx="2.500" fill="#e8c264"/>') + '<path d="M32 11v27M22 17c3 5 6 10 8 17M42 17c-3 5-6 10-8 17" stroke="' + INK + '" stroke-width="1" opacity=".45" fill="none"/>',
    tutor: G('<rect x="13" y="5" width="38" height="7.500" rx="3" fill="#c99a63"/><rect x="13" y="51.500" width="38" height="7.500" rx="3" fill="#c99a63"/><path d="M18 12.500h28c0 11-9 14-11 19.500 2 5.500 11 8.500 11 19.500H18c0-11 9-14 11-19.500-2-5.500-11-8.500-11-19.500Z" fill="#273560"/>') + '<path d="M23 18.500h18c-1.500 5.500-7 7.500-9 11.500-2-4-7.500-6-9-11.500Z" fill="#ffd27a"/><path d="M21.500 51.500c1-6 6-9.500 10.500-9.500s9.500 3.500 10.500 9.500Z" fill="#ffb347"/><path d="M32 31v10" stroke="#ffd27a" stroke-width="1.800" stroke-dasharray="1.500 2.500" stroke-linecap="round"/><path d="M21 16c0 5 2 8 4 10" stroke="#cfe0ff" stroke-width="1.800" fill="none" stroke-linecap="round" opacity=".6"/>',
    treats: G('<path d="M13 23l6-9 6.500 5.500L32 12l6.500 7.500L45 14l6 9-4 34H17Z" fill="#4fae99"/><path d="M13 23h38" fill="none"/>') + '<ellipse cx="32" cy="43.500" rx="6.500" ry="5.500" fill="#f6ead2"/><circle cx="23.500" cy="35.500" r="3.100" fill="#f6ead2"/><circle cx="29.300" cy="31.500" r="3.100" fill="#f6ead2"/><circle cx="35.700" cy="31.500" r="3.100" fill="#f6ead2"/><circle cx="41" cy="35.500" r="3.100" fill="#f6ead2"/><path d="M18.500 27l1.500 24" stroke="#c4f5e9" stroke-width="2" stroke-linecap="round" opacity=".5"/>',
    oil: G('<path d="M26 10h12v8l9 10v24a5 5 0 0 1-5 5H22a5 5 0 0 1-5-5V28l9-10Z" fill="#d9822b"/><rect x="23.500" y="4.500" width="17" height="7" rx="2.500" fill="#7c5719"/><path d="M21.500 32.500h21v18h-21Z" fill="#fff0d0"/>') + '<path d="M32 35c4 4 6 6.800 6 9.800a6 6 0 0 1-12 0c0-2 1-3.600 2.500-5.100.4 1.900 1.300 2.900 2.400 2.900-.5-2.800 0-5.100 1.100-7.600Z" fill="#ff8a3c"/><path d="M32 42.500c1.500 1.500 2.300 2.600 2.300 3.800a2.300 2.300 0 0 1-4.600 0c0-1 .6-1.900 2.300-3.800Z" fill="#ffe38a"/><path d="M21 29l5-6" stroke="#ffd9a8" stroke-width="2" stroke-linecap="round" opacity=".7"/>',
    key: G('<path d="M29.500 31h5v26h-5Z" fill="#c9d6f2"/><path d="M34.500 43h9v4.500h-4.500v3h4.500V55h-9Z" fill="#c9d6f2"/><path d="M33 5a14 14 0 1 0 12.500 20.500A11 11 0 1 1 33 5Z" fill="#dfe8ff"/>') + '<path d="M26 12c-3 4-3 9 0 13" stroke="#fff" stroke-width="1.800" fill="none" stroke-linecap="round" opacity=".8"/><path d="M45 9l.9 2.300 2.300.9-2.300.9L45 15.400l-.9-2.300-2.300-.9 2.300-.9Z" fill="#ffe38a"/>',
    sealed: G('<path d="M8 21h48v36H8Z" fill="#7d5a3a"/><path d="M5 13h54v9H5Z" fill="#9a6b3c"/>') + '<path d="M8 33h48M8 45h48" stroke="' + INK + '" stroke-width="1.200" opacity=".55"/><path d="M32 13v44M5 17.500h54" stroke="#e8d3a2" stroke-width="3"/><circle cx="32" cy="37" r="10" fill="#8e1f2c" stroke="' + INK + '" stroke-width="1.700"/><path d="M28.800 34.600a3.300 3.300 0 1 1 5 2.800c-1.300.8-1.800 1.400-1.800 2.900" stroke="#ffd9c9" stroke-width="2.200" fill="none" stroke-linecap="round"/><circle cx="32" cy="43.600" r="1.400" fill="#ffd9c9"/>'
  };
  const art = id => `<svg viewBox="0 0 64 64" aria-hidden="true">${ART[id] || ART.sealed}</svg>`;
  const LAMP = '<svg class="mk-lsv" viewBox="0 0 24 32" aria-hidden="true"><path d="M9 4a3 3 0 0 1 6 0" fill="none" stroke="#c9973a" stroke-width="1.600"/><path d="M6.500 5.500h11l2.500 4.500H4Z" fill="#c9973a" stroke="#1b1430" stroke-width="1.200" stroke-linejoin="round"/><path class="mk-lg" d="M5 10h14v14.500a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3Z" stroke="#1b1430" stroke-width="1.200"/><path class="mk-lf" d="M12 12.500c2.800 3.200 4 5.300 4 7.400a4 4 0 0 1-8 0c0-1.500.6-2.600 1.700-3.700.3 1.400.9 2.100 1.600 2.100-.3-2.100 0-3.800.7-5.800Z"/><path d="M7 29h10" stroke="#c9973a" stroke-width="2.400" stroke-linecap="round"/></svg>';
  /** what spells have added to or taken from everybody's kept Moonbeams tonight, from the log: { pid: n }. The awards count them, the sale does not */
  const magic = () => {
    const L = (Net.state && Net.state.log) || [], o = {}; let i = L.length - 1; while (i >= 0 && L[i].t !== 'market-bids') i--;
    for (i++; i > 0 && i < L.length; i++) { const e = L[i]; if (e.t === 'awards') break; if (e.t === 'hex') o[e.target] = (o[e.target] || 0) - e.n;
      else if (e.t === 'cast' && e.when === 'tweak' && e.fx === 'bonus') { const s = C.spells[e.id], x = e.kind === 'spell' && s ? (e.gold ? s.gold : s.base).n : e.kind === 'potion' ? ((C.potions[e.id] || {}).p || {}).n : kk('TOAD_YOUNG_BONUS', 1); o[e.p] = (o[e.p] || 0) + (x || 0); } }
    return o;
  };
  const counted = kept => { const m = magic(), o = {}; for (const p in kept || {}) o[p] = clamp(kept[p] + (m[p] || 0), 0, budget()); return o; };
  const bidsOf = o => { const out = {}; for (const p in o || {}) { const x = o[p]; out[p] = (Array.isArray(x) ? x : (x && x.bids) || []).slice(); } return out; };
  const small = () => window.innerHeight < 700 || window.innerWidth < 380;

  /* ------------------------------------------------------------------ the board */
  function mount(T, v) {
    const lots = (((v.ch || {}).data || {}).lots || []).slice(), L = lots.length, me = v.me, all = T.order().map(p => p.id), riv = all.filter(p => p !== me), bud = budget(), nl = glowOf(bud);
    const el = vars(h('div.mk', { 'data-n': riv.length, 'data-l': L, 'data-s': 'bid' }), { '--l': L === 4 ? 2 : L || 1 }), seat = {};
    const tiny = small() || L === 4; let onTap = null; const tap = (i, d, ev) => { if (ev) ev.stopPropagation(); if (onTap) onTap(i, d); };

    const rivEl = h('div.mk-riv', null, riv.map(p => { const s = seat[p] = { lk: h('span.mk-lk'), k: h('b', null, String(bud)), g: h('u') }; s.el = vars(h('div.mk-r', { 'data-at': p }, h('span.mk-ra', null, T.avatar(p, 34), s.lk), h('span.mk-rn', null, h('b', null, nm(p)), h('span.mk-rk', null, h('i.mk-coin'), s.k, s.g))), cols(p)); return s.el; }));
    const booth = lots.map((id, i) => {
      const m = lot(id), o = { id, i, col: {}, top: [], max: 0 };
      o.sk = h('div.mk-sk'); o.n = h('b.mk-n', null, '0'); o.say = h('span.mk-ps'); o.stamp = h('div.mk-sold'); o.tx = h('span.mk-tx', null, m.say(LN()));
      o.dn = h('button.mk-sb.mk-dn', { 'aria-label': 'Take a Moonbeam back from the ' + lotName(id), html: Art.icon('minus', 20), onclick: ev => tap(i, -1, ev) });
      o.up = h('button.mk-sb.mk-up', { 'aria-label': 'One more Moonbeam on the ' + lotName(id), html: Art.icon('plus', 20), onclick: ev => tap(i, 1, ev) });
      o.el = vars(h('div.mk-b', { 'data-i': i, 'data-lot': id, role: 'button', tabindex: 0, 'aria-label': lotName(id) + '. ' + (C.lots[id] || {}).text + ' Tap to bid one more Moonbeam.', onclick: () => tap(i, 1) },
        h('div.mk-aw', null, h('i.mk-lamp')), h('div.mk-hd', null, h('span.mk-it', { html: art(id) }), h('div.mk-tt', null, h('b.mk-nm', null, lotName(id)), o.tx), o.stamp), o.sk, h('div.mk-pq', null, o.dn, o.n, o.up, o.say)), { '--a1': m.hue[0], '--a2': m.hue[1] });
      o.el.addEventListener('keydown', ev => { if (ev.target === o.el && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); tap(i, 1); } });
      return o;
    });
    const pu = { lan: [], slot: [] }, tray = h('div.mk-tr');
    for (let i = 0; i < nl; i++) { const pair = h('span.mk-pr'); for (let j = 0; j < per() && pu.slot.length < bud; j++) { const s = h('i.mk-m.in'); pu.slot.push(s); pair.appendChild(s); } const l = h('span.mk-ln.on', null, node(LAMP), pair); pu.lan.push(l); tray.appendChild(l); }
    pu.big = h('b.mk-g'); pu.unit = h('span.mk-gu', null, 'Glow'); pu.t1 = h('b'); pu.t2 = h('span');
    pu.el = vars(h('div.mk-me', { 'data-at': me }, h('div.mk-mr', null, tray, h('div.mk-gb', null, pu.big, pu.unit)), h('p.mk-tl', null, pu.t1, pu.t2)), cols(me));
    el.append(rivEl, h('div.mk-st', null, booth.map(b => b.el)), pu.el);

    /* a bidder's stack at a stall: avatar and number (or a roll-off die) on top, the coins below */
    const col = (b, p) => {
      let c = b.col[p]; if (c) return c; c = b.col[p] = { n: 0, coins: [], die: null }; c.num = h('b.mk-cn'); c.st = h('span.mk-s'); c.top = h('span.mk-top', null, T.avatar(p, tiny ? 18 : 22), c.num);
      c.el = vars(h('div.mk-col' + (isMe(p) ? '.me' : ''), { 'data-p': p }, c.top, c.st), cols(p)); const ix = all.indexOf(p), nx = [...b.sk.children].find(x => all.indexOf(x.dataset.p) > ix); b.sk.insertBefore(c.el, nx || null); vars(b.sk, { '--nc': b.sk.children.length }); return c;
    };
    const set = (b, p, n, drop) => {
      const c = col(b, p); while (c.coins.length > n) c.coins.pop().remove();
      while (c.coins.length < n) { const x = vars(h('i.mk-c'), { '--k': c.coins.length }); c.st.appendChild(x); c.coins.push(x); if (drop) anim(x, [{ transform: 'translateY(-18px)', opacity: 0 }, { transform: 'translateY(2px)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 240, fill: 'none', delay: typeof drop === 'number' ? drop : 0 }); }
      c.n = n; c.num.textContent = n; vars(c.st, { '--n': n }); return c;
    };
    const unset = (b, p) => { const c = b.col[p]; if (c) { c.el.remove(); delete b.col[p]; vars(b.sk, { '--nc': Math.max(1, b.sk.children.length) }); } };
    /* the stacks that stay slide to their new place when others leave */
    const reflow = (b, fn) => { const was = {}; for (const p in b.col) was[p] = b.col[p].el.getBoundingClientRect().left; fn(); for (const p in b.col) { const d = was[p] - b.col[p].el.getBoundingClientRect().left; if (Math.abs(d) > 1) anim(b.col[p].el, [{ transform: `translateX(${d}px)` }, { transform: 'none' }], { duration: 360, fill: 'none' }); } };
    const fly = (from, to) => { if (T.calm() || !from || !to) return; const a = from.getBoundingClientRect(), z = to.getBoundingClientRect(), r = el.getBoundingClientRect(); if (!a.width || !z.width) return; const c = vars(h('i.mk-fly'), Object.assign({}, cols(me))); c.style.left = (a.left - r.left + a.width / 2 - 9) + 'px'; c.style.top = (a.top - r.top + a.height / 2 - 9) + 'px'; el.appendChild(c); const dx = z.left + z.width / 2 - a.left - a.width / 2, dy = z.top + z.height / 2 - a.top - a.height / 2; anim(c, [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * .5}px,${dy * .5 - 34}px) scale(1.25)`, opacity: 1, offset: .5 }, { transform: `translate(${dx}px,${dy}px) scale(.9)`, opacity: .9 }], { duration: 300, easing: 'ease-in-out' }); setTimeout(() => c.remove(), 310); };

    const api = {
      el, seat, booth, lots, hidesRivals: true, popY: '36%', ro: {}, all: null, me, bud,
      on(f) { onTap = f; el.classList.toggle('live', !!f); booth.forEach(b => { for (const x of [b.el, b.dn]) { if (f) x.dataset.pick = '1'; else delete x.dataset.pick; } }); },
      stage(s) { el.dataset.s = s; },
      /** my own bids while I choose. i, d: the stall that just changed and by how much (a coin flies) */
      mine(bids, i, d) {
        const t = sum(bids);
        booth.forEach((b, j) => { const n = bids[j] || 0, c = set(b, me, n, j === i && d > 0 ? 190 : 0); b.n.textContent = n; b.el.classList.toggle('lit', n > 0); b.dn.disabled = !n; b.dn.classList.toggle('nope', !n); b.up.disabled = t >= bud; b.el.classList.toggle('nope', t >= bud); if (j === i && d) { const slot = pu.slot[clamp(bud - t - (d > 0 ? 0 : 1), 0, bud - 1)]; if (d > 0) fly(slot, c.st); else fly(c.st, slot); again(b.n, 'bump'); } });
      },
      /** the purse. out[i]: Moonbeams lying on stall i that may not come back. fin: the sale is over, they are gone */
      purse(out, fin) {
        const kept = bud - sum(out), where = []; out.forEach((n, i) => { for (let q = 0; q < n; q++) where.push(i); });
        pu.slot.forEach((s, x) => { const o = x >= kept; s.className = 'mk-m ' + (o ? fin ? 'gone' : 'out' : 'in'); if (o && !fin) vars(s, { '--a1': lot(lots[where[x - kept]]).hue[0] }); });
        pu.lan.forEach((l, x) => { l.className = 'mk-ln ' + (kept >= x * per() + 1 ? 'on' : fin ? 'off' : 'maybe'); });
        const g = String(glowOf(kept)); if (pu.big.textContent !== g) { pu.big.textContent = g; again(pu.big, 'bump'); } api.kept = kept;
      },
      text(a, b2, unit) { pu.t1.textContent = a || ''; pu.t2.textContent = b2 || ''; if (unit != null) pu.unit.textContent = unit; },
      purseEl: pu.el, lamps: pu.lan,
      /** everybody's bids as stacks; with n only the first n coins of each (the reveal counts them up) */
      bids(A, n, drop) { api.all = A; booth.forEach((b, i) => { for (const p of all) { const x = (A[p] || [])[i] || 0; if (x > 0) { const c = set(b, p, n == null ? x : Math.min(x, n), drop); c.el.classList.remove('peek'); c.el.classList.toggle('cnt', n == null || n >= x); } else unset(b, p); } }); },
      /** who is ahead at each stall */
      lead() {
        const A = api.all || {};
        booth.forEach((b, i) => { let mx = 0; for (const p of all) mx = Math.max(mx, (A[p] || [])[i] || 0); const top = mx ? all.filter(p => ((A[p] || [])[i] || 0) === mx) : []; b.top = top; b.max = mx;
          b.el.classList.toggle('none', !mx); b.el.classList.toggle('tied', top.length > 1); b.el.classList.toggle('lit', mx > 0); b.el.classList.remove('sold');
          for (const p in b.col) { const c = b.col[p].el; c.classList.toggle('lead', top.length === 1 && top[0] === p); c.classList.toggle('tie', top.length > 1 && top.includes(p)); c.classList.toggle('low', !top.includes(p)); }
          b.say.textContent = !mx ? 'No takers' : top.length > 1 ? 'Tied at ' + mx : isMe(top[0]) ? 'You lead' : nm(top[0]) + ' leads'; });
      },
      /** what I stand to pay now that the bids are open */
      stake(p) { const A = api.all || {}, mine = A[p || me] || []; return booth.map((b, i) => b.top.includes(p || me) ? mine[i] || 0 : 0); },
      /** roll-off dice on the tied stacks. faces false: blank dice, waiting for the tumble */
      dice(ro, faces) {
        api.ro = ro || {};
        for (const key in api.ro) { const b = booth[+key.slice(1)], r = api.ro[key]; if (!b || !r) continue; let hi = 0; for (const p of r.players) if (r.dice[p] != null) hi = Math.max(hi, r.dice[p]);
          for (const p of r.players) { const c = b.col[p]; if (!c) continue; if (!c.die) { c.die = T.die(null, { size: tiny ? 23 : 28, pid: p, yaw: .1 }); c.slot = h('span.mk-die', null, c.die); c.top.appendChild(c.slot); c.el.classList.add('dice'); }
            if (faces === false) continue; const f = r.dice[p]; if (c.die.face !== f) c.die.set(f == null ? null : f); c.el.classList.toggle('unk', f == null); c.el.classList.toggle('hi', f != null && f === hi); } }
      },
      /** the hammer falls on stall i. w: {p, bid} or null; now: no animation */
      sell(i, w, now) {
        const b = booth[i]; if (!b) return; b.sold = w || null; b.stamp.innerHTML = ''; b.el.classList.remove('tied', 'sold', 'none', 'mine');
        if (!w) { b.el.classList.add('none'); b.el.classList.remove('lit'); b.say.textContent = 'No takers'; reflow(b, () => { for (const p in b.col) unset(b, p); }); return; }
        b.el.classList.add('sold', 'lit'); b.el.classList.toggle('mine', isMe(w.p)); vars(b.el, { '--wc': T.color(w.p).c, '--wd': T.color(w.p).d }); b.stamp.append(h('b', null, 'Sold'), T.avatar(w.p, small() ? 24 : 28)); if (!now) again(b.stamp, 'hit');
        b.say.textContent = (isMe(w.p) ? 'You pay ' : nm(w.p) + ' pays ') + w.bid; const c = set(b, w.p, w.bid); c.el.classList.remove('lead', 'tie', 'low', 'peek'); c.el.classList.add('won', 'cnt');
        const gone = Object.keys(b.col).filter(p => p !== w.p); if (now || T.calm()) { gone.forEach(p => unset(b, p)); return; }
        gone.forEach(p => { b.col[p].el.classList.add('home'); }); setTimeout(() => { if (b.sold === w) reflow(b, () => gone.forEach(p => unset(b, p))); }, 430);
      },
      /** the purses after the sale: what everybody kept (magic counted) and the Glow it lights */
      keeps(kept) { for (const p of riv) { const s = seat[p]; if (!kept || kept[p] == null) { s.k.textContent = bud; s.g.textContent = ''; s.el.classList.remove('fin'); continue; } s.k.textContent = kept[p]; s.g.textContent = '+' + glowOf(kept[p]); s.el.classList.add('fin'); } },
      /** Second Look: a rival's bid sheet lies open on the stalls */
      peek(info) { for (const p in info || {}) { const x = info[p] && info[p].choice, bd = x && x.bids; if (!bd || !seat[p]) continue; booth.forEach((b, i) => { if (bd[i] > 0) set(b, p, bd[i], i * 60 + 1).el.classList.add('peek', 'cnt'); }); seat[p].el.classList.add('seen'); seat[p].k.textContent = bud - sum(bd); } },
      /** what was inside the Sealed Crate */
      crate(e, now) { const b = booth[lots.indexOf('sealed')]; if (!b || !e) return; const t = (e.dice || []).reduce((a, x) => a + x, 0), n = LN(), what = { ings: 'two herbs', potion: 'a potion', spell: 'a gold spell', glow: n.sealedGlow + ' Glow' }[e.got] || 'a surprise'; b.tx.textContent = (e.dice || []).join(' + ') + ' = ' + t + ': ' + what; b.tx.classList.add('open'); if (!now) pop(b.tx); },
      unseal() { for (const p in seat) { seat[p].lk.innerHTML = ''; seat[p].on = false; seat[p].el.classList.remove('sealed', 'seen'); } },
      reset() { api.all = null; api.ro = {}; el.classList.remove('locked', 'rolling', 'hush', 'mini'); booth.forEach(b => { for (const p in b.col) unset(b, p); b.top = []; b.max = 0; b.sold = null; b.stamp.innerHTML = ''; b.say.textContent = ''; b.el.classList.remove('lit', 'none', 'tied', 'sold', 'mine', 'nope'); if (b.tx.classList.contains('open')) { b.tx.classList.remove('open'); b.tx.textContent = lot(b.id).say(LN()); } }); for (const p in seat) seat[p].el.classList.remove('seen'); api.keeps(null); },
      /** the stalls with every bid open, as they stand before the hammer */
      open(A, ro) { api.stage('open'); api.bids(A); api.lead(); if (ro && Object.keys(ro).length) api.dice(ro); for (const p of riv) seat[p].k.textContent = bud - sum(api.stake(p)); const out = api.stake(), pay = sum(out), mine = sum(A[me] || []); api.purse(out); api.text(pay ? 'You stand to pay ' + pay : mine ? 'Outbid everywhere: all ' + bud + ' come home' : 'Your purse stayed shut', pay ? (mine > pay ? plural(mine - pay, 'Moonbeam') + ' outbid and on the way home' : booth.some(b => b.top.length > 1 && b.top.includes(me)) ? 'if the dice fall your way' : 'when the hammer falls') : 'Every two you keep light 1 Glow', booth.some(b => b.top.length > 1 && b.top.includes(me)) ? WIN_ALL : 'Glow'); },
      /** the stalls after the hammer. wins: [{lot, p, bid}] */
      sold(A, wins, kept) { api.stage('sold'); if (A) api.bids(A); const out = lots.map(() => 0); booth.forEach((b, i) => { const w = wins.find(x => x.lot === b.id) || null; api.sell(i, w, true); if (w && isMe(w.p)) out[i] = w.bid; }); api.finish(out, wins, kept); },
      finish(out, wins, kept) { const cn = counted(kept); api.purse(out, true); api.keeps(cn); const mine = wins.filter(w => isMe(w.p)), n = cn[me] == null ? api.kept : cn[me], g = glowOf(n); pu.big.textContent = g; api.text(api.kept + ' kept' + (n !== api.kept ? ', ' + n + ' after magic' : '') + ': +' + g + ' Glow', mine.length ? 'and ' + join(mine.map(w => 'the ' + lotName(w.lot))) : 'No Lot for you tonight', 'Glow'); },
      dieEl: (p, ref) => { const m = /^o:l(\d+)$/.exec(ref || ''), c = m && booth[+m[1]] && booth[+m[1]].col[p]; return (c && c.die) || null; },
      update(v2) { api.locks(v2); },
      sync(v2) {
        const ch = v2.ch; if (!ch || ch.id !== 'market') return; const d = ch.data || {}, st = v2.step, zero = lots.map(() => 0); api.reset();
        if (!ch.revealed) { const own = ((ch.choices || {})[me] || {}).bids || zero; api.stage('bid'); api.mine(own); api.purse(own); api.text('', '', sum(own) ? WIN_ALL : 'Glow'); }
        else { const A = bidsOf(ch.choices), won = d.won || {}, done = (st && st.type === 'loot') || Object.keys(won).length > 0;
          if (!done) api.open(A, ch.rolloffs);
          else { const wins = []; for (const p in won) for (const id of won[p]) wins.push({ lot: id, p, bid: (A[p] || [])[lots.indexOf(id)] || 0 }); const kept = {}; for (const p of all) kept[p] = bud - ((d.paid || {})[p] || 0); api.sold(A, wins, kept); el.classList.toggle('mini', !!(st && st.type === 'loot' && v2.choices)); } }
        api.locks(v2);
      },
      destroy() { onTap = null; }
    };
    api.locks = locker(seat); return api;
  }

  /* ------------------------------------------------------------------ choosing */
  function bid(T, c, v, B, look) {
    const f = c.fields[0], S = T.sel, L = f.lots.length, max = f.budget;
    if (!Array.isArray(S.bids) || S.bids.length !== L) S.bids = f.lots.map(() => 0);
    const total = () => sum(S.bids), locked = () => !!(T.ctl && T.ctl.locked);
    const paint = (i, d) => {
      const t = total(), g = glowOf(max - t), top = glowOf(max); B.mine(S.bids, i, d); B.purse(S.bids);
      if (!t) B.text('All ' + max + ' stay in your purse', 'Every ' + (per() === 2 ? 'two' : per()) + ' you keep light 1 Glow: ' + top + ' in all', 'Glow');
      else B.text('Win every bid: ' + g + ' Glow and the Lots', g < top ? 'A bid that loses flies home: up to ' + top + ' Glow' : 'This bid costs you no Glow at all', g < top ? WIN_ALL : 'Glow');
    };
    const act = (i, d) => {
      if (locked()) return; const t = total();
      if (d > 0 && t >= max) { T.say('Your purse is empty. Take a Moonbeam back first.'); again(B.purseEl, 'mk-no'); snd('error', { vol: .35 }); buzz(30); return; }
      if (d < 0 && !S.bids[i]) return; S.bids[i] += d; snd(d > 0 ? 'point' : 'tick', { vol: .55, pitch: 1 + S.bids[i] * .06 }); buzz(6); paint(i, d); T.say(full(f.lots[i].v)); T.changed();
    };
    B.stage('bid'); B.on(act); paint();
    T.say(look ? null : total() ? 'Tap a stall to bid more, or take Moonbeams back' : 'Tap a stall to lay a Moonbeam on its counter');
    return {
      valid: () => true, value: () => ({ bids: S.bids.slice() }), label: () => total() ? 'Seal my bids' : 'Bid nothing', sub: () => { const t = total(); return t ? plural(t, 'Moonbeam') + ' out, ' + (max - t) + ' kept' : 'Keep all ' + max + ' for ' + glowOf(max) + ' Glow'; },
      lockedLabel: 'Bids sealed', onLock() { B.on(null); B.el.classList.add('locked'); }, onUnlock() { B.on(act); B.el.classList.remove('locked'); }, destroy() { B.on(null); B.el.classList.remove('locked'); }
    };
  }

  /* ------------------------------------------------------------------ the beats */
  const beats = {
    async reveal(T, b, B) {
      const e = b.find('reveal'); if (!e || !B) return; T.ctlEl.innerHTML = ''; const me = T.v.me, A = bidsOf(e.choices), names = B.lots.map(lotName);
      B.on(null); B.reset(); B.unseal(); B.stage('open'); B.el.classList.add('hush'); B.bids(A, 0); B.purse(A[me] || []); B.text('', '', sum(A[me] || []) ? WIN_ALL : 'Glow');
      T.say('Every purse opens…'); snd('heartbeat'); buzz(H.heart); await b.wait(700); snd('heartbeat', { vol: 1.1 }); snd('drumroll', { vol: .3 }); await b.wait(1150); B.el.classList.remove('hush');
      let M = 0; for (const p in A) M = Math.max(M, ...A[p], 0); const step = M ? Math.min(200, 1300 / M) : 0;
      for (let n = 1; n <= M; n++) { B.bids(A, n, true); snd('tick', { vol: .5, pitch: .8 + n * .08 }); if (Math.max(...(A[me] || [0]), 0) >= n) buzz(5); await b.wait(1150 + n * step); }
      B.open(A); snd('reveal', { vol: .7 }); buzz(H.double); B.booth.forEach(bo => { const c = bo.top.length === 1 && bo.col[bo.top[0]]; if (c) { const q = at(c.top); Art.fx.sparkle(q.x, q.y, { color: T.color(bo.top[0]).l, count: bo.top[0] === me ? 12 : 6 }); } });
      const mine = A[me] || [], lead = [], tie = [], lost = []; B.booth.forEach((bo, i) => { if (!mine[i]) return; if (bo.top.length === 1 && bo.top[0] === me) lead.push(names[i]); else if (bo.top.includes(me)) tie.push(i); else lost.push(names[i]); });
      const ties = B.booth.filter(bo => bo.top.length > 1);
      T.say(!M ? 'Not a single Moonbeam on the counters' : tie.length ? 'You tie with ' + join(B.booth[tie[0]].top.filter(p => p !== me).map(nm)) + ' for the ' + names[tie[0]] : lead.length ? 'Your bid stands highest on the ' + join(lead) : lost.length ? 'Outbid: your Moonbeams fly home' : ties.length ? 'A tie for the ' + lotName(ties[0].id) + ': the dice decide' : 'The highest bid takes each Lot');
      await b.wait(2700); await T.playCasts(b, b.all('cast').filter(x => x.when !== 'tweak'));
    },
    async roll(T, b, B) {
      const e = later('market-bids'), ro = e && Object.keys(e.rolloffs || {}).length ? e.rolloffs : (b.ch && b.ch.rolloffs) || {}, keys = Object.keys(ro); if (!B || !keys.length) return;
      const me = T.v.me, name = key => lotName(B.lots[+key.slice(1)]); T.ctlEl.innerHTML = ''; B.on(null); if (!B.all) B.open(bidsOf(e ? e.bids : b.ch && b.ch.choices)); B.stage('open');
      const mk = keys.find(key => ro[key].players.includes(me)), others = key => ro[key].players.filter(p => p !== me);
      T.say(mk ? 'A tie for the ' + name(mk) + ': your die against ' + join(others(mk).map(nm)) : 'A tie for the ' + join(keys.map(name)) + ': the dice decide'); B.el.classList.add('rolling'); B.dice(ro, false);
      const slots = []; keys.forEach(key => { const bo = B.booth[+key.slice(1)]; ro[key].players.forEach((p, j) => { const c = bo && bo.col[p]; if (c && c.die) slots.push({ el: c.die, face: ro[key].dice[p], color: T.dieColor(p), main: isMe(p), delay: j * 90 }); }); });
      await b.wait(450); await Promise.race([T.roll(slots, { duration: 1800 }), b.wait(3300)]); B.dice(ro); b.hurry();
      const line = key => { const r = ro[key], hi = Math.max(...r.players.map(p => r.dice[p])), top = r.players.filter(p => r.dice[p] === hi); if (top.length > 1) return 'Still level at ' + hi + ': they roll again at the hammer'; const w = top[0]; if (key === mk) return isMe(w) ? 'Your ' + hi + ' takes the ' + name(key) + ', unless a Spark turns it' : nm(w) + '’s ' + hi + ' beats your ' + r.dice[me] + '. A Spark rolls yours again'; return nm(w) + ' rolls a ' + hi + ' for the ' + name(key); };
      T.say(line(mk || keys[0])); snd(mk && Math.max(...ro[mk].players.map(p => ro[mk].dice[p])) === ro[mk].dice[me] ? 'point' : 'tick', { vol: .7 }); await b.wait(4300); B.el.classList.remove('rolling');
    },
    async score(T, b, B) {
      const e = b.find('market'); if (!e || !B) return; T.ctlEl.innerHTML = ''; const me = T.v.me, fresh = T.v.ch && T.v.ch.id === 'market' ? T.v.ch : null, src = fresh || b.ch; B.on(null); B.el.classList.remove('rolling', 'hush', 'mini');
      if (B.el.dataset.s !== 'open' || !B.all) { const mb = later('market-bids'); B.reset(); B.unseal(); B.open(bidsOf(mb ? mb.bids : src && src.choices), mb && Object.keys(mb.rolloffs || {}).length ? mb.rolloffs : src && src.rolloffs); }
      Promise.resolve(T.playTweaks(b, B)).catch(() => {});
      /* the roll-offs: Sparks and second throws first */
      const ro = B.ro || {}, keys = Object.keys(ro); let t0 = 300;
      if (keys.length) {
        const fin = fresh && fresh.rolloffs, ties = b.all('rolloff-tie'), re = b.all('spark-reroll'), slots = []; let blind = false;
        keys.forEach(key => { const bo = B.booth[+key.slice(1)], r = ro[key]; if (!bo) return; r.players.forEach(p => { const c = bo.col[p]; if (!c || !c.die) return; let f = r.dice[p];
          if (fin && fin[key] && fin[key].dice[p] != null) f = fin[key].dice[p]; else { const t = ties.filter(x => x.key === key && x.players.includes(p)).pop(); if (t) f = t.dice[p]; else if (re.some(x => x.p === p && (x.refs || []).includes('o:' + key))) f = null; }
          if (f == null) blind = true; else if (f !== c.die.face) slots.push({ el: c.die, face: f, color: T.dieColor(p), main: isMe(p), delay: slots.length * 60 }); r.dice[p] = f; }); });
        if (slots.length || blind) { T.say(ties.length ? 'Still level: the dice roll again' : 'A Spark, and a die rolls again'); await b.wait(200); if (slots.length) await Promise.race([T.roll(slots, { duration: 800 }), b.wait(1250)]); B.dice(ro); t0 = 1400; }
      }
      /* the hammer, stall by stall */
      const L = B.lots.length, st = Math.min(560, (2500 - t0) / Math.max(1, L)), out = B.lots.map(() => 0), mine = e.wins.filter(w => isMe(w.p));
      T.say(e.wins.length ? 'Going, going…' : 'Nobody bought a thing');
      for (let i = 0; i < L; i++) {
        await b.wait(t0 + i * st); const w = e.wins.find(x => x.lot === B.lots[i]) || null, bo = B.booth[i]; B.sell(i, w);
        if (!w) { snd('miss', { vol: .25 }); continue; } const my = isMe(w.p), q = at(bo.stamp); if (my) out[i] = w.bid;
        Art.fx.burst(q.x, q.y, { color: T.color(w.p).c, count: my ? 24 : 10, radius: my ? 120 : 64 }); snd('seal', { vol: my ? 1 : .6 }); snd('land', { vol: .5, pitch: 1 + i * .08 }); if (my) buzz(H.double);
        const gl = /glow$/.test(String(w.got)) ? (parseInt(w.got, 10) || LN().sealedGlow || 0) : 0; if (gl) T.flyGlow(bo.el, w.p, gl);
      }
      await b.wait(t0 + L * st + 120); B.stage('sold'); B.finish(out, e.wins, e.kept); const sc = b.find('sealed-crate'); if (sc) B.crate(sc);
      const myBids = sum((B.all || {})[me] || []); for (const l of B.lamps) if (l.classList.contains('on')) { const q = at(l); Art.fx.sparkle(q.x, q.y, { color: '#ffe08a', count: 4 }); }
      T.say(mine.length ? (mine.length === 1 ? 'The ' + lotName(mine[0].lot) + ' is yours for ' + mine[0].bid : 'Yours: ' + join(mine.map(w => 'the ' + lotName(w.lot)))) : myBids ? 'Outbid everywhere: every Moonbeam flies home' : 'You kept your purse shut');
      if (mine.length) { snd('success'); buzz(H.surge); } else snd('count', { vol: .6 }); b.hurry(); await b.wait(3900);
    }
  };

  /* ------------------------------------------------------------------ the title card: 15 seconds */
  function demo(el, T) {
    return T.loop(el, async s => {
      const cap = h('b.dm-c'), who = [['fox+beret', 0], ['owl+none', 3], ['hare+none', 1]], colr = i => { const c = Art.playerColor(who[i][1]); return { '--pc': c.c, '--pd': c.d, '--pl': c.l }; };
      const stall = id => { const m = lot(id), sk = h('div.mk-sk'), stamp = h('div.mk-sold'); return { sk, stamp, el: vars(h('div.mk-b.lit', null, h('div.mk-aw', null, h('i.mk-lamp')), h('div.mk-hd', null, h('span.mk-it', { html: art(id) }), stamp), sk), { '--a1': m.hue[0], '--a2': m.hue[1] }) }; };
      const stack = (st, i) => { const num = h('b.mk-cn', null, '0'), sp = h('span.mk-s'), c = { n: 0, num, sp, el: vars(h('div.mk-col.cnt', null, h('span.mk-top', null, Art.avatar(who[i][0], { size: 18, color: who[i][1] }), num), sp), colr(i)) }; st.sk.appendChild(c.el); return c; };
      const add = c => { const x = vars(h('i.mk-c'), { '--k': c.n }); c.sp.appendChild(x); c.n++; c.num.textContent = c.n; vars(c.sp, { '--n': c.n }); anim(x, [{ transform: 'translateY(-14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, fill: 'none' }); };
      const S = ['tome', 'jar', 'crate'].map(stall), row = h('div.mk-st', null, S.map(x => x.el)), box = vars(h('div.mk.mk-dm', { 'data-s': 'open' }, row), { '--l': 3 }); el.append(box, cap);
      cap.textContent = 'Ten Moonbeams each: split them in secret'; await s(900);
      const plan = [[S[0], 0, 3], [S[1], 0, 2]].map(x => ({ c: stack(x[0], x[1]), n: x[2] })); for (const x of plan) for (let n = 0; n < x.n; n++) { add(x.c); await s(260); } await s(700);
      cap.textContent = 'Every purse opens…'; plan.splice(1, 0, { c: stack(S[0], 1), n: 5 }); plan.push({ c: stack(S[1], 2), n: 1 }); await s(500);
      for (let n = 1; n <= 5; n++) { plan.forEach(x => { if (x.c.n < x.n) add(x.c); }); await s(210); } await s(600);
      const sell = (st, i, win) => { st.stamp.append(h('b', null, 'Sold'), Art.avatar(who[i][0], { size: 20, color: who[i][1] })); st.el.classList.add('sold'); vars(st.el, { '--wc': Art.playerColor(who[i][1]).c }); st.stamp.classList.add('hit'); plan.forEach(x => { if (x.c.el.parentElement === st.sk) x.c.el.classList.add(x.c === win ? 'won' : 'home'); }); };
      cap.innerHTML = 'The <u>5</u> takes the Gilded Tome, and pays'; sell(S[0], 1, plan[1].c); await s(1300); sell(S[1], 0, plan[2].c); S[2].el.classList.remove('lit'); S[2].el.classList.add('none'); await s(1500);
      /* what it cost: three purses side by side */
      const purse = (i, kept, extra) => { const tr = h('div.mk-tr'); for (let x = 0; x < 5; x++) tr.appendChild(h('span.mk-ln.' + (kept >= x * 2 + 1 ? 'on' : 'off'), null, node(LAMP), h('span.mk-pr', null, [0, 1].map(j => h('i.mk-m.' + (x * 2 + j < kept ? 'in' : 'gone')))))); return vars(h('div.mk-dp', null, Art.avatar(who[i][0], { size: 30, color: who[i][1] }), tr, h('b.mk-dg', null, '+' + Math.ceil(kept / 2)), extra ? h('span.mk-it', { html: art(extra) }) : h('span.mk-it')), colr(i)); };
      const P2 = [purse(1, 5, 'tome'), purse(2, 10)]; row.replaceWith(h('div.mk-dps', null, P2)); anim(P2[0], [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 380 }); P2[1].style.opacity = 0;
      cap.innerHTML = '5 kept light <u>3 Glow</u>, and the Tome is hers'; await s(2500); P2[1].style.opacity = ''; anim(P2[1], [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 380 });
      cap.innerHTML = 'Outbid, all 10 fly home: <u>5 Glow</u>'; await s(2600);
    });
  }

  UI.registerChallenge('market', {
    pitch: ['Lots on the stalls, ' + (k('MARKET_BUDGET', 10) === 10 ? 'ten' : k('MARKET_BUDGET', 10)) + ' Moonbeams in your purse: bid in secret.', 'The highest bid takes each Lot and pays. Every two Moonbeams you keep become a Glow, rounded up.'],
    caption: 'Buy the shiny things, or keep your Moonbeams?',
    note: r => { const e = lastEv('market'); if (!e) return '';
      /* Glow that a Lot paid on the spot is not in the row's own number: say it, or the sum does not add up */
      const sc = lastEv('sealed-crate'), spot = x => { const n = x.lot === 'oil' ? LN().oil : x.lot === 'sealed' && sc && sc.p === r.p && sc.got === 'glow' ? LN().sealedGlow : 0; return n ? ', +' + n + ' Glow' : ''; }; const w = (e.wins || []).filter(x => x.p === r.p).sort((a, b) => !!spot(b) - !!spot(a)) /* first, so a narrow row never cuts it off */; const kp = (e.kept || {})[r.p]; return 'Kept ' + (kp != null && kp !== r.score ? kp + ', ' + r.score + ' after magic' : r.score) + (w.length ? ' · ' + w.map(x => lotName(x.lot) + ' for ' + x.bid + spot(x)).join(', ') : ' · no Lot'); },
    mount, demo, beats, art,
    steps: {
      /* a winner picks the find: the Corridor's picker does it (the table has no picker of its own for a loot step inside a challenge) */
      loot(T, c, v) { const f = UI.phases.corridor && UI.phases.corridor.steps && UI.phases.corridor.steps.loot; return f ? f(T, c, v) : T.GEN.steps.fields(T, c, v); },
      choose: bid,
      peek: second(bid, Object.assign((B, info) => B.peek(info), { say: info => 'you read ' + join(Object.keys(info).map(p => nm(p) + '’s')) + ' bid sheet' })),
      tweak(T, c, v, B) {
        const dice = []; (c.dice || []).forEach(d => { const die = B && B.dieEl(v.me, d.ref); if (die) dice.push({ ref: d.ref, el: die, hit: die.parentElement }); });
        if ((c.dice || []).length && dice.length !== c.dice.length) return T.tweakCtl(c, {});
        const m = dice.length && /^o:l(\d+)$/.exec(dice[0].ref); return keepIt(T.tweakCtl(c, dice.length ? { dice, title: 'Level for the ' + lotName(B.lots[+m[1]]) + (c.sparks > 0 ? ': roll your die again for a Spark?' : '. Any last-moment magic?') } : { title: 'The bids are open. Any last-moment magic?' }), dice.length);
      }
    }
  });
})();
