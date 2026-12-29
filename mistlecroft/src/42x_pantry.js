/* MISTLECROFT — Pantry Raid (CHALLENGES builder). A rack of twelve copper pans counts the cook-golem's snores, and the six
   faces of the Snore die show which of them would wake it. Below, the pantry and the moonlit door hold everybody's sack:
   I choose by setting my own sack under the shelf or at the door. Styles: src/42x_pantry.css. */
(function () {
  'use strict';
  if (!UI.Table || !UI.registerChallenge || !UI.ChKit) return;
  const T = UI.Table, C = T.C, K = T.K, H = T.H, vars = Art.vars, isMe = T.isMe, P = T.P, snd = T.snd, buzz = T.buzz, icon = T.icon, anim = T.anim;
  const { keepIt, node, locker, second, token, cols, pop, again, at, lastEv, later, k, sum, uid, ic, nm, clone } = UI.ChKit;
  const plural = T.plural, join = T.join, WAKE = () => k('SNORE_WAKE', 12);

  /* ---------------------------------------------------------------- drawn parts */
  const sack = () => node(`<svg class="py-sk" viewBox="0 0 60 64" aria-hidden="true"><path class="sb" d="M13 23C5 34 3 50 9 58c9 6 33 6 42 0 6-8 4-24-4-35z"/><path class="sh" d="M12 38c-3 9-2 15 1 19 5 2 10 3 15 3-9-3-15-11-16-22z"/><path class="st" d="M15 23c5-4 6-9 3-15 7 3 17 3 24 0-3 6-2 11 3 15-10 3-20 3-30 0z"/><path class="sr" d="M14 23c10 4 22 4 32 0"/></svg>`);
  function golem() {
    const g = uid('pyg');
    return node(`<svg class="py-g" viewBox="0 0 150 114" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2=".45" y2="1"><stop offset="0" stop-color="#e0996a"/><stop offset=".5" stop-color="#a95c38"/><stop offset="1" stop-color="#58291b"/></linearGradient></defs>
      <ellipse cx="75" cy="106" rx="62" ry="7" fill="#000" opacity=".4"/>
      <g class="gb"><path d="M24 102C12 72 20 44 38 33h74c18 11 26 39 14 69z" fill="url(#${g})" stroke="#2a130c" stroke-width="2.2"/><path d="M32 47c22 6 64 6 86 0" fill="none" stroke="#f6c39a" stroke-opacity=".5" stroke-width="2"/><path d="M24 84c32 8 70 8 102 0" fill="none" stroke="#3c1a10" stroke-opacity=".4" stroke-width="2.4"/>
        <path d="M96 100 129 60" stroke="#2a130c" stroke-width="8" stroke-linecap="round"/><path d="M96 100 129 60" stroke="#9a6d3c" stroke-width="4.6" stroke-linecap="round"/><ellipse cx="132" cy="55" rx="8.5" ry="11" transform="rotate(38 132 55)" fill="#b88650" stroke="#2a130c" stroke-width="2"/>
        <path d="M22 78c-12 3-15 19-4 24 9 3 18-3 20-11zM128 78c12 3 15 19 4 24-9 3-18-3-20-11z" fill="#8f4b2d" stroke="#2a130c" stroke-width="2.2"/></g>
      <g class="gl"><path d="M34 33c4-15 78-15 82 0 1 5-83 5-82 0z" fill="#c0714a" stroke="#2a130c" stroke-width="2.2"/><circle cx="75" cy="17" r="6.5" fill="#e0996a" stroke="#2a130c" stroke-width="2.2"/></g>
      <g class="gf"><path class="ez" d="M47 60q9 8 18 0M85 60q9 8 18 0" fill="none" stroke="#2a130c" stroke-width="3.4" stroke-linecap="round"/><ellipse class="mz" cx="75" cy="78" rx="7" ry="5" fill="#2a130c"/>
        <g class="eo"><circle cx="56" cy="60" r="9" fill="#ffd27a"/><circle cx="94" cy="60" r="9" fill="#ffd27a"/><circle cx="56" cy="61" r="3.6" fill="#2a130c"/><circle cx="94" cy="61" r="3.6" fill="#2a130c"/><path d="M43 46 67 53M107 46 83 53" stroke="#2a130c" stroke-width="4.6" stroke-linecap="round"/><path d="M55 72h40q-2 21-20 21T55 72z" fill="#2a130c"/><path d="M61 73h28l-3 6H64z" fill="#f6e6c8"/></g></g></svg>`);
  }
  const shelfArt = () => node(`<svg class="py-art" viewBox="0 0 72 48" aria-hidden="true"><rect x="2" y="39" width="68" height="6" rx="2" fill="#7a4e2a" stroke="#22130a" stroke-width="1.6"/><path d="M8 39V23c0-3 2-5 5-5h7c3 0 5 2 5 5v16z" fill="#d98f5c" stroke="#22130a" stroke-width="1.6"/><rect x="10" y="12" width="13" height="6" rx="2" fill="#f1d28a" stroke="#22130a" stroke-width="1.6"/><path d="M12 28h9" stroke="#fbe3c2" stroke-opacity=".7" stroke-width="2" stroke-linecap="round"/><path d="M29 39V27l4-7h8l4 7v12z" fill="#8fd0b8" stroke="#22130a" stroke-width="1.6"/><rect x="32" y="14" width="10" height="6" rx="2" fill="#c9a468" stroke="#22130a" stroke-width="1.6"/><circle cx="58" cy="29" r="9.5" fill="#f3c86a" stroke="#22130a" stroke-width="1.6"/><path d="M51 26c4 3 10 3 14 0" fill="none" stroke="#a8742a" stroke-width="1.6"/></svg>`);
  const doorArt = () => node(`<svg class="py-art" viewBox="0 0 72 48" aria-hidden="true"><path d="M20 46V19C20 7 52 7 52 19v27z" fill="#22306e" stroke="#22130a" stroke-width="2"/><circle cx="42" cy="21" r="5.5" fill="#f6eed6"/><path d="M40 46l5-13h7v13z" fill="#aebcff" opacity=".45"/><path d="M20 46V19c0-7 8-10 15-10v37z" fill="#8a5a30" stroke="#22130a" stroke-width="2"/><path d="M24 22h7M24 38h7" stroke="#5a3718" stroke-width="2" stroke-linecap="round"/><circle cx="31" cy="30" r="2" fill="#f1d28a"/></svg>`);
  const rackOf = W => { const pans = [], el = h('div.py-rack', null, h('i.py-rail')); for (let i = 1; i <= W; i++) { const p = h('span.py-p', { 'data-i': i }, h('i', null, String(i))); pans.push(p); el.appendChild(p); } return { el, pans }; };
  const zzz = () => h('span.py-zz', null, h('i', null, 'z'), h('i', null, 'z'), h('i', null, 'Z'));

  /* ---------------------------------------------------------------- the board */
  function mount(T, v) {
    const me = v.me, ord = T.order().map(p => p.id), riv = ord.filter(p => p !== me), seat = {}, W = WAKE(), small = window.innerHeight < 700, big = window.innerHeight >= 780 && window.innerWidth < 700 && riv.length <= 3;
    const el = h('div.py' + (big ? '.big' : ''), { 'data-n': riv.length }), R = rackOf(W), pans = R.pans, st = { snore: 0, pend: null, woke: false };
    const num = h('b.py-n', null, '0'), faces = [1, 2, 3, 4, 5, 6].map(f => vars(h('i.py-f', null, String(f)), { '--f': f })), oddsT = h('p.py-ot'), rdL = h('span', null, 'The Snore die');
    const sd = T.die(null, { size: small ? 38 : big ? 52 : 44, color: 'pearl', yaw: -.14 }), sdSlot = h('span.py-sd', null, sd), golBox = h('div.py-gol', null, golem(), zzz(), sdSlot);
    const odds = h('div.py-odds', null, h('div.py-cnt', null, num, h('span', null, 'of ' + W + ' snores')), h('div.py-fs', null, rdL, faces), oddsT);
    const emIn = h('em'), emOut = h('em'), inn = h('div.py-in', null, h('span.py-lb', null, 'In the pantry'), emIn), out = h('div.py-out', null, h('span.py-lb', null, 'Safe outside'), emOut);
    riv.forEach(p => { const s = seat[p] = { w: 'in', v: 0 }; s.n = h('b', null, '0'); s.sk = h('span.py-cs', null, sack(), s.n); s.die = T.die(null, { size: big ? 36 : small ? 26 : 30, pid: p, yaw: .12 }); s.slot = h('span.py-cd', null, s.die); s.lk = h('span.py-lk'); s.tag = h('i.py-ct');
      s.el = vars(h('div.py-c', { 'data-at': p, 'data-w': 'in' }, s.slot, h('span.py-ca', null, T.avatar(p, big ? 44 : 34), s.sk, s.lk), h('b.py-cn', null, nm(p)), s.tag), cols(p)); inn.appendChild(s.el); });
    const m = seat[me] = { w: 'in', v: 0 }; m.n = h('b', null, '0'); m.die = T.die(null, { size: small ? 46 : 58, pid: me }); m.slot = h('span.py-md', null, m.die); m.cap = h('span.py-mc'); m.ls = h('span.py-pl'); m.ld = h('span.py-pl');
    const pads = { stay: h('div.py-pad.stay', null, h('span.py-pa', { 'data-at': me }, shelfArt(), m.slot), m.ts = h('b', null, 'Your shelf'), m.ls), slip: h('div.py-pad.slip', null, h('span.py-pa', null, doorArt(), h('span.py-hi', { html: Art.icon('hush', 36) })), m.td = h('b', null, 'Slip out'), m.ld) };
    m.sk = h('span.py-ms', null, sack(), m.n); m.mid = h('div.py-mm', null, m.sk, m.cap); m.el = vars(h('div.py-me', { 'data-w': 'in' }, pads.stay, m.mid, pads.slip), cols(me));
    el.append(h('div.py-top', null, R.el, h('div.py-mid', null, golBox, odds)), h('div.py-room', null, inn, out), m.el);
    /* tiptoeing: remember where every chip stood, move them, then let each walk from its old place to its new one */
    const flip = (x, a, o) => { if (T.calm() || !a || !a.width) return; const b = x.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top; if (Math.abs(dx) + Math.abs(dy) < 3) return; const hop = o.hop ? 1 : 0, f = (q, up, r) => ({ transform: `translate(${dx * q}px,${dy * q - up * hop}px) rotate(${r * hop}deg)` });
      anim(x, [f(1, 0, 0), Object.assign(f(.75, 9, -5), { offset: .2 }), Object.assign(f(.5, 0, 4), { offset: .42 }), Object.assign(f(.25, 8, -4), { offset: .65 }), Object.assign(f(.06, 0, 2), { offset: .86 }), { transform: 'none' }], { duration: hop ? 820 : 520, delay: o.delay || 0, easing: 'ease-in-out', fill: 'backwards' }); };
    /* what my shelf brings: a 6 will Surge, and once the round is counted (api.over: what each shelf gave beyond its die) the true sum */
    const shelf = () => { const f = m.die.face, o = api.over && api.over[me]; return f == null ? '' : o != null ? T.signed(f + o) + ' this round' : f === 6 ? '+6 and a Surge' : '+' + f + ' this round'; };
    const api = { el, seat, st, sd, pads, over: null, shelf, gol: golBox, hidesRivals: true, popY: '44%', isPantry: true,
      stage(x) { el.dataset.s = x; },
      /** the snores so far, and the Snore die that is on the table but has not landed yet */
      snore(n, pend) { st.snore = n; st.pend = pend == null ? null : pend; const tot = n + (pend || 0); pans.forEach((p, i) => { const j = i + 1; p.classList.toggle('yg', j <= n); p.classList.toggle('yn', pend != null && j > n && j <= tot); p.classList.toggle('yr', pend == null && !st.woke && j > n && j <= n + 6); }); num.textContent = n; el.classList.toggle('hot', tot >= W - 3); el.classList.toggle('doom', pend != null && tot >= W && !st.woke); api.odds(); },
      odds() { const n = st.snore, pend = st.pend, need = W - n, bad = clamp(7 - need, 0, 6); faces.forEach((f, i) => { f.classList.toggle('yw', i + 1 >= need); f.classList.toggle('ya', pend === i + 1); });
        oddsT.textContent = st.woke ? 'It is wide awake' : pend != null ? (n + pend >= W ? (el.dataset.s === 'score' ? 'This snore wakes it!' : need > 1 ? 'This snore wakes it! Hushed, it sleeps on ' + (need - 1) + ' in 6' : 'This snore wakes it, Hush or no Hush') : 'This snore takes it to ' + (n + pend)) : bad === 0 ? 'It cannot wake this round' : bad === 6 ? 'Any snore wakes it now' : 'Wakes on ' + (need === 6 ? 'a 6' : need + ' or more') + ': ' + bad + ' in 6'; el.dataset.bad = bad; },
      round(r) { const mx = k('PANTRY_MAX_ROUNDS', 8); rdL.textContent = r ? (r >= mx ? 'The last shelf' : 'Shelf ' + r + ' of ' + mx) : 'The Snore die'; },
      snoreDie(f) { if (sd.face !== f) sd.set(f); sdSlot.classList.toggle('has', f != null); },
      ring(i) { const p = pans[i - 1]; if (!p) return; p.classList.remove('yn', 'yr'); p.classList.add('yg'); again(p, 'ys'); },
      wake(on) { st.woke = on !== false; golBox.classList.toggle('awake', st.woke); el.classList.toggle('woke', st.woke); if (st.woke) pans.forEach(p => p.classList.remove('yr', 'yn')); api.odds(); },
      /** where a player is: 'in' the pantry, 'out' (safe) or 'caught' */
      put(p, w) { const s = seat[p]; if (!s) return; s.w = w; if (isMe(p)) m.el.dataset.w = w; else { s.el.dataset.w = w; const to = w === 'out' ? out : inn; if (s.el.parentElement !== to) to.appendChild(s.el); } api.empties(); },
      rects() { const o = {}; riv.forEach(p => { o[p] = seat[p].el.getBoundingClientRect(); }); return o; },
      /** after put(): everybody glides to the new place, and the `hoppers` tiptoe one after another */
      flip(from, hoppers) { let j = 0; riv.forEach(p => { const hop = (hoppers || []).includes(p); flip(seat[p].el, from[p], { hop, delay: hop ? j++ * 110 : 0 }); }); return j; },
      num(p, n, bump) { const s = seat[p]; if (!s) return; s.v = n; s.n.textContent = n; vars(s.sk, { '--g': (.84 + Math.min(n, 24) / 24 * .3).toFixed(2) }); if (bump) again(s.sk, 'burst'); },
      die(p, f, extra) { const s = seat[p]; if (!s) return; if (s.die.face !== f) s.die.set(f); s.slot.classList.toggle('has', f != null); const x = extra && extra.length ? sum(extra) : 0; if (x) s.slot.dataset.x = T.signed(x); else delete s.slot.dataset.x; },
      bonus(p, extra) { const s = seat[p]; if (s && extra && extra.length) { s.slot.dataset.x = T.signed(api.over && api.over[p] != null ? api.over[p] : sum(extra)); again(s.slot, 'burst'); } },
      dieEl: p => seat[p] && seat[p].die,
      tag(p, t) { const s = seat[p]; if (!s || !s.tag) return; s.tag.textContent = t || ''; s.el.classList.toggle('tagged', !!t); },
      side(a) { m.el.dataset.side = a || ''; },
      empties() { const nin = riv.filter(p => seat[p].w !== 'out').length, nout = riv.length - nin; emIn.textContent = nin ? '' : m.w === 'in' ? 'Only you are left' : 'Empty'; emOut.textContent = nout ? '' : m.w === 'out' ? 'Only you so far' : 'Nobody yet'; vars(el, { '--in': nin, '--out': nout }); },
      meText() { const w = m.w; m.cap.textContent = w === 'out' ? 'Banked. You are safe' : w === 'caught' ? 'Caught! All dropped' : 'In your bag'; m.ts.textContent = w === 'in' ? 'Your shelf' : 'Shelves'; m.ls.textContent = w === 'in' ? shelf() : ''; m.td.textContent = w === 'out' ? 'Outside' : 'Slip out'; m.ld.textContent = w === 'out' ? 'You are out' : w === 'in' ? 'The way out' : ''; },
      unseal() { for (const p in seat) if (seat[p].lk) { seat[p].lk.innerHTML = ''; seat[p].on = false; seat[p].el.classList.remove('sealed'); } },
      gain(p, g, bag) { const s = seat[p]; if (!s) return; api.num(p, bag, true); T.float(s.sk, '+' + g, 'gold'); },
      update(v2) { api.locks(v2); },
      sync(v2) {
        const ch = v2.ch; if (!ch || ch.id !== 'pantry' || !ch.data || ch.data.snore == null) return; api.over = null; const d = ch.data, t = v2.step && v2.step.type, tw = t === 'tweak', sh = tw && ch.shared && ch.shared.snore != null ? ch.shared.snore : null;
        api.stage(tw ? 'tweak' : ['choose', 'peek'].includes(t) ? 'choose' : 'rest'); api.wake(!!d.woke);
        for (const p of ord) { const w = d.caught && d.caught[p] ? 'caught' : d.inside[p] ? 'in' : 'out', r = ch.rolls && ch.rolls[p]; api.put(p, w); api.num(p, w === 'in' ? d.bag[p] : w === 'out' ? d.bank[p] : 0); api.die(p, tw && r && w === 'in' ? r.dice[0] : null, tw && r ? r.extra : null); api.tag(p, ''); }
        api.snore(Math.min(d.snore, W), sh); api.snoreDie(sh); api.round(ch.round);
        if (ch.revealed && !tw) for (const p in ch.choices || {}) if (ch.choices[p] && d.inside[p]) api.tag(p, ch.choices[p].act === 'slip' ? 'Slipping out' : 'Staying');
        api.side(m.w === 'out' ? 'slip' : ''); api.meText(); api.locks(v2);
      },
      destroy() {} };
    api.locks = locker(seat); api.stage('rest'); api.snore(0, null); api.empties(); api.meText(); return api;
  }

  /* ---------------------------------------------------------------- steps */
  function choose(T, c, v, B) {
    const f = (c.fields || [])[0] || {}, S = T.sel, m = B.seat[v.me], pads = B.pads, bag = f.bag != null ? f.bag : m.v || 0, sn = f.snore != null ? f.snore : B.st.snore, W = f.wake || WAKE(), bad = clamp(7 - (W - sn), 0, 6);
    const d = (v.ch && v.ch.data) || {}, held = p => d.caught && d.caught[p] ? 0 : d.inside && d.inside[p] ? d.bag[p] : (d.bank || {})[p] || 0, ahead = v.players.filter(p => p.id !== v.me && held(p.id) > bag).length, place = ['1st', '2nd', '3rd', '4th', '5th', '6th'][ahead] || '';
    B.stage('choose'); m.ts.textContent = 'Stay'; m.ls.textContent = bad >= 6 ? 'It will wake!' : bad ? 'One die, but ' + bad + ' in 6 it wakes' : 'One die, and a 6 Surges'; m.ld.textContent = 'Bank ' + bag + (bag && place ? ' and a herb: ' + place + ' as it stands' : ', and grab a herb');
    const paint = () => { const a = S.act; B.side(a || ''); for (const x in pads) pads[x].classList.toggle('on', a === x);
      m.cap.textContent = !a ? (bag ? 'At stake: ' + bag : 'Nothing to lose') : a === 'stay' ? (bad && bag ? 'You risk ' + bag : 'One more shelf') : 'Out with ' + bag;
      T.say(!a ? (bad === 0 ? 'It is fast asleep. Stay, or slip out?' : bad >= 6 ? 'The next snore wakes it. Slip out!' : 'Stay for more, or slip out with ' + bag + '?') : a === 'stay' ? (bad === 0 ? 'You stay. It cannot wake this round' : bad >= 6 ? 'You stay, and it will wake. Sure?' : 'You stay: ' + bad + ' in 6 you drop all ' + bag) : 'You slip out and bank ' + plural(bag, 'crumb')); };
    const set = a => { if (T.ctl && T.ctl.locked) return; if (S.act === a) return; S.act = a; snd(a === 'slip' ? 'door' : 'crunch', { vol: .5 }); buzz(10); paint(); T.changed(); };
    for (const x in pads) { pads[x].dataset.pick = '1'; pads[x].setAttribute('role', 'button'); pads[x].setAttribute('aria-label', x === 'stay' ? 'Stay for another shelf' : 'Slip out with ' + bag); pads[x].onclick = () => set(x); }
    let x0 = null; const dn = e => { x0 = e.clientX; try { m.mid.setPointerCapture(e.pointerId); } catch (er) {} }, mv = e => { if (x0 == null) return; const dx = e.clientX - x0; if (Math.abs(dx) > 22) { set(dx < 0 ? 'stay' : 'slip'); x0 = e.clientX; } }, up = () => { x0 = null; };
    m.mid.addEventListener('pointerdown', dn); m.mid.addEventListener('pointermove', mv); m.mid.addEventListener('pointerup', up); m.mid.addEventListener('pointercancel', up);
    B.el.classList.add('pick'); paint();
    return { valid: () => !!S.act, value: () => ({ act: S.act }), label: () => !S.act ? 'Stay, or slip out?' : S.act === 'stay' ? 'Stay for more' : 'Slip out with ' + bag, hint: 'Tap the shelf to stay, or the door to slip out',
      destroy() { m.mid.removeEventListener('pointerdown', dn); m.mid.removeEventListener('pointermove', mv); m.mid.removeEventListener('pointerup', up); m.mid.removeEventListener('pointercancel', up); B.el.classList.remove('pick'); for (const x in pads) { delete pads[x].dataset.pick; pads[x].onclick = null; pads[x].classList.remove('on'); pads[x].removeAttribute('role'); } B.meText(); } };
  }
  const steps = {
    choose,
    peek: second(choose, Object.assign((B, info) => { for (const p in info) { const x = info[p] && info[p].choice; if (x) B.tag(p, x.act === 'slip' ? 'Slipping out' : 'Staying'); } }, { say: info => 'you know what ' + join(Object.keys(info).map(nm)) + ' will do' })),
    /* two levers for my Sparks: my shelf die (roll it again) and, where the door was, the Hush (the Snore die rolls again) */
    tweak(T, c, v, B) {
      const m = B.seat[v.me], st = B.st, S = T.sel, W = WAKE(), doom = st.pend != null && st.snore + st.pend >= W, mine = c.dice && c.dice.length, hush = !!c.hush, pad = B.pads.slip, cost = c.hushCost || 1, rich = c.sparks >= cost; B.stage('tweak');
      const title = doom ? (hush && rich ? 'It will wake! Hush it for a Spark?' : 'This snore wakes it!') : hush && rich ? 'Reroll your shelf, or hush the snore?' : mine && c.sparks > 0 ? 'Reroll your shelf die for a Spark?' : 'Any last-moment magic?';
      const ctl = T.tweakCtl(hush ? Object.assign({}, c, { hush: false }) : c, { dice: mine ? [{ ref: c.dice[0].ref, el: m.die, hit: m.slot }] : [], title }); keepIt(ctl, mine);
      if (m.w === 'in' && mine) { m.ls.textContent = B.shelf(); m.cap.textContent = doom ? 'About to drop ' + m.v : 'In your bag'; }
      if (!hush) return ctl;
      const paint = () => { pad.classList.toggle('on', !!S.hush); m.ld.textContent = S.hush ? 'One reroll for all' : rich ? plural(cost, 'Spark') + ': one reroll for all' : 'No Spark for it'; };
      pad.classList.add('hush'); pad.classList.toggle('nope', !rich); m.td.textContent = 'Hush!'; pad.dataset.pick = '1'; pad.setAttribute('role', 'button'); paint();
      pad.onclick = () => { if (T.ctl && T.ctl.locked) return; if (!S.hush) { if (!rich) { UI.toast('No Sparks to spend'); return; } if ((S.re || []).length + cost > c.sparks) { S.re.pop(); m.slot.classList.remove('mark'); } } S.hush = !S.hush; T.say(S.hush ? 'The snore rolls again once, however many hush' : title); snd(S.hush ? 'whisper' : 'tap', { vol: .8 }); buzz(10); paint(); T.changed(); };
      const end = ctl.destroy; ctl.destroy = () => { if (end) end(); pad.classList.remove('hush', 'on', 'nope'); pad.onclick = null; delete pad.dataset.pick; pad.removeAttribute('role'); B.meText(); };
      return ctl;
    }
  };

  /* ---------------------------------------------------------------- beats */
  const who = (l, one, many) => join(l.map(T.name)) + ' ' + (l.length === 1 && !isMe(l[0]) ? one : many);
  const beats = {
    async reveal(T, b, B) {
      const e = b.find('reveal'); if (!e || !B) return; T.ctlEl.innerHTML = ''; B.stage('reveal'); B.unseal(); const ord = T.order().map(p => p.id).filter(p => e.choices[p]), sl = ord.filter(p => e.choices[p].act === 'slip'), stay = ord.filter(p => e.choices[p].act !== 'slip'), ps = later('pantry-slip');
      T.say('Who stays? Who slips away?'); snd('heartbeat'); buzz(H.heart); await b.wait(600); snd('heartbeat', { vol: 1.1 }); await b.wait(1100); const from = B.rects();
      if (isMe(sl[0]) || isMe(stay[0])) B.side(e.choices[T.v.me].act);
      for (let i = 0; i < ord.length; i++) { const p = ord[i], out = e.choices[p].act === 'slip'; if (!out) { B.tag(p, 'Staying'); continue; } const n = ps && ps.banked[p] != null ? ps.banked[p] : B.seat[p].v; B.put(p, 'out'); B.num(p, n); if (isMe(p)) { buzz(H.double); B.meText(); } }
      const j = B.flip(from, sl); if (sl.length) { snd('door', { vol: .5 }); snd('reveal', { vol: .6 }); } else snd('flip');
      T.say(!sl.length ? (stay.length > 1 ? 'Nobody moves. Everyone stays for more' : who(stay, 'stays for more', 'stay for more')) : !stay.length ? (sl.length > 1 ? 'Everyone tiptoes out, bags full' : who(sl, 'tiptoes out', 'tiptoe out')) : who(sl, 'slips out', 'slip out') + '. ' + who(stay, 'stays', 'stay'));
      if (sl.length) { await b.sleep(Math.min(1000, 760 + j * 110)); for (const p of sl) { const s = B.seat[p], q = at(s.sk); again(s.sk, 'burst'); Art.fx.sparkle(q.x, q.y, { color: '#ffe08a', count: isMe(p) ? 12 : 6 }); } snd('point', { vol: .5 }); }
      await T.playCasts(b, b.all('cast').filter(x => x.when !== 'tweak')); await b.wait(2900);
    },
    async roll(T, b, B) {
      const e = b.find('pantry-roll'); if (!e || !B) return; const W = WAKE(), ps = b.find('pantry-slip'), ins = e.inside.filter(p => B.seat[p]); B.over = null; B.stage('roll'); B.wake(false); B.round(e.round);
      /* the truth about who is where, for a phone that missed the reveal */
      const from = B.rects(), mv = []; if (ps) for (const p of ps.who) if (B.seat[p] && B.seat[p].w !== 'out') { B.put(p, 'out'); B.num(p, ps.banked[p], true); mv.push(p); } for (const p of ins) if (B.seat[p].w !== 'in') { B.put(p, 'in'); mv.push(p); } if (mv.length) B.flip(from, mv);
      for (const p in B.seat) { B.die(p, null); B.tag(p, ''); } B.snore(Math.min(e.snore, W), null); B.snoreDie(null); B.side(B.seat[T.v.me].w === 'out' ? 'slip' : ''); B.meText();
      T.say(e.round === 1 ? 'Everyone grabs a first shelf…' : ins.length === 1 ? (isMe(ins[0]) ? 'You reach for another shelf…' : nm(ins[0]) + ' reaches for another shelf…') : 'Another shelf, quietly now…'); await b.wait(350);
      ins.forEach(p => B.seat[p].slot.classList.add('has')); await T.roll(ins.map((p, i) => ({ el: B.seat[p].die, face: e.shelf[p], color: T.dieColor(p), main: isMe(p), delay: i * 70 })), { duration: 1500 }); ins.forEach(p => B.die(p, e.shelf[p])); B.meText();
      await b.wait(2500); T.say('…and the golem snores'); again(B.gol, 'snort'); snd('whoosh', { vol: .4, pitch: .6 }); $('.py-sd', B.el).classList.add('has'); await T.roll([{ el: B.sd, face: e.snoreDie, color: 'pearl', main: true, flair: false }], { duration: 1300 }); B.snoreDie(e.snoreDie);
      const s0 = Math.min(e.snore, W), tot = e.snore + e.snoreDie, doom = tot >= W; for (let i = 1; i < e.snoreDie; i++) { B.snore(s0, i); snd('tick', { vol: .5, pitch: .8 + (s0 + i) * .06 }); await b.sleep(95); } B.snore(s0, e.snoreDie); if (doom) { snd('sting', { vol: .7 }); buzz(H.thud); again(B.gol, 'snort'); } else snd('tick', { pitch: .8 + tot * .06 });
      T.say(doom ? 'A ' + e.snoreDie + ' would wake it! Will anyone Hush?' : 'A snore of ' + e.snoreDie + ' would make it ' + tot + ' of ' + W); b.hurry();
      if (b.events.some(x => ['surge', 'fizzle'].includes(x.t))) await T.playLuck(b, B); await b.wait(5600);
    },
    async score(T, b, B) {
      const e = b.find('pantry'), w = b.find('golem-wakes'), m = e || w; if (!m) return; T.ctlEl.innerHTML = ''; const W = WAKE();
      if (!B || !B.isPantry) { if (w) { snd('surge'); T.banner('It wakes!', w.caught.length ? who(w.caught, 'dropped everything', 'dropped everything') : 'Nobody was caught', 'bad', 1800); } else T.say('The golem is at ' + e.snore + ' of ' + W); await b.wait(3600); return; }
      B.stage('score'); const rl = lastEv('pantry-roll'), before = Math.min(rl && rl.round === m.round ? rl.snore : B.st.snore, W), die = clamp(m.snore - before, 1, 6), hush = b.find('hush'), busy = b.events.some(x => ['spark-reroll', 'cast', 'hex', 'hex-fail', 'surge', 'fizzle'].includes(x.t));
      B.over = e ? Object.fromEntries(Object.keys(e.gain).map(p => [p, e.gain[p] - e.rolls[p].dice[0]])) : null;   // Surges, the comet, the Lanterntoad and magic, all in one badge
      const re = []; if (e) for (const p in e.rolls) { const x = B.seat[p]; if (x && x.die.face != null && x.die.face !== e.rolls[p].dice[0]) re.push({ el: x.die, face: e.rolls[p].dice[0], color: T.dieColor(p), main: isMe(p), flair: false }); }
      if (busy || re.length) await Promise.race([Promise.all([busy ? T.playTweaks(b, B) : 0, re.length ? T.roll(re, { duration: 700 }) : 0]), b.sleep(hush ? 800 : 1050)]);
      if (e) for (const p in e.rolls) B.die(p, e.rolls[p].dice[0], [B.over[p]]); B.meText();
      if (hush) { T.say(who(hush.who, 'hushes the golem', 'hush the golem') + ': a new snore'); T.float(B.gol, 'Hush!', 'verd'); snd('whisper', { vol: .8 }); B.snore(before, null); await T.roll([{ el: B.sd, face: die, color: 'pearl', main: true, flair: false }], { duration: 750 }); }
      B.snoreDie(die); B.snore(before, die); const top = Math.min(m.snore, W), stp = Math.min(110, 600 / Math.max(1, top - before));
      for (let i = before + 1; i <= top; i++) { if (w && i === top) { T.say('…'); snd('heartbeat', { vol: 1.1 }); buzz(H.heart); await b.sleep(420); } B.ring(i); snd('tick', { vol: .7, pitch: .7 + i * .07 }); buzz(6); await b.sleep(stp); }
      B.snore(top, null);
      if (e) {
        snd('count'); if (top >= W - 3 && !e.done) again(B.gol, 'snort'); T.say(e.done ? 'Dawn! Everyone inside keeps their bag' : top >= W - 3 ? 'It stirs at ' + top + ' of ' + W + ', but sleeps on' : 'It sleeps on at ' + top + ' of ' + W + '. The bags grow');
        for (const p in e.gain) B.gain(p, e.gain[p], e.bags[p] || (e.done ? e.bank[p] : 0)); if (e.gain[T.v.me]) buzz(12);
        if (e.done) { await b.sleep(500); const from = B.rects(); for (const p in e.gain) { B.put(p, 'out'); B.num(p, e.bank[p], true); } B.flip(from, Object.keys(e.gain)); B.side(B.seat[T.v.me].w === 'out' ? 'slip' : ''); B.meText(); snd('success', { vol: .6 }); }
      } else {
        B.wake(true); B.snoreDie(die); snd('gong', { vol: .7, pitch: .7 }); snd('fail', { vol: .6 }); buzz([60, 40, 60, 40, 200]); T.stage.classList.add('shake'); setTimeout(() => T.stage && T.stage.classList.remove('shake'), 600);
        const c0 = at(B.gol); Art.fx.burst(c0.x, c0.y, { color: '#ff8a4a', radius: 150, count: 22 }); T.say(w.caught.length ? who(w.caught, 'drops everything', 'drop everything') + '!' : 'It wakes to an empty pantry');
        T.banner('It wakes!', w.caught.length ? who(w.caught, 'dropped everything', 'dropped everything') : 'Nobody was caught', 'bad', 1700); await b.sleep(350);
        for (const p of w.caught) { const s = B.seat[p]; if (!s) continue; B.put(p, 'caught'); B.num(p, 0, true); if (w.lost[p]) { T.float(s.sk, '−' + w.lost[p], 'bad'); const q = at(s.sk); Art.fx.sparkle(q.x, q.y, { color: '#d9b074', count: 10 }); } B.die(p, null); } B.meText();
      }
      b.hurry(); await b.wait(3800);
    }
  };

  UI.registerChallenge('pantry', {
    pitch: ['Fill your bag while the cook-golem snores.', 'Slip out in time, or drop everything when it wakes at 12.'],
    caption: 'Stay for more, or slip out before it wakes?',
    note(r, aw) {
      if (aw && aw.extra && (aw.extra.caught || []).includes(r.p)) return 'Caught by the golem · dropped the lot';
      const L = (Net.state && Net.state.log) || []; let rd = 0; for (const e of L) if (e.t === 'pantry-slip' && e.who.includes(r.p) && (!aw || aw.ci == null || e.ci === aw.ci)) rd = e.round;
      return (rd ? 'Slipped out in round ' + rd : 'Stayed until dawn') + ' · ' + plural(r.score, 'crumb');
    },
    mount, steps, beats,
    watch: { choose(T, st, v, B) { const w = st.who.filter(p => !isMe(p)); T.say(B && B.seat && B.seat[v.me] && B.seat[v.me].w === 'out' ? 'Safe outside. ' + (w.length === 1 ? nm(w[0]) + ' is' : w.length + ' are') + ' still in there…' : 'The others are deciding'); return {}; } },
    demo(el, T) {
      return T.loop(el, async s => {
        const cap = h('b.dm-c'), R = rackOf(12), g = h('div.py-gol', null, golem(), zzz());
        const mk = (col, n) => { const c = Art.playerColor(col), b = h('b', null, String(n)), e = vars(h('span.py-cs', null, sack(), b), { '--pc': c.c, '--pd': c.d, '--pl': c.l, '--g': 1 }); e.b = b; return e; };
        const S = [mk(0, 4), mk(3, 7), mk(1, 3)], set = (i, n) => { S[i].b.textContent = n; again(S[i], 'burst'); }, snore = n => R.pans.forEach((p, i) => { const on = i < n; if (on && !p.classList.contains('yg')) again(p, 'ys'); p.classList.toggle('yg', on); });
        el.append(h('div.py-dm', null, R.el, h('div.py-dr', null, g, h('div.py-db', null, S), h('span.py-dd', null, doorArt()))), cap);
        snore(4); cap.textContent = 'Fill your bag while the cook-golem snores'; await s(2600);
        snore(9); [8, 12, 6].forEach((n, i) => set(i, n)); cap.textContent = 'Every shelf fills it. Every snore rings the pans'; await s(2800);
        S[1].classList.add('gone'); cap.textContent = 'Slip out, and your 12 are safe'; await s(2700);
        snore(12); g.classList.add('awake'); set(0, 0); set(2, 0); S[0].classList.add('lost'); S[2].classList.add('lost'); cap.textContent = 'At 12 it wakes: everyone inside drops the lot'; await s(3300);
        cap.innerHTML = 'Out in time with 12: <u>first place</u>'; await s(2700);
      });
    }
  });
})();
