/* ---------- boot (lead-owned) ---------- */
(function boot() {
  const step = (name, fn) => { try { fn(); } catch (e) { console.error('boot: ' + name + ' failed', e); } };
  const start = () => {
    step('Meta.load', () => Meta.load());
    step('Art.init', () => Art.init());
    step('Engine.init', () => Engine.init(document.getElementById('game')));
    step('Input.init', () => Input.init());
    step('UI.init', () => UI.init());
    G.mode = 'title';
    step('UI.show', () => UI.show('title'));
    step('Engine.start', () => Engine.start());
    // lead: when saving is off (game opened as a file), remind the player about backup codes after each run
    try { const se = UI.showEnd; UI.showEnd = function (s) { const r = se.apply(UI, arguments); if (!Store.ok) setTimeout(() => UI.toast('Keep this progress: Settings → Backup code', 'warn'), 1200); return r; }; } catch (e) { /* */ }
    window.KN_READY = true;
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  // lead: show the first unexpected error on screen, so a problem on someone's phone can be described and fixed
  let shown = 0;
  window.addEventListener('error', e => { if (shown++ || window.KN_TEST) return; try { UI.toast('Something went wrong: ' + String(e.message || e.error || 'unknown').slice(0, 120), 'warn'); } catch (err) { /* */ } });
  // offline install (served over http/https only; a local file just runs)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.KN_TEST) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
