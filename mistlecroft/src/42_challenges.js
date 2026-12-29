/* ==========================================================================
   MISTLECROFT — the ten other challenges (CHALLENGES builder). Each has its own playing board, a tactile way to
   choose, a reveal on the shared timeline, a demo for the title card and a note for the results.
   Built on the registry of src/41_table.js (read its header first). Styles: src/42_challenges.css.
   In this file: the shared parts (also offered to other files as UI.ChKit) and Gargoyle's Wager.
   The other nine each have their own pair of files, src/42x_<id>.js and src/42x_<id>.css: market spire cauldron warding
   mirrors pantry beast rune tug. The build joins them after this file.
   Things you can tap to choose carry data-pick, so the browser tests can play every screen.
   ========================================================================== */
(function () {
  'use strict';
  if (!UI.Table || !UI.registerChallenge) return;
  const T = UI.Table, C = T.C, K = T.K, H = T.H, vars = Art.vars, isMe = T.isMe, P = T.P, snd = T.snd, buzz = T.buzz, icon = T.icon, anim = T.anim;
  const plural = T.plural, join = T.join, signed = T.signed, tapOn = T.tapOn;

  /* ================================================================== SHARED PARTS */
  let uidN = 0; const uid = p => p + (++uidN).toString(36);
  const k = (key, d) => (K[key] == null ? d : K[key]);
  const sum = l => l.reduce((a, b) => a + b, 0);
  const node = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const ic = (n, s) => h('i.cic', { html: Art.icon(n, s || 16) });
  const nm = pid => P(pid).name;
  const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));
  const pop = (el, big) => anim(el, [{ transform: 'scale(.5)', opacity: 0 }, { transform: `scale(${big || 1.18})`, opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 420, fill: 'none' });
  const again = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  const at = el => Art.fx.center(el);
  const cols = pid => ({ '--pc': T.color(pid).c, '--pd': T.color(pid).d, '--pl': T.color(pid).l });
  /** the newest event of a kind in tonight's log that I may see: for the results screen, when the challenge itself is gone */
  const lastEv = t => { const L = (Net.state && Net.state.log) || []; for (let i = L.length - 1; i >= 0; i--) if (L[i].t === t && (!L[i].vis || L[i].vis.includes(T.v.me))) return L[i]; return null; };
  /** what comes later in this same script: a reveal can already prepare what the next beat will show */
  const later = t => T.eventsOf(T.playing || T.v.seq).find(e => e.t === t) || null;
  /** wax seals on the seats of everyone who has locked in (never what they locked). seat[pid].lk is the empty box for it */
  const locker = (seat, types) => v => {
    const st = v.step, on = st && (types || ['choose']).includes(st.type);
    for (const p in seat) { const s = seat[p]; if (!s.lk || isMe(p)) continue; const lk = !!(on && P(p).locked && st.who.includes(p)); if (s.on === lk) continue; s.on = lk; s.lk.innerHTML = ''; if (s.el) s.el.classList.toggle('sealed', lk); if (lk) { const x = Art.seal({ color: T.color(p).d, glyph: 'spark', size: 30 }); x.classList.add('seal-stamp'); s.lk.appendChild(x); snd('seal', { vol: .3 }); } }
  };
  /** Second Look: open what I may see on the board, then the same controls as before with "keep" as the default */
  const second = (choose, show) => (T, c, v, B) => {
    const own = v.ch.choices[v.me]; if (!T.sel.__p) { Object.assign(T.sel, clone(own || {}), { __p: 1 }); }
    const ctl = choose(T, c, v, B, true), cur = ctl.value() || {}, was = JSON.stringify(own ? Object.fromEntries(Object.keys(cur).map(q => [q, own[q] === undefined ? cur[q] : own[q]])) : cur), same = () => JSON.stringify(ctl.value.v()) === was, ids = Object.keys(c.info || {});   // `was` is what I sealed, not the saved draft: after a refresh a change already made must still read as a change
    const val = ctl.value; ctl.value = () => same() ? null : val(); ctl.value.v = val; ctl.label = () => same() ? 'Keep my choice' : 'Change it'; ctl.casts = false;
    snd('glow'); buzz(H.double); show(B, c.info || {}, v); T.say('Second Look: ' + (show.say ? show.say(c.info || {}, v) : join(ids.map(T.name)) + ' lies open before you')); return ctl;
  };
  /** a small round token of a player, for boards */
  const token = (p, size, cls) => vars(h('span.ctk' + (cls ? '.' + cls : ''), null, T.avatar(p, size || 30)), cols(p));
  /* the same parts for the challenges that live in their own files (src/42x_<id>.js): const { node, locker, second, … } = UI.ChKit */
  /** a Tweak window on a single die says "Keep it", not "Keep them" */
  const keepIt = (ctl, n) => { const l = ctl.label; if (n === 1 && typeof l === 'function') ctl.label = () => { const t = l(); return t === 'Keep them' ? 'Keep it' : t; }; return ctl; };
  UI.ChKit = { keepIt, uid, k, sum, node, ic, nm, clone, pop, again, at, cols, lastEv, later, locker, second, token };

  /* ================================================================== GARGOYLE'S WAGER
     Everybody has a stone gargoyle: the die between its wings is on show, the other two lie under them. A line of stars
     counts what is known, takes my guess, and climbs star by star when the wings lift. */
  const WING = 'M58 33C44 19 20 16 5 30 11 41 8 57 3 75 12 68 21 68 27 75 33 68 41 68 47 75 50 69 54 67 58 70Z';
  function gargoyle(p, big) {
    const g = uid('gg'), w = side => `<g class="gw ${side}"><path d="${WING}" fill="url(#${g})" stroke="#191a2b" stroke-width="1.6"/><path d="M57 35C42 34 24 40 6 30M57 38C44 44 34 58 27 75M57 41C51 50 48 62 47 75" fill="none" stroke="#20222f" stroke-opacity=".7" stroke-width="2"/><path d="M56 34C43 22 22 18 7 30" fill="none" stroke="#c9d3dc" stroke-opacity=".55" stroke-width="1.3"/></g>`;
    return node(`<svg class="gar${big ? ' big' : ''}" viewBox="0 -8 120 88" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#9aa2ad"/><stop offset=".45" stop-color="#686f82"/><stop offset="1" stop-color="#383b52"/></linearGradient></defs>
      ${w('l')}<g transform="matrix(-1 0 0 1 120 0)">${w('r')}</g>
      <g class="gh"><path d="M46 17C41 8 41-1 45-6 47 3 51 8 55 10M74 17C79 8 79-1 75-6 73 3 69 8 65 10" fill="#c8c0a4" stroke="#191a2b" stroke-width="1.4"/><path d="M45 20C38 16 33 15 28 16 32 24 38 28 45 28ZM75 20C82 16 87 15 92 16 88 24 82 28 75 28Z" fill="#5d6478" stroke="#191a2b" stroke-width="1.4"/>
      <path d="M44 18C46 8 53 5 60 5S74 8 76 18C77 28 71 38 60 40 49 38 43 28 44 18Z" fill="url(#${g})" stroke="#191a2b" stroke-width="1.6"/><path d="M57 25 60 21 63 25 61 29H59ZM49 30C54 36 66 36 71 30 69 33 68 33.500 66.500 33.800L65 31.800 63 34.500H57L55 31.800 53.500 33.800C52 33.500 51 33 49 30Z" fill="#1c1d2c"/><path d="M47 15 57 19M73 15 63 19" stroke="#191a2b" stroke-width="2.4" stroke-linecap="round"/>
      <path class="gey" d="M48.500 18.500 56.500 21.500C55 24.500 50 24 48.500 18.500ZM71.500 18.500 63.500 21.500C65 24.500 70 24 71.500 18.500Z"/></g></svg>`);
  }
  const isStar = f => f >= 5;
  /** the line of stars, 0…max. api: known(n, hidden) · value(n) · tokens({pid: guess}) · count(n) */
  function starLine(max) {
    const PAY = k('WAGER_SCORES', [10, 6, 3]), n = max + 1, big = h('b.wl-n'), unit = h('span.wl-u'), tr = h('div.wl-t'), toks = h('div.wl-k'), beam = h('div.wl-b', null, [2, 1, 0, 1, 2].map(d => h('i', { 'data-d': d }, String(PAY[d])))), S = [], el = vars(h('div.wl', { 'data-m': max }, h('div.wl-h', null, big, unit), h('div.wl-c', null, beam, h('span.wl-pay', null, 'Exact ', h('b', null, String(PAY[0])), ' · 1 off ', h('b', null, String(PAY[1])), ' · 2 off ', h('b', null, String(PAY[2]))), tr, toks)), { '--n': n });
    for (let i = 0; i < n; i++) { const s = h('span.wl-s', { 'data-i': i }, i ? h('i', { html: Art.icon('star', 22) }) : h('u', null, '0')); S.push(s); tr.appendChild(s); }
    let val = null, onSet = null;
    const x = i => (i + .5) / n * 100 + '%', from = e => { const b = tr.getBoundingClientRect(); return clamp(Math.floor((e.clientX - b.left) / b.width * n), 0, max); };
    const c = $('.wl-c', el); let drag = false; const go = e => { const i = from(e); if (i !== val) onSet(i); };
    c.addEventListener('pointerdown', e => { if (!onSet) return; drag = true; try { c.setPointerCapture(e.pointerId); } catch (er) {} go(e); }); c.addEventListener('pointermove', e => { if (drag && onSet) go(e); }); ['pointerup', 'pointercancel'].forEach(t => c.addEventListener(t, () => { drag = false; }));
    const api = { el, max, big,
      on(f) { onSet = f; el.classList.toggle('live', !!f); },
      head(a, b) { big.textContent = a; unit.textContent = b || ''; },
      known(a, hid) { S.forEach((s, i) => { s.classList.toggle('kn', i > 0 && i <= a); s.classList.toggle('no', i > a + hid); s.classList.toggle('low', i < a); }); },
      value(i) { val = i; beam.style.left = i == null ? '' : x(i); el.classList.toggle('set', i != null); beam.querySelectorAll('i').forEach((q, j) => { const v = i + j - 2; q.style.visibility = v < 0 || v > max ? 'hidden' : ''; }); S.forEach((s, j) => s.classList.toggle('at', j === i)); },
      tokens(g, animate) { toks.innerHTML = ''; api.tk = {}; const st = {}; Object.keys(g).forEach((p, i) => { const v = g[p], d = st[v] = (st[v] || 0) + 1; const t = api.tk[p] = vars(h('span.wl-p' + (isMe(p) ? '.me' : ''), { 'data-g': v }, T.avatar(p, 30)), Object.assign({ '--x': x(v), '--d': d - 1 }, cols(p))); toks.appendChild(t); if (animate) anim(t, [{ transform: 'translate(-50%,-46px) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,4px) scale(1.06)', opacity: 1, offset: .7 }, { transform: 'translate(-50%,0)', opacity: 1 }], { duration: 480, delay: i * 60 }); }); el.classList.toggle('toks', Object.keys(g).length > 0); vars(el, { '--dep': Math.max(1, ...Object.values(st)) }); },
      count(c) { api.known(c, max); S.forEach((s, i) => s.classList.toggle('no', false)); api.head(c, c === 1 ? 'Star' : 'Stars'); for (const p in api.tk || {}) api.tk[p].classList.toggle('gone', +api.tk[p].dataset.g < c - 2); },
      scores(sc) { const by = {}; for (const p in api.tk) { const g = +api.tk[p].dataset.g; by[g] = by[g] || [0, sc[p]]; by[g][0]++; } for (const g in by) { const c2 = vars(h('b.wl-x' + (by[g][1] ? '' : '.zero'), null, by[g][1] ? '+' + by[g][1] : '0'), { '--x': x(+g), '--d': by[g][0] }); toks.appendChild(c2); pop(c2); } },
      starEl: i => S[Math.min(i, max)] };
    return api;
  }
  const BLUFFS = ['“Not a single Star. Honestly.”', '“Somebody here has three.”', '“I would guess low, if I were you.”', '“Would I lie to you?”', '“Two under my wings. Trust me.”', '“This is the best roll of my life.”', '“Look at that face. That is a liar.”'];
  UI.registerChallenge('wager', {
    pitch: ['Roll three dice in secret, and show the table just one.', 'Then guess how many Stars, the fives and sixes, there are on all the dice, shown and hidden.'],
    caption: 'Show one, hide two, trust nobody.',
    note: r => { const e = lastEv('wager'); if (!e) return ''; const g = e.guesses[r.p], d = Math.abs(g - e.actual); return 'Guessed ' + g + (d ? ', off by ' + d : ', spot on') + ' · ' + plural(r.score, 'point'); },
    mount(T, v) {
      const me = v.me, riv = T.rivals().map(p => p.id), N = v.players.length, el = h('div.wg', { 'data-n': riv.length }), row = h('div.wg-r'), seat = {};
      const fig = (p, big) => { const s = seat[p] = { shown: null, die: [], pos: [0, 1, 2] }; const sz = big ? (window.innerHeight < 700 ? 50 : 72) : N === 2 ? 52 : 33; s.die = [0, 1, 2].map(i => T.die(null, { size: sz, pid: p, yaw: [-.16, .1, .2][i] })); s.slot = s.die.map((d, i) => h('span.wg-d', { 'data-i': i, 'data-at2': p }, d, h('i.wg-st', { html: Art.icon('star', big ? 22 : 15) })));
        s.gar = gargoyle(p, big); s.fig = h('div.wg-f', null, h('div.wg-u', null, s.slot), s.gar); return s; };
      riv.forEach(p => { const s = fig(p); s.lk = h('span.wg-lk'); s.el = vars(h('div.wg-g', { 'data-at': p }, s.fig, h('div.wg-n', null, T.avatar(p, 30), h('b', null, nm(p)), s.lk)), cols(p)); row.appendChild(s.el); });
      const m = fig(me, true); m.cap = h('div.wg-cap'); m.el = vars(h('div.wg-me', { 'data-at': me }, m.fig, m.cap), cols(me));
      const line = starLine(3 * N), foot = h('p.wg-ft'), mid = h('div.wg-m', null, line.el, foot); el.append(row, mid, m.el);
      const place = p => { const s = seat[p]; s.slot.forEach((e, i) => { const mid2 = s.shown; e.dataset.x = mid2 == null ? i : i === mid2 ? 1 : (i < mid2 ? i === 0 ? 0 : 0 : 2); }); if (s.shown != null) { const o = [0, 1, 2].filter(i => i !== s.shown); s.slot[o[0]].dataset.x = 0; s.slot[o[1]].dataset.x = 2; } };
      const face = (p, i, f) => { const s = seat[p], d = s.die[i]; if (d.face !== f) d.set(f); s.slot[i].classList.toggle('star', f != null && isStar(f)); s.slot[i].classList.toggle('none', f == null); };
      const api = { el, seat, line, hidesRivals: true, popY: '40%', isWager: true,
        dice(p, faces) { faces.forEach((f, i) => face(p, i, f)); },
        show(p, i, f, quiet) { const s = seat[p]; if (!s) return; const ch = s.shown !== i; s.shown = i; if (f != null) face(p, i, f); s.slot.forEach((e, j) => e.classList.toggle('show', j === i)); s.fig.classList.toggle('shut', i != null); place(p); if (ch && !quiet && !isMe(p)) pop(s.slot[i]); },
        open(p, faces, now) { const s = seat[p]; if (faces) api.dice(p, faces); s.fig.classList.add('open'); s.fig.classList.toggle('now', !!now); },
        stage(x) { el.dataset.s = x; },
        cap(t) { m.cap.textContent = t || ''; }, foot(t) { foot.textContent = t || ''; },
        dieEl: (p, ref) => seat[p] && seat[p].die[+ref[1]],
        hidden: v2 => 2 * riv.length, seen(v2) { const mine = (v2.ch.rolls[me] || {}).dice || []; let n = mine.filter(isStar).length; for (const p of riv) { const s = (v2.ch.shown || {})[p]; if (s && s.face && isStar(s.face)) n++; } return n; },
        update(v2) { api.locks(v2); if (v2.ch && v2.ch.id === 'wager') for (const p of riv) { const s = (v2.ch.shown || {})[p]; if (s && s.face != null && seat[p].shown == null) api.show(p, s.die, s.face); } },
        sync(v2) { const ch = v2.ch; if (!ch || ch.id !== 'wager') return; const r = ch.rolls[me], t = v2.step && v2.step.type; api.stage(t === 'tweak' ? 'roll' : t === 'show' ? 'show' : t === 'talk' ? 'talk' : 'guess');
          if (r) api.dice(me, r.dice); for (const p in seat) { seat[p].fig.classList.remove('open', 'now'); const s = (ch.shown || {})[p]; if (s && s.face != null) api.show(p, s.die, s.face, true); else if (p !== me) { api.dice(p, [null, null, null]); seat[p].fig.classList.add('shut'); } }
          if (ch.revealed) { for (const p in ch.rolls) api.open(p, ch.rolls[p].dice, true); const g = {}; for (const p in ch.choices) g[p] = ch.choices[p].guess; line.tokens(g); } line.known(api.seen(v2), api.hidden(v2)); api.locks(v2); },
        destroy() { line.on(null); clearInterval(api.tm); } };
      api.locks = locker(seat); for (const p in seat) place(p); riv.forEach(p => { api.dice(p, [null, null, null]); seat[p].fig.classList.add('shut'); }); api.stage('roll'); return api;
    },
    steps: {
      tweak(T, c, v, B) { const s = B.seat[v.me]; return T.tweakCtl(c, { dice: s.die.map((d, i) => ({ ref: 'd' + i, el: d, hit: s.slot[i] })), title: 'Fives and sixes are Stars. Reroll a die for a Spark?' }); },
      show(T, c, v, B) {
        const s = B.seat[v.me], S = T.sel, f = s.die.map(d => d.face); B.stage('show');
        const paint = () => { if (S.die == null) { T.say('Tap the die you will show the table'); B.cap('The other two stay under your wings'); return; } B.show(v.me, S.die, f[S.die], true); const hid = f.filter((x, i) => i !== S.die && isStar(x)).length; T.say(isStar(f[S.die]) ? 'They will see a Star' : 'They will see a ' + f[S.die] + ', no Star'); B.cap(hid ? 'You hide ' + plural(hid, 'Star') : 'You hide nothing but blanks'); };
        s.slot.forEach((e, i) => { e.dataset.pick = '1'; e.onclick = () => { if (T.ctl && T.ctl.locked) return; S.die = i; snd('flip', { vol: .6 }); buzz(10); s.slot.forEach((x, j) => x.classList.toggle('on', j === i)); paint(); T.changed(); }; }); B.el.classList.add('pick'); paint();
        return { valid: () => S.die != null, value: () => ({ die: S.die }), label: () => S.die == null ? 'Which one?' : 'Show the ' + f[S.die], hint: 'Tap one of your dice', destroy() { B.el.classList.remove('pick'); s.slot.forEach(e => { delete e.dataset.pick; e.onclick = null; e.classList.remove('on'); }); } };
      },
      talk(T, c, v, B) {
        B.stage('talk'); T.say('Table talk: persuade them, or mislead them'); B.cap('Only you can see these'); const q = h('p.wg-q'), box = h('div.wg-say', null, h('span.lbl', null, 'You could say'), q); $('.wg-m', B.el).prepend(box); let i = Math.floor(Math.random() * BLUFFS.length); const turn = () => { q.textContent = BLUFFS[i++ % BLUFFS.length]; anim(q, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 500, fill: 'none' }); }; turn(); const tm = setInterval(turn, 5200);
        return { kind: 'ready', label: 'I have my number', valid: () => true, destroy() { clearInterval(tm); box.remove(); } };
      },
      choose: wagerGuess, peek: second(wagerGuess, Object.assign((B, info) => { for (const p in info) B.open(p, info[p].dice); }, { say: info => 'you lift ' + join(Object.keys(info).map(p => nm(p) + '’s')) + ' wings' }))
    },
    beats: {
      async roll(T, b, B) {
        const e = b.find('wager-dice'), me = T.v.me; if (!e || !B) return; B.stage('roll'); const s = B.seat[me]; T.say('Three dice each, for your eyes only'); s.fig.classList.remove('shut', 'open'); s.shown = null; B.show(me, null);
        await b.wait(250); snd('whoosh', { vol: .3 }); await T.roll(s.die.map((d, i) => ({ el: d, face: e.dice[i], color: T.dieColor(me), main: true, delay: i * 90 })), { duration: 1800 }); B.dice(me, e.dice); b.hurry(); const n = e.dice.filter(isStar).length; if (n) snd('point'); T.say(n ? plural(n, 'Star') + ' for you: every five and six is one' : 'No Stars for you: only fives and sixes count'); await b.wait(4300);
      },
      async tweaks(T, b, B) {
        const ch = b.ch, me = T.v.me; if (!B || !ch) return; const show = T.playTweaks(b, B), r = ch.rolls[me]; if (r && r.dice.some((f, i) => f !== B.seat[me].die[i].face)) { await T.roll(r.dice.map((f, i) => ({ el: B.seat[me].die[i], face: f, color: T.dieColor(me), main: true, i })).filter((x, i) => B.seat[me].die[i].face !== x.face), { duration: 950 }); B.dice(me, r.dice); } else await Promise.race([show, b.sleep(1200)]);
      },
      async reveal(T, b, B) {
        const e = b.find('reveal'); if (!e || !B) return; T.ctlEl.innerHTML = ''; B.stage('open'); B.foot(''); B.cap(''); B.line.on(null); B.line.value(null); B.line.known(0, 99); B.line.head('?', 'Stars'); for (const p in B.seat) if (B.seat[p].lk) { B.seat[p].lk.innerHTML = ''; B.seat[p].on = false; }
        T.say('Every guess on the line…'); snd('heartbeat'); buzz(H.heart); await b.wait(800); snd('heartbeat', { vol: 1.1 }); snd('drumroll', { vol: .3 }); await b.wait(1300); const g = {}; T.order().forEach(p => { if (e.choices[p.id]) g[p.id] = e.choices[p.id].guess; }); B.line.tokens(g, true); snd('reveal', { vol: .7 }); buzz(H.double); await b.wait(2150); T.say('Now lift the wings'); await T.playCasts(b, b.all('cast').filter(x => x.when !== 'tweak'));
      },
      async score(T, b, B) {
        const e = b.find('wager'); if (!e || !B) return; T.ctlEl.innerHTML = ''; B.stage('open'); if (!Object.keys(B.line.tk || {}).length) B.line.tokens(e.guesses); T.say('Now lift the wings'); let n = 0; B.line.count(0);
        const order = T.order().map(p => p.id).filter(p => e.dice[p]).sort((x, y) => e.stars[x] - e.stars[y] || (isMe(x) ? -1 : 1)), st = Math.min(560, 2350 / order.length);
        for (let i = 0; i < order.length; i++) { const p = order[i], s = B.seat[p]; await b.wait(100 + i * st); B.show(p, e.shown[p] == null ? 1 : e.shown[p], e.dice[p][e.shown[p] == null ? 1 : e.shown[p]], true); B.open(p, e.dice[p]); snd('whoosh', { vol: .25, pitch: 1.3 });
          const st2 = e.dice[p].map((f, j) => [f, j]).filter(x => isStar(x[0])); if (st2.length) await b.wait(100 + i * st + Math.min(240, st * .45)); for (const [, j] of st2) { n++; again(s.slot[j], 'burst'); const q = at(s.slot[j]); Art.fx.sparkle(q.x, q.y, { color: '#ffe08a', count: 7 }); Art.fx.glowTo(s.slot[j], at(B.line.starEl(n)), { count: 2, color: '#ffe08a' }); } if (st2.length) { B.line.count(n); again(B.line.big, 'bump'); snd('point', { vol: .6, pitch: .7 + n * .05 }); buzz(8); } }
        await b.wait(2750); B.line.count(e.actual); const c = at(B.line.big); Art.fx.burst(c.x, c.y, { color: '#ffd27a', radius: 130, count: 24 }); snd('gong', { vol: .4, pitch: 1.5 }); const won = Object.keys(e.score).filter(p => Math.abs(e.guesses[p] - e.actual) === 0);
        T.say(won.length ? join(won.map(T.name)) + (won.length === 1 && !isMe(won[0]) ? ' called' : ' called') + ' it exactly!' : 'Nobody called it exactly'); for (const p in B.line.tk) { const d = Math.abs(e.guesses[p] - e.actual), t = B.line.tk[p]; t.classList.remove('gone'); t.classList.add(d ? d > 2 ? 'gone' : 'near' : 'hit'); } B.line.scores(e.score); if (won.includes(T.v.me)) { snd('success'); buzz(H.surge); } else if (e.score[T.v.me]) snd('point'); else snd('miss', { vol: .5 }); b.hurry(); await b.wait(3950);
      }
    },
    demo(el, T) {
      return T.loop(el, async s => {
        const cap = h('b.dm-c'), mk = (id, col, faces) => { const f = h('div.wg-f.shut', null, h('div.wg-u', null, faces.map((x, i) => h('span.wg-d' + (i === 1 ? '.show' : ''), { 'data-x': i }, Art.die(x, { size: 27, color: 'p' + col, yaw: .1 }), h('i.wg-st', { html: Art.icon('star', 13) })))), gargoyle(null)); const c = Art.playerColor(col); return vars(h('div.wg-g.dm-g', null, f), { '--pc': c.c, '--pd': c.d, '--pl': c.l }); };
        const F = [[6, 2, 1], [2, 5, 5], [3, 1, 4]], G = F.map((f, i) => mk(['fox', 'owl', 'hare'][i], [0, 3, 1][i], f)); el.append(h('div.dm.wg-dm', null, G), cap); cap.textContent = 'Each gargoyle shows one die and hides two'; await s(3000); cap.textContent = '“I have no Stars at all. Honestly.”'; G[1].classList.add('talk'); await s(2700); G[1].classList.remove('talk'); cap.textContent = 'You guess: 3 Stars in all'; await s(2300); let n = 0;
        for (let i = 0; i < 3; i++) { $('.wg-f', G[i]).classList.add('open'); F[i].forEach((x, j) => { if (isStar(x)) { n++; $$('.wg-d', G[i])[j].classList.add('star', 'burst'); } }); cap.textContent = 'Wings up… ' + n; await s(1000); } cap.innerHTML = '3 it is: spot on, <u>+10</u>'; await s(3000);
      });
    }
  });
  function wagerGuess(T, c, v, B) {
    const f = c.fields[0], S = T.sel, L = B.line, seen = B.seen(v), hid = B.hidden(v); B.stage('guess'); L.known(seen, hid); B.cap('Only you can see these');
    const paint = () => { const g = S.guess; if (g == null) { L.head('?', 'Stars in all'); L.value(null); T.say('How many Stars on all the dice, shown and hidden?'); } else { L.head(g, g === 1 ? 'Star in all' : 'Stars in all'); L.value(g); T.say(g < seen ? 'You can already see ' + seen : g > seen + hid ? 'More than there can be' : g === seen ? 'You say nobody is hiding a Star' : 'You say they hide ' + plural(g - seen, 'Star')); } dn.disabled = g != null && g <= f.min; up.disabled = g != null && g >= f.max; };
    const set = g => { if (T.ctl && T.ctl.locked) return; g = clamp(g, f.min, f.max); if (g === S.guess) return; const was = S.guess; S.guess = g; snd('tick', { vol: .8, pitch: 1 + g / f.max * .8 }); buzz(6); paint(); if (was != null) anim(L.big, [{ transform: `translateY(${g > was ? 10 : -10}px)`, opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 200, fill: 'none' }); T.changed(); };
    const base = () => S.guess == null ? seen + Math.round(hid / 3) : S.guess, dn = h('button.sp-b', { 'data-pick': 1, 'aria-label': 'Fewer Stars', html: Art.icon('minus', 24), onclick: () => set(S.guess == null ? base() : S.guess - 1) }), up = h('button.sp-b', { 'data-pick': 1, 'aria-label': 'More Stars', html: Art.icon('plus', 24), onclick: () => set(S.guess == null ? base() : S.guess + 1) }), head = $('.wl-h', L.el); head.prepend(dn); head.append(up);
    B.foot(plural(seen, 'Star') + ' in sight, ' + plural(hid, 'die', 'dice') + ' hidden'); L.on(set); paint();
    return { valid: () => S.guess != null, value: () => ({ guess: S.guess }), label: () => S.guess == null ? 'Make your guess' : 'Call ' + plural(S.guess, 'Star'), hint: 'Tap a star on the line', onLock() { L.on(null); head.classList.add('quiet'); }, onUnlock() { L.on(set); head.classList.remove('quiet'); }, destroy() { L.on(null); dn.remove(); up.remove(); head.classList.remove('quiet'); B.foot(''); } };
  }
})();
