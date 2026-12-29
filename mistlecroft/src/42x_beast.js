/* MISTLECROFT — The Sulking Beast (CHALLENGES builder). The beast lies curled in its nest inside a ring of six dishes, one for each
   ingredient: every dish my nose rules out gets a claw-scratch that only I can see. Above it stands the price of waiting (9, then 7,
   then 5), and at the end a lamp runs round the ring before it stops on the craving. Styles: src/42x_beast.css. */
(function () {
  'use strict';
  if (!UI.Table || !UI.registerChallenge || !UI.ChKit) return;
  const T = UI.Table, C = T.C, K = T.K, H = T.H, vars = Art.vars, isMe = T.isMe, P = T.P, snd = T.snd, buzz = T.buzz, icon = T.icon, anim = T.anim;
  const { keepIt, node, locker, second, token, cols, pop, again, at, lastEv, later, k, sum, uid, ic, nm, clone } = UI.ChKit;
  const plural = T.plural, join = T.join;
  void K; void P; void icon; void sum; void ic; void anim;

  /* ------------------------------------------------------------------ the numbers and the names */
  /* five or six players on a small phone: the short form of a text */
  const crowded = () => SMALL.matches && T.rivals().length > 3;
  const ING = (C.ingredientOrder && C.ingredientOrder.length === 6 ? C.ingredientOrder : Object.keys(C.ingredients)).slice(0, 6);
  const iname = id => (C.ingredients[id] || {}).name || String(id), icol = id => (C.ingredients[id] || {}).color || '#ffe38a';
  const SC = () => k('BEAST_SCORES', [9, 7, 5]), RN = () => k('BEAST_ROUNDS', 3), TWO = () => k('BEAST_TWO_FROM', 5), BOND = () => k('BEAST_BOND', 2);
  const clueWord = f => (f >= 6 ? 'two clues and a Spark' : f >= TWO() ? 'two clues' : 'one clue'), Cap = t => t[0].toUpperCase() + t.slice(1);
  const DIE_RULE = () => crowded() ? 'Sniff: 1 to ' + (TWO() - 1) + ' rules out one, ' + TWO() + ' or 6 two; a 6 adds a Spark.' : 'A Sniff rolls one die: 1 to ' + (TWO() - 1) + ' rules out one ingredient, ' + TWO() + ' or 6 rules out two, and a 6 also gives a Spark.';
  const SMALL = window.matchMedia ? window.matchMedia('(max-height:700px) and (orientation:portrait)') : { matches: false };   // there the line above the board goes too, when room is short
  const faceOf = r => (r && r.dice && r.dice.length ? r.dice[0] : null), totalOf = r => (r && r.dice ? Math.max(0, r.dice[0] + (r.extra || []).reduce((a, b) => a + b, 0) + (r.bonus || 0) - (r.hex || 0)) : 0);
  const rolled = r => { const f = faceOf(r), t = totalOf(r); return 'You rolled ' + f + (t !== f ? ', makes ' + t : ''); };

  /* what a Second Look showed me stays true for the rest of this challenge, so the board keeps it: { key, seq, by: { rival: [ruled out] } } */
  const MEM = {};
  const memKey = v => ((Net.state && Net.state.room && Net.state.room.id) || 'room') + ':' + (v.ch ? v.ch.n : 0);
  const forget = v => { delete MEM[memKey(v)]; try { sessionStorage.removeItem('mc-sb'); } catch (e) {} };
  const recall = v => { const key = memKey(v); let m = MEM[key]; if (!m) { try { m = JSON.parse(sessionStorage.getItem('mc-sb') || 'null'); } catch (e) { m = null; } if (!m || m.key !== key) return null; MEM[key] = m; } if (v.seq != null && m.seq > v.seq) { forget(v); return null; } return m; };
  const remember = (v, info) => { const key = memKey(v), m = MEM[key] = recall(v) || { key, seq: v.seq || 0, by: {} }; for (const p in info) m.by[p] = ((info[p] || {}).not || []).slice(); try { sessionStorage.setItem('mc-sb', JSON.stringify(m)); } catch (e) {} return m; };

  /* ------------------------------------------------------------------ the drawings */
  const SCRATCH = '<svg class="sb-x" viewBox="0 0 60 60" aria-hidden="true"><path d="M15 7C23 21 27 36 24 54M29 4C37 19 41 34 38 53M43 7C50 19 53 32 50 49"/></svg>';
  /** the beast, curled up with its head on its tail. set(''|'peek'|'sniff'|'wake'|'glad'|'no') */
  function beastSvg() {
    const g = uid('sb'), cx = 116, cy = 92, rx = 86, ry = 60, n = 30; let fur = 'M' + (cx - rx) + ' ' + (cy + 10);
    for (let i = 0; i <= n; i++) { const a = Math.PI * (1 + i / n), r = i % 2 ? 1.1 : .96, lean = i % 2 ? -.05 : 0; fur += 'L' + (cx + rx * r * Math.cos(a + lean)).toFixed(1) + ' ' + (cy + ry * r * Math.sin(a + lean)).toFixed(1); }
    fur += 'L' + (cx + rx) + ' ' + (cy + 10) + 'Q' + (cx + rx - 4) + ' ' + (cy + 44) + ' ' + cx + ' ' + (cy + 46) + 'Q' + (cx - rx + 4) + ' ' + (cy + 44) + ' ' + (cx - rx) + ' ' + (cy + 10) + 'Z';
    const el = node(`<svg class="sb-bs" viewBox="0 0 232 160" aria-hidden="true"><defs>
      <linearGradient id="${g}" x1="0" y1="0" x2=".25" y2="1"><stop offset="0" stop-color="#9aa7c2"/><stop offset=".5" stop-color="#5b6787"/><stop offset="1" stop-color="#2b3152"/></linearGradient>
      <linearGradient id="${g}t" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#55617f"/><stop offset="1" stop-color="#a9b5cd"/></linearGradient></defs>
      <ellipse cx="116" cy="140" rx="106" ry="17" fill="#2a1d14"/><path d="M14 136l52 12M38 150l64-9M92 152l72-7M152 150l56-14M22 146l38-11M124 142l66 9M70 138l44 12" fill="none" stroke="#6e5234" stroke-width="3.4" stroke-linecap="round"/>
      <g class="sb-bo"><path d="${fur}" fill="url(#${g})" stroke="#14172c" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M70 62c14-14 40-20 62-16M92 84c20-10 52-10 76 2M150 60c14 4 26 14 32 28" fill="none" stroke="#fff" stroke-opacity=".13" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M104 126c30 10 70 6 92-14-4 22-28 30-58 30-16 0-28-6-34-16Z" fill="#14172c" fill-opacity=".32"/>
        <path d="M118 70l7 5M140 62l7 5M162 70l7 5M106 92l7 5M132 88l7 5M158 94l7 5M180 84l6 6M148 110l7 4M172 108l6 5" fill="none" stroke="#14172c" stroke-opacity=".3" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M76 46c8-13 26-18 42-13 13-7 32-3 40 9-15 5-24 2-37 5-15 6-30 6-45-1Z" fill="#5f9a6c"/><path d="M84 42c8-7 20-9 30-6M124 36c10-3 20-1 27 5" fill="none" stroke="#a6d79a" stroke-width="2.6" stroke-linecap="round" stroke-opacity=".8"/>
        <path d="M100 34v-9M141 33v-7" stroke="#efe2c2" stroke-width="3.2" stroke-linecap="round"/><ellipse cx="100" cy="24" rx="7.5" ry="4.6" fill="#e39a62"/><ellipse cx="141" cy="25" rx="6" ry="3.8" fill="#f0c27a"/>
        <path d="M204 100c-4 30-62 40-112 30" fill="none" stroke="#14172c" stroke-width="29" stroke-linecap="round"/><path d="M204 100c-4 30-62 40-112 30" fill="none" stroke="url(#${g}t)" stroke-width="25" stroke-linecap="round"/>
        <path d="M196 112c-10 14-40 20-70 20" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="3" stroke-linecap="round"/><ellipse cx="95" cy="130" rx="13" ry="11.5" fill="#dbe3f2"/>
        <g class="sb-hd"><path d="M38 78 30 50 54 66ZM66 64 72 40 86 62Z" fill="#6b7798" stroke="#14172c" stroke-width="1.8" stroke-linejoin="round"/><path d="M39 71 35 57 47 66Z" fill="#c58f9a"/>
          <ellipse cx="60" cy="98" rx="36" ry="30" fill="url(#${g})" stroke="#14172c" stroke-width="1.8"/><ellipse cx="34" cy="110" rx="18" ry="13" fill="#a9b5cd" stroke="#14172c" stroke-width="1.6"/>
          <path d="M19 103q7-6 14 0-2 8-7 9-5-1-7-9Z" fill="#14172c"/><path d="M26 119q9-5 17 1" fill="none" stroke="#14172c" stroke-width="2" stroke-linecap="round"/><path d="M24 110 8 106M24 113 7 115M26 116 11 124" fill="none" stroke="#eef2ff" stroke-opacity=".55" stroke-width="1.3" stroke-linecap="round"/>
          <path class="sb-lid" d="M54 95q10 6 20-1" fill="none" stroke="#10122a" stroke-width="3" stroke-linecap="round"/>
          <g class="sb-eye"><ellipse cx="64" cy="94" rx="10" ry="7.6" fill="#f6b53c" stroke="#10122a" stroke-width="1.6"/><ellipse cx="63" cy="94" rx="2.6" ry="6.4" fill="#16162a"/><circle cx="60" cy="91" r="1.9" fill="#fff8e0"/></g>
          <path class="sb-brow" d="M78 80 52 88" stroke="#10122a" stroke-width="3.4" stroke-linecap="round"/></g></g>
      <g class="sb-pf" fill="#dfe6ff"><circle cx="9" cy="100" r="4.4"/><circle cx="2" cy="92" r="2.8"/></g>
      <g class="sb-ht" fill="#ff8fa3" stroke="#5a1024" stroke-width="1"><path transform="translate(92 6)" d="M0 4c-4-8-13-1-6 6l6 6 6-6c7-7-2-14-6-6Z"/><path transform="translate(120 -6) scale(.7)" d="M0 4c-4-8-13-1-6 6l6 6 6-6c7-7-2-14-6-6Z"/></g></svg>`);
    return { el, set(s) { el.setAttribute('class', 'sb-bs' + (s ? ' ' + s : '')); } };
  }
  /** six dishes round the beast. api: bowl[id] · mark(mine, lent) · sel(guess, test) · cross(id) · spot(id) */
  function ringOf(tk, size) {
    const el = h('div.sb-rg'), spot = h('i.sb-sp'), beast = beastSvg(), bowl = {};
    ING.forEach((id, i) => {
      const a = (-120 + 60 * i) * Math.PI / 180, b = bowl[id] = { id, x: 50 + 40 * Math.cos(a), y: 50 + 37.5 * Math.sin(a) };
      b.fl = h('span.sb-fl'); b.tk = h('span.sb-bt'); b.dish = h('span.sb-bd', null, tk(id, size), node(SCRATCH));
      b.el = vars(h('button.sb-b', { type: 'button', 'data-i': id, 'aria-label': iname(id) }, b.dish, h('span.sb-bn', null, iname(id)), b.fl, b.tk), { '--x': b.x.toFixed(1) + '%', '--y': b.y.toFixed(1) + '%', '--ic': icol(id) });
      el.appendChild(b.el);
    });
    el.append(spot, h('div.sb-be', null, beast.el));
    const R = { el, bowl, beast,
      flag(id, text, cls, short) { const f = bowl[id].fl; f.className = 'sb-fl' + (cls ? ' ' + cls : ''); f.textContent = text || ''; f.dataset.s = short || text || ''; },
      cross(id, cls) { const b = bowl[id]; b.el.classList.add(cls || 'out'); again(b.dish, 'scr'); },
      spot(id) { for (const x of ING) bowl[x].el.classList.toggle('lit', x === id); if (!id) { spot.classList.remove('on'); return; } vars(spot, { '--x': bowl[id].x.toFixed(1) + '%', '--y': bowl[id].y.toFixed(1) + '%' }); spot.classList.add('on'); again(spot, 'hop'); },
      clear() { for (const id of ING) { const b = bowl[id]; b.el.className = 'sb-b'; b.tk.innerHTML = ''; R.flag(id, ''); b.dish.classList.remove('scr'); vars(b.el, { '--lc': '' }); } R.spot(null); } };
    return R;
  }

  UI.registerChallenge('beast', {
    pitch: ['The beast craves one of six ingredients. Your nose rules some out, for your eyes only.', 'Guess now for the most points, or Sniff for clues and guess later for less. A wrong guess pays nothing.'],
    caption: 'Every round you wait is worth less.',
    note(r) { const e = lastEv('beast'); if (!e || !e.guesses) return plural(r.score, 'point'); const g = e.guesses[r.p]; return (g ? (g === e.craving ? 'Right in round ' + e.rounds[r.p] : 'Said ' + iname(g) + ', wrong') : 'No guess') + ' · ' + plural(r.score, 'point'); },

    mount(T, v) {
      const me = v.me, ord = T.order().map(p => p.id), riv = ord.slice(1), seat = {}, SCR = SC(), el = h('div.sb', { 'data-n': riv.length, 'data-s': 'choose' });
      let on = null;
      /* the price of waiting */
      const steps = SCR.map((s, i) => h('span.sb-st', { 'data-r': i + 1 }, h('i', null, 'Round ' + (i + 1)), h('b', null, String(s))));
      const ladder = h('div.sb-ld', null, h('span.sb-lh', null, 'A right guess pays'), h('span.sb-ls', null, steps));
      /* the rivals: who is in, who still sniffs */
      const rv = h('div.sb-rv');
      riv.forEach(p => { const s = seat[p] = { p }; s.chip = h('b.sb-ch'); s.lk = h('span.sb-lk'); s.dd = h('span.sb-dd'); s.tg = h('i.sb-tg', { title: 'Has used the Test', html: Art.icon('leaf', 14) });
        s.el = vars(h('div.sb-r', { 'data-at': p }, h('span.sb-a', null, T.avatar(p, 34)), h('b.sb-n', null, nm(p)), h('span.sb-cs', null, s.chip, s.lk), s.tg, s.dd), cols(p)); rv.appendChild(s.el); });
      /* the ring */
      const R = ringOf((id, sz) => T.token('ingredient', id, sz), 50), bowl = R.bowl, pk = h('div.sb-pk');
      for (const id of ING) bowl[id].el.onclick = () => { if (on && on.bowl) on.bowl(id); };
      /* my corner: the two ways to play this round, and the Test */
      const m = seat[me] = { p: me }; m.die = T.die(1, { size: 44, pid: me, yaw: .14 }); m.slot = h('span.sb-md.q', null, m.die, h('i', { html: Art.icon('paw', 26) }));
      m.gI = h('span.sb-gi', null, '?'); m.gT = h('b'); m.gS = h('span'); m.g = h('div.sb-gs', { onclick: () => { if (on && on.plate) on.plate(); } }, m.gI, h('span.sb-sx', null, m.gT, m.gS));
      m.sT = h('b'); m.sS = h('span'); m.sn = h('button.sb-sn', { type: 'button', onclick: () => { if (on && on.sniff) on.sniff(); } }, m.slot, h('span.sb-sx', null, m.sT, m.sS));
      m.tray = h('div.sb-ts'); m.note = h('p.sb-nt');
      m.el = vars(h('div.sb-me', { 'data-at': me }, h('div.sb-opt', null, m.g, m.sn), m.tray, m.note), cols(me));
      el.append(rv, h('div.sb-mid', null, ladder, R.el), pk, m.el);

      const api = { el, seat, bowl, ring: R, ord, me, beast: R.beast, hidesRivals: true, popY: '34%', r: 1, mine: { not: [], craving: null, guess: null, tested: false }, mem: null, repaint: null,
        stage(x) { el.dataset.s = x; },
        /** when spells and potions take room under the board, the ring and the seats shrink rather than push my corner off the screen */
        fit(keepSay, afresh) { const st = T.stage, sy = T.sayEl; if (!st || !el.isConnected) return; const over = () => el.getBoundingClientRect().bottom + st.scrollTop > st.getBoundingClientRect().bottom + 4;
          if (afresh) { el.classList.remove('tight', 'tight2'); api.unmute(); }                                                                    // measured again once the table below has settled
          if (SMALL.matches && keepSay !== true && !api.mute && sy && over()) { api.mute = true; sy.classList.add('hide'); }               // a small phone first gives up the line above the board
          for (const c of ['tight', 'tight2']) if (!el.classList.contains(c) && over()) el.classList.add(c); },                             // then the board shrinks, in two steps
        unmute() { const sy = T.sayEl; if (api.mute && sy) sy.classList.toggle('hide', !sy.dataset.t); api.mute = false; },
        fitSoon(keepSay) { const tok = api.fitTok = {}; requestAnimationFrame(() => api.fit(keepSay, true)); for (const ms of [420, 950]) setTimeout(() => { if (api.fitTok === tok) api.fit(keepSay, true); }, ms); },
        on(o) { on = o || null; el.classList.toggle('pick', !!o); },
        round(r, a) { api.r = r; steps.forEach((s, i) => { s.classList.toggle('cur', i + 1 === r); s.classList.toggle('past', i + 1 < r); }); if (a && steps[r - 1]) again(steps[r - 1], 'drop'); },
        /** who ruled a dish out for me by a Second Look: { id: rival } */
        lent() { const o = {}, by = (api.mem && api.mem.by) || {}; for (const p in by) if (seat[p]) for (const id of by[p]) if (!o[id]) o[id] = p; return o; },
        /** every dish that can still be the craving, as far as I know */
        cands() { const mi = api.mine, L = api.lent(); if (mi.craving) return [mi.craving]; const c = ING.filter(id => !mi.not.includes(id) && !L[id]); return c.length ? c : ING.filter(id => !mi.not.includes(id)); },
        /** my private marks on the ring, from what I know */
        marks() { const mi = api.mine, L = api.lent(), c = api.cands(); for (const id of ING) { const b = bowl[id], own = mi.not.includes(id) || (!!mi.craving && mi.craving !== id), l = !own && !!L[id] && c.length > 0 && !c.includes(id);
          b.el.classList.toggle('out', own); b.el.classList.toggle('lent', l); b.el.classList.toggle('know', mi.craving === id || (c.length === 1 && c[0] === id)); vars(b.el, { '--lc': l ? T.color(L[id]).l : '' }); b.lender = l ? L[id] : null; } api.flags(); },
        flags(g, t) { api.g = g = g === undefined ? api.g : g; api.t = t = t === undefined ? api.t : t; const mi = api.mine;
          for (const id of ING) { const b = bowl[id], mineG = (mi.guess || g) === id; b.el.classList.toggle('on', mineG); b.el.classList.toggle('test', t === id && !mineG);
            if (mineG) R.flag(id, 'Your guess', 'me', 'Guess'); else if (t === id) R.flag(id, 'Testing', 'test', 'Test'); else if (b.el.classList.contains('know')) R.flag(id, 'This one', 'know', 'This'); else if (b.lender) R.flag(id, nm(b.lender) + ': no', 'lend'); else R.flag(id, ''); } },
        /** which dishes I may tap now */
        pickable(yes) { for (const id of ING) { const b = bowl[id], no = b.el.classList.contains('out') || b.el.classList.contains('lent'); b.el.classList.toggle('nope', !!yes && no); if (yes && !no) b.el.dataset.pick = '1'; else delete b.el.dataset.pick; } },
        unpick() { api.pickable(false); delete m.sn.dataset.pick; m.tray.querySelectorAll('[data-pick]').forEach(x => { delete x.dataset.pick; }); },
        chip(p, kind, r, a) { const s = seat[p]; if (!s || !s.chip) return; s.el.dataset.k = kind || ''; s.chip.textContent = kind === 'in' ? 'In for ' + (SCR[(r || 1) - 1] || 0) : kind === 'sniff' ? 'Sniffs' : kind === 'c1' ? '1 clue' : kind === 'c2' ? '2 clues' : kind === 'hit' ? 'Right +' + r : kind === 'miss' ? 'Wrong' : kind === 'wait' ? 'Thinking' : kind === 'lock' ? 'Sealed' : ''; if (a && kind) pop(s.chip); },
        tested(p, yes, a) { const s = seat[p]; if (!s || !s.tg) return; s.tg.classList.toggle('on', !!yes); if (a && yes) pop(s.tg, 1.4); },
        /** a rival's sniff die at their seat (null: none) */
        rdie(p, f) { const s = seat[p]; if (!s || !s.dd) return null; if (f == null) { s.dd.innerHTML = ''; s.die = null; return null; } if (!s.die) { s.die = T.die(f, { size: 26, pid: p, yaw: -.1 }); s.dd.appendChild(s.die); } else if (s.die.face !== f) s.die.set(f); return s.die; },
        /** my own sniff die, in the Sniff plate */
        myDie(f) { m.slot.classList.toggle('q', f == null); if (f != null && m.die.face !== f) m.die.set(f); return m.die; },
        dieEl: (p, ref) => { void ref; return isMe(p) ? m.die : seat[p] && seat[p].die; },
        /** the words on my two plates */
        plates(gt, gs, st, ss) { m.gT.textContent = gt || ''; m.gS.textContent = gs || ''; m.sT.textContent = st || ''; m.sS.textContent = ss || ''; },
        guessIcon(id) { m.gI.innerHTML = ''; if (id) m.gI.appendChild(T.token('ingredient', id, 44)); else m.gI.textContent = '?'; m.g.classList.toggle('on', !!id); },
        note(t) { m.note.textContent = t || ''; },
        rest() { const mi = api.mine, n = api.cands().length, r = api.r, gr = api.gr || {}; m.sn.classList.remove('on', 'nope'); m.tray.innerHTML = ''; m.el.dataset.k = mi.guess ? 'in' : '';
          if (mi.guess) { api.guessIcon(mi.guess); api.plates(iname(mi.guess), 'Your guess, for ' + (SCR[(gr[me] || r) - 1] || 0), '', ''); api.note(crowded() ? 'The craving shows when everyone has guessed.' : 'Your guess is in. The craving is shown when everyone has guessed.'); }
          else { api.guessIcon(null); api.plates('Guess', n === 1 ? 'You know it' : n + ' could be it', 'Sniff', 'Roll for clues'); api.note(''); } },
        /* ---- a Second Look: the rival's crossed-out ingredients, on a parchment card and on my own ring */
        lend(info, v2) {
          api.mem = remember(v2, info); pk.innerHTML = ''; el.classList.add('look'); const ids = Object.keys(info).filter(p => seat[p]);
          for (const p of ids) { const x = info[p] || {}, not = x.not || [], ch = x.choice || {};
            pk.appendChild(vars(h('div.sb-pr', null, token(p, 28), h('span.sb-px', null, h('b', null, nm(p) + (x.knows ? ' knows the craving' : ' has crossed out ' + not.length)), h('i', null, ch.guessed ? 'and guesses this round' : ch.sniff ? 'and sniffs this round' : '')),
              h('span.sb-pi', null, ING.map(id => h('span' + (not.includes(id) ? '.no' : ''), { title: iname(id) }, T.token('ingredient', id, 26))))), cols(p))); }
          const was = api.mem; api.mem = null; const n0 = api.cands().length; api.mem = was; api.marks(); const c = api.cands(), fresh = c.length < n0; if (ids.length) pk.appendChild(h('p.sb-pz', null, c.length === 1 ? 'With your own clues that leaves one: ' + iname(c[0]) + '.' : (fresh ? 'That leaves ' + c.length + ' for you: ' : 'Nothing your nose did not know. Still ' + c.length + ': ') + join(c.map(iname)).replace(/ and ([^ ]+)$/, ' or $1') + '.'));
          for (const p of ids) for (const id of (info[p].not || [])) if (bowl[id].el.classList.contains('lent')) again(bowl[id].dish, 'scr');
          if (api.repaint) api.repaint(); api.fitSoon(); setTimeout(() => { if (pk.isConnected && pk.firstChild) pk.scrollIntoView({ block: 'nearest' }); }, 300);
        },
        peekOff() { pk.innerHTML = ''; el.classList.remove('look'); },
        /** my corner once the choices are open: my guess is in, or my nose is at work */
        opened(id, r) { m.tray.innerHTML = ''; api.pickable(false);
          if (id) { api.mine.guess = id; api.gr = Object.assign({}, api.gr, { [me]: r }); api.marks(); api.rest(); }
          else { api.plates('Guess', 'Next round, for ' + (SCR[r] || SCR[r - 1]), 'Sniff', 'One die for clues'); api.note(DIE_RULE()); } },
        /* ---- the answers that only I get */
        async learn(e, b) {
          const not = (e.not || []).filter(id => bowl[id]), mi = api.mine; if (e.total >= 1 && e.total <= 6 && b.all('spark-reroll').some(x => isMe(x.p))) api.myDie(e.total);
          for (const id of not) { if (!mi.not.includes(id)) mi.not.push(id); R.cross(id); bowl[id].el.classList.remove('lent'); R.flag(id, ''); snd('hit', { vol: .4, pitch: 1.5 }); buzz(12); await b.sleep(360); }
          if (e.craving) { mi.craving = e.craving; api.marks(); pop(bowl[e.craving].dish, 1.25); snd('success', { vol: .6 }); buzz(H.surge); T.say('Only one is left. It craves ' + iname(e.craving) + '!'); }
          else { api.marks(); const n = api.cands().length; T.say(not.length ? 'Not ' + not.map(iname).join(', not ') + '. ' + (n === 1 ? 'Only one is left!' : n + ' could still be it') : 'Your nose finds nothing new'); }
          if (e.spark) { T.float(m.sn, '+1 Spark', 'spark'); snd('spark', { vol: .8 }); }
          api.rest();
        },
        async answer(e, b) {
          const b0 = bowl[e.ing], mi = api.mine; if (!b0) return; mi.tested = true; api.t = null; Art.fx.glowTo(m.el, at(R.beast.el), { color: icol(e.ing), count: 3 }); await b.sleep(320);
          if (e.yes) { mi.craving = e.ing; api.marks(); R.beast.set('wake'); pop(b0.dish, 1.25); const c = at(b0.dish); Art.fx.sparkle(c.x, c.y, { color: '#ffe38a', count: 14 }); snd('success', { vol: .7 }); buzz(H.surge); T.say('Your Test: it craves ' + iname(e.ing) + '! Only you know'); }
          else { if (!mi.not.includes(e.ing)) mi.not.push(e.ing); R.cross(e.ing); api.marks(); R.beast.set('no'); snd('miss', { vol: .5 }); buzz(12); T.say('Your Test: it turns its nose up at ' + iname(e.ing)); }
        },
        /* ---- the end: everyone's guess goes onto its dish */
        guesses(e) { for (const id of ING) bowl[id].tk.innerHTML = ''; for (const p of ord) { const g = e.guesses && e.guesses[p]; if (g && bowl[g]) bowl[g].tk.appendChild(token(p, 24, g === e.craving ? 'hit' : 'miss')); } },
        final(e) { R.spot(null); for (const id of ING) { const b = bowl[id]; b.el.className = 'sb-b' + (id === e.craving ? ' crave' : ' pass'); R.flag(id, id === e.craving ? 'The craving' : '', 'know', 'Craving'); } },
        update(v2) { api.locks(v2); },
        sync(v2) {
          const ch = v2.ch; if (!ch || ch.id !== 'beast') return; const d = ch.data || {}, st = v2.step, t = st && st.type, r = clamp(ch.round || 1, 1, RN());
          if (r === 1 && t === 'choose' && !ch.revealed) forget(v2);
          api.mem = recall(v2); api.mine = Object.assign({ not: [], craving: null, guess: null, tested: false }, clone(d.mine || {})); api.gr = d.gRound || {}; api.g = null; api.t = null;
          const own = ch.choices && ch.choices[me]; if (ch.revealed && own && own.guess && !api.mine.guess) { api.mine.guess = own.guess; api.gr = Object.assign({}, api.gr, { [me]: r }); }
          api.on(null); api.round(r); R.clear(); R.beast.set(''); el.classList.remove('tight', 'tight2'); api.unmute(); api.fitTok = null; if (t !== 'peek') api.peekOff(); api.stage(t === 'tweak' ? 'tweak' : ch.revealed ? 'open' : 'choose');
          api.marks(); api.pickable(false);
          for (const p of riv) { const c = ch.revealed ? ch.choices[p] : null, isOut = !!(d.out && d.out[p]), rl = ch.revealed ? ch.rolls[p] : null;
            api.chip(p, isOut ? 'in' : c ? (c.guessed ? 'in' : rl ? (totalOf(rl) >= TWO() ? 'c2' : 'c1') : 'sniff') : t === 'choose' && st.who.includes(p) ? 'wait' : t === 'peek' && ch.choices && !isOut ? 'lock' : '', isOut ? api.gr[p] : r); api.rdie(p, faceOf(rl)); api.tested(p, (d.tested && d.tested[p] > 0) || (c && c.tested)); }
          const mr = ch.rolls && ch.rolls[me]; api.myDie(ch.revealed ? faceOf(mr) : null); api.rest();
          if (ch.revealed && mr && !api.mine.guess) { api.plates('Guess', 'Next round, for ' + (SCR[r] || SCR[r - 1]), rolled(mr), Cap(clueWord(totalOf(mr)))); m.sn.classList.add('on'); }
          if (own && !ch.revealed && t !== 'choose' && t !== 'peek') api.flags(own.guess || null, own.test || null);
          api.locks(v2);
        },
        destroy() { on = null; } };
      api.locks = locker(seat); api.round(1); api.rest();
      /* a phone that is refreshed in the middle of a beat gets its board without a sync: it must not show six open dishes meanwhile */
      try { api.sync(v); } catch (e) { console.error('beast board', e); }
      return api;
    },

    watch: { choose(T, st, v, B) { void st; void v; T.say(B && B.mine && B.mine.guess ? 'Your guess is in: ' + iname(B.mine.guess) + '. Watching the others' : 'Watching the others'); return {}; } },
    steps: {
      choose: beastChoose,
      peek: second(beastChoose, Object.assign((B, info, v) => B.lend(info, v), { say: info => { const ids = Object.keys(info); if (ids.length !== 1) return 'the notes of ' + join(ids.map(nm)) + ' lie open'; const x = info[ids[0]] || {}, not = x.not || []; return x.knows ? nm(ids[0]) + ' knows the craving' : nm(ids[0]) + ' has crossed out ' + (not.length ? join(not.map(iname)) : 'nothing'); } })),
      tweak(T, c, v, B) {
        const m = B.seat[v.me], r = v.ch && v.ch.rolls[v.me], has = r && c.dice && c.dice.length; B.stage('tweak'); B.on(null); B.unpick(); B.fitSoon(true); const done = ctl => { const d = ctl.destroy; ctl.destroy = () => { B.fitTok = null; if (d) d(); }; return ctl; }; if (!has) return done(T.tweakCtl(c, {}));
        const f = faceOf(r); B.myDie(f); B.plates('Guess', 'Next round, for ' + (SC()[B.r] || SC()[B.r - 1]), rolled(r), Cap(clueWord(totalOf(r))));
        B.note(c.sparks > 0 && !crowded() ? DIE_RULE() + ' A Spark rolls it again.' : DIE_RULE());
        return done(keepIt(T.tweakCtl(c, { dice: [{ ref: c.dice[0].ref, el: m.die, hit: m.slot }], title: c.sparks > 0 ? (totalOf(r) >= TWO() ? 'A ' + f + ' finds two clues. Any last-moment magic?' : 'A ' + f + ' finds one clue. Tap the die to reroll it for a Spark') : null }), 1));
      }
    },

    beats: {
      async reveal(T, b, B) {
        const e = b.find('reveal'); if (!e || !B) return; T.ctlEl.innerHTML = ''; B.on(null); B.unpick(); B.stage('open'); B.peekOff(); B.el.classList.remove('sent');
        const SCR = SC(), r = e.round || B.r, ch = e.choices || {}; for (const p in B.seat) { const s = B.seat[p]; if (s.lk) { s.lk.innerHTML = ''; s.on = false; s.el.classList.remove('sealed'); B.chip(p, ''); } }
        T.say(B.mine.guess && !ch[B.me] ? 'Your guess is in. Who else dares?' : 'Who dares to guess?'); snd('heartbeat'); buzz(H.heart); B.beast.set('peek'); await b.wait(500); snd('drumroll', { vol: .3 });
        const ids = B.ord.filter(p => ch[p]), st = Math.min(260, 900 / Math.max(1, ids.length)), G = [], N = [];
        for (let i = 0; i < ids.length; i++) {
          const p = ids[i], x = ch[p]; await b.wait(650 + i * st); (x.guessed ? G : N).push(p);
          if (!isMe(p)) { B.chip(p, x.guessed ? 'in' : 'sniff', r, true); if (x.tested) B.tested(p, true, true); }
          else { const own = b.ch && b.ch.choices && b.ch.choices[p]; B.opened(x.guessed ? (own && own.guess) || B.g : null, r); }
          if (x.guessed) { snd('point', { vol: .55, pitch: .9 + G.length * .08 }); const s = B.seat[p]; if (s) Art.fx.glowTo(s.el, at(B.beast.el), { color: T.color(p).l, count: 2 }); } else snd('tick', { vol: .6 });
        }
        await b.wait(650 + ids.length * st + 150); snd('reveal', { vol: .6 }); buzz(H.double);
        const others = N.length === 1 ? T.name(N[0]) + (isMe(N[0]) ? ' sniff on' : ' sniffs on') : N.length + ' noses sniff on';
        T.say(G.length ? join(G.map(T.name)) + (G.length === 1 && !isMe(G[0]) ? ' guesses' : ' guess') + ' for ' + (SCR[r - 1] || 0) + (N.length ? '. ' + others : '') : 'Nobody dares yet. Every nose goes to work');
        const tst = b.events.find(x => x.t === 'beast-test' && isMe(x.p)); if (tst) { await b.wait(2000); await B.answer(tst, b); }
        await T.playCasts(b, b.all('cast').filter(x => x.when !== 'tweak'));
      },
      async roll(T, b, B) {
        const e = b.find('roll'); if (!e || !B) return; T.ctlEl.innerHTML = ''; B.on(null); B.unpick(); B.stage('roll'); const me = B.me, R = e.rolls || {}, slots = [];
        for (const p of B.ord) { const r = R[p], f = faceOf(r); if (f == null) continue; const d = isMe(p) ? B.myDie(1) : B.rdie(p, 1); if (d) slots.push({ el: d, face: f, color: T.dieColor(p), main: isMe(p), delay: slots.length * 70, p, r }); }
        const mine = slots.find(s => isMe(s.p)); const tst = later('beast-test'), told = tst && isMe(tst.p) ? (tst.yes ? 'It craves ' + iname(tst.ing) + '! ' : 'Not ' + iname(tst.ing) + '. ') : ''; B.beast.set('sniff'); T.say(told + (mine ? (told ? 'Now your nose goes to work…' : 'Your nose goes to work…') : 'The others sniff around…')); if (mine) { B.plates('Guess', 'Next round, for ' + (SC()[B.r] || SC()[B.r - 1]), 'Sniffing…', ''); B.note(DIE_RULE()); }
        await b.wait(250); snd('whoosh', { vol: .3 }); if (slots.length) await T.roll(slots, { duration: 1600 }); slots.forEach(s => { if (s.el.face !== s.face) s.el.set(s.face); });
        for (const s of slots) if (!isMe(s.p)) B.chip(s.p, totalOf(s.r) >= TWO() ? 'c2' : 'c1', 0, true);
        if (mine) { const f = mine.face, w = clueWord(totalOf(mine.r)); B.plates('Guess', 'Next round, for ' + (SC()[B.r] || SC()[B.r - 1]), rolled(mine.r), Cap(w)); T.say('A ' + f + ': ' + w + (totalOf(mine.r) >= TWO() ? '' : '. ' + TWO() + ' or 6 would find two')); if (totalOf(mine.r) >= TWO()) snd('point', { vol: .6 }); }
        else T.say(slots.length ? 'What did their noses find?' : null);
        B.beast.set(''); b.hurry(); if (b.events.some(x => x.t === 'surge' || x.t === 'fizzle')) await T.playLuck(b, B);
        const cl = b.events.filter(x => x.t === 'beast-clue' && isMe(x.p)); if (cl.length) { await b.wait(3000); for (const x of cl) await B.learn(x, b); await b.wait(5700); } else await b.wait(3600);
      },
      async score(T, b, B) {
        const fin = b.find('beast'), rd = b.find('beast-round'); if (!B || (!fin && !rd)) return; T.ctlEl.innerHTML = ''; B.on(null); B.unpick(); B.peekOff(); B.stage(fin ? 'final' : 'score'); const me = B.me, SCR = SC();
        await Promise.race([T.playTweaks(b, B), b.sleep(700)]);
        const cl = b.events.filter(x => x.t === 'beast-clue' && isMe(x.p)); for (const x of cl) await B.learn(x, b);
        if (!fin) {
          const left = B.ord.filter(p => (rd.sniffed || []).includes(p)).length, nr = (rd.round || B.r) + 1;
          if (!cl.length) T.say(B.mine.guess || (rd.guessed || []).includes(me) ? (left ? plural(left, 'nose') + ' still at work. Your guess waits' : 'Your guess waits') : 'The beast sulks on');
          await b.wait(2400); if (nr <= RN()) { B.round(nr, true); snd('tick', { vol: .7, pitch: .7 }); if (!B.mine.guess && !(rd.guessed || []).includes(me)) T.say(nr >= RN() ? 'Last round: a right guess now pays ' + SCR[nr - 1] : 'Next round a right guess pays ' + SCR[nr - 1]); }
          b.hurry(); await b.wait(3800); return;
        }
        /* the lamp runs round the ring, once and then on to the craving: the same hops on every phone */
        const cr = fin.craving, ci = Math.max(0, ING.indexOf(cr)), hops = 7 + ci; for (const p of B.ord) B.rdie(p, null); holdMoments();
        T.say('So what does it crave?'); B.beast.set('wake'); snd('drumroll', { vol: .35 }); buzz(H.heart);
        for (let j = 0; j < hops; j++) { await b.wait(430 + 1450 * Math.pow(j / (hops - 1), 1.6)); B.ring.spot(ING[j % 6]); snd('tick', { vol: .5, pitch: .8 + j * .06 }); }
        await b.wait(2120); B.final(fin); B.ring.spot(cr); B.beast.set('glad'); const c = at(B.bowl[cr].dish); Art.fx.burst(c.x, c.y, { color: icol(cr), radius: 130, count: 26 }); snd('gong', { vol: .4, pitch: 1.4 }); buzz(H.double); T.say('It craves ' + iname(cr) + '!');
        await b.wait(2680); B.ring.spot(null); B.guesses(fin); const sc = fin.score || {}, right = B.ord.filter(p => fin.guesses[p] === cr);
        for (const p of B.ord) { const ok = fin.guesses[p] === cr, s = B.seat[p]; if (isMe(p)) continue; B.chip(p, ok ? 'hit' : 'miss', sc[p] || 0, true); if (ok && s) T.float(s.el, '+' + (sc[p] || 0), 'gold'); }
        const g = fin.guesses[me], s = sc[me] || 0; if (g) { B.plates(iname(g), g === cr ? 'Right: +' + s : 'Wrong: nothing', '', ''); B.seat[me].g.classList.toggle('on', g === cr); } B.note(g === cr ? 'It eats from your hand: +' + s + ', and ' + BOND() + ' Bond.' : right.length ? join(right.map(nm)) + (right.length === 1 ? ' fed it right.' : ' fed it right.') : 'Nobody found the craving.'); B.seat[me].el.dataset.k = g === cr ? 'hit' : 'miss';
        T.say(g === cr ? 'You called it in round ' + fin.rounds[me] + ': +' + s : g ? 'You said ' + iname(g) + '. It wanted ' + iname(cr) : 'It wanted ' + iname(cr));
        if (g === cr) { snd('success'); buzz(H.surge); T.float(B.beast.el, '+' + s, 'gold'); } else snd('miss', { vol: .5 });
        b.hurry(); await b.wait(3900);
      }
    },

    demo(el, T) {
      return T.loop(el, async s => {
        const R = ringOf((id, sz) => T.token('ingredient', id, sz), 30), cap = h('b.dm-c'), SCR = SC(), pay = h('span.sb-ls', null, SCR.map((x, i) => h('span.sb-st' + (i ? '' : '.cur'), null, h('i', null, 'Round ' + (i + 1)), h('b', null, String(x)))));
        const die = Art.die(5, { size: 30, color: 'p0', yaw: .12 }), dw = h('span.sb-dmd', null, die), st = [...pay.children], cur = i => st.forEach((x, j) => { x.classList.toggle('cur', j === i); x.classList.toggle('past', j < i); });
        el.append(h('div.sb.sb-demo', null, h('div.sb-dms', null, pay, dw), R.el), cap);
        cap.textContent = 'It craves one of these six'; await s(2000);
        cap.textContent = 'Your nose rules one out, for you alone'; await s(500); R.cross(ING[1]); await s(1900);
        cap.innerHTML = 'Guess now, 1 in 5, for <u>' + SCR[0] + '</u>…'; R.bowl[ING[2]].el.classList.add('on'); await s(2200); R.bowl[ING[2]].el.classList.remove('on');
        cap.textContent = '…or Sniff: a ' + TWO() + ' rules out two more'; dw.classList.add('on'); R.beast.set('sniff'); await s(1100); R.cross(ING[2]); await s(500); R.cross(ING[0]); R.beast.set(''); await s(1100);
        cur(1); cap.innerHTML = 'Next round, 1 in 3, for <u>' + SCR[1] + '</u>'; R.bowl[ING[4]].el.classList.add('on'); await s(2000);
        cap.textContent = 'At the end, the lamp finds the craving'; R.beast.set('wake'); for (let j = 0; j < 11; j++) { R.spot(ING[j % 6]); await s(110 + j * 22); }
        for (const id of ING) R.bowl[id].el.className = 'sb-b' + (id === ING[4] ? ' crave' : ' pass'); R.beast.set('glad'); cap.innerHTML = iname(ING[4]) + '! Right: <u>+' + SCR[1] + '</u>'; await s(2600);
      });
    }
  });

  /* The right guesses give Bond, so the creature often hatches or grows on this very beat, and the director puts that full-stage card up
     the moment the state arrives: on top of the lamp. Until src/41_table.js queues it behind the running script (see the handoff), put
     such a card away here and hand it back to T.moment, which then shows it when the script is over. */
  function holdMoments() {
    const mo = T.el && T.el.querySelector('.mom:not(.out)'), card = mo && mo.firstElementChild; if (!card) return; const copy = card.cloneNode(true), grow = copy.classList.contains('grow');
    mo.click(); T.moment(() => { if (grow) snd('hatch', { vol: .7 }); return copy; }, 3200);
  }

  /* Guess by tapping a dish, or tap Sniff; a Test rides along with a Sniff. Also the controls of the Second Look */
  function beastChoose(T, c, v, B) {
    const S = T.sel, F = c.fields || [], fs = F.find(f => f.key === 'sniff'), ft = F.find(f => f.key === 'test'), SCR = SC(), r = B.r, pts = SCR[r - 1] || 0, nxt = SCR[r] || 0, m = B.seat[v.me];
    const have = ft ? (ft.options || []).map(o => (o && o.v) || o) : [], mine = (v.you && v.you.ings) || [], locked = () => !!(T.ctl && T.ctl.locked);
    B.stage('choose'); if (S.sniff && !fs) S.sniff = false; if (S.test && !have.includes(S.test)) S.test = null; if (S.guess) { S.sniff = false; S.test = null; }
    const known = id => B.mine.not.includes(id) || !!B.lent()[id] || !!B.mine.craving, say = t => { T.say(t); if (B.mute && T.sayEl) T.sayEl.classList.add('hide'); };
    const tray = () => {
      m.tray.innerHTML = ''; m.tray.classList.toggle('txt', !ft || !have.length); if (!ft) { if (B.mine.tested && fs) m.tray.appendChild(h('span.sb-tl', null, 'Your one Test is used.')); return; }
      if (!have.length) { m.tray.appendChild(h('span.sb-tl', null, h('b', null, 'Test: '), 'you have no ingredient to offer it.')); return; }
      m.tray.append(h('span.sb-tl', null, h('b', null, 'Test, once: '), 'offer it one of yours. It is used up, and only you learn the answer.'), h('span.sb-tr', null, have.map(id => { const no = known(id), n = mine.filter(x => x === id).length;
        const t = h('button.sb-tt' + (S.test === id ? '.on' : '') + (no ? '.nope' : ''), { type: 'button', 'aria-label': 'Test ' + iname(id), onclick: () => test(id) }, T.token('ingredient', id, 38), n > 1 ? h('em', null, '×' + n) : null); if (!no) t.dataset.pick = '1'; return t; })));
    };
    const paint = () => {
      const cand = B.cands(), n = cand.length, g = S.guess || null, sure = n === 1, lent = ING.some(id => B.bowl[id].lender);   // a Sniff draws from what I have not learned myself: it can hand me a dish that a rival's notes have ruled out already
      B.flags(g, S.sniff ? S.test || null : null); B.pickable(true); B.guessIcon(g); m.sn.classList.toggle('on', !!S.sniff); m.sn.classList.toggle('nope', !fs); if (fs) m.sn.dataset.pick = '1'; else delete m.sn.dataset.pick;
      B.plates(g ? iname(g) : 'Guess now', sure ? 'You know it: ' + pts + ' points' : '1 chance in ' + n + ' for ' + pts,
        fs ? 'Sniff first' : 'No more sniffing', fs ? (sure ? 'Nothing left to learn' : lent ? (n === 2 ? 'A sure ' + nxt + ', if it finds something new' : 'Then 1 in ' + n + ' or better, for ' + nxt) : n === 2 ? 'Then a sure ' + nxt : 'Then 1 in ' + (n - 1) + ' or better, for ' + nxt) : 'The last round is for guessing');
      tray();
      if (g) { B.note(sure ? 'Your nose is sure of it.' : n + ' dishes are still open. A wrong guess pays nothing, and you are out either way.'); say('You say it craves ' + iname(g)); }
      else if (S.sniff) { B.note(S.test ? (crowded() ? '' : DIE_RULE() + ' ') + 'The Test uses up your ' + iname(S.test) + '; its answer comes at the reveal, to you alone.' : DIE_RULE()); say(S.test ? 'You sniff, and offer it your ' + iname(S.test) : 'You sniff around for clues'); }
      else { B.note(fs ? DIE_RULE() : 'Tap the dish you believe in.'); say(fs ? (sure ? 'You know the craving. Guess it for ' + pts + '!' : 'Guess now for ' + pts + ', or sniff and wait?') : 'Last round. What does it crave?'); }
    };
    function test(id) { if (locked()) return; if (known(id)) { UI.toast(B.mine.craving ? 'You know the craving already' : 'Your nose already knows it is not ' + iname(id)); return; } S.test = S.test === id ? null : id; if (S.test) { S.sniff = true; S.guess = null; } snd('plop', { vol: .5 }); buzz(8); paint(); B.fit(); T.changed(); }
    B.on({
      bowl(id) { if (locked()) return; const b = B.bowl[id]; if (b.el.classList.contains('nope')) { UI.toast(b.lender ? nm(b.lender) + ' has ruled out ' + iname(id) : 'Your nose has ruled out ' + iname(id)); return; }
        if (S.guess === id) S.guess = null; else { S.guess = id; S.sniff = false; S.test = null; } snd(S.guess ? 'plop' : 'tick', { vol: .6 }); buzz(8); if (S.guess) again(b.dish, 'hint'); paint(); B.fit(); T.changed(); },
      plate() { if (locked()) return; if (S.guess) return; UI.toast('Tap the dish you believe in'); for (const id of B.cands()) again(B.bowl[id].dish, 'hint'); buzz(8); },
      sniff() { if (locked()) return; if (!fs) { UI.toast('The last round is for guessing only'); return; } S.sniff = !S.sniff; if (S.sniff) S.guess = null; else S.test = null; snd(S.sniff ? 'whoosh' : 'tick', { vol: .4 }); buzz(8); paint(); B.fit(); T.changed(); }
    });
    B.repaint = () => { paint(); B.fit(); }; paint(); B.fitSoon();
    return { valid: () => !!S.guess || !!S.sniff, value: () => Object.assign(S.guess ? { guess: S.guess } : { sniff: true }, S.test && !S.guess ? { test: S.test } : null),
      label: () => (S.guess ? 'Guess ' + iname(S.guess) + ' for ' + pts : S.sniff ? (S.test ? 'Sniff, and test ' + iname(S.test) : 'Sniff for clues') : fs ? 'Guess or sniff' : 'Make your guess'),
      hint: fs ? 'Tap a dish to guess, or tap Sniff' : 'Tap the dish you believe in',
      onLock() { B.el.classList.add('sent'); }, onUnlock() { B.el.classList.remove('sent'); },
      destroy() { B.on(null); B.repaint = null; B.fitTok = null; B.unmute(); B.el.classList.remove('sent'); B.unpick(); } };
  }
})();
