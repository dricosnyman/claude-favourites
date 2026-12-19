/* ===== 50_ui.js — UI (screens, HUD, level-up, chest show, toasts), Meta (save data, garage, unlocks, quests), PWA install — Agent C =====
   DOM screens live in #ui. Pixel text and icons are rendered through Art onto canvases at an integer device-pixel scale (always crisp). */
(function () {
  /* ------------------------------------------------------------------ small helpers ------------------------------------------------------------------ */
  const $ = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const DPR = () => clamp(window.devicePixelRatio || 1, 1, 4);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const sfx = (n, o) => { try { Sfx.play(n, o || {}); } catch (e) { /* audio not ready */ } };
  const buzz = ms => { try { Haptic.buzz(ms); } catch (e) { /* no vibration */ } };
  const T = () => performance.now();
  const KT = () => window.KN_TEST || null;
  const C = () => Content || {};
  const stages = () => (C().STAGES && C().STAGES.length ? C().STAGES : [
    { id: 'pretoria', name: 'Pretoria', sub: 'Jacaranda Night' }, { id: 'freestate', name: 'Free State', sub: 'Sunflower Plains' }, { id: 'karoo', name: 'Great Karoo', sub: 'Starlit Desert' },
    { id: 'hexriver', name: 'Hex River Pass', sub: 'Frost Mountains' }, { id: 'cape', name: 'Cape Town', sub: 'Table Mountain' }]);
  const stageById = id => stages().find(s => s.id === id) || stages()[0];
  const HERO_FALLBACK = { riaan: { id: 'riaan', name: 'Riaan', title: 'the Ranger', start: 'sling', perk: '' } };
  const heroes = () => (C().HEROES && Object.keys(C().HEROES).length ? C().HEROES : HERO_FALLBACK);
  const heroOrder = () => (C().HERO_ORDER || Object.keys(heroes())).filter(id => heroes()[id]);
  const KM = { pretoria: [0, 'Pretoria'], freestate: [460, 'Bloemfontein'], karoo: [940, 'Beaufort West'], hexriver: [1290, 'De Doorns'], cape: [1460, 'Cape Town'] };

  /* pixel canvases: art-res source → element drawn at an integer device scale (css ≈ CSS px per art px) */
  function pxCanvas(src, css) {
    const d = DPR(), k = Math.max(1, Math.round(css * d)), c = document.createElement('canvas');
    c.width = Math.max(1, src.width * k); c.height = Math.max(1, src.height * k);
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, c.width, c.height);
    c.style.width = (c.width / d) + 'px'; c.style.height = (c.height / d) + 'px'; c.className = 'px'; return c;
  }
  const pxText = (str, css = 2, o = {}) => pxCanvas(Art.textCanvas(str, Object.assign({ outline: '#140a26', shadow: 'rgba(0,0,0,.6)' }, o)), css);
  const pxIcon = (key, css = 2) => pxCanvas(Art.icon(String(key || 'star').replace(/^icon_/, '')), css);
  const pxSpr = (key, css = 2, f = 0) => pxCanvas(Art.get(key, f), css);
  const GOLD_GRAD = ['#fff6c8', '#ffd45a', '#ff9a3a'], SKY_GRAD = ['#ffffff', '#cfe0ff', '#8fb0ff'], RED_GRAD = ['#ffd0d0', '#ff5d6c', '#c0203a'];
  const RAR = { common: '#cfd3dc', rare: '#4fb0ff', epic: '#c06bff', legendary: '#ffbe3b' };
  const rarName = r => { const x = C().rarityOf ? C().rarityOf(r) : null; return x ? x.name : (r ? r[0].toUpperCase() + r.slice(1) : 'Common'); };
  function wpnName(id) { const w = C().WEAPONS && C().WEAPONS[id]; return w ? w.name : id; }

  /* tap: pointer based (robust against canvas touch handlers), with movement cancel for scroll lists and an input lock */
  function tap(el, fn, o = {}) {
    let down = false, id = -1, sx = 0, sy = 0, downAt = 0;
    el.addEventListener('pointerdown', e => { if (e.button > 0) return; down = true; id = e.pointerId; sx = e.clientX; sy = e.clientY; downAt = T(); el.classList.add('press'); e.stopPropagation(); });
    el.addEventListener('pointermove', e => { if (down && e.pointerId === id && Math.hypot(e.clientX - sx, e.clientY - sy) > 14) { down = false; el.classList.remove('press'); } });
    const end = e => { if (!down || e.pointerId !== id) return; down = false; el.classList.remove('press'); if (e.type === 'pointerup') fire(e); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('pointerleave', e => { if (down && e.pointerType === 'mouse') { down = false; el.classList.remove('press'); } });
    el.addEventListener('click', e => { if (e.detail === 0) { downAt = T(); fire(e); } });
    function fire(e) {
      if (el.disabled || (el.classList.contains('off') && !o.allowOff)) { if (o.onOff) o.onOff(); return; }
      const lock = Math.max(+(el.dataset.lock || 0), S.lockUntil || 0); if (T() < lock || downAt < lock) return; // a press that began before the screen was ready never counts
      if (o.sound !== false) sfx('click', { vol: 0.5 });
      try { fn(e); } catch (err) { console.error('UI tap', err); }
    }
    return el;
  }
  function btn(label, cls, fn, o = {}) {
    const b = $('button', 'btn ' + (cls || '')); b.type = 'button';
    if (o.icon) b.appendChild(pxIcon(o.icon, o.iconCss || 2));
    if (label) { if (o.plain) b.appendChild($('span', '', esc(label))); else b.appendChild(pxText(label, o.css || 2, o.textOpt || {})); }
    if (o.sub) { const s = $('span', 'small', esc(o.sub)); s.style.cssText = 'font-weight:600;letter-spacing:0;text-transform:none;opacity:.85'; b.appendChild(s); }
    if (o.count != null) b.appendChild($('span', 'cnt', esc(o.count)));
    if (o.aria) b.setAttribute('aria-label', o.aria); else if (label) b.setAttribute('aria-label', label);
    if (fn) tap(b, fn, o);
    return b;
  }
  function goldPill(n) { const p = $('div', 'pill'); p.appendChild(pxIcon('gold', 1.25)); p.appendChild(pxText(fmtNum(n == null ? ((G.save && G.save.gold) || 0) : n), 2, { color: '#ffd45a' })); return p; }
  function topBar(title, back, extra) {
    const bar = $('div', 'bar');
    if (back) bar.appendChild(btn('', 'alt sq', back, { icon: 'back', aria: 'Back', iconCss: 1.75 }));
    const g = $('div', 'grow'); if (title) g.appendChild(pxText(title, 3, { grad: GOLD_GRAD })); bar.appendChild(g);
    if (extra) bar.appendChild(extra); else bar.appendChild(goldPill());
    return bar;
  }
  function modal(title, bodyHtml, buttons) {
    const m = $('div', 'modal'), p = $('div', 'pp');
    if (title) { const h = $('div', 'row center'); h.appendChild(pxText(title, 2.5, { grad: GOLD_GRAD })); p.appendChild(h); }
    const b = $('div', ''); b.innerHTML = bodyHtml; p.appendChild(b);
    const row = $('div', 'row'); (buttons || [['OK', 'alt', null]]).forEach(([l, c, f]) => { const x = btn(l, c, () => { m.remove(); if (f) f(); }); x.style.flex = '1'; row.appendChild(x); });
    p.appendChild(row); m.appendChild(p); tap(m, e => { if (e.target === m) m.remove(); }, { sound: false });
    S.root.appendChild(m); return m;
  }

  /* ------------------------------------------------------------------ Meta: save data, settings, garage, unlocks, quests ------------------------------------------------------------------ */
  const DEF_SET = { sound: 1, music: 1, haptics: 1, fps30: 0, shake: 1, dmgNums: 1, quality: 'auto', screen: 'window' };
  const DEF_LOCKED_WEAPONS = ['ice', 'hadeda', 'fireworks', 'beam'];
  function defSave() {
    return { v: 1, gold: 0, spent: 0, ranks: {}, unlocks: [], quests: {}, beaten: {}, nightmare: {}, nmSel: {}, lastHero: 'riaan', lastStage: 'pretoria',
      stats: { kills: 0, runs: 0, wins: 0, mined: 0, time: 0, bestLevel: 0, evolved: 0, chests: 0, goldEarned: 0, bestTime: {}, heroWins: {} } };
  }
  function questUnlockKeys() { return (C().QUESTS || []).map(q => q.reward && q.reward.unlock).filter(Boolean); }
  function grantQuest(q) {
    const r = q.reward || {}, parts = [];
    if (r.gold) { G.save.gold += r.gold; parts.push('+' + r.gold + ' gold'); }
    if (r.unlock) { Meta.unlock(r.unlock); parts.push('unlocked ' + (C().unlockName ? C().unlockName(r.unlock) : r.unlock)); }
    UI.toast('Quest complete: ' + q.name + (parts.length ? ' — ' + parts.join(', ') : ''), 'quest'); sfx('reveal', { vol: 0.7 });
  }
  Object.assign(Meta, {
    load() {
      const raw = Store.get('save', null), d = defSave();
      G.save = Object.assign(d, raw && typeof raw === 'object' ? raw : {});
      G.save.stats = Object.assign(defSave().stats, (raw && raw.stats) || {});
      for (const k of ['ranks', 'quests', 'beaten', 'nightmare', 'nmSel']) if (!G.save[k] || typeof G.save[k] !== 'object' || Array.isArray(G.save[k])) G.save[k] = {};
      if (!Array.isArray(G.save.unlocks)) G.save.unlocks = [];
      G.save.gold = Math.max(0, Math.floor(+G.save.gold || 0));
      const st = Store.get('settings', null); Object.assign(G.settings, DEF_SET, st && typeof st === 'object' ? st : {});
      return G.save;
    },
    save() { if (G.save) Store.set('save', G.save); Store.set('settings', G.settings); },
    rank(id) { return (G.save && G.save.ranks && G.save.ranks[id]) | 0; },
    totalRanks() { let n = 0; const r = (G.save && G.save.ranks) || {}; for (const k in r) n += r[k] | 0; return n; },
    shopItem(id) { return (C().SHOP || []).find(s => s.id === id) || null; },
    cost(id) {
      const it = Meta.shopItem(id); if (!it) return Infinity; const rank = Meta.rank(id), tot = Meta.totalRanks();
      return typeof C().shopCost === 'function' ? C().shopCost(it, rank, tot) : Math.round(it.base * (rank + 1) * (1 + 0.1 * tot));
    },
    buy(id) {
      const it = Meta.shopItem(id); if (!it || !G.save) return false;
      const r = Meta.rank(id); if (r >= (it.max || 1)) return false;
      const c = Meta.cost(id); if (!(G.save.gold >= c)) return false;
      G.save.gold -= c; G.save.spent = (G.save.spent || 0) + c; G.save.ranks[id] = r + 1; Meta.save(); return true;
    },
    refund() { if (!G.save) return 0; const g = G.save.spent || 0; G.save.gold += g; G.save.spent = 0; G.save.ranks = {}; Meta.save(); return g; },
    unlocked(key) {
      if (!key) return true; const sv = G.save || defSave(), [k, id] = String(key).split(':');
      if (sv.unlocks.includes(key)) return true;
      if (k === 'hero') {
        const h = heroes()[id]; if (!h) return id === 'riaan';
        if (!h.unlock) return true;
        const q = h.unlock.quest; return !!(q && sv.quests[q] && sv.quests[q].done);
      }
      if (k === 'weapon') return !(DEF_LOCKED_WEAPONS.includes(id) || questUnlockKeys().includes(key));
      if (k === 'stage') { const st = stages(), i = st.findIndex(s => s.id === id); if (i <= 0) return true; return !!(sv.beaten && sv.beaten[st[i - 1].id]); }
      return true;
    },
    unlock(key) { if (!G.save || !key) return; if (!G.save.unlocks.includes(key)) { G.save.unlocks.push(key); Meta.save(); } },
    addGold(n) { if (!G.save) return; G.save.gold = Math.max(0, Math.floor((G.save.gold || 0) + (+n || 0))); Meta.save(); },
    questAdd(track, n = 1) {
      const Q = C().QUESTS || []; if (!G.save || !Q.length || !n) return;
      let changed = false;
      for (const q of Q) {
        if (q.track !== track) continue;
        const st = G.save.quests[q.id] || (G.save.quests[q.id] = { p: 0, done: false });
        if (st.done) continue;
        st.p = Math.min(q.goal || 1, (st.p || 0) + n); changed = true;
        if (st.p >= (q.goal || 1)) { st.done = true; grantQuest(q); }
      }
      if (changed) Meta.save();
    },
    questProgress(id) { const s = G.save && G.save.quests[id]; return s ? s.p || 0 : 0; },
    quest(id) { const q = (C().QUESTS || []).find(x => x.id === id), s = (G.save && G.save.quests[id]) || {}; return { p: s.p || 0, goal: q ? q.goal : 1, done: !!s.done }; },
    stageBeaten(id) { return !!(G.save && G.save.beaten && G.save.beaten[id]); },
    /** change a setting, persist it and apply side effects */
    set(k, v) {
      G.settings[k] = v; Meta.save();
      if (k === 'music') { try { if (!v) Music.stop(); else Music.play(G.mode === 'title' ? 'title' : ((G.stage && G.stage.music) || 'title')); } catch (e) { /* */ } }
      if (k === 'sound' && v) sfx('click');
      if (k === 'haptics' && v) buzz(20);
    },
    reset() { Store.del('save'); Store.del('run'); Meta.load(); Meta.save(); }
  });

  /* ------------------------------------------------------------------ UI core ------------------------------------------------------------------ */
  const S = { inited: false, root: null, cur: null, toasts: null, pauseBtn: null, lockUntil: 0, ticks: new Set(), raf: 0, deferred: null, installed: false, inset: { t: 0, r: 0, b: 0, l: 0 },
    hud: { bossShown: 0, bossTrail: 1, bossId: null, vig: null, vigKey: '', lastPauseVis: null }, lastToast: {}, modeSeen: 0, tq: [], tqT: 0, bannerUntil: 0 };
  const RUN_MODALS = { levelup: 1, chest: 1, shrine: 1, pause: 1 };
  function measureInsets() {
    try {
      const p = $('div'); p.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
      document.body.appendChild(p); const cs = getComputedStyle(p);
      S.inset = { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 }; p.remove();
    } catch (e) { S.inset = { t: 0, r: 0, b: 0, l: 0 }; }
  }
  function loop() {
    S.raf = 0; if (!S.ticks.size) return;
    const t = T(); for (const f of Array.from(S.ticks)) { try { f(t); } catch (e) { S.ticks.delete(f); console.error('UI tick', e); } }
    S.raf = requestAnimationFrame(loop);
  }
  function addTick(f) { S.ticks.add(f); if (!S.raf) S.raf = requestAnimationFrame(loop); return f; }
  function clearTicks() { S.ticks.clear(); }
  const isStandalone = () => { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };
  /* lead: screen mode. Must run inside a tap (browsers only allow full screen / orientation lock from a user gesture). */
  const SCREEN_MODES = [['window', 'Browser window', 'Plays inside the normal Chrome window'], ['full', 'Full screen', 'Hides the browser bars; turn the phone any way'],
    ['landscape', 'Landscape (locked)', 'Full screen, stays sideways even with auto-rotate off'], ['portrait', 'Portrait (locked)', 'Full screen, stays upright']];
  const c_refit = () => { [120, 450, 1100].forEach(ms => setTimeout(() => { try { if (Engine.resize) Engine.resize(); else window.dispatchEvent(new Event('resize')); } catch (e) { /* */ } }, ms)); try { Input.release && Input.release(); } catch (e) { /* */ } };
  try { document.addEventListener('fullscreenchange', c_refit); if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', c_refit); } catch (e) { /* */ }
  function applyScreen() {
    const m = G.settings.screen || 'full', de = document.documentElement, so = screen.orientation;
    let inApp = false; try { inApp = isStandalone() || matchMedia('(display-mode: fullscreen)').matches; } catch (e) { /* */ }
    const lock = () => { try { if (!so) return; if (m === 'landscape' || m === 'portrait') { const p = so.lock(m); if (p && p.catch) p.catch(() => {}); } else if (so.unlock) so.unlock(); } catch (e) { /* not supported */ } };
    try {
      if (m === 'window') { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); lock(); return; }
      if (!inApp && !document.fullscreenElement && de.requestFullscreen) { const r = de.requestFullscreen({ navigationUI: 'hide' }); if (r && r.then) r.then(lock, () => { lock(); UI.toast('Full screen is not available here.', 'info'); }); else lock(); } else lock();
    } catch (e) { /* full screen refused: carry on in the window */ }
    c_refit();
  }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.deferred = e; refreshInstall(); });
  window.addEventListener('appinstalled', () => { S.deferred = null; S.installed = true; refreshInstall(); UI.toast('Installed! Karoo Nights is on your home screen.', 'quest'); });
  function refreshInstall() { document.querySelectorAll('[data-install]').forEach(b => { b.hidden = S.installed || isStandalone(); }); }
  function doInstall() {
    if (S.deferred) {
      const d = S.deferred; S.deferred = null;
      try { d.prompt(); (d.userChoice || Promise.resolve()).then(c => { if (c && c.outcome === 'accepted') { S.installed = true; refreshInstall(); } }).catch(() => {}); } catch (e) { installHelp(); }
      return;
    }
    installHelp();
  }
  function installHelp() {
    const local = location.protocol === 'file:';
    modal('PLAY OFFLINE', (local ? '<p class="small muted" style="margin-bottom:10px">This copy was opened as a file, so the browser cannot install it. Open the game from its <b>https://</b> link once, then install.</p>' : '') +
      '<ol><li>In Chrome tap the <b>⋮</b> menu (top right).</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b>.</li><li>Open it once with internet, then it works with no signal.</li></ol>' +
      '<p class="small muted" style="margin-top:10px">Nothing on your home screen? Some phones block shortcuts: Android <b>Settings → Apps → Chrome → Permissions / Other permissions → Home screen shortcuts → Allow</b>, then try again. Even without installing, the game keeps working offline in its browser tab.</p>',
      [['GOT IT', 'alt', null]]);
  }

  function showScreen(name, data) {
    if (!S.inited) UI.init();
    const b = BUILD[name]; if (!b) return null;
    clearTicks();
    const prev = S.cur; S.cur = null;
    let el;
    try { el = b(data || {}); } catch (e) { console.error('UI.show ' + name, e); el = $('div', 'scr solid'); el.appendChild(topBar(name.toUpperCase(), () => UI.show('title'))); }
    if (prev && prev.el && prev.el.parentNode) prev.el.remove();
    document.querySelectorAll('#ui>.modal').forEach(m => m.remove());
    const bn = document.getElementById('kn-banner'); if (bn) { bn.remove(); S.bannerUntil = 0; }
    el.dataset.screen = name; S.root.insertBefore(el, S.toasts);
    S.cur = { name, el, t: T(), data };
    setPauseVis(false);
    try { Input.enabled = false; if (Input.release) Input.release(); } catch (e) { /* */ }
    setBackdrop(!el.classList.contains('solid'));
    return el;
  }
  function hideScreen() {
    clearTicks();
    if (S.cur && S.cur.el) S.cur.el.remove();
    document.querySelectorAll('#ui>.modal').forEach(m => m.remove());
    S.cur = null; try { Input.enabled = true; } catch (e) { /* */ }
    setBackdrop(true);
  }
  /* the engine skips drawing the world while an opaque menu covers the whole screen */
  function setBackdrop(v) { try { Engine.backdrop = !!v; } catch (e) { /* */ } }
  /* toasts: a short queue, at most two on screen, stacked under the HUD (never over the XP bar, clock, boss bar or pause button) */
  function pumpToasts() {
    if (!S.inited) return;
    const wait = (S.bannerUntil || 0) - T(); if (wait > 0) { clearTimeout(S.tqT); S.tqT = setTimeout(pumpToasts, wait + 60); return; }
    while (S.toasts.children.length < 2 && S.tq.length) {
      const d = S.tq.shift(), el = $('div', 'toast ' + d.kind), ic = { evolve: 'star', quest: 'trophy', warn: 'skull', power: 'loadshed' }[d.kind];
      if (ic) el.appendChild(pxIcon(ic, 1.25)); el.appendChild($('span', '', esc(d.text) + (d.kind === 'power' ? '<br><small>Power’s out. The dark creeps closer — stay in your light.</small>' : ''))); el._d = d;
      S.toasts.appendChild(el); if (d.kind === 'evolve' || d.kind === 'quest') buzz(15);
      el._tm = setTimeout(() => { el.remove(); pumpToasts(); }, 2650);
    }
  }
  function setPauseVis(v) { if (!S.pauseBtn) return; if (S.hud.lastPauseVis !== v) { S.pauseBtn.hidden = !v; S.hud.lastPauseVis = v; } }
  function lock(ms) { S.lockUntil = T() + ms; }
  function playTitleMusic() { try { if (!G.settings.music) return; if (Music.current && Music.current() === 'title') return; Music.play('title'); } catch (e) { /* */ } }

  /* ------------------------------------------------------------------ title: logo + animated night-drive scene ------------------------------------------------------------------ */
  function logoCanvas() {
    const a = Art.textCanvas('KAROO', {}), b = Art.textCanvas('NIGHTS', {}), s = 2;
    const w = Math.max(a.width, b.width) * s + 6, h = 7 * s * 2 + 12, ax = Math.round((w - a.width * s) / 2), bx = Math.round((w - b.width * s) / 2), ay = 2, by = 2 + 7 * s + 5;
    const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; };
    const [mask, mx] = mk(); mx.drawImage(a, 0, 0, a.width, a.height, ax, ay, a.width * s, a.height * s); mx.drawImage(b, 0, 0, b.width, b.height, bx, by, b.width * s, b.height * s);
    const tint = col => { const [c, x] = mk(); x.drawImage(mask, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, w, h); return c; };
    const [col, cx] = mk();
    const A = ['#fff7cc', '#ffe48a', '#ffc94a', '#ffa83a', '#ff8a3a', '#f0683a', '#d84a3a'], B = ['#fbefff', '#e3caff', '#c9a2ff', '#ad82ff', '#9068f4', '#7552dc', '#5f42bd'];
    A.forEach((c, i) => { cx.fillStyle = c; cx.fillRect(0, ay + i * s, w, s); }); B.forEach((c, i) => { cx.fillStyle = c; cx.fillRect(0, by + i * s, w, s); });
    cx.globalCompositeOperation = 'destination-in'; cx.drawImage(mask, 0, 0); cx.globalCompositeOperation = 'source-over';
    const [out, ox] = mk(); const sh = tint('#07030f'), ol = tint('#1c0c34');
    ox.drawImage(sh, 0, 3); ox.drawImage(sh, 1, 3); ox.drawImage(sh, -1, 3);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) ox.drawImage(ol, dx, dy);
    ox.drawImage(col, 0, 0);
    return out;
  }
  function titleScene(cv) {
    const ctx = cv.getContext('2d'); let W = 0, H = 0, k = 1, off = null, o = null, hz = 0, st = null, lastDraw = 0;
    const silhouettes = [];
    function setup() {
      const r = cv.getBoundingClientRect(), d = DPR(); if (!r.width) return false;
      k = Math.max(2, Math.floor(Math.min(r.width, r.height) * d / 170)); W = Math.ceil(r.width * d / k); H = Math.ceil(r.height * d / k);
      cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
      off = document.createElement('canvas'); off.width = W; off.height = H; o = off.getContext('2d');
      hz = Math.round(H * (H > W ? 0.6 : 0.56));
      const rng = makeRng(1460);
      st = { stars: [], mw: [], far: [], near: [], eyes: [], posts: [], shoot: { t: 3, x: 0, y: 0 } };
      for (let i = 0; i < W * hz / 38; i++) st.stars.push({ x: rng.int(0, W - 1), y: rng.int(0, hz - 6), b: rng.next(), ph: rng.next() * TAU, sp: rng.range(0.6, 2.4) });
      for (let i = 0; i < W * 2.2; i++) { const t = rng.next(), cx = t * W, cy = lerp(hz * 0.08, hz * 0.78, t) + (rng.next() + rng.next() + rng.next() - 1.5) * hz * 0.09; st.mw.push({ x: Math.round(cx), y: Math.round(cy), a: rng.range(0.08, 0.35) }); }
      let n1 = rng.next() * 10, n2 = rng.next() * 10;
      for (let x = 0; x < W; x++) { n1 += rng.range(-0.9, 0.9); n1 = clamp(n1, 2, 16); st.far.push(Math.round(hz - 4 - n1 - Math.sin(x * 0.05) * 3)); }
      const mesas = []; for (let i = 0; i < 4; i++) mesas.push({ x: rng.range(-10, W), w: rng.range(18, 44), h: rng.range(5, 12) });
      for (let x = 0; x < W; x++) { let y = hz; for (const m of mesas) { const dx = Math.abs(x - m.x); if (dx < m.w / 2) y = Math.min(y, hz - m.h); else if (dx < m.w / 2 + m.h * 0.8) y = Math.min(y, Math.round(hz - m.h + (dx - m.w / 2) / 0.8)); } st.near.push(y); }
      const cols = ['#ffcf4a', '#ff5d6c', '#7fe6ff', '#c9a2ff', '#ffcf4a'];
      for (let i = 0; i < 16; i++) { const side = i % 2 ? 1 : -1, y = rng.int(hz + 4, H - 8), p = (y - hz) / (H - hz), rw = 1 + p * W * 0.55; const x = Math.round(W / 2 + side * (rw + 4 + rng.next() * (W / 2 - rw))); if (x < 1 || x > W - 3) continue; st.eyes.push({ x, y, c: cols[i % cols.length], ph: rng.next() * 9, sz: p > 0.6 ? 2 : 1 }); }
      silhouettes.length = 0;
      for (let f = 0; f < 4; f++) { const s = Art.get('prop_windpump', f), c = document.createElement('canvas'); c.width = s.width; c.height = s.height; const x = c.getContext('2d'); x.drawImage(s, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#0a0618'; x.fillRect(0, 0, c.width, c.height); silhouettes.push(c); }
      st.moon = { x: Math.round(W * 0.76), y: Math.round(hz * 0.26), r: Math.max(6, Math.round(Math.min(W, H) * 0.05)) };
      return true;
    }
    function draw(t) {
      if (!off && !setup()) return;
      if (t - lastDraw < 30) return; lastDraw = t; const s = t / 1000;
      const sky = ['#07041a', '#0b0624', '#10082e', '#170b38', '#211041', '#2e1448', '#40194c', '#55204f', '#6c2a52'];
      const band = Math.ceil(hz / sky.length); sky.forEach((c, i) => { o.fillStyle = c; o.fillRect(0, i * band, W, band + 1); });
      for (const p of st.mw) { o.globalAlpha = p.a; o.fillStyle = '#b9a8ff'; o.fillRect(p.x, p.y, 1, 1); } o.globalAlpha = 1;
      for (const p of st.stars) { const b = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(s * p.sp + p.ph)) * p.b; o.globalAlpha = b; o.fillStyle = p.b > 0.85 ? '#fff4d0' : p.b > 0.6 ? '#dfe6ff' : '#9fa8e0'; o.fillRect(p.x, p.y, 1, 1); if (p.b > 0.96) { o.globalAlpha = b * 0.5; o.fillRect(p.x - 1, p.y, 3, 1); o.fillRect(p.x, p.y - 1, 1, 3); } }
      o.globalAlpha = 1;
      const sh = st.shoot; sh.t -= 0.03; if (sh.t < 0) { sh.t = 4 + Math.random() * 5; sh.x = Math.random() * W * 0.7; sh.y = Math.random() * hz * 0.4; sh.l = 1; }
      if (sh.l > 0) { sh.l -= 0.06; for (let i = 0; i < 9; i++) { o.globalAlpha = sh.l * (1 - i / 9); o.fillStyle = '#ffffff'; o.fillRect(Math.round(sh.x + (1 - sh.l) * 40 - i), Math.round(sh.y + (1 - sh.l) * 14 - i * 0.35), 1, 1); } o.globalAlpha = 1; }
      const m = st.moon; o.globalAlpha = 0.12; o.fillStyle = '#ffe9b8'; o.beginPath(); o.arc(m.x, m.y, m.r * 2.6, 0, TAU); o.fill(); o.globalAlpha = 0.18; o.beginPath(); o.arc(m.x, m.y, m.r * 1.6, 0, TAU); o.fill(); o.globalAlpha = 1;
      o.fillStyle = '#fff1cf'; o.beginPath(); o.arc(m.x, m.y, m.r, 0, TAU); o.fill(); o.fillStyle = '#e8d2a8'; o.fillRect(m.x - 2, m.y - 1, 2, 2); o.fillRect(m.x + 2, m.y + 2, 2, 1); o.fillRect(m.x - 1, m.y + 3, 1, 1);
      o.fillStyle = '#1a0f33'; for (let x = 0; x < W; x++) o.fillRect(x, st.far[x], 1, hz - st.far[x] + 1);
      o.fillStyle = '#100822'; for (let x = 0; x < W; x++) o.fillRect(x, st.near[x], 1, hz - st.near[x] + 1);
      const fld = ['#0f0820', '#0d071c', '#0b0618', '#090514']; const fb = Math.ceil((H - hz) / fld.length); fld.forEach((c, i) => { o.fillStyle = c; o.fillRect(0, hz + i * fb, W, fb + 1); });
      const wf = silhouettes[Math.floor(s * 6) % 4]; if (wf) o.drawImage(wf, Math.round(W * 0.84 - wf.width / 2), hz + 10 - wf.height);
      // the N1, rushing toward us
      const cxr = W / 2, v = s * 1.6;
      for (let y = hz + 1; y < H; y++) {
        const p = (y - hz) / (H - hz), rw = 1 + p * W * 0.55, z = 1 / p;
        o.fillStyle = '#16121f'; o.fillRect(Math.round(cxr - rw), y, Math.round(rw * 2), 1);
        o.fillStyle = '#3a3552'; o.fillRect(Math.round(cxr - rw), y, Math.max(1, Math.round(p * 2)), 1); o.fillRect(Math.round(cxr + rw - Math.max(1, Math.round(p * 2))), y, Math.max(1, Math.round(p * 2)), 1);
        const ph = (z * 0.9 + v) % 1; if (ph < 0.42) { o.fillStyle = '#ffd75a'; const dw = Math.max(1, Math.round(p * 3)); o.fillRect(Math.round(cxr - dw / 2), y, dw, 1); }
        const pp = (z * 0.35 + v * 0.5) % 1; if (pp < 0.06) { o.fillStyle = '#e8e2ff'; o.fillRect(Math.round(cxr - rw * 1.12), y, 1, Math.max(1, Math.round(p * 4))); o.fillStyle = '#ff5d6c'; o.fillRect(Math.round(cxr + rw * 1.12), y, 1, Math.max(1, Math.round(p * 4))); }
      }
      o.globalCompositeOperation = 'lighter'; const g = o.createRadialGradient(cxr, H + 6, 2, cxr, H + 6, (H - hz) * 0.9); g.addColorStop(0, 'rgba(255,214,150,.42)'); g.addColorStop(1, 'rgba(255,214,150,0)'); o.fillStyle = g; o.fillRect(0, hz, W, H - hz);
      for (const e of st.eyes) { const bl = (s + e.ph) % 7; if (bl > 6.75) continue; const a = 0.55 + 0.45 * Math.sin(s * 1.3 + e.ph); o.globalAlpha = a; o.fillStyle = e.c; o.fillRect(e.x, e.y, e.sz, 1); o.fillRect(e.x + 2 + e.sz, e.y, e.sz, 1); }
      o.globalAlpha = 1; o.globalCompositeOperation = 'source-over';
      const fy = Math.round(H * (H > W ? 0.7 : 0.62)), fg = o.createLinearGradient(0, fy, 0, H); fg.addColorStop(0, 'rgba(11,7,22,0)'); fg.addColorStop(0.35, 'rgba(11,7,22,.82)'); fg.addColorStop(1, 'rgba(11,7,22,.96)'); o.fillStyle = fg; o.fillRect(0, fy, W, H - fy);
      ctx.imageSmoothingEnabled = false; ctx.drawImage(off, 0, 0, W, H, 0, 0, W * k, H * k);
    }
    return { draw, reset() { off = null; } };
  }

  /* ------------------------------------------------------------------ screens ------------------------------------------------------------------ */
  const BUILD = {};
  function nextStage() { const st = stages(); for (const s of st) if (Meta.unlocked('stage:' + s.id) && !Meta.stageBeaten(s.id)) return s; let last = st[0]; for (const s of st) if (Meta.unlocked('stage:' + s.id)) last = s; return last; }

  BUILD.title = () => {
    G.mode = 'title'; G.boss = null; playTitleMusic();
    const el = $('div', 'scr solid title'), bg = $('canvas', 'bgcv'); el.appendChild(bg);
    const sc = titleScene(bg); addTick(t => sc.draw(t)); const rs = () => sc.reset(); window.addEventListener('resize', rs, { once: true });
    const bar = $('div', 'bar'); bar.appendChild($('div', 'grow')); bar.appendChild(goldPill()); el.appendChild(bar);
    const lg = $('div', 'title-logo'), L = pxCanvas(logoCanvas(), window.innerHeight < 520 ? 2 : 3); L.classList.add('logo'); lg.appendChild(L);
    lg.appendChild(pxText('Survive the night. Drive to the Cape.', 1.25, { color: '#d9ccff', outline: '#120826' }));
    if (Meta.stageBeaten('hexriver') && !Meta.unlocked('hero:drico')) lg.appendChild($('div', 'tease', 'A passenger waits in Cape Town…'));
    el.appendChild(lg);
    const menu = $('div', 'title-menu');
    let saved = null; try { saved = Run.hasSave() ? (Run.savedInfo ? Run.savedInfo() : {}) : null; } catch (e) { saved = null; }
    if (saved) {
      const s = stageById(saved.stage), h = heroes()[saved.hero];
      menu.appendChild(btn('CONTINUE RUN', 'green big', () => { applyScreen(); hideScreen(); let ok = false; try { ok = Run.resumeSaved() !== false; } catch (e) { console.error(e); } if (!ok) { UI.show('title'); UI.toast('That run could not be restored.', 'warn'); } },
        { sub: (s ? s.name : '') + (saved.time != null ? ' · ' + fmtTime(saved.time) : '') + (saved.level ? ' · Lv ' + saved.level : '') + (h ? ' · ' + h.name : '') }));
    }
    const nx = nextStage();
    menu.appendChild(btn('PLAY', 'big', () => UI.show('heroes', { pick: nx.id, nightmare: !!(G.save.nmSel && G.save.nmSel[nx.id] && Meta.stageBeaten(nx.id)) }), { sub: 'Tonight: ' + nx.name, css: 3 }));
    const grid = $('div', 'title-grid');
    const tb = (label, iconEl, fn) => { const b = btn('', 'alt', fn, { aria: label }); b.appendChild(iconEl); b.appendChild(pxText(label, 1.5)); return b; };
    grid.appendChild(tb('ROUTE', pxIcon('map', 1.75), () => UI.show('route')));
    grid.appendChild(tb('HEROES', pxSpr('hero_' + ((G.save && G.save.lastHero) || 'riaan'), 1.25), () => UI.show('heroes', {})));
    grid.appendChild(tb('GARAGE', pxIcon('car', 1.75), () => UI.show('garage')));
    grid.appendChild(tb('QUESTS', pxIcon('trophy', 1.75), () => UI.show('quests')));
    menu.appendChild(grid);
    const row = $('div', 'row'); const sb = btn('SETTINGS', 'alt', () => UI.show('settings', { back: 'title' }), { icon: 'gear', iconCss: 1.25, css: 1.5 }); sb.style.flex = '1'; row.appendChild(sb);
    const ib = btn('INSTALL', 'alt', doInstall, { icon: 'star', iconCss: 1.25, css: 1.5 }); ib.dataset.install = '1'; ib.style.flex = '1'; ib.hidden = S.installed || isStandalone(); row.appendChild(ib);
    menu.appendChild(row);
    const qd = (C().QUESTS || []).filter(q => G.save.quests[q.id] && G.save.quests[q.id].done).length;
    menu.appendChild($('div', 'ver', 'Pretoria → Cape Town · ' + Object.keys(G.save.beaten || {}).length + '/5 legs · ' + qd + '/' + (C().QUESTS || []).length + ' quests · works offline'));
    if (!Store.ok) { const w = $('div', 'ver', '⚠ This phone opened the game as a file, so progress only lasts while this tab stays open. Settings → Backup code keeps it for good.'); w.style.cssText = 'color:#ffd45a;opacity:1;margin-top:4px'; menu.appendChild(w); }
    el.appendChild(menu); lock(250);
    return el;
  };

  const THUMB = { pretoria: [['dec_jacaranda0', -14, -30], ['dec_petals', -6, 26], ['en_gloomling', 24, 30]], freestate: [['dec_sunflowers', -6, -2], ['en_crow', 26, 22], ['en_scarecrow', 22, -4]],
    karoo: [['dec_aloe', -2, 4], ['dec_karoobush0', 26, 30], ['en_jackal', 18, 28]], hexriver: [['dec_baretree', -6, -6], ['dec_snow', 4, 34], ['en_imp', 30, 28]], cape: [['dec_protea', 0, 8], ['dec_tidepool', 10, 34], ['en_crab', 24, 30]] };
  function stageThumb(id, locked) {
    const W = 48, H = 48, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const g = Art.ground(id); x.drawImage(g, -((id.length * 13) % 40), -((id.length * 7) % 40));
    const items = THUMB[id] || []; for (const [k, dx, dy] of items) { x.drawImage(Art.get(k), dx, dy); }
    const lk = Art.look(id); x.globalAlpha = 0.38; x.fillStyle = lk.ambient || '#140c2a'; x.fillRect(0, 0, W, H); x.globalAlpha = 1;
    const v = x.createRadialGradient(W / 2, H * 0.55, 6, W / 2, H / 2, W * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(6,2,14,.75)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
    for (const [k, dx, dy] of items) { const gl = Art.glow(k); if (gl) x.drawImage(gl, dx, dy); }
    if (locked) { x.fillStyle = 'rgba(8,4,18,.55)'; x.fillRect(0, 0, W, H); x.drawImage(Art.icon('lock'), 16, 16); }
    return pxCanvas(c, 1.75);
  }
  BUILD.route = () => {
    G.mode = 'title';
    const el = $('div', 'scr solid'); el.appendChild(topBar('THE N1', () => UI.show('title')));
    el.appendChild($('div', 'small muted center row', 'Pretoria to Cape Town, one night at a time. Beat a leg to open the next.'));
    const sc = $('div', 'scroll'), rt = $('div', 'route'), road = $('div', 'road'); road.appendChild($('i')); rt.appendChild(road);
    const st = stages(), nx = nextStage();
    st.forEach((s, i) => {
      const un = Meta.unlocked('stage:' + s.id), beat = Meta.stageBeaten(s.id), nm = !!(G.save.nightmare && G.save.nightmare[s.id]);
      const wrapEl = $('div', 'stopw'), card = $('button', 'stop pp' + (un ? '' : ' locked') + (s.id === nx.id && !beat ? ' next' : '')); card.type = 'button'; card.style.animationDelay = (i * 70) + 'ms';
      const pin = $('div', 'pin' + (s.id === nx.id && !beat ? ' here' : '')); pin.appendChild(pxIcon(beat ? 'star' : un ? 'car' : 'lock', 1.6)); wrapEl.appendChild(pin); wrapEl.appendChild(card);
      const th = $('div', 'thumb'); th.appendChild(stageThumb(s.id, !un)); card.appendChild(th);
      const inf = $('div', 'info');
      const km = KM[s.id]; inf.appendChild($('div', 'km', km ? (km[0] ? '≈' : '') + km[0].toLocaleString('en-ZA') + ' KM · ' + esc(km[1]).toUpperCase() : 'LEG ' + (i + 1)));
      inf.appendChild(pxText(s.name.toUpperCase(), 2, { grad: un ? GOLD_GRAD : ['#9a90b8', '#7a7098', '#5a5078'] }));
      inf.appendChild($('div', 'small muted', esc(s.sub || '') + (s.blurb && un ? ' — ' + esc(s.blurb) : '')));
      const tags = $('div', 'row'); tags.style.gap = '6px'; tags.style.flexWrap = 'wrap';
      if (beat) { const bt = G.save.stats.bestTime && G.save.stats.bestTime[s.id]; tags.appendChild($('span', 'tag green', '✓ Dawn reached')); if (bt) tags.appendChild($('span', 'tag', 'Best ' + fmtTime(bt))); if (nm) tags.appendChild($('span', 'tag red', 'Nightmare ✓')); }
      else if (un) tags.appendChild($('span', 'tag gold', s.id === nx.id ? "Tonight's leg" : 'Open'));
      else tags.appendChild($('span', 'tag', 'Beat ' + esc(st[i - 1] ? st[i - 1].name : 'the last leg') + ' first'));
      inf.appendChild(tags);
      if (beat) {
        const row = $('div', 'toggle-nm'), sw = $('div', 'sw nm' + (G.save.nmSel[s.id] ? ' on' : '')); sw.setAttribute('role', 'switch');
        row.appendChild(sw); row.appendChild($('span', 'small', '<b>Nightmare</b> <span class="muted">— tougher night, ×1.5 gold</span>'));
        tap(sw, () => { G.save.nmSel[s.id] = !G.save.nmSel[s.id]; sw.classList.toggle('on', !!G.save.nmSel[s.id]); Meta.save(); });
        inf.appendChild(row);
      }
      card.appendChild(inf);
      tap(card, () => { if (!un) { card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); UI.toast('Beat ' + (st[i - 1] ? st[i - 1].name : 'the previous leg') + ' to open this leg.', 'info'); return; } UI.show('heroes', { pick: s.id, nightmare: !!(beat && G.save.nmSel[s.id]) }); });
      rt.appendChild(wrapEl);
    });
    sc.appendChild(rt); el.appendChild(sc); lock(200);
    return el;
  };

  function redrawPx(cv, src) { const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, cv.width, cv.height); x.drawImage(src, 0, 0, cv.width, cv.height); }
  BUILD.heroes = d => {
    G.mode = 'title';
    const pick = d.pick || null, H = heroes(); let sel = (G.save && G.save.lastHero) || 'riaan'; if (!H[sel] || !Meta.unlocked('hero:' + sel)) sel = 'riaan';
    const el = $('div', 'scr solid'); el.appendChild(topBar(pick ? 'CHOOSE HERO' : 'HEROES', () => UI.show(pick ? 'route' : 'title')));
    if (pick) { const s = stageById(pick), r = $('div', 'row center small'); r.innerHTML = '<span class="muted">Leg:</span> <b>' + esc(s.name) + '</b> <span class="muted">— ' + esc(s.sub || '') + '</span>' + (d.nightmare ? ' <span class="tag red">Nightmare</span>' : ''); el.appendChild(r); }
    const sc = $('div', 'scroll'), grid = $('div', 'grid2'), cards = {};
    let startBtn = null;
    heroOrder().forEach((id, i) => {
      const h = H[id], un = Meta.unlocked('hero:' + id), secret = h.secret && !un;
      const c = $('button', 'hero pp' + (un ? '' : ' locked') + (id === sel ? ' sel' : '')); c.type = 'button'; c.style.animationDelay = (i * 50) + 'ms';
      const por = $('div', 'por'), pc = pxSpr('hero_' + id, 4); por.appendChild(pc); c.appendChild(por);
      c.appendChild(pxText(secret ? '???' : h.name.toUpperCase(), 2, { grad: un ? GOLD_GRAD : ['#a89cc8', '#8a7eaa', '#6c608c'] }));
      c.appendChild($('div', 'small muted', esc(secret ? 'a mystery passenger' : h.title || '')));
      if (un) {
        c.appendChild($('div', 'perk', esc(h.perk || '')));
        const sw = $('div', 'start'); sw.appendChild(pxIcon(h.start, 1)); sw.appendChild($('span', '', esc(wpnName(h.start)))); c.appendChild(sw);
      } else {
        const q = h.unlock && (C().QUESTS || []).find(x => x.id === h.unlock.quest);
        const lk = $('div', 'lockhint'); lk.innerHTML = secret ? 'Reach the end of the road…' : '🔒 ' + esc(q ? q.desc : 'Locked');
        if (q && !secret) { const qp = Meta.quest(q.id); if (q.goal > 1) lk.innerHTML += '<br><span class="muted">' + fmtNum(qp.p) + ' / ' + fmtNum(q.goal) + '</span>'; }
        c.appendChild(lk);
      }
      cards[id] = { c, pc };
      tap(c, () => {
        if (!un) { c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); return; }
        sel = id; for (const k in cards) cards[k].c.classList.toggle('sel', k === sel);
        if (!pick) { G.save.lastHero = sel; Meta.save(); }
        if (startBtn) startBtn.classList.remove('off');
      });
      grid.appendChild(c);
    });
    addTick(t => { const e = cards[sel]; if (e) { const f = Math.floor(t / 140) % 4; if (e.f !== f) { e.f = f; redrawPx(e.pc, Art.get('hero_' + sel, f)); } } for (const k in cards) if (k !== sel && cards[k].f) { cards[k].f = 0; redrawPx(cards[k].pc, Art.get('hero_' + k, 0)); } });
    sc.appendChild(grid); el.appendChild(sc);
    if (pick) {
      const bb = $('div', 'bottombar');
      startBtn = btn('HIT THE ROAD', 'big', () => {
        G.save.lastHero = sel; G.save.lastStage = pick; Meta.save(); applyScreen(); hideScreen();
        try { Run.start(pick, sel, { nightmare: !!d.nightmare }); } catch (e) { console.error('Run.start', e); UI.show('title'); UI.toast('Could not start the run: ' + (e && e.message || e), 'warn'); }
      }, { css: 2.5 });
      bb.appendChild(startBtn); el.appendChild(bb);
    }
    lock(250);
    return el;
  };

  const SHOP_ICON = stat => (Art.has('icon_st_' + stat) ? 'st_' + stat : 'star');
  BUILD.garage = () => {
    G.mode = 'title';
    const el = $('div', 'scr solid'); let pill = goldPill(); el.appendChild(topBar('GARAGE', () => UI.show('title'), pill));
    el.appendChild($('div', 'small muted center row', 'Permanent upgrades for every run. Each rank you own makes the next one a little dearer.'));
    const sc = $('div', 'scroll'), list = $('div', 'list'); sc.appendChild(list); el.appendChild(sc);
    const render = flashId => {
      list.innerHTML = '';
      const shop = C().SHOP || [];
      if (!shop.length) list.appendChild($('div', 'small muted center', 'The garage is closed tonight.'));
      shop.forEach((it, i) => {
        const r = Meta.rank(it.id), max = it.max || 1, full = r >= max, cost = Meta.cost(it.id), can = !full && G.save.gold >= cost;
        const b = $('button', 'up pp' + (full ? ' max' : '') + (flashId === it.id ? ' flash' : '')); b.type = 'button'; b.style.animationDelay = flashId ? '0ms' : (i * 25) + 'ms';
        b.appendChild(pxIcon(SHOP_ICON(it.stat || it.id), 2.25));
        const tx = $('div', 'txt'); tx.innerHTML = '<b>' + esc(it.name) + '</b><div class="small">' + esc(it.desc || '') + '</div>';
        const pp = $('div', 'pips'); for (let k = 0; k < max; k++) pp.appendChild($('i', k < r ? 'on' : '')); tx.appendChild(pp); b.appendChild(tx);
        const cs = $('div', 'cost' + (full || can ? '' : ' no'));
        if (full) cs.appendChild(pxText('MAX', 2, { color: '#7ddc6a' })); else { cs.appendChild(pxIcon('gold', 1)); cs.appendChild(pxText(fmtNum(cost), 2, { color: can ? '#ffd45a' : '#9a7f7f' })); }
        b.appendChild(cs);
        tap(b, () => {
          if (full) return;
          if (Meta.buy(it.id)) { sfx('buy', { vol: 0.8 }); buzz(15); const np = goldPill(); pill.replaceWith(np); pill = np; render(it.id); }
          else { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); sfx('warn', { vol: 0.4 }); }
        }, { sound: false });
        list.appendChild(b);
      });
      if ((G.save.spent || 0) > 0) {
        const rf = btn('REFUND ALL', 'ghost', () => modal('REFUND?', '<p>Sell every upgrade back for the full <b>' + fmtNum(G.save.spent) + '</b> gold you paid?</p>', [['KEEP', 'alt', null], ['REFUND', 'red', () => { Meta.refund(); sfx('coin'); const np = goldPill(); pill.replaceWith(np); pill = np; render(); }]]), { css: 1.5 });
        rf.style.marginTop = '10px'; list.appendChild(rf);
      }
    };
    render(); lock(200);
    return el;
  };

  function rewardEl(q) {
    const r = q.reward || {}, el = $('div', 'reward' + (r.unlock ? ' unl' : ''));
    if (r.unlock) {
      const [k, id] = r.unlock.split(':');
      const h = k === 'hero' && heroes()[id], hidden = h && h.secret && !Meta.unlocked(r.unlock);
      if (hidden) { el.appendChild(pxIcon('lock', 1.25)); el.appendChild($('span', '', 'A secret passenger')); return el; }
      if (k === 'hero' && Art.has('hero_' + id)) el.appendChild(pxSpr('hero_' + id, 1)); else el.appendChild(pxIcon(k === 'weapon' ? id : 'star', 1.25));
      el.appendChild($('span', '', esc(C().unlockName ? C().unlockName(r.unlock) : r.unlock)));
    } else if (r.gold) { el.appendChild(pxIcon('gold', 1)); el.appendChild($('span', '', fmtNum(r.gold))); }
    return el;
  }
  BUILD.quests = () => {
    G.mode = 'title';
    const el = $('div', 'scr solid'), Q = (C().QUESTS || []).slice(); el.appendChild(topBar('QUESTS', () => UI.show('title')));
    const done = Q.filter(q => Meta.quest(q.id).done).length;
    el.appendChild($('div', 'small muted center row', done + ' of ' + Q.length + ' done — quests unlock heroes, weapons and gold.'));
    const sc = $('div', 'scroll'), list = $('div', 'list');
    Q.sort((a, b) => { const A = Meta.quest(a.id), B = Meta.quest(b.id); if (A.done !== B.done) return A.done ? 1 : -1; return (B.p / B.goal) - (A.p / A.goal); });
    Q.forEach((q, i) => {
      const s = Meta.quest(q.id), it = $('div', 'up pp q' + (s.done ? ' done' : '')); it.style.animationDelay = (i * 20) + 'ms'; it.style.cursor = 'default';
      it.appendChild(pxIcon(s.done ? 'star' : 'trophy', 2));
      const tx = $('div', 'txt'); tx.innerHTML = '<b>' + esc(q.name) + '</b><div class="small">' + esc(q.desc) + (q.goal > 1 ? ' <span style="color:#d8ccff">' + fmtNum(s.p) + ' / ' + fmtNum(q.goal) + '</span>' : '') + '</div>';
      const bar = $('div', 'qbar'), fill = $('i'); fill.style.width = Math.round(100 * clamp(s.p / (q.goal || 1), 0, 1)) + '%'; bar.appendChild(fill); tx.appendChild(bar); it.appendChild(tx);
      it.appendChild(rewardEl(q)); list.appendChild(it);
    });
    if (!Q.length) list.appendChild($('div', 'small muted center', 'No quests yet.'));
    sc.appendChild(list); el.appendChild(sc); lock(200);
    return el;
  };

  BUILD.settings = d => {
    const back = d.back || (G.mode === 'pause' ? 'pause' : 'title'); if (back === 'title') G.mode = 'title';
    const el = $('div', 'scr ' + (back === 'pause' ? 'dark' : 'solid')); el.appendChild(topBar('SETTINGS', () => UI.show(back), $('div')));
    const sc = $('div', 'scroll'), list = $('div', 'list');
    [['sound', 'Sound effects', 'Hits, gems, chests and fanfares'], ['music', 'Music', 'The night-drive soundtrack'], ['haptics', 'Vibration', 'A short buzz on big moments'],
      ['fps30', 'Battery saver', '30 fps — more battery for the long road'], ['shake', 'Screen shake', 'Turn off if the car ride makes you queasy'], ['dmgNums', 'Damage numbers', 'Floating numbers when you hit']].forEach(([k, name, desc]) => {
      const row = $('div', 'set pp'), sw = $('div', 'sw' + (G.settings[k] ? ' on' : '')); sw.setAttribute('role', 'switch');
      row.innerHTML = '<div class="lbl"><b>' + name + '</b><span>' + desc + '</span></div>'; row.appendChild(sw);
      tap(row, () => { Meta.set(k, G.settings[k] ? 0 : 1); sw.classList.toggle('on', !!G.settings[k]); });
      list.appendChild(row);
    });
    { // lead: screen mode row (tap to cycle)
      const row = $('div', 'set pp'), cur = () => SCREEN_MODES.find(x => x[0] === (G.settings.screen || 'full')) || SCREEN_MODES[0];
      const paint = () => { const c = cur(); row.innerHTML = '<div class="lbl"><b>Screen: ' + c[1] + '</b><span>' + c[2] + ' — tap to change</span></div>'; };
      paint();
      tap(row, () => { const i = SCREEN_MODES.indexOf(cur()); Meta.set('screen', SCREEN_MODES[(i + 1) % SCREEN_MODES.length][0]); paint(); applyScreen(); });
      list.insertBefore(row, list.firstChild);
    }
    const s = G.save.stats || {};
    list.appendChild($('div', 'sect', 'Road log'));
    const sg = $('div', 'statgrid');
    [['skull', fmtNum(s.kills || 0), 'Creatures'], ['car', fmtNum(s.runs || 0), 'Runs'], ['star', fmtNum(s.wins || 0), 'Dawns'], ['trophy', 'Lv ' + (s.bestLevel || 0), 'Best level'], ['gold', fmtNum(s.goldEarned || 0), 'Gold earned'], ['clock', Math.round((s.time || 0) / 60) + 'm', 'Time played']].forEach(([ic, v, l]) => {
      const c = $('div', 'stat pp'); c.appendChild(pxIcon(ic, 1.5)); c.appendChild(pxText(v, 2)); c.appendChild($('span', '', l)); sg.appendChild(c);
    });
    list.appendChild(sg);
    { // lead: backup code — copy your progress out as text, paste it back on any phone or after closing the tab
      list.appendChild($('div', 'sect', 'Backup code'));
      const note = $('div', 'small muted', Store.ok ? 'Your progress saves on this phone automatically. A backup code also lets you move it to another phone.'
        : 'This phone opened the game as a file, so it can only keep progress while this tab stays open. Copy a backup code into WhatsApp or Notes, and paste it back here any time.');
      if (!Store.ok) note.style.color = '#ffd45a';
      list.appendChild(note);
      const taCss = 'width:100%;box-sizing:border-box;height:96px;margin:8px 0;font:11px/1.3 monospace;color:#f6efff;background:#0c0718;border:2px solid #5c4596;padding:6px;-webkit-user-select:text;user-select:text;touch-action:auto';
      const row = $('div', 'row'); row.style.marginTop = '8px';
      const cb = btn('COPY CODE', 'alt', () => {
        Meta.save(); const code = Store.exportCode();
        const m = modal('BACKUP CODE', '<p class="small">Copy this and keep it somewhere safe (a WhatsApp message to yourself works). Paste it under RESTORE to get everything back.</p><textarea readonly style="' + taCss + '"></textarea>',
          [['COPY', 'green', () => { let done = false; try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(code).then(() => UI.toast('Backup code copied.', 'info'), () => UI.toast('Select the code and copy it by hand.', 'warn')); done = true; } } catch (e) { /* */ }
            if (!done) { try { const t = document.createElement('textarea'); t.value = code; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); UI.toast('Backup code copied.', 'info'); } catch (e) { UI.toast('Select the code and copy it by hand.', 'warn'); } } }], ['CLOSE', 'alt', null]]);
        const ta = m.querySelector('textarea'); ta.value = code; setTimeout(() => { try { ta.focus(); ta.select(); } catch (e) { /* */ } }, 50);
      }, { icon: 'chest', iconCss: 1.25, css: 1.5 });
      const rb2 = btn('RESTORE', 'alt', () => {
        const m = modal('RESTORE', '<p class="small">Paste a backup code. This replaces the progress on this phone.</p><textarea style="' + taCss + '" placeholder="KN1..."></textarea>',
          [['RESTORE', 'green', () => { if (Store.importCode(ta.value)) { UI.toast('Progress restored.', 'info'); setTimeout(() => location.reload(), 600); } else UI.toast('That code did not work. Copy the whole code and try again.', 'warn'); }], ['CANCEL', 'alt', null]]);
        const ta = m.querySelector('textarea'); setTimeout(() => { try { ta.focus(); } catch (e) { /* */ } }, 50);
      }, { icon: 'reroll', iconCss: 1.25, css: 1.5 });
      cb.style.flex = rb2.style.flex = '1'; row.appendChild(cb); row.appendChild(rb2); list.appendChild(row);
    }
    if (!isStandalone()) { const ib = btn('INSTALL / PLAY OFFLINE', 'alt', doInstall, { icon: 'star', iconCss: 1.25, css: 1.5 }); ib.style.marginTop = '12px'; list.appendChild(ib); }
    if (back === 'title') {
      const rb = btn('RESET ALL PROGRESS', 'red', () => modal('RESET?', '<p>This wipes your gold, upgrades, quests and unlocked legs. There is no undo.</p>', [['CANCEL', 'alt', null], ['WIPE IT', 'red', () => { Meta.reset(); UI.show('title'); UI.toast('Progress reset. Fresh tank, fresh road.', 'info'); }]]), { css: 1.5 });
      rb.style.marginTop = '12px'; list.appendChild(rb);
    }
    list.appendChild($('div', 'ver', 'Karoo Nights · made for the N1 · everything runs on your phone, no internet needed'));
    sc.appendChild(list); el.appendChild(sc); lock(150);
    return el;
  };

  function buildRow(P, css, size) {
    const r = $('div', 'row'); r.style.gap = '6px'; r.style.flexWrap = 'wrap'; r.style.justifyContent = 'center';
    const add = (key, lv, max) => { const b = $('div', ''); b.style.cssText = 'position:relative;padding:4px;background:#0c0718;box-shadow:inset 0 0 0 2px ' + (lv >= max ? '#ffcf4a' : '#3d2c66'); b.appendChild(pxIcon(key, css)); const l = $('span', '', lv >= max ? 'MAX' : 'Lv' + lv); l.style.cssText = 'position:absolute;right:-2px;bottom:-6px;font:800 10px/1 system-ui;background:#0c0718;padding:1px 3px;color:' + (lv >= max ? '#ffcf4a' : '#cfc4ec'); b.appendChild(l); r.appendChild(b); };
    for (const w of (P.weapons || [])) { const d = C().WEAPONS && C().WEAPONS[w.id]; add(d ? d.icon : w.id, w.lv, d ? d.max : 8); }
    for (const p of (P.passives || [])) { const d = C().PASSIVES && C().PASSIVES[p.id]; add(d ? d.icon : p.id, p.lv, d ? d.max : 5); }
    return r;
  }
  BUILD.pause = () => {
    const el = $('div', 'scr dim choose'), P = G.P;
    const hd = $('div', 'hd'); hd.appendChild(pxText('PAUSED', 5, { grad: SKY_GRAD }));
    if (G.stage) hd.appendChild($('div', 'small muted', esc(G.stage.name) + ' · ' + fmtTime(G.time || 0) + (P ? ' · Lv ' + P.level : '') + (G.run ? ' · ' + fmtNum(G.run.kills || 0) + ' kills · ' + fmtNum(G.run.gold || 0) + ' gold' : '')));
    el.appendChild(hd);
    if (P) { const b = buildRow(P, 2); b.style.marginBottom = '18px'; b.style.maxWidth = '420px'; el.appendChild(b); }
    const col = $('div', 'col'); col.style.cssText = 'width:100%;max-width:340px';
    col.appendChild(btn('RESUME', 'big', () => { hideScreen(); try { Run.unpause(); } catch (e) { G.mode = 'run'; } }, { icon: 'play', iconCss: 1.5, css: 3 }));
    col.appendChild(btn('SETTINGS', 'alt', () => UI.show('settings', { back: 'pause' }), { icon: 'gear', iconCss: 1.25 }));
    col.appendChild(btn('QUIT RUN', 'red', () => modal('QUIT RUN?', '<p>The night ends here. You keep the gold you are carrying.</p>', [['STAY', 'alt', null], ['QUIT', 'red', () => { hideScreen(); try { Run.quit(); } catch (e) { console.error(e); } if (G.mode !== 'title' && !(S.cur && S.cur.name === 'title')) UI.show('title'); }]]), { icon: 'banish', iconCss: 1.25 }));
    el.appendChild(col); lock(250);
    return el;
  };

  /* ------------------------------------------------------------------ level-up / shrine cards ------------------------------------------------------------------ */
  function cardEl(o, i) {
    const r = o.kind === 'evo' ? 'evo' : (o.rarity || 'common'), c = $('button', 'card ' + r); c.type = 'button'; c.style.animationDelay = (i * 70) + 'ms';
    const ic = $('div', 'ic'); ic.appendChild(pxIcon(o.icon || 'star', 3)); c.appendChild(ic);
    const ct = $('div', 'ct'), tl = $('div', 'tl');
    tl.appendChild(pxText(String(o.title || '?').toUpperCase(), 2, { color: '#ffffff' }));
    if (o.isNew) tl.appendChild($('span', 'newb', 'NEW!'));
    else if (o.kind === 'weapon' || o.kind === 'passive') tl.appendChild($('span', 'lvb', 'LV ' + (o.lv || 1)));
    if (o.kind === 'evo') tl.appendChild($('span', 'newb', 'EVOLUTION'));
    ct.appendChild(tl);
    if (o.kind === 'boon' || (r !== 'common' && r !== 'evo')) ct.appendChild($('div', 'rlab', esc(rarName(o.rarity))));
    ct.appendChild($('div', 'ds', esc(o.desc || '')));
    if (o.hint) ct.appendChild($('div', 'hint', '★ ' + esc(o.hint)));
    c.appendChild(ct);
    return c;
  }
  function choiceScreen(kind, d) {
    let offers = (d.offers || []).slice(), banish = false;
    const el = $('div', 'scr dim choose'), P = G.P;
    const hd = $('div', 'hd');
    if (kind === 'levelup') {
      const q = (d.counts && d.counts.queued) | 0, row = $('div', 'row center'); row.appendChild(pxText('LEVEL UP!', 5, { grad: GOLD_GRAD }));
      if (q > 1) { const t = pxText('×' + q, 3, { color: '#ffffff' }); t.classList.add('qtag'); row.appendChild(t); }
      hd.appendChild(row); hd.appendChild($('div', 'small muted', 'Level ' + (P ? P.level : '') + ' — pick one' + (q > 1 ? ' (' + q + ' waiting)' : '')));
    }
    else { hd.appendChild(pxText('WINDPUMP SHRINE', 3, { grad: SKY_GRAD })); hd.appendChild($('div', 'small muted', 'The wind turns. Take one blessing.')); }
    el.appendChild(hd);
    const cards = $('div', 'cards'), tools = $('div', 'tools');
    el.appendChild(cards); el.appendChild(tools);
    const counts = () => P ? { rerolls: P.rerolls | 0, skips: P.skips | 0, banishes: P.banishes | 0 } : (d.counts || {});
    const choose = o => {
      if (banish) { banish = false; let nv = null; try { nv = Run.banish(o); } catch (e) { console.error(e); } offers = (nv || offers).slice(); sfx('bomb', { vol: 0.4 }); render(); return; }
      hideScreen(); buzz(12);
      try { Run.choose(o); } catch (e) { console.error('Run.choose', e); }
    };
    function render() {
      cards.innerHTML = ''; cards.classList.toggle('banish', banish);
      const until = T() + 350;
      if (!offers.length) {
        const c = btn('KEEP DRIVING', 'big', () => { hideScreen(); try { Run.choose({ kind: 'heal', id: 'heal', lv: 0, title: 'Padkos' }); } catch (e) { G.mode = 'run'; } });
        c.dataset.lock = until; cards.appendChild(c);
      }
      offers.forEach((o, i) => { const c = cardEl(o, i); c.dataset.lock = until; tap(c, () => choose(o), { sound: false }); cards.appendChild(c); });
      tools.innerHTML = '';
      const n = counts();
      const rr = btn('REROLL', 'alt' + (n.rerolls > 0 ? '' : ' off'), () => { let nv = null; try { nv = Run.reroll(); } catch (e) { console.error(e); } if (nv) offers = nv.slice(); banish = false; render(); }, { icon: 'reroll', iconCss: 1.25, count: n.rerolls, css: 1.25 });
      tools.appendChild(rr);
      if (kind === 'levelup') {
        tools.appendChild(btn('SKIP', 'alt' + (n.skips > 0 ? '' : ' off'), () => { hideScreen(); try { if (Run.skip() === false) UI.showLevelUp(offers, counts()); } catch (e) { console.error(e); } }, { icon: 'skip', iconCss: 1.25, count: n.skips, css: 1.25 }));
        tools.appendChild(btn(banish ? 'CANCEL' : 'BANISH', (banish ? 'red' : 'alt') + (n.banishes > 0 ? '' : ' off'), () => { banish = !banish; render(); if (banish) UI.toast('Tap a card to banish it for this run', 'info'); }, { icon: 'banish', iconCss: 1.25, count: n.banishes, css: 1.25 }));
      }
    }
    render();
    return el;
  }
  BUILD.levelup = d => choiceScreen('levelup', d);
  BUILD.shrine = d => choiceScreen('shrine', d);

  /* ------------------------------------------------------------------ chest: slot-machine reveal ------------------------------------------------------------------ */
  function chestShell(title, grad, tier) {
    const el = $('div', 'scr dark chest'), rays = $('div', 'rays'), beam = $('div', 'beam'); el.appendChild(rays); el.appendChild(beam);
    const body = $('div', 'cbody'), foot = $('div', 'cfoot'); el.appendChild(body); el.appendChild(foot);
    body.appendChild(pxText(title, window.innerHeight < 520 ? 2.5 : 3, { grad }));
    const gc = $('div', 'goldcount'); gc.appendChild(pxIcon('gold', 1.5)); gc.appendChild(pxText('0', 3, { color: '#ffd45a' })); gc.style.visibility = 'hidden'; foot.appendChild(gc);
    const done = btn('COLLECT', 'big', () => { hideScreen(); try { Run.chestDone(); } catch (e) { G.mode = 'run'; } }, { css: 3 }); done.style.cssText = 'min-width:220px;visibility:hidden'; foot.appendChild(done);
    const setGold = v => { const ng = pxText(fmtNum(v), 3, { color: '#ffd45a' }); gc.lastChild.replaceWith(ng); };
    return { el, body, foot, gc, done, setGold };
  }
  function itemRow(it) {
    const row = $('div', 'it'); row.appendChild(pxIcon(it.icon || 'star', 1.25));
    const lbl = it.isEvo || it.kind === 'evo' ? ' — EVOLVED!' : it.kind === 'gold' ? '' : it.lv === 1 ? ' — NEW!' : it.lv ? ' — Lv ' + it.lv : '';
    row.appendChild($('span', '', '<b>' + esc(it.title || '') + '</b><span style="color:' + (it.isEvo ? '#ffd34a' : '#bfb4e0') + '">' + esc(lbl) + '</span>'));
    return row;
  }
  /* the jackpot: the base weapon flickers into its evolution, a white flash, and the new name is stamped down */
  function evoChest(res) {
    const items = res.items || [], evo = items.find(i => i.isEvo || i.kind === 'evo'), rest = items.filter(i => i !== evo), goldTotal = Math.round(res.gold || 0);
    const sh = chestShell('EVOLUTION!', ['#ffffff', '#ffe48a', '#ffb43a', '#ff7a3a'], 2), { el, body, gc, done } = sh;
    el.classList.add('evolve'); el.style.setProperty('--bc', '#ffd34a');
    const W = C().WEAPONS || {}, from = evo.from && W[evo.from], fromIcon = (from && from.icon) || ('icon_' + (evo.from || 'sling'));
    const land = window.innerHeight < 520, box = $('div', 'morph'), a = pxIcon(fromIcon, land ? 4 : 6), b = pxIcon(evo.icon || 'star', land ? 4 : 6); b.style.display = 'none';
    box.appendChild(a); box.appendChild(b); body.appendChild(box);
    const name = $('div', 'stamp'), sub = $('div', 'small muted', esc((from ? from.name : 'Your weapon') + ' has evolved'));
    name.style.visibility = 'hidden'; sub.style.visibility = 'hidden'; body.appendChild(name); body.appendChild(sub);
    const found = $('div', 'found'); body.appendChild(found);
    const flash = $('div', 'flash'); el.appendChild(flash);
    const t0 = T(), morph = 1300; let stage = 0, last = 0, showB = false, gShown = 0, ff = false;
    const reveal = () => {
      stage = 2; a.style.display = 'none'; b.style.display = ''; box.classList.add('done'); flash.classList.add('go');
      const css = clamp(Math.floor((Math.min(window.innerWidth, 560) - 40) / Math.max(1, Art.textWidth(String(evo.title || '').toUpperCase()))), 2, land ? 3 : 5);
      name.appendChild(pxText(String(evo.title || 'Evolved').toUpperCase(), css, { grad: GOLD_GRAD })); name.style.visibility = 'visible'; sub.style.visibility = 'visible';
      sfx('evolve', { vol: 1 }); buzz(60); try { Fx.flash('#ffffff', 0.25); } catch (e) { /* */ }
    };
    const finish = () => { if (stage < 2) reveal(); stage = 3; rest.forEach((it, i) => { const r = itemRow(it); r.style.animationDelay = (i * 90) + 'ms'; found.appendChild(r); }); gc.style.visibility = goldTotal ? 'visible' : 'hidden'; done.style.visibility = 'visible'; done.dataset.lock = T() + 450; sfx('chest', { vol: 0.8 }); };
    tap(el, () => { ff = true; }, { sound: false });
    setTimeout(() => el.classList.add('lit'), 250);
    addTick(t => {
      const e = t - t0;
      if (stage === 0) { stage = 1; }
      if (stage === 1) {
        const period = lerp(260, 35, clamp(e / morph, 0, 1));
        if (t - last > period) { last = t; showB = !showB; a.style.display = showB ? 'none' : ''; b.style.display = showB ? '' : 'none'; sfx('tick', { vol: 0.35, pitch: 1 + e / morph }); }
        box.style.transform = 'scale(' + (1 + 0.08 * Math.sin(e / 40) * (e / morph)) + ') rotate(' + (Math.sin(e / 55) * 4 * (e / morph)) + 'deg)';
        if (ff || e > morph) { box.style.transform = ''; reveal(); }
      } else if (stage === 2 && (ff || e > morph + 900)) finish();
      if (stage === 3 && gShown < goldTotal) { gShown = Math.min(goldTotal, gShown + Math.max(1, Math.ceil(goldTotal / 24))); sh.setGold(gShown); }
    });
    lock(150);
    return el;
  }
  BUILD.chest = res => {
    const items = (res && res.items) || [], tier = clamp((res && res.tier) | 0, 0, 2), goldTotal = Math.round((res && res.gold) || 0);
    if (items.some(i => i && (i.isEvo || i.kind === 'evo'))) return evoChest(res);
    const sh = chestShell(['WOODEN CHEST', 'SILVER CHEST', 'GOLDEN CHEST'][tier], tier === 2 ? GOLD_GRAD : tier === 1 ? SKY_GRAD : ['#fff0d8', '#e8c89a', '#b88a5a'], tier), { el, body, gc, done } = sh;
    const best = items.length >= 5 ? '#c06bff' : items.length >= 3 ? '#4fb0ff' : ['#e8dcc8', '#cfe6ff', '#ffd34a'][tier];
    el.style.setProperty('--bc', best);
    const land = window.innerHeight < 520, box = $('div', 'box rattle'); box.appendChild(pxSpr('chest_' + tier, land ? 3.5 : 6)); body.appendChild(box);
    const slots = $('div', 'slots'); body.appendChild(slots);
    const found = $('div', 'found' + (items.length > 2 ? ' many' : '')); body.appendChild(found);
    const pool = [];
    for (const k of Object.keys(C().WEAPONS || {})) pool.push(C().WEAPONS[k].icon || ('icon_' + k)); for (const k of Object.keys(C().PASSIVES || {})) pool.push(C().PASSIVES[k].icon || ('icon_' + k));
    if (!pool.length) pool.push('icon_sling', 'icon_embers', 'icon_boomerang', 'icon_storm', 'icon_biltong', 'icon_hat', 'icon_coin', 'icon_magnet');
    const SL = [], nSlots = Math.max(1, items.length);
    for (let i = 0; i < nSlots; i++) {
      const s = $('div', 'slot'), strip = $('div', 'strip'), n = 7;
      for (let k = 0; k < n; k++) { const w = $('div', ''); w.appendChild(pxIcon(pool[(i * 3 + k * 5) % pool.length], 2.5)); strip.appendChild(w); }
      s.appendChild(strip); slots.appendChild(s); SL.push({ s, strip, n, off: Math.random() * 64 * n, done: false });
    }
    const t0 = T(), build = 1250, step = 380; let lastTick = 0, phase = 0, revealed = 0, gShown = 0, finished = false, ff = false;
    const reveal = i => {
      const sl = SL[i], it = items[i]; if (!sl || sl.done) return; sl.done = true;
      sl.strip.innerHTML = ''; sl.strip.style.transform = 'none'; const w = $('div', ''); w.appendChild(pxIcon((it && it.icon) || 'star', 2.5)); sl.strip.appendChild(w); sl.s.classList.add('done');
      if (it) found.appendChild(itemRow(it));
      sfx('reveal', { vol: 0.8, pitch: 1 + i * 0.08 }); buzz(12);
    };
    const finish = () => {
      if (finished) return; finished = true;
      for (let i = 0; i < SL.length; i++) reveal(i);
      el.classList.add('lit'); box.classList.remove('rattle');
      gc.style.visibility = 'visible'; done.style.visibility = 'visible'; done.dataset.lock = T() + 300;
      sfx('chest', { vol: 0.9 });
    };
    tap(el, () => { if (!finished) ff = true; }, { sound: false });
    addTick(t => {
      const e = t - t0;
      if (!finished && (ff || e > build + step * SL.length + 150)) finish();
      const sp = e < build ? lerp(2.2, 1.1, e / build) : 0.9;
      for (const sl of SL) if (!sl.done) { sl.off = (sl.off + sp * 16) % (64 * sl.n); sl.strip.style.transform = 'translateY(' + (-Math.round(sl.off)) + 'px)'; }
      if (!finished && e < build + step * SL.length && t - lastTick > (e < build ? lerp(130, 55, e / build) : 90)) { lastTick = t; sfx('tick', { vol: 0.45, pitch: 1 + (e / build) * 0.5 }); }
      if (phase === 0 && e > build) { phase = 1; el.classList.add('lit'); box.classList.remove('rattle'); sfx('reveal', { vol: 0.6, pitch: 0.7 }); buzz(20); }
      if (phase === 1 && !finished) { const k = Math.floor((e - build) / step); while (revealed <= k && revealed < SL.length) reveal(revealed++); }
      if (finished || revealed >= SL.length) {
        gc.style.visibility = 'visible';
        if (gShown < goldTotal) {
          const nv = Math.min(goldTotal, gShown + Math.max(1, Math.ceil(goldTotal / 28)));
          if (Math.floor(nv / Math.max(1, goldTotal / 10)) !== Math.floor(gShown / Math.max(1, goldTotal / 10))) sfx('coin', { vol: 0.35 });
          gShown = nv; sh.setGold(gShown);
        }
      }
    });
    lock(120);
    return el;
  };

  /* ------------------------------------------------------------------ end of run ------------------------------------------------------------------ */
  const TIPS = ['Boulders are cover: ground creatures cannot walk through them, so fight with your back to a koppie.', 'Stand in a windpump ring for 3 seconds to get a free blessing.',
    'Max a weapon and own its paired passive, then open a chest to evolve it.', 'Padstals sell chests for gold. Spend it on the road, or bank it for the garage.',
    'Double-tap to dash through a gap in the swarm.', 'Gold-vein and diamond rocks drop far more than plain boulders.', 'Elites glow gold and always drop a chest.',
    'Banish a card you never want to see again this run.', 'A rusk and some rooibos never hurt anyone: recovery adds up over ten minutes.', 'Crates can hide a boerewors roll when you need it most.'];
  BUILD.end = s => {
    s = s || {}; const win = !!s.win, st = stageById(s.stage), h = heroes()[s.hero];
    const el = $('div', 'scr ' + (win ? 'solid' : 'dark'));
    if (win) el.style.background = 'radial-gradient(130% 70% at 85% 10%,rgba(255,170,90,.55),rgba(120,40,90,.55) 40%,rgba(11,7,22,.96) 80%)';
    else el.style.background = 'radial-gradient(120% 80% at 50% 0%,rgba(110,10,30,.7),rgba(8,3,14,.94) 65%)';
    const delay = win ? 1.4 : 0.7; el.style.animationDelay = delay + 's'; el.style.animationDuration = '.5s';
    const hd = $('div', 'endhd'), sh = window.innerHeight < 520;
    if (win) { hd.appendChild(pxText('DAWN OVER', sh ? 2 : 3, { grad: ['#fff4d8', '#ffd08a', '#ff9a5a'] })); hd.appendChild(pxText(String(s.stageName || (st && st.name) || '').toUpperCase(), sh ? 3 : 5, { grad: GOLD_GRAD })); }
    else if (sh) hd.appendChild(pxText('THE NIGHT TOOK YOU', 3, { grad: RED_GRAD }));
    else { hd.appendChild(pxText('THE NIGHT', 4, { grad: RED_GRAD })); hd.appendChild(pxText('TOOK YOU', 4, { grad: RED_GRAD })); }
    hd.appendChild($('div', 'small muted', esc((h ? h.name + ' · ' : '') + ((st && st.name) || '') + ' · ' + fmtTime(s.time || 0) + (s.nightmare ? ' · Nightmare' : ''))));
    el.appendChild(hd);
    const sc = $('div', 'scroll'), body = $('div', 'endbody'), colA = $('div', 'col'), colB = $('div', 'col'); body.appendChild(colA); body.appendChild(colB);
    const sg = $('div', 'statgrid');
    [['clock', fmtTime(s.time || 0), 'Survived'], ['star', 'Lv ' + (s.level || 1), 'Level'], ['skull', fmtNum(s.kills || 0), 'Kills'], ['gold', fmtNum(s.gold || 0), 'Carried'],
      ['trophy', '+' + fmtNum(s.bonus || 0), 'Dawn bonus'], ['chest', fmtNum(s.total != null ? s.total : (s.gold || 0) + (s.bonus || 0)), 'Banked']].forEach(([ic, v, l], i) => {
      const c = $('div', 'stat pp'); c.style.animation = 'kn-up .35s ' + (delay + 0.1 + i * 0.06) + 's ease-out both'; c.appendChild(pxIcon(ic, 1.5)); c.appendChild(pxText(v, 2)); c.appendChild($('span', '', l)); sg.appendChild(c);
    });
    colA.appendChild(sg);
    const nu = s.nextUpgrade; let garageHot = false;
    if (nu && nu.name) {
      garageHot = (nu.need | 0) <= 0; const u = $('div', 'pp nextup' + (garageHot ? ' hot' : '')); u.appendChild(pxIcon('car', 1.5));
      u.appendChild($('div', '', 'Next upgrade: <b>' + esc(nu.name) + '</b> — ' + (garageHot ? '<span style="color:#7ddc6a">you can buy it now!</span>' : '<span style="color:#ffd45a">' + fmtNum(nu.need) + ' gold away</span>')));
      colA.appendChild(u);
    }
    if (s.unlockedText && s.unlockedText.length) {
      colA.appendChild($('div', 'sect', win ? 'The road opens' : 'Unlocked'));
      s.unlockedText.forEach((t, i) => { const u = $('div', 'unl pp'); u.style.animationDelay = (delay + 0.4 + i * 0.1) + 's'; const key = (s.unlocked || [])[i] || ''; const [k, id] = key.split(':'); u.appendChild(k === 'hero' && Art.has('hero_' + id) ? pxSpr('hero_' + id, 2) : pxIcon(k === 'weapon' ? id : k === 'stage' ? 'map' : 'star', 2)); u.appendChild($('div', '', '<b>' + esc(t) + '</b>')); colA.appendChild(u); });
    }
    if (s.quests && s.quests.length) { colB.appendChild($('div', 'sect', 'Quests completed')); s.quests.forEach(q => { const u = $('div', 'unl pp'); u.appendChild(pxIcon('trophy', 1.5)); u.appendChild($('div', '', esc(q))); colB.appendChild(u); }); }
    const wd = s.wdmg || {}, ids = Object.keys(wd).filter(k => wd[k] > 0).sort((a, b) => wd[b] - wd[a]).slice(0, 6), tot = ids.reduce((a, k) => a + wd[k], 0);
    if (ids.length) {
      colB.appendChild($('div', 'sect', 'Damage by weapon'));
      const box = $('div', 'pp'); box.style.cssText = 'padding:12px;display:flex;flex-direction:column;gap:8px';
      ids.forEach(k => { const r = $('div', 'dbar'), d = C().WEAPONS && C().WEAPONS[k]; r.appendChild(pxIcon(d ? d.icon : k, 1.25)); const b = $('div', 'b'), i = $('i'); i.style.width = Math.round(100 * wd[k] / Math.max(1, wd[ids[0]])) + '%'; b.appendChild(i); r.appendChild(b); r.appendChild($('span', '', fmtNum(wd[k]) + ' <span class="muted">' + Math.round(100 * wd[k] / Math.max(1, tot)) + '%</span>')); box.appendChild(r); });
      colB.appendChild(box);
    }
    if (s.evolved && s.evolved.length) { const r = $('div', 'row'); r.style.cssText = 'gap:8px;justify-content:center;margin-top:6px'; s.evolved.forEach(id => { const d = C().WEAPONS && C().WEAPONS[id]; r.appendChild(pxIcon(d ? d.icon : id, 2)); }); colB.appendChild($('div', 'sect', 'Evolved')); colB.appendChild(r); }
    if (!win) { const tip = $('div', 'pp small'); tip.style.cssText = 'padding:12px 14px;margin-top:12px;color:#d8ccff;animation:kn-up .4s ' + (delay + 0.5) + 's ease-out both'; tip.innerHTML = '<b style="color:#ffd45a">Road tip:</b> ' + esc(pick(TIPS)); colB.appendChild(tip); }
    sc.appendChild(body); el.appendChild(sc);
    const bb = $('div', 'bottombar end'), until = T() + delay * 1000 + 600;
    const nx = win && C().nextStage ? C().nextStage(s.stage) : null;
    const go = (fn) => () => { if (T() < until) return; fn(); };
    if (nx && Meta.unlocked('stage:' + nx.id)) { const nb = btn('NEXT LEG', 'big stack', go(() => UI.show('heroes', { pick: nx.id })), { sub: nx.name, css: 2 }); bb.appendChild(nb); }
    else bb.appendChild(btn(win ? 'AGAIN' : 'RETRY', 'big', go(() => { applyScreen(); hideScreen(); try { Run.start(s.stage, s.hero, { nightmare: !!s.nightmare }); } catch (e) { console.error(e); UI.show('title'); } }), { icon: 'reroll', iconCss: 1.25, css: 2 }));
    bb.appendChild(btn('ROUTE', 'alt', go(() => UI.show('route')), { icon: 'map', iconCss: 1.25, css: 1.5 }));
    bb.appendChild(btn('GARAGE', garageHot ? 'green hot' : 'alt', go(() => UI.show('garage')), { icon: 'car', iconCss: 1.25, css: 1.5 }));
    el.appendChild(bb);
    return el;
  };

  /* ------------------------------------------------------------------ HUD (full-res canvas) ------------------------------------------------------------------ */
  function vignette(cw, ch) {
    const key = cw + 'x' + ch; if (S.hud.vig && S.hud.vigKey === key) return S.hud.vig;
    const w = Math.max(16, Math.round(cw / 6)), h = Math.max(16, Math.round(ch / 6)), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    const g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72); g.addColorStop(0, 'rgba(255,0,30,0)'); g.addColorStop(0.6, 'rgba(200,0,30,.35)'); g.addColorStop(1, 'rgba(150,0,20,.95)');
    x.fillStyle = g; x.fillRect(0, 0, w, h); S.hud.vig = c; S.hud.vigKey = key; return c;
  }
  /* cached text: one drawImage per label per frame; re-rendered only when the string changes */
  const TXT = new Map();
  function ctext(str, scale, color, outline) {
    const k = str + '|' + scale + '|' + color + '|' + (outline || ''); let c = TXT.get(k);
    if (c) { TXT.delete(k); TXT.set(k, c); return c; }
    const w = Art.textWidth(str, scale) + 2 * scale, h = 9 * scale + 3 * scale;
    c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = h; c._p = scale;
    Art.text(c.getContext('2d'), str, scale, scale, { scale, color, outline: outline || '#0c0718' });
    TXT.set(k, c); if (TXT.size > 90) TXT.delete(TXT.keys().next().value);
    return c;
  }
  function dtext(ctx, str, x, y, scale, color, align, outline) {
    const c = ctext(str, scale, color, outline), w = c.width - 2 * c._p;
    const dx = align === 'center' ? Math.round(x - w / 2) : align === 'right' ? Math.round(x - w) : Math.round(x);
    ctx.drawImage(c, dx - c._p, Math.round(y) - c._p);
  }
  function slot(ctx, key, x, y, sc, lv, max, ls) {
    const s = 16 * sc, b = Math.max(1, Math.round(sc / 2));
    ctx.fillStyle = 'rgba(10,6,22,.78)'; ctx.fillRect(x - b, y - b, s + 2 * b, s + 2 * b);
    ctx.fillStyle = lv >= max ? '#ffcf4a' : '#3d2c66'; ctx.fillRect(x - b, y - b, s + 2 * b, b); ctx.fillRect(x - b, y + s, s + 2 * b, b); ctx.fillRect(x - b, y, b, s); ctx.fillRect(x + s, y, b, s);
    ctx.drawImage(Art.get(key), x, y, s, s);
    if (lv) dtext(ctx, lv >= max ? '★' : String(lv), x + s + b, y + s - 7 * ls + b, ls, lv >= max ? '#ffd45a' : '#ffffff', 'right');
  }
  function hudSync() {
    const m = G.mode, cur = S.cur && S.cur.name, age = S.cur ? T() - S.cur.t : 0;
    setPauseVis(m === 'run' && !cur);
    if (S.pendingBanner && m === 'run' && !cur) UI.bossWarning(S.pendingBanner);
    if (m === 'pause' && cur !== 'pause' && cur !== 'settings') { UI.show('pause'); return; }
    if (m === 'run' && cur && age > 300) { hideScreen(); return; }
    if ((m === 'levelup' || m === 'shrine' || m === 'chest') && !cur && !KT() && T() - (S.modeSeen || 0) > 600) {
      S.modeSeen = T();
      try { const c = Run.current && Run.current(); if (c && c.type === 'levelup') UI.showLevelUp(c.offers || [], c.counts || {}); else if (c && c.type === 'shrine') UI.showShrine(c.offers || []); else if (c && c.type === 'chest' && c.chest) UI.showChest(c.chest); } catch (e) { /* */ }
    }
  }
  function drawHud(ctx, view) {
    if (!S.inited) return; const P = G.P; hudSync(); if (!P || G.mode === 'dead' || G.mode === 'win') return;
    const cw = ctx.canvas.width, ch = ctx.canvas.height, d = (view && view.dpr) || DPR(), it = S.inset;
    const L = Math.round((it.l + 8) * d), Rr = cw - Math.round((it.r + 8) * d), top = Math.round((it.t + 5) * d);
    const s1 = Math.max(1, Math.round(d)), s2 = Math.max(2, Math.round(d * 2.1)), sI = Math.max(1, Math.round(d * 1.15)), sP = Math.max(1, Math.round(d * 0.8)), sL = Math.max(1, Math.round(d * 0.75));
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const f = P.maxHp > 0 ? P.hp / P.maxHp : 1;
    if (f < 0.32 && P.hp > 0) { const k = (0.32 - f) / 0.32; ctx.imageSmoothingEnabled = true; ctx.globalAlpha = clamp(0.3 + k * 0.55, 0, 0.9) * (0.62 + 0.38 * Math.sin(T() / 1000 * (5 + k * 5))); ctx.drawImage(vignette(cw, ch), 0, 0, cw, ch); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false; }
    // XP bar
    const xh = Math.round(7 * d), xw = Rr - L, xf = P.xpNext > 0 ? clamp(P.xp / P.xpNext, 0, 1) : 0;
    ctx.fillStyle = '#0c0718'; ctx.fillRect(L - s1, top - s1, xw + 2 * s1, xh + 2 * s1); ctx.fillStyle = '#241a42'; ctx.fillRect(L, top, xw, xh);
    const fw = Math.round(xw * xf);
    if (fw > 0) { const g = ctx.createLinearGradient(L, 0, L + xw, 0); g.addColorStop(0, '#3a6bff'); g.addColorStop(0.6, '#4fb0ff'); g.addColorStop(1, '#8ff0ff'); ctx.fillStyle = g; ctx.fillRect(L, top, fw, xh); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(L, top, fw, s1); ctx.fillStyle = 'rgba(0,0,40,.35)'; ctx.fillRect(L, top + xh - s1, fw, s1); ctx.fillStyle = '#e8fbff'; ctx.fillRect(L + fw - s1, top, s1, xh); }
    ctx.fillStyle = 'rgba(12,7,24,.6)'; ctx.beginPath(); for (let i = 1; i < 10; i++) ctx.rect(L + Math.round(xw * i / 10), top + xh - 2 * s1, s1, 2 * s1); ctx.fill();
    // clock + level (cached labels)
    const y1 = top + xh + Math.round(6 * d), ot = (G.overtime || 0) > 0, pulse = 0.5 + 0.5 * Math.sin(T() / 160);
    dtext(ctx, fmtTime(G.time || 0), cw / 2, y1, s2, ot ? (pulse > 0.5 ? '#ff6070' : '#ffb0b8') : G.boss ? '#ffe0b0' : '#ffffff', 'center');
    dtext(ctx, 'LV ' + (P.level || 1), cw / 2, y1 + 8 * s2 + s1 * 2, s1, '#9fd8ff', 'center');
    // weapons and passives (left): one offscreen strip, rebuilt only when the build changes
    const W = C().WEAPONS || {}, PA = C().PASSIVES || {}, gap = Math.round(4 * d);
    let sig = sI + ',' + sP + ',' + sL + ':';
    for (const w of (P.weapons || [])) sig += w.id + w.lv + ','; sig += '|'; for (const p of (P.passives || [])) sig += p.id + p.lv + ',';
    const H = S.hud;
    if (H.rowSig !== sig) {
      H.rowSig = sig; const nW = (P.weapons || []).length, nP = (P.passives || []).length, pad = 2 * Math.max(1, Math.round(sI / 2)) + 8 * sL;
      const rw = Math.max(1, Math.max(nW * (16 * sI + gap), nP * (16 * sP + Math.round(gap * 0.9))) + pad), rh = 16 * sI + Math.round(gap * 1.6) + 16 * sP + pad;
      const c = H.rowCv || (H.rowCv = document.createElement('canvas')); c.width = rw; c.height = rh; const x2 = c.getContext('2d'); x2.imageSmoothingEnabled = false;
      const o = Math.max(1, Math.round(sI / 2)); let x = o, y = o;
      for (const w of (P.weapons || [])) { const df = W[w.id]; slot(x2, (df && df.icon) || ('icon_' + w.id), x, y, sI, w.lv, df ? df.max : 8, sL); x += 16 * sI + gap; }
      x = o; y = o + 16 * sI + Math.round(gap * 1.6);
      for (const p of (P.passives || [])) { const df = PA[p.id]; slot(x2, (df && df.icon) || ('icon_' + p.id), x, y, sP, p.lv, df ? df.max : 5, sL); x += 16 * sP + Math.round(gap * 0.9); }
      H.rowOff = o;
    }
    if (H.rowCv) ctx.drawImage(H.rowCv, L + s1 - H.rowOff, y1 - H.rowOff);
    // kills & gold (right, beside the pause button)
    const R = G.run || {}, rx = cw - Math.round((it.r + 66) * d), ky = y1 + s1, ic = 16 * sP, gy = ky + ic + Math.round(5 * d), ty = Math.round((ic - 7 * s1) / 2);
    ctx.drawImage(Art.get('icon_skull'), rx - ic, ky, ic, ic); dtext(ctx, fmtNum(R.kills || 0), rx - ic - s1 * 3, ky + ty, s1, '#ffffff', 'right');
    ctx.drawImage(Art.get('icon_gold'), rx - ic, gy, ic, ic); dtext(ctx, fmtNum(R.gold || 0), rx - ic - s1 * 3, gy + ty, s1, '#ffd45a', 'right');
    // load shedding: a crossed-out bolt and the seconds left while the power is off
    const ls = +G.loadshed || 0;
    if (ls > 0) { const ly = gy + ic + Math.round(5 * d), on = Math.floor(T() / 450) % 2; ctx.globalAlpha = on ? 1 : 0.55; ctx.drawImage(Art.get('icon_loadshed'), rx - ic, ly, ic, ic); ctx.globalAlpha = 1; dtext(ctx, Math.ceil(ls) + 's', rx - ic - s1 * 3, ly + ty, s1, '#ffcf4a', 'right'); }
    // boss bar
    const B = G.boss;
    if (B && !B.dead && B.maxHp > 0) {
      const bf = clamp(B.hp / B.maxHp, 0, 1);
      if (S.hud.bossId !== B) { S.hud.bossId = B; S.hud.bossTrail = bf; S.hud.bossShown = T(); }
      S.hud.bossTrail = bf > S.hud.bossTrail ? bf : Math.max(bf, S.hud.bossTrail - 0.0025);
      const ap = clamp((T() - S.hud.bossShown) / 600, 0, 1), bw = Math.round(Math.min(cw * 0.74, 440 * d) * easeOut(ap)), bx = Math.round((cw - bw) / 2), by = top + Math.round(84 * d), bh = Math.round(9 * d);
      const bd = (C().BOSSES && C().BOSSES[B.type]) || {}, name = String(bd.name || B.name || 'The Boss').toUpperCase();
      dtext(ctx, name, cw / 2, by - 7 * s1 - Math.round(5 * d), s1, '#ffd0d8', 'center');
      ctx.fillStyle = '#0c0718'; ctx.fillRect(bx - s1 * 2, by - s1 * 2, bw + s1 * 4, bh + s1 * 4); ctx.fillStyle = '#5a1020'; ctx.fillRect(bx - s1, by - s1, bw + s1 * 2, bh + s1 * 2); ctx.fillStyle = '#1c0a14'; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#ffe0e6'; ctx.fillRect(bx, by, Math.round(bw * S.hud.bossTrail), bh);
      const g = ctx.createLinearGradient(0, by, 0, by + bh); g.addColorStop(0, '#ff7a8a'); g.addColorStop(0.5, '#e8243c'); g.addColorStop(1, '#9a1028'); ctx.fillStyle = g; ctx.fillRect(bx, by, Math.round(bw * bf), bh);
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(bx, by, Math.round(bw * bf), s1);
      ctx.fillStyle = 'rgba(12,7,24,.55)'; ctx.beginPath(); for (let i = 1; i < 10; i++) ctx.rect(bx + Math.round(bw * i / 10), by, s1, bh); ctx.fill();
    } else S.hud.bossId = null;
    ctx.restore();
  }

  /* ------------------------------------------------------------------ public UI API ------------------------------------------------------------------ */
  Object.assign(UI, {
    init() {
      if (S.inited) return; S.inited = true;
      S.root = document.getElementById('ui'); if (!S.root) { S.root = $('div'); S.root.id = 'ui'; document.body.appendChild(S.root); }
      S.toasts = $('div', 'kn-layer'); S.toasts.id = 'kn-toasts'; S.root.appendChild(S.toasts);
      S.pauseBtn = btn('', 'alt sq', () => { if (G.mode !== 'run') return; try { Run.pause(); } catch (e) { /* */ } if (G.mode === 'pause') UI.show('pause'); }, { icon: 'pause', aria: 'Pause', iconCss: 1.5 });
      S.pauseBtn.id = 'kn-pause'; S.pauseBtn.hidden = true; S.hud.lastPauseVis = false; S.root.appendChild(S.pauseBtn);
      measureInsets();
      window.addEventListener('resize', () => { measureInsets(); S.hud.vig = null; });
      Bus.on('loadshed', o => { if (o && o.on) UI.toast('LOAD SHEDDING — STAGE ' + (o.stage || 1), 'power'); });
      window.addEventListener('keydown', e => {
        if (e.code !== 'Escape' && e.code !== 'KeyP') return;
        if (G.mode === 'run') { try { Run.pause(); } catch (err) { /* */ } if (G.mode === 'pause') UI.show('pause'); }
        else if (G.mode === 'pause' && S.cur && S.cur.name === 'pause') { hideScreen(); try { Run.unpause(); } catch (err) { /* */ } }
      });
    },
    show(name, data) { return showScreen(name, data); },
    hide() { hideScreen(); },
    current() { return S.cur ? S.cur.name : null; },
    showLevelUp(offers, counts) { showScreen('levelup', { offers: offers || [], counts: counts || {} }); },
    showShrine(offers) { showScreen('shrine', { offers: offers || [] }); },
    showChest(result) { showScreen('chest', result || { tier: 0, items: [], gold: 0 }); return true; },
    showEnd(summary) { showScreen('end', summary || {}); },
    drawHud(ctx, view) { try { drawHud(ctx, view); } catch (e) { if (!S.hudErr) { S.hudErr = 1; console.error('UI.drawHud', e); } } },
    toast(text, kind = 'info') {
      if (!S.inited || !text) return; const now = T(); if (S.lastToast[text] && now - S.lastToast[text] < 1500) return; S.lastToast[text] = now;
      if (/load.?shedding/i.test(text)) { if (now - (S.powerAt || 0) < 3000) return; kind = 'power'; S.powerAt = now; }
      S.tq.push({ text: String(text), kind }); if (S.tq.length > 6) S.tq.splice(S.tq.findIndex(t => t.kind === 'info') >= 0 ? S.tq.findIndex(t => t.kind === 'info') : 0, 1);
      pumpToasts();
    },
    bossWarning(name) {
      if (!S.inited) return;
      if (G.mode !== 'run' || S.cur) { S.pendingBanner = name || 'boss'; return; } // hold it until the road is clear
      S.pendingBanner = null; const old = document.getElementById('kn-banner'); if (old) old.remove();
      // toasts step aside while the banner is up: visible ones go back to the front of the queue
      Array.from(S.toasts.children).reverse().forEach(t => { if (t._d) S.tq.unshift(t._d); clearTimeout(t._tm); t.remove(); });
      const b = $('div', 'kn-layer'); b.id = 'kn-banner'; const nm = ('the ' + String(name || 'boss').replace(/^the\s+/i, '')).toUpperCase();
      const land = window.innerHeight < 520, css = clamp(Math.floor((window.innerWidth - 40) / Math.max(1, Art.textWidth(nm))), 2, land ? 2 : 3);
      b.appendChild(pxText(nm, css, { grad: ['#ffffff', '#ffe0a0', '#ffb04a'] })); b.appendChild(pxText('APPROACHES', 1.25, { color: '#ffd0d8' }));
      S.root.insertBefore(b, S.toasts); S.bannerUntil = T() + 2200;
      setTimeout(() => { b.remove(); S.bannerUntil = 0; pumpToasts(); }, 2200); buzz(40);
    }
  });
})();
