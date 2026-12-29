/* =====================================================================
   MISTLECROFT — PRACTICE (?practice=1): one person against one to three bots,
   on this phone alone. Nothing is sent to a server and no timer runs.
   The bots themselves are in 20_net.js (botTurn) and play through Engine.bot.

   UI.practice.open()      from the gatehouse: reopen the page in practice mode
   UI.practice.setup(kit)  the setup screen (also after "Another evening")
   UI.practice.leave()     back to the normal gatehouse
   The coach tips below show once per practice game, the first time each thing comes up.
   Every tip was checked against RULES.md: when a rule changes, check them again.
   ===================================================================== */
UI.practice = (function () {
  'use strict';
  const MATES = [{ id: 'pip', name: 'Pip' }, { id: 'tansy', name: 'Tansy' }, { id: 'rowan', name: 'Rowan' }];
  const LENGTHS = [{ v: 'short', l: 'Quick', s: '3 challenges' }, { v: 'standard', l: 'Medium', s: '5 challenges' }, { v: 'long', l: 'Full', s: '7 challenges' }];
  const TIPS = {
    rite: ['lantern', 'Pick a house', 'You are offered two. Each house has one strong power that you save for the right moment. Read both and take the one you like: neither is a mistake.'],
    draft: ['spell', 'Choose your first spells', 'Keep two of these three. Spells bend the dice or the rules, and as a rule you can use one in each challenge. You will find more later.'],
    ambition: ['eye', 'A secret goal', 'Keep one Ambition. If you manage it, it pays 6 Glow at the very end. Until then, nobody else can see it.'],
    brief: ['dice', 'Every challenge works the same way', 'Everybody chooses in secret, all phones reveal together, the dice are rolled, and Glow is given. Whoever has the most Glow at the end of the evening wins.'],
    choose: ['check', 'Your secret choice', 'Tap what you want, then the gold button to lock it in. Nobody sees it until everyone has chosen. Take all the time you need: in practice there is no timer.'],
    tweak: ['dice', 'After the roll', 'A Spark lets you roll one of your own dice again: tap the die. In many challenges a 6 Surges, which gives you a bonus die. If you are happy with your roll, just go on.'],
    doors: ['door', 'The Corridor', 'Everybody picks a door. If you are alone behind it, you get the big prize. If somebody else is there, you each get the small one. So guess where the others are going.'],
    workshop: ['potion', 'The Workshop', 'Spend ingredients here: brew a potion, turn a spell to gold, or feed the creature. A gold spell is stronger, and up to three of them each give you an extra die in the finale. When you are done, tap the gold button.'],
    satchel: ['spell', 'Look things up at any time', 'Tap your satchel at the bottom to read your spells, potions and ingredients. Tap the villain or the creature at the top to see what they do tonight.'],
    commit: ['bell', 'The Long Bell', 'Share your Moon dice out over the rounds: how many now, how many later? The hardest hit in each round earns Glow, and the hardest hit in the round that beats the villain earns the most. Dice you never throw pay 1 Glow each if the villain falls, but cost 1 each if it does not.']
  };
  const saved = () => Object.assign({ n: 3, length: 'short', tips: true }, Store.get('practice', {}));
  let kit = null, seen = {}, watch = 0, briefs = 0, lastBrief = null, tipOpen = false, pending = 0;

  function open() { location.href = location.pathname + '?practice=1'; }
  async function leave(ask) {
    if (ask !== false && Net.state && Net.state.g && Net.state.phase !== 'over' && !await UI.confirm('Stop practising?', { sub: 'This practice game is not kept.', yes: 'Stop' })) return;
    location.href = location.pathname;
  }

  function mates(n) {
    const mine = String(kit.avatar()).split('+')[0], fam = Art.AVATARS.map(a => a.id).filter(a => a !== mine), hats = Art.HATS.map(x => x.id).filter(x => x !== 'none');
    return MATES.slice(0, n).map((m, i) => Object.assign({ avatar: fam[(i * 4 + 1) % fam.length] + '+' + hats[(i * 2 + 1) % hats.length] }, m));
  }

  function setup(k) {
    kit = k; const opt = saved(); let busy = false;
    kit.show('practice', () => {
      const row = h('div.pr-row');
      const draw = () => { row.innerHTML = ''; const add = (av, name, i) => row.appendChild(h('div.pr-who', null, Art.avatar(av, { size: 54, color: i }), h('span', null, name))); add(kit.avatar(), 'You', 0); mates(opt.n).forEach((m, i) => add(m.avatar, m.name, i + 1)); };
      const seg = (label, list, key) => { const s = h('div.seg', { role: 'radiogroup', 'aria-label': label }); list.forEach(c => { const b = h('button' + (opt[key] === c.v ? '.on' : ''), { role: 'radio', 'aria-checked': String(opt[key] === c.v), onclick: () => { kit.tap(); opt[key] = c.v; Store.set('practice', opt); s.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); draw(); } }, c.l, c.s ? h('small', null, c.s) : null); s.appendChild(b); }); return h('div.stack', { style: { gap: '7px' } }, h('div.t-label.dim', null, label), s); };
      const tips = h('input.switch', { type: 'checkbox', 'aria-label': 'Coach tips' }); tips.checked = opt.tips; tips.addEventListener('change', () => { kit.tap(); opt.tips = tips.checked; Store.set('practice', opt); });
      const go = h('button.btn.block.big', { 'data-act': 'begin', onclick: async () => {
        if (busy) return; busy = true; kit.tap(); go.disabled = true; try { Audio.play('gong'); } catch (e) {}
        try {
          if (!Net.room || !Net.me) await Net.createRoom(kit.L.name, { avatar: kit.avatar() });
          await Net.seatBots(mates(opt.n)); seen = {}; briefs = 0; lastBrief = null; Store.set('practiceSeen', seen); try { Art.scene.release(10); } catch (e) {}
          await Net.send('start', { options: { length: opt.length, forfeits: false, pace: 'relaxed', k: { PACE: { relaxed: 1000 } } } });   // the engine still wants deadlines: hours away
        } catch (e) { kit.toast(kit.friendly(e, 'Could not start the practice game'), 'err'); go.disabled = false; busy = false; }
      } }, h('span', { html: Art.icon('sparkle', 22) }), 'Begin');
      draw();
      return h('div', null, kit.topbar(kit.back(() => leave(false)), h('div.t-label', null, 'Practice'), kit.gear()),
        h('div.col.stagger', { style: { flex: 1, justifyContent: 'center', gap: '18px' } },
          h('div.stack.center', { style: { gap: '8px' } }, h('h1.t-title.center', null, 'A quiet term'), h('p.t-body.center.pr-intro', null, 'Learn the game against bots, on this phone alone. Nothing is timed: everybody waits for you.')),
          kit.corner(h('div.panel.stack', { style: { gap: '16px', padding: '22px 18px 20px' } }, row,
            seg('Rivals', [{ v: 1, l: 'One' }, { v: 2, l: 'Two' }, { v: 3, l: 'Three' }], 'n'), seg('Term length', LENGTHS, 'length'),
            h('label.setting.pr-tips', null, h('div', null, h('div.t-h3', null, 'Coach tips'), h('div.t-small', null, 'A short explanation the first time each thing comes up')), tips), go))));
    }, { camera: .3, mood: 'calm' });
  }

  /* ---------------------------------------------------------------- coach tips */
  function tipFor(v) {
    const T = UI.Table, t = v.step && v.step.type; if (!t) return null;
    if (t === 'brief') { if (lastBrief !== v.step.id) { lastBrief = v.step.id; briefs++; } return !seen.brief ? 'brief' : briefs > 1 ? 'satchel' : null; }
    if (t === 'draft') return T.sel && T.sel.page === 2 ? 'ambition' : 'draft';
    if (t === 'tweak') return v.phase === 'challenge' && v.choices && v.choices.sparks ? 'tweak' : null;
    return t;
  }
  function look() {
    const T = UI.Table; if (tipOpen || pending || !T || !T.el || T.playing || T.pendingScript || !T.ctl || T.ctl.locked || T.ctl.pass || !saved().tips || document.querySelector('.sheet,.mom')) return;
    const v = T.v; if (!v || !v.choices || v.choices.done || Net.now() < v.choices.opensAt) return;
    const k = tipFor(v); if (!k || !TIPS[k] || seen[k]) return;
    const id = v.step.id; pending = setTimeout(() => { pending = 0; if (!T.el || T.playing || !T.v.step || T.v.step.id !== id || document.querySelector('.sheet')) return; tip(k); }, 500);
  }
  function tip(k) {
    seen[k] = 1; Store.set('practiceSeen', seen); tipOpen = true; const [ic, title, text] = TIPS[k]; let close = null;
    const off = h('button.link-btn', { onclick: () => { kit && kit.tap(); const o = saved(); o.tips = false; Store.set('practice', o); close(); } }, 'No more tips');
    const ok = h('button.btn.block', { 'data-act': 'tip', onclick: () => { try { Audio.play('tap'); } catch (e) {} close(); } }, 'Got it');
    close = UI.sheet(h('div.stack.center.pr-tip', { 'data-tip': k }, h('span.pr-ic', { html: Art.icon(ic, 30) }), h('div.t-label', null, 'Coach'), h('div.t-h2', null, title), h('p.t-body', null, text), ok, off), { onClose: () => { tipOpen = false; } });
  }
  if (Net.practice) { seen = Store.get('practiceSeen', {}) || {}; watch = setInterval(() => { try { look(); } catch (e) { console.error('practice tip', e); clearInterval(watch); } }, 250); }

  return { open, setup, leave, TIPS };
})();
