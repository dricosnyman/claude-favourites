/* ==========================================================================
   MISTLECROFT — the Table (SCREENS builder): everything players see during a game.

   One persistent frame (HUD · fuse · rivals · stage · action zone · dock) is mounted once and only ever
   patched. The stage shows, in turn, a SCRIPT (the choreography of what just happened) and a STEP (what I can
   do now). UI.Table (called `T` below and passed to every renderer) is the whole toolbox.

   ---------------------------------------------------------------------------------------------------------
   HOW TIME WORKS
   One action (the last lock) can resolve several stages at once, so when a state arrives the view already shows
   the NEXT decision. What happened in between is played as a script of BEATS. Each beat is one mark of
   view().timeline ({t:'reveal'|'roll'|'score'|'awards'|'doors'|'strike', at, ms}, server time, the same on every
   phone) plus the log events that belong to it. The table adds three beats of its own: 'rite', 'term' (their
   leads have no mark) and 'tweaks' (rerolls, hexes and fizzles after a Tweak window that has no mark).
   While a script plays, the HUD holds its old numbers; the step UI opens at step.opensAt.
   A phone that joins late skips past beats and drops into the middle of the current one.

   THE REGISTRY
   UI.registerChallenge(id, {                    // id as in the engine: 'duel', 'spire', 'pantry', …
     pitch: ['Sentence one.', 'Sentence two.'],  // title card (optional, defaults in META)
     caption: 'One line under the demo.',
     demo(el, T) → stop(),                       // 15 s loop on the title card, played inside `el`
     mount(T, v) → board,                        // the persistent play area, built once per challenge. Return
                                                 //   { el, sync(v), hidesRivals, destroy() } + anything your steps need.
                                                 //   sync(v) puts the board in its resting state for view v: it is
                                                 //   called when no beat is playing (step opened, refresh, rejoin).
     steps: { choose, tweak, peek, react, talk, show },   // each (T, c, v, board) → ctl (below); missing ones are generic
     beats: { reveal, roll, score, tweaks },     // each async (T, b, board); missing ones are generic
     note(row, awards) → 'text'                  // the small line under a name on the results screen
   });
   UI.registerPhase(id, { mount, steps, beats, render(T, v) })
                                                 // id: 'rite' 'draft' 'term' 'corridor' 'finale' 'over'. Same shapes.
                                                 //   render(T, v) → el is for phases without steps ('over').

   A STEP CONTROL (ctl) is what a step renderer returns. T owns the button, the timer, the draft and the lock:
     { el,                                       // goes under the board (optional when you act on the board itself)
       valid() → bool, value() → object,         // `choose` returns the choice fields; other steps the payload fields
       label: 'Lock it in' | () => string, sub,  // the main button and its small second line
       hint: 'Tap a rival first' | () => string, // shown when somebody presses the button too early
       okNow(), next(),                          // for wizards: next() moves on a page and returns true instead of sending
       casts: false,                             // hide the magic tray (default: shown when c.casts has entries)
       kind: 'lock'|'ready'|'tweak',             // default from c.kind
       lockedLabel: 'Sealed',                    // beside the wax seal while the others think
       pass: ms,                                 // nothing to decide: send by itself after this long, unless touched
       auto: false,                              // do not send a touched, complete choice in the timer's last half second (default: do)
       onLock(mine, instant), onUnlock(), onChange(), update(v), destroy(), solo: true (draw your own button) }
     Keep the selection in T.sel (a plain object, saved per step, so a refresh or re-render never loses it) and call
     T.changed() after every edit. `c` is view().choices, `v` the view.

   A BEAT (b): { t, at, ms, events, main, ch, find(type), all(type), wait(ms), sleep(ms), hurry() }
     await b.wait(700) resolves 700 ms (server time) after the beat began, so all phones stay together; it returns at
     once when that moment has passed (a late phone catches up) and throws, silently, when the script is replaced.
     await b.sleep(300) is a plain pause for flourishes. b.main is the log event that the beat is about, b.ch the
     challenge's view: use it, not T.v.ch, which is already gone when the last round is being scored. Call b.hurry()
     once the shared moment is over: from then on a tap skips the remaining waits of this beat. A step may open as
     soon as a roll, tweaks, reveal or term beat has finished; the other beats run until the step's opensAt.

   COMPONENTS (all return elements; see each function for its options)
     T.plate({art, title, text, tag, onTap})  painted option card       T.painted(type, id)  painted art with fallback
     T.die(face, {size, pid})                 a resting die             T.roll(slots)        dice tumble onto T.die elements
     T.stepper({min,max,value,onChange})      number picker             T.split({...})       slider between two ends
     T.targets({ids, value, extra, onPick})   player targeting          T.ings({...})        ingredient tokens
     T.tray(c, {...})                         spells and potions with their parameters
     T.tweakCtl(c, {dice, title})             a complete Tweak window on your own dice elements
     T.circle(v) → B                          everyone's seat: sealed letters, dice, totals. B.el · B.face(pid, x) writes a
                                              letter, B.seal(pid) stamps it, B.open(pids) flips them · B.dice(pid, faces, {type}) → die elements for
                                              T.roll · B.add · B.value(pid, text) · B.score(pid, n, animate) · B.held(pid, x) ·
                                              B.clear() · B.update(v) (call it from sync)
     T.fields(fields, S, el, c, v)            the generic controls for view().choices.fields → {valid, value}
     T.doorInfo(id) T.got(items)              a door's prizes in short words; cards dealt to me
     T.avatar(pid, size) T.name(pid) T.color(pid) T.icon(name) T.token(type, id, size) T.nameOf(type, id)
     T.magic('spell'|'potion', id, gold)      what it does, in one short line (always use this for card text)
     T.choiceText(challenge, choice, v)       one player's public choice in a few words
     T.loop(el, async s => {...})             an endless demo for the title card; `await s(ms)`, returns stop()
   EFFECTS  T.say(text) the line above the board · T.banner(title, sub, kind, ms) · T.float(el, text, kind) · T.flyGlow(from, pid, n)
            T.anchor(pid) where a player is on screen now · T.playCasts(b, list) T.playTweaks(b, board) T.playLuck(b, board)
            (Surges and Fizzles) · T.moment(() => el, ms) a full-stage card that waits for its turn · T.clue(title, items, text, b)
            T.tickerSay(text, icon, ms) · T.scene('challenge'|'villain'|'backdrop', id, 'play'|'title'|'dim') · T.shown() (the HUD numbers)
            T.snd(name, {vol, pitch}) T.buzz(T.H.surge) T.calm() (reduced motion) T.anim(el, frames, opts)
     A board can set `popY` (0…1): the height at which spell cards pop up, when the middle of the stage is busy.
   PAINTED ART  T.painted(type, id) and T.scene() map engine ids to the keys of Art.setImages; the table preloads tonight's.

   THE WORKED EXAMPLE is the Duel of Lanterns at the bottom of this file.
   ========================================================================== */
(function () {
  'use strict';
  const C = Engine.CONTENT, K = Engine.K || {};
  const T = UI.Table = { v: null, st: null, el: null, sel: {}, board: null, ctl: null, script: null, playing: false };
  const CHS = {}, PHS = {};
  UI.registerChallenge = (id, def) => { CHS[id] = Object.assign(CHS[id] || {}, def); return def; };
  UI.registerPhase = (id, def) => { const o = PHS[id] || {}; PHS[id] = Object.assign({}, o, def, { steps: Object.assign({}, o.steps, def.steps), beats: Object.assign({}, o.beats, def.beats) }); return def; };
  UI.challenges = CHS; UI.phases = PHS;

  /* ---------------------------------------------------------------- small helpers */
  const now = () => (Net.now ? Net.now() : Date.now());
  const snd = (n, o) => { try { Audio.play(n, o); } catch (e) {} };
  const buzz = p => { try { Haptic.buzz(p); } catch (e) {} };
  const H = { tick: 10, double: [20, 60, 20], roll: 300, surge: [30, 40, 50, 40, 80], thud: 80, heart: [30, 180, 24] };
  const calm = () => Art.reducedMotion();
  const icon = (n, s) => h('span.ic', { html: Art.icon(n, s || 18) });
  const vars = Art.vars;
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const join = l => l.length < 2 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];
  const plural = (n, w, ws) => n + ' ' + (n === 1 ? w : ws || w + 's');
  const minus = n => (n < 0 ? '−' + (-n) : String(n));
  const signed = n => (n < 0 ? '−' + (-n) : '+' + n);
  const anim = (el, kf, o) => { try { return el.animate(kf, Object.assign({ duration: calm() ? 1 : 400, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both' }, o || {}, calm() ? { duration: 1, delay: 0 } : null)); } catch (e) { return { onfinish: null, finished: Promise.resolve(), cancel() {} }; } };
  const tapOn = (el, f) => { el.addEventListener('click', e => { snd('tap'); buzz(6); f(e); }); return el; };
  const CANCEL = { cancelled: true };
  T.now = now; T.snd = snd; T.buzz = buzz; T.H = H; T.icon = icon; T.calm = calm; T.anim = anim; T.tapOn = tapOn; T.join = join; T.plural = plural; T.signed = signed; T.minus = minus; T.K = K; T.C = C;

  /* ---------------------------------------------------------------- content → painted art, motifs, short texts */
  const ARTID = {
    challenge: { duel: 'duel_of_lanterns', spire: 'spire_race', pantry: 'pantry_raid', wager: 'gargoyles_wager', market: 'midnight_market', mirrors: 'hall_of_mirrors', beast: 'sulking_beast', tug: 'stargazers_tug', cauldron: 'cauldron_contest', warding: 'the_warding', rune: 'rune_weaving' },
    villain: { gloam: 'gloam', choir: 'hollow_choir', warden: 'rust_warden', moth: 'moth_queen', crown: 'ashen_crown' }
  };
  const MOTIF = {
    challenge: { duel: 'lantern', spire: 'broom', pantry: 'bottle', wager: 'dice', market: 'coin', mirrors: 'mask', beast: 'claw', tug: 'star', cauldron: 'cauldron', warding: 'ward', rune: 'web' },
    villain: { gloam: 'gloam', choir: 'choir', warden: 'key', moth: 'moth', crown: 'crown' },
    door: { library: 'book', greenhouse: 'leaf', study: 'feather', well: 'spark', trophy: 'trophy', menagerie: 'claw', apothecary: 'bottle', bellrope: 'bell', crown: 'crown' },
    lot: { tome: 'book', crate: 'bottle', jar: 'spark', herbs: 'leaf', tutor: 'feather', treats: 'claw', oil: 'flame', key: 'key', sealed: 'coin' }
  };
  const nameOf = (type, id) => { const t = { spell: 'spells', potion: 'potions', ingredient: 'ingredients', creature: 'creatures', villain: 'villains', challenge: 'challenges', house: 'houses', door: 'doors', lot: 'lots', ambition: 'ambitions', modifier: 'modifiers', passage: 'passages' }[type]; return ((C[t] || {})[id] || {}).name || cap(String(id)); };
  T.nameOf = nameOf;
  const artUrl = (type, id) => Art.imageFor(type, (ARTID[type] || {})[id] || id);
  function motifOf(type, id) {
    if (MOTIF[type] && MOTIF[type][id]) return MOTIF[type][id];
    const a = Art.artFor && Art.artFor(type, nameOf(type, id)); if (a) return Array.isArray(a) ? a[0] : a;
    return { creature: 'creature', house: 'lantern', spell: 'star', potion: 'bottle', ingredient: 'leaf' }[type] || 'spark';
  }
  const HUE = { spell: ['#e9c468', '#8f7bea', '#2a2360'], potion: ['#e9c468', '#b06be0', '#2b1b4e'], ingredient: ['#a9e0b4', '#4fae99', '#16352f'], creature: ['#c4f5e9', '#5fd0b6', '#15332f'], villain: ['#d9b2ff', '#7a3aa8', '#1c0b28'], challenge: ['#ffd890', '#6d5bb0', '#1b1740'], house: ['#e9c468', '#b9abe9', '#1b1740'], door: ['#ffd890', '#c47c4a', '#1a1430'], lot: ['#ffd890', '#8f7bea', '#1b1740'] };
  /** T.painted('spell','kindlewink') → a box filled with the painted art, or a drawn emblem when there is none */
  function painted(type, id, o) {
    o = o || {}; const hu = HUE[type] || HUE.spell, el = vars(h('span.pt', { 'data-type': type }), { '--h1': hu[1], '--h2': hu[2] });
    const mk = Art.motif(motifOf(type, id), { a: hu[0], b: hu[1], ink: '#120e2c', glow: '#fff4d6' });
    el.innerHTML = `<svg viewBox="0 0 100 100" class="pt-f" aria-hidden="true">${mk}</svg>`;
    const url = artUrl(type, id);
    if (url) { const im = h('img', { alt: '', decoding: 'async', draggable: 'false' }); im.onload = () => el.classList.add('on'); im.onerror = () => im.remove(); im.src = url; el.appendChild(im); if (im.complete && im.naturalWidth) el.classList.add('on'); }
    return el;
  }
  T.painted = painted; T.artUrl = artUrl;
  /** round painted token with a gold rim */
  T.token = (type, id, size, o) => { const t = vars(h('span.tk' + (o && o.gold ? '.gold' : ''), { title: nameOf(type, id) }), { '--ts': (size || 40) + 'px' }); t.appendChild(painted(type, id)); return t; };

  const META = {
    duel: { pitch: ['Split your two dice: one to Strike, one to Guard.', 'Beat a rival’s Guard to score. Stop a Strike, and the points are yours.'], caption: 'Strike high or guard high? Everyone can see your dice.' },
    spire: { pitch: ['Three laps round the towers: Glide, Dive or Slipstream.', 'Diving is fast, but every 1 drags you back.'], caption: 'Diving is fast. It is also how people hit weathervanes.', opts: { glide: ['Glide', '2 dice, and a steady +2.'], dive: ['Dive', '3 dice. Every 1 costs you 3.'], slip: ['Slipstream', '1 die, plus a ride behind the fastest rival.'] } },
    pantry: { pitch: ['Fill your bag while the cook-golem snores.', 'Slip out in time, or drop everything when it wakes.'], caption: 'Every snore brings it closer to waking.', opts: { stay: ['Stay', 'Grab another shelf. If it wakes, you drop the lot.'], slip: ['Slip out', 'Leave now with everything in your bag.'] } },
    wager: { pitch: ['Three hidden dice each; you show the table just one.', 'Guess how many fives and sixes lie under every hand.'], caption: 'Believe the dice on show. Not the faces behind them.' },
    market: { pitch: ['Split your Moonbeams between tonight’s Lots, in secret.', 'The highest bid wins each Lot. Every two you keep become a Glow.'], caption: 'Bid big on one, or snatch the bargain nobody else wants?' },
    mirrors: { pitch: ['The deeper the mirror, the more dice you roll.', 'Share a mirror, and only its best roller scores.'], caption: 'Big mirrors, big crowds.' },
    beast: { pitch: ['The beast craves one of the six ingredients.', 'Guess early for big points, or Sniff for private clues.'], caption: 'Every round you wait is worth less.' },
    tug: { pitch: ['Pick a secret number, then pull the shared sky towards it.', 'Every nudge tells the table where you are heading.'], caption: 'Pull, but do not look as if you are pulling.' },
    cauldron: { pitch: ['Stir towards a perfect 20 without boiling over.', 'Once per brew, add an ingredient for its exact heat.'], caption: 'Twenty is perfect. Twenty-one is a mess.', opts: { stir: ['Stir', 'Roll a die and add it to your heat.'], add: ['Add', 'Drop in an ingredient for its exact heat.'], settle: ['Settle', 'Stop here and keep this heat.'] } },
    warding: { pitch: ['The villain batters the wards twice: pour in your Light, in secret.', 'Hold, and every helper scores. Break, and the least giver is shamed.'], caption: 'Someone will hold back. Will it be you?' },
    rune: { pitch: ['Claim one rune from the loom each round.', 'Two claims mean a roll-off. Weave four into pairs, sets and runs.'], caption: 'The best rune is the one nobody else wants.' }
  };
  T.META = META;
  const k = (key, d) => (K[key] == null ? d : K[key]);
  /* doors: [colour, alone, shared] in as few words as possible, built from the engine's numbers */
  const DOORS = () => ({
    library: ['#6e2a37', 'Take ' + plural(k('LIB_LONE_TAKE', 2), 'spell'), 'or pick 1 each'],
    greenhouse: ['#2f6244', 'Every herb', 'or 1 each'],
    study: ['#2f4182', 'Gild a spell' + (k('STUDY_LONE_SPARKS', 1) ? ', +' + plural(k('STUDY_LONE_SPARKS', 1), 'Spark') : ''), 'or ' + plural(k('STUDY_SHARED_SPARKS', 1), 'Spark') + ' each'],
    well: ['#1f6a70', plural(k('WELL_LONE', 3), 'Spark') + (k('WELL_LONE_GLOW', 0) ? ', ' + k('WELL_LONE_GLOW') + ' Glow' : ''), 'or ' + plural(k('WELL_SHARED', 1), 'Spark') + ' each'],
    trophy: ['#8a5f22', k('TROPHY_LONE', 4) + ' Glow', 'or ' + k('TROPHY_SHARED', 1) + ' Glow each'],
    menagerie: ['#7c4322', '+' + k('MENAG_LONE_BOND', 3) + ' Bond', 'or +' + k('MENAG_SHARED_BOND', 1) + ' each'],
    apothecary: ['#5a2f7a', 'Potion and herb', 'or roll for it'],
    bellrope: ['#40557e', 'Dusk −' + k('BELL_LONE_DUSK', 2) + ', ' + k('BELL_LONE_GLOW', 2) + ' Glow', 'or −' + k('BELL_SHARED_DUSK', 1) + ', ' + k('BELL_SHARED_GLOW', 1) + ' each'],
    crown: ['#3a2422', 'Any lone prize', '+1 Ash, Dusk +1']
  });
  T.doorInfo = id => DOORS()[id] || ['#3a3060', (C.doors[id] || {}).lone || '', ''];
  const HOUSE_SHORT = { emberwick: 'Once a game, turn one of your dice into a 6.', fernhollow: 'Once a game, brew any potion from any two herbs.', tidewell: 'Once a game, change your aim after everyone’s choices are revealed.', stormcrest: 'Once a game, take a shared prize from a second door as well.' };
  /** a creature's gift in plain words */
  const giftText = t => t.replace(/^(QUICK|PREPARED), once per challenge: /, 'Once per challenge: ').replace(/\((base|gold) side\)/, (m, a) => a === 'gold' ? '(gold)' : '').replace(/ \./g, '.').replace(/QUICK spells/g, 'after-roll spells');
  const TIMING = { Q: 'After a roll', P: 'With your choice', C: 'In a Workshop', CH: 'With your choice' };
  const TIMETEXT = { Q: 'after a roll', P: 'with your choice', C: 'in a Workshop', CH: 'with your choice' };
  /* what a spell or potion does, in one short line. The numbers come from the engine's own tables, so tuning never makes a card lie;
     anything without a line here shows the engine's text. */
  const MAGIC = {
    flitterbang: p => p.n > 9 ? 'Reroll any of your dice.' : 'Reroll up to ' + p.n + ' of your dice.', brightspur: p => '+' + p.n + ' to one of your rolls.',
    tanglevine: p => '−' + p.n + ' to a rival’s roll' + (p.noSurge ? ', and no Surges in it.' : '.'), glimmerward: p => 'Hexes at you fail' + (p.rebound ? ' and bounce back.' : '.') + ' Each pays you ' + plural(p.spark, 'Spark') + '.',
    sparkwell: p => 'Gain ' + plural(p.n, 'Spark') + '.', greenthumb: p => p.n ? 'Gain a herb of your choice and a random one.' : 'Gain a random herb.', hearthbond: p => '+' + p.bond + ' Bond with the creature.',
    lowlight: p => 'Finish in the bottom half: +' + p.glow + ' Glow' + (p.sparks ? ' and ' + plural(p.sparks, 'Spark') : '') + '.', steadfast: p => 'In one roll, your ' + p.faces.map(f => f + 's').join(' and ') + ' count as ' + p.to + '.',
    dawnflare: p => 'Dusk −' + p.dusk + ', and gain ' + plural(p.sparks, 'Spark') + '.', kindlewink: p => p.n > 1 ? 'See two rivals’ sealed choices, then change yours.' : 'See a rival’s sealed choice, then change yours.',
    starlure: p => 'Finish 1st: +' + p.glow + ' Glow. If not: +' + plural(p.sparks, 'Spark') + '.', shroud: p => 'Whatever rivals aim at you misses.' + (p.sparks ? ' +' + plural(p.sparks, 'Spark') + '.' : ''),
    starfall: p => 'Roll ' + (p.n > 1 ? p.n + ' extra dice' : 'an extra die') + ' and add ' + (p.n > 1 ? 'them.' : 'it.'), moonlatch: p => 'Set ' + (p.n > 1 ? 'two' : 'one') + ' of your dice to any face.', thunderclap: p => '−' + p.n + ' to every rival this round.',
    steadyhand: () => 'Reroll any of your dice.', brightflask: p => '+' + p.n + ' to one of your rolls.', glowdrop: p => 'Gain ' + p.n + ' Glow.', owlsight: () => 'See every sealed choice, then change yours.',
    mirrorshade: () => 'Name a rival. Finish below them, and you score what they score.', hushwater: () => 'Shush a rival. They cannot cast after a roll.', thornwater: p => '−' + p.n + ' to a rival’s roll.'
  };
  T.magic = (type, id, gold) => { const d = (type === 'potion' ? C.potions : C.spells)[id] || {}, p = type === 'potion' ? d.p : gold ? d.gold : d.base; try { if (MAGIC[id] && p) return MAGIC[id](p); } catch (e) {} return gold && d.goldText || d.text || ''; };
  const spellText = s => T.magic('spell', s.id, s.gold);
  T.spellText = spellText;

  /* ---------------------------------------------------------------- players */
  const P = pid => (T.v && T.v.players.find(p => p.id === pid)) || { id: pid, name: '?', color: 0 };
  const isMe = pid => pid === T.v.me;
  T.P = P; T.isMe = isMe;
  T.name = pid => isMe(pid) ? 'You' : P(pid).name;
  T.color = pid => Art.playerColor(P(pid).color || 0);
  T.dieColor = pid => pid == null ? 'wand' : 'p' + (((P(pid).color || 0) % 6 + 6) % 6);
  T.order = () => { const ps = T.v.players.filter(p => p.glow != null || !T.v.term), i = ps.findIndex(p => p.id === T.v.me); return i < 0 ? ps : ps.slice(i).concat(ps.slice(0, i)); };   // me first, then clockwise
  T.rivals = () => T.order().filter(p => !isMe(p.id));
  T.ids = () => T.v.players.map(p => p.id);
  const askew = new Set();
  const isGhost = pid => !!(Net.ghosts && Net.ghosts.has && Net.ghosts.has(pid)) || P(pid).gone;
  const isAway = pid => !(Net.online && Net.online.has ? Net.online.has(pid) : true);
  T.avatar = (pid, size, o) => { const p = P(pid), el = Art.avatar(p.avatar || 'fox', Object.assign({ size: size || 44, color: p.color || 0, askew: askew.has(pid), ghost: isGhost(pid) }, o || {})); el.dataset.av = pid; el.dataset.size = size || 44; return el; };
  function refreshAvatars(pid) { if (!T.el) return; $$('.avatar[data-av]', T.el).forEach(el => { if (pid && el.dataset.av !== pid) return; const p = P(el.dataset.av); el.innerHTML = Art.avatarSVG(p.avatar || 'fox', p.color || 0, { askew: askew.has(p.id) }); el.classList.toggle('ghosted', isGhost(p.id)); }); }
  T.setAskew = (pid, on) => { if (askew.has(pid) === !!on) return; on ? askew.add(pid) : askew.delete(pid); refreshAvatars(pid); };
  /** the element that stands for a player right now (board first, then the rivals row, then my dock) */
  T.anchor = pid => { const vis = e => e && e.offsetParent !== null; return [$(`.tb-stage [data-at="${pid}"]`, T.el), isMe(pid) ? T.dockLantern : null, $(`.rv[data-p="${pid}"]`, T.el), $(`.tb-stage [data-av="${pid}"]`, T.el)].find(vis) || T.stage; };

  /* ================================================================== THE FRAME */
  let hud = {}, dock = {}, bg = {}, act = {}, fuse = {}, tickTimer = 0, tickerTimer = 0, over = null;
  function mount() {
    if (T.el) unmount();
    T.v = Engine.view(Net.state, Net.me); T.st = Net.state;
    const el = T.el = h('div.tb', { 'data-phase': T.v.phase });
    bg.el = h('div.tb-bg', { 'aria-hidden': 'true' }); el.appendChild(bg.el); bg.key = null;
    const fr = h('div.tb-frame'); el.appendChild(fr);
    T.stage = h('div.tb-stage'); T.boardEl = h('div.st-board'); T.ctlEl = h('div.st-ctl'); const inner = h('div.st', null, T.boardEl, T.ctlEl); T.stage.appendChild(inner);
    /* when a small phone has more below the fold, a quiet arrow says so; tapping it scrolls */
    const more = h('button.tb-more', { 'aria-label': 'More below', html: '<i>' + Art.icon('back', 18) + '</i>', onclick: () => T.stage.scrollBy({ top: T.stage.clientHeight * .6, behavior: calm() ? 'auto' : 'smooth' }) }); T.stage.appendChild(more);
    const peek = () => { if (T.stage) more.classList.toggle('on', T.stage.clientHeight > 230 && T.stage.scrollHeight - T.stage.clientHeight - T.stage.scrollTop > 26); }; T.stage.addEventListener('scroll', peek, { passive: true }); if (window.ResizeObserver) { const ro = new ResizeObserver(peek); ro.observe(inner); ro.observe(T.stage); }
    fr.append(buildHud(), buildFuse(), T.rivalsEl = h('div.rivals'), T.stage, act.el = h('div.tb-act'), buildDock());
    over = h('div.tb-over'); el.appendChild(over); T.over = over;
    el.appendChild(T.ticker = h('button.ticker', { onclick: () => { snd('tap'); feedSheet(); }, 'aria-live': 'polite' }));
    T.stage.addEventListener('click', () => { if (T.beat && T.beat.canHurry) { T.beat.fast = true; } });
    shown = null; T.board = null; T.ctl = null; T.script = null; T.playing = false; lastSeq = 0; stepId = null; scriptSeq = -1; boardKey = null; uiKey = null; momentQ.length = 0;
    clearInterval(tickTimer); tickTimer = setInterval(tick, 100);
    Art.scene.camera(.9, 1500); Art.scene.mood('calm');
    requestAnimationFrame(() => { if (T.el === el) update(Net.state, true); });
    return el;
  }
  function unmount() {
    clearInterval(tickTimer); if (T.tok) T.tok.dead = true; closeCtl(); closeBoard(); $$('.scrim').forEach(s => s.click());
    try { Art.dusk(0); Audio.intensity(1); Art.scene.pause(false); } catch (e) {}
    T.el = null; T.script = null; T.playing = false; askew.clear();
  }
  T.mount = mount; T.unmount = unmount;

  /* ---- painted scene behind the stage */
  T.scene = (type, id, mode) => {
    const key = type ? type + '/' + id : 'none'; T.el.dataset.scene = mode || 'play';
    if (bg.key === key) return; bg.key = key;
    const url = type && type !== 'backdrop' && artUrl(type, id), solid = !!type && type !== 'backdrop';
    /* the old scene stays until the new painting is ready, so the stage never flashes empty */
    const swap = lay => { if (bg.key !== key) return; T.el.classList.toggle('solid', solid); $$('.lay', bg.el).forEach(x => { if (x !== lay) { x.classList.remove('on'); setTimeout(() => x.remove(), 1300); } }); if (lay) lay.classList.add('on'); };
    /* no painting (yet): a large quiet emblem in the scene's own colours */
    const emblem = () => { if (!solid || bg.key !== key) return swap(); const hu = HUE[type] || HUE.spell, lay = vars(h('div.lay.mot', { html: `<svg viewBox="0 0 100 100" aria-hidden="true">${Art.motif(motifOf(type, id), { a: hu[0], b: hu[1], ink: '#120e2c', glow: '#fff4d6' })}</svg>` }), { '--h1': hu[1], '--h2': hu[2] }); bg.el.appendChild(lay); requestAnimationFrame(() => swap(lay)); };
    if (!url) return emblem();
    const lay = h('div.lay'), im = h('img', { alt: '', decoding: 'async' }), late = setTimeout(() => swap(), 1500); im.onload = () => { clearTimeout(late); requestAnimationFrame(() => { swap(lay); }); }; im.onerror = () => { clearTimeout(late); lay.remove(); emblem(); }; im.src = url; lay.appendChild(im); bg.el.appendChild(lay);
  };

  /** fetch tonight's paintings quietly, three at a time, so that no card ever turns up blank */
  let warmed = null;
  function warm(v) {
    const t = v.term, tag = v.room + v.games + t.villain; if (warmed === tag) return; warmed = tag;
    const L = [['villain', t.villain]].concat(t.timetable.map(x => ['challenge', x]), v.you.spells.map(x => ['spell', x.id]), C.ingredientOrder.map(x => ['ingredient', x]), [['creature', t.creature]], Object.keys(C.potions).map(x => ['potion', x]), Object.keys(C.spells).map(x => ['spell', x])), urls = [...new Set(L.map(x => artUrl(x[0], x[1])).filter(Boolean))];
    const next = () => { const u = urls.shift(); if (!u || !T.el) return; const im = new Image(); im.decoding = 'async'; im.onload = im.onerror = () => setTimeout(next, 30); im.src = u; }; setTimeout(() => { next(); next(); next(); }, 900);
  }
  T.warm = warm;

  /* ---- HUD: villain + Dusk · where we are · the creature */
  const ring = (cls, r) => `<svg class="rg ${cls}" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="${r}" class="rg0"/><circle cx="28" cy="28" r="${r}" class="rg1" stroke-dasharray="${(2 * Math.PI * r).toFixed(1)}" transform="rotate(-90 28 28)"/></svg>`;
  const setRing = (el, r, f) => { const a = $('.rg1', el); if (a) a.style.strokeDashoffset = ((2 * Math.PI * r) * (1 - clamp(f, 0, 1))).toFixed(1); };
  function buildHud() {
    hud = {};
    hud.v = tapOn(h('button.hv', null, h('span.orb'), h('span.rgw', { html: ring('dusk', 26) }), h('b.n')), () => villainSheet());
    hud.m = tapOn(h('button.hm', null, h('span.hm-l'), h('span.hm-t'), h('span.hm-p')), () => timetableSheet());
    hud.c = tapOn(h('button.hc', null, h('span.orb'), h('span.rgw', { html: ring('bond', 26) }), h('span.pips')), () => creatureSheet());
    return h('div.hud', null, hud.v, hud.m, hud.c);
  }
  /* the fuse: a burning wick across the frame, with the seconds left hanging from it */
  function buildFuse() { fuse = { el: h('div.fuse', { role: 'timer' }, h('i.fz'), h('i.fs'), h('b.fn')) }; return fuse.el; }
  function buildDock() {
    const v = T.v, me = P(v.me);
    dock = {};
    dock.lan = Art.lantern({ color: me.color || 0, value: 0, max: 45, size: 36 }); T.dockLantern = dock.lan; dock.lan.dataset.lan = v.me;
    dock.num = h('b.dk-n', null, '0');
    dock.glow = tapOn(h('button.dk-g', { 'aria-label': 'My lantern' }, dock.lan, h('span.dk-t', null, dock.num, h('i', null, 'Glow'))), () => meSheet());
    dock.sparks = tapOn(h('button.dk-s', { 'aria-label': 'Sparks' }), () => sparkSheet());
    dock.bag = tapOn(h('button.dk-b', { 'aria-label': 'Satchel' }, h('span.dk-ic', { html: Art.icon('bag', 24) }), h('span.dk-c')), () => satchelSheet());
    dock.wh = tapOn(h('button.dk-i', { 'aria-label': 'Whisper to the table', html: Art.icon('whisper', 23) }), () => whisperPop());
    dock.log = tapOn(h('button.dk-i', { 'aria-label': 'What happened', html: Art.icon('scroll', 23) }), () => feedSheet());
    return h('div.dock', null, dock.glow, dock.sparks, dock.bag, dock.wh, dock.log);
  }

  /* what the HUD shows right now; it lags behind the view while a script plays */
  let shown = null;
  function snapshot(v) {
    const s = { glow: {}, sparks: {}, dusk: v.term ? v.term.dusk : 0, bond: v.term ? v.term.bondTotal : 0, stage: v.term ? v.term.stage : 0, keeper: v.term ? v.term.keeper : null, bright: v.term ? v.term.brightest.slice() : [] };
    for (const p of v.players) { s.glow[p.id] = p.glow || 0; s.sparks[p.id] = p.sparks || 0; } return s;
  }
  T.shown = () => shown;
  function setGlow(pid, n, animate) {
    if (!shown) return; const old = shown.glow[pid]; shown.glow[pid] = n;
    if (isMe(pid)) { dock.lan.set(n, { animate: false }); if (animate && old !== n) { Art.countUp(dock.num, old, n, 500); if (n > old) dock.lan.pulse(); } else dock.num.textContent = n; }
    else { const c = $(`.rv[data-p="${pid}"] .rv-g b`, T.el); if (c) { if (animate && old !== n) Art.countUp(c, old, n, 500); else c.textContent = n; } }
  }
  T.setGlow = setGlow;
  function syncHud(v, animate) {
    if (!v.term) return; const s = snapshot(v), first = !shown; if (first) shown = snapshot(v);
    for (const p of v.players) if (first || s.glow[p.id] !== shown.glow[p.id]) setGlow(p.id, s.glow[p.id], animate && !first);
    const od = shown.dusk, ost = shown.stage; Object.assign(shown, { sparks: s.sparks, dusk: s.dusk, bond: s.bond, stage: s.stage, keeper: s.keeper, bright: s.bright });
    paintHud(v); if (!first && od !== s.dusk) { hud.v.classList.remove('bump'); void hud.v.offsetWidth; hud.v.classList.add('bump'); T.float(hud.v, signed(s.dusk - od) + ' Dusk', s.dusk > od ? 'gloam' : 'verd', { side: true }); snd(s.dusk > od ? 'whisper' : 'chime', { vol: .6 }); }
    void ost;
  }
  function paintHud(v) {
    const t = v.term; if (!t) return; const vil = C.villains[t.villain];
    if (hud.vid !== t.villain) { hud.vid = t.villain; const o = $('.orb', hud.v); o.innerHTML = ''; o.appendChild(painted('villain', t.villain)); vars(hud.v, { '--vc': vil.color }); }
    $('.n', hud.v).textContent = shown.dusk; setRing(hud.v, 26, shown.dusk / t.duskMax); hud.v.setAttribute('aria-label', vil.name + ', Dusk ' + shown.dusk + ' of ' + t.duskMax);
    try { Art.dusk(shown.dusk, vil.color); } catch (e) {}
    const ck = t.creature + shown.stage; if (hud.cid !== ck) { hud.cid = ck; const o = $('.orb', hud.c); o.innerHTML = ''; o.appendChild(shown.stage ? painted('creature', t.creature) : eggEl(t.creature)); hud.c.dataset.stage = shown.stage; $('.pips', hud.c).innerHTML = [1, 2, 3].map(i => `<i class="${i <= shown.stage ? 'on' : ''}"></i>`).join(''); }
    const th = [0].concat(t.thresholds), s = shown.stage; setRing(hud.c, 26, s >= 3 ? 1 : (shown.bond - th[s]) / Math.max(1, th[s + 1] - th[s]));
    hud.c.setAttribute('aria-label', C.creatures[t.creature].name + ', ' + STAGES[s] + ', Bond ' + shown.bond);
    const ph = v.phase, cur = v.ch ? v.ch.id : t.timetable[Math.max(0, t.ci)];
    let l = '', ti = '';
    if (ph === 'rite') { l = 'The first bell'; ti = 'The Lantern Rite'; } else if (ph === 'draft') { l = 'The first bell'; ti = 'Pack your satchel'; } else if (ph === 'term') { l = 'This evening'; ti = 'The term ahead'; }
    else if (ph === 'challenge') { l = 'Challenge ' + (t.ci + 1) + ' of ' + t.nch; ti = nameOf('challenge', cur); } else if (ph === 'corridor') { l = v.cor && v.cor.last ? 'The last Corridor' : 'After challenge ' + (t.ci + 1); ti = v.step && v.step.type === 'workshop' ? 'The Workshop' : 'The Corridor'; }
    else if (ph === 'finale') { l = 'Toll ' + (v.fin ? Math.min(v.fin.toll, v.fin.tolls) + ' of ' + v.fin.tolls : ''); ti = 'The Long Bell'; } else { l = 'The Lantern Cup'; ti = 'The Reckoning'; }
    $('.hm-l', hud.m).textContent = l; $('.hm-t', hud.m).textContent = ti;
    const done = ph === 'challenge' ? t.ci : ph === 'corridor' ? t.ci + 1 : ph === 'finale' || ph === 'over' ? t.nch : -1;
    $('.hm-p', hud.m).innerHTML = t.timetable.map((x, i) => `<i class="${i < done ? 'did' : i === t.ci && ph === 'challenge' ? 'now' : ''}"></i>`).join('') + `<i class="fin ${ph === 'finale' ? 'now' : ''}"></i>`;
    paintDock(v); paintRivals(v);
  }
  function paintDock(v) {
    const y = v.you; if (!y) return; const sp = shown.sparks[v.me] || 0, mx = Math.max(y.caps.sparks, sp);
    const key = sp + '/' + mx; if (dock.sk !== key) { dock.sk = key; dock.sparks.innerHTML = `<span class="sps">${Array.from({ length: mx }, (_, i) => `<i class="${i < sp ? 'on' : ''}">${Art.icon('star', 15)}</i>`).join('')}</span><i class="lb">${plural(sp, 'Spark')}</i>`; dock.sparks.setAttribute('aria-label', plural(sp, 'Spark')); }
    const bk = [y.spells.length, y.potions.length, y.ings.length].join(); if (dock.bk !== bk) { const grew = dock.bk != null; dock.bk = bk; $('.dk-c', dock.bag).innerHTML = [['spell', y.spells.length, 'Spells'], ['potion', y.potions.length, 'Potions'], ['leaf', y.ings.length, 'Ingredients']].map(([i, n, l]) => `<span title="${l}">${Art.icon(i, 15)}<b>${n}</b></span>`).join(''); dock.bag.setAttribute('aria-label', `Satchel: ${plural(y.spells.length, 'spell')}, ${plural(y.potions.length, 'potion')}, ${plural(y.ings.length, 'ingredient')}`); if (grew) { dock.bag.classList.remove('bump'); void dock.bag.offsetWidth; dock.bag.classList.add('bump'); } }
    dock.glow.classList.toggle('bright', shown.bright.includes(v.me)); dock.wh.classList.toggle('off', !!y.shushed && P(v.me).whispersLeft === 0);
  }
  T.showRivals = on => { T.rivalsEl.classList.toggle('hide', !on); };
  function paintRivals(v) {
    const R = T.rivals(), key = R.map(p => p.id).join(); const el = T.rivalsEl;
    if (el.dataset.key !== key) {
      el.dataset.key = key; el.innerHTML = ''; el.dataset.n = R.length;
      for (const p of R) { const c = vars(h('button.rv', { 'data-p': p.id }, h('span.rv-a', null, T.avatar(p.id, 42), h('span.rv-sig'), h('span.rv-st')), h('span.rv-n', null, p.name), h('span.rv-g', { html: Art.icon('flame', 13) + '<b>' + (shown.glow[p.id] || 0) + '</b>' })), { '--pc': T.color(p.id).c }); tapOn(c, () => playerSheet(p.id)); el.appendChild(c); }
    }
    for (const p of R) {
      const c = $(`.rv[data-p="${p.id}"]`, el); if (!c) continue; const st = v.step, inn = st && st.who.includes(p.id);
      const s = isGhost(p.id) ? 'ghost' : isAway(p.id) ? 'away' : !inn || T.playing ? 'idle' : p.locked ? 'locked' : 'think';
      const ready = s === 'locked' && ['brief', 'term', 'talk', 'workshop'].includes(st.type);
      if (c.dataset.s !== s) { const was = c.dataset.s; c.dataset.s = s; const b = $('.rv-st', c); b.innerHTML = ''; if (s === 'locked') { b.appendChild(ready ? h('i.okk', { html: Art.icon('check', 15) }) : Art.seal({ color: T.color(p.id).d, glyph: 'spark', size: 24 })); if (was === 'think') { b.firstChild.classList.add('seal-stamp'); snd('seal', { vol: .35, pitch: 1.25 }); } } else if (s === 'think') b.innerHTML = '<i class="dots"><u></u><u></u><u></u></i>'; else if (s === 'ghost') b.innerHTML = '<i class="gh">' + Art.icon('moon', 14) + '</i>'; $('.avatar', c).classList.toggle('ghosted', s === 'ghost'); }
      const br = shown.bright.includes(p.id); if (c.classList.contains('bright') !== br) { c.classList.toggle('bright', br); const sg = $('.rv-sig', c); sg.innerHTML = br ? `<svg viewBox="0 0 100 100">${Art.motif(MOTIF.villain[v.term.villain], { a: '#d9b2ff', b: '#8b4fc4', ink: '#1a0826', glow: '#f3e4ff' })}</svg>` : ''; if (br) snd('whisper', { vol: .3 }); }
      c.classList.toggle('shush', !!p.shushed); c.setAttribute('aria-label', `${p.name}, ${shown.glow[p.id]} Glow${br ? ', the brightest' : ''}${s === 'locked' ? ', ready' : s === 'think' ? ', deciding' : ''}`);
    }
  }
  const STAGES = ['Egg', 'Young', 'Grown', 'Mighty'];
  /* the egg, in the species' colours */
  const EGG = { bramblewump: ['#8a5a34', '#ff9a4a'], lanterntoad: ['#5f7d3a', '#ffc04a'], mosshorn: ['#4c7a4a', '#c9f08a'], puddlewisp: ['#4a86b8', '#c9f4ff'], quillsquid: ['#6a4aa8', '#e2c0ff'], thunderlark: ['#54609a', '#d3b8ff'] };
  function eggEl(id) {
    const [a, b] = EGG[id] || ['#6d5bb0', '#ffd890'], g = 'eg' + Math.random().toString(36).slice(2, 7);
    return h('span.pt.egg', { html: `<svg viewBox="0 0 100 100"><defs><radialGradient id="${g}" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="${b}"/><stop offset=".38" stop-color="${a}"/><stop offset="1" stop-color="#150f30"/></radialGradient><radialGradient id="${g}h" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="${b}" stop-opacity=".55"/><stop offset="1" stop-color="${b}" stop-opacity="0"/></radialGradient></defs><rect width="100" height="100" fill="#141032"/><circle cx="50" cy="56" r="48" fill="url(#${g}h)"/>
      <path d="M12 82c10-10 66-10 76 0-6 12-70 12-76 0z" fill="#3b2a1c"/><path d="M10 82c14 6 66 6 80 0M16 78l12 8M34 76l6 12M58 77l-4 11M78 78l-10 8" stroke="#6b4c2c" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <g class="eg"><path d="M50 14c16 0 27 25 27 42S65 84 50 84 23 73 23 56s11-42 27-42z" fill="url(#${g})"/><path d="M32 60q9-8 18 0t18 0M30 46q10-7 20 0t20 0" stroke="${b}" stroke-opacity=".55" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="40" cy="33" r="2.6" fill="${b}" fill-opacity=".8"/><circle cx="58" cy="30" r="2" fill="${b}" fill-opacity=".7"/><circle cx="50" cy="71" r="2.4" fill="${b}" fill-opacity=".6"/>
      <path class="crk" d="M36 40l8 6-4 8 9 5-3 9" stroke="#fff4d6" stroke-width="2.4" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="M36 28c3-6 7-9 11-10" stroke="#fff" stroke-opacity=".5" stroke-width="3" fill="none" stroke-linecap="round"/></g></svg>` });
  }
  T.egg = eggEl;

  /* ---------------------------------------------------------------- the timer */
  let lastTick = -1;
  function tick() {
    const v = T.v, st = v && v.step; if (!T.el) return;
    if (!st || st.deadline == null || T.playing || v.paused || stepId !== st.id) { fuse.el.classList.remove('on', 'hot'); return; }
    const t = now(), tot = Math.max(1, st.deadline - st.opensAt), left = st.deadline - t, f = clamp(left / tot, 0, 1), s = Math.max(0, Math.ceil(left / 1000));
    fuse.el.classList.add('on'); vars(fuse.el, { '--f': f.toFixed(4) });
    if (fuse.s !== s) { fuse.s = s; $('.fn', fuse.el).textContent = s; }
    const mine = T.ctl && !T.ctl.locked && st.who.includes(v.me), hot = left < 5200; fuse.el.classList.toggle('hot', hot);
    if (hot && mine && s !== lastTick && s > 0) { lastTick = s; snd('tick', { vol: 1.1 + (5 - s) * .1, pitch: 1 + (5 - s) * .07 }); if (s <= 3) buzz(8); }
    /* the last half second: a choice I have made but not locked still counts. An untouched one is left to the engine,
       which picks something sensible and notes that nobody was there */
    if (mine && left < 600 && left > -300 && !T.ctl.sent && (T.ctl.touched || T.ctl.kept) && T.ctl.auto !== false && T.ctl.valid()) submit(true);
    if (T.ctl && T.ctl.onTick) T.ctl.onTick(left);
  }

  /* ---------------------------------------------------------------- sheets */
  const sheetTitle = (l, t) => h('div.sh-t', null, h('span.lbl', null, l), h('div.t-h2', null, t));
  const fact = (ic, a, b) => h('div.fact', null, icon(ic, 20), h('div', null, h('b', null, a), b ? h('span', null, b) : null));
  T.fact = fact;
  function villainSheet() {
    const t = T.v.term; if (!t) return; const x = C.villains[t.villain];
    UI.sheet(h('div.sh', null, h('div.sh-art', null, painted('villain', t.villain)), sheetTitle('The villain', x.name), h('p.t-flavour', null, x.text),
      h('div.duskbar', null, h('div.db', { html: Array.from({ length: t.duskMax }, (_, i) => `<i class="${i < shown.dusk ? 'on' : ''}"></i>`).join('') }), h('span', null, 'Dusk ' + shown.dusk + ' of ' + t.duskMax + '. It rises every night and makes the finale harder.')),
      fact('moon', x.evening, x.eveningText), fact('bell', 'Finale: ' + x.finale, x.finaleText)));
  }
  function creatureSheet() {
    const t = T.v.term; if (!t) return; const x = C.creatures[t.creature], s = shown.stage, K3 = [x.young, x.grown, x.mighty].map(giftText), next = t.thresholds[s];
    const bonds = T.v.players.filter(p => p.bond).sort((a, b) => b.bond - a.bond);
    UI.sheet(h('div.sh', null, h('div.sh-art', null, s ? painted('creature', t.creature) : eggEl(t.creature)), sheetTitle(s ? STAGES[s] + ' ' + x.name : 'The egg', s ? x.name : 'Something is stirring'), s ? h('p.t-flavour', null, x.text) : null,
      h('div.bondbar', null, vars(h('i'), { '--f': clamp(shown.bond / t.thresholds[2], 0, 1) }), t.thresholds.map((n, i) => vars(h('b' + (s > i ? '.on' : ''), null, String(n)), { '--x': n / t.thresholds[2] }))),
      h('p.t-body.center', null, s >= 3 ? 'Fully grown, and very pleased about it.' : `${shown.bond} Bond so far. ${next - shown.bond} more and it ${s ? 'grows' : 'hatches'}. It loves `, s >= 3 ? null : h('b', null, nameOf('ingredient', t.fav)), s >= 3 ? null : '.'),
      t.keeper ? h('div.keeper', null, T.avatar(t.keeper, 44), h('div', null, h('b', null, (isMe(t.keeper) ? 'You are' : P(t.keeper).name + ' is') + ' the Keeper'), h('span', null, 'Most Bond. Only the Keeper uses its gifts.'))) : null,
      K3.map((tx, i) => h('div.fact' + (s > i ? '' : '.dim'), null, icon(s > i ? 'paw' : 'lock', 20), h('div', null, h('b', null, STAGES[i + 1]), h('span', null, tx)))),
      bonds.length ? h('div.minis', null, bonds.map(p => h('span.mini', null, T.avatar(p.id, 30), h('b', null, String(p.bond))))) : null));
  }
  function timetableSheet() {
    const v = T.v, t = v.term; if (!t) return; const res = {}; (Net.state.log || []).forEach(e => { if (e.t === 'awards') res[e.n - 1] = e; });
    const over = v.phase === 'finale' || v.phase === 'over';
    UI.sheet(h('div.sh', null, sheetTitle('This evening', 'The timetable'), t.modifier ? fact('star', nameOf('modifier', t.modifier), C.modifiers[t.modifier].text) : null,
      h('div.tt', null, t.timetable.map((id, i) => { const r = res[i], mine = r && r.rows.find(x => x.p === v.me), top = r && r.rows.filter(x => x.pos === 1), st = r ? 'did' : i === t.ci && v.phase === 'challenge' ? 'now' : '';
        return h('div.tt-r.' + (st || 'next'), null, h('span.tt-a', null, painted('challenge', id)), h('div', null, h('b', null, nameOf('challenge', id)), h('span', null, r ? (top.length ? join(top.map(x => T.name(x.p))) + ' first' + (mine && mine.pos > 1 ? ' · you came ' + ord(mine.pos) : '') : '') : st === 'now' ? 'Being played now' : C.families[C.challenges[id].family])), mine ? h('span.tt-g', null, '+' + (mine.glow + (mine.bounty || 0))) : null); }),
        h('div.tt-r' + (over ? '.now' : '.next'), null, h('span.tt-a', null, painted('villain', t.villain)), h('div', null, h('b', null, 'The Long Bell'), h('span', null, 'Everyone against ' + C.villains[t.villain].name)))),
      h('div.row.center', { style: { marginTop: '6px' } }, h('button.btn.small.glass', { onclick: () => { UI.howTo(); } }, 'How to play'), h('button.btn.small.glass', { onclick: () => UI.settings() }, 'Settings'), v.host === v.me && v.phase !== 'over' ? h('button.btn.small.glass', { onclick: () => { $$('.scrim').forEach(s => s.click()); Net.send('pause', { on: !T.v.paused }); } }, T.v.paused ? 'Resume' : 'Pause') : null)));
  }
  const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th');
  T.ord = ord;
  const SRC = { awards: 'Challenges', market: 'Moonbeams', bounty: 'Bounties', doors: 'Doors', passages: 'Secret passages', potions: 'Potions', lots: 'Lots', spells: 'Spells', creature: 'The creature', keeper: 'Keeper’s Pride', ambition: 'Ambition', valor: 'Valour', shards: 'Bell Shards', lastLight: 'Last Light', unspent: 'Resolve' };
  T.SRC = SRC;
  function meSheet() {
    const v = T.v, y = v.you; if (!y) return; const a = y.ambition, hs = y.house && C.houses[y.house];
    UI.sheet(h('div.sh', null, h('div.row.center', { style: { gap: '16px' } }, Art.lantern({ color: P(v.me).color, value: shown.glow[v.me], max: 45, size: 74 }), h('div', null, h('div.t-h2', null, P(v.me).name), h('div.t-body', null, plural(shown.glow[v.me], 'Glow', 'Glow') + (shown.bright.includes(v.me) ? ', the brightest' : '')))),
      a ? h('div.amb', null, h('span.lbl', null, 'My Ambition, secret'), h('b', null, nameOf('ambition', a.id)), h('span', null, C.ambitions[a.id].text), h('div.ambp', null, Array.from({ length: Math.min(12, a.need) }, (_, i) => h('i' + (i < (a.need > 12 ? Math.floor(a.have / a.need * 12) : a.have) ? '.on' : ''))), h('em', null, a.failed ? 'out of reach' : Math.min(a.have, a.need) + ' of ' + a.need))) : null,
      hs ? h('div.fact', null, h('span.hs', null, houseEl(y.house, 40)), h('div', null, h('b', null, hs.powerName + (y.crest > 0 ? '' : ', used')), h('span', null, HOUSE_SHORT[y.house] || hs.text))) : null,
      Object.keys(y.by).some(x => y.by[x]) ? h('div.srcs', null, Object.keys(y.by).filter(x => y.by[x]).map(x => h('div', null, h('span', null, SRC[x] || x), h('b', null, signed(y.by[x]))))) : h('p.t-body.center', null, 'Glow wins the Cup. Challenges, doors and dares all pay in Glow.'),
      h('div.row.center', null, h('button.btn.small.glass', { onclick: () => UI.settings() }, 'Settings'))));
  }
  function houseEl(id, size) { const url = artUrl('house', id); const cs = Math.round(size * .74); if (!url) return Art.crest(id, { size: cs }); const im = h('img.hs-i', { alt: nameOf('house', id), width: size, height: size }); im.onerror = () => im.replaceWith(Art.crest(id, { size: cs })); im.src = url; return im; }
  T.house = houseEl;
  function sparkSheet() { const n = shown.sparks[T.v.me] || 0; UI.sheet(h('div.sh', null, sheetTitle('Sparks', plural(n, 'Spark')), h('p.t-body.center', null, 'After a roll, spend a Spark to reroll one of your dice. You can hold ' + T.v.you.caps.sparks + '.'))); }
  function satchelSheet() {
    const y = T.v.you; if (!y) return;
    const body = h('div.sh', null, sheetTitle('My satchel', 'Spells and stores'),
      h('span.lbl', null, 'Spellbook, ' + y.spells.length + ' of ' + y.caps.book), y.spells.length ? h('div.plates', null, y.spells.map(s => T.plate({ art: ['spell', s.id], title: nameOf('spell', s.id), text: spellText(s), tag: TIMING[C.spells[s.id].timing], gold: s.gold }))) : h('p.t-body', null, 'Empty. The Library has shelves full.'),
      h('span.lbl', null, 'Potions, ' + y.potions.length + ' of ' + y.caps.potions), y.potions.length ? h('div.plates', null, y.potions.map(p => T.plate({ art: ['potion', p.id], title: nameOf('potion', p.id), text: T.magic('potion', p.id), tag: TIMING[C.potions[p.id].timing] }))) : h('p.t-body', null, 'None yet. Brew them in the Workshop.'),
      h('span.lbl', null, 'Ingredients, ' + y.ings.length + ' of ' + y.caps.satchel), y.ings.length ? h('div.ingrow', null, C.ingredientOrder.filter(i => y.ings.includes(i)).map(i => h('span.ingc', null, T.token('ingredient', i, 54), h('b', null, '×' + y.ings.filter(x => x === i).length), h('span', null, nameOf('ingredient', i))))) : h('p.t-body', null, 'Nothing gathered yet.'));
    UI.sheet(body);
  }
  function playerSheet(pid) {
    const p = P(pid), hs = p.house && C.houses[p.house];
    UI.sheet(h('div.sh', null, h('div.row.center', { style: { gap: '14px' } }, T.avatar(pid, 72), h('div', null, h('div.t-h2', null, p.name), h('div.t-body', null, (shown.glow[pid] || 0) + ' Glow' + (shown.bright.includes(pid) ? ', the brightest' : '')), isGhost(pid) ? h('div.t-small', null, 'Away: a friendly ghost plays for them.') : null)),
      h('div.stats', null, [['star', p.sparks || 0, 'Sparks'], ['spell', p.spells ? p.spells.n : 0, 'Spells'], ['potion', p.pots || 0, 'Potions'], ['leaf', p.ings || 0, 'Herbs'], ['paw', p.bond || 0, 'Bond']].map(([i, n, l]) => h('div', null, icon(i, 18), h('b', null, String(n)), h('span', null, l)))),
      hs ? h('div.fact', null, h('span.hs', null, houseEl(p.house, 40)), h('div', null, h('b', null, hs.name + ', ' + hs.powerName + (p.crest > 0 ? '' : ' (used)')), h('span', null, HOUSE_SHORT[p.house] || hs.text))) : null,
      p.spells && p.spells.list.some(s => s.id) ? h('div.stack', null, h('span.lbl', null, 'Spells you have seen'), h('div.plates', null, p.spells.list.filter(s => s.id).map(s => T.plate({ art: ['spell', s.id], title: nameOf('spell', s.id), text: spellText(s), gold: s.gold })))) : null));
  }
  const FEED_ICON = { surge: 'star', fizzle: 'dice', hex: 'eye', cast: 'spell', brew: 'potion', gild: 'crown', feed: 'paw', creature: 'paw', keeper: 'paw', dusk: 'moon', doors: 'door', awards: 'trophy', shush: 'hush', whisper: 'whisper', challenge: 'flame', timeout: 'clock', strike: 'bell', 'spark-reroll': 'star' };
  const FEED_HIDE = new Set(['loot-offer', 'tweak-skip', 'ws-ready', 'react', 'market-bids', 'rune-claims', 'moon-roll', 'corridor', 'reveal', 'roll', 'toll', 'wager-show']);
  /* the results in one friendly line; everything else in the engine's own words */
  const feedText = e => { const d = e.data || {}; if (e.t === 'awards' && d.rows) return C.challenges[d.id].name + ': ' + d.rows.slice().sort((a, b) => a.pos - b.pos).map(r => T.name(r.p) + ' ' + ord(r.pos) + ', +' + r.glow).join(' · '); return e.text.replace(' — forfeit: ', '. Forfeit: ').replace(/\.\.$/, '.'); };
  function feedSheet() {
    T.ticker.classList.remove('on');
    const L = Engine.log(Net.state, T.v.me).filter(e => !FEED_HIDE.has(e.t) && e.text && e.text !== e.t && !(T.playing && e.seq >= T.playing)).slice(-60).reverse();
    UI.sheet(h('div.sh', null, sheetTitle('The evening so far', 'What happened'), h('div.feed', null, L.map(e => h('div.fd' + (e.private ? '.priv' : '') + (e.t === 'challenge' || e.t === 'finale' ? '.head' : ''), null, icon(e.private ? 'eye' : FEED_ICON[e.t] || 'sparkle', 18), h('span', null, feedText(e)))))));
  }
  /* the engine sends whispers as little codes; on screen they are words with a voice: [text, hue, sound, pitch] */
  const WHISP = { '👍': ['Well cast!', 145, 'success', 1.1], '👎': ['Boo!', 350, 'ooh', .75], '😂': ['Ha ha!', 45, 'aah', 1.35], '😱': ['Eek!', 280, 'ooh', 1.5], '🤫': ['Shhh…', 235, 'whisper', 1], '🔥': ['On fire!', 22, 'ignite', 1], '❤️': ['Love it', 335, 'aah', 1], '🤔': ['Hmm…', 205, 'ooh', .85], '👀': ['I see you', 185, 'whisper', 1.3], '🙏': ['Mercy!', 260, 'ooh', 1.1], '😈': ['Revenge!', 0, 'sting', 1], '✨': ['Magic!', 60, 'chime', 1.2] };
  function whisperPop() {
    const v = T.v, y = v.you; $$('.whp').forEach(x => x.remove());
const pop = h('div.whp', { role: 'dialog', 'aria-label': 'Whispers' }, C.whispers.map(e => { const w = WHISP[e] || [e, 40]; return vars(h('button.wsk', { onclick: ev => { ev.stopPropagation(); buzz(8); snd('whisper', { vol: .35 }); Net.send('whisper', { emoji: e }); pop.remove(); } }, w[0]), { '--h': w[1] }); }));
    if (y && y.shushed) pop.prepend(h('span.whp-n', null, P(v.me).whispersLeft + ' left while you are Shushed'));
    T.el.appendChild(pop); setTimeout(() => document.addEventListener('pointerdown', function f(ev) { if (!pop.contains(ev.target)) { pop.remove(); } document.removeEventListener('pointerdown', f); }, { once: true }), 30);
  }
  function bubble(pid, emoji) {
    const w = WHISP[emoji] || [emoji, 40]; if (!isMe(pid)) snd(w[2] || 'whisper', { vol: .4, pitch: w[3] || 1 });
    const a = isMe(pid) ? dock.lan : $(`.rv[data-p="${pid}"]`, T.el); const t = (a && a.offsetParent !== null) ? a : T.anchor(pid), b = t.getBoundingClientRect(), r = T.el.getBoundingClientRect();
    const el = vars(h('span.wb', { role: 'status', 'aria-label': T.name(pid) + ': ' + w[0] }, w[0]), { '--pc': T.color(pid).c, '--h': w[1] }); el.style.left = clamp(b.left - r.left + b.width / 2, 16 + w[0].length * 6, r.width - 16 - w[0].length * 6) + 'px'; el.style.top = clamp(b.top - r.top + (isMe(pid) ? -30 : b.height * .5), 60, r.height - 40) + 'px'; T.el.appendChild(el); setTimeout(() => el.remove(), 2600);
  }
  function tickerSay(text, ic, ms) { clearTimeout(tickerTimer); T.ticker.innerHTML = ''; T.ticker.append(icon(ic || 'sparkle', 16), h('span', null, text)); T.ticker.classList.toggle('long', text.length > 58); T.ticker.classList.add('on'); tickerTimer = setTimeout(() => T.ticker.classList.remove('on'), ms || 3400); }
  T.tickerSay = tickerSay;
