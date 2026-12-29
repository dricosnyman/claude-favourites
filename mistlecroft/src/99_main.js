/* boot (lead-owned) */
/* painted art: every key becomes <base><key>.webp. The launcher sets window.MC_ART_BASE; a local build uses ./art/ (tools/build.js --art <dir>). */
const MC_ART = {'backdrop':['landscape','portrait'],'challenge':['cauldron_contest','duel_of_lanterns','gargoyles_wager','hall_of_mirrors','midnight_market','pantry_raid','rune_weaving','spire_race','stargazers_tug','sulking_beast','the_warding'],'creature':['bramblewump','lanterntoad','mosshorn','puddlewisp','quillsquid','thunderlark'],'house':['emberwick','fernhollow','stormcrest','tidewell'],'ingredient':['dewcap','emberroot','frostfern','moonmoss','starsalt','stormseed'],'potion':['brightflask','glowdrop','hushwater','mirrorshade','owlsight','steadyhand','thornwater'],'spell':['brightspur','dawnflare','flitterbang','glimmerward','greenthumb','hearthbond','kindlewink','lowlight','moonlatch','shroud','sparkwell','starfall','starlure','steadfast','tanglevine','thunderclap'],'villain':['ashen_crown','gloam','hollow_choir','moth_queen','rust_warden']};
(function boot() {
  const step = (n, f) => { try { f(); } catch (e) { console.error('boot: ' + n, e); } };
  const start = () => {
    const q = new URLSearchParams(location.search);
    step('Net.init', () => Net.init({ backend: q.get('local') ? 'local' : 'supabase' }));
    step('Art.init', () => Art.init());
    step('Art.images', () => { if (!Art.setImages) return; const base = window.MC_ART_BASE || 'art/', m = {}; for (const g in MC_ART) for (const n of MC_ART[g]) m[g + '/' + n] = base + g + '/' + n + '.webp'; Art.setImages(m); });
    step('Audio.init', () => Audio.init());
    step('UI.init', () => UI.init());
    step('ghost notice', () => {
      let el = null;
      Net.on('presence', () => {
        if (Net.asleep && !el) { el = h('div.ghost-note', { role: 'status' }, h('b', null, 'A Ghost is playing your seat'), h('span', null, 'Touch the screen to take over')); document.body.appendChild(el); }
        else if (!Net.asleep && el) { el.remove(); el = null; }
      });
    });
    window.MC_READY = true;
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  let shown = 0;
  window.addEventListener('error', e => { if (shown++) return; try { UI.toast && UI.toast('Something went wrong: ' + String(e.message || 'unknown').slice(0, 120)); } catch (err) {} });
})();
