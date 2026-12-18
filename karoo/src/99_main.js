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
    window.KN_READY = true;
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  // offline install (served over http/https only; a local file just runs)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.KN_TEST) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
