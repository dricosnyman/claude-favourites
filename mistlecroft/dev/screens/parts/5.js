
  /* ================================================================== THE ARRIVAL */
  const hue = id => (Art.HOUSES && Art.HOUSES[id]) || { c: '#c8892f', d: '#3a2410', l: '#ffd890' };
  const flame = c => `<svg viewBox="0 0 60 90" class="flm" aria-hidden="true"><defs><radialGradient id="fl${c.slice(1)}" cx=".5" cy=".72" r=".62"><stop offset="0" stop-color="#fff8e2"/><stop offset=".32" stop-color="#ffdf94"/><stop offset=".68" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs><path d="M30 2c4 16 20 27 20 50 0 18-9 32-20 32S10 70 10 52C10 38 20 34 22 22c6 5 9 9 9 16 3-9 3-22-1-36z" fill="url(#fl${c.slice(1)})"/></svg>`;
  UI.registerPhase('rite', {
    steps: {
      rite(T, c, v) {
        const S = T.sel, opts = c.fields[0].options, B = {}; T.showRivals(true);
        const el = h('div.rite', null, h('div.stack.center', { style: { gap: '6px' } }, h('span.lbl', null, 'The Lantern Rite'), h('div.t-title', null, 'Two flames lean towards you'), h('p.t-body', null, 'Choose the house you will carry tonight.')));
        const row = h('div.rite-r'); opts.forEach((o, i) => { const u = hue(o.v), x = C.houses[o.v]; const b = B[o.v] = vars(tapOn(h('button.rc' + (S.house === o.v ? '.on' : ''), { 'aria-pressed': String(S.house === o.v) }, h('span.rc-f', { html: flame(u.c) }), h('span.rc-m', null, houseEl(o.v, 132)), h('b.rc-n', null, x.name), h('span.rc-p', null, x.powerName), h('span.rc-t', null, HOUSE_SHORT[o.v] || x.text)), () => { if (T.ctl && T.ctl.locked) return; S.house = o.v; for (const k2 in B) { B[k2].classList.toggle('on', k2 === o.v); B[k2].setAttribute('aria-pressed', String(k2 === o.v)); } el.classList.add('picked'); snd('ignite', { vol: .8, pitch: 1 + i * .12 }); buzz(H.double); const p = Art.fx.center($('.rc-f', b)); Art.fx.sparkle(p.x, p.y, { color: u.l, count: 16 }); T.changed(); }), { '--hc': u.c, '--hl': u.l, '--hd': u.d, '--i': i }); row.appendChild(b); });
        if (S.house) el.classList.add('picked'); el.appendChild(row);
        return { el, valid: () => !!S.house, value: () => ({ house: S.house }), label: () => S.house ? 'Join ' + C.houses[S.house].name : 'Choose a flame', hint: 'Tap one of the two flames', lockedLabel: 'Your lantern is lit' };
      }
    },
    beats: {
      async rite(T, b) {
        const e = b.find('rite'); if (!e) return; closeBoard(); boardKey = 'rite-reveal'; T.showRivals(false); T.scene('backdrop', 'portrait', 'play'); const ord2 = T.order().map(p => p.id).filter(p => e.houses[p]), el = h('div.sorted', { 'data-n': ord2.length }, h('span.lbl', null, 'The Lantern Rite'), h('div.t-title', null, 'The lanterns are lit')), g = h('div.sorted-g'); el.appendChild(g); T.boardEl.appendChild(el);
        const cell = {}; ord2.forEach(p => { const u = hue(e.houses[p]); g.appendChild(cell[p] = vars(h('div.so' + (isMe(p) ? '.me' : ''), { 'data-at': p }, h('span.so-m', null, houseEl(e.houses[p], 92)), h('span.so-a', null, T.avatar(p, 40)), h('b', null, T.name(p)), h('span', null, C.houses[e.houses[p]].name)), { '--hc': u.c, '--hl': u.l })); });
        const list = ord2.slice(1).concat(ord2.slice(0, 1)), st = 1500 / list.length; await b.wait(300);
        for (const p of list) { cell[p].classList.add('lit'); snd('ignite', { vol: isMe(p) ? .9 : .5, pitch: isMe(p) ? 1 : 1.2 }); const q = Art.fx.center(cell[p]); Art.fx.sparkle(q.x, q.y - 10, { color: hue(e.houses[p]).l, count: isMe(p) ? 24 : 10 }); if (isMe(p)) buzz(H.double); await b.sleep(st); }
        await b.wait(3600);
      }
    }
  });

  UI.registerPhase('draft', {
    steps: {
      draft(T, c, v) {
        const S = T.sel, sp = c.fields[0], am = c.fields[1], n = sp.min; S.spells = S.spells || []; S.page = S.page || 1; const el = h('div.dr'); T.showRivals(false);
        const paint = way => {
          el.innerHTML = '';
          if (S.page === 1) {
            const cards = h('div.dr-c', { 'data-n': sp.options.length }); el.append(h('div.stack.center', { style: { gap: '4px' } }, h('span.lbl', null, 'Pack your satchel'), h('div.t-title', null, 'Keep ' + (n === 2 ? 'two' : n) + ' spells')), cards);
            sp.options.forEach((o, i) => { const on = S.spells.includes(o.v), s = C.spells[o.id]; const card = vars(tapOn(h('button.sc' + (on ? '.on' : S.spells.length >= n ? '.dim' : ''), { 'aria-pressed': String(on) }, h('span.sc-a', null, painted('spell', o.id)), h('span.sc-b', null, h('b', null, o.label), h('span', null, T.magic('spell', o.id)), h('i', null, cap(TIMETEXT[s.timing])))), () => { if (T.ctl && T.ctl.locked) return; S.spells = on ? S.spells.filter(x => x !== o.v) : S.spells.concat([o.v]).slice(-n); snd(on ? 'flip' : 'deal', { vol: .7 }); paint(); T.changed(); }), { '--i': i }); cards.appendChild(card); });
          } else {
            const kept = h('button.dr-k', { 'aria-label': 'Change my spells', onclick: () => { if (T.ctl.locked) return; snd('page', { vol: .5 }); S.page = 1; paint(-1); T.changed(); } }, S.spells.map(u => { const o = sp.options.find(x => x.v === u); return o ? h('span.dr-ki', null, T.token('spell', o.id, 46), h('span', null, o.label)) : null; }), icon('back', 16));
            const sc = h('div.dr-a'); el.append(kept, h('div.stack.center', { style: { gap: '4px' } }, h('div.t-title', null, 'Your secret Ambition'), h('p.t-body', null, 'Fulfil it by the end of the night for ' + k('AMBITION_GLOW', k('AMB_GLOW', 5)) + ' Glow. Nobody else will know.')), sc);
            am.options.forEach((o, i) => { const on = S.ambition === o.v; sc.appendChild(vars(tapOn(h('button.ams.parch-shadow' + (on ? '.on' : S.ambition ? '.dim' : ''), { 'aria-pressed': String(on) }, h('span.parch', null, h('b', null, o.label), h('span', null, o.text)), h('span.ams-s')), () => { if (T.ctl.locked) return; S.ambition = o.v; paint(); snd('page', { vol: .7 }); T.changed(); }), { '--i': i })); if (on) { const x = Art.seal({ color: '#8e1f2c', glyph: 'quill', size: 46 }); $('.ams-s', sc.lastChild).appendChild(x); } });
          }
          if (way) anim(el, [{ opacity: 0, transform: `translateX(${way * 46}px)` }, { opacity: 1, transform: 'none' }], { duration: 380 });
        };
        paint();
        return { el, valid: () => S.spells.length === n && !!S.ambition, okNow: () => S.page === 1 ? S.spells.length === n : !!S.ambition, next: () => { if (S.page === 1) { if (S.spells.length === n) { S.page = 2; snd('page'); paint(1); T.changed(); } else { snd('error', { vol: .4 }); UI.toast('Keep ' + (n - S.spells.length) + ' more'); } return true; } return false; },
          value: () => ({ spells: S.spells.slice(), ambition: S.ambition }), label: () => S.page === 1 ? (S.spells.length === n ? 'Keep these' : 'Choose ' + (n - S.spells.length) + ' more') : S.ambition ? 'Seal my satchel' : 'Choose one', hint: 'Choose an Ambition', lockedLabel: 'Packed and sealed', onLock: () => { if (S.page === 1 && S.ambition) { S.page = 2; paint(); } } };
      }
    }
  });

  /* the term reveal: four moments on one server clock, then a summary to linger on */
  const TERM = [['villain', 0, 5200], ['creature', 5200, 9800], ['modifier', 9800, 13400], ['timetable', 13400, 1e9]];
  UI.registerPhase('term', {
    mount(T, v) {
      const t0 = v.step.opensAt - 4000, t = v.term, vil = C.villains[t.villain], cr = C.creatures[t.creature], el = h('div.term'), dots = h('div.term-d', null, TERM.map(() => h('i'))); let cur = -1, manual = null, timer = 0, dead = false;
      const pages = TERM.filter(p => p[0] !== 'modifier' || t.modifier);
      const build = {
        villain: () => vars(h('div.tm.vil', null, h('div.tm-a', null, painted('villain', t.villain)), h('div.tm-x', null, h('span.lbl', null, 'Tonight, something stirs'), h('div.t-hero', null, vil.name), h('p.t-flavour', null, vil.text))), { '--vc': vil.color }),
        creature: () => h('div.tm.cre', null, h('div.tm-a.eggy', null, eggEl(t.creature)), h('div.tm-x', null, h('span.lbl', null, 'And in the Menagerie…'), h('div.t-title', null, 'A ' + cr.name + ' egg'), h('p.t-body', null, 'Feed it together and it hatches. It adores '), h('div.favr', null, T.token('ingredient', t.fav, 56), h('b', null, nameOf('ingredient', t.fav))))),
        modifier: () => h('div.tm.mod', null, h('div.tm-c', null, h('span.tm-ci', { html: `<svg viewBox="0 0 100 100">${Art.motif('star', { a: '#ffe3a0', b: '#8f7bea', ink: '#1b1740', glow: '#fff' })}</svg>` }), h('span.lbl', null, 'The stars say'), h('div.t-title.gold-text', null, nameOf('modifier', t.modifier)), h('p.t-body', null, C.modifiers[t.modifier].text))),
        timetable: () => h('div.tm.tts', null, h('span.lbl', null, 'This evening'), h('div.t-title', null, 'The timetable'), h('div.ttc', { 'data-n': t.nch }, t.timetable.map((id, i) => vars(h('div.ttx', null, h('span.ttx-a', null, painted('challenge', id)), h('b', null, nameOf('challenge', id))), { '--i': i })), vars(h('div.ttx.fin', null, h('span.ttx-a', null, painted('villain', t.villain)), h('b', null, 'The Long Bell')), { '--i': t.nch })))
      };
      const sound = { villain: () => { snd('sting'); setTimeout(() => snd('whisper'), 700); buzz([60, 80, 120]); }, creature: () => { snd('chime'); setTimeout(() => snd('hatch', { vol: .25 }), 1200); }, modifier: () => { snd('glow'); snd('chime', { pitch: 1.3 }); }, timetable: () => { for (let i = 0; i <= t.nch; i++) setTimeout(() => !dead && snd('deal', { vol: .5, pitch: 1 + i * .06 }), 250 + i * 130); } };
      function go(i, quiet) { if (i === cur || !pages[i]) return; cur = i; const p = build[pages[i][0]](), old = $('.tm', el); if (old) { old.classList.add('out'); setTimeout(() => old.remove(), 480); } el.insertBefore(p, dots); [...dots.children].forEach((d, j) => { d.classList.toggle('on', j === i); d.style.display = pages[j] ? '' : 'none'; }); if (!quiet) sound[pages[i][0]](); }
      function tick2() { if (dead) return; if (manual == null) { const x = now() - t0; let i = 0; pages.forEach((p, j) => { if (x >= p[1]) i = j; }); go(i, now() - t0 > pages[i][1] + 1500); } timer = setTimeout(tick2, 120); }
      el.append(dots); el.addEventListener('click', () => { if (now() < t0 + 1500) return; manual = Math.min(pages.length - 1, cur + 1); go(manual); snd('page', { vol: .4 }); }); dots.addEventListener('click', e => { const i = [...dots.children].indexOf(e.target); if (i >= 0) { e.stopPropagation(); manual = i; go(i, true); } }); tick2();
      return { el, hidesRivals: true, destroy() { dead = true; clearTimeout(timer); } };
    },
    steps: { term: (T, c, v) => ({ kind: 'ready', label: 'I am ready', valid: () => true, quiet: true }) },
    beats: { async term(T, b) { T.scene('backdrop', 'portrait', 'dim'); ensureBoard(T.v); await b.wait(3900); } }
  });
