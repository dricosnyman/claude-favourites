/* ==========================================================================
   MISTLECROFT — UI (UI builder): the phone flow. Phase 1 = pre-game.

   API
   UI.init()                 wire Net events, global listeners, first screen (boot calls it)
   UI.render(state)          called on every Net state change (also wired here)
   UI.toast(msg, kind, ms)   kind: 'info' | 'ok' | 'err'
   UI.sheet(el, {onClose})   bottom sheet → close()
   UI.confirm(text, {yes,no}) → Promise<boolean>
   UI.settings()  UI.howTo()  UI.go(step)  UI.current
   Flow: splash → name → familiar → gatehouse (create | join | rejoin) → lobby → game.
   An invite link (?room=CODE) goes splash → name → familiar → invitation → lobby.
   ========================================================================== */
Object.assign(UI, (function () {
  'use strict';
  const L = { step: 'splash', name: Store.get('name', ''), avatar: Store.get('avatar', null), hat: Store.get('hat', 'none'), code: '', busy: false, splashAt: 0, statusTimer: 0, lastErrSeq: -1, lastPhase: null, joinedOnce: false };
  let cur = null, curEl = null, lobbyApi = null, overlayEl = null;
  const MAX_NAME = 16;
  const app = () => document.getElementById('app');
  const tap = () => { try { Audio.unlock(); Audio.play('tap'); } catch (e) {} Haptic.buzz(6); };

  /* ---------------------------------------------------------------- content helpers (engine-tolerant) */
  const C = () => (Engine && Engine.CONTENT) || {};
  function housesList() {
    const hs = C().houses; let arr = null;
    if (Array.isArray(hs)) arr = hs; else if (hs && typeof hs === 'object') arr = Object.keys(hs).map(k => Object.assign({ id: k }, hs[k]));
    if (arr && arr.length) { try { Art.setHouses(arr); } catch (e) {} return arr.map(h0 => Object.assign({}, Art.HOUSES[h0.id] || {}, h0)); }
    return Object.values(Art.HOUSES);
  }
  function playersOf(st) {
    const P = st && st.players; let arr = [];
    if (Array.isArray(P)) arr = P.map((p, i) => typeof p === 'object' ? Object.assign({ seat: i }, p, { id: p.id != null ? p.id : (p.pid != null ? p.pid : p.player) }) : { id: p, seat: i });
    else if (P && typeof P === 'object') arr = Object.keys(P).map((k, i) => Object.assign({ seat: i }, P[k], { id: k }));
    return arr.filter(p => p && p.id && !p.left && !p.kicked);
  }
  const hostOf = st => (st && (st.host || st.hostId)) || (playersOf(st)[0] || {}).id || null;
  const colorIdx = (st, pid) => { const p = playersOf(st).find(x => x.id === pid); if (p && p.color != null) return p.color; const i = (Net.seats ? Net.seats() : playersOf(st).map(x => x.id)).indexOf(pid); return i < 0 ? 0 : i; };
  const avatarOf = p => (p && (p.avatar || p.familiar)) || Art.AVATARS[Art.hash(String(p && p.id)) % Art.AVATARS.length].id;
  const online = pid => Net.online && Net.online.has ? Net.online.has(pid) : true;
  const ghost = pid => Net.ghosts && Net.ghosts.has ? Net.ghosts.has(pid) : false;
  const phaseName = ph => String(ph || '').replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  /* ---------------------------------------------------------------- toasts / sheets / overlays */
  function toast(msg, kind, ms) {
    const host = document.getElementById('mc-toasts'); if (!host || !msg) return;
    const ic = kind === 'err' ? 'close' : kind === 'ok' ? 'check' : 'sparkle';
    const t = h('div.toast' + (kind === 'err' ? '.err' : kind === 'ok' ? '.ok' : ''), { role: kind === 'err' ? 'alert' : 'status' });
    t.innerHTML = `<span class="ti" style="color:${kind === 'err' ? '#ff9d8c' : kind === 'ok' ? '#86e6b0' : '#ffd890'}">${Art.icon(ic, 24)}</span>`; t.appendChild(h('span', null, String(msg)));
    host.appendChild(t); while (host.children.length > 3) host.firstChild.remove();
    const kill = () => { t.classList.add('out'); setTimeout(() => t.remove(), 360); };
    t.addEventListener('click', kill); setTimeout(kill, ms || (kind === 'err' ? 4600 : 3000));
    if (kind === 'err') { try { Audio.play('error'); } catch (e) {} Haptic.buzz([20, 40, 20]); }
  }
  function sheet(content, o) {
    o = o || {}; const scrim = h('div.scrim'), sh = h('div.sheet', { role: 'dialog', 'aria-modal': 'true' }, h('div.grip'), content);
    let closed = false; const close = () => { if (closed) return; closed = true; scrim.classList.add('out'); sh.classList.add('out'); setTimeout(() => { scrim.remove(); sh.remove(); }, 330); if (o.onClose) o.onClose(); };
    scrim.addEventListener('click', close);
    let y0 = null; sh.addEventListener('touchstart', e => { if (sh.scrollTop <= 0) y0 = e.touches[0].clientY; }, { passive: true });
    sh.addEventListener('touchmove', e => { if (y0 != null && e.touches[0].clientY - y0 > 90) { y0 = null; close(); } }, { passive: true });
    document.body.appendChild(scrim); document.body.appendChild(sh); try { Audio.play('page', { vol: .6 }); } catch (e) {}
    return close;
  }
  function confirm(text, o) {
    o = o || {}; return new Promise(res => {
      let done = false; const fin = v => { if (done) return; done = true; close(); res(v); };
      const body = h('div.stack.center', { style: { padding: '4px 4px 6px' } },
        h('div.t-h2', null, text), o.sub ? h('p.t-body', null, o.sub) : null,
        h('div.row', { style: { width: '100%', marginTop: '10px' } },
          h('button.btn.glass', { style: { flex: 1 }, onclick: () => { tap(); fin(false); } }, o.no || 'Stay'),
          h('button.btn' + (o.danger ? '.danger' : ''), { style: { flex: 1 }, onclick: () => { tap(); fin(true); } }, o.yes || 'Yes')));
      const close = sheet(body, { onClose: () => fin(false) });
    });
  }
  function reconnecting(on, text) {
    if (on && !overlayEl) {
      overlayEl = h('div.reconnect', { role: 'alert' }, h('div.box',
        h('div.wisp', { html: `<svg viewBox="0 0 100 100"><defs><radialGradient id="rcg"><stop offset="0" stop-color="#ffd890" stop-opacity=".9"/><stop offset="1" stop-color="#ffd890" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="50" r="40" fill="url(#rcg)" class="breathe" style="transform-origin:50px 50px"/><g class="spin" style="transform-origin:50px 50px"><circle cx="50" cy="12" r="4" fill="#fff4d6"/><circle cx="88" cy="50" r="3" fill="#ffd890" opacity=".7"/><circle cx="50" cy="88" r="2.4" fill="#ffd890" opacity=".5"/><circle cx="12" cy="50" r="1.8" fill="#ffd890" opacity=".3"/></g><g transform="translate(30 28) scale(.4)">${Art.motif('lantern', { a: '#e9c468', b: '#fff6dc', ink: '#1a1206', glow: '#ffb347' })}</g></svg>` }),
        h('div.t-h2.candle-glow', null, 'Finding the thread again…'),
        h('p.t-body.rc-text', null, text || 'The connection slipped. Your place is kept — hold on a moment.'),
        h('button.btn.ghost', { onclick: () => { tap(); try { Net.rejoin && Net.rejoin().catch(() => {}); } catch (e) {} } }, 'Try again now')));
      document.getElementById('mc-overlay').appendChild(overlayEl);
    } else if (!on && overlayEl) { const el = overlayEl; overlayEl = null; el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400 }).onfinish = () => el.remove(); toast('Back in the room', 'ok', 1800); }
  }

  /* ---------------------------------------------------------------- screen switching */
  function show(key, build, o) {
    o = o || {};
    if (o.camera != null) Art.scene.camera(o.camera, o.camMs);
    if (o.mood) Art.scene.mood(o.mood);
    const el = build(); el.classList.add('screen'); el.dataset.screen = key;
    const old = curEl; if (cur === 'game' && key !== 'game' && UI.Table) UI.Table.unmount(); cur = key; curEl = el; L.step = key;
    el.classList.add('screen-enter'); app().appendChild(el);
    setTimeout(() => el.classList.remove('screen-enter'), 760);
    if (old) { old.classList.add('screen-leave'); setTimeout(() => old.remove(), 460); }
    if (o.sound !== false) try { Audio.play('page', { vol: .45 }); } catch (e) {}
    return el;
  }
  const topbar = (left, mid, right) => h('div.topbar', null, left || h('div', { style: { width: '46px' } }), h('div.mid', null, mid || ''), right || h('div', { style: { width: '46px' } }));
  const iconBtn = (name, label, fn) => h('button.icon-btn', { 'aria-label': label, title: label, onclick: () => { tap(); fn(); }, html: Art.icon(name) });
  const gear = () => iconBtn('gear', 'Settings', settings);
  const back = fn => iconBtn('back', 'Back', fn);
  const rule = () => h('div', { html: Art.orn('divider'), style: { color: 'var(--gold)' } });

  /* ---------------------------------------------------------------- SPLASH */
  function splash() {
    L.splashAt = performance.now();
    Art.scene.camera(1, 1); setTimeout(() => Art.scene.camera(.12, 4200), 60);
    return show('splash', () => {
      const el = h('div', { style: { justifyContent: 'flex-start', cursor: 'pointer' } });
      const col = h('div.col.center', { style: { flex: '1', justifyContent: 'center', gap: '18px', paddingBottom: '8vh' } },
        h('div', { style: { height: '6vh' } }), Art.logo({ animate: true }),
        h('p.t-flavour', { style: { opacity: 0, animation: 'riseIn 1s 2.2s var(--ease-out) both', maxWidth: '300px' } }, 'Light your lantern. Outshine the dusk.'),
        h('div.spacer'),
        h('div.stack.center', { style: { opacity: 0, animation: 'riseIn 1s 2.9s var(--ease-out) both', gap: '14px' } },
          h('div.tap-hint', null, 'Tap to enter'),
          h('div.t-small.splash-foot', null, '2–6 players · a phone each · about 40 minutes')));
      el.appendChild(col);
      el.addEventListener('click', () => { tap(); try { Audio.play('chime'); } catch (e) {} afterSplash(); }, { once: true });
      return el;
    }, { mood: 'night', sound: false });
  }
  function afterSplash() {
    if (inRoomSeated()) return route(true);
    if (!validName(L.name)) return nameStep();
    if (!L.avatar) return familiarStep();
    if (Net.room && Net.invite && !Net.me) return invitation();
    gatehouse();
  }
  const validName = n => typeof n === 'string' && n.trim().length >= 1;

  /* ---------------------------------------------------------------- NAME */
  function nameStep() {
    const el = show('name', () => {
      const inp = h('input.input', { type: 'text', maxlength: MAX_NAME, autocomplete: 'nickname', autocapitalize: 'words', spellcheck: 'false', placeholder: 'Your name', value: L.name || '', enterkeyhint: 'next', 'aria-label': 'Your name' });
      const go = h('button.btn.block.big', { onclick: () => submit() }, 'Continue');
      const submit = () => { const v = inp.value.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME); if (!v) { inp.parentElement.classList.remove('shake'); void inp.offsetWidth; inp.parentElement.classList.add('shake'); toast('Every student needs a name', 'err'); return; } tap(); L.name = v; Store.set('name', v); if (Net.room && Net.me && Net.seated && Net.seated()) { try { Net.send('rename', { name: v }); } catch (e) {} route(true); } else familiarStep(); };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
      const upd = () => go.disabled = !inp.value.trim(); inp.addEventListener('input', upd); upd();
      const slip = h('div.parch.parch-shadow.stack', { style: { padding: '22px 20px 18px', transform: 'rotate(-.6deg)' } },
        h('div.row.between', null, h('div.t-label', null, 'Enrolment slip'), h('div.t-label', { style: { opacity: .6 } }, 'No. ' + (1000 + (Art.hash(String(Date.now())) % 8999)))),
        inp, h('div.t-small', { style: { color: 'var(--parch-ink-2)', textAlign: 'center' } }, 'Shown on your lantern all evening · up to ' + MAX_NAME + ' letters'));
      const el = h('div', null, topbar(validName(L.name) ? back(() => gatehouse()) : null, null, gear()),
        h('div.col.stagger', { style: { flex: 1, justifyContent: 'center', paddingBottom: '6vh' } },
          h('div.t-label.center', null, 'Enrolment · 1 of 2'), h('h1.t-title.center', null, 'What shall the Academy call you?'), rule(), slip, h('div', { style: { height: '8px' } }), go));
      setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch (e) {} }, 650);
      return el;
    }, { camera: .5, mood: 'calm' });
    return el;
  }

  /* ---------------------------------------------------------------- FAMILIAR */
  const fullAvatar = () => (L.avatar || 'fox') + (L.hat && L.hat !== 'none' ? '+' + L.hat : '');
  function familiarStep() {
    let pick = L.avatar || Art.AVATARS[Art.hash(L.name || 'x') % Art.AVATARS.length].id, hat = L.hat || 'none';
    const taken = new Set(playersOf(Net.state).filter(p => p.id !== Net.me).map(p => String(avatarOf(p)).split('+')[0]));
    show('familiar', () => {
      const preview = h('div.row.center', { style: { gap: '14px', minHeight: '86px' } });
      const renderPreview = () => { preview.innerHTML = ''; const av = Art.avatar(pick, { size: 78, color: 'amber', hat }); av.animate([{ transform: 'scale(.7) rotate(-8deg)' }, { transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.34,1.56,.64,1)' }); preview.appendChild(av); preview.appendChild(h('div.stack', { style: { gap: '2px' } }, h('div.t-h2', null, L.name), h('div.t-flavour', { style: { fontSize: '16px' } }, 'and their ' + (Art.AVATARS.find(a => a.id === pick) || {}).name.toLowerCase()))); };
      const grid = h('div.avatar-grid', { role: 'radiogroup', 'aria-label': 'Familiars' });
      Art.AVATARS.forEach((a, i) => { const b = h('button.avatar-pick' + (a.id === pick ? '.on' : '') + (taken.has(a.id) ? '.taken' : ''), { role: 'radio', 'aria-checked': String(a.id === pick), 'aria-label': a.name, onclick: () => { tap(); pick = a.id; grid.querySelectorAll('.avatar-pick').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); renderPreview(); try { Audio.play('glow', { vol: .5, pitch: .9 + i * .03 }); } catch (e) {} } }); b.innerHTML = Art.avatarSVG(a.id, i % 6); b.appendChild(h('span.nm', null, a.name)); grid.appendChild(b); });
      renderPreview();
      const hats = h('div.hat-row', { role: 'radiogroup', 'aria-label': 'Hats' });
      Art.HATS.forEach((ht, i) => { const b = h('button.hat-pick' + (ht.id === hat ? '.on' : ''), { role: 'radio', 'aria-checked': String(ht.id === hat), 'aria-label': ht.name, title: ht.name, onclick: () => { tap(); hat = ht.id; hats.querySelectorAll('.hat-pick').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); renderPreview(); } });
        b.innerHTML = ht.id === 'none' ? `<svg viewBox="0 0 100 60"><circle cx="50" cy="34" r="16" fill="none" stroke="#9089ad" stroke-width="3" stroke-dasharray="4 5"/><path d="M38 22l24 24" stroke="#9089ad" stroke-width="3" stroke-linecap="round"/></svg>` : `<svg viewBox="16 -40 68 46">${Art.hatSVG(ht.id, Art.playerColor('amber'))}</svg>`; hats.appendChild(b); });
      const go = h('button.btn.block.big', { onclick: () => { tap(); L.avatar = pick; Store.set('avatar', pick); L.hat = hat; Store.set('hat', hat); try { Audio.play('success'); } catch (e) {} if (Net.room && Net.invite && !Net.me) invitation(); else gatehouse(); } }, 'Enter the Academy');
      return h('div', null, topbar(back(() => nameStep()), null, gear()),
        h('div.col.stagger', { style: { flex: 1, justifyContent: 'center', gap: '16px' } },
          h('div.t-label.center', null, 'Enrolment · 2 of 2'), h('h1.t-title.center', null, 'Choose your familiar'), preview,
          h('div.panel.tight.stack', { style: { padding: '16px 12px 14px', gap: '14px' } }, grid, h('div.t-label.dim.center', null, 'And a hat for the evening'), hats), go));
    }, { camera: .45, mood: 'calm' });
  }

  /* ---------------------------------------------------------------- GATEHOUSE (create / join) */
  function identityChip() {
    const b = h('button.chip', { style: { height: '44px', padding: '0 14px 0 5px', gap: '9px', cursor: 'pointer', border: '0' }, onclick: () => { tap(); nameStep(); }, 'aria-label': 'Change name or familiar' });
    b.appendChild(Art.avatar(fullAvatar(), { size: 34, color: 'amber' })); b.appendChild(h('span', { style: { maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis' } }, L.name)); return b;
  }
  function gatehouse() {
    if (Net.practice) return UI.practice.setup(kit);
    let last = null; try { last = Net.lastRoom && Net.lastRoom(); } catch (e) {}
    show('gatehouse', () => {
      const create = h('button.btn.block.big', { onclick: () => createRoom(create) }, h('span', { html: Art.icon('lantern', 24) }), 'Create a room');
      const join = h('button.btn.glass.block.big', { onclick: () => { tap(); joinStep(); } }, h('span', { html: Art.icon('door', 22) }), 'Join with a code');
      const panel = Art.corners(h('div.panel.stack', { style: { gap: '14px', padding: '24px 20px 22px' } },
        h('div.panel-title', null, h('div.t-label', null, 'The Gatehouse'), h('div.t-h2', null, 'Gather your fellow students'), h('p.t-body', { style: { fontSize: '15.5px' } }, 'One phone each. Create a room and share the code, or join someone else’s.')),
        create, join,
        h('button.btn.glass.block.gh-prac', { onclick: () => { tap(); UI.practice.open(); } }, h('span', { html: Art.icon('dice', 20) }), 'Practise against bots'),
        last && last.code ? h('button.btn.verd.block', { onclick: () => { tap(); rejoinLast(last); } }, h('span', { html: Art.icon('refresh', 20) }), 'Rejoin room ' + last.code) : null));
      const small = Art.logo({ animate: false }); small.style.width = 'min(68vw,300px)';
      return h('div', null, topbar(identityChip(), null, gear()),
        h('div.col.stagger', { style: { flex: 1, justifyContent: 'center', gap: '20px' } }, small, panel,
          learnRow()));
    }, { camera: .32, mood: 'calm' });
  }
  async function createRoom(btn) {
    if (L.busy) return; tap(); L.busy = true; btn.disabled = true; const label = btn.lastChild.textContent; btn.lastChild.textContent = 'Lighting the lamps…';
    try { await Net.createRoom(L.name, { avatar: fullAvatar() }); L.joinedOnce = true; try { Audio.play('gong', { vol: .6 }); } catch (e) {} route(true); }
    catch (e) { toast(friendly(e, 'Could not create a room'), 'err'); }
    finally { L.busy = false; if (btn.isConnected) { btn.disabled = false; btn.lastChild.textContent = label; } }
  }
  async function rejoinLast(last) {
    if (L.busy) return; L.busy = true;
    try { await (Net.rejoin ? Net.rejoin() : Net.joinRoom(last.code, L.name, { avatar: fullAvatar() })); route(true); }
    catch (e) { toast(friendly(e, 'That room has closed its doors'), 'err'); }
    finally { L.busy = false; }
  }
  const friendly = (e, fallback) => { const m = e && (e.message || e); if (!m) return fallback; if (/fetch|network|Failed|offline/i.test(m)) return 'No connection — check your internet and try again'; if (/not found|no room|unknown room/i.test(m)) return 'No room with that code — check the letters'; return String(m).slice(0, 140); };

  /* ---------------------------------------------------------------- JOIN (keypad) */
  function joinStep(prefill) {
    L.code = (prefill || '').toUpperCase().slice(0, 4);
    show('join', () => {
      const slots = h('div.code-slots', { role: 'group', 'aria-label': 'Room code' }); const sl = [0, 1, 2, 3].map(() => { const s = h('div.code-slot'); slots.appendChild(s); return s; });
      const go = h('button.btn.block.big', { onclick: () => submit() }, 'Open the door');
      const paint = (pop) => { sl.forEach((s, i) => { s.textContent = L.code[i] || ''; s.classList.toggle('cur', i === L.code.length); }); if (pop != null && sl[pop]) { sl[pop].classList.remove('pop'); void sl[pop].offsetWidth; sl[pop].classList.add('pop'); } go.disabled = L.code.length !== 4; };
      const put = ch => { if (L.busy) return; if (L.code.length >= 4) return; L.code += ch; Haptic.buzz(8); try { Audio.play('tick', { pitch: .8 + L.code.length * .12 }); } catch (e) {} paint(L.code.length - 1); if (L.code.length === 4) setTimeout(() => { if (L.code.length === 4 && cur === 'join') submit(); }, 280); };
      const del = () => { if (L.busy) return; L.code = L.code.slice(0, -1); Haptic.buzz(5); paint(); };
      const submit = async () => {
        if (L.busy || L.code.length !== 4) return; L.busy = true; go.disabled = true; go.textContent = 'Opening…';
        try { await Net.joinRoom(L.code, L.name, { avatar: fullAvatar() }); L.joinedOnce = true; try { Audio.play('join'); } catch (e) {} route(true); }
        catch (e) { slots.classList.remove('shake'); void slots.offsetWidth; slots.classList.add('shake'); toast(friendly(e, 'No room with that code'), 'err'); L.code = ''; paint(); }
        finally { L.busy = false; if (go.isConnected) { go.textContent = 'Open the door'; paint(); } }
      };
      const pad = h('div.keypad', { role: 'group', 'aria-label': 'Letters' });
      'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach(ch => pad.appendChild(h('button.key', { 'aria-label': ch, onpointerdown: e => { e.preventDefault(); put(ch); } , onclick: e => { if (e.detail === 0) put(ch); } }, ch)));
      pad.appendChild(h('button.key.wide.dark', { 'aria-label': 'Delete', onpointerdown: e => { e.preventDefault(); del(); }, onclick: e => { if (e.detail === 0) del(); }, html: '⌫ DELETE' }));
      const onKey = e => { if (cur !== 'join') return document.removeEventListener('keydown', onKey); if (/^[a-z0-9]$/i.test(e.key)) put(e.key.toUpperCase()); else if (e.key === 'Backspace') del(); else if (e.key === 'Enter') submit(); };
      document.addEventListener('keydown', onKey);
      const paste = h('button.link-btn', { onclick: async () => { tap(); try { const t = await navigator.clipboard.readText(); const m = /room=([A-Za-z0-9]{4})/.exec(t) || /\b([A-Za-z0-9]{4})\b/.exec(t); if (m) { L.code = ''; m[1].toUpperCase().split('').forEach(put); } else toast('No code found on the clipboard', 'err'); } catch (e) { toast('Paste is blocked here — type the letters', 'err'); } } }, 'Paste a code or link');
      setTimeout(() => paint(), 0);
      return h('div', null, topbar(back(() => gatehouse()), h('div.t-label', null, 'Join a room'), gear()),
        h('div.col', { style: { flex: 1, gap: '16px' } },
          h('div.stack.center', { style: { marginTop: '2vh', gap: '8px' } }, h('h1.t-title', null, 'Enter the room code'), h('p.t-body', { style: { fontSize: '15.5px' } }, 'Four letters, shown on the host’s phone.')),
          slots, h('div.spacer.row.center', { style: { minHeight: '90px' } }, doorArt()), pad, go, h('div.row.center', null, paste)));
    }, { camera: .25, mood: 'calm' });
  }

  function doorArt() {
    const d = h('div.float', { style: { width: '128px', maxHeight: '100%', opacity: .9 }, 'aria-hidden': 'true' });
    d.innerHTML = `<svg viewBox="0 0 100 100" style="width:100%;height:auto;overflow:visible"><defs><radialGradient id="dg1"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient></defs><ellipse cx="50" cy="60" rx="60" ry="46" fill="url(#dg1)" class="breathe" style="transform-origin:50px 60px"/>${Art.motif('door', { a: '#e9c468', b: '#2a2456', ink: '#0a0918', glow: '#ffd890' })}</svg>`;
    return d;
  }
  /* ---------------------------------------------------------------- INVITATION (opened a ?room= link) */
  function invitation() {
    const code = Net.room || Net.invite;
    show('invite', () => {
      const ppl = playersOf(Net.state);
      const faces = h('div.row.center', { style: { gap: '0' } }); ppl.slice(0, 6).forEach((p, i) => { const a = Art.avatar(avatarOf(p), { size: 54, color: colorIdx(Net.state, p.id), online: online(p.id) }); a.style.marginLeft = i ? '-10px' : '0'; faces.appendChild(a); });
      const started = Net.state && Net.state.phase && Net.state.phase !== 'lobby';
      const go = h('button.btn.block.big', { disabled: started, onclick: async () => { if (L.busy) return; tap(); L.busy = true; go.disabled = true; go.textContent = 'Opening…'; try { await Net.joinRoom(code, L.name, { avatar: fullAvatar() }); L.joinedOnce = true; try { Audio.play('join'); } catch (e) {} route(true); } catch (e) { toast(friendly(e, 'Could not join'), 'err'); go.disabled = false; go.textContent = 'Join the room'; } finally { L.busy = false; } } }, started ? 'Game under way' : 'Join the room');
      const letter = h('div.parch.parch-shadow.stack.center', { style: { padding: '26px 20px 22px', gap: '12px' } },
        h('div.t-label', null, 'An invitation'), h('div.t-h2', null, 'You are summoned to room'),
        h('div.code-big', { style: { color: 'var(--parch-ink)' } }, code || '····'),
        ppl.length ? faces : null,
        h('p.t-body', null, ppl.length ? (ppl.map(p => p.name).slice(0, 3).join(', ') + (ppl.length > 3 ? ' and ' + (ppl.length - 3) + ' more' : '') + (ppl.length === 1 ? ' is' : ' are') + ' waiting at the gate.') : 'The room is ready.'));
      const sealEl = Art.seal({ color: '#8e1f2c', glyph: 'lantern', size: 76 }); sealEl.classList.add('seal-stamp'); sealEl.style.margin = '-46px auto 0';
      return h('div', null, topbar(back(() => { try { Net.leave(); } catch (e) {} gatehouse(); }), null, gear()),
        h('div.col.stagger', { style: { flex: 1, justifyContent: 'center', gap: '18px' } }, letter, sealEl, started ? h('p.t-small.center', null, 'This game has already begun. Ask the host to start a new one.') : null, go));
    }, { camera: .3, mood: 'calm' });
    setTimeout(() => { try { Audio.play('seal'); } catch (e) {} }, 700);
  }

  /* ---------------------------------------------------------------- LOBBY */
  function lobby() {
    let api = null;
    show('lobby', () => {
      const code = Net.room || '····';
      const el = h('div');
      const leaveBtn = iconBtn('door', 'Leave room', async () => { if (await confirm('Leave this room?', { sub: 'You can rejoin with the code ' + code + '.', yes: 'Leave', danger: true })) { try { await Net.leave(); } catch (e) {} lobbyApi = null; gatehouse(); } });
      const share = shareRow(code);
      const codePanel = Art.corners(h('div.panel.stack.center', { style: { gap: '10px', padding: '18px 16px 18px' } },
        h('div.t-label', null, 'Room code'), h('div.code-big.gold-text.shine', { 'aria-label': 'Room code ' + code.split('').join(' ') }, code),
        h('p.t-small', { style: { marginTop: '-4px' } }, 'Everyone opens the same link on their own phone'), share));
      const list = h('div.stack', { style: { gap: '8px' } });
      const count = h('span.chip.ghost', null, '0 / 6');
      const playersPanel = h('div.panel.stack', { style: { gap: '12px' } }, h('div.row.between', null, h('div.t-h2', null, 'Students at the gate'), count), list);
      const housesPanel = housesPreview();
      const hostBox = h('div.stack', { style: { gap: '12px', scrollMarginTop: '10px' } }), bar = h('div.lob-bar');
      el.appendChild(topbar(leaveBtn, h('div.t-label', null, 'The Lantern Cup'), gear()));
      el.appendChild(h('div.col.stagger', { style: { gap: '14px', paddingBottom: '10px' } }, codePanel, playersPanel, hostBox, housesPanel,
        learnRow()));
      el.appendChild(bar);
      const rows = new Map(); let hostOpts = null, prevCount = -1;
      api = {
        update() {
          const st = Net.state, ppl = playersOf(st), host = hostOf(st), me = Net.me;
          count.textContent = ppl.length + ' / 6';
          if (prevCount >= 0 && ppl.length > prevCount) { try { Audio.play('join'); } catch (e) {} }
          prevCount = ppl.length;
          const seen = new Set();
          ppl.forEach((p, i) => {
            seen.add(p.id); let r = rows.get(p.id); const same = q => String(q.name || '').trim().toLowerCase(), dup = ppl.slice(0, i).filter(q => same(q) === same(p)).length + 1; const sig = [p.name, avatarOf(p), host === p.id, online(p.id), ghost(p.id), colorIdx(st, p.id), p.house || '', dup].join('|');
            if (r && r.sig === sig) { if (list.children[i] !== r.el) list.insertBefore(r.el, list.children[i] || null); return; }
            const el2 = playerRow(p, st, host, me, dup); if (r) r.el.replaceWith(el2); else list.insertBefore(el2, list.children[i] || null);
            rows.set(p.id, { el: el2, sig });
          });
          for (const [id, r] of rows) if (!seen.has(id)) { r.el.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(30px)' }], { duration: 300 }).onfinish = () => r.el.remove(); rows.delete(id); }
          list.querySelectorAll('.seat-empty').forEach(x => x.remove());
          for (let i = ppl.length; i < Math.max(4, Math.min(6, ppl.length + 1)); i++) list.appendChild(h('div.seat-empty', null, h('div.hole', { html: Art.icon('plus', 18) }), i < 2 ? 'Waiting for a fellow student…' : 'A seat by the fire'));
          const amHost = me && host === me;
          if (!hostOpts || hostOpts.amHost !== amHost) { hostBox.innerHTML = ''; hostOpts = amHost ? hostPanel() : waitingPanel(); hostOpts.amHost = amHost; hostBox.appendChild(hostOpts.el); bar.replaceChildren(...(hostOpts.bar ? hostOpts.bar(hostBox) : [])); }
          hostOpts.update(ppl, host);
        },
        presence() { api.update(); }
      };
      el._api = api;
      return el;
    }, { camera: .14, mood: 'calm' });
    lobbyApi = api; api.update();
  }
  function shareRow(code) {
    const url = (() => { try { return Net.shareUrl(code); } catch (e) { return location.href; } })();
    const msg = 'Come and play Mistlecroft with me — room ' + code + ': ' + url;
    const copy = async () => { tap(); try { await navigator.clipboard.writeText(url); toast('Link copied — send it to your fellow students', 'ok'); } catch (e) { const ta = h('textarea', { style: { position: 'fixed', opacity: '0' } }, url); document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('Link copied', 'ok'); } catch (e2) { toast(url, 'info', 8000); } ta.remove(); } };
    const shareBtn = h('button.btn.small', { onclick: async () => { tap(); if (navigator.share) { try { await navigator.share({ title: 'Mistlecroft', text: 'Come and play Mistlecroft with me — room ' + code, url }); } catch (e) {} } else copy(); } }, h('span', { html: Art.icon('share', 18) }), 'Share');
    const wa = h('a.btn.small.verd', { href: 'https://wa.me/?text=' + encodeURIComponent(msg), target: '_blank', rel: 'noopener', onclick: () => tap(), style: { textDecoration: 'none' } }, h('span', { html: Art.icon('chat', 18) }), 'WhatsApp');
    const cp = h('button.btn.small.glass', { onclick: copy }, h('span', { html: Art.icon('copy', 18) }), 'Copy');
    return h('div.row.center.share-r', { style: { gap: '8px', alignSelf: 'stretch' } }, shareBtn, wa, cp);
  }
  function playerRow(p, st, host, me, dup) {
    const isMe = p.id === me, isHost = p.id === host, on = online(p.id), gh = ghost(p.id);
    const av = Art.avatar(avatarOf(p), { size: 52, color: colorIdx(st, p.id), online: gh ? 'ghost' : on, ghost: gh || !on });
    const sub = h('div.sub', null);
    if (isHost) sub.appendChild(h('span.chip.gold', { style: { height: '21px', fontSize: '13px', padding: '0 8px', letterSpacing: '.06em' } }, 'HOST'));
    sub.appendChild(h('span', null, gh ? 'away — a ghost plays for them' : on ? (isMe ? 'that’s you' : 'at the gate') : 'stepped away'));
    const houses = housesList(), hs = p.house && houses.find(x => x.id === p.house);
    const right = h('div.row', { style: { gap: '6px' } });
    if (hs) { const c = Art.crest(hs, { size: 26 }); c.setAttribute('title', hs.name); right.appendChild(c); }
    if (me === host && !isMe) right.appendChild(h('button.icon-btn', { 'aria-label': 'Remove ' + p.name, style: { width: '36px', height: '36px' }, html: Art.icon('kick', 18), onclick: async () => { tap(); if (await confirm('Remove ' + p.name + ' from the room?', { yes: 'Remove', danger: true })) { try { Net.send('kick', { player: p.id }); } catch (e) { toast(friendly(e), 'err'); } } } }));
    return h('div.player-row' + (isMe ? '.me' : ''), null, av, h('div.grow', null, dup > 1 ? h('div.name.dup', null, h('span', null, p.name || 'Student'), h('i', { title: 'The ' + ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth'][dup] + ' ' + p.name }, String(dup))) : h('div.name', null, p.name || 'Student'), sub), right);
  }
  function optionDefs() {
    const o = C().options || C().startOptions; if (Array.isArray(o) && o.length) return o;
    return [
      { id: 'length', label: 'Term length', choices: [{ v: 'short', l: 'Quick', s: '~20 min' }, { v: 'standard', l: 'Medium', s: '~30 min' }, { v: 'long', l: 'Full', s: '~40 min' }], def: 'long' },
      { id: 'pace', label: 'Choice timers', choices: [{ v: 'relaxed', l: 'Relaxed' }, { v: 'normal', l: 'Normal' }, { v: 'brisk', l: 'Brisk' }], def: 'normal' },
      { id: 'forfeits', label: 'Fizzle forfeits', choices: [{ v: false, l: 'Off' }, { v: true, l: 'On', s: 'silly dares' }], def: false }
    ];
  }
  function hostPanel() {
    const defs = optionDefs(), saved = Store.get('hostOptions', {}), opts = {};
    defs.forEach(d => { opts[d.id] = saved[d.id] !== undefined && d.choices.some(c => c.v === saved[d.id]) ? saved[d.id] : d.def; });
    const termChip = h('span'), say = () => { const d = defs.find(x => x.id === 'length') || {}, c = (d.choices || []).find(x => x.v === opts.length) || {}; termChip.textContent = (c.l || 'Set') + ' term'; }; say();
    const optEls = defs.map(d => { const seg = h('div.seg', { role: 'radiogroup', 'aria-label': d.label }); d.choices.forEach(c => { const b = h('button' + (opts[d.id] === c.v ? '.on' : ''), { role: 'radio', 'aria-checked': String(opts[d.id] === c.v), onclick: () => { tap(); opts[d.id] = c.v; Store.set('hostOptions', opts); say(); seg.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); } }, c.l, c.s ? h('small', null, c.s) : null); seg.appendChild(b); }); return h('div.stack', { style: { gap: '6px' } }, h('div.t-label.dim', null, d.label), seg); });
    const start = h('button.btn.block.big', { onclick: async () => { if (start.disabled) return; tap(); start.disabled = true; try { Audio.play('gong'); } catch (e) {} Art.scene.release(10); try { await Net.send('start', { options: opts }); } catch (e) { toast(friendly(e, 'Could not start'), 'err'); start.disabled = false; } } }, h('span', { html: Art.icon('sparkle', 22) }), 'Ring the bell');
    const hint = h('p.t-small');
    const el = Art.corners(h('div.panel.stack', { style: { gap: '14px' } }, h('div.panel-title', { style: { marginBottom: '2px' } }, h('div.t-label', null, 'You are the host'), h('div.t-h2', null, 'Set the term')), ...optEls));
    const bar = box => [h('div.lob-i', null, hint, h('button.chip', { 'aria-label': 'Change the length of the term and the timers', onclick: () => { tap(); box.scrollIntoView({ block: 'start', behavior: document.documentElement.classList.contains('calm') ? 'auto' : 'smooth' }); } }, termChip, h('span', { html: Art.icon('back', 14) }))), start];
    return { el, bar, update(ppl) { const n = ppl.length; start.disabled = n < 2 || n > 6; hint.textContent = n < 2 ? 'At least two students are needed to begin.' : n === 6 ? 'The gate is full: six students.' : n + ' students ready. Others can join until the bell.'; } };
  }
  function waitingPanel() {
    const lan = Art.lantern({ color: 'amber', value: 0, max: 10, size: 64 }); lan.querySelector('.l-val').remove();
    const txt = h('div.t-h2', null, 'Waiting for the bell');
    const sub = h('p.t-body', { style: { fontSize: '15px' } }, '');
    const el = h('div.panel.row', { style: { gap: '16px', alignItems: 'center' } }, h('div.float', null, lan), h('div.stack', { style: { gap: '4px', flex: 1 } }, txt, sub));
    let k = 0; const iv = setInterval(() => { if (!el.isConnected) return clearInterval(iv); k = (k + 3) % 11; lan.set(k, { animate: false }); }, 1400);
    return { el, update(ppl, host) { const hp = ppl.find(p => p.id === host); sub.textContent = (hp ? hp.name : 'The host') + ' will ring it when everyone has arrived.'; } };
  }
  function housesPreview() {
    const hs = housesList(); if (!hs.length) return h('div');
    const grid = h('div.house-grid'); hs.slice(0, 6).forEach(hh => { const t = Art.vars(h('div.house', { style: { cursor: 'default' } }), { '--hc': hh.c || '#888' }); t.appendChild(Art.crest(hh, { size: 56 })); t.appendChild(h('div.hn', null, hh.name)); if (hh.power) t.appendChild(h('div.t-label', { style: { fontSize: '13px', letterSpacing: '.1em', color: hh.l || 'var(--gold)' } }, hh.power)); if (hh.perk || hh.motto || hh.blurb) t.appendChild(h('div.hp', null, hh.perk || hh.blurb || hh.motto)); grid.appendChild(t); });
    return h('div.panel.stack', { style: { gap: '12px' } }, h('div.panel-title', { style: { margin: '0 0 2px' } }, h('div.t-label', null, 'The four houses'), h('p.t-body', { style: { fontSize: '15px' } }, C().housesIntro || 'At the Lantern Rite each student is offered two houses and secretly picks one. Each house grants a crest power, once per game.')), grid);
  }

  /* ---------------------------------------------------------------- GAME: mounted once, then UI.Table (41_table.js) keeps itself up to date */
  function gameScreen() { lobbyApi = null; if (!UI.Table || (cur === 'game' && UI.Table.el)) return; show('game', () => UI.Table.mount(), { sound: false }); }

  /* ---------------------------------------------------------------- SETTINGS + HOW TO */
  function settings() {
    const s = Audio.settings ? Audio.settings() : { mute: false, music: .55, sfx: .9 };
    const sw = (checked, fn) => { const i = h('input.switch', { type: 'checkbox' }); i.checked = checked; i.addEventListener('change', () => { tap(); fn(i.checked); }); return i; };
    const slider = (v, fn) => { const i = h('input.slider', { type: 'range', min: 0, max: 100, value: Math.round(v * 100) }); const upd = () => i.style.setProperty('--v', i.value + '%'); upd(); i.addEventListener('input', () => { upd(); fn(i.value / 100); }); return i; };
    const calm = document.documentElement.classList.contains('calm');
    const body = h('div.stack', { style: { gap: '4px' } },
      h('div.panel-title', null, h('div.t-label', null, 'Settings'), h('div.t-h2', null, 'Candles & chimes')),
      h('div.setting', null, h('div', null, h('div.t-h3', null, 'Sound'), h('div.t-small', null, 'Music and effects')), sw(!s.mute, on => Audio.set({ mute: !on }))),
      h('div.setting.stack', { style: { alignItems: 'stretch', gap: '2px' } }, h('div.t-h3', null, 'Music'), slider(s.music, v => Audio.set({ music: v }))),
      h('div.setting.stack', { style: { alignItems: 'stretch', gap: '2px' } }, h('div.t-h3', null, 'Effects'), slider(s.sfx, v => { Audio.set({ sfx: v }); Audio.play('chime', { vol: .6 }); })),
      h('div.setting', null, h('div', null, h('div.t-h3', null, 'Calm motion'), h('div.t-small', null, 'Fewer animations and particles')), sw(calm, on => { document.documentElement.classList.toggle('calm', on); Store.set('calm', on); })),
      h('div.setting', null, h('div', null, h('div.t-h3', null, 'Your name'), h('div.t-small', null, L.name || '—')), h('button.btn.small.glass', { onclick: () => { close(); nameStep(); } }, 'Change')),
      Net.practice ? h('div.setting', null, h('div', null, h('div.t-h3', null, 'Practice'), h('div.t-small', null, 'Back to the gatehouse. This game is not kept.')), h('button.btn.small.danger', { onclick: () => UI.practice.leave() }, 'Stop')) :
      Net.room ? h('div.setting', null, h('div', null, h('div.t-h3', null, 'Room ' + Net.room), h('div.t-small', null, 'Leave and return later with the code')), h('button.btn.small.danger', { onclick: async () => { close(); if (await confirm('Leave room ' + Net.room + '?', { yes: 'Leave', danger: true })) { try { await Net.leave(); } catch (e) {} lobbyApi = null; gatehouse(); } } }, 'Leave')) : null,
      h('div.t-small.center', { style: { marginTop: '10px', opacity: .7 } }, 'Mistlecroft ' + (MC.version || '') + ' · an original game'));
    const close = sheet(body);
  }
  /* the two links under the gatehouse and the lobby: the five-page introduction, and the guide with worked examples (46_guide.js) */
  const learnRow = () => h('div.row.center.wrap.learn-row', null, h('button.link-btn', { onclick: () => { tap(); howTo(); } }, 'How to play'), h('button.link-btn', { onclick: () => { tap(); UI.guide.open(); } }, 'Learn the mini-games'));
  const HOWTO = [
    { art: () => h('div.htp-art', null, Art.card({ type: 'challenge', title: 'Spire Race', art: 'broom', size: 178 })), t: 'One evening, one term', b: 'A game is a single school term: a handful of short magical challenges, a different mix every night. About 40 minutes, one winner.' },
    { art: () => { const w = h('div.row.center', { style: { gap: '0' } }); const s = Art.seal({ color: '#8e1f2c', glyph: 'eye', size: 84 }); w.appendChild(Art.card({ type: 'spell', title: 'Kindlewink', art: 'eye', size: 112, flipped: true })); s.style.marginLeft = '-24px'; w.appendChild(s); return w; }, t: 'Choose in secret', b: 'Every challenge starts with a secret choice on your own phone. Then every phone reveals at the same moment — nobody waits for anybody.' },
    { art: () => { const w = h('div', { style: { width: '220px', height: '150px' } }); const d = Art.dice(w, { height: 150 }); setTimeout(() => d.show([6, 3], { colors: ['amber', 'verd'] }), 60); return w; }, t: 'Roll for glory', b: 'Dice decide how well it went — but your spells, potions and choices bend the odds. In many challenges a six SURGES for a bonus die, and a one FIZZLES.' },
    { art: () => { const w = h('div.lantern-row', { style: { gap: '14px' } }); [[0, 14], [1, 22], [2, 9]].forEach(([c, v]) => w.appendChild(Art.lantern({ color: c, value: v, max: 30, size: 70 }))); return w; }, t: 'Fill your lantern', b: 'Points are Glow, and they fill your lantern. Spells, potions and ingredients carry over between challenges, so plan for the whole night.' },
    { art: () => h('div.htp-art', null, Art.card({ type: 'gloam', title: 'The Gloam', art: 'gloam', size: 178 })), t: 'A villain wakes', b: 'Each evening has one of five villains with its own rule, and Dusk makes it stronger. In the finale every phone rolls against it, and the last light can still steal the Cup.' }
  ];
  function howTo() {
    const track = h('div.htp-track'); const dots = h('div.htp-dots');
    HOWTO.forEach((p, i) => { track.appendChild(h('div.htp-page', null, h('div.row.center', { style: { minHeight: '196px' } }, p.art()), h('div.stack.center', { style: { gap: '6px', padding: '0 6px' } }, h('div.row.center', { style: { gap: '10px' } }, h('div.step-num', null, String(i + 1)), h('div.t-h2', null, p.t)), h('p.t-body', null, p.b)))); dots.appendChild(h('i' + (i ? '' : '.on'))); });
    track.addEventListener('scroll', () => { const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i)); }, { passive: true });
    const next = h('button.btn.block', { onclick: () => { tap(); const i = Math.round(track.scrollLeft / track.clientWidth); if (i >= HOWTO.length - 1) close(); else track.scrollTo({ left: (i + 1) * track.clientWidth, behavior: 'smooth' }); } }, 'Next');
    track.addEventListener('scroll', () => { const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); next.textContent = i >= HOWTO.length - 1 ? 'Got it' : 'Next'; }, { passive: true });
    const close = sheet(h('div.stack', { style: { gap: '12px' } }, h('div.panel-title', { style: { margin: '0' } }, h('div.t-label', null, 'How to play')), track, dots, next,
      h('div.row.center', null, h('button.link-btn', { onclick: () => { tap(); UI.guide.open(); } }, 'Learn the mini-games, with examples'))));
  }

  /* ---------------------------------------------------------------- routing */
  function inRoomSeated() { try { return !!(Net.room && Net.me && Net.state && playersOf(Net.state).some(p => p.id === Net.me)); } catch (e) { return false; } }
  function route(force) {
    const st = Net.state;
    if (inRoomSeated()) {
      const ph = st.phase || 'lobby';
      if (ph === 'lobby' && Net.practice) { if (cur !== 'practice') UI.practice.setup(kit); }
      else if (ph === 'lobby') { if (cur !== 'lobby') lobby(); else if (lobbyApi) lobbyApi.update(); }
      else if (cur !== 'game') { if (L.opening) { /* the gold curtain is falling */ } else if (L.lastPhase === 'lobby') { L.opening = true; Art.transition('gold', () => { L.opening = false; if (inRoomSeated()) gameScreen(); }); } else gameScreen(); }
      else UI.Table.update(st);
      L.lastPhase = ph; return;
    }
    if (cur === 'lobby' || cur === 'game') {
      if (Net.room && Net.me && st && !playersOf(st).some(p => p.id === Net.me) && L.joinedOnce) { toast('You are no longer in room ' + Net.room, 'err'); try { Net.leave(); } catch (e) {} }
      lobbyApi = null; L.lastPhase = null; return gatehouse();
    }
    if (cur === 'invite' && force !== false) invitation();
  }
  function render(state) {
    try {
      if (state && state.lastError && Net.me) { const le = state.lastError, key = (le.seq != null ? le.seq : JSON.stringify(le)); if ((le.player == null || le.player === Net.me) && key !== L.lastErrSeq) { L.lastErrSeq = key; toast(le.message || le.msg || String(le), 'err'); } }
      if (cur === 'splash') { if (inRoomSeated()) { const wait = Math.max(0, 1400 - (performance.now() - L.splashAt)); setTimeout(() => { if (cur === 'splash' && inRoomSeated()) route(true); }, wait); } return; }
      if (['name', 'familiar', 'join'].includes(cur) && !inRoomSeated()) return;
      if (cur === 'invite' && !inRoomSeated()) { return; }
      if (cur === 'practice' && !inRoomSeated()) return;
      route(false);
    } catch (e) { console.error('UI.render', e); }
  }
  function onStatus(s) {
    clearTimeout(L.statusTimer);
    if (!Net.room) return reconnecting(false);
    if (s === 'reconnecting' || s === 'offline') L.statusTimer = setTimeout(() => reconnecting(true, s === 'offline' ? 'Your phone is offline. We will slip back in the moment it reconnects.' : null), 1500);
    else if (s === 'live') reconnecting(false);
  }
  function init() {
    const root = app(); if (!root) return;
    document.addEventListener('pointerdown', () => { try { Audio.unlock(); } catch (e) {} }, { passive: true });
    document.addEventListener('keydown', () => { try { Audio.unlock(); } catch (e) {} });
    try {
      Net.on('state', s => render(s));
      Net.on('presence', () => { if (cur === 'lobby' && lobbyApi) lobbyApi.update(); else if (cur === 'game' && UI.Table) UI.Table.onPresence(); });
      Net.on('error', e => { if (!e) return; const m = e.message || String(e); if (/sync|replay|seq/i.test(m) && !e.fatal) return; toast(friendly(e, 'Something went wrong'), 'err'); });
      Net.on('status', onStatus);
    } catch (e) { console.error('UI wiring', e); }
    window.addEventListener('beforeunload', () => {});
    if (Net.practice) return afterSplash();                 // came from the gatehouse, or from a link: no title screen
    splash();
  }
  /* what 44_practice.js needs of this file */
  const kit = { show, topbar, back, gear, rule, tap, L, avatar: () => fullAvatar(), friendly, toast, corner: el => Art.corners(el) };
  function go(step, arg) { ({ splash, name: nameStep, familiar: familiarStep, gatehouse, join: joinStep, invite: invitation, lobby, game: gameScreen, settings, howto: howTo })[step](arg); }
  Object.defineProperty(UI, 'current', { get: () => cur, configurable: true });
  return { init, render, toast, sheet, confirm, settings, howTo, go, reconnecting };
})());
