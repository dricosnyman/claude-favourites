
  /* ================================================================== THE WORKED EXAMPLE: DUEL OF LANTERNS
     The board shows every rival with their two public dice, and my own two big dice on the Strike and Guard plinths.
     Choosing happens ON the board (tap a rival to aim, tap my dice to swap them), so the choose step only returns
     valid/value and the board does the rest. The three beats play volley after volley on the same board. */
  const svgNS = 'http://www.w3.org/2000/svg';
  UI.registerChallenge('duel', {
    pitch: META.duel.pitch, caption: META.duel.caption,
    note: (r, e) => { const x = e.extra || {}, a = (x.hits || {})[r.p] || 0, b = (x.parries || {})[r.p] || 0; return plural(a, 'hit') + ', ' + plural(b, 'parry', 'parries') + ' · ' + r.score; },
    mount(T, v) {
      const N = v.players.length, riv = T.rivals().map(p => p.id), me = v.me, el = h('div.duel', { 'data-n': riv.length }), ring2 = h('div.du-riv'), svg = document.createElementNS(svgNS, 'svg'), seat = {}; svg.setAttribute('class', 'du-svg'); svg.setAttribute('aria-hidden', 'true');
      const small = N === 2 ? 58 : N > 4 ? 34 : 40, big = window.innerHeight < 700 ? 66 : 84;
      const mk = (p, sz) => { const o = seat[p] = { p, faces: [1, 1], vals: [1, 1], roles: null, score: 0 }; o.die = [0, 1].map(i => T.die(1, { size: sz, pid: p, yaw: i ? -.14 : .14 })); o.slot = o.die.map((d, i) => h('span.du-die', { 'data-i': i }, d, h('b.du-mod'))); o.sc = h('b.du-sc', null, '0'); return o; };
      riv.forEach(p => { const o = mk(p, small); o.el = vars(tapOn(h('button.du-r', { 'data-at': p }, h('span.du-h', null, T.avatar(p, N === 2 ? 60 : 38), h('span.du-n', null, P(p).name), o.sc), h('span.du-d', null, h('i.rl.s', { html: Art.icon('beam', 14) }), o.slot[0], o.slot[1], h('i.rl.g', { html: Art.icon('ward', 14) })), h('span.du-o'), h('span.du-lk')), () => onAim(p)), { '--pc': T.color(p).c }); ring2.appendChild(o.el); });
      const m = mk(me, big), swap = tapOn(h('button.du-swap', { 'aria-label': 'Swap Strike and Guard', html: Art.icon('swap', 24) }), () => onSwap());
      m.strike = h('div.du-p.s', null, h('span.pl-s'), h('b', { html: Art.icon('beam', 16) + 'Strike' })); m.guard = h('div.du-p.g', null, h('span.pl-s'), h('b', { html: Art.icon('ward', 16) + 'Guard' }));
      m.el = vars(h('div.du-me', { 'data-at': me }, m.strike, h('div.du-mid', null, swap, h('div.du-ms', null, m.sc, h('span', null, 'points'))), m.guard), { '--pc': T.color(me).c });
      $('.pl-s', m.strike).appendChild(m.slot[0]); $('.pl-s', m.guard).appendChild(m.slot[1]); m.slot.forEach(s => s.addEventListener('click', () => { if (el.classList.contains('choosing')) onSwap(); }));
      el.append(ring2, h('div.du-vs', null, h('span.du-v')), m.el, svg);
      let onAim = () => {}, onSwap = () => {}; const beams = {};
      const pt = (e, dy) => { const b = e.getBoundingClientRect(), r = el.getBoundingClientRect(); return [b.left - r.left + b.width / 2, b.top - r.top + b.height * (dy == null ? .5 : dy)]; };
      const api = {
        el, seat, hidesRivals: true, isDuel: true, popY: N > 4 ? '52%' : '41%', on(aim, sw) { onAim = aim || (() => {}); onSwap = sw || (() => {}); el.classList.toggle('choosing', !!aim); },
        faces(p, dice, vals) { const o = seat[p]; if (!o) return; o.faces = dice.slice(); o.vals = (vals || dice).slice(); o.die.forEach((d, i) => { if (d.face !== dice[i]) d.set(dice[i]); const md = $('.du-mod', o.slot[i]), dv = o.vals[i] - dice[i]; md.textContent = dv ? String(o.vals[i]) : ''; md.className = 'du-mod' + (dv > 0 ? ' up' : dv < 0 ? ' dn' : ''); }); },
        score(p, n, a) { const o = seat[p]; if (!o) return; if (a && n !== o.score) { Art.countUp(o.sc, o.score, n, 420); o.sc.classList.remove('bump'); void o.sc.offsetWidth; o.sc.classList.add('bump'); } else o.sc.textContent = n; o.score = n; },
        volley(n) { $('.du-v', el).innerHTML = 'Volley ' + n + '<i>of ' + k('DUEL_VOLLEYS', 3) + '</i>'; },
        /** which die strikes; null: not known yet. Rivals' dice slide so the Strike die is always on the left */
        roles(p, strike, animate) {
          const o = seat[p]; if (!o || o.roles === strike) return; o.roles = strike; const a = p === me ? $('.pl-s', m.strike) : $('.du-d', o.el), s0 = o.slot.map(s => s.getBoundingClientRect());
          if (p === me) { const i = strike == null ? 0 : strike; $('.pl-s', m.strike).appendChild(o.slot[i]); $('.pl-s', m.guard).appendChild(o.slot[1 - i]); } else { const i = strike == null ? 0 : strike; a.insertBefore(o.slot[i], $('.rl.g', a)); a.insertBefore(o.slot[1 - i], $('.rl.g', a)); o.el.classList.toggle('known', strike != null); }
          if (animate) o.slot.forEach((s, i) => { const r = s.getBoundingClientRect(), dx = s0[i].left - r.left, dy = s0[i].top - r.top; if (dx || dy) anim(s, [{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${dx / 2}px,${dy / 2 - 26}px) scale(1.12)`, offset: .5 }, { transform: 'none' }], { duration: 380, fill: 'none' }); });
        },
        beam(a, b, kind) {
          api.unbeam(a); const A = seat[a], Bx = seat[b]; if (!A || !Bx) return null; const toMe = b === me, mine = a === me;
          const p1 = mine ? pt(m.strike, .16) : pt(A.el, .97), p2 = toMe ? pt(m.guard, .16) : pt(Bx.el, .97), x1 = p1[0], y1 = p1[1], x2 = p2[0] + (toMe ? (x1 < p2[0] ? -7 : 7) : 0), y2 = p2[1];
          const d = !mine && !toMe ? `M${x1} ${y1} C${x1} ${Math.max(y1, y2) + 58} ${x2} ${Math.max(y1, y2) + 58} ${x2} ${y2}` : `M${x1} ${y1} Q${(x1 + x2) / 2 + (x2 - x1) * .1} ${(y1 + y2) / 2} ${x2} ${y2}`, g = document.createElementNS(svgNS, 'g');
          g.innerHTML = `<path d="${d}" class="b0"/><path d="${d}" class="b1"/><circle cx="${x2}" cy="${y2}" r="5.5" class="b2"/>`; g.setAttribute('class', 'beam ' + (kind || '')); g.style.setProperty('--pc', T.color(a).c); g.style.setProperty('--pl', T.color(a).l);
          svg.appendChild(g); const L = g.querySelector('.b1'), n = L.getTotalLength(); g.style.setProperty('--len', n); beams[a] = g; return g; },
        unbeam(a) { if (a) { if (beams[a]) beams[a].remove(); delete beams[a]; } else { svg.innerHTML = ''; for (const x in beams) delete beams[x]; } },
        reset() { api.unbeam(); for (const p in seat) { api.roles(p, null); seat[p].el.classList.remove('aim', 'hitme', 'held', 'known', 'off', 'sure', 'maybe', 'never'); const lk = $('.du-lk', seat[p].el); if (lk) lk.innerHTML = ''; seat[p].lk = null; } },
        dieEl: (p, ref) => seat[p] && seat[p].die[+ref[1]],
        locks(v2) { const st = v2.step, on = st && ['choose', 'tweak'].includes(st.type); for (const p of riv) { const o = seat[p], pl = P(p), lk = on && st.type === 'choose' && pl.locked; if (o.lk === lk) continue; o.lk = lk; const z = $('.du-lk', o.el); z.innerHTML = ''; if (lk) { const s = Art.seal({ color: T.color(p).d, glyph: 'spark', size: 30 }); s.classList.add('seal-stamp'); z.appendChild(s); } } },
        update(v2) { api.locks(v2); },
        sync(v2) { const ch = v2.ch; if (!ch || ch.id !== 'duel') return; api.volley(ch.round); for (const p in seat) { const r = ch.rolls[p]; if (r) api.faces(p, r.dice, (ch.vals || {})[p]); api.score(p, ch.data.score ? ch.data.score[p] || 0 : 0); el.classList.toggle('blank', !r); } if (!ch.revealed) api.reset(); else for (const p in seat) { const x = ch.choices[p]; if (x) { api.roles(p, x.strike); if (x.target) api.beam(p, x.target, 'on'); } } api.locks(v2); },
        destroy() { svg.remove(); }
      }; return api;
    },
    steps: {
      tweak(T, c, v, B) { const own = B.seat[v.me]; return T.tweakCtl(c, { dice: own.die.map((d, i) => ({ ref: 'd' + i, el: d, hit: own.slot[i] })), title: 'Tap one of your dice to reroll it for a Spark' }); },
      choose: duelChoose, peek(T, c, v, B) { const info = c.info || {}; for (const p in info) { const x = info[p].choice; if (x) { B.roles(p, x.strike, true); if (x.target) B.beam(p, x.target, 'on peek'); } } snd('glow'); const own = v.ch.choices[v.me]; if (own && T.sel.strike == null) { T.sel.strike = own.strike; T.sel.target = own.target; } const ctl = duelChoose(T, c, v, B), was = JSON.stringify([T.sel.strike, T.sel.target]); const names = join(Object.keys(info).map(T.name)); ctl.lead = 'You see ' + names + '. '; T.say('Second Look: ' + names + ' lies open before you'); const val = ctl.value; ctl.value = () => JSON.stringify([T.sel.strike, T.sel.target]) === was ? null : val(); ctl.label = () => JSON.stringify([T.sel.strike, T.sel.target]) === was ? 'Keep my choice' : 'Change it'; return ctl; },
      react(T, c, v, B) { T.sel.strike = v.ch.choices[v.me].strike; if (!T.sel.target) T.sel.target = v.ch.choices[v.me].target; const ctl = duelChoose(T, c, v, B, true); T.say('Undertow: turn your Strike on someone else?'); ctl.value = () => ({ target: T.sel.target }); ctl.label = () => T.sel.target === v.ch.choices[v.me].target ? 'Hold my aim' : 'Turn on ' + P(T.sel.target).name; return ctl; }
    },
    beats: {
      async roll(T, b, B) {
        const e = b.find('roll'), v = T.v; if (!e || !B) return; B.reset(); B.volley(e.round); B.el.classList.remove('blank'); T.say(e.round === 1 ? 'Every lantern throws two dice' : e.round === k('DUEL_VOLLEYS', 3) ? 'The last volley' : null);
        const slots = []; for (const p of T.order().map(x => x.id)) { const r = e.rolls[p]; if (!r) continue; const o = B.seat[p]; o.faces = r.dice.slice(); o.vals = r.dice.slice(); o.die.forEach((d, i) => { $('.du-mod', o.slot[i]).textContent = ''; slots.push({ el: d, face: r.dice[i], color: T.dieColor(p), main: isMe(p), delay: (isMe(p) ? 0 : 120) + i * 70 }); }); }
        await b.wait(250); await T.roll(slots, { duration: 1900 }); T.say(null); b.hurry(); const h1 = e.rolls[v.me]; if (h1) T.say(h1.dice[0] === h1.dice[1] ? 'A pair of ' + h1.dice[0] + 's: no secrets there' : 'Your ' + Math.max(...h1.dice) + ' and your ' + Math.min(...h1.dice) + ', for all to see'); await b.wait(4100);
      },
      async tweaks(T, b, B) {
        const v = T.v, re = [], ch = b.ch; if (!B || !ch) return; T.say(null); const show = T.playTweaks(b, B);
        for (const p in B.seat) { const o = B.seat[p], r = ch.rolls[p]; if (r) o.die.forEach((d, i) => { if (d.face !== r.dice[i]) re.push({ el: d, face: r.dice[i], color: T.dieColor(p), main: isMe(p), delay: i * 60, p }); }); } if (re.length) { await b.sleep(200); await T.roll(re, { duration: 950 }); } else await Promise.race([show, b.sleep(1300)]); for (const p in B.seat) if (ch.rolls[p]) B.faces(p, ch.rolls[p].dice, (ch.vals || {})[p]);
      },
      async reveal(T, b, B) {
        const e = b.find('reveal'); if (!e || !B) return; T.ctlEl.innerHTML = ''; B.on(null); B.unbeam(); for (const p in B.seat) B.seat[p].el.classList.remove('aim', 'off', 'sure', 'maybe', 'never'); T.say('Lanterns up…'); snd('heartbeat'); buzz(H.heart); await b.wait(750); snd('heartbeat', { vol: 1.15 }); snd('drumroll', { vol: .3 }); await b.wait(1300);
        T.say(null); for (const p in B.seat) { const z = $('.du-lk', B.seat[p].el); if (z) z.innerHTML = ''; B.seat[p].lk = null; if (e.choices[p]) B.roles(p, e.choices[p].strike, true); } snd('reveal', { vol: .7 }); snd('beam'); buzz(H.double); await b.sleep(140); for (const p in e.choices) { const g = B.beam(p, e.choices[p].target, 'draw' + (isMe(e.choices[p].target) ? ' atme' : '')); void g; }
        const at = Object.keys(e.choices).filter(p => e.choices[p].target === T.v.me); T.say(at.length ? join(at.map(T.name)) + (at.length > 1 ? ' strike' : ' strikes') + ' at you!' : 'Nobody aims at you'); await b.wait(2000); await T.playCasts(b, b.all('cast').filter(x => x.when !== 'tweak'));
      },
      async score(T, b, B) {
        const e = b.find('duel'); if (!e || !B) return; T.ctlEl.innerHTML = ''; B.on(null); const react = b.find('react'); for (const p in e.choices) { B.faces(p, B.seat[p].faces, e.vals[p]); B.roles(p, e.choices[p].strike, !!react); B.beam(p, e.choices[p].target, 'on'); } T.say(null);
        const A = e.attacks.slice().sort((x, y) => (isMe(x.a) || isMe(x.b) ? 1 : 0) - (isMe(y.a) || isMe(y.b) ? 1 : 0)), st = Math.min(720, 2700 / A.length), sc = {}; for (const p in B.seat) sc[p] = B.seat[p].score; const hit = k('DUEL_HIT', 3), par = k('DUEL_PARRY', 3);
        for (const x of A) {
          const from = B.seat[x.a], to = B.seat[x.b], g = B.beam(x.a, x.b, 'fire'), mine = isMe(x.a) || isMe(x.b); void g; snd('beam', { vol: mine ? .8 : .45, pitch: 1.1 }); await b.sleep(Math.min(200, st * .35)); const q = Art.fx.center(isMe(x.b) ? $('.pl-s', to.el.querySelector('.g')) || to.el : to.el);
          if (x.res === 'hit') { Art.fx.burst(q.x, q.y, { color: T.color(x.a).c, count: mine ? 26 : 14, radius: mine ? 120 : 70 }); snd('hit', { vol: mine ? 1 : .55 }); to.el.classList.add('hitme'); T.float(from.el, '+' + hit, 'gold'); sc[x.a] += hit; B.score(x.a, sc[x.a], true); if (mine) buzz(isMe(x.b) ? H.thud : H.double); T.say(isMe(x.a) ? 'Your ' + x.strike + ' breaks ' + P(x.b).name + '’s Guard of ' + x.guard + '!' : isMe(x.b) ? P(x.a).name + '’s ' + x.strike + ' breaks your Guard of ' + x.guard : P(x.a).name + ' hits ' + P(x.b).name); }
          else if (x.res === 'parry') { Art.fx.sparkle(q.x, q.y, { color: '#a9f0ff', count: mine ? 22 : 10 }); snd('parry', { vol: mine ? 1 : .55 }); to.el.classList.add('held'); T.float(to.el, '+' + par, 'verd'); sc[x.b] += par; B.score(x.b, sc[x.b], true); if (mine) buzz(H.double); T.say(isMe(x.b) ? 'Your Guard of ' + x.guard + ' holds against ' + P(x.a).name + '!' : isMe(x.a) ? P(x.b).name + ' turns your ' + x.strike + ' aside' : P(x.b).name + ' parries ' + P(x.a).name); }
          else { Art.fx.smoke(q.x, q.y, { count: 8 }); snd('miss'); T.float(to.el, 'Mist', 'soot'); T.say(T.name(x.a) + (isMe(x.a) ? ' strike' : ' strikes') + ' only mist'); }
          await b.sleep(st - Math.min(200, st * .35)); if (B.seat[x.a]) { const y = B.beam(x.a, x.b, 'spent'); void y; }
        }
        for (const p in e.score) B.score(p, e.score[p]); b.hurry(); await b.wait(3900);
      }
    },
    demo(el, T) {
      return T.loop(el, async s => {
        const D = (f, c) => Art.die(f, { color: c, size: 40, yaw: .1 }), a = [D(1, 'p0'), D(1, 'p0')], f = [D(1, 'p3'), D(1, 'p3')], cap2 = h('b.dm-c');
        const slot = (t, d) => h('span.dm-s.' + t, null, h('span', null, d), h('i', { html: Art.icon(t === 's' ? 'beam' : 'ward', 13) }));
        const L = h('div.dm-p', null, Art.avatar('owl+beret', { size: 44, color: 0 }), h('div.row', { style: { gap: '6px' } }, slot('s', a[0]), slot('g', a[1]))), R = h('div.dm-p.r', null, Art.avatar('fox+none', { size: 44, color: 3 }), h('div.row', { style: { gap: '6px' } }, slot('s', f[0]), slot('g', f[1]))), bm = h('i.dm-b'); el.append(h('div.dm', null, L, bm, R), cap2); cap2.textContent = 'Everyone rolls two dice, in the open';
        await s(500); await Promise.race([Art.tumble([{ el: a[0], face: 5, color: 'p0' }, { el: a[1], face: 2, color: 'p0', delay: 60 }, { el: f[0], face: 1, color: 'p3', delay: 40 }, { el: f[1], face: 4, color: 'p3', delay: 90 }], { duration: 1300, quiet: true }), s(2200)]); if (!el.isConnected) return; await s(700);
        cap2.textContent = 'In secret, you strike with the 5'; L.querySelector('.s').classList.add('on'); await s(1500); cap2.textContent = 'The fox guards with the 4'; R.querySelector('.g').classList.add('on'); await s(1400); bm.classList.add('go'); await s(420); cap2.innerHTML = '5 beats 4: a hit, <u>+3</u>'; R.classList.add('ouch'); await s(2100);
        bm.classList.remove('go'); bm.classList.add('back'); R.classList.remove('ouch'); L.querySelector('.s').classList.remove('on'); R.querySelector('.g').classList.remove('on'); R.querySelector('.s').classList.add('on'); L.querySelector('.g').classList.add('on'); cap2.textContent = 'The fox’s 1 meets your Guard of 2'; await s(1500); L.classList.add('held'); cap2.innerHTML = 'You parry: the points are yours, <u>+3</u>'; await s(2400);
      });
    }
  });
  function duelChoose(T, c, v, B, targetOnly) {
    const S = T.sel, me = v.me, vals = (v.ch.vals || {})[me] || B.seat[me].vals, riv = T.rivals().map(p => p.id); if (S.strike == null) S.strike = vals[1] > vals[0] ? 1 : 0; if (riv.length === 1) S.target = riv[0];
    const odds = p => { const s = vals[S.strike], g = ((v.ch.vals || {})[p] || [0, 0]), lo = Math.min(...g), hi = Math.max(...g); return s > hi ? 'sure' : s > lo ? 'maybe' : 'never'; }, ctl = { lead: '' };
    const OD = { sure: 'Sure hit', maybe: 'Could hit', never: 'Cannot hit' };
    function paint(a) {
      B.roles(me, S.strike, a); for (const p of riv) { const o = B.seat[p], x = odds(p); o.el.classList.remove('sure', 'maybe', 'never'); o.el.classList.add(x); o.el.classList.toggle('aim', S.target === p); o.el.classList.toggle('off', !!S.target && S.target !== p); $('.du-o', o.el).textContent = OD[x]; o.el.setAttribute('aria-pressed', String(S.target === p)); }
      if (S.target) B.beam(me, S.target, a === 'aim' ? 'draw aiming' : 'on aiming'); else B.unbeam(me);
      const s = vals[S.strike], gd = vals[1 - S.strike], n = S.target && P(S.target).name, g = S.target && ((v.ch.vals || {})[S.target] || [0, 0]); T.say(!S.target ? 'Tap a rival to aim. Tap your dice to swap them.' : odds(S.target) === 'sure' ? 'Your ' + s + ' beats anything ' + n + ' can raise' : odds(S.target) === 'maybe' ? 'Your ' + s + ' hits, unless ' + n + ' guards with the ' + Math.max(...g) : 'Your ' + s + ' cannot break ' + n + '’s Guard'); void gd;
    }
    B.on(p => { if (T.ctl && T.ctl.locked) return; if (riv.length === 1 && !targetOnly) return; S.target = p; paint('aim'); snd('beam', { vol: .35, pitch: 1.3 }); T.changed(); }, () => { if (targetOnly || (T.ctl && T.ctl.locked)) return; S.strike = 1 - S.strike; snd('flip', { vol: .6 }); buzz(8); paint(true); T.changed(); }); paint();
    return Object.assign(ctl, { valid: () => !!S.target, value: () => riv.length === 1 && !targetOnly ? { strike: S.strike } : { target: S.target, strike: S.strike }, label: () => S.target ? 'Lock it in' : 'Choose your target', hint: 'Tap a rival to aim at', onLock() { B.on(null); B.el.classList.add('locked'); B.seat[me].el.classList.add('sealed'); }, onUnlock() { B.el.classList.remove('locked'); B.seat[me].el.classList.remove('sealed'); }, destroy() { B.on(null); B.el.classList.remove('locked'); B.seat[me].el.classList.remove('sealed'); for (const p of riv) B.seat[p].el.classList.remove('sure', 'maybe', 'never', 'off'); } });
  }
  T.ensureBoard = ensureBoard; T.eventsOf = eventsOf; T.report = report;
})();
