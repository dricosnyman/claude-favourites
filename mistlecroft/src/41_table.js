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
  window.addEventListener('unhandledrejection', e => { if (e.reason === CANCEL) e.preventDefault(); });   // side animations of a beat that was cut short: expected, not an error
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
  T.painted = painted; T.artUrl = artUrl; T.motifOf = motifOf;
  /** round painted token with a gold rim */
  T.token = (type, id, size, o) => { const t = vars(h('span.tk' + (o && o.gold ? '.gold' : ''), { title: nameOf(type, id) }), { '--ts': (size || 40) + 'px' }); t.appendChild(painted(type, id)); return t; };

  const META = {
    duel: { pitch: ['Split your two dice: one to Strike, one to Guard.', 'Beat a rival’s Guard to score. Stop a Strike, and the points are yours.'], caption: 'Strike high or guard high? Everyone can see your dice.' },
    spire: { pitch: ['Three laps round the towers: Glide, Dive or Slipstream.', 'Diving is fast, but every 1 drags you back.'], caption: 'Diving is fast. It is also how people hit weathervanes.', opts: { glide: ['Glide', '2 dice, and a steady +2.'], dive: ['Dive', '3 dice. Every 1 costs you 3.'], slip: ['Slipstream', '1 die, plus half the move of the fastest flyer who did not Slipstream.'] } },
    pantry: { pitch: ['Fill your bag while the cook-golem snores.', 'Slip out in time, or drop everything when it wakes.'], caption: 'Every snore brings it closer to waking.', opts: { stay: ['Stay', 'Grab another shelf. If it wakes, you drop the lot.'], slip: ['Slip out', 'Leave now with everything in your bag.'] } },
    wager: { pitch: ['Three hidden dice each; you show the table just one.', 'Guess how many fives and sixes lie under every hand.'], caption: 'Believe the dice on show. Not the faces behind them.' },
    market: { pitch: ['Split your Moonbeams between tonight’s Lots, in secret.', 'The highest bid wins each Lot. Every two Moonbeams you keep become a Glow, rounded up.'], caption: 'Bid big on one, or snatch the bargain nobody else wants?' },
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
  const once = () => (T.v && T.v.term && T.v.term.modifier === 'founders' ? 'twice a game (Founders’ Day)' : 'once a game');   // house powers
  const HOUSE_SHORT = { emberwick: 'Once a game, after a roll in a challenge, turn one of your dice into a 6. Not in the Long Bell.', fernhollow: 'Once a game, brew any potion from any two herbs.', tidewell: 'Once a game, after the reveal, change your Duel target, your mirror or your rune.', stormcrest: 'Once a game, take a shared prize from a second door as well.' };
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
    steadyhand: () => 'Reroll any of your dice.', brightflask: p => '+' + p.n + ' to one of your rolls.', glowdrop: p => 'Gain ' + p.n + ' Glow.', owlsight: () => T.v && T.v.phase === 'finale' ? 'See how many dice one rival has sealed, then change yours.' : 'See every sealed choice, then change yours.',
    mirrorshade: () => 'Name a rival. Finish below them, and you score what they score.', hushwater: () => T.v && T.v.phase === 'finale' ? 'A rival cannot cast after the roll this toll.' : 'Shush a rival. They cannot cast after a roll.', thornwater: p => '−' + p.n + ' to a rival’s roll.'
  };
  T.magic = (type, id, gold) => { const d = (type === 'potion' ? C.potions : C.spells)[id] || {}, p = type === 'potion' ? d.p : gold ? d.gold : d.base; try { if (MAGIC[id] && p) return MAGIC[id](p); } catch (e) {} return gold && d.goldText || d.text || ''; };
  const spellText = s => T.magic('spell', s.id, s.gold);
  T.spellText = spellText;

  /* ---------------------------------------------------------------- players */
  /** the view, with a small number after the second identical name ("Ben", "Ben 2"). Only this phone's copy changes. */
  function viewOf(state) {
    const v = Engine.view(state, Net.me); if (!v || !v.players) return v; const seen = {};
    v.players = v.players.map(p => { const key = String(p.name || '').trim().toLowerCase(), n = seen[key] = (seen[key] || 0) + 1; return n > 1 ? Object.assign({}, p, { name: p.name + ' ' + n, plain: p.name, dup: n }) : p; }); return v;
  }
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
    T.v = viewOf(Net.state); T.st = Net.state;
    const el = T.el = h('div.tb', { 'data-phase': T.v.phase });
    bg.el = h('div.tb-bg', { 'aria-hidden': 'true' }); el.appendChild(bg.el); bg.key = null;
    const fr = h('div.tb-frame'); el.appendChild(fr);
    T.stage = h('div.tb-stage'); T.boardEl = h('div.st-board'); T.ctlEl = h('div.st-ctl'); const inner = h('div.st', null, T.boardEl, T.ctlEl); T.stage.appendChild(inner);
    /* when a small phone has more below the fold, a small round arrow at the right edge says so (never over centred text); tapping it scrolls */
    const more = h('button.tb-more', { 'aria-label': 'More below', html: '<i>' + Art.icon('back', 18) + '</i>', onclick: () => T.stage.scrollBy({ top: T.stage.clientHeight * .6, behavior: calm() ? 'auto' : 'smooth' }) }); T.stage.appendChild(more);
    const peek = () => { if (T.stage) more.classList.toggle('on', T.stage.clientHeight > 230 && T.stage.scrollHeight - T.stage.clientHeight - T.stage.scrollTop > 12); }; T.peekMore = peek; T.stage.addEventListener('scroll', peek, { passive: true }); T.stage.addEventListener('animationend', peek); if (window.ResizeObserver) { const ro = new ResizeObserver(peek); ro.observe(inner); ro.observe(T.stage); }
    fr.append(buildHud(), buildFuse(), T.rivalsEl = h('div.rivals'), T.stage, act.el = h('div.tb-act'), buildDock());
    over = h('div.tb-over'); el.appendChild(over); T.over = over;
    el.appendChild(T.ticker = h('button.ticker', { onclick: () => { snd('tap'); feedSheet(); }, 'aria-live': 'polite' }));
    T.stage.addEventListener('click', () => { if (T.beat && T.beat.canHurry) { T.beat.fast = true; } });
    shown = null; T.board = null; T.ctl = null; T.script = null; T.playing = false; lastSeq = 0; stepId = null; scriptSeq = -1; boardKey = null; uiKey = null; momentQ.length = 0; held.length = 0;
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
    const hold = v.phase === 'over' && PHS.over && PHS.over.holdsGlow;   // the ending counts the lanterns itself (T.setGlow)
    for (const p of v.players) if (first || (!hold && s.glow[p.id] !== shown.glow[p.id])) setGlow(p.id, s.glow[p.id], animate && !first);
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
      for (const p of R) { const c = vars(h('button.rv', { 'data-p': p.id }, h('span.rv-a', null, T.avatar(p.id, 42), h('span.rv-sig'), h('span.rv-st')), p.dup ? h('span.rv-n.dup', null, h('span', null, p.plain), h('i', null, String(p.dup))) : h('span.rv-n', null, p.name), h('span.rv-g', { html: Art.icon('flame', 13) + '<b>' + (shown.glow[p.id] || 0) + '</b>' })), { '--pc': T.color(p.id).c }); tapOn(c, () => playerSheet(p.id)); el.appendChild(c); }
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
    if (!st || st.deadline == null || Net.practice || T.playing || v.paused || stepId !== st.id) { fuse.el.classList.remove('on', 'hot'); return; }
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
      h('div.duskbar', null, h('div.db', { html: Array.from({ length: t.duskMax }, (_, i) => `<i class="${i < shown.dusk ? 'on' : ''}"></i>`).join('') }), h('span', null, 'Dusk ' + shown.dusk + ' of ' + t.duskMax + '. It rises by 2 after every challenge and makes the finale harder.')),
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
      h('div.row.center.wrap', { style: { marginTop: '6px' } }, h('button.btn.small.glass', { onclick: () => { UI.howTo(); } }, 'How to play'), h('button.btn.small.glass', { onclick: () => UI.guide.open(v.phase === 'challenge' ? t.timetable[t.ci] : null) }, 'Mini-games'), h('button.btn.small.glass', { onclick: () => UI.settings() }, 'Settings'), v.host === v.me && v.phase !== 'over' ? h('button.btn.small.glass', { onclick: () => { $$('.scrim').forEach(s => s.click()); Net.send('pause', { on: !T.v.paused }); } }, T.v.paused ? 'Resume' : 'Pause') : null)));
  }
  const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] || 'th');
  T.ord = ord;
  const SRC = { awards: 'Challenges', market: 'Moonbeams', bounty: 'Bounties', doors: 'Doors', passages: 'Secret passages', potions: 'Potions', lots: 'Lots', spells: 'Spells', creature: 'The creature', keeper: 'Keeper’s Pride', ambition: 'Ambition', valor: 'Valour', shards: 'Bell Shards', lastLight: 'Last Light', unspent: 'Resolve' };
  T.SRC = SRC;
  function meSheet() {
    const v = T.v, y = v.you; if (!y) return; const a = y.ambition, hs = y.house && C.houses[y.house];
    UI.sheet(h('div.sh', null, h('div.row.center', { style: { gap: '16px' } }, Art.lantern({ color: P(v.me).color, value: shown.glow[v.me], max: 45, size: 74 }), h('div', null, h('div.t-h2', null, P(v.me).name), h('div.t-body', null, plural(shown.glow[v.me], 'Glow', 'Glow') + (shown.bright.includes(v.me) ? ', the brightest' : '')))),
      a ? h('div.amb', null, h('span.lbl', null, 'My Ambition, secret'), h('b', null, nameOf('ambition', a.id)), h('span', null, a.text || C.ambitions[a.id].text), h('div.ambp', null, Array.from({ length: Math.min(12, a.need) }, (_, i) => h('i' + (i < (a.need > 12 ? Math.floor(a.have / a.need * 12) : a.have) ? '.on' : ''))), h('em', null, a.failed ? 'out of reach' : Math.min(a.have, a.need) + ' of ' + a.need))) : null,
      hs ? h('div.fact', null, h('span.hs', null, houseEl(y.house, 40)), h('div', null, h('b', null, hs.powerName + (y.crest > 0 ? '' : ', used')), h('span', null, HOUSE_SHORT[y.house] || hs.text))) : null,
      Object.keys(y.by).some(x => y.by[x]) ? h('div.srcs', null, Object.keys(y.by).filter(x => y.by[x]).map(x => h('div', null, h('span', null, SRC[x] || x), h('b', null, signed(y.by[x]))))) : h('p.t-body.center', null, 'Glow wins the Cup. Challenges, doors and Ambitions all pay in Glow.'),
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
  /* news that would give away what a script is about to show waits here until the script has played (see report and settle) */
  const held = []; let heldT = 0;
  const newsSay = (...a) => { if (T.pendingScript) held.push(a); else tickerSay(...a); };
  function tellHeld() { if (heldT || !T.el || T.playing || !held.length) return; tickerSay(...held.shift()); heldT = setTimeout(() => { heldT = 0; tellHeld(); }, 2600); }

  /* ================================================================== COMPONENTS */
  /** A painted option card. {art:[type,id]|Element, title, text, tag, gold, on, disabled, onTap, end:Element, cls} */
  T.plate = o => {
    const a = o.art ? (Array.isArray(o.art) ? painted(o.art[0], o.art[1]) : o.art) : null;
    const el = h((o.onTap ? 'button' : 'div') + '.pl' + (o.gold ? '.gold' : '') + (o.on ? '.on' : '') + (a ? '' : '.noart') + (o.cls ? '.' + o.cls : ''), { disabled: o.disabled || null, 'aria-pressed': o.onTap ? String(!!o.on) : null },
      a ? h('span.pl-a', null, a) : null, h('span.pl-b', null, h('span.pl-t', null, o.title, o.gold ? h('i.gt', null, 'Gold') : null), o.text ? h('span.pl-x', null, o.text) : null, o.tag ? h('span.pl-g', null, o.tag) : null), o.end ? h('span.pl-e', null, o.end) : null, o.onTap ? h('span.pl-k', { html: Art.icon('check', 18) }) : null);
    if (o.onTap) tapOn(el, () => o.onTap(el)); el.setOn = on => { el.classList.toggle('on', !!on); el.setAttribute('aria-pressed', String(!!on)); }; return el;
  };
  /** A resting 3D die. {size, pid | color, type, yaw} */
  T.die = (face, o) => { o = o || {}; const el = Art.die(face, { type: o.type || 'd6', color: o.color || (o.type === 'd12' ? 'moon' : T.dieColor(o.pid)), size: o.size || 56, yaw: o.yaw == null ? .12 : o.yaw }); el.classList.add('die'); return el; };
  /** Dice tumble and settle on die elements: T.roll([{el, face, main}]) → Promise */
  T.roll = async (slots, o) => { if (T.gliding) await T.gliding; const main = slots.some(s => s.main); snd('shake', { vol: main ? .9 : .5 }); if (main) buzz(H.roll); return Art.tumble(slots, o); };

  /** A number picker with a big value. {min, max, value, onChange, format, unit, ends:[left,right]} */
  T.stepper = o => {
    let v = clamp(o.value == null ? o.min : o.value, o.min, o.max); const fmt = o.format || String;
    const num = h('b.sp-n', null, fmt(v)), unit = h('span.sp-u'), rng = h('input.slider.sp-r', { type: 'range', min: o.min, max: o.max, step: 1, value: v, 'aria-label': o.label || 'Amount' });
    const set = (n, quiet) => { n = clamp(n, o.min, o.max); if (n === v && !quiet) { return; } const up = n > v; v = n; rng.value = v; vars(rng, { '--v': (o.max > o.min ? (v - o.min) / (o.max - o.min) * 100 : 100) + '%' }); num.textContent = fmt(v); unit.textContent = typeof o.unit === 'function' ? o.unit(v) : o.unit || ''; dn.disabled = v <= o.min; up_.disabled = v >= o.max; if (!quiet) { snd('tick', { vol: .8, pitch: 1 + (v - o.min) / Math.max(1, o.max - o.min) * .8 }); buzz(5); anim(num, [{ transform: `translateY(${up ? 10 : -10}px) scale(.9)`, opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 220 }); if (o.onChange) o.onChange(v); } };
    const dn = h('button.sp-b', { 'aria-label': 'Less', html: Art.icon('minus', 26), onclick: () => set(v - 1) }), up_ = h('button.sp-b', { 'aria-label': 'More', html: Art.icon('plus', 26), onclick: () => set(v + 1) });
    rng.addEventListener('input', () => set(+rng.value));
    const el = h('div.sp', null, h('div.sp-m', null, dn, h('div.sp-c', null, num, unit), up_), o.max - o.min > 1 ? h('div.sp-t', null, rng, o.ends ? h('div.sp-e', null, h('span', null, o.ends[0]), h('span', null, o.ends[1])) : null) : null);
    el.set = n => set(n, true); el.value = () => v; set(v, true); return el;
  };
  /** Share a total between two ends. {total, value (left share), left:{label,icon}, right:{label,icon}, onChange} */
  T.split = o => {
    let v = o.value == null ? Math.round(o.total / 2) : o.value; const a = h('b'), b = h('b'), rng = h('input.slider', { type: 'range', min: 0, max: o.total, step: 1, value: v, 'aria-label': o.left.label + ' or ' + o.right.label });
    const paint = () => { a.textContent = v; b.textContent = o.total - v; vars(rng, { '--v': (v / o.total * 100) + '%' }); };
    rng.addEventListener('input', () => { v = +rng.value; paint(); snd('tick', { vol: .7 }); buzz(5); if (o.onChange) o.onChange(v); });
    paint(); return h('div.spl', null, h('div.spl-s.a', null, icon(o.left.icon || 'beam', 22), a, h('span', null, o.left.label)), rng, h('div.spl-s.b', null, icon(o.right.icon || 'ward', 22), b, h('span', null, o.right.label)));
  };
  /** Choose one or more players. {ids, value: id|[ids], max, extra(pid) → Element|text, onPick(value), size} */
  T.targets = o => {
    const multi = (o.max || 1) > 1; let val = multi ? [].concat(o.value || []) : [].concat(o.value || null)[0]; const el = h('div.tgs', { 'data-n': o.ids.length }), B = {};
    const paint = () => { for (const id of o.ids) { const on = multi ? val.includes(id) : val === id; B[id].classList.toggle('on', on); B[id].setAttribute('aria-pressed', String(on)); } };
    for (const id of o.ids) { const x = o.extra ? o.extra(id) : null; B[id] = vars(tapOn(h('button.tg', { 'data-at': id }, T.avatar(id, o.size || 52), h('span.tg-n', null, P(id).name), x ? h('span.tg-x', null, x) : null, h('span.tg-k', { html: Art.icon('check', 15) })), () => { if (multi) { val = val.includes(id) ? val.filter(x => x !== id) : val.concat([id]).slice(-o.max); } else val = id; paint(); o.onPick(val); }), { '--pc': T.color(id).c }); el.appendChild(B[id]); }
    paint(); el.set = x => { val = x; paint(); }; return el;
  };
  /** Pick ingredients into slots. {from:[ids I may use, duplicates allowed] or null for any, n, exact, different, value:[ids], onChange(list), mark:id} */
  T.ings = o => {
    let val = (o.value || []).slice(); const el = h('div.igs'), slots = h('div.igs-s'), src = h('div.igs-f'); el.append(slots, src);
    const left = id => o.from ? o.from.filter(x => x === id).length - val.filter(x => x === id).length : 9;
    const paint = () => {
      slots.innerHTML = ''; if (o.slots !== false) for (let i = 0; i < o.n; i++) { const id = val[i]; slots.appendChild(id ? tapOn(h('button.igs-o', { 'aria-label': 'Remove ' + nameOf('ingredient', id) }, T.token('ingredient', id, 50)), () => { val.splice(i, 1); paint(); o.onChange(val.slice()); }) : h('span.igs-o.empty')); }
      src.innerHTML = ''; for (const id of C.ingredientOrder) { if (o.from && !o.from.includes(id)) continue; const n = left(id), used = val.filter(x => x === id).length, off = n <= 0 || (val.length >= o.n) || (o.different && used);
        src.appendChild(tapOn(h('button.igc' + (used ? '.used' : '') + (o.mark === id ? '.fav' : ''), { disabled: off ? (used && o.slots === false ? null : true) : null }, T.token('ingredient', id, 50), o.from ? h('b', null, '×' + (o.slots === false ? o.from.filter(x => x === id).length : Math.max(0, n))) : null, h('span', null, nameOf('ingredient', id)), used && o.slots === false ? h('em', null, String(used)) : null), () => { if (off && used) { val = val.filter(x => x !== id); } else val.push(id); snd('plop', { vol: .5 }); paint(); o.onChange(val.slice()); })); }
    };
    paint(); el.set = x => { val = x.slice(); paint(); }; el.value = () => val.slice(); return el;
  };

  /* ---- the magic tray: castable spells, potions and powers with their parameters */
  const castKey = x => x.src + ':' + (x.uid || x.power || 'crest');
  const textOf = x => x.src === 'spell' || x.src === 'potion' ? T.magic(x.src, x.id, x.gold) : x.src === 'crest' ? 'Turn one of your dice into a 6.' : x.text;
  const castArt = x => x.src === 'spell' ? ['spell', x.id] : x.src === 'potion' ? ['potion', x.id] : x.src === 'creature' ? ['creature', T.v.term.creature] : ['house', 'emberwick'];
  const leadOf = ids => ids.slice().sort((a, b) => (P(b).glow || 0) - (P(a).glow || 0))[0];
  function defaultParam(x, p, S) {
    switch (p.type) {
      case 'player': return leadOf(p.options); case 'players': return [leadOf(p.options)];
      case 'dice': { const d = p.dice.filter(q => q.v != null).slice().sort((a, b) => a.v - b.v); const low = d.filter(q => q.v <= (q.sides || 6) / 2); return (low.length ? low : d.slice(0, 1)).slice(0, p.max).map(q => q.ref); }
      case 'faces': return p.dice.slice().sort((a, b) => (a.v || 0) - (b.v || 0)).slice(0, 1).map(q => ({ ref: q.ref, face: p.face || q.sides || 6 }));
      case 'die': if (p.dice) return (p.dice.slice().sort((a, b) => (a.v || 0) - (b.v || 0))[0] || { ref: 'd0' }).ref; { const m = (T.v.ch && T.v.ch.vals || {})[T.v.me]; return m && m[1] > m[0] ? 'd1' : 'd0'; }
      case 'their-die': { const t = S.target, m = (T.v.ch && T.v.ch.vals || {})[t]; return m && m[1] > m[0] ? 'd1' : 'd0'; }
      case 'number': return p.max; case 'ingredients': return []; case 'nudges': return [];
    }
    return null;
  }
  const paramOk = (p, val) => p.type === 'players' || p.type === 'dice' ? Array.isArray(val) && val.length > 0 && val.length <= p.max : p.type === 'faces' ? val && val.length > 0 : p.type === 'ingredients' ? val && val.length === p.n : p.type === 'nudges' ? !!val : val != null;
  const ASK = { player: 'At whom?', players: 'Whom do you watch?', dice: 'Which dice?', faces: 'Turn a die to…', die: 'Which die?', 'their-die': 'Which of their dice?', number: 'How much?', ingredients: 'Which ingredient?', nudges: 'Which way?' };
  /** c.casts → {el, value(), any(), spells()}; the selection lives in T.sel.casts */
  T.tray = (c, o) => {
    o = o || {}; const S = T.sel; S.casts = S.casts || []; const list = c.casts || []; if (!list.length && !c.undertow) return null;
    const pp = T.v.ch && T.v.ch.mine && T.v.ch.mine.pp, limit = pp ? Math.max(0, pp.limit - pp.cast) : 9; S.casts = S.casts.filter(q => list.some(x => castKey(x) === q.k));
    const el = h('div.tray'), row = h('div.tray-r'), ed = h('div.tray-p'); el.append(ed, row); let open = null;
    const of = x => S.casts.find(q => q.k === castKey(x));
    const payload = (x, q) => Object.assign({ src: x.src }, x.uid ? { uid: x.uid } : null, x.power ? { power: x.power } : null, q.p);
    const complete = (x, q) => x.params.every(p => paramOk(p, q.p[p.key]));
    function toggle(x) {
      const q = of(x); if (q) { if (open === x || !x.params.length) { S.casts = S.casts.filter(z => z !== q); open = null; snd('miss', { vol: .3 }); } else open = x; }
      else { if (x.src === 'spell') { const sp = S.casts.filter(z => z.k.startsWith('spell:')); if (sp.length >= limit) S.casts = S.casts.filter(z => z !== sp[0]); } const n = { k: castKey(x), p: {} }; x.params.forEach(p => { n.p[p.key] = defaultParam(x, p, n.p); }); S.casts.push(n); open = x.params.length ? x : null; if (!open && x.text) T.say(x.name + ': ' + textOf(x)); snd('cast', { vol: .35, pitch: 1.1 }); }
      paint(); T.changed();
    }
    function paint() {
      const sx = row.scrollLeft; requestAnimationFrame(() => { row.scrollLeft = sx; }); row.innerHTML = ''; ed.innerHTML = '';
      if (c.undertow) row.appendChild(tapOn(h('button.mg' + (S.undertow ? '.on' : ''), { 'aria-pressed': String(!!S.undertow) }, h('span.mg-a', null, houseEl('tidewell', 40)), h('span.mg-t', null, h('b', null, 'Undertow'), h('i', null, S.undertow ? 'Change after the reveal' : 'Tidewell, ' + once()))), () => { S.undertow = !S.undertow; paint(); T.changed(); }));
      for (const x of list) { const q = of(x), on = !!q; row.appendChild(tapOn(h('button.mg' + (on ? '.on' : '') + (x.gold ? '.gold' : '') + (on && !complete(x, q) ? '.todo' : ''), { 'aria-pressed': String(on) }, h('span.mg-a', null, painted(...castArt(x))), h('span.mg-t', null, h('b', null, x.name), h('i', null, on ? sumOf(x, q) : short(x)))), () => toggle(x))); }
      if (open && of(open)) ed.appendChild(editor(open, of(open)));
      el.classList.toggle('open', !!ed.children.length);
    }
    const short = x => { return x.src === 'crest' ? 'Emberwick, ' + once() : textOf(x) || 'A gift from ' + C.creatures[T.v.term.creature].name; };
    const sumOf = (x, q) => { const t = q.p.target || (q.p.targets && q.p.targets[0]); return t ? 'On ' + (q.p.targets && q.p.targets.length > 1 ? join(q.p.targets.map(T.name)) : T.name(t)) : q.p.refs ? 'Reroll ' + q.p.refs.length : q.p.sets ? 'Set to ' + q.p.sets.map(s => s.face).join(', ') : 'Ready to cast'; };
    function editor(x, q) {
      const box = h('div.ed', null, h('div.ed-h', null, h('p', null, textOf(x)), h('button.ed-x', { 'aria-label': 'Put it away', html: Art.icon('close', 18), onclick: () => { S.casts = S.casts.filter(z => z !== q); open = null; snd('miss', { vol: .3 }); paint(); T.changed(); } })));
      const set = (p, v) => { q.p[p.key] = v; T.changed(); };
      for (const p of x.params) {
        const w = h('div.ed-p'); let ctl = null;
        if (p.type === 'player') ctl = p.options.length < 2 ? null : T.targets({ ids: p.options, value: q.p[p.key], size: 38, onPick: v => { set(p, v); const td = x.params.find(z => z.type === 'their-die'); if (td) { q.p[td.key] = defaultParam(x, td, q.p); } if (x.params.length === 1) setTimeout(() => { if (open === x && el.isConnected) { open = null; paint(); } }, 420); paint(); } });
        else if (p.type === 'players') ctl = p.options.length < 2 ? null : T.targets({ ids: p.options, value: q.p[p.key], max: p.max, size: 38, onPick: v => { set(p, Array.isArray(v) ? v : [v]); paint(); } });
        else if (p.type === 'dice') { ctl = h('div.dpk'); const all = p.dice.concat((p.shared || []).map(r => ({ ref: r, shared: true, v: sharedFace(r) }))); all.forEach(d => { const on = q.p[p.key].includes(d.ref); ctl.appendChild(tapOn(h('button.dpb' + (on ? '.on' : ''), null, T.die(d.v || 1, { size: 44, pid: d.shared ? null : T.v.me, type: d.sides === 12 ? 'd12' : 'd6' })), () => { const l = q.p[p.key]; set(p, l.includes(d.ref) ? l.filter(z => z !== d.ref) : l.concat([d.ref]).slice(-p.max)); paint(); })); }); }
        else if (p.type === 'faces' || (p.type === 'die' && p.dice)) {
          ctl = h('div.stack', { style: { gap: '8px' } }); const isF = p.type === 'faces', cur = isF ? q.p[p.key] : [{ ref: q.p[p.key], face: 6 }], dr = h('div.dpk');
          p.dice.concat((p.shared || []).map(r => ({ ref: r, v: sharedFace(r), shared: true, sides: 6 }))).forEach(d => { const s = cur.find(z => z.ref === d.ref); dr.appendChild(tapOn(h('button.dpb' + (s ? '.on' : ''), null, T.die(s ? s.face : d.v || 1, { size: 46, pid: d.shared ? null : T.v.me, type: d.sides === 12 ? 'd12' : 'd6' })), () => { if (!isF) set(p, d.ref); else set(p, s ? (cur.length > 1 ? cur.filter(z => z !== s) : cur) : cur.concat([{ ref: d.ref, face: d.sides || 6 }]).slice(-p.max)); paint(); })); }); ctl.appendChild(dr);
          if (isF && cur.length) { const last = cur[cur.length - 1], sides = (p.dice.find(z => z.ref === last.ref) || {}).sides || 6; ctl.appendChild(h('div.fpk', null, Array.from({ length: sides }, (_, i) => tapOn(h('button' + (last.face === i + 1 ? '.on' : ''), null, String(i + 1)), () => { last.face = i + 1; set(p, cur); paint(); })))); }
        } else if (p.type === 'die' || p.type === 'their-die') { const who = p.type === 'die' ? T.v.me : q.p.target, vals = (T.v.ch.vals || {})[who] || [0, 0]; ctl = h('div.dpk', null, p.options.map((r, i) => tapOn(h('button.dpb' + (q.p[p.key] === r ? '.on' : ''), null, T.die(clamp(vals[i], 1, 6), { size: 44, pid: who })), () => { set(p, r); paint(); }))); }
        else if (p.type === 'number') ctl = T.stepper({ min: p.min, max: p.max, value: q.p[p.key], format: signed, onChange: v => { set(p, v); } });
        else if (p.type === 'ingredients') ctl = T.ings({ from: null, n: p.n, value: q.p[p.key], onChange: v => { set(p, v); } });
        else if (p.type === 'nudges') ctl = nudger(p, q, x, v => { set(p, v); });
        if (ctl) { w.append(h('span.ed-q', null, ASK[p.type] || ''), ctl); box.appendChild(w); }
      }
      return box;
    }
    paint();
    return { el, value: () => S.casts.map(q => { const x = list.find(z => castKey(z) === q.k); return x && complete(x, q) ? payload(x, q) : null; }).filter(Boolean), any: () => S.casts.length > 0 || !!S.undertow, count: () => S.casts.length, ok: () => S.casts.every(q => { const x = list.find(z => castKey(z) === q.k); return !x || complete(x, q); }), refresh: paint };
  };
  const sharedFace = r => { const d = (T.v.dice || []).find(z => z.ref === r); return d ? d.face : null; };
  /* nudge a die of the shared sky up or down (Stargazer's Tug) */
  function nudger(p, q, x, set) {
    const el = h('div.ndg'), d = T.v.ch && T.v.ch.data && T.v.ch.data.dice || {}; const own = x.hex ? (q.p.target ? [q.p.target] : T.rivals().map(z => z.id)) : [T.v.me];
    const paint = () => { el.innerHTML = ''; const l = q.p[p.key] || []; own.forEach(o => (d[o] || []).forEach((f, i) => { const n = l.filter(m => m.owner === o && m.die === i).reduce((s, m) => s + m.dir, 0); const mv = dir => { let L = (q.p[p.key] || []).slice(); const j = L.findIndex(m => m.owner === o && m.die === i && m.dir === -dir); if (j >= 0) L.splice(j, 1); else if (L.length < p.max) L.push({ owner: o, die: i, dir }); set(L); paint(); };
      el.appendChild(h('div.ndg-d', null, h('button.sp-b.sm', { 'aria-label': 'Up', html: Art.icon('plus', 18), onclick: () => mv(1) }), T.die(clamp(f + n, 1, 6), { size: 40, pid: o }), h('button.sp-b.sm', { 'aria-label': 'Down', html: Art.icon('minus', 18), onclick: () => mv(-1) }))); })); el.appendChild(h('span.t-small', null, (p.max - l.length) + ' left')); };
    paint(); return el;
  }

  /** A complete Tweak window. {dice:[{ref, el}] use your own die elements · title · note}. Tap dice to reroll them for a Spark each. */
  T.tweakCtl = (c, o) => {
    o = o || {}; const S = T.sel; S.re = S.re || []; const canSpark = c.sparks > 0; let el = null, D = o.dice; const nothing = !(canSpark && (c.dice.some(d => d.spark) || c.hush || c.sparkLight)) && !(c.casts || []).length;
    const cost = () => S.re.length + (S.hush ? c.hushCost : 0) + (S.light || 0);
    if (!D && c.dice.length) { D = c.dice.map((d, i) => ({ ref: d.ref, el: T.die(d.v, { size: c.dice.length > 5 ? 46 : c.dice.length > 3 ? 56 : 72, pid: T.v.me, type: d.sides === 12 ? 'd12' : 'd6', yaw: i % 2 ? -.14 : .14 }) })); }
    const btn = [];
    if (D) D.forEach(d => { const m = c.dice.find(z => z.ref === d.ref); if (!m) return; const b = o.dice ? d.el : h('button.dpb.big', null, d.el); const host = o.dice ? (d.hit || d.el.parentElement) : b; host.classList.add('twk'); const f = () => { if (T.ctl.locked || !m.spark) return; if (S.re.includes(d.ref)) S.re = S.re.filter(z => z !== d.ref); else { if (cost() >= c.sparks) { if (!c.sparks) { UI.toast('No Sparks to spend'); return; } if (!S.re.length) return; S.re.shift(); } S.re.push(d.ref); snd('spark'); buzz(10); const p = Art.fx.center(host); Art.fx.glowTo(dock.sparks, p, { count: 3, color: '#ffe38a' }); } paint(); T.changed(); }; host.addEventListener('click', f); btn.push([d.ref, host, f]); });
    const extra = h('div.stack.center', { style: { gap: '8px' } });
    if (c.hush) extra.appendChild(tapOn(h('button.mg.solo' + (S.hush ? '.on' : ''), null, h('span.mg-a', null, icon('hush', 24)), h('span.mg-t', null, h('b', null, 'Hush!'), h('i', null, c.hushCost + ' Spark: roll the Snore die again'))), e => { if (!S.hush && cost() + c.hushCost > c.sparks) return; S.hush = !S.hush; e.currentTarget.classList.toggle('on', S.hush); T.changed(); }));
    if (c.sparkLight && canSpark) { extra.appendChild(T.stepper({ min: 0, max: c.sparks, value: S.light || 0, unit: n => n ? '+' + n * c.sparkLightValue + ' Light, ' + plural(n, 'Spark') : 'Sparks into the ward', onChange: n => { S.light = n; T.changed(); } })); }
    if (!o.dice || extra.children.length) el = h('div.twkc', null, !o.dice && D ? h('div.dpk', null, D.map((d, i) => btn[i] ? btn[i][1] : d.el)) : null, extra.children.length ? extra : null);
    const paint = () => btn.forEach(([r, x]) => x.classList.toggle('mark', S.re.includes(r))); paint();
    const spends = o.title && /for a Spark/i.test(o.title);   // a title that offers a Spark is never shown to somebody who has none
    T.say(nothing ? 'Nothing to tweak. Watching the others…' : canSpark && c.dice.length ? (o.title || 'Tap a die to reroll it for a Spark') : (o.title && !spends ? o.title : 'Any last-moment magic?'));
    const ctl = { el, kind: 'tweak', auto: true, valid: () => true, value: () => Object.assign({ rerolls: S.re.slice() }, S.hush ? { hush: true } : null, S.light ? { sparks: S.light } : null),
      label: () => { const n = S.re.length, m = (S.casts || []).length; return n || m || S.hush || S.light ? (n ? 'Reroll ' + n : m ? 'Cast' : S.hush ? 'Hush!' : 'Pour it in') : D && D.length ? 'Keep them' : 'Go on'; }, sub: () => cost() ? plural(cost(), 'Spark') : '',
      destroy() { btn.forEach(([, x, f]) => { x.classList.remove('twk', 'mark'); x.removeEventListener('click', f); }); }, wait: false };
    if (nothing) ctl.pass = 700; return ctl;
  };

  /** The Circle: every player's seat with a sealed letter, dice and a score. The generic board and waiting state.
      T.circle(v) → {el, seat(pid), dice(pid, faces, {type}) → [die els], face(pid, Element|html), flip(pids), close(), value(pid, text), score(pid, n), update(v), clear()} */
  T.circle = (v, o) => {
    o = o || {}; const el = h('div.circ', { 'data-n': v.players.length }), S = {};
    for (const p of T.order()) { const s = S[p.id] = { el: vars(h('div.seat' + (isMe(p.id) ? '.me' : ''), { 'data-at': p.id }), { '--pc': T.color(p.id).c, '--pd': T.color(p.id).d }) }; s.val = h('b.seat-v'); s.sc = h('span.seat-s'); s.env = h('div.env', null, h('div.env-i', null, h('div.env-f', null, h('i.quill', { html: Art.icon('quill', 20) }), h('span.env-seal')), h('div.env-b'))); s.dice = h('div.seat-d'); s.x = h('div.seat-x');
      s.el.append(h('div.seat-h', null, T.avatar(p.id, 38), h('span.seat-n', null, isMe(p.id) ? 'You' : p.name), s.sc), h('div.seat-m', null, s.env, s.dice, s.val), s.x); el.appendChild(s.el); }
    const api = { el, seats: S, seat: pid => S[pid] && S[pid].el,
      update(v2) { const st = v2.step, letters = st && ['choose', 'show', 'commit'].includes(st.type); el.classList.toggle('letters', !!letters); for (const p of v2.players) { const s = S[p.id]; if (!s) continue; const inn = letters && st.who.includes(p.id); s.el.classList.toggle('out', !!letters && !inn); if (letters) { s.env.classList.remove('open'); api.seal(p.id, inn && p.locked); } } },
      /** a wax seal on (or off) this player's letter */
      seal(p, on) { const s = S[p]; on = !!on; if (!s || s.lk === on) return; s.lk = on; const z = $('.env-seal', s.env); z.innerHTML = ''; if (on) { const x = Art.seal({ color: T.color(p).d, glyph: 'spark', size: 34 }); x.classList.add('seal-stamp'); z.appendChild(x); } s.env.classList.toggle('sealed', on); },
      face(pid, x) { const b = $('.env-b', S[pid].env); b.innerHTML = ''; if (typeof x === 'string') b.innerHTML = x; else if (x) b.appendChild(x); },
      open(pids) { el.classList.add('letters'); (pids || Object.keys(S)).forEach(p => S[p] && S[p].env.classList.add('open')); },
      dice(pid, faces, q) { q = q || {}; faces = faces || []; const s = S[pid]; if (!s) return []; el.classList.remove('letters'); s.dice.innerHTML = ''; const n = faces.length, sz = q.size || (n > 4 ? 26 : n > 2 ? 32 : 40); return faces.map((f, i) => { const d = T.die(f, { size: sz, pid, type: q.type, yaw: i % 2 ? -.12 : .12 }); s.dice.appendChild(d); return d; }); },
      add(pid, face, q) { const s = S[pid], d = T.die(face, { size: 26, pid, type: q && q.type, color: 'gold' }); s.dice.appendChild(d); return d; },
      value(pid, t, kind) { const s = S[pid]; if (!s) return; s.val.textContent = t == null ? '' : t; s.val.dataset.k = kind || ''; if (t != null && t !== '') anim(s.val, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.2)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 420 }); },
      /** a quiet line under the seat: text or an Element (what they hold, what is in the bag) */
      held(pid, x) { const s = S[pid]; if (!s) return; const k = typeof x === 'string' ? x : x ? x.dataset.k || 'el' : ''; if (s.xk === k) return; s.xk = k; s.x.innerHTML = ''; if (x) s.x.append(x); },
      score(pid, n, animate) { const s = S[pid]; if (!s) return; const old = s.n || 0; s.n = n; if (animate && typeof n === 'number') Art.countUp(s.sc, old, n, 600); else s.sc.textContent = n == null ? '' : n; },
      clear() { for (const p in S) { S[p].dice.innerHTML = ''; S[p].val.textContent = ''; S[p].env.classList.remove('open', 'sealed'); S[p].lk = null; $('.env-seal', S[p].env).innerHTML = ''; } }
    };
    api.update(v); return api;
  };

  /* ================================================================== EFFECTS */
  /** one line of narration above the board */
  T.say = text => { if (!T.sayEl || !T.sayEl.isConnected) { T.sayEl = h('div.say', { 'aria-live': 'polite' }); T.stage.firstChild.prepend(T.sayEl); } if (T.sayEl.dataset.t === text) return; T.sayEl.dataset.t = text || ''; T.sayEl.innerHTML = ''; if (text) { const s = h('span', null, text); T.sayEl.appendChild(s); } T.sayEl.classList.toggle('hide', !text); };
  /** a big moment across the stage: T.banner('Surge!', 'Ben rolls again', 'gold'|'gloam'|'verd'|'bad') */
  T.banner = (title, sub, kind, ms) => { $$('.bnr', T.el).forEach(x => x.remove()); const b = h('div.bnr.' + (kind || 'gold'), null, h('b', null, title), sub ? h('span', null, sub) : null); T.el.appendChild(b); setTimeout(() => { b.classList.add('out'); setTimeout(() => b.remove(), 420); }, ms || 1300); return b; };
  /** a small tag that rises from an element */
  T.float = (el, text, kind, o) => { if (!el || !T.el) return; const b = el.getBoundingClientRect(), r = T.el.getBoundingClientRect(); if (!b.width) return; const f = h('span.flt.' + (kind || 'gold') + (o && o.below ? '.below' : ''), null, text); const hw = 14 + String(text).length * 6.4; f.style.left = clamp(b.left - r.left + b.width / 2, hw, r.width - hw) + 'px'; f.style.top = (o && o.below ? b.bottom - r.top + 4 : b.top - r.top + b.height * .25) + 'px'; if (o && o.side) { f.classList.add('side'); f.style.left = (b.right - r.left + 6) + 'px'; f.style.top = (b.bottom - r.top - 12) + 'px'; } T.el.appendChild(f); setTimeout(() => f.remove(), o && o.side ? 2100 : 1500); };
  /** motes of Glow fly from an element into a player's lantern and the number counts up */
  T.flyGlow = (from, pid, n, o) => { if (!n) return; const dest = isMe(pid) ? dock.lan : ($(`.rv[data-p="${pid}"]`, T.el) && T.rivalsEl.offsetParent ? $(`.rv[data-p="${pid}"] .rv-g`, T.el) : T.anchor(pid)); const start = shown.glow[pid] || 0, m = Math.min(Math.abs(n), 9);
    if (n < 0) { setGlow(pid, Math.max(0, start + n), true); return; }
    if (calm() || !from) { setGlow(pid, start + n, true); return; }
    Art.fx.glowTo(from, dest, { color: T.color(pid).l, count: m, onArrive: (i, tot) => { if (!T.el) return; setGlow(pid, start + Math.round(n * i / tot), false); if (isMe(pid)) { if (i === tot) { dock.lan.pulse(); buzz(12); } else buzz(5); } } }); };
  const CASTCOL = { spell: '#c9a8ff', potion: '#8ff0c8', creature: '#ffd890', crest: '#ffb347' };
  /** show the spells and potions among this beat's events, one after another */
  T.playCasts = async (b, list) => {
    list = list || b.all('cast'); if (!list.length) return; const step = Math.min(900, 2200 / list.length);
    for (const e of list.slice(0, 5)) { const col = CASTCOL[e.kind] || '#c9a8ff', from = T.anchor(e.p), tg = e.target || (e.targets && e.targets[0]);
      const type = e.kind === 'spell' ? 'spell' : e.kind === 'potion' ? 'potion' : null, nm = type ? nameOf(type, e.id) : e.kind === 'crest' ? 'Kindle' : 'A creature gift';
      const pop = vars(h('div.cpop' + (e.gold ? '.gold' : ''), null, h('span.cpop-a', null, type ? painted(type, e.id) : e.kind === 'crest' ? painted('house', P(e.p).house) : painted('creature', T.v.term.creature)), h('span.cpop-t', null, h('b', null, nm), h('i', null, T.name(e.p) + (tg ? ' → ' + (isMe(tg) ? 'you' : P(tg).name) : '')))), { '--cc': col }); if (T.board && T.board.popY) pop.style.top = T.board.popY; T.el.appendChild(pop); setTimeout(() => { pop.classList.add('out'); setTimeout(() => pop.remove(), 380); }, Math.max(700, step + 250));
      snd('cast', { vol: .7 }); const c = Art.fx.center(from); Art.fx.cast(c.x, c.y, { color: col, to: tg ? T.anchor(tg) : null }); if (isMe(e.p) || isMe(tg)) buzz(H.double); await b.sleep(step); }
  };
  /** rerolls, casts, hexes, Surges and Fizzles of this beat; board may offer {dieEl(pid, ref)} */
  T.playTweaks = async (b, board) => {
    const re = b.all('spark-reroll'), casts = b.all('cast').filter(e => e.when === 'tweak'), hexes = b.events.filter(e => e.t === 'hex' || e.t === 'hex-fail');
    for (const e of re) { const a = T.anchor(e.p); T.float(a, 'Reroll ' + e.n, 'spark'); const c = Art.fx.center(a); Art.fx.sparkle(c.x, c.y, { color: '#ffe38a', count: 12 }); if (isMe(e.p)) { shown.sparks[e.p] = Math.max(0, shown.sparks[e.p] - e.n); paintDock(T.v); } snd('spark', { vol: isMe(e.p) ? 1 : .5 }); }
    if (re.length) await b.sleep(250); await T.playCasts(b, casts);
    for (const e of hexes) { const a = T.anchor(e.target); if (e.t === 'hex') { T.float(a, '−' + e.n, 'bad'); const c = Art.fx.center(a); Art.fx.smoke(c.x, c.y, { color: '#8b4fc4', count: 10 }); snd('hex', { vol: isMe(e.target) ? 1 : .6 }); if (isMe(e.target)) { buzz(H.thud); anim(a, [{ transform: 'none' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'none' }], { duration: 300, fill: 'none' }); } } else { T.float(a, 'Blocked', 'verd'); snd('parry', { vol: .6 }); } await b.sleep(Math.min(350, 900 / hexes.length)); }
    await T.playLuck(b, board);
  };
  /** Surges (bonus dice drop in) and Fizzles (the hat slips) */
  T.playLuck = async (b, board) => {
    const su = b.all('surge'), fi = b.all('fizzle'), tm = T.v.term || {};
    const plus = e => (tm.modifier === 'comet' && e.label !== 'moon' ? 1 : 0) + (tm.creature === 'lanterntoad' && tm.stage >= 3 && tm.keeper === e.p ? k('TOAD_SURGE_PLUS', 2) : 0);   // Comet Season and the mighty Lanterntoad add to every bonus die
    for (const e of su) { const a = T.anchor(e.p), c = Art.fx.center(a), mine = isMe(e.p), extra = [].concat(...(e.chains || [])); Art.fx.burst(c.x, c.y, { color: '#ffd27a', radius: mine ? 150 : 90, count: mine ? 34 : 16 }); snd('surge', { vol: mine ? 1 : .55 }); if (mine) { buzz(H.surge); T.banner('Surge!', extra.length ? 'Bonus ' + (extra.length > 1 ? 'dice' : 'die') + ': ' + extra.join(' + ') + (plus(e) ? ', and +' + plus(e) + (extra.length > 1 ? ' each' : '') : '') : null, 'gold', 1100); } else T.float(a, 'Surge! +' + extra.reduce((s, x) => s + x + plus(e), 0), 'gold'); if (board && board.bonus) board.bonus(e.p, extra); await b.sleep(mine ? 650 : 260); }
    let mineF = null; for (const e of fi) { T.setAskew(e.p, true); const a = T.anchor(e.p), c = Art.fx.center(a); Art.fx.smoke(c.x, c.y, { count: isMe(e.p) ? 14 : 6, color: '#4a4560' }); if (isMe(e.p)) mineF = e; else if (e.forfeit && !b.toldForfeit) { b.toldForfeit = true; T.tickerSay(P(e.p).name + '’s forfeit: ' + e.forfeit, 'quill', 6500); } }
    if (fi.length) { snd('fizzle', { vol: mineF ? 1 : .5 }); if (mineF) { buzz(H.thud); snd('kazoo', { vol: .6 }); T.float(T.anchor(T.v.me), mineF.n > 1 ? 'Fizzle ×' + mineF.n : 'Fizzle!', 'soot'); if (mineF.forfeit) forfeitCard(mineF.forfeit); } }
  };
  /* a silly forfeit: a parchment slip for the player, a line in the ticker and the feed for everybody else */
  function forfeitCard(text) {
    $$('.forf', T.el).forEach(x => x.remove());
    const el = h('button.forf.parch-shadow' + (T.board && T.board.isCircle ? '.low' : ''), { 'aria-label': 'Your forfeit: ' + text }, h('div.parch', null, h('span.lbl', null, 'Your forfeit'), h('p', null, text), h('i', null, 'Tap to put it away')));
    const gone = () => { if (el.classList.contains('out')) return; el.classList.add('out'); setTimeout(() => el.remove(), 320); };
    /* big for a moment, then it shrinks into the ticker so it never covers the next decision for long */
    let read = false; el.onclick = () => { read = true; snd('page'); gone(); }; T.el.appendChild(el); setTimeout(() => { if (!read) T.tickerSay('Your forfeit: ' + text, 'quill', 7000); gone(); }, 3000);
  }
  /** a full-stage moment that waits its turn: T.moment(() => Element, ms) */
  const momentQ = []; let momentOn = false;
  T.moment = (build, ms) => { momentQ.push([build, ms || 2600]); if (!momentOn) nextMoment(); };
  function nextMoment() { const m = momentQ.shift(); if (!m || !T.el) { momentOn = false; return; } if (T.pendingScript || (T.playing && !(T.beat && T.beat.t === 'doors'))) { momentQ.unshift(m); momentOn = true; setTimeout(nextMoment, 300); return; }   /* a full-stage card never covers a script: it waits for the doors beat or for the end */ momentOn = true; const el = h('button.mom', { 'aria-live': 'polite' }, m[0]()); over.appendChild(el); let done = false; const end = () => { if (done) return; done = true; el.classList.add('out'); setTimeout(() => { el.remove(); nextMoment(); }, 420); }; el.addEventListener('click', end); setTimeout(end, m[1]); }

  /* ================================================================== THE DIRECTOR: state → script → step */
  let lastSeq = 0, stepId = null, scriptSeq = -1, boardKey = null, openTimer = 0, uiKey = null;
  /* which log event anchors each kind of mark */
  const ANCHOR = {
    reveal: ['reveal', 'commit'], roll: ['roll', 'wager-dice', 'pantry-roll', 'tug-roll', 'ward-roll', 'rune-offer', 'moon-roll'],
    score: ['duel', 'spire', 'pantry', 'golem-wakes', 'wager', 'market', 'mirrors', 'beast-round', 'beast', 'tug-nudge', 'tug', 'cauldron', 'ward', 'rune', 'rune-final'],
    awards: ['awards'], doors: ['doors'], strike: ['strike']
  };
  const PRE = new Set(['surge', 'fizzle', 'spark-reroll', 'tweak-skip', 'cast', 'hex', 'hex-fail', 'hex-fizzle', 'crest', 'fastest-lap', 'duel-dice', 'hush', 'shared-reroll', 'market-bids', 'rune-claims', 'pantry-slip'].concat(ANCHOR.roll));
  const eventsOf = seq => (Net.state.log || []).filter(e => e.seq === seq && (!e.vis || e.vis.includes(T.v.me)));

  /* once these beats have been shown the step may open early: the rules accept it and it only gives people more time */
  const EARLY = new Set(['roll', 'tweaks', 'reveal', 'term']);

  function buildScript(v) {
    const tl = v.timeline, fresh = tl && tl.marks.length && tl.seq !== scriptSeq ? tl.seq : null, seq = fresh != null ? fresh : v.seq, evs = eventsOf(seq), beats = [], st = v.step;
    if (fresh != null) {
      let i = 0;
      tl.marks.forEach((m, k) => {
        const an = ANCHOR[m.t] || []; let a = -1; for (let j = i; j < evs.length; j++) if (an.includes(evs[j].t)) { a = j; break; }
        let end = i; if (a >= 0) { end = a + 1; const last = k === tl.marks.length - 1; while (end < evs.length && (last || !(PRE.has(evs[end].t) || Object.keys(ANCHOR).some(t => t !== m.t && ANCHOR[t].includes(evs[end].t))))) end++; if (last) end = evs.length; }
        beats.push({ t: m.t, at: m.at, ms: m.ms, events: evs.slice(i, end) }); i = end;
      });
    }
    if (st && st.type === 'draft' && evs.some(e => e.t === 'rite')) beats.push({ t: 'rite', at: st.opensAt - 3000, ms: 3000, events: evs });
    if (st && st.type === 'term' && evs.some(e => e.t === 'draft')) beats.push({ t: 'term', at: st.opensAt - 4000, ms: 4000, events: evs });
    if (st && st.type === 'commit' && evs.some(e => e.t === 'toll')) beats.push({ t: 'omen', at: st.opensAt - 3000, ms: 3000, events: evs.filter(e => ['finale', 'toll'].includes(e.t)) });
    if (!beats.length && evs.some(e => ['spark-reroll', 'cast', 'hex', 'hex-fail', 'fizzle', 'surge'].includes(e.t)) && v.phase === 'challenge') beats.push({ t: 'tweaks', at: v.at + 150, ms: 1700, events: evs });
    if (!beats.length) return null;
    return { seq, beats, fresh };
  }

  const chs = {}; // the last view of each challenge: the engine clears v.ch together with the last round's scores
  function update(state, first) {
    if (!T.el || !state || !state.g) return;
    const prevV = T.v; T.st = state; const v = T.v = viewOf(state); if (!v || !v.you) return; if (v.ch) chs[v.ch.id] = v.ch;
    T.el.dataset.phase = v.phase;
    const news = lastSeq ? (state.log || []).filter(e => e.seq > lastSeq && (!e.vis || e.vis.includes(v.me))) : [];
    const script = v.seq !== lastSeq || first ? buildScript(v) : null; lastSeq = v.seq;
    if (!shown) syncHud(v); T.warm(v);
    const end = script ? script.beats[script.beats.length - 1] : null, t = now();
    if (script) scriptSeq = v.timeline ? v.timeline.seq : scriptSeq;
    for (const e of news) if (e.t === 'whisper') bubble(e.p, e.emoji);
    const will = !!(script && t < end.at + end.ms - 300 && !(first && v.step && t > v.step.opensAt)); T.pendingScript = will;
    if (news.length < 90) news.forEach(e => report(e, script));
    T.pendingScript = false; if (will) { run(script); return; }
    if (T.playing) { if (v.phase !== 'over' && v.step && now() > v.step.opensAt + 4000) stop(); else { paintRivals(v); return; } }
    settle(prevV);
  }
  T.update = update;
  function stop() { if (T.tok) T.tok.dead = true; T.playing = false; T.beat = null; T.el.classList.remove('playing'); }

  async function run(script) {
    if (T.tok) T.tok.dead = true; const tok = T.tok = { dead: false }; T.playing = script.seq; T.el.classList.add('playing');
    const alive = () => { if (tok.dead || !T.el) throw CANCEL; };
    const sleepTo = (at, b) => new Promise((res, rej) => { const go = () => { if (tok.dead || !T.el) return rej(CANCEL); const d = at - now(); if (d <= 0 || (b && b.fast)) return res(); setTimeout(go, Math.min(d, b && b.canHurry ? 60 : 180)); }; go(); });
    if (T.ctl && !T.ctl.locked && T.ctl.el) T.ctlEl.classList.add('frozen');
    paintRivals(T.v);
    try {
      for (let i = 0; i < script.beats.length; i++) {
        const b = script.beats[i], next = script.beats[i + 1], stop = next ? next.at : Math.max(b.at + Math.min(b.ms, 1200), T.v.step ? T.v.step.opensAt : 0);
        if (now() > b.at + b.ms - 350 && !(b.t === 'awards' && !next && now() < b.at + b.ms)) continue;
        await sleepTo(b.at - 60); alive();
        const land = glide(); if (T.ctl) closeCtl(); else if (b.t === 'awards') T.ctlEl.innerHTML = ''; clearAct(b.t); T.stage.scrollTop = 0; land();
        Object.assign(b, { find: t => b.events.find(e => e.t === t), all: t => b.events.filter(e => e.t === t), left: () => stop - now(), hurry(on) { b.canHurry = on !== false; T.el.classList.toggle('hurry', b.canHurry); }, wait: ms => sleepTo(b.at + ms, b), sleep: ms => sleepTo(now() + ms, b), index: i, last: !next });
        T.beat = b; const v = T.v; T.el.dataset.beat = b.t; if (b.t === 'term' || b.t === 'omen') paintHud(v);
        const main = b.events.find(e => ANCHOR[b.t] && ANCHOR[b.t].includes(e.t)); b.main = main || null;
        const chId = chOfBeat(b, v); if (chId && ['reveal', 'roll', 'score', 'tweaks'].includes(b.t) && v.ch && v.ch.id === chId) ensureBoard(v);
        b.ch = v.ch && (!chId || v.ch.id === chId) ? v.ch : (chId && chs[chId]) || null;
        if (!chId && ['finale'].includes(v.phase)) ensureBoard(v);
        const fn = handler(b, chId, v);
        await Promise.race([Promise.resolve().then(() => fn(T, b, T.board)).catch(e => { if (e !== CANCEL) console.error('beat ' + b.t, e); }), sleepTo(b.at + Math.max(b.ms, 600))]);
        alive(); if (next) { b.canHurry = false; await sleepTo(next.at - 60); } else await sleepTo(EARLY.has(b.t) && T.v.step && T.v.phase !== 'over' ? Math.min(stop, now() + 250) : stop, b);
        T.el.classList.remove('hurry');
      }
    } catch (e) { if (e !== CANCEL) console.error('director', e); }
    if (tok.dead || !T.el) return;
    T.playing = false; T.beat = null; T.el.classList.remove('playing', 'hurry'); delete T.el.dataset.beat; settle(null, true);
  }
  function chOfBeat(b, v) { if (b.t === 'awards' || b.t === 'doors' || b.t === 'strike' || v.phase === 'finale' || v.phase === 'over') return null; const e = b.events.find(x => C.challenges[x.id]); if (e) return e.id; if (v.ch) return v.ch.id; const m = /^ch:(\w+)/.exec(boardKey || ''); return m ? m[1] : null; }
  function handler(b, chId, v) {
    if (chId) { const d = CHS[chId]; if (d && d.beats && d.beats[b.t]) return d.beats[b.t]; if (GEN.beats[b.t]) return GEN.beats[b.t]; }
    const ph = b.t === 'awards' ? 'challenge' : b.t === 'doors' ? 'corridor' : b.t === 'rite' ? 'rite' : b.t === 'strike' || b.t === 'omen' || v.phase === 'finale' || v.phase === 'over' ? 'finale' : v.phase;
    return (PHS[ph] && PHS[ph].beats && PHS[ph].beats[b.t]) || GEN.beats[b.t] || (async () => {});
  }

  /* ---- boards: one persistent play area per challenge or phase */
  function boardKeyOf(v) { const st = v.step; if (v.phase === 'challenge') return !v.ch || (st && st.type === 'brief') ? '-' : 'ch:' + v.ch.id + ':' + v.ch.n; if (v.phase === 'corridor') return st && (st.type === 'doors' || !PHS.corridor) ? 'corridor:' + (v.cor ? v.cor.n : 0) : '-'; return v.phase; }
  function ensureBoard(v) {
    const key = boardKeyOf(v); if (key === boardKey) return T.board; closeBoard(); boardKey = key; if (key === '-') return null;
    const def = v.phase === 'challenge' ? CHS[v.ch.id] : PHS[v.phase]; const mk = def && def.mount ? def.mount : v.phase === 'challenge' || v.phase === 'finale' ? GEN.mount : null;
    if (v.phase === 'challenge') T.scene('challenge', v.ch.id, 'play'); if (v.phase === 'finale') T.scene('villain', v.term.villain, 'play');
    if (!mk) return null; T.sayEl = null;
    T.board = mk(T, v); if (T.board && T.board.el) { T.boardEl.appendChild(T.board.el); anim(T.board.el, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 480 }); }
    T.showRivals(!(T.board && T.board.hidesRivals)); return T.board;
  }
  function closeBoard() { if (T.board && T.board.destroy) try { T.board.destroy(); } catch (e) {} T.board = null; boardKey = null; if (T.boardEl) T.boardEl.innerHTML = ''; if (T.sayEl) { T.sayEl.remove(); T.sayEl = null; } if (T.rivalsEl) T.showRivals(true); }

  /* ---- after a script (or without one): numbers catch up and the current step opens */
  function settle(prevV, open) {
    clearTimeout(openTimer); const v = T.v, st = v.step; syncHud(v, true); pausedView(v); tellHeld();
    if (askew.size && (v.phase !== 'challenge' || (v.ch && v.ch.round !== T.askRound) || (st && st.type === 'choose' && v.ch && v.ch.id !== 'duel'))) { askew.clear(); refreshAvatars(); } if (v.ch) T.askRound = v.ch.round;
    if (v.phase === 'over') { closeCtl(); clearAct(); if (uiKey !== 'over') { uiKey = 'over'; closeBoard(); const d = PHS.over, el = (d && d.render ? d.render : GEN.over)(T, v); if (el) { T.boardEl.appendChild(el); T.scene('villain', v.term.villain, 'dim'); } } return; }
    if (!st) return; uiKey = null;
    if (st.id === stepId && T.ctl) { patchStep(v); return; }
    const d = st.opensAt - now(); if (d > 250 && !open && st.id !== stepId) { closeCtl(); openTimer = setTimeout(() => { if (T.el && T.v.step && T.v.step.id === st.id && !T.playing) openStep(T.v); }, Math.min(d, 20000)); if (['term', 'draft'].includes(st.type)) return; ensureBoard(v); if (T.board && T.board.sync) T.board.sync(v); return; }
    openStep(v);
  }

  /* ================================================================== THE STEP SYSTEM */
  const draftKey = v => 'mc.draft.' + ((v.room && (v.room.code || v.room.id)) || v.room) + '.' + (v.games || 0) + '.' + v.step.id;
  const saveSel = () => { try { sessionStorage.setItem(draftKey(T.v), JSON.stringify(T.sel)); } catch (e) {} };
  /** remember the half-made selection (T.changed does it too) */
  T.keep = () => { if (T.v && T.v.step) saveSel(); };
  const loadSel = v => { try { return JSON.parse(sessionStorage.getItem(draftKey(v)) || 'null'); } catch (e) { return null; } };
  function clearAct(why) { act.el.innerHTML = ''; act.key = null; act.el.className = 'tb-act' + (why ? ' idle' : ''); }
  function closeCtl() { if (T.ctl) { clearTimeout(T.ctl.passT); if (T.ctl.destroy) try { T.ctl.destroy(); } catch (e) { console.error(e); } if (T.ctl.tray) T.ctl.tray = null; } T.ctl = null; stepId = null; if (T.ctlEl) { T.ctlEl.innerHTML = ''; T.ctlEl.classList.remove('frozen', 'locked'); } }
  const GROUP = v => v.phase === 'challenge' ? (v.ch ? CHS[v.ch.id] : null) : PHS[v.phase];

  /* the seats glide to their new place when controls come and go below them; call the returned function after the change */
  function glide() {
    const e = T.boardEl && $('.circ', T.boardEl), a = e && e.getBoundingClientRect().top; return () => { if (!e || !e.isConnected || calm()) return; const d = a - e.getBoundingClientRect().top; if (Math.abs(d) < 8) return; const an = e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.3,.8,.3,1)' }); T.gliding = an.finished.catch(() => {}).then(() => { T.gliding = null; }); };
  }
  T.glide = glide;

  function openStep(v) {
    const land = glide(); openStep2(v); land(); setTimeout(() => { if (T.el && T.peekMore) T.peekMore(); }, 650);   // once the cards have landed
  }
  function openStep2(v) {
    const st = v.step, c = v.choices, D = GROUP(v); closeCtl(); clearAct(); stepId = st.id; lastTick = -1; fuse.s = null;
    try { ensureBoard(v); if (T.board && T.board.sync) T.board.sync(v); } catch (e) { console.error('board', e); }
    if (v.phase === 'challenge' && v.ch) T.scene('challenge', v.ch.id, st.type === 'brief' ? 'title' : 'play'); else if (v.phase === 'rite' || v.phase === 'draft' || v.phase === 'term') T.scene('backdrop', 'portrait', 'play'); else if (v.phase === 'corridor') T.scene(null); else if (v.phase === 'finale') T.scene('villain', v.term.villain, 'play');
    try { Audio.intensity(v.phase === 'finale' ? 3 : v.phase === 'challenge' && st.type !== 'brief' ? 2 : 1); Art.scene.mood(v.phase === 'finale' ? 'gloam' : v.phase === 'corridor' ? 'calm' : 'night'); } catch (e) {}
    const saved = loadSel(v), mine = st.mine; T.sel = saved || {}; if (!saved && mine) Object.assign(T.sel, clone(mine.choice || mine), { casts: [] }); T.mine = mine;
    let ctl;
    if (c) { const fn = (D && D.steps && D.steps[st.type]) || GEN.steps[st.type] || GEN.steps.fields; try { ctl = fn(T, c, v, T.board); } catch (e) { console.error('step ' + st.type, e); ctl = GEN.steps.fields(T, c, v, T.board); } }
    else { const fn = (D && D.watch && D.watch[st.type]) || GEN.watch; ctl = fn(T, st, v, T.board) || {}; ctl.watching = true; }
    ctl.kept = !!saved; T.ctl = ctl; T.stage.scrollTop = 0;
    if (ctl.el) { T.ctlEl.appendChild(ctl.el); anim(ctl.el, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 420 }); }
    if (c) { buildAct(c, ctl); if (c.done) lockVisual(true); else if (ctl.pass) ctl.passT = setTimeout(() => { if (T.ctl === ctl && !ctl.touched) submit(true); }, ctl.pass); } else waitRow(v, true);
    syncHud(v, true); if (v.step.type !== 'brief' && c && !c.done && !ctl.pass && !ctl.quiet) { snd('tap', { vol: .5, pitch: 1.3 }); }
  }
  const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));
  function patchStep(v) {
    const ctl = T.ctl, c = v.choices; if (!ctl) return;
    if (T.board && T.board.update) T.board.update(v); if (T.board && T.board.isCircle) T.board.update(v); if (ctl.update) try { ctl.update(v); } catch (e) { console.error(e); }
    if (c && !ctl.watching) {
      if (c.done && !ctl.locked) lockVisual(ctl.sent ? false : true);
      else if (!c.done && ctl.locked && ctl.sentSeq && v.seq >= ctl.sentSeq && v.lastError && v.lastError.seq === ctl.sentSeq) unlock();
    }
    if (ctl.locked || ctl.watching) waitRow(v); paintRivals(v);
  }

  /* the action zone: the magic tray, then one big button; after locking, a wax seal and who we wait for */
  function buildAct(c, ctl) {
    act.el.innerHTML = ''; act.el.className = 'tb-act'; if (ctl.solo) return;
    if ((c.casts || c.undertow) && ctl.casts !== false && ((c.casts || []).length || c.undertow)) { ctl.tray = T.tray(c); if (ctl.tray) act.el.appendChild(ctl.tray.el); }
    act.lb = h('span.go-l'); act.sb = h('span.go-s'); act.btn = h('button.btn.go', { onclick: () => submit(false) }, act.lb, act.sb); act.el.appendChild(h('div.go-r', null, act.btn)); paintGo();
    if (!c.done) anim(act.el, [{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 80 });
  }
  function paintGo() {
    const ctl = T.ctl; if (!ctl || !act.btn || ctl.locked) return; const ok = (ctl.okNow ? ctl.okNow() : ctl.valid()) && (!ctl.tray || ctl.tray.ok()), kind = ctl.kind || (T.v.choices && T.v.choices.kind);
    const lb = typeof ctl.label === 'function' ? ctl.label() : ctl.label || (kind === 'ready' || kind === 'workshop' ? 'Ready' : 'Lock it in'), sb = typeof ctl.sub === 'function' ? ctl.sub() : ctl.sub || '';
    const n = ctl.tray && kind !== 'tweak' ? ctl.tray.count() : 0; if (act.lb.textContent !== lb) act.lb.textContent = lb; act.sb.textContent = sb || (n ? 'with ' + plural(n, 'spell or potion', 'spells and potions') : '');
    act.btn.classList.toggle('off', !ok); act.btn.classList.toggle('ripe', ok && kind === 'lock');
  }
  T.changed = () => { if (!T.ctl) return; T.ctl.touched = true; clearTimeout(T.ctl.passT); saveSel(); paintGo(); if (T.ctl.onChange) T.ctl.onChange(); };
  T.submit = auto => submit(!!auto);

  function submit(auto) {
    const v = T.v, c = v.choices, ctl = T.ctl; if (!c || !ctl || ctl.sent || c.done || v.paused) return;
    if (now() < c.opensAt - 400) return; if (!auto && ctl.next && ctl.next()) return;
    if (!ctl.valid() || (ctl.tray && !ctl.tray.ok())) { if (auto) return; snd('error', { vol: .5 }); act.btn.classList.remove('shake'); void act.btn.offsetWidth; act.btn.classList.add('shake'); if (ctl.hint) UI.toast(typeof ctl.hint === 'function' ? ctl.hint() : ctl.hint); return; }
    const kind = ctl.kind || c.kind, val = ctl.value ? ctl.value() : {}, casts = ctl.tray ? ctl.tray.value() : ctl.castList ? ctl.castList() : []; let p = { step: c.step }, k2 = kind;
    if (kind === 'ready' || kind === 'workshop') k2 = 'ready'; else if (kind === 'tweak') Object.assign(p, val, { casts });
    else if (c.type === 'choose') { p.choice = val; p.casts = casts; if (T.sel.undertow && c.undertow) p.undertow = true; }
    else if ((c.type === 'peek' || c.type === 'react') && v.phase === 'challenge') { if (val) p.choice = val; }
    else Object.assign(p, val, c.type === 'commit' ? { casts } : null);
    ctl.sent = true; saveSel(); lockVisual(false);
    Net.send(k2, p).then(r => { ctl.sentSeq = r && r.seq; if (T.ctl === ctl && T.v.lastError && T.v.lastError.seq === ctl.sentSeq) unlock(); }).catch(e => { if (T.ctl === ctl) { unlock(); UI.toast(e && e.message ? e.message : 'That did not go through. Try again.', 'err'); } });
  }
  function unlock() { const ctl = T.ctl; if (!ctl) return; ctl.locked = ctl.sent = false; ctl.sentSeq = null; T.ctlEl.classList.remove('locked'); if (T.board && T.board.el) T.board.el.classList.remove('locked'); if (ctl.onUnlock) ctl.onUnlock(); if (T.v.choices) buildAct(T.v.choices, ctl); }
  function lockVisual(instant) {
    const ctl = T.ctl, c = T.v.choices; if (!ctl || ctl.locked) return; ctl.locked = true; T.ctlEl.classList.add('locked'); const kind = ctl.kind || (c && c.kind);
    act.key = null; act.el.innerHTML = ''; act.el.className = 'tb-act sealed' + (kind === 'lock' ? '' : ' soft');
    act.w = h('div.wt');
    if (kind === 'lock') { const s = Art.seal({ color: T.color(T.v.me).d, glyph: 'lantern', size: 58 }); s.classList.add('big-seal'); if (!instant) { s.classList.add('seal-stamp'); snd('seal'); setTimeout(() => buzz(H.thud), 90); const p = Art.fx.center(act.el); setTimeout(() => Art.fx.sparkle(p.x - 100, p.y, { count: 8, color: T.color(T.v.me).l }), 160); } act.el.appendChild(h('div.sl', null, s, act.w)); }
    else { if (!instant && kind !== 'tweak') { snd('success', { vol: .4 }); buzz(12); } act.el.appendChild(h('div.sl', null, h('span.okk.big', { html: Art.icon('check', 26) }), act.w)); }
    waitRow(T.v); if (ctl.onLock) try { ctl.onLock(T.v.step && T.v.step.mine, instant); } catch (e) { console.error(e); }
  }
  T.waitText = v => { const st = v.step; if (!st) return ''; const l = st.who.filter(p => p !== v.me && !st.done.includes(p) && !isGhost(p)), g = st.who.filter(p => p !== v.me && !st.done.includes(p)); const w = l.length ? l : g; return w.length ? (w.length > 3 ? 'Waiting for ' + w.length + ' others' : 'Waiting for ' + join(w.map(T.name))) : 'Everyone is in…'; };
  function waitRow(v, fresh) {
    const st = v.step, ctl = T.ctl; if (!st || !ctl) return; if (ctl.watching && ctl.quiet) return;
    if (ctl.watching && (fresh || !act.w || !act.w.isConnected)) { act.el.innerHTML = ''; act.el.className = 'tb-act sealed soft watch'; act.w = h('div.wt'); act.el.appendChild(act.w); }
    if (!act.w) return; const sealed = ctl.locked && (ctl.kind || (v.choices && v.choices.kind)) === 'lock';
    const t = ctl.watching ? (ctl.text || T.waitText(v)) : T.waitText(v), l = ctl.watching && !st.who.length ? '' : ctl.lockedLabel || (sealed ? 'Sealed' : st.type === 'tweak' ? 'Dice kept' : 'Ready'), key = l + t; if (act.w.dataset.k === key) return; act.w.dataset.k = key;
    act.w.innerHTML = ''; act.w.append(ctl.watching ? '' : h('b', null, l), h('span', null, t));
  }
  function pausedView(v) {
    let p = $('.pausev', T.el); if (!v.paused) { if (p) p.remove(); return; } if (p) return;
    T.el.appendChild(h('div.pausev', null, h('span.pz', { html: Art.icon('pause', 40) }), h('div.t-title', null, 'Paused'), h('p.t-body', null, v.host === v.me ? 'The candles will wait for you.' : (P(v.host).name + ' has paused the evening.')), v.host === v.me ? h('button.btn.big', { onclick: () => Net.send('pause', { on: false }) }, 'Resume') : null));
  }

  /* ---- events that are not part of a script: small notices, gains flying into the satchel, the creature growing */
  function report(e, script) {
    const v = T.v, me = v.me, own = e.p === me;
    switch (e.t) {
      case 'cast': if (e.when === 'workshop' && !own) tickerSay(T.name(e.p) + ' cast ' + nameOf(e.kind === 'potion' ? 'potion' : 'spell', e.id) + '.', 'spell'); break;
      case 'brew': if (!own) { tickerSay(T.name(e.p) + ' brewed a potion.', 'potion'); pingRival(e.p); } break;
      case 'gild': if (!own) { tickerSay(T.name(e.p) + ' gilded ' + (e.id ? nameOf('spell', e.id) : 'a spell') + '.', 'crown'); pingRival(e.p); } break;
      case 'feed': if (!own) { tickerSay(T.name(e.p) + ' fed the ' + (v.term.stage ? C.creatures[v.term.creature].name : 'egg') + ': +' + e.bond + ' Bond.', 'paw'); pingRival(e.p); } break;
      case 'keeper': if (e.p) newsSay((own ? 'You are' : P(e.p).name + ' is') + ' the Keeper now.', 'paw'); break;
      case 'shush': snd('hex', { vol: .5 }); if (!own) { newsSay((e.by === me ? 'You shushed ' : P(e.by) ? P(e.by).name + ' shushed ' : 'Hush falls on ') + P(e.p).name + '.', 'hush'); pingRival(e.p); break; } T.moment(() => h('div.mo.gloam', null, h('span.mo-i', { html: Art.icon('hush', 64) }), h('div.t-title', null, 'You are Shushed'), h('p', null, (e.by && e.by !== me && P(e.by) ? P(e.by).name + ' did this. ' : '') + 'No talking, and only 3 Whispers, until the next challenge ends.')), 2600); break;
      case 'rejoin': tickerSay(T.name(e.p) + ' is back.', 'lantern'); break;
      case 'timeout': if (e.who && e.who.includes(me)) tickerSay('Time ran out. The castle chose for you.', 'clock', 3200); break;
      case 'moth-eats': if (e.n) T.moment(() => h('div.mo.gloam', null, h('span.mo-p', null, painted('villain', 'moth')), h('div.t-title', null, 'Hunger'), h('p', null, 'The Moth Queen drinks ' + plural(e.n, 'potion') + '. Dusk +' + e.n + '.')), 2600); break;
      case 'quill-ink': tickerSay('Quillsquid ink: ' + P(e.target).name + ' holds ' + ((e.spells || []).length ? join(e.spells.map(x => nameOf('spell', x.id) + (x.gold ? ' (gold)' : ''))) : 'no spells') + '.', 'eye', 9000); break;
      case 'creature-power': if (own) newsSay('A gift from the ' + C.creatures[v.term.creature].name + (e.sparks ? ': +' + plural(e.sparks, 'Spark') : e.glow ? ': +' + e.glow + ' Glow' : '') + '.', 'paw'); break;
      case 'gain-spells': T.got(e.ids.map(id => ({ type: 'spell', id, gold: e.gold })), script); break;
      case 'gain-potion': if (e.id && (own || e.vis)) T.got([{ type: 'potion', id: e.id }], script); break;
      case 'gain-ings-private': T.got(e.ings.map(id => ({ type: 'ingredient', id })), script); break;
      case 'brew-private': case 'moth-ate': break;
      case 'creature': if (e.stage > 0) growth(e.stage, script); break;
    }
  }
  const pingRival = pid => { const a = $(`.rv[data-p="${pid}"]`, T.el); if (a) { a.classList.remove('ping'); void a.offsetWidth; a.classList.add('ping'); } };
  /** things I gained: cards rise and fly into my satchel. Waits for the running script's doors to open. */
  const gotQ = []; let gotT = 0;
  T.got = (list, wait) => { gotQ.push(...list); clearTimeout(gotT); const w = () => { if (!T.el) { gotQ.length = 0; return; } if (T.playing && T.beat && T.beat.t !== 'doors' || (wait && T.playing && !(T.beat && T.beat.opened)) || momentOn) { gotT = setTimeout(w, 250); return; } wait = null; const L = gotQ.splice(0, 5); if (!L.length) return; const box = h('div.got', { 'data-n': L.length }, L.map((x, i) => vars(h('div.got-c' + (x.gold ? '.gold' : ''), null, h('span.got-a', null, painted(x.type, x.id)), h('span', null, nameOf(x.type, x.id))), { '--i': i }))); T.el.appendChild(box); snd('deal', { vol: .6 }); snd('chime', { vol: .35 });
      setTimeout(() => { const b = dock.bag.getBoundingClientRect(); [...box.children].forEach((c, i) => { const r = c.getBoundingClientRect(); const a = anim(c, [{ transform: 'none', opacity: 1 }, { transform: `translate(${b.left + b.width / 2 - r.left - r.width / 2}px,${b.top + b.height / 2 - r.top - r.height / 2}px) scale(.12) rotate(14deg)`, opacity: .2 }], { duration: 520, delay: i * 70, easing: 'cubic-bezier(.5,0,.75,0)' }); a.onfinish = () => { c.style.visibility = 'hidden'; snd('plop', { vol: .3 }); }; }); setTimeout(() => { box.remove(); if (gotQ.length) T.got([]); }, 700 + L.length * 70); }, calm() ? 1100 : 1500); }; gotT = setTimeout(w, 120); };
  /* the creature grows: egg cracks, light, the painted creature */
  function growth(stage, script) {
    const id = T.v.term.creature, x = C.creatures[id]; void script;
    T.moment(() => {
      const art = h('div.gr-a', null, h('div.gr-ray'), h('div.gr-old', null, stage === 1 ? eggEl(id) : painted('creature', id)), h('div.gr-new', null, painted('creature', id)));
      const k3 = T.v.term.keeper, el = h('div.mo.grow' + (stage === 1 ? '.hatch' : ''), null, h('span.lbl', null, stage === 1 ? 'The egg hatches' : 'It has grown'), art, h('div.t-title', null, stage === 1 ? 'A ' + x.name + '!' : STAGES[stage] + ' ' + x.name), h('p', null, giftText([x.young, x.grown, x.mighty][stage - 1])), k3 ? h('p.sm', null, 'A gift for its Keeper, ' + (isMe(k3) ? 'you' : P(k3).name) + '.') : null);
      snd('hatch'); setTimeout(() => { if (!T.el) return; snd('call', { kind: id }); const p = Art.fx.center(art); Art.fx.burst(p.x, p.y, { color: '#ffe0a0', radius: 180, count: 40 }); buzz([20, 60, 40, 60, 90]); if (shown) { shown.stage = Math.max(shown.stage, stage); hud.cid = null; paintHud(T.v); } }, calm() ? 50 : 900); return el;
    }, 4200);
  }
  T.onPresence = () => { if (T.el && T.v && T.v.term && shown) { refreshAvatars(); paintRivals(T.v); if (T.ctl && (T.ctl.locked || T.ctl.watching)) waitRow(T.v); } };

  /* ================================================================== GENERIC RENDERERS: every challenge and phase is playable through these */
  const GEN = T.GEN = { steps: {}, beats: {} };
  const PERK = { spark: '+1 Spark', ingredient: '+1 herb' };
  const dieRow = (faces, pid, size) => h('span.drow', null, faces.map((f, i) => T.die(f, { size: size || 34, pid, yaw: i % 2 ? -.12 : .12 })));
  /** builds the controls for a list of choice fields into `el`; the selection lives in S under the field keys */
  T.fields = (fields, S, el, c, v) => {
    const F = {}; const id = v.ch && v.ch.id, opts = (META[id] || {}).opts || {}, flag = fields.find(f => f.type === 'flag');
    for (const f of fields) {
      F[f.key] = f; const box = h('div.fld', { 'data-k': f.key });
      if (f.type === 'one') {
        const first = f.options[0]; if (S[f.key] === undefined) S[f.key] = null;
        if (typeof first === 'string') { /* a Test: one of my ingredients, optional */ box.append(h('span.lbl', null, 'Test, once: give up one ingredient to learn if it is the craving'), T.ings({ from: f.options, n: 1, slots: false, value: S[f.key] ? [S[f.key]] : [], onChange: l => { S[f.key] = l[l.length - 1] || null; T.changed(); } })); }
        else if (f.options.some(o => C.ingredients[o.v])) { box.append(flag ? h('span.lbl', null, 'Or guess now') : '', h('div.igs-f.six', null, f.options.map(o => { const b = tapOn(h('button.igc' + (S[f.key] === o.v ? '.used' : ''), { disabled: o.ruledOut || null, 'data-v': o.v }, T.token('ingredient', o.v, 52), h('span', null, o.label)), () => { S[f.key] = S[f.key] === o.v ? null : o.v; if (S[f.key] && flag) { S[flag.key] = false; if (F[flag.key].btn) F[flag.key].btn.setOn(false); } $$('.igc', box).forEach(x => x.classList.toggle('used', x.dataset.v === S[f.key])); T.changed(); }); return b; }))); }
        else if (f.options.length > 3 && f.options.every(o => o.face)) { /* many dice to pick from: a tray of tiles */
          const G = []; box.append(h('div.dgrid', null, f.options.map(o => { const b = tapOn(h('button.dgt' + (S[f.key] === o.v ? '.on' : ''), { 'aria-label': 'The ' + o.face, 'data-v': o.v, disabled: o.disabled || null }, T.die(o.face, { size: 54, color: id === 'rune' ? 'moon' : null, pid: id === 'rune' ? null : v.me })), () => { S[f.key] = o.v; G.forEach(x => x.classList.toggle('on', x === b)); T.changed(); }); G.push(b); return b; })));
        } else {
          const list = h('div.plates' + (f.options.length > 4 ? '.two' : '')), B = []; const pick = (o, b) => { S[f.key] = o.v; if (o.ings) S.ing = S.ing && o.ings.some(x => x.v === S.ing) ? S.ing : (o.ings[0] || {}).v; else delete S.ing; B.forEach(x => x.setOn(x === b)); addRow(o); T.changed(); };
          const sub = h('div.sub-ings'); const addRow = o => { sub.innerHTML = ''; if (o && o.ings) sub.appendChild(h('div.igs-f', null, o.ings.map(x => tapOn(h('button.igc' + (S.ing === x.v ? '.used' : ''), { 'data-v': x.v }, T.token('ingredient', x.v, 46), h('b', null, '+' + x.heat), h('span', null, nameOf('ingredient', x.v))), () => { S.ing = x.v; $$('.igc', sub).forEach(y => y.classList.toggle('used', y.dataset.v === x.v)); T.changed(); })))); };
          f.options.forEach(o => { const m = opts[o.v]; let art = null, title = o.label, text = o.text, end = null;
            if (m) { title = m[0]; text = m[1]; } if (o.face) { art = h('span.pt.dieart', null, T.die(o.face, { size: 52, color: id === 'rune' ? 'moon' : null, pid: id === 'rune' ? null : v.me })); title = id === 'rune' ? 'Rune of ' + o.face : 'Show the ' + o.face; }
            if (id === 'mirrors' && f.key === 'mirror') { title = 'Mirror ' + o.v; text = 'Roll ' + plural(o.dice, 'die', 'dice') + (o.perk ? ', and a sure ' + PERK[o.perk] : '') + '.'; } if (o.strike != null) { title = 'Strike ' + o.strike; text = 'Guard ' + o.guard; end = dieRow([clamp(o.strike, 1, 6), clamp(o.guard, 1, 6)], v.me, 36); }
            if (o.dice && !Array.isArray(o.dice) && id === 'spire') end = dieRow(Array(o.dice).fill(6), v.me, 26);
            const b = T.plate({ art, title, text, end, on: S[f.key] === o.v, disabled: o.disabled || (o.ings && !o.ings.length), onTap: el2 => pick(o, el2) }); B.push(b); list.appendChild(b); if (S[f.key] === o.v) addRow(o); });
          box.append(list, sub);
        }
      } else if (f.type === 'player') box.appendChild(T.targets({ ids: f.options.map(o => o.v), value: S[f.key], extra: pid => { const o = f.options.find(x => x.v === pid); return o.dice ? dieRow(o.dice.map(n => clamp(n, 1, 6)), pid, 28) : null; }, onPick: x => { S[f.key] = x; T.changed(); } }));
      else if (f.type === 'number') { const mid = f.centre != null ? f.centre : Math.round((f.min + f.max) / (id === 'wager' ? 3 : 2)); if (S[f.key] == null) S[f.key] = clamp(mid, f.min, f.max); box.appendChild(T.stepper({ min: f.min, max: f.max, value: S[f.key], unit: f.unit || (id === 'wager' ? 'Stars' : id === 'warding' ? 'Light' : id === 'tug' ? 'is my secret number' : ''), ends: f.ends, onChange: n => { S[f.key] = n; T.changed(); } })); }
      else if (f.type === 'bids') { if (!Array.isArray(S[f.key]) || S[f.key].length !== f.lots.length) S[f.key] = f.lots.map(() => 0); const left = h('b'), rows = []; const upd = () => { const sum = S[f.key].reduce((a, b) => a + b, 0); left.textContent = f.budget - sum; rows.forEach((r, i) => { r.n.textContent = S[f.key][i]; r.dn.disabled = !S[f.key][i]; r.up.disabled = sum >= f.budget; r.el.classList.toggle('on', S[f.key][i] > 0); }); };
        box.appendChild(h('div.purse', null, icon('coin', 22), left, h('span', null, 'Moonbeams left')));
        f.lots.forEach((l, i) => { const r = { n: h('b.sp-n.sm') }; const mv = d => { const sum = S[f.key].reduce((a, b) => a + b, 0); if (d > 0 && sum >= f.budget || d < 0 && !S[f.key][i]) return; S[f.key][i] += d; snd('point', { vol: .5, pitch: 1 + S[f.key][i] * .05 }); buzz(5); upd(); T.changed(); }; r.dn = h('button.sp-b.sm', { 'aria-label': 'Less', html: Art.icon('minus', 20), onclick: () => mv(-1) }); r.up = h('button.sp-b.sm', { 'aria-label': 'More', html: Art.icon('plus', 20), onclick: () => mv(1) }); r.el = h('div.pl.lot', null, h('span.pl-a', null, painted('lot', l.v)), h('span.pl-b', null, h('span.pl-t', null, l.label), h('span.pl-x', null, l.text)), h('span.pl-e.bid', null, r.dn, r.n, r.up)); rows.push(r); box.appendChild(r.el); }); upd(); }
      else if (f.type === 'nudges') { S[f.key] = S[f.key] || []; const w = h('div.ndg.big'); const paint = () => { w.innerHTML = ''; const L = S[f.key], sky = f.sky + L.reduce((a, m) => a + m.dir, 0); w.append(h('div.sky', null, h('span', null, 'The sky'), h('b', null, String(sky)), h('span', null, v.ch.data.mine && v.ch.data.mine.target != null ? 'you want ' + v.ch.data.mine.target : ''))); const rw = h('div.row.center'); f.dice.forEach((d, i) => { const n = L.filter(m => m.die === i).reduce((a, m) => a + m.dir, 0); const mv = dir => { const j = L.findIndex(m => m.die === i && m.dir === -dir); if (j >= 0) L.splice(j, 1); else if (L.length < f.max && (L.length < f.free || L.length - f.free < v.you.sparks) && d + n + dir >= 1 && d + n + dir <= 6) L.push({ die: i, dir }); snd('tick'); paint(); T.changed(); }; rw.appendChild(h('div.ndg-d', null, h('button.sp-b.sm', { 'aria-label': 'Up', html: Art.icon('plus', 20), onclick: () => mv(1) }), T.die(clamp(d + n, 1, 6), { size: 64, pid: v.me }), h('button.sp-b.sm', { 'aria-label': 'Down', html: Art.icon('minus', 20), onclick: () => mv(-1) }))); }); const extra = Math.max(0, L.length - f.free); w.append(rw, h('p.t-small.center', null, L.length ? plural(L.length, 'nudge') + (extra ? ', ' + plural(extra, 'Spark') : ', free') : 'The first nudge is free. More cost a Spark each.')); }; paint(); box.appendChild(w); }
      else if (f.type === 'flag') { const b = T.plate({ art: h('span.pt.icart', null, icon('eye', 30)), title: f.label, text: id === 'beast' ? 'Roll one die for private clues: 1 to 4 rules out one ingredient, 5 or 6 rules out two.' : '', on: !!S[f.key], onTap: b2 => { S[f.key] = !S[f.key]; b2.setOn(S[f.key]); if (S[f.key]) { fields.filter(x => x.type === 'one' && !x.optional).forEach(x => { S[x.key] = null; }); $$('.fld .igc.used', el).forEach(x => { if (x.closest('.fld').dataset.k !== 'test') x.classList.remove('used'); }); } T.changed(); } }); f.btn = b; box.appendChild(b); }
      else if (f.type === 'choice') { S.sub = S.sub || clone(f.current) || {}; T.fields(f.fields, S.sub, box, c, v); }
      if (f.type === 'flag') el.prepend(box); else el.appendChild(box);
    }
    const flagOn = () => flag && S[flag.key];
    return {
      valid: () => fields.every(f => f.type === 'flag' || f.optional || (f.type === 'choice') || (flagOn() && f.type === 'one') || (S[f.key] != null)) && !(flag && !S[flag.key] && fields.some(f => f.type === 'one' && !f.optional && S[f.key] == null)) && !(S.act === 'add' && !S.ing),
      value: () => { const o = {}; for (const f of fields) { if (f.type === 'choice') { const cv = {}; for (const g of f.fields) cv[g.key] = S.sub[g.key]; Object.assign(o, cv); } else if (S[f.key] != null && S[f.key] !== false) o[f.key] = S[f.key]; } if (S.act === 'add' && S.ing) o.ing = S.ing; return o; }
    };
  };
  const ASKCH = { duel: 'Strike or guard?', spire: 'How will you fly this lap?', pantry: 'Stay, or slip out?', wager: 'How many Stars on all the dice, shown and hidden?', market: 'Where do your Moonbeams go?', mirrors: 'Which mirror do you step into?', beast: 'Sniff it out, or guess now?', tug: 'Your secret number for the sky', cauldron: 'Your next move at the cauldron', warding: 'How much Light do you pour in?', rune: 'Which rune will you claim?' };
  GEN.steps.fields = (T, c, v) => {
    const el = h('div.gen'), F = T.fields(c.fields || [], T.sel, el, c, v), id = v.ch && v.ch.id;
    T.say(c.type === 'choose' && id ? (id === 'tug' && c.sub === 'nudge' ? 'Nudge your dice, pull the sky' : ASKCH[id]) : c.type === 'show' ? 'Show the table one die' : c.title || '');
    return { el, valid: F.valid, value: F.value, hint: 'Make your choice first' };
  };
  GEN.steps.ready = (T, c, v) => ({ el: h('div.gen.center', null, h('p.t-body', null, c.type === 'talk' ? 'Bluff, boast and bargain. Then lock your guess.' : 'Ready when you are.')), kind: 'ready', label: 'Ready', valid: () => true });
  GEN.steps.talk = (T, c, v) => { T.say('Table talk: persuade them, or mislead them'); const el = h('div.gen'); if (v.ch && v.ch.shown) el.appendChild(h('div.talkr', null, T.order().map(p => { const s = v.ch.shown[p.id]; return h('div.talk', null, T.avatar(p.id, 44), h('b', null, T.name(p.id)), s && s.face ? T.die(s.face, { size: 44, pid: p.id }) : null); }))); if (v.ch && v.ch.rolls[v.me]) el.appendChild(h('div.minehid', null, h('span.lbl', null, 'Under your hand'), dieRow(v.ch.rolls[v.me].dice, v.me, 54))); return { el, kind: 'ready', label: 'I have my number', valid: () => true }; };
  GEN.steps.tweak = (T, c, v) => T.tweakCtl(c, {});
  GEN.steps.commit = (T, c, v) => { T.say('Hurl how many Moon dice?'); const S = T.sel; if (S.dice == null) S.dice = Math.min(c.resolve, Math.ceil(c.resolve / Math.max(1, v.fin.tolls - v.fin.toll + 1))); return { el: h('div.gen', null, h('div.heart', null, h('span', null, 'The Heart'), h('b', null, String(c.heart))), T.stepper({ min: 0, max: c.resolve, value: S.dice, unit: n => 'of ' + c.resolve + ' Resolve', ends: ['Save it', 'All in'], onChange: n => { S.dice = n; T.changed(); } })), valid: () => true, value: () => ({ dice: S.dice }) }; };

  /* what a rival chose, in one line: for the Second Look and the sealed letters */
  T.choiceText = (id, x, v) => { if (!x) return ''; if (x.strike != null) { const o = (v.ch && v.ch.vals || {})[x.__p] || []; return 'Strike ' + (o[x.strike] != null ? o[x.strike] : '') + (x.target ? ' at ' + (isMe(x.target) ? 'you' : P(x.target).name) : ''); } if (x.move) return META.spire.opts[x.move][0]; if (x.act) return ((META[id].opts || {})[x.act] || [cap(x.act)])[0] + (x.ing ? ' ' + nameOf('ingredient', x.ing) : ''); if (x.guess != null) return id === 'beast' ? (x.guess === true ? 'Guesses' : nameOf('ingredient', x.guess)) : x.guess + ' Stars'; if (x.guessed) return 'Guesses'; if (x.sniff) return 'Sniffs'; if (x.bids) return x.bids.join(' · '); if (x.mirror) return 'Mirror ' + x.mirror; if (x.light != null) return x.light + ' Light'; if (x.rune != null) { const f = v.ch && v.ch.offer && v.ch.offer[x.rune]; return 'Rune ' + (f || x.rune + 1); } if (x.target != null) return 'Number ' + x.target; if (x.nudges) return x.nudges.length ? plural(x.nudges.length, 'nudge') : 'No nudge'; if (x.dice != null) return plural(x.dice, 'die', 'dice'); return ''; };
  T.peekCards = (info, v, id) => h('div.peeks', null, Object.keys(info).map(p => { const x = info[p]; let t; if (typeof x === 'number') t = plural(x, 'die', 'dice'); else if (x.commit != null) t = plural(x.commit, 'die', 'dice'); else t = T.choiceText(id, Object.assign({ __p: p }, x.choice), v); return h('div.peekc', null, T.avatar(p, 50), h('div', null, h('span.lbl', null, P(p).name + ' has sealed'), h('b', null, t || '…'))); }));
  GEN.steps.peek = (T, c, v) => {
    T.say('Your Second Look: keep your choice, or change it'); snd('glow', { vol: .6 }); const id = v.ch && v.ch.id, el = h('div.gen.look', null, h('span.lk-eye', { html: Art.icon('eye', 44) }), T.peekCards(c.info || {}, v, id));
    const S = T.sel; const own = v.ch && v.ch.choices[v.me]; if (!S.__p) { Object.assign(S, clone(own || (v.fin && v.fin.rd ? { dice: v.fin.rd.commit[v.me] } : {}))); S.__p = 1; } const orig = JSON.stringify(own || {}); const F = T.fields(c.fields || [], S, el, c, v);
    return { el, valid: F.valid, value: () => { const x = F.value(); return v.phase === 'challenge' && JSON.stringify(x) === orig ? null : x; }, label: () => T.ctl && T.ctl.touched ? 'Change it' : 'Keep my choice' };
  };
  GEN.steps.react = (T, c, v) => { T.say('Undertow: change your mind, now that you have seen it all'); const el = h('div.gen'), f = (c.fields || [])[0]; if (!f) return { el, valid: () => true, value: () => null, label: 'Go on' }; if (f.type !== 'choice') { const F = T.fields(c.fields, T.sel, el, c, v); return { el, valid: F.valid, value: F.value }; } const F = T.fields([f], T.sel, el, c, v); return { el, valid: F.valid, value: () => { const x = F.value(), o = {}; o[f.only] = x[f.only]; return o; }, label: () => T.ctl && T.ctl.touched ? 'Change it' : 'Keep my choice' }; };
  GEN.steps.loot = (T, c, v, B) => PHS.corridor.steps.loot(T, c, v, B);   // a find won inside a challenge (a Market Lot) is picked as in the Corridor
  GEN.steps.shush = (T, c, v) => { T.say(null); return { el: h('div.gen.center', null, h('span.lk-eye.gl', { html: Art.icon('hush', 54) }), h('div.t-title', null, 'Stolen Voices'), h('p.t-body', null, 'You came last, so the Choir obeys you. Whose voice will it take?'), T.targets({ ids: c.fields[0].options.map(o => o.v), value: T.sel.target, onPick: x => { T.sel.target = x; T.changed(); } })), valid: () => !!T.sel.target, value: () => ({ target: T.sel.target }), label: () => T.sel.target ? 'Shush ' + P(T.sel.target).name : 'Shush' }; };
  GEN.steps.hunger = (T, c, v) => { T.say(null); const S = T.sel, B = []; return { el: h('div.gen', null, h('div.stack.center', null, h('span.mo-p.sm', null, painted('villain', 'moth')), h('div.t-title', null, 'She is thirsty'), h('p.t-body', null, 'The Moth Queen drinks one of your potions. Which?')), h('div.plates', null, c.fields[0].options.map(o => { const b = T.plate({ art: ['potion', o.id], title: o.label, text: T.magic('potion', o.id), on: S.potion === o.v, onTap: el => { S.potion = o.v; B.forEach(x => x.setOn(x === el)); T.changed(); } }); B.push(b); return b; }))), valid: () => !!S.potion, value: () => ({ potion: S.potion }), label: 'Give it up' }; };
  const WATCH = { shush: ['hush', st => P(st.who[0]).name + ' is choosing whose voice to steal'], hunger: ['potion', st => 'The Moth Queen is at the potion shelf'], loot: ['bag', st => join(st.who.map(T.name)) + (st.who.length > 1 ? ' are' : ' is') + ' choosing their finds'], peek: ['eye', () => 'Someone is taking a second look…'], react: ['swap', st => join(st.who.map(T.name)) + (st.who.length > 1 ? ' are' : ' is') + ' changing course'], choose: ['quill', st => 'The others are deciding'], tweak: ['star', () => 'Last-moment magic…'], commit: ['dice', () => 'Dice are being counted'] };
  GEN.watch = (T, st, v) => { const w = WATCH[st.type] || ['clock', () => 'One moment…']; const txt = w[1](st); T.say(null); return { el: h('div.gen.watch' + (T.board ? '.small' : ''), null, h('span.lk-eye', { html: Art.icon(w[0], T.board ? 34 : 54) }), h('p', null, txt)), text: st.type === 'loot' ? 'A moment for the lucky ones' : st.who.length ? T.waitText(v) : 'Hold your breath' }; };

  /* ---- the generic board and its beats */
  GEN.mount = (T, v) => { const B = T.circle(v); B.isCircle = true; B.hidesRivals = true; B.sync = v2 => { const st = v2.step; B.update(v2); if (v2.ch) { for (const p of v2.players) { const r = v2.ch.rolls[p.id]; if (r && st && !['choose', 'show'].includes(st.type)) B.dice(p.id, r.dice.concat(r.extra || []), { type: r.type === 'moon' ? 'd12' : 'd6' }); const sc = genScore(v2, p.id); if (sc != null) B.score(p.id, sc); B.held(p.id, genHeld(v2, p.id)); } if (st && st.type === 'choose') { for (const p in B.seats) B.seats[p].dice.innerHTML = ''; if (v2.ch.id === 'tug' && v2.ch.data.dice) { B.el.classList.remove('letters'); for (const p in v2.ch.data.dice) B.dice(p, v2.ch.data.dice[p]); } } } if (v2.fin) for (const p of v2.players) { B.score(p.id, v2.fin.res[p.id] + ' left'); const r = v2.fin.rd && v2.fin.rd.rolls && v2.fin.rd.rolls[p.id]; if (r && st && st.type === 'tweak') B.dice(p.id, r.dice.concat(r.extra || []), { type: 'd12' }); } }; return B; };
  const genHeld = (v, p) => { const d = v.ch.data || {}; if (d.runes && d.runes[p]) { const r = dieRow([], p); r.dataset.k = 'r' + d.runes[p].join(''); d.runes[p].forEach(f => r.appendChild(T.die(f, { size: 22, color: 'moon' }))); return r; } if (d.bag) return d.inside && !d.inside[p] ? 'Slipped out' : 'Bag: ' + d.bag[p]; if (d.light) return d.light[p] + ' Light left'; if (v.ch.id === 'beast') return d.out && d.out[p] ? 'Has guessed' : d.tested && d.tested[p] ? 'Tested ' + d.tested[p] : ''; if (d.state && d.state[p] && d.state[p] !== 'in') return d.state[p] === 'out' ? 'Settled' : cap(d.state[p]); return ''; };
  const genScore = (v, p) => { const d = v.ch && v.ch.data; if (!d) return null; const m = d.score || d.dist || d.heat || d.pts || d.bank; return m && typeof m === 'object' ? m[p] : null; };
  const rollsOf = b => { const e = b.main || {}; if (e.t === 'moon-roll') return Object.fromEntries(Object.keys(e.rolls).map(p => [p, { dice: e.rolls[p] }])); if (e.rolls) return e.rolls; if (e.t === 'wager-dice') return { [e.p]: { dice: e.dice } }; if (e.t === 'pantry-roll') return Object.fromEntries(Object.keys(e.shelf).map(p => [p, { dice: [e.shelf[p]] }])); if (e.t === 'tug-roll') return Object.fromEntries(Object.keys(e.dice).map(p => [p, { dice: e.dice[p] }])); return null; };
  GEN.beats.reveal = async (T, b, B) => {
    const e = b.find('reveal') || b.main, v = b.ch ? Object.assign({}, T.v, { ch: b.ch }) : T.v; if (!e) return; T.say(null); const ch = e.choices || (e.commit ? Object.fromEntries(Object.keys(e.commit).map(p => [p, { dice: e.commit[p] }])) : {}); if (B && B.isCircle) { for (const p in B.seats) { B.value(p, ''); if (ch[p]) B.seal(p, true); } B.el.classList.add('letters'); for (const p in ch) { let x = ch[p], t = T.choiceText(e.id, Object.assign({ __p: p }, x), v); if (e.id === 'market' && x.bids) t = x.bids.join(' · '); const rf = x.rune != null && v.ch && v.ch.offer ? v.ch.offer[x.rune] : null; B.face(p, rf && e.id === 'rune' ? T.die(rf, { size: 32, color: 'moon' }) : h('b', null, t || 'Sealed')); } }
    snd('heartbeat', { vol: .8 }); buzz(H.heart); await b.wait(620); snd('drumroll', { vol: .35 }); await b.wait(1050);
    if (B && B.isCircle) B.open(Object.keys(ch)); snd('reveal'); snd('flip'); buzz(H.double); await b.wait(1750); await T.playCasts(b, b.all('cast').filter(x => x.when !== 'tweak'));
  };
  GEN.beats.roll = async (T, b, B) => {
    const R = rollsOf(b), e = b.main; if (B && B.isCircle && R) {
      const slots = []; for (const p in R) { const r = R[p]; if (!r || !r.dice) continue; const type = e.t === 'moon-roll' || e.type === 'moon' ? 'd12' : 'd6'; B.dice(p, r.dice, { type }).forEach((d, i) => slots.push({ el: d, face: r.dice[i], type, color: type === 'd12' ? 'moon' : T.dieColor(p), main: isMe(p), delay: i * 60 })); }
      T.say(isMe(Object.keys(R)[0]) && Object.keys(R).length === 1 ? 'Your dice, for your eyes only' : null); for (const p in R) B.value(p, ''); if (slots.length) await T.roll(slots, { duration: 1700 }); b.hurry(); for (const p in R) { if (R[p].dice && R[p].dice.length > 1 && e.t !== 'wager-dice') B.value(p, String(R[p].dice.reduce((a, x) => a + x, 0))); }
    } else if (e) { const ds = e.t === 'rune-offer' ? e.offer : e.t === 'ward-roll' ? e.strength : null; if (ds) { const row = h('div.dpk.wide'), els = ds.map(() => T.die(1, { size: 54, color: e.t === 'ward-roll' ? 'sick' : 'moon' })); row.append(...els); T.ctlEl.innerHTML = ''; T.ctlEl.appendChild(row); T.say(e.t === 'ward-roll' ? 'The villain strikes for ' + e.total : 'New runes on the loom'); await T.roll(els.map((x, i) => ({ el: x, face: ds[i], color: e.t === 'ward-roll' ? 'sick' : 'moon', main: i === 0, delay: i * 70 })), { duration: 1700 }); b.hurry(); await b.sleep(900); } }
    await b.sleep(400); if (b.events.some(x => ['surge', 'fizzle'].includes(x.t))) await T.playLuck(b, B);
  };
  GEN.beats.tweaks = async (T, b, B) => { await T.playTweaks(b, B); };
  const LINE = { spire: e => 'Lap ' + e.round + ' is flown', wager: e => 'The gargoyles count ' + e.actual + ' Stars', tug: e => 'The sky settles at ' + e.sky, 'tug-nudge': e => 'The nudges land: the sky is ' + e.sky, beast: e => 'The beast craved ' + nameOf('ingredient', e.craving), mirrors: () => 'The mirrors pay out', pantry: e => 'The golem is at ' + e.snore, 'golem-wakes': () => null, cauldron: () => 'The heat climbs', market: e => e.wins.length ? 'Going, going, gone' : 'Nobody bought a thing', rune: e => e.rolloffs && e.rolloffs.length === 1 ? P(e.rolloffs[0].winner).name + ' wins the ' + e.rolloffs[0].face + '-rune' : 'The runes are woven', ward: e => 'Wave ' + e.wave, 'beast-round': () => 'The beast sulks on' };
  /** a private note only you can see: T.clue(title, [{id, no}], text, b?) shows ingredient tokens, crossed out when `no` */
  T.clue = async (title, items, text, b) => { const c = h('div.clue', { role: 'status' }, h('span.lbl', null, title), h('div.row.center', null, items.map(x => h('span.clue-i' + (x.no ? '.no' : ''), null, T.token('ingredient', x.id, 58), h('b', null, nameOf('ingredient', x.id))))), h('p', null, text)); T.el.appendChild(c); snd('page'); buzz(H.tap || 12); const go = () => { c.classList.add('out'); setTimeout(() => c.remove(), 420); }; if (b) { await b.sleep(2300); go(); } else setTimeout(go, 2300); return c; };
  GEN.beats.score = async (T, b, B) => {
    T.ctlEl.innerHTML = ''; await T.playTweaks(b, B); const e = b.main, v = T.v; if (!e) return; const R = e.rolls; if (R && B && B.isCircle) for (const p in R) { const r = R[p]; if (!r || !r.dice) continue; B.dice(p, r.dice.concat(r.extra || [])); (r.chains || []).forEach(c => c.forEach(f => B.add(p, f))); }
    const d = e.moves && !Array.isArray(e.moves) ? e.moves : e.gain || e.scored || e.gained || (e.t === 'cauldron' ? null : e.score), tot = e.dist || e.bags || (e.t === 'cauldron' ? e.heat : null) || (e.scored ? e.score : null);
    if (d && B && B.isCircle) { for (const p in d) if (typeof d[p] === 'number') B.value(p, '+' + d[p], isMe(p) ? 'me' : ''); snd('count'); } const ln = LINE[e.t]; T.say(ln ? ln(e) : null); await b.sleep(900); if (tot && B && B.isCircle) for (const p in tot) B.score(p, tot[p], true);
    if (e.t === 'golem-wakes') { snd('surge'); T.banner('It wakes!', e.caught.length ? join(e.caught.map(T.name)) + ' dropped everything' : 'Nobody was caught', 'bad', 1800); buzz([60, 40, 60, 40, 200]); T.stage.classList.add('shake'); setTimeout(() => T.stage && T.stage.classList.remove('shake'), 600); } const lots = e.t === 'market' && b.ch && b.ch.data && b.ch.data.lots; if (lots) T.ctlEl.replaceChildren(h('div.gen', null, h('div.plates', null, lots.map((l, i) => { const w = e.wins.find(x => x.lot === l); return vars(T.plate({ art: ['lot', l], title: C.lots[l].name, text: w ? T.name(w.p) + (isMe(w.p) ? ' win' : ' wins') + ' it for ' + w.bid : 'No buyer tonight', end: w ? T.avatar(w.p, 40) : null, on: !!w && isMe(w.p) }), { '--i': i }); }))));
    if (e.t === 'ward') T.banner(e.hold ? 'The ward holds' : 'The ward breaks', e.ward + ' Light against ' + e.strength, e.hold ? 'gold' : 'bad', 1900);
    for (const x of b.events.filter(x => (x.t === 'beast-clue' || x.t === 'beast-test') && isMe(x.p))) await T.clue(x.t === 'beast-test' ? 'You tested' : 'Your nose tells you', x.t === 'beast-test' ? [{ id: x.ing, no: !x.yes }] : x.craving ? [{ id: x.craving }] : (x.not || []).map(id => ({ id, no: true })), x.t === 'beast-test' ? (x.yes ? 'It craves this one!' : 'Not this one.') : x.craving ? 'It craves this one!' : x.not && x.not.length ? 'It wants none of these.' : 'Nothing new.', b);
    b.hurry(); await b.wait(3600);
  };
  GEN.beats.strike = async (T, b, B) => { const e = b.find('strike'); if (!e) return; T.ctlEl.innerHTML = ''; if (B && B.isCircle) for (const p in e.rolls || {}) { B.dice(p, e.rolls[p].dice, { type: 'd12' }); (e.rolls[p].chains || []).forEach(c => c.forEach(f => B.add(p, f, { type: 'd12' }))); } await T.playTweaks(b, B); T.say('The bell answers'); for (const x of e.blows || []) { if (B && B.isCircle) B.value(x.p, String(x.dmg), isMe(x.p) ? 'me' : ''); snd('hit', { vol: .6 }); await b.sleep(260); } T.banner('The Heart: ' + Math.max(0, e.heartAfter), null, e.heartAfter <= 0 ? 'gold' : 'gloam', 2200); snd('gong'); buzz(H.roll); await b.sleep(2300); b.hurry(); await b.wait(4500); };
  GEN.beats.omen = async (T, b) => { const e = b.find('toll') || {}; T.say(null); T.banner('Toll ' + e.n, 'The Heart stands at ' + e.heart, 'gloam', 2400); snd('gong'); buzz(H.roll); await b.wait(2600); };

  /* 'over' until the ending is built: the standings, lit from last to first */
  GEN.over = (T, v) => {
    const r = v.result || {}, st = (r.standings || []).slice(), nm = x => x.p || x.id || x, el = h('div.over', null, h('span.lbl', null, 'The Lantern Cup goes to'), h('div.win', null, T.avatar(v.winner, 110), h('div.t-hero.gold-text', null, P(v.winner).name)));
    const list = h('div.res'); (st.length ? st.map(nm) : v.players.slice().sort((a, b) => b.glow - a.glow).map(p => p.id)).forEach((p, i) => list.appendChild(vars(h('div.res-r' + (i ? '' : '.first') + (isMe(p) ? '.me' : ''), null, h('b.res-n', null, ord(i + 1)), T.avatar(p, 42), h('div.res-m', null, h('b', null, T.name(p)), h('span', null, P(p).ambition ? nameOf('ambition', P(p).ambition) : '')), h('b.res-g', null, icon('flame', 18), String(P(p).glow))), { '--i': i, '--pc': T.color(p).c })));
    el.appendChild(list); if (v.host === v.me) el.appendChild(h('div.stack', null, h('button.btn.big.block', { onclick: () => { snd('tap'); Net.send('rematch', {}); } }, 'Another evening'))); else el.appendChild(h('p.t-small.center', null, P(v.host).name + ' can start another evening.'));
    setTimeout(() => { snd('success'); try { Art.fx.confetti(); } catch (e) {} }, 400); return el;
  };

  /* ================================================================== THE CHALLENGE TITLE CARD */
  GEN.steps.brief = (T, c, v) => {
    const id = v.term.timetable[v.term.ci], d = CHS[id] || {}, m = META[id] || {}, x = C.challenges[id], pitch = d.pitch || m.pitch || [x.text || '', '']; T.say(null); T.showRivals(true);
    const demo = h('div.demo'), br = v.term.brightest, one = br.length === 1 ? br[0] : null;
    const el = h('div.brief', null, h('div.bf-sp'), h('div.bf-h', null, h('span.lbl', null, 'Challenge ' + (v.term.ci + 1) + ' of ' + v.term.nch + ' · ' + (C.families[x.family] || cap(x.family || ''))), h('h1.bf-t.gold-text', null, x.name)), h('div.bf-p', null, h('p', null, pitch[0]), pitch[1] ? h('p', null, pitch[1]) : null), demo, h('p.bf-c', null, d.caption || m.caption || ''), UI.guide && UI.GuideData && UI.GuideData.games.some(x => x.id === id) ? h('button.link-btn.bf-ex', { onclick: () => { snd('tap'); UI.guide.open(id, { tab: 'example' }); } }, 'See a full example') : null,
      br.length ? h('div.bfb' + (br.includes(v.me) ? '.me' : ''), null, h('span.sig', { html: `<svg viewBox="0 0 100 100">${Art.motif(MOTIF.villain[v.term.villain], { a: '#d9b2ff', b: '#8b4fc4', ink: '#1a0826', glow: '#f3e4ff' })}</svg>` }), h('span', null, br.includes(v.me) ? (one ? 'You shine brightest, and it has noticed. Finish first for ' + (v.term.modifier === 'rivalry' ? '2 Sparks.' : 'a Spark.') : 'You are among the brightest. Finish first for ' + (v.term.modifier === 'rivalry' ? '2 Sparks.' : 'a Spark.')) : (one ? P(one).name + ' shines brightest. ' : join(br.map(T.name)) + ' shine brightest. ') + 'Beat them for +' + (v.term.modifier === 'rivalry' ? k('RIVAL_BOUNTY', 2) : k('BOUNTY', 1)) + ' Glow.')) : null);
    let stop = null, dead = false; const t0 = setTimeout(() => { if (dead) return; try { if (d.demo) stop = d.demo(demo, T); else demo.remove(); } catch (e) { console.error('demo', e); } }, 900);
    if (c.opensAt > now() - 2500 && !c.done) { snd('gong', { vol: .55 }); snd('whoosh', { vol: .4 }); T.el.classList.add('titlein'); setTimeout(() => T.el && T.el.classList.remove('titlein'), 1500); }
    return { el, kind: 'ready', label: 'I am ready', valid: () => true, quiet: true, destroy() { dead = true; clearTimeout(t0); if (stop) try { stop(); } catch (e) {} } };
  };
  /** Helper for demos: runs an async function over and over until stopped. fn(s) with `await s(ms)`; s.scene(el) clears the stage first. */
  T.loop = (el, fn) => { let dead = false, timers = []; const s = ms => new Promise((r, j) => { const t = setTimeout(() => dead ? j(CANCEL) : r(), calm() ? Math.min(ms, 900) : ms); timers.push(t); }); (async () => { try { while (!dead) { el.innerHTML = ''; await fn(s); await s(900); } } catch (e) { if (e !== CANCEL) console.error('demo', e); } })(); return () => { dead = true; timers.forEach(clearTimeout); }; };

  /* ================================================================== THE CHALLENGE RESULTS */
  PHS.challenge = { beats: { awards: async (T, b) => {
    const e = b.find('awards'); if (!e) return; const v = T.v, rows = e.rows.slice().sort((a, c) => c.pos - a.pos || c.end - a.end || a.score - c.score), top = e.rows.filter(r => r.pos === 1), d = CHS[e.id] || {};
    closeBoard(); T.scene('challenge', e.id, 'dim'); T.showRivals(false); T.say(null); boardKey = 'results';
    const el = h('div.results', null, h('div.rs-h', null, h('span.lbl', null, nameOf('challenge', e.id)), h('div.t-title', null, 'And the light goes to…'))), list = h('div.res', { 'data-n': rows.length }), R = {}; el.appendChild(list); T.boardEl.appendChild(el);
    e.rows.slice().sort((a, c) => a.pos - c.pos || c.score - a.score).forEach((r, i) => { const nt = []; if (r.bounty) nt.push('Bounty +' + r.bounty); if (r.lowlight) nt.push('Lowlight +' + r.lowlight); if (r.starlure) nt.push('Starlure +' + r.starlure); if (r.defiance) nt.push('Defiance: +' + plural(r.defiance, 'Spark')); if (r.spark) nt.push('+' + plural(r.spark, 'Spark')); if (r.ings) nt.push(nt.length > 1 ? 'any herb' : 'a herb of choice'); if (r.mirror) nt.push('copied ' + P(r.mirror).name);
      const g = h('b.res-g', null, '+' + r.glow), more = (r.bounty || 0) + (r.lowlight || 0) + (r.starlure || 0);
      const row = R[r.p] = vars(h('div.res-r.hid' + (r.pos === 1 ? '.first' : '') + (isMe(r.p) ? '.me' : ''), { 'data-at': r.p }, h('b.res-n', null, ord(r.pos)), T.avatar(r.p, 44), h('div.res-m', null, h('b', null, T.name(r.p)), h('span', null, (d.note ? d.note(r, e) : '') || plural(r.score, 'point')), nt.length ? h('em', null, nt.join(' · ')) : null), g), { '--pc': T.color(r.p).c, '--i': i }); row.g = g; row.total = r.glow + more; list.appendChild(row); });
    const old = Object.assign({}, shown.glow), step = Math.min(620, 1900 / rows.length); snd('drumroll', { vol: .3 }); await b.wait(250);
    for (let i = 0; i < rows.length; i++) { const r = rows[i], row = R[r.p], first = r.pos === 1; if (first && i && rows[i - 1].pos !== 1) await b.sleep(420); row.classList.remove('hid'); anim(row, first ? [{ transform: 'scale(.8) translateY(20px)', opacity: 0 }, { transform: 'scale(1.05)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }] : [{ transform: 'translateX(-40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: first ? 620 : 420 }); snd(first ? 'success' : 'land', { vol: first ? .9 : .4, pitch: 1 + i * .08 }); if (first) { const p = Art.fx.center(row); Art.fx.burst(p.x, p.y, { color: '#ffd27a', count: 26, radius: 150 }); if (isMe(r.p)) buzz(H.surge); } else if (isMe(r.p)) buzz(12);
      if (row.total) T.flyGlow(row.g, r.p, row.total, { }); await b.sleep(step); }
    b.hurry(); void old; void top; await b.sleep(400); const br = v.term.brightest, was = shown.bright; if (br.join() !== was.join()) { const c = br[0]; if (c && !was.includes(c) && R[c]) { const tag = h('span.rs-b', null, isMe(c) ? 'It sees you now' : 'Now the brightest'); R[c].appendChild(tag); anim(tag, [{ opacity: 0, transform: 'translateY(8px) scale(.7)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,1.5,.4,1)' }); snd('whisper'); } } await b.wait(b.ms + 1500);
  } } };

  /* ================================================================== THE ARRIVAL */
  const hue = id => (Art.HOUSES && Art.HOUSES[id]) || { c: '#c8892f', d: '#3a2410', l: '#ffd890' };
  const flame = c => `<svg viewBox="0 0 60 90" class="flm" aria-hidden="true"><defs><radialGradient id="fl${c.slice(1)}" cx=".5" cy=".72" r=".62"><stop offset="0" stop-color="#fff8e2"/><stop offset=".32" stop-color="#ffdf94"/><stop offset=".68" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs><path d="M30 2c4 16 20 27 20 50 0 18-9 32-20 32S10 70 10 52C10 38 20 34 22 22c6 5 9 9 9 16 3-9 3-22-1-36z" fill="url(#fl${c.slice(1)})"/></svg>`;
  UI.registerPhase('rite', {
    steps: {
      rite(T, c, v) {
        const S = T.sel, opts = c.fields[0].options, B = {}; T.showRivals(true);
        const el = h('div.rite', null, h('div.stack.center', { style: { gap: '6px' } }, h('span.lbl', null, 'The Lantern Rite'), h('div.t-title', null, 'Two flames lean towards you'), h('p.t-body', null, 'Choose the house you will carry tonight.')));
        const row = h('div.rite-r'); opts.forEach((o, i) => { const u = hue(o.v), x = C.houses[o.v]; const b = B[o.v] = vars(tapOn(h('button.rc' + (S.house === o.v ? '.on' : ''), { 'aria-pressed': String(S.house === o.v) }, h('span.rc-f', { html: flame(u.c) }), h('span.rc-m', null, houseEl(o.v, 132)), h('b.rc-n', null, x.name), h('span.rc-p', null, x.powerName), h('span.rc-t', null, HOUSE_SHORT[o.v] || x.text)), () => { if (T.ctl && T.ctl.locked) return; S.house = o.v; for (const k2 in B) { B[k2].classList.toggle('on', k2 === o.v); B[k2].setAttribute('aria-pressed', String(k2 === o.v)); } el.classList.add('picked'); snd('ignite', { vol: .8, pitch: 1 + i * .12 }); buzz(H.double); const p = Art.fx.center($('.rc-f', b)); Art.fx.sparkle(p.x, p.y, { color: u.l, count: 16 }); T.changed(); }), { '--hc': u.c, '--hl': u.l, '--hd': u.d, '--i': i }); row.appendChild(b); });
        if (S.house) el.classList.add('picked'); el.appendChild(row);
        return { el, valid: () => !!S.house, value: () => ({ house: S.house }), label: () => S.house ? 'Join ' + C.houses[S.house].name : 'Choose a flame', hint: 'Tap one of the two flames', lockedLabel: 'Your lantern is lit' };
      }
    },
    beats: {
      async rite(T, b) {
        const e = b.find('rite'); if (!e) return; closeBoard(); boardKey = 'rite-reveal'; T.showRivals(false); T.scene('backdrop', 'portrait', 'play'); const ord2 = T.order().map(p => p.id).filter(p => e.houses[p]), el = h('div.sorted', { 'data-n': ord2.length }, h('span.lbl', null, 'The Lantern Rite'), h('div.t-title', null, 'The lanterns are lit')), g = h('div.sorted-g'); el.appendChild(g); T.boardEl.appendChild(el);
        const cell = {}; ord2.forEach(p => { const u = hue(e.houses[p]); g.appendChild(cell[p] = vars(h('div.so' + (isMe(p) ? '.me' : ''), { 'data-at': p }, h('span.so-m', null, houseEl(e.houses[p], 92)), h('span.so-a', null, T.avatar(p, 40)), h('b', null, T.name(p)), h('span', null, C.houses[e.houses[p]].name)), { '--hc': u.c, '--hl': u.l })); });
        const list = ord2.slice(1).concat(ord2.slice(0, 1)), st = 1500 / list.length; await b.wait(300);
        for (const p of list) { cell[p].classList.add('lit'); snd('ignite', { vol: isMe(p) ? .9 : .5, pitch: isMe(p) ? 1 : 1.2 }); const q = Art.fx.center(cell[p]); Art.fx.sparkle(q.x, q.y - 10, { color: hue(e.houses[p]).l, count: isMe(p) ? 24 : 10 }); if (isMe(p)) buzz(H.double); await b.sleep(st); }
        await b.wait(3600);
      }
    }
  });

  UI.registerPhase('draft', {
    steps: {
      draft(T, c, v) {
        const S = T.sel, sp = c.fields[0], am = c.fields[1], n = sp.min; S.spells = S.spells || []; S.page = S.page || 1; const el = h('div.dr'); T.showRivals(false);
        const paint = way => {
          el.innerHTML = '';
          if (S.page === 1) {
            const cards = h('div.dr-c', { 'data-n': sp.options.length }); el.append(h('div.stack.center', { style: { gap: '4px' } }, h('span.lbl', null, 'Pack your satchel'), h('div.t-title', null, 'Keep ' + (n === 2 ? 'two' : n) + ' spells')), cards);
            sp.options.forEach((o, i) => { const on = S.spells.includes(o.v), s = C.spells[o.id]; const card = vars(tapOn(h('button.sc' + (on ? '.on' : S.spells.length >= n ? '.dim' : ''), { 'aria-pressed': String(on) }, h('span.sc-a', null, painted('spell', o.id)), h('span.sc-b', null, h('b', null, o.label), h('span', null, T.magic('spell', o.id)), h('i', null, cap(TIMETEXT[s.timing])))), () => { if (T.ctl && T.ctl.locked) return; S.spells = on ? S.spells.filter(x => x !== o.v) : S.spells.concat([o.v]).slice(-n); snd(on ? 'flip' : 'deal', { vol: .7 }); paint(); T.changed(); }), { '--i': i }); cards.appendChild(card); });
          } else {
            const kept = h('button.dr-k', { 'aria-label': 'Change my spells', onclick: () => { if (T.ctl.locked) return; snd('page', { vol: .5 }); S.page = 1; paint(-1); T.changed(); } }, S.spells.map(u => { const o = sp.options.find(x => x.v === u); return o ? h('span.dr-ki', null, T.token('spell', o.id, 46), h('span', null, o.label)) : null; }), icon('back', 16));
            const sc = h('div.dr-a'); el.append(kept, h('div.stack.center', { style: { gap: '4px' } }, h('div.t-title', null, 'Your secret Ambition'), h('p.t-body', null, 'Fulfil it by the end of the night for ' + k('AMBITION_GLOW', k('AMB_GLOW', 5)) + ' Glow. Nobody else will know.')), sc);
            am.options.forEach((o, i) => { const on = S.ambition === o.v; sc.appendChild(vars(tapOn(h('button.ams.parch-shadow' + (on ? '.on' : S.ambition ? '.dim' : ''), { 'aria-pressed': String(on) }, h('span.parch', null, h('b', null, o.label), h('span', null, o.text)), h('span.ams-s')), () => { if (T.ctl.locked) return; S.ambition = o.v; paint(); snd('page', { vol: .7 }); T.changed(); }), { '--i': i })); if (on) { const x = Art.seal({ color: '#8e1f2c', glyph: 'quill', size: 46 }); $('.ams-s', sc.lastChild).appendChild(x); } });
          }
          if (way) anim(el, [{ opacity: 0, transform: `translateX(${way * 46}px)` }, { opacity: 1, transform: 'none' }], { duration: 380 });
        };
        paint();
        return { el, valid: () => S.spells.length === n && !!S.ambition, okNow: () => S.page === 1 ? S.spells.length === n : !!S.ambition, next: () => { if (S.page === 1) { if (S.spells.length === n) { S.page = 2; snd('page'); paint(1); T.changed(); } else { snd('error', { vol: .4 }); UI.toast('Keep ' + (n - S.spells.length) + ' more'); } return true; } return false; },
          value: () => ({ spells: S.spells.slice(), ambition: S.ambition }), label: () => S.page === 1 ? (S.spells.length === n ? 'Keep these' : 'Choose ' + (n - S.spells.length) + (S.spells.length ? ' more' : '')) : S.ambition ? 'Seal my satchel' : 'Choose one', hint: 'Choose an Ambition', lockedLabel: 'Packed and sealed', onLock: () => { if (S.page === 1 && S.ambition) { S.page = 2; paint(); } } };
      }
    }
  });

  /* the term reveal: four pages on one server clock; the last one stays */
  const TERM = [['villain', 11000], ['creature', 5200], ['modifier', 4800], ['timetable', 1e9]];   // how long each page stays: long enough to read it in peace; a tap turns the page sooner
  UI.registerPhase('term', {
    mount(T, v) {
      const t0 = v.step.opensAt - 4000, t = v.term, vil = C.villains[t.villain], cr = C.creatures[t.creature], el = h('div.term'), dots = h('div.term-d', null, TERM.map(() => h('i'))); let cur = -1, manual = null, timer = 0, dead = false;
      const quick = clamp((v.step.deadline == null ? 34000 : v.step.deadline - t0) / 34000, .15, 1); let from = 0;   // brisk timers: every page a little shorter
      const pages = TERM.filter(p => p[0] !== 'modifier' || t.modifier).map(p => { const x = [p[0], from]; from += p[1] * quick; return x; });
      const build = {
        villain: () => vars(h('div.tm.vil', null, h('div.tm-a', null, painted('villain', t.villain)), h('div.tm-x', null, h('span.lbl', null, 'Tonight, something stirs'), h('div.t-hero', null, vil.name), h('p.t-flavour', null, vil.text), vil.evening ? h('div.tm-ev', null, h('b', null, 'Tonight’s rule: ' + vil.evening), h('span', null, vil.eveningText)) : null)), { '--vc': vil.color }),
        creature: () => h('div.tm.cre', null, h('div.tm-a.eggy', null, eggEl(t.creature)), h('div.tm-x', null, h('span.lbl', null, 'And in the Menagerie…'), h('div.t-title', null, 'A ' + cr.name + ' egg'), h('p.t-body', null, 'Feed it together and it hatches. It adores '), h('div.favr', null, T.token('ingredient', t.fav, 56), h('b', null, nameOf('ingredient', t.fav))))),
        modifier: () => h('div.tm.mod', null, h('div.tm-c', null, h('span.tm-ci', { html: `<svg viewBox="0 0 100 100">${Art.motif('star', { a: '#ffe3a0', b: '#8f7bea', ink: '#1b1740', glow: '#fff' })}</svg>` }), h('span.lbl', null, 'The stars say'), h('div.t-title.gold-text', null, nameOf('modifier', t.modifier)), h('p.t-body', null, C.modifiers[t.modifier].text))),
        timetable: () => h('div.tm.tts', null, h('span.lbl', null, 'This evening'), h('div.t-title', null, 'The timetable'), h('div.ttc', { 'data-n': t.nch }, t.timetable.map((id, i) => vars(h('div.ttx', null, h('span.ttx-a', null, painted('challenge', id)), h('b', null, nameOf('challenge', id))), { '--i': i })), vars(h('div.ttx.fin', null, h('span.ttx-a', null, painted('villain', t.villain)), h('b', null, 'The Long Bell')), { '--i': t.nch })))
      };
      const sound = { villain: () => { snd('sting'); setTimeout(() => snd('whisper'), 700); buzz([60, 80, 120]); }, creature: () => { snd('chime'); setTimeout(() => snd('hatch', { vol: .25 }), 1200); }, modifier: () => { snd('glow'); snd('chime', { pitch: 1.3 }); }, timetable: () => { for (let i = 0; i <= t.nch; i++) setTimeout(() => !dead && snd('deal', { vol: .5, pitch: 1 + i * .06 }), 250 + i * 130); } };
      function go(i, quiet) { if (i === cur || !pages[i]) return; cur = i; const p = build[pages[i][0]](), old = $('.tm', el); if (old) { old.classList.add('out'); setTimeout(() => old.remove(), 480); } el.insertBefore(p, dots); [...dots.children].forEach((d, j) => { d.classList.toggle('on', j === i); d.style.display = pages[j] ? '' : 'none'; }); if (!quiet) sound[pages[i][0]](); }
      function tick2() { if (dead) return; if (manual == null) { const x = now() - t0; let i = 0; pages.forEach((p, j) => { if (x >= p[1]) i = j; }); go(i, now() - t0 > pages[i][1] + 1500); } timer = setTimeout(tick2, 120); }
      el.append(dots); el.addEventListener('click', () => { if (now() < t0 + 1500) return; manual = Math.min(pages.length - 1, cur + 1); go(manual); snd('page', { vol: .4 }); }); dots.addEventListener('click', e => { const i = [...dots.children].indexOf(e.target); if (i >= 0) { e.stopPropagation(); manual = i; go(i, true); } }); tick2();
      return { el, hidesRivals: true, destroy() { dead = true; clearTimeout(timer); } };
    },
    steps: { term: (T, c, v) => ({ kind: 'ready', label: 'I am ready', valid: () => true, quiet: true }) },
    beats: { async term(T, b) { T.scene('backdrop', 'portrait', 'dim'); ensureBoard(T.v); await b.wait(3900); } }
  });

  /* ================================================================== THE CORRIDOR */
  const MIST = `<svg viewBox="0 0 120 40" class="mist" aria-hidden="true"><g fill="#cfd3ef" fill-opacity=".34"><ellipse cx="30" cy="26" rx="28" ry="11"/><ellipse cx="62" cy="20" rx="30" ry="13"/><ellipse cx="92" cy="27" rx="26" ry="10"/></g></svg>`;
  function doorEl(id, o) {
    const x = T.doorInfo(id), el = vars(h((o.onTap ? 'button' : 'div') + '.door' + (o.dark ? '.dark' : '') + (o.cls || ''), { 'data-d': id, 'aria-label': nameOf('door', id) + '. Alone: ' + x[1] + '. ' + x[2] }), { '--dc': x[0] });
    const things = h('span.d-g'); (o.things || []).forEach(t => things.appendChild(T.token(t[0], t[1], t[2] || 26)));
    el.append(h('span.d-in', null, h('span.d-who')), h('span.d-leaf', { html: `<svg viewBox="0 0 100 100" class="d-em" aria-hidden="true">${Art.motif(MOTIF.door[id] || 'door', { a: '#ffd890', b: '#ffd890', ink: 'rgba(8,6,20,.75)', glow: '#fff4d6' })}</svg><i class="d-k"></i>` }), h('span.d-frame'), h('span.d-t', null, h('b', null, nameOf('door', id)), h('span.a', null, x[1]), h('span.s', null, x[2])), things);
    if (o.dark) el.appendChild(h('span.d-dk', { html: Art.icon('moon', 15) }, ' Darkened'));
    if (o.onTap) tapOn(el, o.onTap); return el;
  }
  T.door = doorEl;
  const doorThings = (id, cor) => id === 'library' ? cor.shelf.slice(0, 7).map(s => ['spell', s]) : id === 'greenhouse' ? cor.green.slice(0, 8).map(s => ['ingredient', s]) : id === 'apothecary' && cor.apo ? [['potion', cor.apo, 32]] : [];
  UI.registerPhase('corridor', {
    mount(T, v) {
      const cor = v.cor, el = h('div.cor', { 'data-n': cor.doors.length }), grid = h('div.doors'), D = {}, extra = h('div.d-det');
      T.scene('backdrop', 'portrait', 'dim'); let onPick = () => {};
      cor.doors.forEach((d, i) => { D[d] = vars(doorEl(d, { dark: cor.dark === d, things: doorThings(d, cor), onTap: () => onPick(d) }), { '--i': i }); grid.appendChild(D[d]); });
      const pas = h('div.pas'); el.append(grid, pas, extra);
      const api = { el, D, pas, extra, grid, hidesRivals: false, pick: f => { onPick = f; }, mark(choice, sealed) { for (const d in D) { D[d].classList.toggle('on', choice.door === d); D[d].classList.toggle('dim', !!choice.door && choice.door !== d && choice.crown !== d && choice.tailwind !== d); D[d].classList.toggle('also', choice.tailwind === d || choice.crown === d); const w = $('.d-who', D[d]); w.innerHTML = ''; if (choice.door === d) w.appendChild(T.avatar(T.v.me, 40)); } $$('.pasb', pas).forEach(x => { x.classList.toggle('on', choice.door === 'passage' && +x.dataset.i === (choice.pass || 0)); x.classList.toggle('dim', !!choice.door && choice.door !== 'passage'); }); el.classList.toggle('sealed', !!sealed); },
        sync() { grid.classList.remove('opened'); } };
      return api;
    },
    steps: {
      doors(T, c, v, B) {
        const S = T.sel; T.say(v.cor && v.cor.last ? 'The last Corridor. Which door?' : 'Which door will you try?');
        const doors = c.doors.map(d => d.v), others = d => doors.filter(x => x !== 'crown' && x !== d);
        const det = () => { B.extra.innerHTML = ''; const d = S.door; if (!d) { B.extra.appendChild(h('p.t-small.center', null, 'Alone behind a door, you take the big prize. Meet someone, and you share the small one.')); return; }
          const kids = []; if (d === 'library') kids.push(h('div.shelf', null, v.cor.shelf.map(s => h('div.shf', null, T.token('spell', s, 44), h('b', null, nameOf('spell', s)), h('span', null, T.magic('spell', s))))));
          else if (d === 'apothecary' && v.cor.apo) kids.push(h('div.shelf', null, h('div.shf.w', null, T.token('potion', v.cor.apo, 44), h('b', null, nameOf('potion', v.cor.apo)), h('span', null, T.magic('potion', v.cor.apo)))));
          else if (d === 'greenhouse') kids.push(h('div.shelf', null, C.ingredientOrder.filter(i => v.cor.green.includes(i)).map(i => h('div.shf.i', null, T.token('ingredient', i, 40), h('b', null, nameOf('ingredient', i) + (v.cor.green.filter(x => x === i).length > 1 ? ' ×' + v.cor.green.filter(x => x === i).length : ''))))));
          else if (d === 'crown') kids.push(h('p.t-small.center', null, 'Whose big prize does the Crown fetch for you?'), h('div.chs', null, others('crown').map(x => tapOn(h('button.chp' + (S.crown === x ? '.on' : ''), null, nameOf('door', x)), () => { S.crown = x; paint(); T.changed(); }))));
          else if (d !== 'passage' && v.cor.dark !== d) kids.push(h('p.t-small.center', null, 'Alone: ' + lc(C.doors[d].lone) + ' Shared: ' + lc(C.doors[d].shared)));
          if (v.cor.dark === d) kids.push(h('p.t-small.center.gloamy', null, 'Darkened: a full prize for everybody, two if you come alone. If anyone comes, Dusk rises by 1.'));
          if (c.tailwind && d) kids.push(h('div.tail', null, h('span.lbl', null, 'Tailwind, ' + once() + ': a shared prize from'), h('div.chs', null, others(d).map(x => tapOn(h('button.chp' + (S.tailwind === x ? '.on' : ''), null, nameOf('door', x)), () => { S.tailwind = S.tailwind === x ? null : x; paint(); T.changed(); })))));
          B.extra.append(...kids); };
        const lc = s => s;
        const paint = () => { B.mark(S, T.ctl && T.ctl.locked); det(); };
        B.pick(d => { if (T.ctl && T.ctl.locked) return; S.door = d; delete S.pass; if (d === 'crown') S.crown = S.crown || others('crown')[0]; else delete S.crown; if (S.tailwind === d) S.tailwind = null; snd('door', { vol: .3, pitch: 1.2 }); paint(); T.changed(); setTimeout(() => { try { B.extra.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); } catch (e) {} }, 60); });
        B.pas.innerHTML = ''; c.passages.forEach((p, i) => { B.pas.appendChild(tapOn(h('button.pasb', { 'data-i': i }, h('span.pas-k', { html: Art.icon('keyhole', 24) }), h('span.pas-t', null, h('b', null, p.label), h('span', null, p.text)), h('span.pas-n', null, 'Secret, ' + c.passes + ' left')), () => { if (T.ctl && T.ctl.locked) return; S.door = 'passage'; S.pass = i; delete S.crown; paint(); T.changed(); })); });
        if (T.mine && !S.door) Object.assign(S, T.mine); paint();
        return { valid: () => !!S.door && (S.door !== 'crown' || !!S.crown), value: () => { const o = { door: S.door }; if (S.door === 'passage') o.pass = typeof S.pass === 'number' ? S.pass : 0; if (S.door === 'crown') o.crown = S.crown; if (S.tailwind) o.tailwind = S.tailwind; return o; }, label: () => S.door ? (S.door === 'passage' ? 'Slip away' : 'Go to the ' + nameOf('door', S.door).replace(/^The /, '')) : 'Choose a door', hint: 'Tap a door first', lockedLabel: 'On your way', onLock: () => paint(), onUnlock: () => paint(), destroy() { B.pick(() => {}); } };
      },
      loot(T, c, v) {
        const S = T.sel, tasks = c.tasks || []; S.picks = S.picks && S.picks.length === tasks.length ? S.picks : tasks.map(() => []); S.drop = S.drop || []; S.i = clamp(S.i || 0, 0, Math.max(0, tasks.length - 1)); T.say(null); const el = h('div.loot');
        const gain = () => tasks.reduce((n, t, i) => n + (t.t === 'take' ? (S.picks[i] || []).length : t.t === 'rank' && t.door === 'library' ? 1 : 0), 0), over2 = () => Math.max(0, c.book.length - S.drop.length + gain() - c.bookCap), TITLE = { stacks: 'Whispering Stacks', tome: 'Gilded Tome', library: 'The Library shelf', cellar: 'Root Cellar', herbs: 'Herb Bundle', consolation: 'A kind word and a herb', classroom: 'Forgotten Classroom', tutor: 'Tutor’s Hour', study: 'Study Hall', sealed: 'Sealed Crate', greenhouse: 'The Greenhouse' };
        const done = i => { const t = tasks[i], p = S.picks[i] || []; return t.t === 'ings' ? p.length === t.n : t.t === 'gild' || t.t === 'take' ? true : t.t === 'rank' ? p.length > 0 : true; };
        const paint = way => {
          el.innerHTML = ''; const i = S.i, t = tasks[i]; if (!t) return; const p = S.picks[i]; const src = t.src || t.door;
          const head = (a, b2) => el.appendChild(h('div.stack.center', { style: { gap: '4px' } }, h('span.lbl', null, TITLE[src] || (C.lots[src] || C.passages[src] || C.doors[src] || {}).name || 'Your find'), h('div.t-title', null, a), b2 ? h('p.t-body', null, b2) : null));
          if (t.t === 'take') { head('Take ' + (t.n === 1 ? 'one spell' : 'up to ' + t.n + ' spells')); el.appendChild(h('div.plates', null, t.from.map((id, j) => T.plate({ art: ['spell', id], title: nameOf('spell', id), text: spellText({ id, gold: t.gold }), gold: t.gold, tag: TIMING[C.spells[id].timing], on: p.includes(j), onTap: () => { S.picks[i] = p.includes(j) ? p.filter(x => x !== j) : p.concat([j]).slice(-t.n); snd('deal', { vol: .5 }); paint(); T.changed(); } })))); }
          else if (t.t === 'rank') { head('Which would you like most?', 'You share this door. Tap them in order: the best one left is yours.'); const type = t.door === 'library' ? 'spell' : 'ingredient'; el.appendChild(h('div.' + (type === 'spell' ? 'plates' : 'igs-f'), null, t.items.map((id, j) => { const r = p.indexOf(j), tap2 = () => { S.picks[i] = r >= 0 ? p.filter(x => x !== j) : p.concat([j]); snd('point', { vol: .5, pitch: 1 + p.length * .1 }); paint(); T.changed(); }; if (type === 'spell') return T.plate({ art: ['spell', id], title: nameOf('spell', id), text: T.magic('spell', id), on: r >= 0, end: r >= 0 ? h('b.rk', null, ord(r + 1)) : h('span.rk.o'), cls: 'rank', onTap: tap2 }); return tapOn(h('button.igc' + (r >= 0 ? '.used' : ''), null, T.token('ingredient', id, 58), h('span', null, nameOf('ingredient', id)), r >= 0 ? h('em', null, String(r + 1)) : null), tap2); }))); }
          else if (t.t === 'ings') { head('Choose ' + plural(t.n, 'herb')); el.appendChild(T.ings({ from: null, n: t.n, value: p, onChange: l => { S.picks[i] = l; T.changed(); } })); }
          else if (t.t === 'gild') { const plain = v.you.spells.filter(s => !s.gold); head('Gild ' + (t.n === 1 ? 'one of your spells' : 'up to ' + t.n + ' spells'), plain.length ? 'Its gold side is stronger, for good.' : 'You have no plain spells to gild.'); el.appendChild(h('div.plates', null, plain.map(s => T.plate({ art: ['spell', s.id], title: nameOf('spell', s.id), text: T.magic('spell', s.id, true), gold: p.includes(s.uid), on: p.includes(s.uid), onTap: () => { S.picks[i] = p.includes(s.uid) ? p.filter(x => x !== s.uid) : p.concat([s.uid]).slice(-t.n); if (!p.includes(s.uid)) snd('gild', { vol: .6 }); paint(); T.changed(); } })))); }
          if (over2() > 0 || S.drop.length) { el.appendChild(h('div.full', null, h('b', null, over2() > 0 ? 'Your book is full. Which spell makes room?' : 'Going back to the shelves'), h('div.shelf', null, c.book.map(s => tapOn(h('button.shf.drop' + (S.drop.includes(s.uid) ? '.on' : ''), null, T.token('spell', s.id, 40, { gold: s.gold }), h('b', null, nameOf('spell', s.id))), () => { S.drop = S.drop.includes(s.uid) ? S.drop.filter(x => x !== s.uid) : S.drop.concat([s.uid]).slice(-Math.max(1, gain())); paint(); T.changed(); }))))); }
          if (tasks.length > 1) el.appendChild(h('div.term-d.st', null, tasks.map((x, j) => h('i' + (j === i ? '.on' : '')))));
          if (way) anim(el, [{ opacity: 0, transform: `translateX(${way * 46}px)` }, { opacity: 1, transform: 'none' }], { duration: 380 });
        };
        paint(); snd('chime', { vol: .5 });
        return { el, valid: () => tasks.every((t, i) => done(i)) && (over2() === 0 || tasks.every(t => t.t === 'rank')), okNow: () => done(S.i) && (S.i < tasks.length - 1 || over2() === 0 || tasks[S.i].t === 'rank'), next: () => { if (S.i < tasks.length - 1 && done(S.i)) { S.i++; paint(1); T.changed(); return true; } return false; }, value: () => ({ picks: S.picks, drop: S.drop }), label: () => { const t = tasks[S.i], n = (S.picks[S.i] || []).length; return !t ? 'Go on' : S.i < tasks.length - 1 ? 'Next' : (t.t === 'take' || t.t === 'gild') && !n ? 'Take nothing' : t.t === 'gild' ? 'Gild' : t.t === 'rank' ? 'That is my order' : 'Take ' + (n > 1 ? 'them' : 'it'); }, hint: () => over2() ? 'Your book is full: choose a spell to let go' : 'Choose first', lockedLabel: 'Yours' };
      },
      workshop: workshop
    },
    beats: {
      async doors(T, b) {
        const e = b.find('doors'); if (!e) return; const v = T.v; let B = T.board; if (!B || !B.D) { closeBoard(); boardKey = 'corridor-late'; const cor = { doors: Object.keys(e.at), dark: e.dark, shelf: [], green: [], apo: null }; const D = {}, grid = h('div.doors'); cor.doors.forEach(d => { D[d] = doorEl(d, { dark: e.dark === d }); grid.appendChild(D[d]); }); B = T.board = { el: h('div.cor', { 'data-n': cor.doors.length }, grid, h('div.pas')), D, pas: null, grid, hidesRivals: true }; B.pas = $('.pas', B.el); T.boardEl.appendChild(B.el); }
        T.ctlEl.innerHTML = ''; if (B.extra) B.extra.innerHTML = ''; T.say('Hands on the handles…'); T.showRivals(false); for (const d in B.D) { B.D[d].classList.remove('on', 'dim', 'also'); $('.d-who', B.D[d]).innerHTML = ''; } B.pas.innerHTML = ''; B.el.classList.add('hush'); snd('heartbeat'); buzz(H.heart); await b.wait(900); snd('heartbeat', { vol: 1.1 }); await b.wait(1250);
        for (const d in B.D) { const w = $('.d-who', B.D[d]), who = e.at[d] || []; who.forEach((p, i) => { const a = T.avatar(p, who.length > 3 ? 30 : who.length > 1 ? 36 : 46); a.style.setProperty('--b', i % 2 ? '7px' : '-7px'); w.appendChild(a); }); B.D[d].dataset.w = Math.min(2, who.length); }
        if (e.slipped.length) { B.pas.appendChild(h('div.slipd', null, h('span.sl-gap', null, h('span', { html: MIST }), e.slipped.map(p => T.avatar(p, 34)), h('i.sl-case')), h('span.sl-t', null, h('b', null, join(e.slipped.map(T.name))), h('span', null, 'slipped behind the bookcases')))); snd('page', { vol: .5, pitch: .7 }); }
        T.say(null); B.grid.classList.add('opened'); b.opened = true; snd('door'); buzz(H.double); await b.sleep(420);
        const vals = Object.keys(B.D).filter(d => (e.at[d] || []).length); if (vals.some(d => e.at[d].length > 1)) { snd('bonk'); buzz(H.thud); }
        for (const d of vals) { const who = e.at[d], el = B.D[d], x = T.doorInfo(d), alone = who.length === 1; el.classList.add(alone ? 'alone' : 'shared'); $('.d-t', el).replaceChildren(h('b', null, nameOf('door', d)), h('span.r', null, alone || d === e.dark || d === 'crown' ? x[1] : x[2].replace(/^or /, ''))); if (alone && isMe(who[0])) { snd('success', { vol: .7 }); const p = Art.fx.center(el); Art.fx.burst(p.x, p.y, { color: '#ffd27a', count: 22 }); T.float(el, 'All yours', 'gold'); } else if (who.includes(v.me) && !alone) T.float(el, 'Company!', 'soot'); }
        await b.sleep(500); const gl = (v.glowChanges || []).filter(g => g.seq === T.playing && (g.src === 'doors' || g.src === 'passages')); for (const g of gl) { const d = Object.keys(e.at).find(x => e.at[x].includes(g.p)); T.flyGlow(d ? B.D[d] : B.pas, g.p, g.d); }
        const ro = b.find('apothecary-rolloff'); if (ro) T.tickerSay(P(ro.winner).name + ' wins the roll-off for the potion.', 'dice'); b.hurry(); await b.wait(4800);
      }
    }
  });

  /* ---- the Workshop: a bench with four stations */
  function workshop(T, c0, v0) {
    const S = T.sel; S.tab = S.tab || null; const el = h('div.ws'); let c = c0, v = v0, busy = false, flash = null; T.say(null); T.showRivals(true); T.scene('backdrop', 'portrait', 'dim');
    const send = async (kind, p) => { if (busy) return; busy = true; try { await Net.send(kind, Object.assign({ step: c.step }, p)); } catch (e) { UI.toast(e.message || 'The bench is busy. Try again.', 'err'); } busy = false; if (T.ctl && T.ctl.el === el) paint(); };
    const cnt = i => v.you.ings.filter(x => x === i).length, crName = () => v.term.stage ? C.creatures[v.term.creature].name : 'the egg';
    const bench = () => h('div.bench', null, v.you.ings.length ? C.ingredientOrder.filter(i => cnt(i)).map(i => h('span.bi' + (i === c.fav ? '.fav' : ''), { title: nameOf('ingredient', i) }, T.token('ingredient', i, 40), h('b', null, String(cnt(i))))) : h('span.t-body', null, 'Your herb shelf is empty'));
    const tile = (id, ic, title, text, n, art) => tapOn(h('button.wt-t' + (n ? '.lit' : ''), { 'data-t': id }, h('span.wt-a', null, art), h('span.wt-b', null, h('b', null, title), h('span', null, text)), n ? h('i.wt-n', null, String(n)) : null), () => { S.tab = id; snd('page', { vol: .4 }); paint(1); });
    const back = (t, x) => h('div.ws-h', null, h('button.icon-btn.sm', { 'aria-label': 'Back to the bench', html: Art.icon('back'), onclick: () => { S.tab = null; snd('page', { vol: .4 }); paint(-1); } }), h('div', null, h('b', null, t), x ? h('span', null, x) : null));
    function paint(way) {
      T.keep(); const top = el.scrollTop; el.innerHTML = ''; const rec = c.recipes.filter(r => r.can), plain = c.gild.spells, cs = c.corridorSpells.filter(s => !s.used), ov = c.over || {}, tb = S.tab;
      if (!tb) {
        el.append(h('div.stack.center', { style: { gap: '2px' } }, h('div.t-title', null, 'The Workshop'), h('p.t-body', null, 'Brew, gild, feed or cast: as much as you like.')), bench());
        const o = ov.satchel ? plural(ov.satchel, 'herb') + ' too many' : ov.potions ? plural(ov.potions, 'potion') + ' too many' : ov.book ? plural(ov.book, 'spell') + ' too many' : ''; if (o) el.appendChild(h('div.warnb', null, icon('bag', 18), (ov.satchel ? 'Your satchel holds ' + v.you.caps.satchel + ' herbs' : ov.potions ? 'Your rack holds ' + v.you.caps.potions + ' potions' : 'Your book holds ' + v.you.caps.book + ' spells') + ': ' + o + '. What is over the limit is lost when the Workshop closes.'));
        const castId = cs[0] ? cs[0].id : 'sparkwell'; el.appendChild(h('div.wt-g', null, tile('brew', 'potion', 'Brew', v.you.potions.length >= v.you.caps.potions ? 'Your rack is full' : rec.length ? plural(rec.length, 'potion') + ' within reach' : c.rootcraft && v.you.ings.length > 1 ? 'Rootcraft is ready' : 'No recipe complete', rec.length || (c.rootcraft && v.you.ings.length > 1 && v.you.potions.length < v.you.caps.potions ? 1 : 0), painted('challenge', 'cauldron')),
          tile('gild', 'crown', 'Gild', c.gild.can ? 'Turn a spell to gold' : plain.length ? 'Needs ' + c.gild.cost + (c.gild.different ? ' different herbs' : ' herbs') : 'Nothing left to gild', c.gild.can ? 1 : 0, painted('spell', (plain.find(x => x.id !== castId) || { id: castId === 'moonlatch' ? 'dawnflare' : 'moonlatch' }).id)),
          tile('feed', 'paw', 'Feed', v.term.stage >= 3 ? 'Fully grown, still hungry' : (v.term.thresholds[v.term.stage] - v.term.bondTotal) + ' more and it ' + (v.term.stage ? 'grows' : 'hatches'), v.you.ings.length ? (v.you.ings.includes(c.fav) ? 1 : 0) : 0, v.term.stage ? painted('creature', v.term.creature) : eggEl(v.term.creature)),
          tile('cast', 'spell', 'Cast', cs.length ? cs.map(s => nameOf('spell', s.id)).join(', ') : 'No Corridor spells', cs.length, painted('spell', castId))));
      } else if (tb === 'brew') {
        el.append(back('The cauldron', S.root ? 'Rootcraft: pick two herbs, then any potion' : 'Tap a potion to brew it'), S.root ? T.ings({ from: v.you.ings, n: 2, value: S.rootI || [], onChange: l => { S.rootI = l; T.changed(); $$('.pl', el).forEach(x => { x.disabled = l.length !== 2; }); } }) : bench());
        if (c.rootcraft && v.you.ings.length > 1) el.appendChild(tapOn(h('button.mg.solo' + (S.root ? '.on' : ''), null, h('span.mg-a', null, houseEl('fernhollow', 40)), h('span.mg-t', null, h('b', null, 'Rootcraft'), h('i', null, 'Any potion from any two herbs, ' + once()))), () => { S.root = !S.root; S.rootI = []; paint(); T.changed(); }));
        const full = v.you.potions.length >= v.you.caps.potions; if (full) el.appendChild(h('div.warnb', null, icon('potion', 18), 'Your rack holds ' + v.you.caps.potions + ' potions, and it is full.'));
        const have = v.you.ings.slice(), l = c.recipes.slice().sort((a, b) => b.can - a.can); el.appendChild(h('div.plates', null, l.map(r => { const tmp = have.slice(), ok = r.recipe.map(x => { const i = tmp.indexOf(x); if (i >= 0) { tmp.splice(i, 1); return true; } return false; }), miss = ok.filter(x => !x).length, wild = !r.can && c.wildcard && miss === 1 && v.you.ings.length >= r.recipe.length && !full; const can = !full && (S.root ? (S.rootI || []).length === 2 : r.can || wild);
          return T.plate({ art: ['potion', r.id], title: r.name, text: T.magic('potion', r.id), disabled: S.root ? !can : null, cls: can || S.root ? 'can' : 'cannot', end: h('span.recp', null, r.recipe.map((x, i) => { const t = T.token('ingredient', x, 26); if (!ok[i] && !S.root) t.classList.add('miss'); return t; })), onTap: () => { if (!can) { snd('error', { vol: .3 }); UI.toast(full ? 'Your potion rack is full' : 'Still missing: ' + join(r.recipe.filter((x, i) => !ok[i]).map(x => nameOf('ingredient', x)))); return; } let ings = null; if (S.root) ings = S.rootI.slice(); else if (wild) { ings = r.recipe.filter((x, i) => ok[i]); const spare = tmp[0]; if (!spare) return; ings.push(spare); } snd('brew'); buzz([10, 80, 10, 80, 30]); S.root = false; S.rootI = []; send('brew', Object.assign({ recipe: r.id }, ings ? { ings } : null, ings && !wild ? { rootcraft: true } : null)); } }); })));
      } else if (tb === 'gild') {
        const cost = c.gild.cost, diff = c.gild.different; if (!plain.some(s => s.uid === S.gs)) S.gs = plain[0] ? plain[0].uid : null; const uniq = C.ingredientOrder.filter(i => cnt(i)).sort((a, b) => cnt(b) - cnt(a)); if (!S.gi || S.gi.some(i => !cnt(i)) || S.gi.length !== cost) S.gi = diff ? uniq.slice(0, cost) : v.you.ings.slice().sort((a, b) => cnt(b) - cnt(a)).slice(0, cost);
        const btn = h('button.btn.block', { disabled: !(c.gild.can && S.gs && S.gi.length === cost), onclick: () => { snd('gild'); buzz(H.double); const p = Art.fx.center(el); Art.fx.sparkle(p.x, p.y, { color: '#ffe08a', count: 40, spread: 120 }); send('gild', { spell: S.gs, ings: S.gi }); S.gi = null; } }, 'Gild it');
        el.append(back('The gilding table', 'A gold spell is stronger for good, and adds a Moon die in the Long Bell (up to 3)'), plain.length ? h('div.plates', null, plain.map(s => T.plate({ art: ['spell', s.id], title: nameOf('spell', s.id), text: T.magic('spell', s.id, true), gold: S.gs === s.uid, on: S.gs === s.uid, onTap: () => { S.gs = s.uid; paint(); T.changed(); } }))) : h('p.t-body.center', null, 'Every spell you own is gold already.'));
        if (plain.length) el.append(h('span.lbl.center', null, cost + (diff ? ' different herbs' : ' herbs of any kind')), v.you.ings.length ? T.ings({ from: v.you.ings, n: cost, different: diff, value: S.gi, onChange: l => { S.gi = l; btn.disabled = !(l.length === cost && S.gs); T.changed(); } }) : h('p.t-body.center', null, 'You have no herbs to spend.'), btn);
      } else if (tb === 'feed') {
        S.fd = (S.fd || []).filter((x, i, a) => a.slice(0, i + 1).filter(y => y === x).length <= cnt(x)); const t = v.term, val = x => x === c.fav ? (t.modifier === 'hatchling' ? k('HATCH_FAV_BOND', 3) : k('FAV_BOND', 2)) : k('FEED_BOND', 1), sum = () => S.fd.reduce((a, x) => a + val(x), 0), n = h('b'), bar = h('div.bondbar', null, vars(h('i'), { '--f': clamp(t.bondTotal / t.thresholds[2], 0, 1) }), vars(h('i.nx'), { '--f': clamp((t.bondTotal + sum()) / t.thresholds[2], 0, 1) }), t.thresholds.map((q, i) => vars(h('b' + (t.stage > i ? '.on' : ''), null, String(q)), { '--x': q / t.thresholds[2] })));
        const btn = h('button.btn.block', { onclick: () => { if (!S.fd.length) return; const f = S.fd.slice(); S.fd = []; snd('crunch'); setTimeout(() => snd('call', { kind: t.creature, vol: .7 }), 420); buzz([15, 50, 15, 50, 15]); T.float($('.pen', el), '+' + f.reduce((a, x) => a + val(x), 0) + ' Bond', 'verd'); send('feed', { ings: f }); } }), up = () => { btn.disabled = !S.fd.length; btn.textContent = S.fd.length ? 'Feed: +' + sum() + ' Bond' : 'Choose a treat'; vars($('.nx', bar), { '--f': clamp((t.bondTotal + sum()) / t.thresholds[2], 0, 1) }); }; void n;
        el.append(back(t.stage ? C.creatures[t.creature].name : 'The nest', 'It adores ' + nameOf('ingredient', c.fav) + ': +' + val(c.fav) + ' Bond each'), h('div.pen', null, t.stage ? painted('creature', t.creature) : eggEl(t.creature), t.keeper ? h('span.pen-k', null, T.avatar(t.keeper, 34), h('span', null, (isMe(t.keeper) ? 'You keep it' : P(t.keeper).name + ' keeps it') + ', ' + P(t.keeper).bond + ' Bond. ' + (isMe(t.keeper) ? '' : 'You: ' + v.you.bond))) : null), bar, v.you.ings.length ? T.ings({ from: v.you.ings, n: 9, slots: false, value: S.fd, mark: c.fav, onChange: l => { S.fd = l; up(); T.changed(); } }) : h('p.t-body.center', null, 'You have no herbs left.'), btn); up();
      } else if (tb === 'cast') {
        el.append(back('Corridor spells', 'Each of them once per Corridor')); if (!c.corridorSpells.length) el.appendChild(h('p.t-body.center', null, 'None of your spells work here. Look for them in the Library.'));
        el.appendChild(h('div.plates', null, c.corridorSpells.map(s => { const need = (s.params || []).find(p => p.type === 'ingredients'); const pl = T.plate({ art: ['spell', s.id], title: nameOf('spell', s.id), text: s.used ? 'Cast. It is resting now.' : spellText(s), gold: s.gold, disabled: s.used, onTap: () => { if (need && !S.ci) { S.cu = s.uid; paint(); return; } snd('cast'); const p = Art.fx.center(pl); Art.fx.cast(p.x, p.y, { color: '#c9a8ff' }); send('cast', Object.assign({ spell: s.uid }, need ? { ings: S.ci } : null)); S.ci = null; S.cu = null; } }); return S.cu === s.uid && need && !s.used ? h('div.stack', null, pl, h('span.lbl', null, 'Which herb?'), T.ings({ from: null, n: need.n, value: [], onChange: l => { if (l.length === need.n) { S.ci = l; pl.click(); } } })) : pl; })));
      }
      if (way) anim(el, [{ opacity: 0, transform: `translateX(${way * 40}px)` }, { opacity: 1, transform: 'none' }], { duration: 320 }); else el.scrollTop = top; void flash;
    }
    paint();
    return { el, kind: 'workshop', valid: () => true, quiet: true, auto: false, label: 'Done here', ready: true, update(v2) { v = v2; const nc = v2.choices; if (nc && !nc.done) { const ch2 = JSON.stringify([nc.recipes, nc.gild, nc.corridorSpells, v2.you.ings, v2.term.bondTotal, nc.over]); if (ch2 !== this.key) { this.key = ch2; c = nc; paint(); } } }, lockedLabel: 'Done' };
  }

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
