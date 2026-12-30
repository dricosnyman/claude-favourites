/* =====================================================================
   MISTLECROFT — "LEARN THE MINI-GAMES": the guide with worked examples.
   The words and examples are in 45_guide_data.js (single source). This file only shows them.

   UI.guide.open()            the list; or the page that was open, if the guide was closed a moment ago
   UI.guide.open('spire')     that mini-game's page; UI.guide.open('spire', { tab: 'example' }) starts at its example
   UI.guide.open('basics')    "Know these things first" and the Glow table
   UI.guide.close()           UI.guide.isOpen

   It is a layer over whatever screen is showing, on this phone only: nothing is sent, the game
   underneath is neither paused nor changed and keeps drawing itself, so closing the guide always
   lands on the current screen. While an evening is running a bar under the title says when it
   is this player's turn (with the seconds left) and chimes once.
   ===================================================================== */
UI.guide = (function () {
  'use strict';
  const AV = ['fox', 'cat', 'toad', 'hare'], RESUME_MS = 10 * 60 * 1000;
  const snd = (n, o) => { try { Audio.play(n, o); } catch (e) {} }, tap = () => { try { Audio.unlock(); } catch (e) {} snd('tap'); Haptic.buzz(6); };
  const calm = () => { try { return Art.reducedMotion() || document.documentElement.classList.contains('calm'); } catch (e) { return false; } };
  const now = () => { try { return Net.now ? Net.now() : Date.now(); } catch (e) { return Date.now(); } };
  const D = () => UI.GuideData, games = () => D().games, gameOf = id => games().find(g => g.id === id);
  let root = null, S = null, last = null, lastFocus = null;

  /* ---------------------------------------------------------------- the notation of the examples */
  function die(n, m) {
    if (n === '?') return h('span.gd-hid', { role: 'img', 'aria-label': 'a hidden die' }, '?');
    const c = Art.die(+n, { type: 'd6', color: m === '*' ? 'gold' : m === 'x' ? '#d8525f' : 'ivory', size: 40, yaw: .1 });
    c.classList.add('gd-die'); if (m) c.classList.add(m === '*' ? 'star' : 'bad');
    c.removeAttribute('aria-hidden'); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'a die showing ' + n + (m === '*' ? ', marked gold' : m === 'x' ? ', marked red' : ''));
    return c;
  }
  const dsl = s => (String(s || '').match(/\{[^}]*\}[gb]?|\S+/g) || []).map(t => {
    let m;
    if ((m = t.match(/^\{(.*)\}([gb]?)$/))) return h('span.gd-chip' + (m[2] ? '.' + m[2] : ''), null, m[1]);
    if ((m = t.match(/^([1-6?])([*x]?)$/))) return die(m[1], m[2]);
    return h('span.gd-op', null, t.replace('~', ''));
  });
  function row(s, i) {
    const p = s.split('|'), who = D().who[i];
    return h('div.gd-pl' + (i ? '' : '.me'), { style: { '--c': Art.playerColor(i).c } },
      h('div.gd-who', null, Art.avatar(AV[i], { size: 32, color: i }), h('b', null, who)),
      h('div.gd-do', null, dsl(p[0]), p[1] ? h('small', null, p[1]) : null),
      h('strong.t-num', p[2] ? { 'aria-label': who + ': ' + p[2] + ' points' } : null, p[2] || ''));
  }
  const frame = (g, k) => { const f = g.f[k]; return h('div.gd-fr', null, h('h3.gd-ft', null, f[0]), h('p.gd-fx', null, f[1]), f[2] ? h('div.gd-mid', null, dsl(f[2])) : null, h('div.gd-rows', null, f.slice(3).map(row))); };

  /* ---------------------------------------------------------------- what the evening underneath is doing */
  function evening() {
    const s = Net.state; if (!s || !s.g || !Net.me || !s.phase || s.phase === 'lobby') return null;
    let v = null; try { v = UI.Table && UI.Table.el && UI.Table.v ? UI.Table.v : Engine.view(s, Net.me); } catch (e) { return null; }
    if (!v) return null; const c = v.choices, t = now(), tt = v.term && v.term.timetable, ci = v.term ? v.term.ci : -1;
    const o = { phase: v.phase, tonight: tt || [], current: v.phase === 'challenge' && tt ? tt[ci] : null, turn: false, soft: false, left: null, paused: !!v.paused, over: v.phase === 'over' };
    if (o.over || !c || c.done || v.paused || t < c.opensAt) return o;
    if (UI.Table && UI.Table.playing) return o;                       // the table is still showing what just happened
    o.turn = true; o.soft = c.type === 'brief' || c.type === 'term';
    if (v.step && v.step.deadline != null && !Net.practice) o.left = Math.max(0, Math.ceil((v.step.deadline - t) / 1000));
    return o;
  }
  function notice() {
    if (!root) return; const e = evening(), el = S.turnEl;
    const key = !e ? '' : e.over ? 'over' : e.paused ? 'paused' : e.turn ? (e.soft ? 'soft' : 'turn') : 'on';
    if (key !== S.turnKey) {
      el.className = 'gd-turn' + (key ? ' ' + key : ' hide'); el.innerHTML = '';
      if (key) {
        const txt = h('span.gd-tt'), go = h('button.btn.small' + (key === 'turn' ? '' : '.glass'), { onclick: () => { tap(); close(); } }, key === 'turn' ? 'Go' : 'Back to the game');
        el.appendChild(h('span.gd-ti', { html: Art.icon(key === 'turn' ? 'bell' : key === 'over' ? 'trophy' : key === 'paused' ? 'pause' : 'lantern', 20) })); el.appendChild(txt);
        if (key !== 'on') el.appendChild(go); S.turnTxt = txt;
      }
      if (key === 'turn' && S.turnKey != null) { snd('chime', { vol: .7 }); Haptic.buzz([30, 60, 30]); }
      S.turnKey = key;
    }
    if (!key) return;
    const t = key === 'over' ? 'The evening is over. The Cup has been given.' : key === 'paused' ? 'The game is paused.' : key === 'soft' ? 'The next part starts when everyone is ready.'
      : key === 'turn' ? 'It is your turn in the game' + (e.left != null ? ': ' + e.left + ' s left' : '') : 'The evening goes on behind this page. You will see here when it is your turn.';
    if (S.turnTxt.textContent !== t) S.turnTxt.textContent = t;
    el.classList.toggle('hot', key === 'turn' && e.left != null && e.left <= 10);
  }

  /* ---------------------------------------------------------------- pages */
  const emblem = g => { let m = 'spark'; try { m = UI.Table.motifOf('challenge', g.id); } catch (e) {} return h('span.gd-em', { html: `<svg viewBox="0 0 100 100" aria-hidden="true">${Art.motif(m, { a: '#ffd890', b: '#6d5bb0', ink: '#120e2c', glow: '#fff4d6' })}</svg>` }); };
  function listPage() {
    const d = D(), e = evening(), tonight = e ? e.tonight : [];
    const item = (g, i) => h('button.gd-it', { onclick: () => { tap(); show(g.id); } }, emblem(g), h('span.gd-in', null, h('b', null, g.n), h('span', null, g.goal)),
      e && e.current === g.id ? h('span.gd-tag.now', null, 'Now') : tonight.includes(g.id) ? h('span.gd-tag', null, 'Tonight') : null, h('span.gd-go', { html: Art.icon('next', 20) }));
    const first = h('button.gd-it.first', { onclick: () => { tap(); show('basics'); } }, h('span.gd-em.b', { html: Art.icon('lantern', 30) }), h('span.gd-in', null, h('b', null, 'Know these things first'), h('span', null, 'Six short points that hold for every mini-game, and what each place pays.')), h('span.gd-go', { html: Art.icon('next', 20) }));
    const atGate = UI.current === 'gatehouse' && UI.practice && !Net.practice;
    return h('div.gd-page.gd-list', null, h('h2.t-title.gold-text', null, d.title), h('p.t-body.gd-intro', null, d.intro),
      h('div.gd-items', null, first, games().map(item)),
      h('p.t-body.gd-foot', null, d.practice + ' ' + d.madeUp), atGate ? h('button.btn.small.glass.gd-prac', { onclick: () => { tap(); close(); UI.practice.open(); } }, h('span', { html: Art.icon('dice', 18) }), 'Practise against bots') : null);
  }
  function basicsPage() {
    const d = D(), A = (Engine.K && Engine.K.AWARDS) || {};
    return h('div.gd-page.gd-basics', null,
      h('div.gd-facts', null, d.basics.map((b, i) => h('div.gd-fact', null, h('span.step-num', null, String(i + 1)), h('div', null, h('b', null, b[0]), h('p', null, b[1]))))),
      h('h2.t-h2.gd-payh', null, d.payTitle),
      h('div.gd-pay', null, Object.keys(A).sort().map(n => h('div', null, h('b', null, n + ' players'), h('span', null, A[n].map(x => h('i.t-num', null, String(x))))))),
      h('p.t-body.gd-foot', null, d.madeUp), pager('basics'));
  }
  function pager(id, cls) {
    const ids = ['basics'].concat(games().map(g => g.id)), i = ids.indexOf(id), nm = x => x === 'basics' ? 'Know these things first' : gameOf(x).n;
    return h('div.gd-pager' + (cls ? '.' + cls : ''), null, i > 0 ? h('button.link-btn', { onclick: () => { tap(); show(ids[i - 1]); } }, '‹ ' + nm(ids[i - 1])) : h('span'), i < ids.length - 1 ? h('button.link-btn', { onclick: () => { tap(); show(ids[i + 1]); } }, nm(ids[i + 1]) + ' ›') : h('span'));
  }
  function gamePage(g, o) {
    const N = g.f.length, P = { at: Math.max(0, Math.min(N - 1, (o && o.at) || 0)), t: 0, tab: (o && o.tab) || 'rules' };
    const stage = h('div.gd-stage', { 'aria-live': 'polite' }), out = h('output.gd-out'), prog = h('i.gd-prog');
    const bW = h('button.btn.small.gd-w', { onclick: () => { tap(); P.t ? stop() : watch(); } }, 'Watch'), bB = h('button.btn.small.glass', { 'aria-label': 'Previous step', onclick: () => { tap(); stop(); go(P.at - 1); } }, 'Back'), bN = h('button.btn.small.glass', { 'aria-label': 'Next step', onclick: () => { tap(); stop(); go(P.at + 1); } }, 'Next');
    const dots = h('div.gd-dots', { 'aria-hidden': 'true' }, g.f.map(() => h('i')));
    const draw = dir => {
      const fr = frame(g, P.at); stage.innerHTML = ''; stage.appendChild(fr);
      if (dir && !calm()) fr.animate([{ opacity: 0, transform: 'translateX(' + (dir > 0 ? 26 : -26) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.16,1,.3,1)' });
      out.textContent = 'Step ' + (P.at + 1) + ' of ' + N; bB.disabled = P.at === 0; bN.disabled = P.at === N - 1; [...dots.children].forEach((d, i) => d.classList.toggle('on', i === P.at));
      if (last && last.id === g.id) last.at = P.at;
    };
    const go = i => { const to = Math.max(0, Math.min(N - 1, i)), dir = Math.sign(to - P.at); if (to === P.at) return; P.at = to; if (dir) snd('page', { vol: .3 }); draw(dir); };
    const wait = () => Math.max(6000, g.f[P.at][1].length * 62 + 2500);
    const bar = ms => { prog.getAnimations().forEach(a => a.cancel()); if (ms && !calm()) prog.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: ms, easing: 'linear', fill: 'forwards' }); };
    const stop = () => { clearTimeout(P.t); P.t = 0; bW.textContent = P.at >= N - 1 ? 'Watch again' : 'Watch'; bW.classList.remove('on'); bar(0); };
    const tick = () => { const ms = wait(); bar(ms); P.t = setTimeout(() => { if (!root || !stage.isConnected) return stop(); go(P.at + 1); if (P.at >= N - 1) stop(); else tick(); }, ms); };
    const watch = () => { if (P.at >= N - 1) { P.at = 0; draw(-1); } bW.textContent = 'Pause'; bW.classList.add('on'); tick(); };
    /* on a phone the buttons must not jump from step to step: the stage is as tall as the tallest step of this example */
    const fit = () => { if (!stage.isConnected || stage.offsetParent === null) return; stage.style.setProperty('--gd-h', '0px'); let mx = 0; for (let k = 0; k < N; k++) { stage.innerHTML = ''; stage.appendChild(frame(g, k)); mx = Math.max(mx, stage.scrollHeight); } stage.style.setProperty('--gd-h', mx + 'px'); P.fitW = innerWidth; draw(0); };
    let x0 = null, y0 = 0;
    stage.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    stage.addEventListener('touchend', e => { if (x0 == null) return; const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) { stop(); go(P.at + (dx < 0 ? 1 : -1)); } }, { passive: true });
    const tabs = ['rules', 'example'].map(t => h('button', { role: 'tab', onclick: () => { tap(); setTab(t); } }, t === 'rules' ? 'The rules' : 'An example'));
    const el = h('div.gd-page.gd-game', null, h('div.seg.gd-seg', { role: 'tablist' }, tabs),
      h('div.gd-cols', null,
        h('div.gd-rules', null, h('p.gd-goal', null, g.goal), h('h2.t-label', null, 'What you do'), h('ol', null, g.do.map(x => h('li', { html: x }))), h('h2.t-label', null, 'How you score'), h('ul', null, g.sc.map(x => h('li', { html: x }))),
          h('div.gd-tip', null, h('b', null, 'How to do well. '), g.tip), h('button.btn.small.glass.gd-toex', { onclick: () => { tap(); setTab('example'); } }, h('span', { html: Art.icon('play', 18) }), 'See the example'), pager(g.id, 'wide')),
        h('div.gd-ex', null, h('div.t-label.gd-exh', null, 'An example with four players'), stage, h('div.gd-ctl', null, prog, bW, bB, bN, h('span.gd-step', null, dots, out)))),
      pager(g.id, 'narrow'));
    const setTab = t => { P.tab = t; el.dataset.tab = t; tabs.forEach((b, i) => { const on = (i ? 'example' : 'rules') === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); }); if (t !== 'example') stop(); else if (P.fitW !== innerWidth) fit(); if (last && last.id === g.id) last.tab = t; if (S && S.body) S.body.scrollTop = 0; };
    setTab(P.tab); draw(0);
    el.gd = { stop, fit: () => { if (P.fitW !== innerWidth) fit(); }, key: k => { if (el.dataset.tab !== 'example' && getComputedStyle(tabs[0].parentNode).display !== 'none') return false; stop(); go(P.at + k); return true; } };
    return el;
  }

  /* ---------------------------------------------------------------- the layer */
  function show(id, o) {
    if (!root) return; if (S.page && S.page.gd) S.page.gd.stop();
    const g = id && id !== 'basics' ? gameOf(id) : null, el = g ? gamePage(g, o) : id === 'basics' ? basicsPage() : listPage();
    S.id = g ? g.id : id === 'basics' ? 'basics' : null; last = S.id ? { id: S.id, tab: (o && o.tab) || 'rules', at: (o && o.at) || 0, when: Date.now() } : null;
    S.body.innerHTML = ''; S.body.appendChild(el); S.body.scrollTop = 0; S.page = el;
    S.backBtn.setAttribute('aria-label', S.id ? 'Back to the list' : 'Close the guide'); S.backBtn.title = S.id ? 'All mini-games' : 'Close';
    S.ttl.textContent = g ? g.n : id === 'basics' ? 'Know these things first' : 'Learn the mini-games'; S.ttl.classList.toggle('big', !!S.id);
    S.sub.textContent = g ? 'Mini-game ' + (games().indexOf(g) + 1) + ' of ' + games().length : ''; S.body.classList.toggle('game', !!g);
    if (!calm()) el.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.16,1,.3,1)' });
    if (el.gd) el.gd.fit();
    try { S.ttl.focus({ preventScroll: true }); } catch (e) {}
  }
  function back() { if (!root) return; if (S.id) { snd('page', { vol: .35 }); show(null); } else close(); }
  function onKey(e) {
    if (!root) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); back(); }
    else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && S.page && S.page.gd && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '')) { if (S.page.gd.key(e.key === 'ArrowRight' ? 1 : -1)) e.preventDefault(); }
  }
  const onHide = () => { if (root && document.hidden && S.page && S.page.gd) S.page.gd.stop(); };
  const onSize = () => { if (root && S.page && S.page.gd) S.page.gd.fit(); };
  function open(id, o) {
    if (!D()) return;
    document.querySelectorAll('.scrim').forEach(s => s.click());            // a sheet that led here closes itself
    if (root) { show(id || null, o); return; }
    lastFocus = document.activeElement;
    const backBtn = h('button.icon-btn', { onclick: () => { tap(); back(); }, html: Art.icon('back') }), sub = h('span.gd-sub'), ttl = h('h1.gd-h', { tabindex: '-1' });
    const body = h('div.gd-body'), turnEl = h('div.gd-turn.hide', { role: 'status' });
    root = h('div.gd', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Learn the mini-games' },
      h('div.gd-bar', null, backBtn, h('div.gd-mid2', null, ttl, sub), h('button.icon-btn', { 'aria-label': 'Close the guide', title: 'Close', onclick: () => { tap(); close(); }, html: Art.icon('close') })),
      turnEl, body);
    S = { body, turnEl, backBtn, sub, ttl, turnKey: null, page: null, id: null };
    document.body.appendChild(root); const app = document.getElementById('app'); if (app) app.inert = true;
    document.addEventListener('keydown', onKey, true); document.addEventListener('visibilitychange', onHide); window.addEventListener('resize', onSize);
    snd('page', { vol: .5 });
    if (!id && last && Date.now() - last.when < RESUME_MS) show(last.id, { tab: last.tab, at: last.at }); else show(id || null, o);
    notice(); S.turnKey = S.turnKey || ''; S.iv = setInterval(notice, 400);
  }
  function close() {
    if (!root) return; const el = root, s = S; if (s.page && s.page.gd) s.page.gd.stop(); clearInterval(s.iv); if (last) last.when = Date.now();
    root = null; S = null; document.removeEventListener('keydown', onKey, true); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('resize', onSize);
    const app = document.getElementById('app'); if (app) app.inert = false;
    el.classList.add('out'); setTimeout(() => el.remove(), calm() ? 0 : 260); snd('page', { vol: .4 });
    try { if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true }); } catch (e) {} lastFocus = null;
  }
  return { open, close, get isOpen() { return !!root; } };
})();
