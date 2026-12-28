/* boot (lead-owned) */
(function boot() {
  const step = (n, f) => { try { f(); } catch (e) { console.error('boot: ' + n, e); } };
  const start = () => {
    const q = new URLSearchParams(location.search);
    step('Net.init', () => Net.init({ backend: q.get('local') ? 'local' : 'supabase' }));
    step('Art.init', () => Art.init());
    step('Audio.init', () => Audio.init());
    step('UI.init', () => UI.init());
    window.MC_READY = true;
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  let shown = 0;
  window.addEventListener('error', e => { if (shown++) return; try { UI.toast && UI.toast('Something went wrong: ' + String(e.message || 'unknown').slice(0, 120)); } catch (err) {} });
})();
