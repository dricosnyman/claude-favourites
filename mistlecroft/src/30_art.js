/* ==========================================================================
   MISTLECROFT — Art (UI builder)
   "Lanternlight academy at night": ink-blue/violet night, candle amber,
   verdigris copper, gold leaf. Everything is generated in code (SVG + canvas).

   PUBLIC API (all functions are safe to call before Art.init):
   ---------------------------------------------------------------------------
   Art.init()                      sets up the scene canvas, the fx canvas and the
                                   paper/deckle textures (CSS vars). Called by boot.
   Art.ready                       Promise resolved when web fonts are ready.
   Art.reducedMotion()             true if the user prefers reduced motion.

   -- palette / data
   Art.PLAYER_COLORS               [{id,name,c,d,l}] six player colours (main, dark, light).
   Art.playerColor(i|id)           → colour record.
   Art.HOUSES                      {id:{name,c,d,l,emblem,motto}} default houses (overridable
                                   with Art.setHouses(list)).
   Art.AVATARS                     [{id,name}] twelve original familiars.

   -- scene (background canvas)
   Art.scene.mood(name, ms)        'night' | 'calm' | 'dusk' | 'tense' | 'gloam' | 'dawn' | 'finale'
   Art.scene.camera(y, ms)         0 = academy in view, 1 = gazing at the sky
   Art.scene.release(n, color)     release n extra sky lanterns (celebration)
   Art.scene.quality('auto'|'high'|'low')
   Art.scene.pause(bool)

   -- markup builders (return Elements unless noted)
   Art.logo({animate})             animated wordmark + emblem
   Art.icon(name, size)            → SVG string. names: share copy chat gear sound mute back close
                                   help check users door link play plus refresh moon eye lock star
                                   crown lantern dice spell potion wand clock leaf flame book
   Art.orn(kind)                   → SVG string. 'divider' | 'corner' | 'sprig' | 'spark'
   Art.corners(panelEl)            adds filigree corners to a .panel
   Art.motif(key, opts)            → SVG inner markup (100×100 box) for a keyword/motif
   Art.crest(houseId|house, {size})→ Element (SVG) lantern-pane crest
   Art.avatar(id, {size,color,online,ghost}) → Element (.avatar)
   Art.avatarSVG(id, color)        → SVG string
   Art.seal({color, glyph, size})  → Element wax seal
   Art.card({type,title,text,art,rarity,gold,cost,seed,size,back,flipped,hue})
                                   → Element .mc-card  (el.flip(bool) toggles faces)
                                   types: spell potion ingredient creature gloam challenge
                                          ambition lesson relic event
   Art.cardBack(type)              → Element (back only)
   Art.lantern({color,value,max,name,size,crest}) → Element with .set(v,{animate}), .pulse()
   Art.dice(container,{height})    → {roll(values,{type:'d6'|'d12',colors,flair}) → Promise<values>,
                                      shake() → stop(), show(values,{type}), clear(), destroy()}
   Art.timerRing(sec)              → Element with .set(fraction)
   Art.die(face,{type,color,size}) → a resting 3D die (canvas) for the page, .set(face)
   Art.tumble(slots,{duration})    dice tumble over the page and settle onto Art.die elements → Promise

   -- effects (overlay canvas, budgeted)
   Art.fx.cast(x,y,{color,to})     spell flourish (spiral + streak to target)
   Art.fx.sparkle(x,y,{color,count})
   Art.fx.smoke(x,y,{color,count})
   Art.fx.confetti({x,y,count})    gold-leaf flakes and paper
   Art.fx.burst(x,y,{color})       ring shock + sparks
   Art.fx.glowTo(from,to,{color,count,onArrive}) motes fly into a lantern (points or Elements)
   Art.fx.flash(color, ms)
   Art.fx.center(el)               → {x,y} centre of an element in viewport px
   Art.transition(kind, swap)      'mist' | 'gold' | 'dark' — covers the screen, calls swap(),
                                   uncovers. Returns a Promise.
   Art.countUp(el, from, to, ms)
   Art.flipAll(cardEls, {stagger}) synchronized reveal
   ========================================================================== */
Object.assign(Art, (function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const TAU = Math.PI * 2;
  let _uid = 0; const uid = p => (p || 'a') + (++_uid).toString(36);
  const hash = s => { s = String(s); let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };
  const rng = seed => { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const svgEl = (markup) => { const t = document.createElement('template'); t.innerHTML = markup.trim(); return t.content.firstElementChild; };
  const f2 = n => Math.round(n * 100) / 100;
  const reduced = () => { try { return document.documentElement.classList.contains('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const hex = c => { c = c.replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join(''); const n = parseInt(c, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const rgb = (a, al) => al == null ? `rgb(${a[0] | 0},${a[1] | 0},${a[2] | 0})` : `rgba(${a[0] | 0},${a[1] | 0},${a[2] | 0},${al})`;
  const mix = (c1, c2, t) => { const a = hex(c1), b = hex(c2); return '#' + a.map((v, i) => Math.round(lerp(v, b[i], t)).toString(16).padStart(2, '0')).join(''); };
  const shade = (c, t) => t < 0 ? mix(c, '#000000', -t) : mix(c, '#ffffff', t);
  /* h() assigns style objects with Object.assign, which drops CSS custom properties: set them here */
  const vars = (el, o) => { for (const k in o) if (o[k] != null) el.style.setProperty(k, String(o[k])); return el; };

  /* ------------------------------------------------------------------ palette */
  const PLAYER_COLORS = [
    { id: 'amber', name: 'Candle', c: '#ffb347', d: '#8a4f0e', l: '#ffe0a8' },
    { id: 'verd', name: 'Verdigris', c: '#5fd0b6', d: '#1d5a50', l: '#c4f5e9' },
    { id: 'rose', name: 'Rosehip', c: '#ff7f96', d: '#7c1f36', l: '#ffd0d9' },
    { id: 'moon', name: 'Moonwater', c: '#7fb2ff', d: '#1f3f7a', l: '#d3e4ff' },
    { id: 'violet', name: 'Heather', c: '#bf93ff', d: '#4a2a86', l: '#ead9ff' },
    { id: 'lime', name: 'Lichen', c: '#cfe36a', d: '#55611a', l: '#f1f8c8' }
  ];
  const playerColor = i => typeof i === 'number' ? PLAYER_COLORS[((i % 6) + 6) % 6] : (PLAYER_COLORS.find(p => p.id === i) || PLAYER_COLORS[hash(i) % 6]);

  /* Default houses (the rulebook may rename them; Art.setHouses() overrides). Colours are
     deliberately unusual pairings: persimmon & soot, lichen & copper, sea-glass & pearl, heather & pewter. */
  /* Houses (lead direction): copper & cream fox, sage & plum hare, teal & pearl heron, indigo & silver moth.
     c = field colour, d = deep shade, l = light, e = emblem colour, rim = frame metal. Art.setHouses() can override. */
  let HOUSES = {
    emberwick: { id: 'emberwick', e2: '#e7b48a', name: 'Emberwick', c: '#c4733f', d: '#4e2411', l: '#f3e3c6', e: '#f6ead2', rim: 'copper', emblem: 'foxmark', animal: 'fox', colours: 'copper and cream', motto: 'Light the next one', power: 'Kindle', perk: 'Once a game, in a challenge, set one Wand die to 6.' },
    fernhollow: { id: 'fernhollow', e2: '#a8709a', name: 'Fernhollow', c: '#93ab8c', d: '#4a2342', l: '#dfe8d6', e: '#5c2a52', rim: 'gold', emblem: 'haremark', animal: 'hare', colours: 'sage and plum', motto: 'Slow roots, tall towers', power: 'Rootcraft', perk: 'Once a game, brew any known potion from any 2 ingredients.' },
    tidewell: { id: 'tidewell', e2: '#9fd6cf', name: 'Tidewell', c: '#2b8f8c', d: '#0d3a3c', l: '#eef0e8', e: '#f2f1ea', rim: 'pearl', emblem: 'heronmark', animal: 'heron', colours: 'teal and pearl', motto: 'Every tide returns', power: 'Undertow', perk: 'Once a game, after the reveal, change your Duel target, your mirror or your rune.' },
    stormcrest: { id: 'stormcrest', e2: '#9aa3d8', name: 'Stormcrest', c: '#3d3f94', d: '#16173f', l: '#d6dbe6', e: '#dfe3ec', rim: 'silver', emblem: 'mothmark', animal: 'moth', colours: 'indigo and silver', motto: 'Ride the loud weather', power: 'Tailwind', perk: 'Once a game, also take another door’s shared reward.' }
  };
  function setHouses(list) {
    if (!list) return; const arr = Array.isArray(list) ? list : Object.values(list); const out = {};
    const pal = [['#c4733f', '#4e2411', '#f3e3c6'], ['#93ab8c', '#4a2342', '#dfe8d6'], ['#2b8f8c', '#0d3a3c', '#eef0e8'], ['#3d3f94', '#16173f', '#d6dbe6'], ['#ff7f96', '#7c1f36', '#ffd0d9'], ['#e8c264', '#4a3109', '#fff1c4']];
    const em = ['foxmark', 'haremark', 'heronmark', 'mothmark', 'moth', 'key'];
    arr.forEach((h0, i) => { const prev = HOUSES[h0.id] || {}; out[h0.id] = Object.assign({ c: pal[i % 6][0], d: pal[i % 6][1], l: pal[i % 6][2], emblem: em[i % 6] }, prev, h0); });
    HOUSES = out; api.HOUSES = out; Art.HOUSES = out;
  }

  /* ------------------------------------------------------------------ icons */
  const ICONS = {
    share: '<path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/>',
    chat: '<path d="M4 18.5 5.4 14A8 8 0 1 1 8.6 17.4z"/><path d="M9 10.5c.5 2 2.2 3.6 4.2 4.1l1.3-1.2 2 .8-.4 1.9c-4 .3-8.2-3.7-8-8l1.9-.4.8 2z" fill="currentColor" stroke="none"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/><circle cx="12" cy="12" r="6.6"/>',
    sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
    back: '<path d="M15 5 8 12l7 7"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.3 2.4c-.6.3-.9.8-.9 1.4v.7"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 5.2a3.3 3.3 0 0 1 0 6.4M17.5 14.7c2.2.6 3.6 2.4 4 5.3"/>',
    door: '<path d="M6 21V5.5A2.5 2.5 0 0 1 8.5 3h7A2.5 2.5 0 0 1 18 5.5V21"/><path d="M3.5 21h17"/><circle cx="14.5" cy="12.5" r=".9" fill="currentColor"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M20 20v-4h-4"/>',
    moon: '<path d="M19 15.5A8 8 0 0 1 8.5 5a8 8 0 1 0 10.5 10.5z"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    star: '<path d="M12 2.5c.6 4.6 2.6 7.6 7.5 9.5-4.9 1.9-6.9 4.9-7.5 9.5-.6-4.6-2.6-7.6-7.5-9.5 4.9-1.9 6.9-4.9 7.5-9.5z" fill="currentColor" stroke="none"/>',
    crown: '<path d="M4 18h16M5 18 3.5 8l5 4L12 5l3.5 7 5-4L19 18"/>',
    lantern: '<path d="M10 3.5h4M12 2v1.5M8 6.5h8l-1-3H9z"/><path d="M8 6.5c-.8 3.5-.8 8 0 11.5h8c.8-3.5.8-8 0-11.5"/><path d="M7 18h10v2.5H7z"/><path d="M12 9.5c1.4 1.6 1.4 3.4 0 5-1.4-1.6-1.4-3.4 0-5z" fill="currentColor"/>',
    dice: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1.3" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>',
    spell: '<path d="M4 20 15 9"/><path d="M15 9l2-2"/><path d="M18 2.5l.7 2.3 2.3.7-2.3.7L18 8.5l-.7-2.3-2.3-.7 2.3-.7z" fill="currentColor" stroke="none"/><path d="M8 4l.4 1.3 1.3.4-1.3.4L8 7.4l-.4-1.3-1.3-.4 1.3-.4z" fill="currentColor" stroke="none"/>',
    potion: '<path d="M9.5 3h5M10.5 3v5.2L5.8 16a3.2 3.2 0 0 0 2.8 4.9h6.8a3.2 3.2 0 0 0 2.8-4.9L13.5 8.2V3"/><path d="M7.4 14h9.2"/>',
    wand: '<path d="m4 20 12-12"/><path d="m14.5 6.5 3 3"/><path d="M19 3v3M17.5 4.5h3"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    leaf: '<path d="M5 19C5 10 10 5 19.5 4.5 19 14 14 19 5 19z"/><path d="M5 19 13 11"/>',
    flame: '<path d="M12 21c-3.6 0-6-2.4-6-5.6 0-3.8 3.6-5.4 4.2-10.4 3 1.9 4.2 4.2 4 6.6 1-.6 1.7-1.6 2-2.8 1.3 1.6 1.8 3.4 1.8 5 0 4-2.6 7.2-6 7.2z"/>',
    book: '<path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5v14c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5z"/><path d="M12 6v14"/>',
    wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.3a9.5 9.5 0 0 1 13 0M8.6 15.6a5 5 0 0 1 6.8 0"/><circle cx="12" cy="19" r="1.2" fill="currentColor"/>',
    kick: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7"/>',
    sparkle: '<path d="M12 3c.5 4 2 5.6 6 6-4 .5-5.5 2-6 6-.5-4-2-5.5-6-6 4-.4 5.5-2 6-6z" fill="currentColor" stroke="none"/><path d="M18.5 15c.2 1.8.9 2.5 2.5 2.7-1.6.2-2.3.9-2.5 2.6-.2-1.7-.9-2.4-2.5-2.6 1.6-.2 2.3-.9 2.5-2.7z" fill="currentColor" stroke="none"/>',
    paw: '<g fill="currentColor" stroke="none"><ellipse cx="12" cy="15.6" rx="4.9" ry="4.2"/><ellipse cx="5.4" cy="11" rx="1.9" ry="2.5"/><ellipse cx="18.6" cy="11" rx="1.9" ry="2.5"/><ellipse cx="9.2" cy="6.6" rx="1.9" ry="2.6"/><ellipse cx="14.8" cy="6.6" rx="1.9" ry="2.6"/></g>',
    ward: '<path d="M12 2.8 19.5 6v5.4c0 4.7-3 8-7.5 9.8-4.5-1.8-7.5-5.100-7.500-9.800V6z"/><path d="M12 7.200c1.500 1.800 1.500 4.200 0 6.200-1.500-2-1.500-4.400 0-6.200z" fill="currentColor"/>',
    beam: '<path d="M3 8.500c3.500 0 4.500 1.300 5 3.500-.5 2.200-1.500 3.500-5 3.500"/><path d="M10.500 12h10.500M12 8.200l7.500-3.400M12 15.800l7.500 3.400"/>',
    swap: '<path d="M4 9h13M13.500 5.500 17 9l-3.500 3.500"/><path d="M20 15H7M10.500 11.500 7 15l3.500 3.500"/>',
    bag: '<path d="M7.500 9.500V8a4.500 4.500 0 0 1 9 0v1.500"/><path d="M4.500 9.500h15l-1 9a2.500 2.500 0 0 1-2.500 2.300H8a2.500 2.500 0 0 1-2.500-2.300z"/><path d="M4.800 12.500c4.500 2.500 9.900 2.500 14.400 0"/><circle cx="12" cy="14.600" r="1.300" fill="currentColor"/>',
    scroll: '<path d="M7 4h10.500A2.500 2.500 0 0 1 20 6.500V8h-4"/><path d="M16 6.500V17a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-1h9.500"/><path d="M7 4a2.500 2.500 0 0 0-2.500 2.500V16"/><path d="M8 9h4.500M8 12.300h4.500"/>',
    whisper: '<path d="M4 17.500V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H9z"/><path d="M8.500 9.500c1-1 2-1 3 0s2 1 3 0M8.500 13h4"/>',
    hush: '<circle cx="12" cy="12" r="8.500"/><path d="M8 14.500h8M9.500 13v3M12 13v3M14.500 13v3"/><circle cx="9" cy="9.500" r=".8" fill="currentColor"/><circle cx="15" cy="9.500" r=".8" fill="currentColor"/>',
    quill: '<path d="M5 20c1-8 5-14 14-16-.5 7-5 11.500-11 12"/><path d="M5 20 13 10.500"/>',
    keyhole: '<circle cx="12" cy="9.500" r="4"/><path d="M10 13l-1.500 7h7L14 13"/>',
    minus: '<path d="M5 12h14"/>',
    next: '<path d="m9 5 7 7-7 7"/>',
    bell: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15z"/><path d="M10 21h4M12 5V3"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 5.500H5c0 3 1 4.500 3.500 4.500M16 5.500h3c0 3-1 4.500-3.500 4.500M12 13v4M8.500 20h7l-1-3h-5z"/>',
    pause: '<path d="M8.500 5.500v13M15.500 5.500v13"/>'
  };
  const icon = (name, size) => `<svg class="ico" viewBox="0 0 24 24" width="${size || 22}" height="${size || 22}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.star}</svg>`;

  /* ------------------------------------------------------------------ ornaments */
  function orn(kind) {
    if (kind === 'corner') return '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><path d="M3 30V9a6 6 0 0 1 6-6h21"/><path d="M8 26V13.5A5.5 5.5 0 0 1 13.5 8H26" opacity=".55"/><path d="M3 9c5 0 8 2 9 6M9 3c0 5 2 8 6 9" opacity=".8"/><circle cx="14.5" cy="14.5" r="1.8" fill="currentColor" stroke="none"/><path d="M30 3c2.5 0 4 1.3 4 3.2S32.4 9 31 8M3 30c0 2.5 1.3 4 3.2 4S9 32.4 8 31"/></svg>';
    if (kind === 'sprig') return '<svg viewBox="0 0 120 40" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M6 30C30 26 52 22 60 10c8 12 30 16 54 20"/><path d="M22 27c-2-7 3-12 10-13-1 7-4 11-10 13zM40 22c-1-8 5-13 12-13-1 8-6 12-12 13zM98 27c2-7-3-12-10-13 1 7 4 11 10 13zM80 22c1-8-5-13-12-13 1 8 6 12 12 13z" fill="currentColor" fill-opacity=".18"/><circle cx="60" cy="8" r="3.2" fill="currentColor" stroke="none"/><circle cx="54" cy="15" r="2.2" fill="currentColor" fill-opacity=".7" stroke="none"/><circle cx="66" cy="15" r="2.2" fill="currentColor" fill-opacity=".7" stroke="none"/></svg>';
    if (kind === 'spark') return '<svg viewBox="0 0 20 20"><path d="M10 0c.6 5.2 3.2 8.4 10 10-6.8 1.6-9.4 4.8-10 10-.6-5.2-3.2-8.4-10-10 6.8-1.6 9.4-4.8 10-10z" fill="currentColor"/></svg>';
    /* divider */
    return '<svg class="divider-orn" viewBox="0 0 180 16" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M4 8h58M118 8h58" stroke-width=".9" opacity=".6"/><path d="M62 8c6-6 12-6 16 0-4 6-10 6-16 0zM118 8c-6-6-12-6-16 0 4 6 10 6 16 0z" stroke-width="1.1"/><path d="M90 1.5l6.5 6.5-6.5 6.5L83.5 8z" fill="currentColor" stroke="none"/><circle cx="78.5" cy="8" r="1.3" fill="currentColor" stroke="none"/><circle cx="101.5" cy="8" r="1.3" fill="currentColor" stroke="none"/></svg>';
  }
  function corners(panel) { ['tl', 'tr', 'bl', 'br'].forEach(k => { const s = svgEl(orn('corner')); s.classList.add('corner', k); panel.appendChild(s); }); return panel; }

  /* ================================================================== MOTIFS
     Each motif draws in a 100×100 box. o = {a: main colour, b: second colour, ink: dark line,
     glow: light colour, id: unique prefix}. Returns SVG markup. */
  const M = {};
  M.eye = o => `<path d="M8 50C24 26 76 26 92 50 76 74 24 74 8 50z" fill="${o.ink}" fill-opacity=".55" stroke="${o.a}" stroke-width="3"/>
    <circle cx="50" cy="50" r="17" fill="${o.b}"/><circle cx="50" cy="50" r="17" fill="none" stroke="${o.a}" stroke-width="2"/>
    <circle cx="50" cy="50" r="7.5" fill="${o.ink}"/><circle cx="56" cy="44" r="3.6" fill="${o.glow}"/>
    <path d="M50 14v9M30 20l4 7M70 20l-4 7M16 32l6 5M84 32l-6 5" stroke="${o.a}" stroke-width="2.6" stroke-linecap="round"/>`;
  M.flame = o => `<path d="M50 92c-17 0-27-11-27-25 0-17 15-24 18-47 13 9 18 19 17 30 5-3 8-8 9-13 7 8 10 16 10 25 0 18-11 30-27 30z" fill="${o.a}"/>
    <path d="M50 92c-9 0-15-6-15-14 0-9 8-13 10-25 7 6 9 11 9 16 3-2 5-4 6-7 3 5 5 9 5 14 0 9-6 16-15 16z" fill="${o.b}"/>
    <path d="M50 92c-4 0-7-3-7-7 0-5 4-7 6-12 3 4 5 7 5 10 0 5-1 9-4 9z" fill="${o.glow}"/>`;
  M.wick = o => `<rect x="38" y="58" width="24" height="34" rx="3" fill="${o.b}"/><path d="M38 64c6 3 18 3 24 0" stroke="${o.ink}" stroke-opacity=".35" stroke-width="2" fill="none"/>
    <path d="M50 58v-7" stroke="${o.ink}" stroke-width="2.4"/>
    <path d="M50 52c-9 0-14-6-14-13 0-9 9-13 14-29 5 16 14 20 14 29 0 7-5 13-14 13z" fill="${o.a}"/>
    <path d="M50 52c-4 0-7-3-7-7 0-5 5-7 7-15 2 8 7 10 7 15 0 4-3 7-7 7z" fill="${o.glow}"/>`;
  M.fern = o => { let s = `<path d="M50 94C50 70 49 44 58 26c5-10 16-14 22-8 5 5 2 13-5 13-6 0-7-7-3-9" fill="none" stroke="${o.a}" stroke-width="3.4" stroke-linecap="round"/>`;
    for (let i = 0; i < 6; i++) { const y = 86 - i * 10, l = 18 - i * 2.2; s += `<path d="M${50 + i * .9} ${y}c-${l * .4} -2 -${l} -8 -${l} -${l * .5} ${l * .55} 0 ${l * .85} ${l * .3} ${l} ${l * .55}z" fill="${o.a}"/><path d="M${50 + i * .9} ${y - 3}c${l * .4} -2 ${l} -8 ${l} -${l * .5} -${l * .55} 0 -${l * .85} ${l * .3} -${l} ${l * .55}z" fill="${o.b}"/>`; }
    return s; };
  M.tide = o => `<path d="M8 66c10-10 20-10 28 0s20 10 28 0 20-10 28 0" fill="none" stroke="${o.a}" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M8 82c10-10 20-10 28 0s20 10 28 0 20-10 28 0" fill="none" stroke="${o.b}" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M64 14a22 22 0 1 0 14 39A26 26 0 0 1 64 14z" fill="${o.glow}"/><circle cx="30" cy="30" r="2.2" fill="${o.glow}"/><circle cx="22" cy="46" r="1.5" fill="${o.glow}"/>`;
  M.gale = o => `<path d="M14 40h46a12 12 0 1 0-12-12" fill="none" stroke="${o.a}" stroke-width="5" stroke-linecap="round"/>
    <path d="M10 56h62a12 12 0 1 1-12 12" fill="none" stroke="${o.b}" stroke-width="5" stroke-linecap="round"/>
    <path d="M22 72h24" stroke="${o.a}" stroke-width="5" stroke-linecap="round"/><path d="M80 20l1.8 5 5 1.8-5 1.8-1.8 5-1.8-5-5-1.8 5-1.8z" fill="${o.glow}"/>`;
  M.vine = o => `<path d="M20 92C16 70 40 66 36 48S12 30 30 14" fill="none" stroke="${o.a}" stroke-width="4" stroke-linecap="round"/>
    <path d="M80 92c4-22-20-26-16-44s24-18 6-34" fill="none" stroke="${o.b}" stroke-width="4" stroke-linecap="round"/>
    <path d="M36 48c10 2 18-4 28 0" fill="none" stroke="${o.a}" stroke-width="3" stroke-linecap="round"/>
    ${[[28, 70, -30], [40, 30, 40], [66, 64, 210], [60, 26, 150], [50, 48, 90]].map(([x, y, r]) => `<path transform="translate(${x} ${y}) rotate(${r})" d="M0 0c6-8 16-8 20 0-6 6-14 6-20 0z" fill="${o.b}"/>`).join('')}
    ${[[24, 80], [33, 58], [74, 78], [67, 42]].map(([x, y]) => `<path d="M${x} ${y}l-5-3 4 6z" fill="${o.glow}"/>`).join('')}`;
  M.ward = o => `<circle cx="50" cy="50" r="38" fill="none" stroke="${o.a}" stroke-width="3"/><circle cx="50" cy="50" r="30" fill="${o.b}" fill-opacity=".25" stroke="${o.a}" stroke-width="1.5" stroke-dasharray="3 4"/>
    <path d="M50 22l24 14v28L50 78 26 64V36z" fill="none" stroke="${o.glow}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M50 34l13 8v16l-13 8-13-8V42z" fill="${o.a}" fill-opacity=".85"/><circle cx="50" cy="50" r="5" fill="${o.glow}"/>`;
  M.swirl = o => `<path d="M50 50m0-4a4 4 0 1 1-4 4 10 10 0 0 1 10-10 16 16 0 0 1 16 16 22 22 0 0 1-22 22A28 28 0 0 1 22 50 34 34 0 0 1 56 16" fill="none" stroke="${o.a}" stroke-width="4" stroke-linecap="round"/>
    <path d="M84 30a38 38 0 0 1-30 58" fill="none" stroke="${o.b}" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 7"/>
    <path d="M60 12l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="${o.glow}"/>`;
  M.star = o => `<path d="M50 8c3 24 12 33 38 42-26 9-35 18-38 42-3-24-12-33-38-42 26-9 35-18 38-42z" fill="${o.a}"/>
    <path d="M50 26c2 13 7 19 20 24-13 5-18 11-20 24-2-13-7-19-20-24 13-5 18-11 20-24z" fill="${o.glow}"/>
    <path d="M78 14l1.5 4.5 4.5 1.5-4.5 1.5L78 26l-1.5-4.5L72 20l4.5-1.5zM20 72l1.2 3.6 3.6 1.2-3.6 1.2L20 82l-1.2-3.8-3.6-1.2 3.6-1.2z" fill="${o.b}"/>`;
  M.moon = o => `<path d="M62 12a38 38 0 1 0 26 58A32 32 0 0 1 62 12z" fill="${o.a}"/><path d="M62 12a38 38 0 0 0-26 66 34 34 0 0 1 26-66z" fill="${o.glow}" fill-opacity=".35"/>
    <circle cx="38" cy="58" r="5" fill="${o.ink}" fill-opacity=".18"/><circle cx="48" cy="76" r="3" fill="${o.ink}" fill-opacity=".18"/><circle cx="30" cy="40" r="3.5" fill="${o.ink}" fill-opacity=".15"/>
    <path d="M80 26l1.6 4.4 4.4 1.6-4.4 1.6L80 38l-1.6-4.4-4.4-1.6 4.4-1.6z" fill="${o.glow}"/>`;
  M.feather = o => `<path d="M76 10C44 18 26 44 24 84l6 2c6-30 20-52 46-76z" fill="${o.a}"/><path d="M76 10C60 34 44 58 28 86" stroke="${o.glow}" stroke-width="2.2" fill="none"/>
    ${[0, 1, 2, 3, 4].map(i => `<path d="M${62 - i * 7} ${26 + i * 11}l${8 + i} 2" stroke="${o.b}" stroke-width="2" stroke-linecap="round"/><path d="M${60 - i * 7} ${24 + i * 11}l-${10 - i} -1" stroke="${o.b}" stroke-width="2" stroke-linecap="round"/>`).join('')}
    <path d="M24 84l-6 10" stroke="${o.a}" stroke-width="3" stroke-linecap="round"/>`;
  M.key = o => `<circle cx="34" cy="34" r="20" fill="none" stroke="${o.a}" stroke-width="7"/><circle cx="34" cy="34" r="7" fill="${o.glow}"/>
    <path d="M48 48l36 36M68 68l10-10M76 76l8-8" stroke="${o.a}" stroke-width="7" stroke-linecap="round"/><path d="M48 48l36 36" stroke="${o.glow}" stroke-width="1.6" stroke-opacity=".7"/>`;
  M.hourglass = o => `<path d="M26 10h48M26 90h48" stroke="${o.a}" stroke-width="6" stroke-linecap="round"/>
    <path d="M32 14c0 22 32 24 32 36S32 64 32 86h36c0-22-32-24-32-36s32-14 32-36z" fill="${o.b}" fill-opacity=".35" stroke="${o.a}" stroke-width="3"/>
    <path d="M40 30c4 8 16 8 20 0zM36 84c4-12 24-12 28 0z" fill="${o.glow}"/><path d="M50 50v24" stroke="${o.glow}" stroke-width="2" stroke-dasharray="2 3"/>`;
  M.bell = o => `<path d="M50 12v8" stroke="${o.a}" stroke-width="5" stroke-linecap="round"/><path d="M50 20c-18 0-24 14-24 34 0 10-6 16-10 20h68c-4-4-10-10-10-20 0-20-6-34-24-34z" fill="${o.a}"/>
    <path d="M38 30c-4 6-5 14-5 24" stroke="${o.glow}" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="50" cy="82" r="7" fill="${o.b}"/>
    <path d="M10 46c-4 8-4 16 0 24M90 46c4 8 4 16 0 24M20 50c-2 5-2 11 0 16M80 50c2 5 2 11 0 16" stroke="${o.glow}" stroke-width="2.4" stroke-linecap="round" fill="none"/>`;
  M.wave = M.tide;
  M.leaf = o => `<path d="M18 84C18 44 42 18 86 14 84 56 58 84 18 84z" fill="${o.a}"/><path d="M18 84 70 30M36 66l-2-14M50 52l-1-16M36 66l14 1M50 52l16 2" stroke="${o.glow}" stroke-width="2.2" stroke-linecap="round" fill="none"/>`;
  M.mushroom = o => `<path d="M40 56c-2 14-4 24-6 34h32c-2-10-4-20-6-34z" fill="${o.b}"/><path d="M10 58C10 34 28 16 50 16s40 18 40 42c-12 4-68 4-80 0z" fill="${o.a}"/>
    ${[[30, 36, 6], [52, 28, 5], [70, 42, 7], [44, 48, 4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${o.glow}"/>`).join('')}`;
  M.crystal = o => `<path d="M50 6 70 30 62 92H38L30 30z" fill="${o.a}"/><path d="M50 6 70 30 50 38 30 30z" fill="${o.glow}" fill-opacity=".8"/><path d="M50 38v54M30 30l8 62M70 30l-8 62" stroke="${o.ink}" stroke-opacity=".3" stroke-width="1.5"/>
    <path d="M24 56 34 46l6 46H26zM76 56 66 46l-6 46h14z" fill="${o.b}"/>`;
  M.mask = o => `<path d="M10 34c14-8 26-6 40 2 14-8 26-10 40-2-2 26-12 38-28 36-6-1-8-8-12-8s-6 7-12 8C22 72 12 60 10 34z" fill="${o.a}"/>
    <path d="M24 44c6-4 12-4 16 2-6 4-12 3-16-2zM76 44c-6-4-12-4-16 2 6 4 12 3 16-2z" fill="${o.ink}"/><path d="M50 36v22" stroke="${o.glow}" stroke-width="1.8" stroke-opacity=".6"/>
    <path d="M88 30c6 2 8 8 6 14M12 30c-6 2-8 8-6 14" stroke="${o.b}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  M.hand = o => `<path d="M32 92V56l-8-14c-2-4 4-8 7-4l7 10V24c0-5 7-5 7 0v20-26c0-5 7-5 7 0v26-22c0-5 7-5 7 0v24-16c0-5 7-5 7 0v34c0 18-8 32-22 32H32z" fill="${o.a}"/>
    <path d="M58 6l2.4 6.6L67 15l-6.6 2.4L58 24l-2.4-6.6L49 15l6.6-2.4z" fill="${o.glow}"/>`;
  M.wing = o => `<path d="M14 70C20 38 44 18 88 14 80 24 82 30 74 36c6 0 8 2 4 8-6 2-10 2-14 2 4 2 4 6 0 10-12 4-26 6-50 10z" fill="${o.a}"/>
    <path d="M30 60c14-10 30-18 50-24M24 66c14-4 28-8 40-10" stroke="${o.glow}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  M.book = o => `<path d="M10 26c14-6 28-6 40 4 12-10 26-10 40-4v52c-14-6-28-6-40 4-12-10-26-10-40-4z" fill="${o.b}"/><path d="M50 30v52" stroke="${o.ink}" stroke-opacity=".5" stroke-width="2"/>
    <path d="M18 36c8-3 16-3 24 1M18 46c8-3 16-3 24 1M18 56c8-3 16-3 24 1M58 37c8-4 16-4 24-1M58 47c8-4 16-4 24-1M58 57c8-4 16-4 24-1" stroke="${o.a}" stroke-width="2" stroke-linecap="round" fill="none"/>
    <path d="M50 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="${o.glow}"/>`;
  M.door = o => `<path d="M24 92V40a26 26 0 0 1 52 0v52z" fill="${o.ink}" fill-opacity=".6" stroke="${o.a}" stroke-width="4"/>
    <path d="M32 92V42a18 18 0 0 1 36 0v50z" fill="${o.b}"/><path d="M50 26v66" stroke="${o.ink}" stroke-opacity=".35" stroke-width="2"/>
    <circle cx="58" cy="62" r="3" fill="${o.glow}"/><path d="M12 92h76" stroke="${o.a}" stroke-width="4" stroke-linecap="round"/>
    <path d="M50 46c6 0 10 8 0 18-10-10-6-18 0-18z" fill="${o.glow}" fill-opacity=".9"/>`;
  M.dice = o => `<path d="M50 8 86 28v42L50 92 14 70V28z" fill="${o.a}"/><path d="M50 8 86 28 50 48 14 28z" fill="${o.glow}" fill-opacity=".55"/><path d="M50 48v44" stroke="${o.ink}" stroke-opacity=".3" stroke-width="2"/>
    <circle cx="50" cy="28" r="4.5" fill="${o.ink}"/><circle cx="30" cy="54" r="4" fill="${o.ink}"/><circle cx="30" cy="72" r="4" fill="${o.ink}"/><circle cx="68" cy="52" r="4" fill="${o.ink}"/><circle cx="76" cy="64" r="4" fill="${o.ink}"/><circle cx="60" cy="74" r="4" fill="${o.ink}"/>`;
  M.lantern = o => `<path d="M42 10h16M50 4v6" stroke="${o.a}" stroke-width="4" stroke-linecap="round"/><path d="M34 22h32l-6-10H40z" fill="${o.a}"/>
    <path d="M34 22c-5 18-5 42 0 60h32c5-18 5-42 0-60z" fill="${o.glow}" fill-opacity=".85"/><path d="M42 22c-3 18-3 42 0 60M58 22c3 18 3 42 0 60" stroke="${o.a}" stroke-width="3" fill="none"/>
    <path d="M50 38c8 9 8 19 0 28-8-9-8-19 0-28z" fill="${o.b}"/><rect x="30" y="82" width="40" height="10" rx="3" fill="${o.a}"/>`;
  M.bottle = o => `<path d="M42 8h16v22l20 30a20 20 0 0 1-17 32H39a20 20 0 0 1-17-32l20-30z" fill="${o.ink}" fill-opacity=".35" stroke="${o.a}" stroke-width="3"/>
    <path d="M26 64h48l4 6a20 20 0 0 1-17 22H39a20 20 0 0 1-17-22z" fill="${o.b}"/><rect x="40" y="4" width="20" height="8" rx="2" fill="${o.a}"/><circle cx="42" cy="76" r="3" fill="${o.glow}"/><circle cx="56" cy="70" r="2" fill="${o.glow}"/>`;
  M.cloud = o => `<path d="M24 72a16 16 0 0 1 2-32 22 22 0 0 1 42-6 18 18 0 0 1 8 38z" fill="${o.a}"/><path d="M30 46a14 14 0 0 1 20-8" stroke="${o.glow}" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M30 84h40M40 92h24" stroke="${o.b}" stroke-width="3.5" stroke-linecap="round"/>`;
  M.comet = o => `<path d="M16 84C40 66 56 46 66 30" stroke="${o.b}" stroke-width="10" stroke-linecap="round" stroke-opacity=".35"/><path d="M24 80C44 64 58 46 66 30" stroke="${o.a}" stroke-width="5" stroke-linecap="round"/>
    <circle cx="70" cy="26" r="13" fill="${o.a}"/><circle cx="70" cy="26" r="7" fill="${o.glow}"/><path d="M86 52l1.6 4.4 4.4 1.6-4.4 1.6L86 64l-1.6-4.4-4.4-1.6 4.4-1.6z" fill="${o.glow}"/>`;
  M.frost = o => { let s = ''; for (let i = 0; i < 6; i++) s += `<g transform="rotate(${i * 60} 50 50)"><path d="M50 50V10M50 22l-8-8M50 22l8-8M50 34l-6-6M50 34l6-6" stroke="${i % 2 ? o.b : o.a}" stroke-width="3.4" stroke-linecap="round" fill="none"/></g>`; return s + `<circle cx="50" cy="50" r="6" fill="${o.glow}"/>`; };
  M.claw = o => `<path d="M24 14c12 18 14 44 4 74 22-22 26-50 12-74zM48 10c12 20 12 46 0 80 22-24 24-56 10-80zM74 16c8 18 8 42-2 70 18-22 20-48 10-70z" fill="${o.a}"/><path d="M28 22c6 12 8 26 6 40M52 20c4 14 4 30 0 46" stroke="${o.glow}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  M.coin = o => `<circle cx="50" cy="50" r="38" fill="${o.a}"/><circle cx="50" cy="50" r="30" fill="none" stroke="${o.glow}" stroke-width="2"/><circle cx="50" cy="50" r="38" fill="none" stroke="${o.ink}" stroke-opacity=".3" stroke-width="3" stroke-dasharray="2 3"/>
    <path d="M50 30l5 13 14 1-11 9 4 14-12-8-12 8 4-14-11-9 14-1z" fill="${o.b}"/>`;
  M.broom = o => `<path d="M80 10 38 60" stroke="${o.a}" stroke-width="6" stroke-linecap="round"/><path d="M38 60c-14 2-24 14-28 32 18-4 30-14 32-28z" fill="${o.b}"/>
    <path d="M38 60l-22 30M40 62 22 92M34 58 12 84" stroke="${o.ink}" stroke-opacity=".35" stroke-width="1.6"/><path d="M34 54l12 12" stroke="${o.glow}" stroke-width="4" stroke-linecap="round"/>`;
  M.tower = o => `<path d="M34 92V40h32v52z" fill="${o.b}"/><path d="M30 40 50 6l20 34z" fill="${o.a}"/><path d="M44 92V76a6 6 0 0 1 12 0v16z" fill="${o.ink}" fill-opacity=".7"/>
    <path d="M45 50a5 5 0 0 1 10 0v8H45z" fill="${o.glow}"/><path d="M50 6V0" stroke="${o.a}" stroke-width="2"/><path d="M14 92h72" stroke="${o.a}" stroke-width="3" stroke-linecap="round"/>`;
  M.heart = o => `<path d="M50 88C20 66 10 50 10 34a20 20 0 0 1 40-6 20 20 0 0 1 40 6c0 16-10 32-40 54z" fill="${o.a}"/><path d="M26 30a10 10 0 0 1 12-6" stroke="${o.glow}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  M.cauldron = o => `<path d="M16 40h68v6c0 24-14 40-34 40S16 70 16 46z" fill="${o.ink}" fill-opacity=".9" stroke="${o.a}" stroke-width="3"/><ellipse cx="50" cy="40" rx="34" ry="8" fill="${o.b}"/>
    <path d="M28 86l-6 8M72 86l6 8" stroke="${o.a}" stroke-width="4" stroke-linecap="round"/><circle cx="40" cy="28" r="5" fill="${o.b}" fill-opacity=".7"/><circle cx="56" cy="20" r="7" fill="${o.b}" fill-opacity=".5"/><circle cx="64" cy="8" r="4" fill="${o.b}" fill-opacity=".35"/>`;
  M.gloam = o => `<path d="M50 10c10 14 30 10 34 26 4 18-12 22-8 36 3 10-8 18-18 14-6-2-10 4-16 2-10-4-6-14-16-18-14-6-16-24-4-34 8-6 12-2 18-12 2-4 6-14 10-14z" fill="${o.ink}" stroke="${o.a}" stroke-width="2.4"/>
    <path d="M30 50c8-10 32-10 40 0-8 10-32 10-40 0z" fill="${o.b}"/><ellipse cx="50" cy="50" rx="4" ry="9" fill="${o.ink}"/><circle cx="52" cy="46" r="1.6" fill="${o.glow}"/>
    <path d="M22 80c-6 4-12 4-16 0M80 82c6 4 12 2 14-2M50 90v8" stroke="${o.a}" stroke-width="2.4" stroke-linecap="round" fill="none"/>`;
  M.moth = o => `<path d="M50 30C38 8 8 10 10 30c2 16 22 20 38 18C30 52 18 64 24 80c6 12 20 4 26-18 6 22 20 30 26 18 6-16-6-28-24-32 16 2 36-2 38-18 2-20-28-22-40 0z" fill="${o.a}"/>
    <circle cx="28" cy="30" r="6" fill="${o.glow}"/><circle cx="72" cy="30" r="6" fill="${o.glow}"/><circle cx="28" cy="30" r="2.5" fill="${o.ink}"/><circle cx="72" cy="30" r="2.5" fill="${o.ink}"/>
    <path d="M50 26v50" stroke="${o.b}" stroke-width="7" stroke-linecap="round"/><path d="M48 24c-4-10-10-14-16-16M52 24c4-10 10-14 16-16" stroke="${o.b}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  M.spiral = M.swirl;
  M.creature = o => `<path d="M18 74c-6-20 6-44 30-48 26-4 40 14 38 34-1 14-10 24-24 26H30c-6 0-10-4-12-12z" fill="${o.a}"/>
    ${[[26, 32], [38, 22], [52, 20], [66, 24], [76, 34], [84, 48]].map(([x, y], i) => `<path d="M${x} ${y}l${-4 + i} -10 ${8 - i} 8z" fill="${o.b}"/>`).join('')}
    <circle cx="40" cy="56" r="7" fill="${o.glow}"/><circle cx="62" cy="56" r="7" fill="${o.glow}"/><circle cx="41" cy="57" r="3.2" fill="${o.ink}"/><circle cx="61" cy="57" r="3.2" fill="${o.ink}"/>
    <path d="M44 72c4 3 10 3 14 0" stroke="${o.ink}" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="74" cy="66" r="4" fill="${o.b}" fill-opacity=".6"/><circle cx="28" cy="66" r="4" fill="${o.b}" fill-opacity=".6"/>`;
  M.root = o => `<path d="M50 10v30c0 10-14 12-18 22s2 22-6 30M50 40c0 10 14 12 18 22s-2 22 6 30M50 46v46" stroke="${o.a}" stroke-width="5" stroke-linecap="round" fill="none"/><ellipse cx="50" cy="16" rx="12" ry="8" fill="${o.b}"/><path d="M44 10c-4-8 0-10 6-8 6-2 10 0 6 8" fill="${o.glow}"/>`;
  M.scales = o => `<path d="M50 12v76M30 88h40M18 30h64" stroke="${o.a}" stroke-width="4" stroke-linecap="round"/><path d="M18 30 8 56h20zM82 30 72 56h20z" fill="none" stroke="${o.a}" stroke-width="2"/>
    <path d="M6 56a12 8 0 0 0 24 0zM70 56a12 8 0 0 0 24 0z" fill="${o.b}"/><circle cx="50" cy="12" r="5" fill="${o.glow}"/>`;
  M.web = o => { let s = ''; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; s += `<path d="M50 50L${f2(50 + Math.cos(a) * 44)} ${f2(50 + Math.sin(a) * 44)}" stroke="${o.a}" stroke-width="1.6"/>`; }
    [14, 26, 38].forEach(r => { let d = ''; for (let i = 0; i <= 8; i++) { const a = i * TAU / 8; d += (i ? 'L' : 'M') + f2(50 + Math.cos(a) * r) + ' ' + f2(50 + Math.sin(a) * r); } s += `<path d="${d}" stroke="${o.b}" stroke-width="1.8" fill="none"/>`; });
    return s + `<circle cx="50" cy="50" r="4" fill="${o.glow}"/>`; };
  M.trophy = o => `<path d="M30 12h40v18c0 16-8 26-20 26S30 46 30 30z" fill="${o.a}"/><path d="M30 18H16c0 14 6 22 16 22M70 18h14c0 14-6 22-16 22" stroke="${o.a}" stroke-width="4" fill="none"/>
    <path d="M44 56h12v14H44zM32 70h36v8H32zM26 78h48v10H26z" fill="${o.b}"/><path d="M50 18c6 7 6 14 0 21-6-7-6-14 0-21z" fill="${o.glow}"/>`;

  M.sun = o => { let r = ''; for (let i = 0; i < 12; i++) r += `<path transform="rotate(${i * 30} 50 62)" d="M50 ${i % 2 ? 22 : 14}v10" stroke="${o.a}" stroke-width="${i % 2 ? 2.4 : 3.6}" stroke-linecap="round"/>`; return `<path d="M8 78h84" stroke="${o.b}" stroke-width="3" stroke-linecap="round"/>${r}<path d="M26 78a24 24 0 0 1 48 0z" fill="${o.a}"/><path d="M34 78a16 16 0 0 1 32 0z" fill="${o.glow}"/><path d="M20 88h60M32 96h36" stroke="${o.b}" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>`; };
  M.fountain = o => `<path d="M24 90h52l-6-14H30z" fill="${o.b}"/><path d="M30 76c-4-8-2-16 6-20M70 76c4-8 2-16-6-20M50 76V30" stroke="${o.a}" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <path d="M50 30c-12-4-20 4-22 16M50 30c12-4 20 4 22 16" stroke="${o.a}" stroke-width="3" fill="none" stroke-linecap="round"/>
    ${[[50, 16, 5], [32, 22, 3], [68, 22, 3], [24, 40, 2.4], [76, 40, 2.4], [42, 8, 2], [60, 6, 2]].map(([x, y, r]) => `<path d="M${x} ${y - r * 1.6}l${r * .45} ${r * 1.15} ${r * 1.15} ${r * .45}-${r * 1.15} ${r * .45}-${r * .45} ${r * 1.15}-${r * .45}-${r * 1.15}-${r * 1.15}-${r * .45} ${r * 1.15}-${r * .45}z" fill="${o.glow}"/>`).join('')}`;
  M.spark = o => { let r = ''; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; r += `<path d="M${f2(50 + Math.cos(a) * 18)} ${f2(50 + Math.sin(a) * 18)}L${f2(50 + Math.cos(a) * (i % 2 ? 34 : 44))} ${f2(50 + Math.sin(a) * (i % 2 ? 34 : 44))}" stroke="${i % 2 ? o.b : o.a}" stroke-width="3.4" stroke-linecap="round"/>`; } return r + `<path d="M50 26c2 14 8 20 24 24-16 4-22 10-24 24-2-14-8-20-24-24 16-4 22-10 24-24z" fill="${o.a}"/><circle cx="50" cy="50" r="6" fill="${o.glow}"/>`; };
  M.stone = o => `<path d="M14 84 24 50 42 36 66 40 84 58 88 84z" fill="${o.b}"/><path d="M24 50 42 36 66 40 84 58 60 60 38 56z" fill="${o.a}"/><path d="M38 56 34 84M60 60l4 24" stroke="${o.ink}" stroke-opacity=".3" stroke-width="2"/><path d="M50 14v12M40 18l4 8M60 18l-4 8" stroke="${o.glow}" stroke-width="2.6" stroke-linecap="round"/><path d="M8 88h84" stroke="${o.a}" stroke-width="3" stroke-linecap="round"/>`;
  M.hook = o => `<path d="M50 6v8" stroke="${o.a}" stroke-width="2"/><path d="M50 14v42a16 16 0 1 1-24-14" fill="none" stroke="${o.a}" stroke-width="5" stroke-linecap="round"/><path d="M22 36l4 8 8-4" fill="none" stroke="${o.a}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M72 20c2 10 6 14 16 16-10 2-14 6-16 16-2-10-6-14-16-16 10-2 14-6 16-16z" fill="${o.glow}"/><circle cx="72" cy="66" r="3" fill="${o.b}"/><circle cx="82" cy="78" r="2" fill="${o.b}"/>`;
  M.hood = o => `<path d="M50 8C28 8 16 30 16 56c0 18-4 28-8 36h84c-4-8-8-18-8-36C84 30 72 8 50 8z" fill="${o.a}"/><path d="M50 22c-14 0-22 14-22 32 0 12 2 22 6 30h32c4-8 6-18 6-30 0-18-8-32-22-32z" fill="${o.ink}"/>
    <circle cx="42" cy="54" r="3" fill="${o.glow}"/><circle cx="58" cy="54" r="3" fill="${o.glow}"/><path d="M24 40c4-14 14-24 26-26" stroke="${o.glow}" stroke-opacity=".5" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  M.rings = o => `<circle cx="50" cy="50" r="10" fill="${o.a}"/><circle cx="50" cy="50" r="22" fill="none" stroke="${o.a}" stroke-width="4"/><circle cx="50" cy="50" r="34" fill="none" stroke="${o.b}" stroke-width="3" stroke-dasharray="10 6"/><circle cx="50" cy="50" r="45" fill="none" stroke="${o.b}" stroke-width="2" stroke-dasharray="3 7" opacity=".7"/><circle cx="50" cy="50" r="4" fill="${o.glow}"/>`;
  M.swap = o => `<path d="M20 38h50l-10-12M80 62H30l10 12" fill="none" stroke="${o.a}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><rect x="8" y="30" width="16" height="16" rx="4" fill="${o.b}"/><rect x="76" y="54" width="16" height="16" rx="4" fill="${o.glow}"/><circle cx="16" cy="38" r="2.4" fill="${o.ink}"/><circle cx="84" cy="62" r="2.4" fill="${o.ink}"/>`;
  M.wands = o => `<path d="M18 86 70 20M82 86 30 20" stroke="${o.a}" stroke-width="5" stroke-linecap="round"/><path d="M18 86l8-10M82 86l-8-10" stroke="${o.b}" stroke-width="7" stroke-linecap="round"/>
    <path d="M70 8l2.4 6.6L79 17l-6.6 2.4L70 26l-2.4-6.6L61 17l6.6-2.4zM30 8l2.4 6.6L39 17l-6.6 2.4L30 26l-2.4-6.6L21 17l6.6-2.4z" fill="${o.glow}"/>`;
  M.crown = o => `<path d="M14 72 10 30l20 18 20-30 20 30 20-18-4 42z" fill="${o.a}"/><path d="M14 72h72v12H14z" fill="${o.b}"/><circle cx="10" cy="28" r="4" fill="${o.glow}"/><circle cx="50" cy="16" r="5" fill="${o.glow}"/><circle cx="90" cy="28" r="4" fill="${o.glow}"/>
    <path d="M30 78h4M48 78h4M66 78h4" stroke="${o.ink}" stroke-width="3" stroke-linecap="round" opacity=".5"/><path d="M26 92c4-4 8 2 12-2M58 94c4-4 8 2 12-2" stroke="${o.b}" stroke-width="2" fill="none" opacity=".6"/>`;
  M.choir = o => `<path d="M50 8c-20 0-30 18-30 40v40l8-6 8 6 7-6 7 6 7-6 8 6 8-6 7 6V48C80 26 70 8 50 8z" fill="${o.a}"/><ellipse cx="40" cy="42" rx="5" ry="7" fill="${o.ink}"/><ellipse cx="60" cy="42" rx="5" ry="7" fill="${o.ink}"/><ellipse cx="50" cy="64" rx="7" ry="10" fill="${o.ink}"/><path d="M84 30c6 4 8 12 4 18M88 22c10 8 12 22 4 32" stroke="${o.glow}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>`;
  M.moss = o => `<path d="M10 86c4-14 14-20 24-18 2-12 12-18 22-14 8-8 22-4 26 8 8 2 10 14 8 24z" fill="${o.a}"/>${[[22, 74], [36, 64], [50, 58], [64, 62], [78, 72], [30, 80], [58, 76]].map(([x, y], i) => `<path d="M${x} ${y}v-10" stroke="${o.b}" stroke-width="2"/><circle cx="${x}" cy="${y - 11}" r="${i % 2 ? 2.4 : 3}" fill="${o.glow}"/>`).join('')}<path d="M66 18a10 10 0 1 0 8 16 8 8 0 0 1-8-16z" fill="${o.glow}"/>`;
  M.seed = o => `<path d="M50 10c18 14 26 34 22 54-3 16-12 26-22 26S31 80 28 64c-4-20 4-40 22-54z" fill="${o.a}"/><path d="M50 18c-4 20-4 46 0 70" stroke="${o.ink}" stroke-opacity=".35" stroke-width="2" fill="none"/>
    <path d="M40 40c6 4 14 4 20 0M38 56c8 5 16 5 24 0M40 72c6 4 14 4 20 0" stroke="${o.b}" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M72 22c6 2 10 8 8 14M80 12c10 4 14 14 10 24" stroke="${o.glow}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  M.egg = o => `<path d="M50 10c18 0 32 26 32 48 0 18-14 32-32 32S18 76 18 58c0-22 14-48 32-48z" fill="${o.a}"/><path d="M30 56c6 4 12-4 18 0s12-4 18 0 10-2 14 0" stroke="${o.b}" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="40" cy="34" r="4" fill="${o.b}" opacity=".7"/><circle cx="62" cy="72" r="5" fill="${o.b}" opacity=".7"/><path d="M34 26c4-6 10-10 16-10" stroke="${o.glow}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>`;
  M.foxmark = o => `<path d="M50 84 30 64 18 58 22 40 14 14 36 30h28l22-16-8 26 4 18-12 6z" fill="${o.a}"/><path d="M50 84 38 70l12 4 12-4z" fill="${o.ink}" fill-opacity=".55"/><path d="M22 40 30 56 44 62 50 60 56 62 70 56 78 40 70 46 58 48 50 44 42 48 30 46z" fill="${o.b}" fill-opacity=".9"/><path d="M21 18 33 31 26 34zM79 18 67 31 74 34z" fill="${o.ink}" fill-opacity=".45"/><path d="M36 50l7 3M64 50l-7 3" stroke="${o.ink}" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="80" r="3.4" fill="${o.ink}"/>`;
  M.haremark = o => `<path d="M30 86c-8 0-12-6-8-12 4-6 14-8 22-6-6-10-4-24 6-32l-2-26c0-4 6-6 8-1l6 24 4-22c1-5 8-4 8 1l-4 28c6 6 8 16 4 24 8 2 14 8 12 16-1 6-6 6-12 6z" fill="${o.a}"/><circle cx="62" cy="42" r="3" fill="${o.ink}"/><path d="M58 14l2 18M70 14l-3 18" stroke="${o.b}" stroke-width="3" stroke-linecap="round"/><path d="M40 66c6 6 14 8 22 6" stroke="${o.b}" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="24" cy="76" r="5" fill="${o.b}"/>`;
  M.heronmark = o => `<path d="M62 12c8 0 12 6 10 12l14 3-14 2c-2 6-8 8-12 14-4 7 2 14 0 22-2 9-10 14-20 14H30c6-4 12-8 14-16 2-10-6-16-2-28 3-10 10-16 20-23z" fill="${o.a}"/><path d="M42 78l-2 16M50 78l4 16M36 94h10M48 94h12" stroke="${o.a}" stroke-width="3" stroke-linecap="round"/><path d="M60 12c-6-4-14-4-20 0 6 0 12 1 18 4" fill="${o.b}"/><circle cx="66" cy="20" r="2.2" fill="${o.ink}"/><path d="M40 52c-4 8-2 16 4 20M46 46c-2 10 0 18 6 22" stroke="${o.b}" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M6 94h88" stroke="${o.b}" stroke-width="2" stroke-linecap="round" opacity=".6"/>`;
  M.mothmark = o => `<path d="M50 34C38 10 8 12 8 32c0 14 18 20 36 18-16 6-26 18-20 30 6 10 20 4 26-14 6 18 20 24 26 14 6-12-4-24-20-30 18 2 36-4 36-18 0-20-30-22-42 2z" fill="${o.a}"/><circle cx="26" cy="30" r="6" fill="${o.b}"/><circle cx="74" cy="30" r="6" fill="${o.b}"/><circle cx="26" cy="30" r="2.6" fill="${o.ink}"/><circle cx="74" cy="30" r="2.6" fill="${o.ink}"/><path d="M50 30v48" stroke="${o.b}" stroke-width="6" stroke-linecap="round"/><path d="M48 28c-4-10-10-16-18-18M52 28c4-10 10-16 18-18" stroke="${o.b}" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M30 64c4 2 6 6 6 10M70 64c-4 2-6 6-6 10" stroke="${o.b}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  const MOTIF_WORDS = [
    [/eye|sight|see|peek|watch|scry|spy|glimpse|owlish|seer|reveal/, 'eye'], [/flame|fire|ember|kindl|flare|blaze|burn|spark|torch|scorch/, 'flame'], [/candle|wick/, 'wick'],
    [/vine|tangle|bramble|snare|bind|thorn|knot/, 'vine'], [/root|mandrake|tuber/, 'root'], [/ward|shield|guard|protect|aegis|barrier|glimmer/, 'ward'],
    [/reroll|swirl|chaos|twist|swap|whirl|vortex|flitter|spin|tumble/, 'swirl'], [/star|wish|astral|nova/, 'star'], [/moon|lunar|night|dusk|eclipse/, 'moon'],
    [/feather|float|feath|levit|light ?foot|featherfoot|soar/, 'feather'], [/key|unlock|open|lock/, 'key'], [/time|hour|delay|slow|clock|haste|quick/, 'hourglass'],
    [/bell|chime|toll|ring/, 'bell'], [/wave|tide|water|sea|rain|river|mist|fog/, 'tide'], [/wind|gale|storm|gust|breeze|air|sky/, 'gale'], [/leaf|herb|sprig|fern|green|grow|bloom|flower|petal/, 'leaf'],
    [/mushroom|toadstool|fung|spore|cap/, 'mushroom'], [/crystal|gem|shard|quartz|salt|stone|glass/, 'crystal'], [/mask|bluff|trick|fib|lie|disguise|decoy|mirror|gossip/, 'mask'],
    [/hand|grab|steal|pinch|filch|swipe|touch/, 'hand'], [/wing|fly|flight|bat|bird/, 'wing'], [/book|tome|lesson|study|learn|page|lore|scroll/, 'book'], [/door|passage|corridor|gate|secret/, 'door'],
    [/dice|die|luck|chance|gamble|roll/, 'dice'], [/lantern|glow|lamp|light/, 'lantern'], [/bottle|potion|brew|tonic|draught|elixir|philter/, 'bottle'], [/cloud|vapou?r|smoke/, 'cloud'],
    [/comet|meteor|shoot|bolt|dart|missile/, 'comet'], [/frost|ice|snow|chill|cold|freeze/, 'frost'], [/claw|fang|bite|beast|tooth|scratch/, 'claw'], [/coin|gold|treasure|riches|bounty|reward/, 'coin'],
    [/broom|race|spire|ride/, 'broom'], [/tower|castle|spire|belfry/, 'tower'], [/heart|love|kind|soothe|calm|friend|heal/, 'heart'], [/cauldron|kettle|pot|stew/, 'cauldron'],
    [/gloam|dark|shadow|dread|curse|hex|doom/, 'gloam'], [/moth/, 'moth'], [/creature|wump|monster|critter|pet/, 'creature'], [/balance|scale|judge|fair|trade/, 'scales'], [/web|spider|net|trap/, 'web'],
    [/cup|trophy|win|victor|crown/, 'trophy']
  ];
  const MOTIF_KEYS = Object.keys(M);
  function motifKey(word) {
    if (!word) return 'star'; const w = String(word).toLowerCase();
    if (M[w]) return w;
    for (const [re, k] of MOTIF_WORDS) if (re.test(w)) return k;
    return MOTIF_KEYS[hash(w) % MOTIF_KEYS.length];
  }
  /* Rulebook content → art. Keys are lower-case names without spaces/punctuation. */
  const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const CONTENT_ART = {
    spell: { flitterbang: 'swirl', brightspur: 'star', tanglevine: 'vine', glimmerward: 'ward', kindlewink: 'eye', sparkwell: 'spark', greenthumb: 'leaf', quickstudy: 'book', hearthbond: 'heart', lowlight: 'wick', steadfast: 'stone', dawnflare: 'sun', starlure: 'hook', turnabout: 'mask', shroud: 'hood', pilfer: 'hand', wellspring: 'fountain', gloamward: 'moon', starfall: 'comet', moonlatch: 'key', thunderclap: 'rings', swapwhistle: 'swap', doublecast: 'wands' },
    potion: { steadyhanddraught: ['hand', 205], brightflask: ['star', 44], luckroottea: ['root', 28], glowdrop: ['lantern', 50], owlsightdraught: ['eye', 222], mirrorshade: ['mask', 285], hushwater: ['cloud', 188], emberheartelixir: ['flame', 8], bloomtonic: ['leaf', 118], sagebrew: ['book', 165], thornwater: ['vine', 96] },
    ingredient: { dewcap: ['mushroom', '#c2563a', '#f1e2c4', 1], moonmoss: ['moss', '#6f9a5a', '#cfe6b8', 2], frostfern: ['fern', '#5f9ab8', '#d6eef6', 3], starsalt: ['crystal', '#b8a6e8', '#fff1c4', 4], emberroot: ['root', '#c8622a', '#ffb06a', 5], stormseed: ['seed', '#5a6aa8', '#b9c6ff', 6] },
    villain: { gloam: ['gloam', '#b36dff', 'eye'], thegloam: ['gloam', '#b36dff', 'eye'], hollowchoir: ['choir', '#b8c8e0', 'choir'], thehollowchoir: ['choir', '#b8c8e0', 'choir'], rustwarden: ['key', '#d0703a', 'key'], therustwarden: ['key', '#d0703a', 'key'], mothqueen: ['moth', '#e0cfa0', 'moth'], themothqueen: ['moth', '#e0cfa0', 'moth'], ashencrown: ['crown', '#ff7a3a', 'crown'], theashencrown: ['crown', '#ff7a3a', 'crown'] }
  };
  function artFor(type, name) { const t = CONTENT_ART[type]; return t ? t[slug(name)] || null : null; }
  function motif(key, o) { o = Object.assign({ a: '#e8c264', b: '#b98bff', ink: '#1a1030', glow: '#fff4d6' }, o || {}); return M[motifKey(key)](o); }

  /* ================================================================== GOLD DEFS */
  const goldStops = (id, x1, y1, x2, y2) => `<linearGradient id="${id}" x1="${x1 || 0}" y1="${y1 || 0}" x2="${x2 == null ? 1 : x2}" y2="${y2 == null ? 1 : y2}">
    <stop offset="0" stop-color="#fff3c8"/><stop offset=".18" stop-color="#e9c468"/><stop offset=".42" stop-color="#8f6620"/><stop offset=".6" stop-color="#f3d27c"/><stop offset=".78" stop-color="#b7862e"/><stop offset="1" stop-color="#fff0bd"/></linearGradient>`;
  const copperStops = id => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9fe3d2"/><stop offset=".3" stop-color="#3f9c8a"/><stop offset=".55" stop-color="#c47c4a"/><stop offset=".8" stop-color="#2a7064"/><stop offset="1" stop-color="#7fd0bd"/></linearGradient>`;

  /* ================================================================== IMAGE SLOTS
     Painted art can replace procedural art anywhere a slot exists. Register URLs with
     Art.setImages({'spell/kindlewink': url, 'house/emberwick': url, 'backdrop/portrait': url, ...})
     (or nested: {spell: {kindlewink: url}}). Keys are '<type>/<slug(name)>'. A slot shows the
     procedural art first, fades the image in once it has loaded, and keeps the fallback if it fails. */
  const IMAGES = {};
  function setImages(map, prefix) { for (const k in map || {}) { const v = map[k], key = prefix ? prefix + '/' + slug(k) : k; if (v && typeof v === 'object') setImages(v, key); else if (v) IMAGES[prefix ? key : k.split('/').map((x, i) => i ? slug(x) : x).join('/')] = String(v); } }
  const imageFor = (type, name) => IMAGES[type + '/' + slug(name)] || null;
  const setImagesPublic = map => { setImages(map); try { if (Object.keys(IMAGES).some(k => k.startsWith('backdrop/'))) scene.refreshBackdrop(); } catch (e) {} };
  const slotImg = (url, x, y, w, hh, clip, fit) => url ? `<image data-slot href="${esc(url)}" x="${x}" y="${y}" width="${w}" height="${hh}" preserveAspectRatio="${fit || 'xMidYMid slice'}" ${clip ? `clip-path="url(#${clip})"` : ''} style="opacity:0;transition:opacity .6s"/>` : '';
  function wireSlots(root) {
    root.querySelectorAll('image[data-slot]').forEach(im => {
      const done = () => { im.style.opacity = '1'; root.querySelectorAll('[data-fallback]').forEach(f => { f.style.transition = 'opacity .6s'; f.style.opacity = '0'; }); };
      im.addEventListener('load', done, { once: true }); im.addEventListener('error', () => im.remove(), { once: true });
    });
    return root;
  }
  function preload(urls) { (urls || Object.values(IMAGES)).forEach(u => { try { const i = new Image(); i.decoding = 'async'; i.src = u; } catch (e) {} }); }

  /* ================================================================== CRESTS
     A crest is a lantern pane: an ogee-arched, leaf-pointed shield of leaded glass in the
     house colour, framed in gold leaf and hung from a ring. */
  const PANE = 'M20 42C20 30 38 26 50 14 62 26 80 30 80 42V92C80 104 64 112 50 124 36 112 20 104 20 92Z';
  const METALS = { gold: ['#fff3c8', '#e9c468', '#8f6620', '#f3d27c', '#b7862e', '#fff0bd'], copper: ['#ffd9b8', '#d88a55', '#6e3516', '#f0a874', '#9a4e26', '#ffe2c8'], silver: ['#ffffff', '#c9cfdb', '#5f6778', '#e6e9f0', '#8a92a4', '#f6f8fc'], pearl: ['#ffffff', '#efe9dc', '#9d968a', '#f8f4ea', '#c4bcae', '#ffffff'] };
  const metalStops = (id, k) => { const m = METALS[k] || METALS.gold; return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${m.map((c, i) => `<stop offset="${[0, .18, .42, .6, .78, 1][i]}" stop-color="${c}"/>`).join('')}</linearGradient>`; };
  function crestSVG(h, size) {
    const id = uid('cr'), c = h.c || '#888', d = h.d || '#222', l = h.l || '#eee', img = h.image || imageFor('house', h.id);
    let lattice = '';
    for (let i = -6; i < 10; i++) { lattice += `<path d="M${i * 14} 10l70 120M${i * 14 + 70} 10l-70 120"/>`; }
    return `<svg class="crest" viewBox="0 0 100 132" width="${size || 72}" height="${(size || 72) * 1.32}" aria-hidden="true"><defs>${metalStops(id + 'g', h.rim)}
      <radialGradient id="${id}f" cx=".5" cy=".38" r=".7"><stop offset="0" stop-color="${l}"/><stop offset=".32" stop-color="${c}"/><stop offset="1" stop-color="${d}"/></radialGradient>
      <clipPath id="${id}c"><path d="${PANE}"/></clipPath></defs>
      <circle cx="50" cy="7" r="5" fill="none" stroke="url(#${id}g)" stroke-width="2.6"/>
      <path d="M43 17c2-4 4-5 7-5s5 1 7 5" fill="none" stroke="url(#${id}g)" stroke-width="3"/>
      <path d="${PANE}" fill="url(#${id}f)"/>
      <g clip-path="url(#${id}c)"><g stroke="${d}" stroke-opacity=".42" stroke-width="1.3" fill="none">${lattice}</g>
        <ellipse cx="38" cy="44" rx="10" ry="26" fill="#fff" fill-opacity=".12" transform="rotate(18 38 44)"/></g>
      <g data-fallback transform="translate(21 40) scale(.58)"><g transform="translate(1.5 2)" opacity=".35">${motif(h.emblem || h.id, { a: d, b: d, ink: d, glow: d })}</g>${motif(h.emblem || h.id, { a: h.e || '#fff1c4', b: h.e2 || l, ink: d, glow: '#ffffff' })}</g>
      ${slotImg(img, 22, 34, 56, 72, id + 'c', 'xMidYMid meet')}
      <path d="${PANE}" fill="none" stroke="#1a1206" stroke-width="7" stroke-opacity=".55"/>
      <path d="${PANE}" fill="none" stroke="url(#${id}g)" stroke-width="4.2"/>
      <path d="${PANE}" fill="none" stroke="#fff6d8" stroke-width=".8" stroke-opacity=".7" transform="translate(50 70) scale(.9) translate(-50 -70)"/>
      <circle cx="20" cy="66" r="3.4" fill="${l}" stroke="url(#${id}g)" stroke-width="1.4"/><circle cx="80" cy="66" r="3.4" fill="${l}" stroke="url(#${id}g)" stroke-width="1.4"/>
      <path d="M50 124v6" stroke="url(#${id}g)" stroke-width="2.4" stroke-linecap="round"/><circle cx="50" cy="130" r="1.8" fill="#e9c468"/></svg>`;
  }
  function crest(house, opts) { const h = typeof house === 'string' ? (HOUSES[house] || { id: house, name: house, c: playerColor(house).c, d: playerColor(house).d, l: playerColor(house).l, emblem: motifKey(house) }) : house; return wireSlots(svgEl(crestSVG(h, (opts && opts.size) || 72))); }

  /* ================================================================== WAX SEAL */
  function sealSVG(o) {
    o = o || {}; const id = uid('sl'), c = o.color || '#9b2230', r = rng(hash(o.seed || o.glyph || 'seal'));
    let d = ''; const N = 22;
    for (let i = 0; i <= N; i++) { const a = i / N * TAU, rr = 44 + (r() - .5) * 7 + (i % 3 === 0 ? 2.5 : 0); d += (i ? 'L' : 'M') + f2(50 + Math.cos(a) * rr) + ' ' + f2(50 + Math.sin(a) * rr); }
    return `<svg class="seal" viewBox="0 0 100 100" style="--sz:${o.size || 72}px" aria-hidden="true"><defs>
      <radialGradient id="${id}a" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="${shade(c, .35)}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -.55)}"/></radialGradient>
      <radialGradient id="${id}b" cx=".6" cy=".65" r=".7"><stop offset="0" stop-color="${shade(c, -.15)}"/><stop offset="1" stop-color="${shade(c, -.45)}"/></radialGradient></defs>
      <path d="${d}Z" fill="url(#${id}a)"/>
      <circle cx="50" cy="50" r="31" fill="url(#${id}b)"/><circle cx="50" cy="50" r="31" fill="none" stroke="${shade(c, .3)}" stroke-width="1.6" stroke-opacity=".7"/>
      <circle cx="50" cy="50" r="27" fill="none" stroke="${shade(c, -.6)}" stroke-width="1" stroke-dasharray="1.5 2.5" stroke-opacity=".8"/>
      <g transform="translate(31.5 32.5) scale(.37)" opacity=".95"><g transform="translate(2 3)">${motif(o.glyph || 'star', { a: shade(c, -.6), b: shade(c, -.6), ink: shade(c, -.6), glow: shade(c, -.6) })}</g>${motif(o.glyph || 'star', { a: shade(c, .45), b: shade(c, .25), ink: shade(c, -.3), glow: shade(c, .6) })}</g>
      <ellipse cx="34" cy="28" rx="12" ry="6" fill="#fff" fill-opacity=".22" transform="rotate(-30 34 28)"/></svg>`;
  }
  const seal = o => svgEl(sealSVG(o));

  /* ================================================================== AVATARS (familiars) */
  const AV = {};
  const mirror = s => `<g>${s}</g><g transform="matrix(-1 0 0 1 100 0)">${s}</g>`;
  const glossEye = (x, y, rx, ry, iris, pupil) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${iris || '#1b1020'}"/>${pupil ? `<ellipse cx="${x}" cy="${y}" rx="${pupil[0]}" ry="${pupil[1]}" fill="#120a10"/>` : ''}<ellipse cx="${f2(x + rx * .35)}" cy="${f2(y - ry * .4)}" rx="${f2(rx * .36)}" ry="${f2(ry * .3)}" fill="#fff" fill-opacity=".95"/><circle cx="${f2(x - rx * .35)}" cy="${f2(y + ry * .4)}" r="${f2(rx * .16)}" fill="#fff" fill-opacity=".6"/>`;
  AV.fox = () => `<ellipse cx="50" cy="104" rx="34" ry="22" fill="#f6e6cc"/>
    ${mirror('<path d="M24 46 18 6c10 4 22 14 28 26z" fill="#e2702f"/><path d="M26 38 23 15c6 3 12 9 16 16z" fill="#3b1b0e"/>')}
    <path d="M50 26c13 0 24 6 30 17l11 20c-10 4-25 12-35 22-3 3-9 3-12 0C34 75 19 67 9 63l11-20c6-11 17-17 30-17z" fill="#e8793a"/>
    <path d="M50 26c13 0 24 6 30 17l2 4C72 38 60 36 50 44 40 36 28 38 18 47l2-4c6-11 17-17 30-17z" fill="#f29a55"/>
    ${mirror('<path d="M9 63c10 4 25 12 35 22 2 2 4 2.6 6 2.6V72c-8-2-20-10-28-20z" fill="#fbf0dc"/>')}
    ${glossEye(37, 58, 4.6, 5.4, '#2a1408')}${glossEye(63, 58, 4.6, 5.4, '#2a1408')}
    <path d="M45.5 80.5c2-2 7-2 9 0-1 3-3 4.5-4.5 4.5s-3.5-1.5-4.5-4.5z" fill="#1a0d08"/>
    <path d="M32 51c3-2 7-2 9 0M59 51c2-2 6-2 9 0" stroke="#7a3412" stroke-width="1.6" stroke-linecap="round" fill="none"/>`;
  AV.cat = () => `<ellipse cx="50" cy="106" rx="34" ry="22" fill="#262641"/><path d="M42 92c4 6 12 6 16 0l-2 12h-12z" fill="#e9e3d4"/>
    ${mirror('<path d="M21 50 17 12l27 20z" fill="#2c2c4a"/><path d="M23 42 21 20l15 12z" fill="#7a5878"/>')}
    <path d="M50 28c21 0 34 14 34 33 0 19-15 31-34 31S16 80 16 61c0-19 13-33 34-33z" fill="#2c2c4a"/>
    <path d="M50 28c21 0 34 14 34 33 0 2 0 3-.3 5C80 50 66 42 50 42S20 50 16.3 66C16 64 16 63 16 61c0-19 13-33 34-33z" fill="#3a3a5e"/>
    ${glossEye(37, 58, 7.5, 8, '#e8d25c', [1.8, 6.5])}${glossEye(63, 58, 7.5, 8, '#e8d25c', [1.8, 6.5])}
    <path d="M47 70h6l-3 3.4z" fill="#e7a0b0"/><path d="M50 73.5v3M50 76.5c-2 2-4.5 2-6 .5M50 76.5c2 2 4.5 2 6 .5" stroke="#c8c3d8" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    <path d="M30 72l-16-2M30 76l-15 3M70 72l16-2M70 76l15 3" stroke="#d8d4e8" stroke-width=".9" stroke-opacity=".7"/>`;
  AV.hare = () => `<ellipse cx="50" cy="106" rx="32" ry="22" fill="#b8895c"/>
    ${mirror('<path d="M38 40C30 22 29 6 34-2c8 2 12 18 12 40z" fill="#c99d6d"/><path d="M39 34C34 22 33 10 35 4c4 3 6 14 6 30z" fill="#efb7a6"/>')}
    <path d="M50 34c17 0 28 13 28 30 0 17-11 28-28 28S22 81 22 64c0-17 11-30 28-30z" fill="#c99d6d"/>
    <ellipse cx="50" cy="76" rx="15" ry="12" fill="#f5e6cc"/>
    ${glossEye(36, 60, 5, 6, '#3b210f')}${glossEye(64, 60, 5, 6, '#3b210f')}
    <path d="M46 70c2-1.5 6-1.5 8 0-1 2.5-2.5 3.5-4 3.5s-3-1-4-3.5z" fill="#d97a86"/><path d="M50 73.5v3.5M50 77c-2 2-4.5 2-6 .5M50 77c2 2 4.5 2 6 .5" stroke="#8a5a3c" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
  AV.moth = () => `${mirror('<path d="M50 50C42 28 22 16 10 24 0 32 6 50 26 56c10 2 18 0 24-6z" fill="#b5d7a8"/><path d="M50 50C42 34 28 26 18 30c-6 4-4 14 8 20 8 3 16 3 24 0z" fill="#d9eccb"/><circle cx="26" cy="38" r="6" fill="#f3c86a"/><circle cx="26" cy="38" r="3" fill="#7a3d5c"/><path d="M50 54C40 58 28 66 26 80c-1 12 12 12 18 2 4-8 6-18 6-28z" fill="#9cc496"/><circle cx="36" cy="76" r="3.4" fill="#f3c86a"/>')}
    <ellipse cx="50" cy="64" rx="8" ry="22" fill="#f4e7c6"/><path d="M44 58h12M44 66h12M45 74h10" stroke="#d8c49a" stroke-width="1.6"/>
    <circle cx="50" cy="42" r="10" fill="#f8eed6"/>${glossEye(46, 42, 3.4, 3.8, '#2a1a24')}${glossEye(54, 42, 3.4, 3.8, '#2a1a24')}
    ${mirror('<path d="M47 33C44 22 38 16 30 13" stroke="#f4e7c6" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M44 26l-5 1M41 21l-4-1M37 17l-3-3M45 30l-4 3M42 24l-3 3" stroke="#f4e7c6" stroke-width="1.1" stroke-linecap="round"/>')}`;
  AV.toad = () => `<path d="M8 76c0-22 18-34 42-34s42 12 42 34c0 20-20 28-42 28S8 96 8 76z" fill="#7d9a4c"/>
    <path d="M14 74c0-16 16-26 36-26s36 10 36 26" fill="#91ad5a"/>
    ${mirror('<circle cx="30" cy="46" r="15" fill="#7d9a4c"/><circle cx="30" cy="46" r="11" fill="#e8c264"/><ellipse cx="30" cy="47" rx="7" ry="3.2" fill="#1b1408"/><ellipse cx="26" cy="42" rx="3.4" ry="2.4" fill="#fff" fill-opacity=".9"/><circle cx="20" cy="64" r="2.4" fill="#5e7a36"/><circle cx="14" cy="76" r="2" fill="#5e7a36"/><circle cx="26" cy="82" r="1.8" fill="#5e7a36"/><ellipse cx="26" cy="74" rx="6" ry="3.4" fill="#e8907a" fill-opacity=".45"/>')}
    <path d="M24 72c8 7 44 7 52 0" stroke="#3d4d20" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M45 62h1.5M54 62h1.5" stroke="#3d4d20" stroke-width="2" stroke-linecap="round"/>`;
  AV.hedgehog = () => { let sp = ''; for (let i = 0; i <= 20; i++) { const a = Math.PI + i / 20 * Math.PI, r0 = i % 2 ? 34 : 46; sp += (i ? 'L' : 'M') + f2(50 + Math.cos(a) * r0 * 1.05) + ' ' + f2(70 + Math.sin(a) * r0); } return `
    <path d="${sp}L94 100H6z" fill="#6b4a32"/><path d="${sp.replace(/M[^L]+/, m => m)}" fill="none" stroke="#a37b55" stroke-width="2" stroke-linejoin="round"/>
    <path d="M24 72c0-15 12-24 26-24s26 9 26 24c0 14-12 24-26 24S24 86 24 72z" fill="#ead2a8"/>
    <path d="M50 48c12 0 22 7 25 18-8-6-16-8-25-8s-17 2-25 8c3-11 13-18 25-18z" fill="#d7b98a"/>
    ${glossEye(40, 68, 3.6, 4.2, '#1a0f08')}${glossEye(60, 68, 3.6, 4.2, '#1a0f08')}
    <ellipse cx="50" cy="83" rx="4.6" ry="3.6" fill="#1a0f08"/><ellipse cx="48.6" cy="81.8" rx="1.4" ry="1" fill="#fff" fill-opacity=".7"/>
    <ellipse cx="33" cy="78" rx="5" ry="3" fill="#e8907a" fill-opacity=".45"/><ellipse cx="67" cy="78" rx="5" ry="3" fill="#e8907a" fill-opacity=".45"/>`; };
  AV.bat = () => `${mirror('<path d="M6 104C8 86 14 78 22 80c0-6 4-10 10-8 0-6 6-8 12-4L44 104z" fill="#2c1f40"/><path d="M28 54 8 8c14 6 26 18 32 32z" fill="#3d2a55"/><path d="M28 46 15 18c8 5 15 12 19 22z" fill="#8a5a8e"/>')}
    <path d="M50 34c18 0 30 13 30 29 0 17-13 27-30 27S20 80 20 63c0-16 12-29 30-29z" fill="#3d2a55"/>
    <path d="M42 36l8 8 8-8c-5-1.5-11-1.5-16 0z" fill="#2c1f40"/>
    ${glossEye(37, 60, 7, 7.5, '#f0b44a', [3.4, 4])}${glossEye(63, 60, 7, 7.5, '#f0b44a', [3.4, 4])}
    <path d="M45 72c2-2 8-2 10 0-1 3-3 4-5 4s-4-1-5-4z" fill="#c78aa6"/><path d="M44 80l2 5 2-4.6M56 80l-2 5-2-4.6" fill="#fff" stroke="none"/><path d="M42 79.5c5 2 11 2 16 0" stroke="#1e1430" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  AV.otter = () => `<ellipse cx="50" cy="106" rx="34" ry="22" fill="#6e452b"/>
    ${mirror('<circle cx="22" cy="44" r="8" fill="#7d4f31"/><circle cx="22" cy="44" r="4" fill="#3e2416"/>')}
    <path d="M50 32c21 0 34 14 34 31 0 18-15 29-34 29S16 81 16 63c0-17 13-31 34-31z" fill="#8a5a3a"/>
    <path d="M50 32c21 0 34 14 34 31v2c-8-12-20-18-34-18S24 53 16 65v-2c0-17 13-31 34-31z" fill="#9c6a47"/>
    <ellipse cx="41" cy="74" rx="13" ry="10" fill="#efd9b6"/><ellipse cx="59" cy="74" rx="13" ry="10" fill="#efd9b6"/><ellipse cx="50" cy="86" rx="9" ry="5" fill="#e3c8a0"/>
    ${glossEye(35, 56, 4.4, 4.8, '#150c06')}${glossEye(65, 56, 4.4, 4.8, '#150c06')}
    <path d="M43 64c3-2 11-2 14 0 0 4-3 7-7 7s-7-3-7-7z" fill="#24140c"/><ellipse cx="47" cy="65" rx="2" ry="1.2" fill="#fff" fill-opacity=".55"/>
    ${mirror('<circle cx="36" cy="74" r=".9" fill="#8a6a4a"/><circle cx="40" cy="78" r=".9" fill="#8a6a4a"/><circle cx="34" cy="79" r=".9" fill="#8a6a4a"/><path d="M30 76 12 72M30 79l-17 3" stroke="#f6ecdc" stroke-width=".9" stroke-opacity=".8"/>')}`;
  AV.mouse = () => `<ellipse cx="50" cy="108" rx="30" ry="20" fill="#8e8a9c"/>
    ${mirror('<circle cx="22" cy="36" r="18" fill="#9e9aad"/><circle cx="22" cy="37" r="12" fill="#e9a9b9"/>')}
    <path d="M50 36c17 0 27 13 26 28-1 14-14 25-26 28-12-3-25-14-26-28-1-15 9-28 26-28z" fill="#a9a5b8"/>
    <path d="M50 36c17 0 27 13 26 28v1C70 54 60 50 50 50S30 54 24 65v-1c-1-15 9-28 26-28z" fill="#b8b4c6"/>
    ${glossEye(39, 60, 5.4, 6.2, '#140e16')}${glossEye(61, 60, 5.4, 6.2, '#140e16')}
    <ellipse cx="50" cy="84" rx="4" ry="3.2" fill="#e98aa0"/><path d="M50 87v3" stroke="#6e6880" stroke-width="1.2"/>
    ${mirror('<path d="M42 84 22 80M42 86l-19 4M43 88l-16 8" stroke="#f0eef6" stroke-width=".8" stroke-opacity=".85"/>')}`;
  AV.ram = () => `<ellipse cx="50" cy="106" rx="34" ry="20" fill="#efe4cf"/>
    ${mirror('<path d="M36 36C22 24 6 32 8 48c1 12 12 18 20 12 6-5 4-14-2-15-5-1-7 4-4 7" fill="none" stroke="#d8c08e" stroke-width="9" stroke-linecap="round"/><path d="M36 36C22 24 6 32 8 48c1 12 12 18 20 12 6-5 4-14-2-15-5-1-7 4-4 7" fill="none" stroke="#a8884f" stroke-width="9" stroke-linecap="round" stroke-dasharray="1.6 4.4" stroke-opacity=".55"/>')}
    <path d="M50 32c11 0 18 9 18 22 0 16-7 32-18 36-11-4-18-20-18-36 0-13 7-22 18-22z" fill="#3a3440"/>
    <path d="M50 76c6 0 10 4 10 8s-4 8-10 8-10-4-10-8 4-8 10-8z" fill="#5a5260"/>
    <path d="M34 36c2-8 8-12 16-12s14 4 16 12c-4 4-8 5-16 5s-12-1-16-5z" fill="#f4ecdc"/><circle cx="38" cy="30" r="6" fill="#f4ecdc"/><circle cx="50" cy="26" r="7" fill="#fbf5e8"/><circle cx="62" cy="30" r="6" fill="#f4ecdc"/>
    ${glossEye(39.5, 54, 4.4, 4, '#e5b14a', [3, 1.2])}${glossEye(60.5, 54, 4.4, 4, '#e5b14a', [3, 1.2])}
    <path d="M46 84c1.5 1.5 6.5 1.5 8 0M47 80l-1 2M53 80l1 2" stroke="#1e1a22" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  AV.beetle = () => { const g = uid('bt'); return `<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fe0b0"/><stop offset=".45" stop-color="#2f78c8"/><stop offset=".8" stop-color="#7a3fc2"/><stop offset="1" stop-color="#2a1a5a"/></linearGradient></defs>
    ${mirror('<path d="M30 56 10 50M28 70 8 72M30 84l-18 10" stroke="#1d1430" stroke-width="3" stroke-linecap="round"/><path d="M44 26C40 16 32 10 24 10" stroke="#1d1430" stroke-width="2" fill="none" stroke-linecap="round"/>')}
    <path d="M50 42c18 0 30 14 30 32 0 18-13 28-30 28S20 92 20 74c0-18 12-32 30-32z" fill="url(#${g})"/>
    <path d="M50 44v58" stroke="#16102a" stroke-width="2"/><path d="M36 50c-6 6-9 14-9 24" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M50 22c13 0 21 8 21 20H29c0-12 8-20 21-20z" fill="#1d2a52"/><path d="M50 22c2-8 6-14 12-16-4 6-6 12-6 18z" fill="#1d2a52"/>
    ${glossEye(40, 34, 4, 4, '#f0c96a')}${glossEye(60, 34, 4, 4, '#f0c96a')}`; };
  AV.newt = () => `${mirror('<path d="M22 84c-10 2-16 10-16 20h22z" fill="#1f1d2a"/><path d="M12 92l-4-6M18 90l-2-7M8 98l-6-2" stroke="#1f1d2a" stroke-width="3" stroke-linecap="round"/>')}
    <path d="M30 80c0-10 8-16 20-16s20 6 20 16v26H30z" fill="#1f1d2a"/>
    <path d="M50 28c22 0 36 12 36 28 0 16-15 26-36 26S14 72 14 56c0-16 14-28 36-28z" fill="#262434"/>
    ${mirror('<path d="M24 40c4-4 10-4 12 2-2 5-8 6-12 2z" fill="#f2b43a"/><path d="M18 60c3-3 7-2 8 2-2 3-6 3-8-2z" fill="#f2b43a"/><path d="M36 94c2-4 7-4 8 0-1 4-6 4-8 0z" fill="#f2b43a"/><circle cx="30" cy="32" r="10" fill="#262434"/><circle cx="30" cy="31" r="7" fill="#f0c45a"/><ellipse cx="30" cy="31" rx="2" ry="5" fill="#140c06"/><circle cx="32.5" cy="28.5" r="2" fill="#fff" fill-opacity=".9"/>')}
    <path d="M42 46c3-3 13-3 16 0-2 6-14 6-16 0z" fill="#f2b43a"/>
    <path d="M28 64c10 8 34 8 44 0" stroke="#0e0c16" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="45" cy="54" r="1.3" fill="#0e0c16"/><circle cx="55" cy="54" r="1.3" fill="#0e0c16"/>
    <ellipse cx="32" cy="68" rx="5" ry="2.6" fill="#ff8a6a" fill-opacity=".35"/><ellipse cx="68" cy="68" rx="5" ry="2.6" fill="#ff8a6a" fill-opacity=".35"/>`;
  const AVATARS = [
    { id: 'fox', name: 'Fox' }, { id: 'cat', name: 'Night Cat' }, { id: 'hare', name: 'Hare' }, { id: 'moth', name: 'Moon Moth' },
    { id: 'toad', name: 'Toad' }, { id: 'hedgehog', name: 'Hedgehog' }, { id: 'bat', name: 'Bat' }, { id: 'otter', name: 'Otter' },
    { id: 'mouse', name: 'Mouse' }, { id: 'ram', name: 'Ram' }, { id: 'beetle', name: 'Jewel Beetle' }, { id: 'newt', name: 'Fire Newt' }
  ];
  /* Hats: drawn in the familiar's own coordinates, brim centred on (50, HAT_Y). An avatar id may
     carry a hat: 'fox+beret'. */
  const HAT_Y = { fox: 27, cat: 29, hare: 36, moth: 33, toad: 39, hedgehog: 27, bat: 33, otter: 33, mouse: 37, ram: 21, beetle: 23, newt: 30 };
  const HATS = [
    { id: 'none', name: 'No hat' }, { id: 'pointed', name: 'Star hat' }, { id: 'scholar', name: 'Scholar' }, { id: 'beret', name: 'Beret' },
    { id: 'wreath', name: 'Mistle crown' }, { id: 'beanie', name: 'Bobble' }, { id: 'tophat', name: 'Top hat' }
  ];
  function hatSVG(hat, pc) {
    const c = pc.c, d = pc.d;
    switch (hat) {
      case 'pointed': return `<ellipse cx="50" cy="0" rx="30" ry="6.5" fill="#2a2260"/><path d="M28 0C36-10 41-28 46-42c5-10 16-10 20-2-6-2-10 3-8 12 2 12 8 22 16 32z" fill="#3b2f80"/><path d="M29.5-4c12 3 29 3 41 0l1.6 4c-14 3-30 3-44 0z" fill="${c}"/><path d="M52-24l1.6 4.4 4.4 1.6-4.4 1.6L52-12l-1.6-4.4-4.4-1.6 4.4-1.6z" fill="#f3d27c"/><circle cx="62" cy="-47" r="3" fill="#f3d27c"/><path d="M40-30c2-6 4-10 7-14" stroke="#fff" stroke-opacity=".25" stroke-width="2" fill="none" stroke-linecap="round"/>`;
      case 'scholar': return `<path d="M34-8v8c0 3 7 5 16 5s16-2 16-5v-8z" fill="#221e34"/><path d="M50-20 80-11 50-2 20-11z" fill="#2e2946"/><path d="M50-20 80-11 50-2 20-11z" fill="none" stroke="#4a4466" stroke-width="1.2"/><circle cx="50" cy="-11" r="2.2" fill="#f3d27c"/><path d="M50-11 72-7v12" stroke="#f3d27c" stroke-width="1.6" fill="none"/><path d="M70 4l2 7 2-7z" fill="${c}"/>`;
      case 'beret': return `<path d="M24-2c-2-10 10-18 26-18s30 6 28 14c-1 5-10 6-28 6S25 3 24-2z" fill="#8e1f2c" transform="rotate(-8 50 -6)"/><path d="M26-3c10 4 36 5 50 0" stroke="#5a1019" stroke-width="2" fill="none" transform="rotate(-8 50 -6)"/><path d="M52-20v-4" stroke="#5a1019" stroke-width="2.4" stroke-linecap="round"/><path d="M70-12c8-14 18-18 24-16-6 4-12 12-22 18z" fill="${c}"/><path d="M71-12c8-9 14-13 22-15" stroke="${d}" stroke-width=".8" fill="none"/>`;
      case 'wreath': { let w = ''; for (let i = 0; i < 9; i++) { const a = Math.PI * (1.08 + i * .105), x = 50 + Math.cos(a) * 27, y = 6 + Math.sin(a) * 15; w += `<path transform="translate(${f2(x)} ${f2(y)}) rotate(${f2(a * 180 / Math.PI + 90)})" d="M0 0c-3-4-3-9 0-12 3 3 3 8 0 12z" fill="${i % 2 ? '#7fa04a' : '#a9c95a'}"/>`; } return w + `<circle cx="38" cy="-6" r="2.4" fill="#fff8e6"/><circle cx="50" cy="-9" r="2.8" fill="#fff8e6"/><circle cx="62" cy="-6" r="2.4" fill="#fff8e6"/><circle cx="55" cy="-8" r="1.6" fill="#f2e6c8"/>`; }
      case 'beanie': return `<path d="M24 2c0-14 11-24 26-24s26 10 26 24z" fill="${c}"/><path d="M30-12c4-5 10-8 16-9" stroke="#fff" stroke-opacity=".35" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M36-20v20M44-22v22M52-22v22M60-20v20M68-16v16" stroke="${d}" stroke-opacity=".25" stroke-width="1.4"/><rect x="22" y="-3" width="56" height="7" rx="3.5" fill="${d}"/><circle cx="50" cy="-24" r="6" fill="#f6ecd8"/><circle cx="48" cy="-26" r="2" fill="#fff"/>`;
      case 'tophat': return `<g transform="rotate(10 50 0)"><ellipse cx="50" cy="0" rx="20" ry="4" fill="#15121f"/><path d="M38 0V-24h24V0z" fill="#221e30"/><path d="M38-6h24v-4H38z" fill="${c}"/><path d="M41-22v14" stroke="#fff" stroke-opacity=".18" stroke-width="2"/><ellipse cx="50" cy="-24" rx="12" ry="2.4" fill="#2e2940"/></g>`;
      default: return '';
    }
  }
  function avatarSVG(id, color, opt) {
    opt = opt || {};
    const parts = String(id || '').split('+'), hat = opt.hat || parts[1] || 'none'; id = parts[0];
    const k = AV[id] ? id : AVATARS[hash(id || 'x') % AVATARS.length].id; const pc = typeof color === 'object' ? color : (color && color[0] === '#' ? { c: color, d: shade(color, -.6), l: shade(color, .5) } : playerColor(color == null ? hash(k) % 6 : color));
    const g = uid('av');
    let stars = ''; const r = rng(hash(k)); for (let i = 0; i < 10; i++) stars += `<circle cx="${f2(14 + r() * 72)}" cy="${f2(10 + r() * 40)}" r="${f2(.4 + r() * .9)}" fill="#fff" fill-opacity="${f2(.25 + r() * .5)}"/>`;
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs>${goldStops(g + 'g', 0, 0, 1, 1)}
      <radialGradient id="${g}b" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="${shade(pc.c, .1)}"/><stop offset=".55" stop-color="${pc.d}"/><stop offset="1" stop-color="${shade(pc.d, -.6)}"/></radialGradient>
      <radialGradient id="${g}h" cx=".5" cy=".45" r=".5"><stop offset="0" stop-color="${pc.l}" stop-opacity=".55"/><stop offset="1" stop-color="${pc.l}" stop-opacity="0"/></radialGradient>
      <clipPath id="${g}c"><circle cx="50" cy="50" r="44.5"/></clipPath></defs>
      <circle cx="50" cy="50" r="49" fill="url(#${g}g)"/><circle cx="50" cy="50" r="46" fill="#1a1206"/>
      <circle cx="50" cy="50" r="44.5" fill="url(#${g}b)"/>
      <g clip-path="url(#${g}c)">${stars}<circle cx="50" cy="56" r="38" fill="url(#${g}h)"/><g transform="translate(50 54) scale(.86) translate(-50 -50)">${AV[k]()}${hat !== 'none' ? `<g class="hat" transform="translate(0 ${HAT_Y[k] || 30})${opt.askew ? ' rotate(-24 50 0) translate(-6 -6)' : ''}">${hatSVG(hat, pc)}</g>` : ''}</g></g>
      <circle cx="50" cy="50" r="44.5" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2.5"/>
      <path d="M17 32A38 38 0 0 1 50 11" stroke="#fff" stroke-opacity=".28" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
  }
  function avatar(id, o) {
    o = o || {}; const el = vars(h('div.avatar'), { '--av': (o.size || 56) + 'px' }); el.innerHTML = avatarSVG(id, o.color, o);
    if (o.ghost) el.classList.add('ghosted');
    if (o.online != null) el.appendChild(h('i.dot' + (o.online === true ? '.on' : o.online === 'ghost' ? '.ghost' : o.online === 'away' ? '.away' : '')));
    return el;
  }

  /* ================================================================== LOGO */
  function logo(opts) {
    opts = opts || {}; const id = uid('lg'), anim = opts.animate !== false && !reduced();
    const wrap = h('div.logo');
    let rays = ''; for (let i = 0; i < 24; i++) { const a = -Math.PI / 2 + (i - 11.5) * 0.12, r1 = 34, r2 = i % 2 ? 70 : 88; rays += `<path d="M${f2(200 + Math.cos(a) * r1)} ${f2(66 + Math.sin(a) * r1)}L${f2(200 + Math.cos(a) * r2)} ${f2(66 + Math.sin(a) * r2)}"/>`; }
    const sprig = `<path d="M0 0C-20 4-40 2-58-8" fill="none" stroke="url(#${id}g)" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M-14 1c-4-9-14-12-22-10 4 8 12 12 22 10zM-30 0c-2-10-10-15-19-15 3 9 10 14 19 15zM-20 3c-6 6-16 7-23 3 7-6 15-7 23-3zM-40-3c-7 5-16 5-22 0 7-5 15-5 22 0z" fill="url(#${id}g)" fill-opacity=".9"/>
      <circle cx="-6" cy="-2" r="3.2" fill="#fff6dc"/><circle cx="-2" cy="4" r="2.4" fill="#f4e6c0"/><circle cx="-10" cy="5" r="2" fill="#f4e6c0"/>`;
    wrap.innerHTML = `<svg viewBox="0 0 400 236" role="img" aria-label="Mistlecroft — The Lantern Cup"><defs>${goldStops(id + 'g', 0, 0, 1, 1)}
      <linearGradient id="${id}t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d6"/><stop offset=".32" stop-color="#f2d17c"/><stop offset=".55" stop-color="#b98a2e"/><stop offset=".62" stop-color="#e5bb5c"/><stop offset="1" stop-color="#fbe3a0"/></linearGradient>
      <radialGradient id="${id}h" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".75"/><stop offset=".35" stop-color="#ff9e45" stop-opacity=".28"/><stop offset="1" stop-color="#ff9e45" stop-opacity="0"/></radialGradient>
      <radialGradient id="${id}gl" cx=".5" cy=".62" r=".6"><stop offset="0" stop-color="#fff8e0"/><stop offset=".35" stop-color="#ffd27a"/><stop offset=".8" stop-color="#e07a2a"/><stop offset="1" stop-color="#8a3a10"/></radialGradient>
      <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <mask id="${id}m"><rect x="-120" y="0" width="90" height="236" fill="url(#${id}s)" transform="skewX(-20)">${anim ? `<animate attributeName="x" values="-160;520;520" keyTimes="0;.45;1" dur="7s" begin="2.2s" repeatCount="indefinite"/>` : ''}</rect></mask>
      <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".9" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <mask id="${id}w"><rect x="${anim ? -440 : 0}" y="0" width="440" height="236" fill="url(#${id}r)">${anim ? `<animate attributeName="x" from="-440" to="20" dur="1.6s" begin=".7s" fill="freeze" calcMode="spline" keySplines=".2 .7 .3 1" keyTimes="0;1"/>` : ''}</rect></mask></defs>
      <g class="lg-em" style="transform-origin:200px 66px">
        <circle cx="200" cy="66" r="92" fill="url(#${id}h)"/>
        <g stroke="url(#${id}g)" stroke-width="1.2" stroke-linecap="round" opacity=".55">${rays}</g>
        <g transform="translate(170 104)">${sprig}</g><g transform="translate(230 104) scale(-1 1)">${sprig}</g>
        <circle cx="200" cy="14" r="5.5" fill="none" stroke="url(#${id}g)" stroke-width="2.4"/>
        <path d="M180 38c3-12 11-17 20-19 9 2 17 7 20 19z" fill="url(#${id}g)"/><path d="M200 19v-4" stroke="url(#${id}g)" stroke-width="2"/>
        <rect x="175" y="37" width="50" height="6" rx="2" fill="url(#${id}g)"/>
        <path d="M181 43h38c4 18 4 40 0 56h-38c-4-16-4-38 0-56z" fill="url(#${id}gl)"/>
        <path d="M200 58c8 8 9 18 0 28-9-10-8-20 0-28z" fill="#fffaf0" opacity=".95"/>
        <path d="M181 43c-4 18-4 40 0 56M219 43c4 18 4 40 0 56M192 43c-2 18-2 40 0 56M208 43c2 18 2 40 0 56M178 71h44" stroke="url(#${id}g)" stroke-width="2.4" fill="none"/>
        <path d="M174 99h52l-4 8h-44z" fill="url(#${id}g)"/><path d="M180 107l-3 5M220 107l3 5" stroke="url(#${id}g)" stroke-width="2.4" stroke-linecap="round"/>
      </g>
      <g mask="url(#${id}w)">
        <text x="200" y="172" text-anchor="middle" textLength="372" lengthAdjust="spacingAndGlyphs" font-family="Fraunces, Georgia, serif" font-weight="800" font-size="56" style="font-variation-settings:'SOFT' 100,'WONK' 0" fill="#1a0f04" stroke="#1a0f04" stroke-width="7" stroke-linejoin="round" opacity=".75">MISTLECROFT</text>
        <text x="200" y="170" text-anchor="middle" textLength="372" lengthAdjust="spacingAndGlyphs" font-family="Fraunces, Georgia, serif" font-weight="800" font-size="56" style="font-variation-settings:'SOFT' 100,'WONK' 0" fill="url(#${id}t)">MISTLECROFT</text>
        <text x="200" y="170" text-anchor="middle" textLength="372" lengthAdjust="spacingAndGlyphs" font-family="Fraunces, Georgia, serif" font-weight="800" font-size="56" style="font-variation-settings:'SOFT' 100,'WONK' 0" fill="#fffdf2" mask="url(#${id}m)">MISTLECROFT</text>
      </g>
      <g class="lg-sub">
        <path d="M40 203h52M308 203h52" stroke="url(#${id}g)" stroke-width="1.2"/><path d="M96 203l5-5 5 5-5 5zM294 203l5-5 5 5-5 5z" fill="#e9c468"/>
        <text x="200" y="210" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-style="italic" font-weight="500" font-size="22" style="font-variation-settings:'SOFT' 100,'WONK' 1" fill="#ffd890">The Lantern Cup</text>
      </g></svg>`;
    if (anim) {
      const em = wrap.querySelector('.lg-em'), sub = wrap.querySelector('.lg-sub');
      em.animate([{ opacity: 0, transform: 'scale(.6) translateY(10px)' }, { opacity: 1, transform: 'scale(1.04)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 1400, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both' });
      sub.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay: 1500, easing: 'ease-out', fill: 'both' });
      em.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.25)' }, { filter: 'brightness(1)' }], { duration: 3800, delay: 1400, iterations: Infinity, easing: 'ease-in-out' });
    }
    return wrap;
  }

  /* ================================================================== CARDS */
  const CARD_TYPES = {
    spell: { label: 'Spell', f1: '#3a2b7a', f2: '#140f33', accent: '#ffd890', ink: '#efe6ff', art1: '#5b45b8', art2: '#0d0a26', a: '#f3d27c', b: '#b993ff', glow: '#fff6dc', win: 'arch' },
    potion: { label: 'Potion', f1: '#1f6158', f2: '#0a1f1d', accent: '#a8f0de', ink: '#e4fbf5', art1: '#2b7a6e', art2: '#061413', a: '#e2a86a', b: '#5fd0b6', glow: '#f4fff8', win: 'round' },
    ingredient: { label: 'Ingredient', f1: '#5a3a20', f2: '#22140a', accent: '#ffd4a0', ink: '#f8ead2', art1: '#f4e7c6', art2: '#d6bd88', a: '#7a4a24', b: '#9cb65a', glow: '#fff8e8', win: 'chamfer', paper: true },
    creature: { label: 'Creature', f1: '#2e4a2a', f2: '#0c160b', accent: '#e6f2a6', ink: '#eef6dc', art1: '#3f5f6a', art2: '#0b1418', a: '#8fb056', b: '#d8a24a', glow: '#fff2c8', win: 'dome' },
    gloam: { label: 'Gloam', f1: '#3a1450', f2: '#0c0412', accent: '#d9b2ff', ink: '#eadcff', art1: '#4a1866', art2: '#07020c', a: '#b36dff', b: '#c7ff7a', glow: '#f2e6ff', win: 'jagged', tarnish: true },
    challenge: { label: 'Challenge', f1: '#1d2c5c', f2: '#0a0f26', accent: '#ffc670', ink: '#eaf0ff', art1: '#2d4590', art2: '#0a1030', a: '#ffcf7a', b: '#7fb2ff', glow: '#fff4d6', win: 'ogee' },
    lesson: { label: 'Lesson', f1: '#6b5a3e', f2: '#2a2116', accent: '#ffe3b0', ink: '#fbf2e0', art1: '#e9dcc0', art2: '#c2a777', a: '#7a3d1c', b: '#3f7a6e', glow: '#fffaf0', win: 'rect', paper: true },
    relic: { label: 'Relic', f1: '#6a4a14', f2: '#241603', accent: '#fff0c0', ink: '#fff8e6', art1: '#8a6a2a', art2: '#1e1404', a: '#ffe08a', b: '#ff9e5a', glow: '#fffaf0', win: 'arch' },
    event: { label: 'Event', f1: '#4a2a3a', f2: '#160a12', accent: '#ffc2c8', ink: '#ffeef0', art1: '#6a3550', art2: '#12060c', a: '#ffcf7a', b: '#ff7f96', glow: '#fff4ee', win: 'ogee' },
    ambition: { label: 'Secret Ambition', f1: '#e9dcb6', f2: '#c9b07a', accent: '#7a3d1c', ink: '#3a2410', art1: '#f4ead0', art2: '#dcc796', a: '#8e1f2c', b: '#7a4a24', glow: '#fff', win: 'letter', paper: true }
  };
  const WIN = {
    arch: 'M44 392V160C44 96 150 62 250 52 350 62 456 96 456 160V392Z',
    round: 'M250 54a168 168 0 1 1 0 336a168 168 0 1 1 0-336Z',
    chamfer: 'M74 54H426L456 84V362L426 392H74L44 362V84Z',
    dome: 'M44 392V214C44 110 136 54 250 54S456 110 456 214V392Z',
    jagged: 'M44 392 52 300 40 220 56 150 46 70 120 58 190 46 250 62 320 44 380 58 452 52 444 130 458 206 446 284 456 392Z',
    ogee: 'M44 392V120C44 84 80 80 130 76 190 72 226 66 250 46 274 66 310 72 370 76 420 80 456 84 456 120V392Z',
    rect: 'M60 54H440A16 16 0 0 1 456 70V376A16 16 0 0 1 440 392H60A16 16 0 0 1 44 376V70A16 16 0 0 1 60 54Z',
    letter: 'M44 54H456V392H44Z'
  };
  function hueColor(seedStr, s, l) { const hh = hash(seedStr) % 360; return `hsl(${hh} ${s}% ${l}%)`; }
  function cardArt(type, T0, o, id) {
    let T = T0;
    const key = o.art || o.title || type, r = rng(hash((o.seed || '') + key + type)), mk = motifKey(key);
    const hue = o.hue != null ? o.hue : hash(key) % 360;
    let s = '';
    if (type === 'potion') {
      const liq = o.color || `hsl(${hue} 78% 58%)`, liqD = `hsl(${hue} 70% 30%)`, shapeI = hash(key) % 5;
      const bodies = [
        'M226 120h48v46l62 92a92 92 0 0 1-78 132h-16a92 92 0 0 1-78-132l62-92z',
        'M230 112h40v70c48 14 72 54 72 98 0 60-44 104-92 104s-92-44-92-104c0-44 24-84 72-98z',
        'M232 108h36v40c26 6 34 26 34 46v170c0 14-10 22-22 22h-60c-12 0-22-8-22-22V194c0-20 8-40 34-46z',
        'M234 112h32v54l78 48c18 12 18 34 0 46l-78 48v64h-32v-64l-78-48c-18-12-18-34 0-46l78-48z',
        'M228 114h44v40c60 18 84 60 84 104 0 70-48 128-106 128S144 328 144 258c0-44 24-86 84-104z'
      ];
      const body = bodies[shapeI], lvl = 230 + r() * 40;
      s += `<radialGradient id="${id}lq" cx=".5" cy=".7" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".25" stop-color="${liq}"/><stop offset="1" stop-color="${liqD}"/></radialGradient>
        <clipPath id="${id}bc"><path d="${body}"/></clipPath>
        <circle cx="250" cy="270" r="150" fill="${liq}" fill-opacity=".22"/><circle cx="250" cy="280" r="90" fill="${liq}" fill-opacity=".18"/>
        ${[0, 1, 2, 3, 4, 5, 6].map(i => `<circle cx="${f2(80 + r() * 340)}" cy="${f2(70 + r() * 300)}" r="${f2(1 + r() * 2.2)}" fill="${T.glow}" fill-opacity="${f2(.3 + r() * .5)}"/>`).join('')}
        <path d="${body}" fill="#0b1a1a" fill-opacity=".55"/>
        <g clip-path="url(#${id}bc)"><rect x="100" y="${f2(lvl)}" width="300" height="300" fill="url(#${id}lq)"/>
          <path d="M100 ${f2(lvl)}q25-10 50 0t50 0 50 0 50 0 50 0 50 0v14H100z" fill="#fff" fill-opacity=".35"/>
          ${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<circle cx="${f2(190 + r() * 120)}" cy="${f2(lvl + 20 + r() * 120)}" r="${f2(2 + r() * 6)}" fill="#fff" fill-opacity="${f2(.25 + r() * .4)}"/>`).join('')}
          <path d="M178 150c-10 60-14 140 4 220" stroke="#fff" stroke-opacity=".35" stroke-width="10" fill="none" stroke-linecap="round"/></g>
        <path d="${body}" fill="none" stroke="#dff7f0" stroke-opacity=".7" stroke-width="4"/>
        <rect x="222" y="86" width="56" height="34" rx="6" fill="#8a5a32"/><rect x="222" y="86" width="56" height="10" rx="4" fill="#b07a48"/>
        <path d="M218 118h64" stroke="${T.a}" stroke-width="6" stroke-linecap="round"/>
        <g transform="translate(212 ${f2(lvl + 40)}) scale(.76)"><rect x="0" y="0" width="100" height="70" rx="8" fill="#f3e6c4" stroke="#7a4a24" stroke-width="3"/><g transform="translate(25 8) scale(.54)">${motif(o.icon || mk, { a: '#7a3d1c', b: liqD, ink: '#3a2410', glow: '#c9803a' })}</g></g>
        <path d="M250 82c-14-16 10-24 0-40 12 10 22 22 6 40" fill="none" stroke="${liq}" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>`;
      return s;
    }
    if (T.paper) {
      const IP = { crystal: ['#9fb8e8', '#d9c8ff'], mushroom: ['#b8452e', '#efe0c0'], leaf: ['#5f8a3a', '#a7c46a'], feather: ['#5a6a8a', '#c9d2e6'], root: ['#8a5a32', '#c9a06a'], flame: ['#e0702a', '#ffc46a'], moon: ['#c9c2a0', '#f2ecd2'], star: ['#d9a03a', '#f6dc8a'], tide: ['#3f8a9a', '#9fd8e0'], bottle: ['#5a8a7a', '#b8e0d0'], wing: ['#6a5a8a', '#c8b8e8'], heart: ['#b8405a', '#f0a0b0'], claw: ['#7a6a5a', '#d8c8b0'], book: ['#7a3d1c', '#3f7a6e'], key: ['#9a7a3a', '#e9c468'] }[mk];
      if (o.ingr) T = Object.assign({}, T, { a: o.ingr[1], b: o.ingr[2] }); else if (IP) T = Object.assign({}, T, { a: IP[0], b: IP[1] });
      s += `<rect x="0" y="0" width="500" height="460" fill="url(#${id}ab)"/>`;
      for (let i = 0; i < 9; i++) s += `<path d="M${f2(60 + r() * 380)} ${f2(70 + r() * 300)}c${f2(r() * 40 - 20)} ${f2(r() * 20)} ${f2(r() * 60 - 30)} ${f2(r() * 30)} ${f2(r() * 80 - 40)} ${f2(r() * 10 - 5)}" stroke="#7a5a30" stroke-opacity=".12" stroke-width="1.4" fill="none"/>`;
      s += `<circle cx="250" cy="222" r="${f2(120 + r() * 20)}" fill="${hueColor(key, 45, 60)}" fill-opacity=".18"/>`;
      s += `<g transform="translate(110 92) scale(2.8)">${motif(key, { a: T.a, b: T.b, ink: '#3a2410', glow: '#e9c468' })}</g>`;
      s += `<g transform="translate(110 92) scale(2.8)" fill="none" opacity=".18">${motif(key, { a: '#3a2410', b: '#3a2410', ink: '#3a2410', glow: '#3a2410' })}</g>`;
      s += `<path d="M90 370h120M290 370h120" stroke="#7a4a24" stroke-opacity=".5" stroke-width="2"/><path d="M250 362l8 8-8 8-8-8z" fill="#7a4a24" fill-opacity=".6"/>`;
      return s;
    }
    s += `<rect x="0" y="0" width="500" height="460" fill="url(#${id}ab)"/>`;
    if (type === 'challenge' || type === 'event') {
      for (let i = 0; i < 26; i++) s += `<circle cx="${f2(50 + r() * 400)}" cy="${f2(60 + r() * 200)}" r="${f2(.8 + r() * 1.8)}" fill="#fff" fill-opacity="${f2(.3 + r() * .6)}"/>`;
      s += `<circle cx="${f2(140 + r() * 220)}" cy="120" r="70" fill="${T.a}" fill-opacity=".12"/>`;
      let d = 'M40 400V330'; let x = 40; while (x < 460) { const w = 24 + r() * 40, hh = 260 + r() * 70; d += `H${f2(x)}V${f2(hh)}L${f2(x + w / 2)} ${f2(hh - 30 - r() * 40)}L${f2(x + w)} ${f2(hh)}V330`; x += w + r() * 20; } d += 'H460V400Z';
      s += `<path d="${d}" fill="#05081a" fill-opacity=".9"/>`;
      for (let i = 0; i < 8; i++) s += `<rect x="${f2(60 + r() * 380)}" y="${f2(300 + r() * 50)}" width="4" height="7" rx="2" fill="#ffcf7a" fill-opacity=".85"/>`;
      s += `<circle cx="250" cy="180" r="92" fill="url(#${id}gh)"/><g transform="translate(180 108) scale(1.4)">${motif(key, { a: T.a, b: T.b, ink: '#0a0f26', glow: T.glow })}</g>`;
      return s;
    }
    if (type === 'gloam') {
      for (let i = 0; i < 7; i++) { const a = r() * TAU; s += `<path d="M250 222C${f2(250 + Math.cos(a) * 120)} ${f2(222 + Math.sin(a) * 60)} ${f2(250 + Math.cos(a + 1) * 200)} ${f2(222 + Math.sin(a + 1) * 200)} ${f2(250 + Math.cos(a + .6) * 260)} ${f2(222 + Math.sin(a + .6) * 260)}" stroke="#000" stroke-opacity=".6" stroke-width="${f2(10 + r() * 16)}" fill="none" stroke-linecap="round"/>`; }
      s += `<circle cx="250" cy="222" r="120" fill="url(#${id}gh)"/><g transform="translate(150 122) scale(2)">${motif(key === 'gloam' ? 'gloam' : key, { a: T.a, b: T.b, ink: '#07020c', glow: T.glow })}</g>`;
      for (let i = 0; i < 14; i++) s += `<circle cx="${f2(60 + r() * 380)}" cy="${f2(60 + r() * 330)}" r="${f2(1 + r() * 2.5)}" fill="${T.b}" fill-opacity="${f2(.3 + r() * .5)}"/>`;
      return s;
    }
    /* spells, creatures, relics: sigil rings + motif */
    const rings = type === 'creature' ? 0 : 3;
    s += `<circle cx="250" cy="222" r="150" fill="url(#${id}gh)"/>`;
    if (type === 'creature') {
      s += `<circle cx="${f2(120 + r() * 260)}" cy="110" r="38" fill="#f4ecd0" fill-opacity=".85"/><circle cx="${f2(120 + r() * 260)}" cy="110" r="60" fill="#f4ecd0" fill-opacity=".08"/>`;
      let d = 'M40 400V300'; for (let x = 40; x <= 460; x += 20) d += `L${x} ${f2(300 - r() * 40 - (x % 60 === 0 ? 30 : 0))}`; s += `<path d="${d}V400Z" fill="#06100c" fill-opacity=".8"/>`;
    }
    for (let k = 0; k < rings; k++) {
      const R = 70 + k * 42 + r() * 10, n = 8 + Math.floor(r() * 10), rot = r() * 360;
      s += `<circle cx="250" cy="222" r="${f2(R)}" fill="none" stroke="${T.a}" stroke-opacity="${f2(.18 + .1 * (2 - k))}" stroke-width="${k === 1 ? 2.4 : 1.2}" ${k === 2 ? 'stroke-dasharray="4 8"' : ''}/>`;
      let g = ''; for (let i = 0; i < n; i++) { const t = r(); g += t < .33 ? `<path d="M0 -${f2(R + 6)}v-12" />` : t < .66 ? `<circle cx="0" cy="-${f2(R + 10)}" r="3.2" fill="none"/>` : `<path d="M-5 -${f2(R + 4)}l5 -10 5 10" fill="none"/>`; g = `<g transform="rotate(${f2(360 / n)})">${g}</g>`; }
      s += `<g transform="translate(250 222) rotate(${f2(rot)})" stroke="${T.a}" stroke-opacity=".45" stroke-width="2" stroke-linecap="round">${g}</g>`;
    }
    for (let i = 0; i < 18; i++) s += `<path d="M${f2(60 + r() * 380)} ${f2(60 + r() * 320)}m0-${f2(3 + r() * 5)}l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="${T.glow}" fill-opacity="${f2(.4 + r() * .6)}"/>`;
    s += `<g transform="translate(132 104) scale(2.36)">${motif(type === 'creature' && !o.art ? 'creature' : key, { a: T.a, b: T.b, ink: T.art2, glow: T.glow })}</g>`;
    return s;
  }
  function cardFrameSVG(type, o) {
    const T = CARD_TYPES[type] || CARD_TYPES.spell, id = uid('cd'), gold = !!o.gold, rar = o.rarity || 'common';
    const win = WIN[T.win] || WIN.arch;
    const rim = T.tarnish ? `url(#${id}tn)` : `url(#${id}g)`;
    const gem = { common: ['#e7a46a', '#7a3d1c'], uncommon: ['#9fe3d2', '#1d5a50'], rare: ['#bcd4ff', '#2a3f8a'], legendary: ['#fff0bd', '#b8862e'], epic: ['#e0c2ff', '#5a2a96'] }[rar] || ['#e7a46a', '#7a3d1c'];
    let fil = ''; const fl = `<path d="M30 74V48a18 18 0 0 1 18-18h26" fill="none" stroke="${rim}" stroke-width="3"/><path d="M38 90c2-26 20-46 52-52" fill="none" stroke="${rim}" stroke-width="1.6" opacity=".7"/><circle cx="48" cy="48" r="4" fill="${T.accent}"/>`;
    fil = `<g>${fl}</g><g transform="matrix(-1 0 0 1 500 0)">${fl}</g><g transform="matrix(1 0 0 -1 0 700)">${fl}</g><g transform="matrix(-1 0 0 -1 500 700)">${fl}</g>`;
    const banner = T.win === 'letter' ? '' : `<path d="M26 402h448l-18 37 18 37H26l18-37z" fill="#000" fill-opacity=".4" transform="translate(0 5)"/>
      <path d="M26 402h448l-18 37 18 37H26l18-37z" fill="url(#${id}pb)"/><path d="M26 402h448l-18 37 18 37H26l18-37z" fill="none" stroke="${rim}" stroke-width="3"/>
      <path d="M58 410h384M58 468h384" stroke="#7a4a24" stroke-opacity=".35" stroke-width="1.4"/>`;
    const textPanel = T.win === 'letter' ? '' : `<rect x="40" y="488" width="420" height="158" rx="18" fill="#000" fill-opacity=".32"/><rect x="40" y="488" width="420" height="158" rx="18" fill="none" stroke="${T.accent}" stroke-opacity=".28" stroke-width="2"/>`;
    const img = o.image || imageFor(type, o.title);
    const art = T.win === 'letter' ? letterArt(T, o, id) : `<g clip-path="url(#${id}wc)"><g data-fallback>${cardArt(type, T, o, id)}</g>${slotImg(img, 40, 44, 420, 350, null)}</g>
      <path d="${win}" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="10"/><path d="${win}" fill="none" stroke="${rim}" stroke-width="5"/><path d="${win}" fill="none" stroke="${T.accent}" stroke-opacity=".35" stroke-width="1.4" transform="translate(250 222) scale(.965) translate(-250 -222)"/>`;
    return `<svg class="frame" viewBox="0 0 500 700" preserveAspectRatio="none" aria-hidden="true"><defs>${goldStops(id + 'g', 0, 0, 1, 1)}
      <linearGradient id="${id}tn" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9c8f0"/><stop offset=".4" stop-color="#6a5a80"/><stop offset=".7" stop-color="#b8a8d0"/><stop offset="1" stop-color="#4a3a60"/></linearGradient>
      <linearGradient id="${id}f" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${gold ? '#7a5a1c' : T.f1}"/><stop offset="1" stop-color="${gold ? '#241603' : T.f2}"/></linearGradient>
      <radialGradient id="${id}ab" cx=".5" cy=".45" r=".75"><stop offset="0" stop-color="${T.art1}"/><stop offset="1" stop-color="${T.art2}"/></radialGradient>
      <radialGradient id="${id}gh" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${T.glow}" stop-opacity=".55"/><stop offset=".4" stop-color="${T.b}" stop-opacity=".22"/><stop offset="1" stop-color="${T.b}" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}pb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf2d8"/><stop offset=".5" stop-color="#efdcae"/><stop offset="1" stop-color="#d8bd84"/></linearGradient>
      <radialGradient id="${id}gm" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="${gem[0]}"/><stop offset="1" stop-color="${gem[1]}"/></radialGradient>
      <pattern id="${id}ht" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v9" stroke="#fff" stroke-opacity=".05" stroke-width="2"/></pattern>
      <clipPath id="${id}wc"><path d="${win}"/></clipPath></defs>
      <rect x="0" y="0" width="500" height="700" rx="36" fill="url(#${id}f)"/><rect x="0" y="0" width="500" height="700" rx="36" fill="url(#${id}ht)"/>
      <rect x="7" y="7" width="486" height="686" rx="31" fill="none" stroke="${rim}" stroke-width="6"/>
      <rect x="17" y="17" width="466" height="666" rx="24" fill="none" stroke="${T.accent}" stroke-opacity=".22" stroke-width="1.6"/>
      <rect x="3" y="3" width="494" height="694" rx="34" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="1"/>
      ${fil}${art}${banner}${textPanel}
      <path d="M250 654l14 14-14 14-14-14z" fill="url(#${id}gm)" stroke="${rim}" stroke-width="2.4"/>
      ${o.cost != null ? `<circle cx="438" cy="74" r="34" fill="url(#${id}g)"/><circle cx="438" cy="74" r="27" fill="#f6e7bd"/>` : ''}</svg>`;
  }
  function letterArt(T, o, id) {
    const r = rng(hash(o.title || 'letter'));
    let lines = ''; for (let i = 0; i < 8; i++) lines += `<path d="M90 ${430 + i * 26}h${f2(250 + r() * 70)}" stroke="#6b4c2c" stroke-opacity=".22" stroke-width="3" stroke-linecap="round"/>`;
    return `<rect x="30" y="30" width="440" height="640" rx="14" fill="url(#${id}ab)"/>
      <path d="M30 44 250 300 470 44" fill="none" stroke="#8a6a3a" stroke-opacity=".45" stroke-width="3"/><path d="M30 44 250 300 470 44V30H30z" fill="#e2cf9f" fill-opacity=".6"/>
      ${lines}<g transform="translate(170 214) scale(1.6)">${sealSVG({ color: o.sealColor || '#9b2230', glyph: o.art || 'key', seed: o.title }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>`;
  }
  function cardBackSVG(type) {
    const T = CARD_TYPES[type] || CARD_TYPES.spell, id = uid('cb'); let lat = '';
    for (let i = -12; i < 22; i++) lat += `<path d="M${i * 46} 0l400 700M${i * 46 + 400} 0l-400 700"/>`;
    return `<svg class="frame" viewBox="0 0 500 700" preserveAspectRatio="none" aria-hidden="true"><defs>${goldStops(id + 'g')}
      <radialGradient id="${id}b" cx=".5" cy=".5" r=".75"><stop offset="0" stop-color="${shade(T.f1, .08)}"/><stop offset="1" stop-color="${T.f2}"/></radialGradient>
      <radialGradient id="${id}h" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".55"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient></defs>
      <rect width="500" height="700" rx="36" fill="url(#${id}b)"/>
      <g stroke="#e9c468" stroke-opacity=".16" stroke-width="2">${lat}</g>
      <rect x="7" y="7" width="486" height="686" rx="31" fill="none" stroke="url(#${id}g)" stroke-width="6"/>
      <rect x="28" y="28" width="444" height="644" rx="20" fill="none" stroke="url(#${id}g)" stroke-width="2" stroke-opacity=".7"/>
      <circle cx="250" cy="350" r="150" fill="url(#${id}h)"/>
      <circle cx="250" cy="350" r="96" fill="${T.f2}" stroke="url(#${id}g)" stroke-width="5"/><circle cx="250" cy="350" r="84" fill="none" stroke="url(#${id}g)" stroke-width="1.5" stroke-dasharray="3 6"/>
      <g transform="translate(190 290) scale(1.2)">${M.lantern({ a: '#e9c468', b: '#fff6dc', ink: '#1a1206', glow: '#ffb347' })}</g>
      <text x="250" y="560" text-anchor="middle" font-family="Fraunces,Georgia,serif" font-weight="700" font-size="34" letter-spacing="8" fill="#e9c468" fill-opacity=".8">${esc(T.label.toUpperCase())}</text></svg>`;
  }
  function card(o) {
    o = Object.assign({}, o || {}); const type = CARD_TYPES[o.type] ? o.type : 'spell', T = CARD_TYPES[type];
    const ca = artFor(type, o.title);
    if (ca && !o.art) { if (type === 'spell') o.art = ca; else if (type === 'potion') { o.art = ca[0]; if (o.hue == null) o.hue = ca[1]; } else if (type === 'ingredient') { o.art = ca[0]; o.ingr = ca; if (o.cost == null && o.heat !== false) o.cost = ca[3]; } }
    const el = vars(h('div.mc-card' + (o.small ? '.small' : ''), { 'data-type': type }), { '--c-accent': T.accent, '--c-ink': T.ink, '--cw': o.size ? o.size + 'px' : null });
    const ci = h('div.ci'); el.appendChild(ci);
    const front = h('div.cf.front'); front.innerHTML = cardFrameSVG(type, o);
    if (type !== 'ambition') {
      front.appendChild(h('div.c-type', null, o.label || T.label));
      front.appendChild(h('div.c-title' + ((o.title || '').length > 15 ? '.long' : ''), null, o.title || ''));
      const tx = h('div.c-text'); tx.innerHTML = '<span>' + (o.html || esc(o.text || '').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')) + '</span>'; front.appendChild(tx);
    } else {
      front.appendChild(h('div.c-type', { style: { color: '#7a3d1c' } }, o.label || T.label));
      const tt = h('div.c-title', { style: { top: '71%', color: '#3a2410' } }, o.title || 'Sealed'); front.appendChild(tt);
      if (o.text) front.appendChild(h('div.c-text', { style: { top: '82%', bottom: '5%', color: '#6b4c2c' } }, h('span', null, o.text)));
    }
    if (o.cost != null) front.appendChild(h('div.c-cost', null, String(o.cost)));
    if (o.gold || o.rarity === 'legendary') front.appendChild(h('div.foil'));
    const back = h('div.cf.back'); back.innerHTML = cardBackSVG(o.backType || type);
    ci.appendChild(front); ci.appendChild(back); wireSlots(front);
    if (o.flipped) el.classList.add('flipped');
    el.flip = (show) => { el.classList.toggle('flipped', show == null ? !el.classList.contains('flipped') : !show); return el; };
    return el;
  }
  const cardBack = (type, size) => { const el = vars(h('div.mc-card', { 'data-type': type }), { '--cw': size ? size + 'px' : null }); const ci = h('div.ci'); const b = h('div.cf'); b.innerHTML = cardBackSVG(type); ci.appendChild(b); el.appendChild(ci); return el; };

  /* ================================================================== LANTERN METER */
  function lantern(o) {
    o = o || {}; const id = uid('ln'), pc = o.color && o.color[0] === '#' ? { c: o.color, d: shade(o.color, -.6), l: shade(o.color, .55) } : playerColor(o.color == null ? 0 : o.color);
    const max = o.max || 30; let val = o.value || 0;
    const el = vars(h('div.lantern'), { '--lw': (o.size || 72) + 'px' });
    el.innerHTML = `<svg viewBox="0 0 100 150" aria-hidden="true"><defs>${copperStops(id + 'cu')}${goldStops(id + 'g')}
      <radialGradient id="${id}h" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${pc.l}" stop-opacity=".95"/><stop offset=".3" stop-color="${pc.c}" stop-opacity=".45"/><stop offset=".65" stop-color="${pc.c}" stop-opacity=".12"/><stop offset="1" stop-color="${pc.c}" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}cap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fe3d2"/><stop offset=".45" stop-color="#3f9c8a"/><stop offset="1" stop-color="#1d4f49"/></linearGradient>
      <linearGradient id="${id}l" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fffaf0"/><stop offset=".25" stop-color="${pc.l}"/><stop offset=".7" stop-color="${pc.c}"/><stop offset="1" stop-color="${pc.d}"/></linearGradient>
      <linearGradient id="${id}gl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1a1636" stop-opacity=".9"/><stop offset=".5" stop-color="#2e2858" stop-opacity=".75"/><stop offset="1" stop-color="#121028" stop-opacity=".92"/></linearGradient>
      <clipPath id="${id}c"><path d="M31 42h38l4 76H27z"/></clipPath></defs>
      <circle class="l-halo" cx="50" cy="78" r="62" fill="url(#${id}h)" style="transition:opacity .9s;opacity:.2"/>
      <circle cx="50" cy="8" r="5.5" fill="none" stroke="url(#${id}cu)" stroke-width="2.6"/>
      <path d="M26 36c2-12 12-20 24-22 12 2 22 10 24 22z" fill="url(#${id}cap)"/><path d="M34 30c4-6 9-9 16-10" stroke="#e9fff8" stroke-opacity=".45" stroke-width="2" fill="none" stroke-linecap="round"/>
      <rect x="22" y="35" width="56" height="7" rx="2.5" fill="url(#${id}g)"/>
      <path d="M31 42h38l4 76H27z" fill="url(#${id}gl)"/>
      <g clip-path="url(#${id}c)"><g class="l-fill" style="transition:transform 1.2s cubic-bezier(.16,1,.3,1);transform:translateY(76px)">
        <rect x="20" y="42" width="60" height="80" fill="url(#${id}l)"/>
        <g class="l-wave"><path d="M-40 42q7.5-4 15 0t15 0 15 0 15 0 15 0 15 0 15 0 15 0 15 0 15 0 15 0v6h-150z" fill="#fff" fill-opacity=".55"/></g>
        <circle cx="42" cy="70" r="1.6" fill="#fff" fill-opacity=".8"/><circle cx="58" cy="88" r="1.2" fill="#fff" fill-opacity=".7"/><circle cx="48" cy="100" r="1.8" fill="#fff" fill-opacity=".6"/></g>
        <path class="l-flame" d="M50 96c6 6 7 13 0 20-7-7-6-14 0-20z" fill="#fff8e6" style="opacity:.3"/></g>
      <path d="M31 42 27 118M69 42l4 76M50 42v76M29 80h42" stroke="url(#${id}g)" stroke-width="2.2" fill="none"/>
      <path d="M35 46c-2 20-2 46 0 66" stroke="#fff" stroke-opacity=".22" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M20 118h60l-5 9H25z" fill="url(#${id}g)"/><path d="M27 127l-3 6M73 127l3 6" stroke="url(#${id}g)" stroke-width="2.4" stroke-linecap="round"/>
      ${o.crest ? '' : ''}</svg><div class="l-val t-num">0</div>${o.name ? `<div class="l-name">${esc(o.name)}</div>` : ''}`;
    const fill = el.querySelector('.l-fill'), halo = el.querySelector('.l-halo'), flame = el.querySelector('.l-flame'), vEl = el.querySelector('.l-val'), wave = el.querySelector('.l-wave');
    if (!reduced()) wave.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(30px)' }], { duration: 2200, iterations: Infinity });
    el.set = (v, opt) => {
      const prev = val; val = v; const f = clamp(v / max, 0, 1);
      fill.style.transform = `translateY(${f2(76 * (1 - f))}px)`; halo.style.opacity = f2(.08 + .92 * Math.pow(f, .8)); flame.style.opacity = f2(.3 + .7 * f);
      if (opt && opt.animate === false) vEl.textContent = v; else countUp(vEl, prev, v, 900);
      return el;
    };
    el.pulse = () => { if (reduced()) return; el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 600, easing: 'cubic-bezier(.34,1.56,.64,1)' }); };
    el.value = () => val;
    requestAnimationFrame(() => el.set(val, { animate: false }));
    return el;
  }
  function countUp(el, from, to, ms) {
    from = +from || 0; to = +to || 0; if (reduced() || from === to) { el.textContent = to; return; }
    const t0 = performance.now(); const step = (t) => { const k = clamp((t - t0) / ms, 0, 1); el.textContent = Math.round(lerp(from, to, easeOut(k))); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  }
  function timerRing(sec) {
    const id = uid('tr'); const el = h('div.timer-ring'); el.innerHTML = `<svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" fill="rgba(10,9,24,.6)" stroke="rgba(232,194,100,.25)" stroke-width="3"/><circle class="tr-arc" cx="22" cy="22" r="18" fill="none" stroke="#ffcf7a" stroke-width="3" stroke-linecap="round" stroke-dasharray="113.1" stroke-dashoffset="0" transform="rotate(-90 22 22)"/><text x="22" y="27" text-anchor="middle" font-family="Fraunces,Georgia,serif" font-weight="700" font-size="14" fill="#fff4d6" class="tr-t">${sec || ''}</text></svg>`;
    const arc = el.querySelector('.tr-arc'), tx = el.querySelector('.tr-t');
    el.set = (frac, secs) => { arc.style.strokeDashoffset = f2(113.1 * (1 - clamp(frac, 0, 1))); arc.style.stroke = frac < .25 ? '#ff7a6b' : '#ffcf7a'; if (secs != null) tx.textContent = secs; };
    return el;
  }
  /* ================================================================== DICE (canvas 3D)
     Real polyhedra (cube and dodecahedron), quaternion tumble that unwinds exactly onto the
     server-decided face, bounces with shadow, rounded bevelled faces, engraved pips/numerals. */
  const Q = {
    mul: (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]],
    axis: (ax, ang) => { const s = Math.sin(ang / 2), l = Math.hypot(ax[0], ax[1], ax[2]) || 1; return [Math.cos(ang / 2), ax[0] / l * s, ax[1] / l * s, ax[2] / l * s]; },
    norm: q => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; },
    rot: (q, v) => { const w = q[0], x = q[1], y = q[2], z = q[3]; const ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2];
      return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x]; },
    fromMat: m => { const tr = m[0][0] + m[1][1] + m[2][2]; let w, x, y, z, s;
      if (tr > 0) { s = Math.sqrt(tr + 1) * 2; w = .25 * s; x = (m[2][1] - m[1][2]) / s; y = (m[0][2] - m[2][0]) / s; z = (m[1][0] - m[0][1]) / s; }
      else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) { s = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2; w = (m[2][1] - m[1][2]) / s; x = .25 * s; y = (m[0][1] + m[1][0]) / s; z = (m[0][2] + m[2][0]) / s; }
      else if (m[1][1] > m[2][2]) { s = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2; w = (m[0][2] - m[2][0]) / s; x = (m[0][1] + m[1][0]) / s; y = .25 * s; z = (m[1][2] + m[2][1]) / s; }
      else { s = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2; w = (m[1][0] - m[0][1]) / s; x = (m[0][2] + m[2][0]) / s; y = (m[1][2] + m[2][1]) / s; z = .25 * s; }
      return Q.norm([w, x, y, z]); }
  };
  const V3 = { cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], scale: (a, k) => [a[0] * k, a[1] * k, a[2] * k] };
  const MESH = {};
  (function buildMeshes() {
    const cube = [[[0, 0, 1], [1, 0, 0], [0, 1, 0], 1], [[0, 0, -1], [-1, 0, 0], [0, 1, 0], 6], [[1, 0, 0], [0, 0, -1], [0, 1, 0], 2], [[-1, 0, 0], [0, 0, 1], [0, 1, 0], 5], [[0, 1, 0], [1, 0, 0], [0, 0, -1], 3], [[0, -1, 0], [1, 0, 0], [0, 0, 1], 4]];
    MESH.d6 = { faces: cube.map(([n, u, v, val]) => ({ n, u, v, val, c: n, r: 1, verts: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [n[0] + u[0] * a + v[0] * b, n[1] + u[1] * a + v[1] * b, n[2] + u[2] * a + v[2] * b]) })), scale: 1, max: 6 };
    const p = (1 + Math.sqrt(5)) / 2, ip = 1 / p, V = [];
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) V.push([a, b, c]);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { V.push([0, a * ip, b * p]); V.push([a * ip, b * p, 0]); V.push([a * p, 0, b * ip]); }
    const N = []; for (const a of [-1, 1]) for (const b of [-1, 1]) { N.push(V3.norm([0, a * p, b])); N.push(V3.norm([a, 0, b * p])); N.push(V3.norm([a * p, b, 0])); }
    const faces = N.map(n => {
      const vs = V.map(v => [v, V3.dot(v, n)]).sort((x, y) => y[1] - x[1]).slice(0, 5).map(x => x[0]);
      const c = V3.scale(vs.reduce((s, v) => [s[0] + v[0], s[1] + v[1], s[2] + v[2]], [0, 0, 0]), 1 / 5);
      const u = V3.norm(V3.sub(vs[0], c)), v = V3.cross(n, u);
      vs.sort((A, B) => { const a = V3.sub(A, c), b = V3.sub(B, c); return Math.atan2(V3.dot(a, v), V3.dot(a, u)) - Math.atan2(V3.dot(b, v), V3.dot(b, u)); });
      return { n, u, v, c, r: Math.hypot(...V3.sub(vs[0], c)), verts: vs };
    });
    let k = 1; const used = new Set();
    faces.forEach((f, i) => { if (used.has(i)) return; const j = faces.findIndex((g, jj) => jj !== i && V3.dot(g.n, f.n) < -.99); f.val = k; faces[j].val = 13 - k; used.add(i); used.add(j); k++; });
    MESH.d12 = { faces, scale: .74, max: 12 };
  })();
  const DMAT = {
    amber: { base: '#f2a947', pip: '#3a1d05', rim: '#a8601a', hi: '#fff1cf' },
    verd: { base: '#46b39d', pip: '#f6d77e', rim: '#1d5a50', hi: '#dffff6', pipGlow: true },
    ivory: { base: '#efe5cb', pip: '#2a1a10', rim: '#b39d70', hi: '#ffffff' },
    wand: { base: '#f1e7cf', pip: '#b8862e', rim: '#b39d70', hi: '#ffffff', pipGlow: true },
    moon: { base: '#232a66', pip: '#dfe6ff', rim: '#0e1236', hi: '#b9c6ff', halo: '#9fb4ff', pipGlow: true },
    pearl: { base: '#cfd8ff', pip: '#2f2f86', rim: '#7a74c8', hi: '#ffffff', halo: '#b9c6ff' },
    gloam: { base: '#3d1b56', pip: '#c7ff7a', rim: '#1a0726', hi: '#d9b2ff', pipGlow: true, halo: '#b36dff' },
    rose: { base: '#ff8fa3', pip: '#4a0f1e', rim: '#a8304a', hi: '#fff0f2' },
    gold: { base: '#e6bd5c', pip: '#3a2405', rim: '#8f6620', hi: '#fff6d8' },
    ink: { base: '#2a2660', pip: '#ffd890', rim: '#14123a', hi: '#b9abe9', pipGlow: true },
    p0: { base: '#f7ad48', pip: '#3a1d05', rim: '#a8601a', hi: '#fff1cf' },
    p1: { base: '#4cbfa6', pip: '#06251f', rim: '#1d5a50', hi: '#dffff6' },
    p2: { base: '#ff8298', pip: '#4a0f1e', rim: '#a8304a', hi: '#fff0f2' },
    p3: { base: '#86b6ff', pip: '#0e2450', rim: '#34589c', hi: '#f0f6ff' },
    p4: { base: '#c29aff', pip: '#2a1258', rim: '#6a43b0', hi: '#f6efff' },
    p5: { base: '#cfe06c', pip: '#2d340a', rim: '#7e8a2c', hi: '#fbffe2' }
  };
  const matOf = k => DMAT[k] || (k && k[0] === '#' ? { base: k, pip: '#1a1206', rim: shade(k, -.5), hi: '#ffffff' } : DMAT.wand);
  const PIPS = { 1: [[0, 0]], 2: [[-.5, -.5], [.5, .5]], 3: [[-.52, -.52], [0, 0], [.52, .52]], 4: [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]], 5: [[-.52, -.52], [.52, -.52], [0, 0], [-.52, .52], [.52, .52]], 6: [[-.5, -.56], [.5, -.56], [-.5, 0], [.5, 0], [-.5, .56], [.5, .56]] };
  const LIGHT = V3.norm([-.45, .75, .55]), HALF = V3.norm([LIGHT[0], LIGHT[1], LIGHT[2] + 1]);
  const UPW = V3.norm([0, .62, .78]), FAR = V3.cross(UPW, [1, 0, 0]);
  function finalQuat(mesh, val, yaw) {
    const f = mesh.faces.find(x => x.val === val) || mesh.faces[0];
    const R = V3.cross(FAR, UPW), A = [f.u, f.v, f.n], B = [R, FAR, UPW];
    const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let s = 0; for (let k = 0; k < 3; k++) s += B[k][i] * A[k][j]; m[i][j] = s; }
    return Q.mul(Q.axis(UPW, yaw || 0), Q.fromMat(m));
  }
  function drawDie(ctx, d, q, x, y, size, alpha, glow) {
    const mesh = MESH[d.type], mat = d.mat, S = size * mesh.scale;
    const proj = v => { const r = Q.rot(q, v), k = 1 + r[2] * .06; return [x + r[0] * S * k, y - r[1] * S * k, r[2]]; };
    const vis = [];
    for (const f of mesh.faces) { const n = Q.rot(q, f.n); if (n[2] <= 0.015) continue; vis.push({ f, n, pts: f.verts.map(proj) }); }
    const base = hex(mat.base), hi = hex(mat.hi), rim = hex(mat.rim);
    ctx.save(); ctx.globalAlpha = alpha;
    if (glow && mat.halo) { const g = ctx.createRadialGradient(x, y, S * .4, x, y, S * 2.6); g.addColorStop(0, rgb(hex(mat.halo), .55 * glow)); g.addColorStop(1, rgb(hex(mat.halo), 0)); ctx.fillStyle = g; ctx.fillRect(x - S * 3, y - S * 3, S * 6, S * 6); }
    const shadeOf = n => { const df = Math.max(0, V3.dot(n, LIGHT)), sp = Math.pow(Math.max(0, V3.dot(n, HALF)), 28); const k = .42 + .7 * df; return [base[0] * k + 255 * sp * .55, base[1] * k + 255 * sp * .55, base[2] * k + 255 * sp * .55].map(v => clamp(v, 0, 255)); };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const F of vis) { F.col = shadeOf(F.n); ctx.beginPath(); F.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); const ec = F.col.map((v, i) => v * .78 + rim[i] * .22); ctx.fillStyle = rgb(ec); ctx.strokeStyle = rgb(ec); ctx.lineWidth = S * .2; ctx.fill(); ctx.stroke(); }
    for (const F of vis) {
      const cx = F.pts.reduce((s, p) => s + p[0], 0) / F.pts.length, cy = F.pts.reduce((s, p) => s + p[1], 0) / F.pts.length, k = .86;
      ctx.beginPath(); F.pts.forEach((p, i) => { const px = cx + (p[0] - cx) * k, py = cy + (p[1] - cy) * k; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.closePath();
      const lg = ctx.createLinearGradient(cx - S * .5, cy - S * .5, cx + S * .5, cy + S * .5);
      lg.addColorStop(0, rgb(F.col.map((v, i) => v * .8 + hi[i] * .2))); lg.addColorStop(1, rgb(F.col.map(v => v * .9)));
      ctx.fillStyle = lg; ctx.fill();
      ctx.strokeStyle = rgb(hi, .22 * Math.max(0, V3.dot(F.n, LIGHT))); ctx.lineWidth = Math.max(1, S * .03); ctx.stroke();
      /* markings, drawn in face space with an affine transform */
      const f = F.f, o = proj(f.c), pu = proj([f.c[0] + f.u[0] * f.r, f.c[1] + f.u[1] * f.r, f.c[2] + f.u[2] * f.r]), pv = proj([f.c[0] + f.v[0] * f.r, f.c[1] + f.v[1] * f.r, f.c[2] + f.v[2] * f.r]);
      const ax = (pu[0] - o[0]) / 100, ay = (pu[1] - o[1]) / 100, bx = (pv[0] - o[0]) / 100, by = (pv[1] - o[1]) / 100;
      const face = Math.max(0, F.n[2]), lit = .55 + .45 * Math.max(0, V3.dot(F.n, LIGHT));
      ctx.save(); ctx.transform(ax, ay, -bx, -by, o[0], o[1]);
      ctx.globalAlpha = alpha * clamp(face * 3, 0, 1);
      if (d.type === 'd6') {
        for (const [px, py] of PIPS[f.val]) {
          ctx.beginPath(); ctx.arc(px * 100, py * 100, 19, 0, TAU); ctx.fillStyle = rgb(hex(mat.pip).map(v => v * (mat.pipGlow ? 1 : lit))); ctx.fill();
          ctx.beginPath(); ctx.arc(px * 100 + 3, py * 100 + 4, 19, -.2, Math.PI * .7); ctx.strokeStyle = rgb(hi, .35); ctx.lineWidth = 4; ctx.stroke();
        }
      } else {
        ctx.font = '700 60px Fraunces, Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        if (f.val === 12) { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 70); g.addColorStop(0, 'rgba(240,244,255,.55)'); g.addColorStop(1, 'rgba(240,244,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 70, 0, TAU); ctx.fill(); }
        if (f.val === 1) { ctx.beginPath(); ctx.arc(0, 0, 48, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fill(); ctx.strokeStyle = rgb(hex(mat.pip), .8); ctx.lineWidth = 4; ctx.stroke(); }
        const t = String(f.val); ctx.fillStyle = rgb(hi, .5); ctx.fillText(t, 2, 6);
        ctx.fillStyle = rgb(hex(mat.pip).map(v => v * (mat.pipGlow ? 1 : lit))); ctx.fillText(t, 0, 4);
        if (f.val === 6 || f.val === 9) { ctx.fillRect(-16, 32, 32, 5); }
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function dice(container, opts) {
    opts = opts || {};
    const tray = h('div.dice-tray', { style: opts.height ? { height: opts.height + 'px' } : null }), cv = h('canvas'), label = h('div.dice-result');
    tray.appendChild(cv); tray.appendChild(label); if (container) container.appendChild(tray);
    const ctx = cv.getContext('2d'); let W = 0, H = 0, dpr = 1, dice0 = [], raf = 0, shaking = null, dead = false;
    const fit = () => { const r = tray.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2.5); W = Math.max(1, r.width); H = Math.max(1, r.height); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); draw(performance.now()); };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null; if (ro) ro.observe(tray);
    function sizeFor(n, type) { return Math.min(W / (n * 2.9 + .6), H * .2, type === 'd12' ? 46 : 40) * (type === 'd12' ? 1.25 : 1); }
    function restPos(i, n) { const sp = Math.min(W / n, sizeFor(n) * 3.1); return [W / 2 + (i - (n - 1) / 2) * sp, H * .52]; }
    function draw(now) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      for (const d of dice0) {
        const st = d.state(now);
        const sh = clamp(1 - st.h / (d.size * 5), .25, 1);
        ctx.save(); ctx.globalAlpha = .5 * sh * st.a; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(st.x, st.y + d.size * .95, d.size * 1.25 * sh, d.size * .38 * sh, 0, 0, TAU); ctx.fill(); ctx.restore();
        drawDie(ctx, d, st.q, st.x, st.y - st.h, d.size * (1 + st.h / (d.size * 16)), st.a, st.glow);
      }
    }
    function loop(now) { draw(now); if (dice0.some(d => d.busy(now)) || shaking) raf = requestAnimationFrame(loop); else raf = 0; }
    const kick = () => { if (!raf && !dead) raf = requestAnimationFrame(loop); };
    function matFor(i, o) { const cs = o.colors || (o.type === 'd12' ? ['moon'] : ['wand']); const k = cs[i % cs.length]; return DMAT[k] || (k && k[0] === '#' ? { base: k, pip: '#1a1206', rim: shade(k, -.5), hi: '#ffffff' } : DMAT.ivory); }
    function show(values, o) {
      o = o || {}; fit(); const type = o.type || 'd6', n = values.length; cancelAnimationFrame(raf); raf = 0; shaking = null;
      dice0 = values.map((v, i) => { const [x, y] = restPos(i, n), q = finalQuat(MESH[type], v, (i % 2 ? 1 : -1) * .25); return { type, mat: matFor(i, o), size: sizeFor(n, type), busy: () => false, state: () => ({ x, y, h: 0, q, a: 1, glow: 1 }) }; });
      draw(performance.now()); label.classList.remove('on');
    }
    function shake() {
      fit(); const type = 'd6'; shaking = true; const t0 = performance.now(); const n = dice0.length || 2;
      dice0 = Array.from({ length: n }, (_, i) => { const [x, y] = restPos(i, n), r = rng(i * 77 + 5), ax = [r() - .5, r() - .5, r() - .5], q0 = Q.axis([r(), r(), r()], r() * 6);
        return { type: (dice0[i] && dice0[i].type) || type, mat: (dice0[i] && dice0[i].mat) || matFor(i, {}), size: sizeFor(n, type), busy: () => !!shaking, state: now => { const t = (now - t0) / 1000; return { x: x + Math.sin(t * 31 + i) * 6, y: y + Math.cos(t * 27 + i * 2) * 5, h: 6 + Math.abs(Math.sin(t * 18 + i)) * 8, q: Q.mul(Q.axis(ax, t * 9), q0), a: 1 }; } }; });
      kick(); try { Audio.play('shake'); } catch (e) {}
      return () => { shaking = null; };
    }
    function roll(values, o) {
      o = o || {}; fit(); shaking = null; const type = o.type || 'd6', n = values.length, now0 = performance.now(), mesh = MESH[type];
      label.classList.remove('on');
      const quick = reduced();
      const T = quick ? 500 : (o.duration || (type === 'd12' ? 2100 : 1650));
      const results = [];
      return new Promise(resolve => {
        let done = 0;
        dice0 = values.map((val, i) => {
          const r = rng(hash(String(val) + i + now0)), size = sizeFor(n, type), [rx, ry] = restPos(i, n);
          const sx = W / 2 + (r() - .5) * W * .8, sy = H + size * 3, dur = T + i * 110 + r() * 120;
          const qf = finalQuat(mesh, val, (r() - .5) * .5);
          const a1 = V3.norm([1 + r() * .4, (r() - .5) * .6, (r() - .5) * .8]), a2 = V3.norm([r() - .5, 1, r() - .5]);
          const W1 = 7 + r() * 5, W2 = 4 + r() * 4;
          const H1 = Math.min(H * .55, size * 3.4), bounces = [[0, .44, H1], [.44, .66, size * 1.1], [.66, .8, size * .38]];
          const rockAx = V3.norm([r() - .5, 0, r() - .5]); const hits = new Set();
          const d = { type, mat: matFor(i, o), size, val, t0: now0 + i * 70, dur, landed: false };
          d.busy = now => now < d.t0 + d.dur + 600;
          d.state = now => {
            const t = clamp((now - d.t0) / d.dur, 0, 1);
            const e = 1 - Math.pow(1 - t, 2.6);
            const x = lerp(sx, rx, e) + Math.sin(t * Math.PI) * (i % 2 ? -1 : 1) * W * .04, y = lerp(sy, ry, e);
            let hh = 0; for (let b = 0; b < bounces.length; b++) { const [s0, s1, A] = bounces[b]; if (t >= s0 && t < s1) { hh = A * Math.sin(Math.PI * (t - s0) / (s1 - s0)); } if (t >= s1 && !hits.has(b) && !quick) { hits.add(b); try { Audio.play('land', { vol: [1, .55, .3][b], pitch: type === 'd12' ? .8 : 1 }); } catch (err) {} Haptic.buzz([14, 8, 5][b]); } }
            const g1 = 1 - Math.pow(1 - clamp(t / .5, 0, 1), 2), g2 = 1 - Math.pow(1 - clamp((t - .2) / .8, 0, 1), 3);
            let q = Q.mul(Q.axis(a1, -W1 * (1 - g1)), Q.mul(Q.axis(a2, -W2 * (1 - g2)), qf));
            if (t > .8 && t < 1) { const s = (t - .8) / .2; q = Q.mul(Q.axis(rockAx, .16 * Math.pow(1 - s, 2) * Math.sin(s * Math.PI * 3)), q); }
            if (t >= 1 && !d.landed) { d.landed = true; results[i] = val; onLand(d, x, y); }
            const settle = clamp((now - d.t0 - d.dur) / 500, 0, 1);
            return { x, y, h: hh, q: t >= 1 ? qf : q, a: clamp(t * 6, 0, 1), glow: settle };
          };
          return d;
        });
        function onLand(d, x, y) {
          done++;
          const box = cv.getBoundingClientRect(), px = box.left + x, py = box.top + y;
          if (o.flair !== false) {
            if (d.val === MESH[d.type].max) { fx.sparkle(px, py, { color: d.type === 'd12' ? '#c9d4ff' : '#ffd27a', count: 26 }); try { Audio.play('surge'); } catch (e) {} }
            else if (d.val === 1) { fx.smoke(px, py, { count: 10 }); try { Audio.play('fizzle'); } catch (e) {} }
          }
          if (o.onLand) try { o.onLand(d.val, { x: px, y: py, index: dice0.indexOf(d) }); } catch (e) {}
          if (done === dice0.length) setTimeout(() => { if (o.label !== false) { label.textContent = o.labelText || (values.length > 1 ? values.join(' · ') : ''); if (label.textContent) label.classList.add('on'); } resolve(values.slice()); }, 380);
        }
        kick();
      });
    }
    function clear() { dice0 = []; draw(performance.now()); label.classList.remove('on'); }
    return { el: tray, roll, shake, show, clear, destroy() { dead = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); tray.remove(); } };
  }

  /* A resting die drawn by the same 3D renderer as the tray, so it can sit anywhere in the page:
     Art.die(face, {type:'d6'|'d12', color, size, yaw}) → <canvas class="die"> with .set(face, {color}) and .face */
  const DIE_K = .345;   // die "size" as a share of its box
  function die(face, o) {
    o = Object.assign({ type: 'd6', color: 'wand', size: 56, yaw: .12 }, o || {});
    const cv = h('canvas.die', { 'aria-hidden': 'true' }), px = Math.min(window.devicePixelRatio || 1, 2.5);
    cv.width = cv.height = Math.round(o.size * px); cv.style.width = cv.style.height = o.size + 'px';
    cv.o = o;
    cv.set = (f, o2) => {
      Object.assign(o, o2 || {}); cv.face = f; const c = cv.getContext('2d'); c.setTransform(px, 0, 0, px, 0, 0); c.clearRect(0, 0, o.size, o.size);
      if (f == null) return cv; const S = o.size * DIE_K * (o.type === 'd12' ? 1.2 : 1), x = o.size / 2, y = o.size / 2;
      c.save(); c.globalAlpha = .45; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x, y + S * .98, S * 1.12, S * .3, 0, 0, TAU); c.fill(); c.restore();
      drawDie(c, { type: o.type, mat: matOf(o.color) }, finalQuat(MESH[o.type], f, o.yaw), x, y, S, 1, 0); return cv;
    };
    return cv.set(face);
  }
  /* Dice that tumble across the whole page and settle exactly onto page elements:
     Art.tumble([{el, face, type, color, yaw, main, onLand}], {duration, from}) → Promise. `el` is usually an Art.die canvas:
     it is hidden while its die is in the air and shown on landing. main:true dice make sound, haptics and flair. */
  function tumble(slots, o) {
    o = o || {}; slots = slots.filter(s => s && s.el); if (!slots.length) return Promise.resolve();
    const settle = s => { if (s.el.set) s.el.set(s.face); s.el.style.visibility = ''; if (s.onLand) try { s.onLand(s.face, s.el); } catch (e) { console.error(e); } };
    if (reduced()) return new Promise(r => { slots.forEach(s => { s.el.style.visibility = 'hidden'; }); setTimeout(() => { slots.forEach(settle); r(); }, 350); });
    return new Promise(resolve => {
      const cv = h('canvas', { style: { position: 'fixed', inset: '0', width: '100%', height: '100%', zIndex: 38, pointerEvents: 'none' } }); document.body.appendChild(cv);
      const W = innerWidth, H = innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2); cv.width = W * dpr; cv.height = H * dpr;
      const ctx = cv.getContext('2d'), now0 = performance.now(), base = o.duration || 1700; let left = slots.length;
      const D = slots.map((s, i) => {
        const b = s.el.getBoundingClientRect(), type = s.type || (s.el.o && s.el.o.type) || 'd6', mesh = MESH[type], box = Math.max(12, b.width), size = box * DIE_K * (type === 'd12' ? 1.2 : 1);
        const r = rng(hash(String(s.face) + i + now0)), rx = b.left + b.width / 2, ry = b.top + b.height / 2, yaw = s.yaw != null ? s.yaw : (s.el.o ? s.el.o.yaw : .12);
        const src = o.from ? fx.center(o.from) : { x: rx + (r() - .5) * W * .9, y: ry < H * .42 ? -size * 3 : H + size * 3 };
        s.el.style.visibility = 'hidden';
        return { s, type, mat: matOf(s.color || (s.el.o && s.el.o.color)), size, rx, ry, sx: src.x, sy: src.y, qf: finalQuat(mesh, s.face, yaw), t0: now0 + (s.delay || 0) + i * Math.min(70, 420 / slots.length), dur: base + (s.main ? 160 + r() * 260 : r() * 200),
          a1: V3.norm([1 + r() * .4, (r() - .5) * .6, (r() - .5) * .8]), a2: V3.norm([r() - .5, 1, r() - .5]), W1: 8 + r() * 6, W2: 4 + r() * 4, rock: V3.norm([r() - .5, 0, r() - .5]), side: r() < .5 ? -1 : 1, hits: 0, done: false };
      });
      const B = [[0, .44, 3.4], [.44, .66, 1.1], [.66, .8, .36]];
      let fn = 0;
      function frame(now) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); const look = ++fn % 4 === 0;
        for (const d of D) {
          if (d.done) continue;
          if (!d.s.el.isConnected) { d.done = true; if (--left === 0) { cv.remove(); resolve(); return; } continue; }
          if (look) { const b = d.s.el.getBoundingClientRect(); if (b.width) { d.rx += (b.left + b.width / 2 - d.rx) * .5; d.ry += (b.top + b.height / 2 - d.ry) * .5; } } const t = clamp((now - d.t0) / d.dur, 0, 1); if (t <= 0) continue;
          const e = 1 - Math.pow(1 - t, 2.6), x = lerp(d.sx, d.rx, e) + Math.sin(t * Math.PI) * d.side * 26, y = lerp(d.sy, d.ry, e); let hh = 0;
          for (let b = 0; b < 3; b++) { const [s0, s1, A] = B[b]; if (t >= s0 && t < s1) hh = d.size * A * Math.sin(Math.PI * (t - s0) / (s1 - s0)); if (t >= s1 && d.hits <= b) { d.hits = b + 1; if (d.s.main || (b === 0 && !o.quiet)) try { Audio.play('land', { vol: (d.s.main ? [1, .55, .3] : [.22, 0, 0])[b], pitch: (d.type === 'd12' ? .8 : 1) * (d.s.main ? 1 : 1.35) }); } catch (err) {} if (d.s.main) Haptic.buzz([14, 8, 5][b]); } }
          const g1 = 1 - Math.pow(1 - clamp(t / .5, 0, 1), 2), g2 = 1 - Math.pow(1 - clamp((t - .2) / .8, 0, 1), 3);
          let q = Q.mul(Q.axis(d.a1, -d.W1 * (1 - g1)), Q.mul(Q.axis(d.a2, -d.W2 * (1 - g2)), d.qf));
          if (t > .8 && t < 1) { const s = (t - .8) / .2; q = Q.mul(Q.axis(d.rock, .16 * Math.pow(1 - s, 2) * Math.sin(s * Math.PI * 3)), q); }
          if (t >= 1) { d.done = true; settle(d.s); if (d.s.main && o.flair !== false && d.s.flair !== false) { const mx = MESH[d.type].max; if (d.s.face === mx) { fx.sparkle(d.rx, d.ry, { color: d.type === 'd12' ? '#c9d4ff' : '#ffd27a', count: 20 }); } else if (d.s.face === 1) fx.smoke(d.rx, d.ry, { count: 6 }); } if (--left === 0) { cv.remove(); resolve(); return; } continue; }
          const sh = clamp(1 - hh / (d.size * 5), .25, 1);
          ctx.save(); ctx.globalAlpha = .5 * sh; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x, y + d.size * .98, d.size * 1.12 * sh, d.size * .3 * sh, 0, 0, TAU); ctx.fill(); ctx.restore();
          drawDie(ctx, d, q, x, y - hh, d.size * (1 + hh / (d.size * 9)), clamp(t * 8, 0, 1), 0);
        }
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }

  /* ================================================================== FX overlay */
  const fx = (() => {
    let cv = null, ctx = null, W = 0, H = 0, dpr = 1, raf = 0, last = 0; const parts = [], MAX = 420, SPR = {};
    function ensure() {
      if (!cv) { cv = document.getElementById('mc-fx'); if (!cv) { cv = h('canvas#mc-fx'); document.body.appendChild(cv); } ctx = cv.getContext('2d'); window.addEventListener('resize', size); }
      if (!W) size(); return !!ctx;
    }
    function size() { if (!cv) return; dpr = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; }
    function sprite(kind, color) {
      const key = kind + color; if (SPR[key]) return SPR[key]; const s = 64, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'), col = hex(color);
      if (kind === 'dot') { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, rgb(col, .95)); r.addColorStop(.45, rgb(col, .35)); r.addColorStop(1, rgb(col, 0)); g.fillStyle = r; g.fillRect(0, 0, s, s); }
      else if (kind === 'star') { g.translate(32, 32); const r = g.createRadialGradient(0, 0, 0, 0, 0, 30); r.addColorStop(0, '#fff'); r.addColorStop(.3, rgb(col, .9)); r.addColorStop(1, rgb(col, 0)); g.fillStyle = r; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? 6 : 30; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); }
      else if (kind === 'smoke') { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, rgb(col, .55)); r.addColorStop(.6, rgb(col, .25)); r.addColorStop(1, rgb(col, 0)); g.fillStyle = r; g.fillRect(0, 0, s, s); }
      SPR[key] = c; return c;
    }
    function add(p) { if (!ensure()) return; if (parts.length >= MAX) parts.splice(0, parts.length - MAX + 1); p.age = 0; parts.push(p); if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }
    function loop(now) {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; if (p.delay > 0) { p.delay -= dt; continue; } p.age += dt; const k = p.age / p.life;
        if (k >= 1) { parts.splice(i, 1); if (p.onEnd) try { p.onEnd(); } catch (e) {} continue; }
        if (p.path) { const t = easeInOut(k), [a, b, c] = p.path, u = 1 - t; p.x = u * u * a[0] + 2 * u * t * b[0] + t * t * c[0]; p.y = u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]; }
        else { p.vx += (p.ax || 0) * dt; p.vy += (p.ay || 0) * dt; if (p.drag) { const dr = Math.pow(p.drag, dt * 60); p.vx *= dr; p.vy *= dr; } if (p.swirl) { const dx = p.x - p.cx, dy = p.y - p.cy; p.vx += -dy * p.swirl * dt; p.vy += dx * p.swirl * dt; } p.x += p.vx * dt; p.y += p.vy * dt; }
        p.rot = (p.rot || 0) + (p.vr || 0) * dt;
        const sz = lerp(p.size, p.size1 == null ? p.size : p.size1, k), al = (p.alpha == null ? 1 : p.alpha) * (p.fadeIn ? Math.min(1, k / p.fadeIn) : 1) * (1 - Math.pow(k, p.fadePow || 2));
        if (al <= 0.005) continue;
        ctx.globalAlpha = al; ctx.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
        if (p.kind === 'confetti') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(Math.cos(p.age * p.flip), 1); ctx.fillStyle = p.color; ctx.fillRect(-sz / 2, -sz * .3, sz, sz * .6); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-sz / 2, -sz * .3, sz, sz * .15); ctx.restore(); }
        else if (p.kind === 'ring') { ctx.beginPath(); ctx.arc(p.x, p.y, sz, 0, TAU); ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1, (p.lw || 3) * (1 - k)); ctx.stroke(); }
        else { const sp = sprite(p.kind, p.color); if (p.rot) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.drawImage(sp, -sz / 2, -sz / 2, sz, sz); ctx.restore(); } else ctx.drawImage(sp, p.x - sz / 2, p.y - sz / 2, sz, sz); }
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      if (parts.length) raf = requestAnimationFrame(loop); else { raf = 0; ctx.clearRect(0, 0, W, H); }
    }
    const R = Math.random, cnt = n => reduced() ? Math.ceil(n * .25) : n;
    const center = el => { if (!el) return { x: innerWidth / 2, y: innerHeight / 2 }; if (el.x != null) return el; const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; };
    return {
      center,
      sparkle(x, y, o) { o = o || {}; const c = o.color || '#ffd27a'; for (let i = 0; i < cnt(o.count || 22); i++) { const a = R() * TAU, s = 40 + R() * 180; add({ kind: R() < .45 ? 'star' : 'dot', add: true, color: c, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, ay: 60, drag: .93, size: 8 + R() * 16, size1: 2, life: .6 + R() * .7, vr: (R() - .5) * 6 }); } },
      smoke(x, y, o) { o = o || {}; const c = o.color || '#8a84a8'; for (let i = 0; i < cnt(o.count || 14); i++) { const a = R() * TAU, s = 10 + R() * 50; add({ kind: 'smoke', color: c, x: x + (R() - .5) * 20, y: y + (R() - .5) * 10, vx: Math.cos(a) * s, vy: -20 - R() * 50, drag: .96, size: 26 + R() * 20, size1: 80 + R() * 50, alpha: .7, life: 1.1 + R() * .9, fadeIn: .1 }); } },
      burst(x, y, o) { o = o || {}; const c = o.color || '#ffd27a'; add({ kind: 'ring', color: c, x, y, size: 10, size1: o.radius || 140, lw: 5, life: .7, add: true }); add({ kind: 'ring', color: '#ffffff', x, y, size: 6, size1: (o.radius || 140) * .6, lw: 3, life: .5, add: true }); add({ kind: 'dot', add: true, color: c, x, y, vx: 0, vy: 0, size: 160, size1: 40, life: .5, alpha: .9 }); this.sparkle(x, y, { color: c, count: o.count || 30 }); },
      cast(x, y, o) {
        o = o || {}; const c = o.color || '#c9a8ff';
        add({ kind: 'ring', color: c, x, y, size: 4, size1: 90, lw: 4, life: .6, add: true });
        for (let i = 0; i < cnt(46); i++) { const a = i / 46 * TAU * 2 + R() * .3, s = 60 + R() * 120; add({ kind: i % 3 ? 'dot' : 'star', add: true, color: i % 4 ? c : '#fff4d6', x, y, cx: x, cy: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, swirl: 7, drag: .94, size: 6 + R() * 12, size1: 1, life: .7 + R() * .6, delay: i * .006, vr: 4 }); }
        if (o.to) { const t = center(o.to), mx = (x + t.x) / 2 + (R() - .5) * 160, my = Math.min(y, t.y) - 80 - R() * 80;
          for (let i = 0; i < cnt(18); i++) add({ kind: 'dot', add: true, color: i ? c : '#ffffff', path: [[x, y], [mx, my], [t.x, t.y]], size: i ? 22 - i : 34, size1: i ? 10 - i * .4 : 30, life: .55, delay: .15 + i * .018, fadePow: 6, onEnd: i === 0 ? () => { this.burst(t.x, t.y, { color: c, radius: 90, count: 18 }); if (o.onHit) o.onHit(); } : null }); }
      },
      confetti(o) { o = o || {}; const cols = ['#f3d27c', '#fff1c4', '#c9973a', '#ffb347', '#5fd0b6', '#bf93ff', '#ff7f96']; const n = cnt(o.count || 110); for (let i = 0; i < n; i++) { const top = o.x == null, x = top ? R() * W : o.x, y = top ? -20 - R() * 80 : o.y, a = top ? Math.PI / 2 : -Math.PI / 2 + (R() - .5) * 1.6, s = top ? 40 + R() * 120 : 300 + R() * 380;
        add({ kind: 'confetti', color: cols[i % cols.length], x, y, vx: Math.cos(a) * s + (R() - .5) * 60, vy: Math.sin(a) * s, ay: top ? 90 : 520, drag: .985, size: 7 + R() * 8, life: 2.6 + R() * 1.6, rot: R() * 6, vr: (R() - .5) * 10, flip: 6 + R() * 10, fadePow: 6, delay: top ? R() * .8 : 0 }); } },
      glowTo(from, to, o) {
        o = o || {}; const a = center(from), b = center(to), c = o.color || '#ffcf7a', n = o.count || 10; let arrived = 0;
        for (let i = 0; i < n; i++) { const mx = (a.x + b.x) / 2 + (R() - .5) * 220, my = Math.min(a.y, b.y) - 40 - R() * 140;
          add({ kind: 'dot', add: true, color: c, path: [[a.x + (R() - .5) * 30, a.y + (R() - .5) * 30], [mx, my], [b.x, b.y]], size: 18 + R() * 10, size1: 8, life: .8 + R() * .3, delay: i * .07, fadePow: 8, onEnd: () => { arrived++; if (o.onArrive) o.onArrive(arrived, n); try { Audio.play('glow', { vol: .4, pitch: 1 + arrived * .04 }); } catch (e) {} } }); }
      },
      flash(color, ms) { const d = h('div', { style: { position: 'fixed', inset: '0', zIndex: 45, pointerEvents: 'none', background: color || '#fff4d6', opacity: '0' } }); document.body.appendChild(d); d.animate([{ opacity: 0 }, { opacity: reduced() ? .25 : .7 }, { opacity: 0 }], { duration: ms || 500, easing: 'ease-out' }).onfinish = () => d.remove(); },
      clear() { parts.length = 0; }
    };
  })();

  /* ================================================================== TRANSITIONS */
  function transition(kind, swap) {
    return new Promise(resolve => {
      const bg = kind === 'gold' ? 'radial-gradient(circle at 50% 50%,#fff4d6 0%,#ffcf7a 35%,rgba(120,70,20,.95) 100%)' : kind === 'dark' ? '#05040c' : 'radial-gradient(120% 90% at 50% 60%,rgba(207,214,238,.96),rgba(120,110,170,.97) 60%,rgba(20,18,44,.98))';
      const v = h('div', { style: { position: 'fixed', inset: '0', zIndex: 65, pointerEvents: 'auto', background: bg, opacity: '0' } }); document.body.appendChild(v);
      const dur = reduced() ? 120 : 420;
      v.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur, easing: 'ease-in', fill: 'forwards' }).onfinish = () => {
        try { swap && swap(); } catch (e) { console.error(e); }
        v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur * 1.6, delay: 60, easing: 'ease-out', fill: 'forwards' }).onfinish = () => { v.remove(); resolve(); };
      };
    });
  }
  function flipAll(cards, o) { o = o || {}; cards.forEach((c, i) => setTimeout(() => { c.flip ? c.flip(true) : c.classList.remove('flipped'); try { Audio.play('flip', { vol: .7 }); } catch (e) {} }, (o.stagger || 0) * i + (o.delay || 0))); }
  /* ================================================================== SCENE
     Layered night: sky gradient, stars + twinkles + shooting stars, moon, far ridges,
     the academy on its flat-topped mountain with a tablecloth of cloud, lit windows, the Old
     Bell Tower's sealed glow, sky lanterns rising (some behind, some in front), mist bands,
     foreground crags and fireflies. Static layers are cached; one canvas, budgeted. */
  const MOODS = {
    night: { tint: 0, top: '#04051a', mid: '#141546', low: '#3a2c66', hor: '#7a4566', glow: '#ff9e5a', glowA: .26, moon: '#f6eed6', moonA: 1, win: 1, lan: 1, mist: '#c4bdea', mistA: .12, star: 1, bell: '#a77bff', bellA: .22 },
    calm: { tint: 0, top: '#05071d', mid: '#16174a', low: '#3a2d68', hor: '#7a4766', glow: '#ffab64', glowA: .26, moon: '#f6eed6', moonA: 1, win: 1, lan: .85, mist: '#c3bce8', mistA: .14, star: .95, bell: '#a77bff', bellA: .18 },
    dusk: { tint: 0.16, top: '#101848', mid: '#33296b', low: '#8a4766', hor: '#f08a5a', glow: '#ffb46a', glowA: .45, moon: '#fff2dc', moonA: .75, win: .85, lan: 1, mist: '#f0c8d0', mistA: .13, star: .45, bell: '#a77bff', bellA: .12 },
    tense: { tint: 0.22, top: '#030310', mid: '#0e0c2c', low: '#25183c', hor: '#43203f', glow: '#c0603a', glowA: .18, moon: '#e8e0cc', moonA: .85, win: .7, lan: .5, mist: '#9a90c0', mistA: .17, star: .7, bell: '#b36dff', bellA: .45 },
    gloam: { tint: 0.42, top: '#040108', mid: '#170622', low: '#33104a', hor: '#5a2470', glow: '#b36dff', glowA: .32, moon: '#c9a8ff', moonA: .5, win: .35, lan: .3, mist: '#8a5ab0', mistA: .26, star: .35, bell: '#c7ff7a', bellA: .8 },
    finale: { tint: 0.3, top: '#06020e', mid: '#1c0a2e', low: '#4a1a4a', hor: '#a0442e', glow: '#ff7a3a', glowA: .4, moon: '#ffd8b0', moonA: .8, win: .6, lan: .7, mist: '#c08ab0', mistA: .2, star: .6, bell: '#b36dff', bellA: .7 },
    dawn: { tint: 0.22, top: '#1b2458', mid: '#5a4c8e', low: '#d98a86', hor: '#ffd49a', glow: '#ffe2a6', glowA: .55, moon: '#ffffff', moonA: .3, win: .5, lan: 1.2, mist: '#ffe6dc', mistA: .16, star: .2, bell: '#ffcf7a', bellA: .2 }
  };
  const scene = (() => {
    let cv = null, ctx = null, W = 0, H = 0, dpr = 1, raf = 0, paused = false, quality = 'auto', low = false, built = false;
    const Lc = {}, G = {};
    let mA = MOODS.night, mB = MOODS.night, mT0 = 0, mDur = 1, moodName = 'night';
    let cA = 0, cB = 0, cT0 = 0, cDur = 1;
    let lans = [], mists = [], motes = [], twk = [], shoot = null, nextShoot = 0, lastT = 0, ftAcc = 0, ftN = 0, frameSkip = 0;
    const BD = { urls: null, url: null, img: null, ok: false };
    function pickBackdrop() {
      const u = BD.urls || { portrait: IMAGES['backdrop/portrait'], landscape: IMAGES['backdrop/landscape'] };
      const want = (H >= W ? u.portrait || u.landscape : u.landscape || u.portrait) || null;
      if (want === BD.url) return; BD.url = want; BD.ok = false; BD.img = null; if (!want) return;
      const im = new Image(); im.decoding = 'async'; im.onload = () => { if (BD.url === want) { BD.img = im; BD.ok = true; schedule(); } }; im.onerror = () => { if (BD.url === want) BD.ok = false; }; im.src = want;
    }
    function drawBackdrop(m, cam) {
      const im = BD.img, iw = im.naturalWidth, ih = im.naturalHeight, sc = Math.max(W / iw, H * 1.1 / ih), dw = iw * sc, dh = ih * sc;
      ctx.drawImage(im, (W - dw) / 2, (H - dh) + cam * (dh - H), dw, dh);
      if (m.tint > .01) { const tg = ctx.createLinearGradient(0, 0, 0, H); tg.addColorStop(0, m.top); tg.addColorStop(.6, m.low); tg.addColorStop(1, m.hor); ctx.globalAlpha = m.tint; ctx.fillStyle = tg; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    }
    function drawMotes(dt, oy) {
      for (const p of motes) { p.ph += dt * p.sp; p.vx += (R() - .5) * 12 * dt; p.vy += (R() - .5) * 12 * dt; p.vx *= .98; p.vy *= .98; p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10; if (p.y < G.hy) p.vy += 4 * dt; if (p.y > H) p.vy -= 4 * dt;
        const a = Math.pow(Math.max(0, Math.sin(p.ph)), 3); if (a < .03) continue; ctx.globalAlpha = a * .9; ctx.drawImage(SPR.dot, p.x - 4, p.y - 4 + oy, 8, 8); }
    }
    const R = Math.random;
    const mk = (w, hh) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * dpr)); c.height = Math.max(1, Math.round(hh * dpr)); const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return [c, g]; };
    let SPR = {};
    function sprites() {
      SPR = {};
      { const [c, g] = mk(64, 64); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,140,.9)'); r.addColorStop(.25, 'rgba(255,170,80,.35)'); r.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); SPR.halo = c; }
      { const [c, g] = mk(20, 28); const lg = g.createLinearGradient(0, 0, 20, 0); lg.addColorStop(0, '#d0642a'); lg.addColorStop(.5, '#ffe2a0'); lg.addColorStop(1, '#c4561f'); g.fillStyle = lg;
        g.beginPath(); g.moveTo(3, 4); g.quadraticCurveTo(10, 1, 17, 4); g.lineTo(19, 20); g.quadraticCurveTo(10, 26, 1, 20); g.closePath(); g.fill();
        g.fillStyle = 'rgba(255,250,230,.85)'; g.beginPath(); g.ellipse(10, 20, 4, 3, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(60,20,10,.55)'; g.fillRect(4, 3, 12, 2); SPR.lantern = c; }
      { const [c, g] = mk(256, 96); const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(.5, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.setTransform(dpr, 0, 0, dpr * .375, 0, 0); g.fillStyle = r; g.fillRect(0, 0, 256, 256); SPR.mist = c; }
      { const [c, g] = mk(16, 16); const r = g.createRadialGradient(8, 8, 0, 8, 8, 8); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,240,200,.6)'); r.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = r; g.fillRect(0, 0, 16, 16); SPR.dot = c; }
      { const [c, g] = mk(32, 32); const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,230,160,1)'); r.addColorStop(.35, 'rgba(255,190,90,.5)'); r.addColorStop(1, 'rgba(255,170,70,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); SPR.win = c; }
    }
    function build() {
      if (!cv) return; W = Math.max(1, innerWidth); H = Math.max(1, innerHeight);
      dpr = low ? 1 : Math.min(window.devicePixelRatio || 1, 1.75);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const portrait = H >= W * 1.1;
      G.hy = Math.round(H * (portrait ? .8 : .8)); G.cx = W / 2;
      G.u = portrait ? Math.min(W / 106, H / 150) : Math.min(W / 160, H / 128);
      sprites(); buildStars(); buildFar(); buildFront(); buildFg(); seed(); pickBackdrop();
      built = true;
    }
    function buildStars() {
      const hh = H * 1.25, [c, g] = mk(W, hh), r = rng(7), n = Math.min(520, Math.round(W * hh / 1100));
      const a = -.55, bx = W * .5, by = hh * .42;
      const band = g.createRadialGradient(0, 0, 0, 0, 0, 1); band.addColorStop(0, 'rgba(190,170,255,.10)'); band.addColorStop(1, 'rgba(190,170,255,0)');
      g.save(); g.translate(bx, by); g.rotate(a); g.scale(W * 1.1, H * .16); g.fillStyle = band; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore();
      for (let i = 0; i < 700; i++) { const t = (r() - .5) * 2.4, off = (r() + r() + r() - 1.5) * H * .09; const x = bx + Math.cos(a) * t * W + Math.cos(a + Math.PI / 2) * off, y = by + Math.sin(a) * t * W + Math.sin(a + Math.PI / 2) * off; g.fillStyle = `rgba(220,215,255,${f2(.08 + r() * .22)})`; g.fillRect(x, y, .8, .8); }
      G.stars = [];
      for (let i = 0; i < n; i++) { const x = r() * W, y = r() * hh * .92, s = Math.pow(r(), 3) * 1.5 + .35, tint = r(); g.fillStyle = tint < .15 ? `rgba(255,220,170,${f2(.4 + r() * .6)})` : tint < .3 ? `rgba(180,200,255,${f2(.4 + r() * .6)})` : `rgba(255,255,255,${f2(.3 + r() * .7)})`; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); if (s > 1.1) G.stars.push([x, y, s]); }
      Lc.stars = c; Lc.starsH = hh;
      twk = []; const rr = rng(11); for (let i = 0; i < Math.min(40, G.stars.length); i++) { const s = G.stars[Math.floor(rr() * G.stars.length)]; twk.push({ x: s[0], y: s[1], s: s[2] * 4 + 3, sp: .6 + rr() * 1.8, ph: rr() * TAU }); }
      for (let i = 0; i < 26; i++) twk.push({ x: rr() * W, y: rr() * hh * .7, s: 3 + rr() * 4, sp: .4 + rr() * 1.4, ph: rr() * TAU });
    }
    function ridge(g, y0, amp, seed, col, rough) {
      const r = rng(seed); g.fillStyle = col; g.beginPath(); g.moveTo(-10, H + 10); let y = y0;
      for (let x = -10; x <= W + 20; x += 10) { y += (r() - .5) * amp * rough; y = y * .9 + (y0 + Math.sin(x / W * Math.PI * (2 + seed % 3) + seed) * amp) * .1; g.lineTo(x, y); }
      g.lineTo(W + 20, H + 10); g.closePath(); g.fill();
    }
    function buildFar() {
      const [c, g] = mk(W, H), u = G.u, hy = G.hy, cx = G.cx;
      /* the valley walls: ridges that rise toward the edges and sink into the mist at the centre */
      const wall = (A, col, seed, lift) => { const r = rng(seed); g.fillStyle = col; g.beginPath(); g.moveTo(-10, H + 10); let n = 0;
        for (let x = -10; x <= W + 10; x += 8) { const t = Math.abs(x - cx) / (W / 2); n = n * .8 + (r() - .5) * 2.2; g.lineTo(x, hy - lift * u - A * u * Math.pow(t, 1.25) - n * u * .6); }
        g.lineTo(W + 10, H + 10); g.closePath(); g.fill(); };
      wall(58, '#1e1c4e', 3, 6); wall(40, '#17163f', 8, 2);
      /* two distant rock needles with a lit window each (aerial perspective) */
      const r = rng(21);
      for (const [fx, top] of [[cx - 60 * u, 30], [cx + 66 * u, 24]]) { g.fillStyle = '#1e1c4e'; g.beginPath(); g.moveTo(fx - 7 * u, hy + 4 * u); g.lineTo(fx - 2.2 * u, hy - top * u); g.lineTo(fx + 2.4 * u, hy - (top - 1) * u); g.lineTo(fx + 6 * u, hy + 4 * u); g.fill();
        g.fillRect(fx - 1.4 * u, hy - (top + 7) * u, 2.8 * u, 7 * u); g.beginPath(); g.arc(fx, hy - (top + 7) * u, 1.6 * u, Math.PI, 0); g.fill();
        g.fillStyle = 'rgba(255,200,120,.7)'; g.fillRect(fx - .4 * u, hy - (top + 5) * u, Math.max(1, .8 * u), Math.max(1.2, 1.4 * u)); void r; }
      Lc.far = c;
    }
    function buildFront() {
      const [c, g] = mk(W, H), u = G.u, hy = G.hy, cx = G.cx, X = x => cx + x * u, Y = y => hy - y * u, r = rng(5);
      /* ---- the crown of rock: five pinnacles rising out of the mist */
      const PIN = [{ x: -48, wb: 9, wt: 4.2, top: 14 }, { x: -29, wb: 12, wt: 6, top: 24 }, { x: -4, wb: 16, wt: 8.8, top: 36 }, { x: 22, wb: 12.5, wt: 7.2, top: 28 }, { x: 44, wb: 10, wt: 4.6, top: 18 }];
      const rock = new Path2D();
      rock.moveTo(X(-66), Y(-40)); for (let x = -66; x <= 66; x += 3) rock.lineTo(X(x), Y(3 + Math.sin(x * .7) * 1.2 + r() * 2.4 - Math.pow(Math.abs(x) / 66, 2) * 8)); rock.lineTo(X(66), Y(-40)); rock.closePath();
      for (const P of PIN) {
        const p = new Path2D(); p.moveTo(X(P.x - P.wb), Y(-30));
        for (let y = -30; y < P.top; y += 3) { const k = (y + 30) / (P.top + 30); p.lineTo(X(P.x - lerp(P.wb, P.wt, Math.pow(k, .8)) + (r() - .5) * 1.6), Y(y)); }
        p.lineTo(X(P.x - P.wt), Y(P.top)); p.lineTo(X(P.x - P.wt * .3), Y(P.top + .6)); p.lineTo(X(P.x + P.wt * .4), Y(P.top + .3)); p.lineTo(X(P.x + P.wt), Y(P.top));
        for (let y = P.top - 3; y > -30; y -= 3) { const k = (y + 30) / (P.top + 30); p.lineTo(X(P.x + lerp(P.wb, P.wt, Math.pow(k, .8)) + (r() - .5) * 1.6), Y(y)); }
        p.lineTo(X(P.x + P.wb), Y(-30)); p.closePath(); rock.addPath(p);
      }
      /* ---- buildings: towers crowned with glowing lantern rooms (no spires), domes, a bell tower */
      const shapes = [], wins = [], cupolas = [];
      const add = fn => shapes.push(fn);
      function tower(x, base, w, hgt, cap) {
        const top = base + hgt;
        add(p => { p.moveTo(X(x - w / 2), Y(base - 2)); p.lineTo(X(x - w / 2 + .2), Y(top)); p.lineTo(X(x + w / 2 - .2), Y(top)); p.lineTo(X(x + w / 2), Y(base - 2)); p.closePath(); p.rect(X(x - w / 2 - .5), Y(top + .9), (w + 1) * u, .9 * u); });
        if (cap === 'lantern') { const lw = w * .72, lh = Math.max(3.4, w * .62); add(p => { p.rect(X(x - lw / 2), Y(top + .9 + lh), lw * u, lh * u); p.rect(X(x - lw / 2 - .6), Y(top + 1.6 + lh), (lw + 1.2) * u, .7 * u); const dy0 = top + 1.6 + lh; p.moveTo(X(x - lw / 2 - .3), Y(dy0)); p.bezierCurveTo(X(x - lw / 2), Y(dy0 + lw * .7), X(x + lw / 2), Y(dy0 + lw * .7), X(x + lw / 2 + .3), Y(dy0)); p.closePath(); p.rect(X(x) - Math.max(.5, .12 * u), Y(dy0 + lw * .55 + 3), Math.max(1, .24 * u), 3 * u); p.moveTo(X(x) + .7 * u, Y(dy0 + lw * .55 + 3)); p.arc(X(x), Y(dy0 + lw * .55 + 3), .7 * u, 0, TAU); }); cupolas.push([x, top + .9, lw, lh]); }
        if (cap === 'dome') add(p => { const b = w / 2 + .4; p.moveTo(X(x - b), Y(top + .9)); p.bezierCurveTo(X(x - b), Y(top + .9 + b * 1.25), X(x + b), Y(top + .9 + b * 1.25), X(x + b), Y(top + .9)); p.closePath(); p.rect(X(x - .7), Y(top + b * .95 + 3), 1.4 * u, 2.4 * u); });
        if (cap === 'eaves') add(p => { p.moveTo(X(x - w / 2 - 2), Y(top + .9)); p.quadraticCurveTo(X(x - w / 2), Y(top + 1.6), X(x), Y(top + 5.5)); p.quadraticCurveTo(X(x + w / 2), Y(top + 1.6), X(x + w / 2 + 2), Y(top + .9)); p.closePath(); });
        const rows = Math.max(1, Math.floor((hgt - 3) / 5.5));
        for (let k = 0; k < rows; k++) { const yy = base + 2.5 + k * 5.5; if (yy + 2.4 > top - .5) break; const cols = w > 7 ? 2 : 1; for (let j = 0; j < cols; j++) wins.push([cols === 1 ? x : x + (j ? 1 : -1) * w * .2, yy, w > 6 ? 1.1 : .85, 2.1]); }
        return top;
      }
      tower(-48, 14, 4.6, 13, 'lantern');
      add(p => p.rect(X(-36), Y(30), 8 * u, 7 * u)); add(p => { p.moveTo(X(-36.8), Y(30)); p.lineTo(X(-32), Y(33.5)); p.lineTo(X(-27.2), Y(30)); p.closePath(); }); wins.push([-34, 25, .9, 2], [-30, 25, .9, 2]);
      tower(-27, 24, 6.5, 22, 'lantern');
      /* bell tower and the hall around it */
      add(p => { p.rect(X(-13), Y(45), 7 * u, 10 * u); p.moveTo(X(-13.8), Y(45)); p.lineTo(X(-9.5), Y(48.5)); p.lineTo(X(-5.2), Y(45)); p.closePath(); p.rect(X(-1), Y(47), 6.5 * u, 12 * u); p.moveTo(X(-1.8), Y(47)); p.lineTo(X(2.25), Y(50.5)); p.lineTo(X(6.3), Y(47)); p.closePath(); });
      wins.push([-11, 39, 1.1, 3.4, 'tall'], [-8, 39, 1.1, 3.4, 'tall'], [.6, 40, 1.1, 3.6, 'tall'], [3.8, 40, 1.1, 3.6, 'tall']);
      const bt = tower(-4, 36, 7.6, 30, null);
      add(p => { p.rect(X(-8.4), Y(bt + 8), 8.8 * u, 8 * u); p.rect(X(-9.2), Y(bt + 8.9), 10.4 * u, .9 * u); const b = 5; p.moveTo(X(-4 - b), Y(bt + 8.9)); p.bezierCurveTo(X(-4 - b), Y(bt + 8.9 + b * 1.4), X(-4 + b), Y(bt + 8.9 + b * 1.4), X(-4 + b), Y(bt + 8.9)); p.closePath(); p.rect(X(-4) - Math.max(.6, .15 * u), Y(bt + 8.9 + b * 1.05 + 5), Math.max(1.2, .3 * u), 5 * u); });
      G.bell = [X(-4), Y(bt + 4)]; G.belfry = [bt + .9, bt + 7.4]; G.clock = [X(-4), Y(bt - 5), 2.2 * u];
      tower(20, 28, 10, 7, 'dome');
      add(p => { const a = -.7, ox = X(22.5), oy = Y(39), cs = Math.cos(a), sn = Math.sin(a), pt = (x, y) => [ox + x * cs - y * sn, oy + x * sn + y * cs]; const q = [pt(0, -.9 * u), pt(8 * u, -.6 * u), pt(8 * u, .6 * u), pt(0, .9 * u)]; p.moveTo(q[0][0], q[0][1]); q.slice(1).forEach(v => p.lineTo(v[0], v[1])); p.closePath(); });
      tower(26.5, 28, 4.4, 17, 'lantern');
      tower(44, 18, 5.4, 24, 'lantern');
      tower(38.8, 18, 4, 7, 'eaves');
      /* bridges with arches between the pinnacles */
      const BR = [[-43.8, -35, 15], [-20.5, -12.6, 31], [4.8, 14.8, 31.5], [29.2, 39.4, 21.5]]; G.bridges = BR;
      for (const [xl, xr, y] of BR) add(p => { const d = Math.min(6, (xr - xl) * .45), m = (xl + xr) / 2; p.moveTo(X(xl), Y(y + .6)); p.lineTo(X(xr), Y(y + .6)); p.lineTo(X(xr), Y(y - d)); p.quadraticCurveTo(X(m), Y(y - 4 + d), X(xl), Y(y - d)); p.closePath(); for (let x = xl; x <= xr; x += 1.6) p.rect(X(x), Y(y + 1.6), Math.max(1, .25 * u), 1 * u); p.rect(X(xl), Y(y + 1.7), (xr - xl) * u, Math.max(1, .2 * u)); });
      /* paint: rock, rim light, silhouettes */
      const path = new Path2D(); shapes.forEach(fn => { const p = new Path2D(); fn(p); path.addPath(p); });
      g.save(); g.fillStyle = 'rgba(170,165,230,.42)'; g.translate(1.3, -1); g.fill(rock); g.restore();
      const rg = g.createLinearGradient(0, Y(40), 0, hy + 10 * u); rg.addColorStop(0, '#151332'); rg.addColorStop(1, '#0a0918'); g.fillStyle = rg; g.fill(rock);
      g.save(); g.clip(rock); const r2 = rng(9); g.lineWidth = Math.max(1, .25 * u);
      for (let i = 0; i < 70; i++) { const x = X((r2() - .5) * 130), y0 = Y(r2() * 40 - 4); g.strokeStyle = `rgba(140,130,210,${f2(.05 + r2() * .08)})`; g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (r2() - .3) * 3 * u, y0 + (2 + r2() * 6) * u); g.stroke(); }
      for (let i = 0; i < 18; i++) { const x = X((r2() - .5) * 120), y = Y(r2() * 34); g.fillStyle = 'rgba(160,150,230,.07)'; g.fillRect(x, y, (2 + r2() * 5) * u, Math.max(1, .35 * u)); }
      g.restore();
      g.fillStyle = 'rgba(170,165,230,.5)'; g.save(); g.translate(1.2, -1.2); g.fill(path); g.restore();
      g.fillStyle = 'rgba(255,170,110,.14)'; g.save(); g.translate(-1, 0); g.fill(path); g.restore();
      const bg = g.createLinearGradient(0, Y(90), 0, Y(10)); bg.addColorStop(0, '#100e2a'); bg.addColorStop(1, '#0a0919'); g.fillStyle = bg; g.fill(path);
      /* clock and the open belfry */
      g.fillStyle = 'rgba(255,230,180,.85)'; g.beginPath(); g.arc(G.clock[0], G.clock[1], G.clock[2], 0, TAU); g.fill(); g.strokeStyle = '#2a1d10'; g.lineWidth = Math.max(1, .22 * u); g.beginPath(); g.moveTo(G.clock[0], G.clock[1]); g.lineTo(G.clock[0], G.clock[1] - G.clock[2] * .7); g.moveTo(G.clock[0], G.clock[1]); g.lineTo(G.clock[0] + G.clock[2] * .5, G.clock[1] + G.clock[2] * .2); g.stroke();
      g.fillStyle = '#05040c'; for (const ox of [-2.1, 2.1]) { g.beginPath(); g.moveTo(X(-4 + ox - 1.4), Y(G.belfry[0] + .4)); g.lineTo(X(-4 + ox - 1.4), Y(G.belfry[1] - 1.4)); g.arc(X(-4 + ox), Y(G.belfry[1] - 1.4), 1.4 * u, Math.PI, 0); g.lineTo(X(-4 + ox + 1.4), Y(G.belfry[0] + .4)); g.closePath(); g.fill(); }
      g.fillStyle = '#1a1530'; g.beginPath(); g.moveTo(X(-5.2), Y(G.belfry[0] + 1.2)); g.quadraticCurveTo(X(-4), Y(G.belfry[0] + 5), X(-2.8), Y(G.belfry[0] + 1.2)); g.fill();
      /* stairways threaded up the rock faces */
      G.stairs = [];
      for (const [x0, y0, y1, dir0, span] of [[-6, -2, 34, 1, 8], [24, -2, 26, -1, 6], [-29, -2, 22, 1, 6], [44, -2, 16, -1, 4]]) { const pts = []; let x = x0, y = y0, dir = dir0; while (y < y1) { pts.push([X(x), Y(y)]); x += dir * span * .5; y += 3.1; if (Math.abs(x - x0) >= span * .5) dir *= -1; } G.stairs.push(pts); g.strokeStyle = 'rgba(255,190,110,.12)'; g.lineWidth = Math.max(1, .28 * u); g.beginPath(); pts.forEach((pp, i) => i ? g.lineTo(pp[0], pp[1]) : g.moveTo(pp[0], pp[1])); g.stroke(); }
      /* the valley drowned in mist: a soft sea that swallows the rock's feet */
      const ms = g.createLinearGradient(0, Y(10), 0, H); ms.addColorStop(0, 'rgba(150,140,215,0)'); ms.addColorStop(.14, 'rgba(176,168,236,.42)'); ms.addColorStop(.3, 'rgba(128,118,200,.72)'); ms.addColorStop(.62, 'rgba(70,62,138,.9)'); ms.addColorStop(1, 'rgba(30,27,66,.97)'); g.fillStyle = ms; g.fillRect(0, Y(10), W, H - Y(10));
      const r3 = rng(17);
      for (let i = 0; i < 60; i++) { const x = r3() * W, y = Y(-2 + r3() * 9) + (i > 40 ? r3() * (H - hy) * .6 : 0), rr = (3 + r3() * 6) * u; const cg = g.createRadialGradient(x, y - rr * .3, 0, x, y, rr); cg.addColorStop(0, 'rgba(222,216,252,.36)'); cg.addColorStop(1, 'rgba(160,150,220,0)'); g.fillStyle = cg; g.beginPath(); g.ellipse(x, y, rr * 2, rr * .7, 0, 0, TAU); g.fill(); }
      Lc.front = c;
      /* ---- light: windows, lantern rooms, garlands of lanterns, stair lamps */
      const [wc, wg] = mk(W, H); const r4 = rng(23); G.flick = [];
      const glow = (x, y, s, a) => { wg.globalCompositeOperation = 'lighter'; wg.globalAlpha = a; wg.drawImage(SPR.win, x - s / 2, y - s / 2, s, s); wg.globalAlpha = 1; wg.globalCompositeOperation = 'source-over'; };
      for (const [x, y, ww, wh, kind] of wins) {
        const lit = kind === 'tall' ? r4() < .92 : r4() < .6, px = X(x - ww / 2), py = Y(y + wh), pw = ww * u, ph = wh * u;
        if (lit) { glow(px + pw / 2, py + ph / 2, Math.max(pw, ph) * 2.4, .5); wg.fillStyle = r4() < .2 ? '#ffe9b8' : '#ffbe62'; if (r4() < .12) G.flick.push([px + pw / 2, py + ph / 2, Math.max(pw, ph) * 2.4, r4() * TAU]); } else wg.fillStyle = 'rgba(40,36,80,.6)';
        wg.beginPath(); wg.moveTo(px, py + ph); wg.lineTo(px, py + pw / 2); wg.arc(px + pw / 2, py + pw / 2, pw / 2, Math.PI, 0); wg.lineTo(px + pw, py + ph); wg.closePath(); wg.fill();
      }
      for (const [x, base, lw, lh] of cupolas) {
        const px = X(x - lw / 2) + 1, py = Y(base + lh), pw = lw * u - 2, ph = lh * u;
        glow(X(x), py + ph / 2, lw * u * 4, .85);
        const lg = wg.createLinearGradient(0, py, 0, py + ph); lg.addColorStop(0, '#fff2c8'); lg.addColorStop(1, '#ffb04a'); wg.fillStyle = lg; wg.fillRect(px, py, pw, ph);
        wg.fillStyle = 'rgba(30,20,10,.55)'; for (let k = 1; k < 3; k++) wg.fillRect(px + pw * k / 3 - .5, py, Math.max(1, .18 * u), ph);
        G.flick.push([X(x), py + ph / 2, lw * u * 3, r4() * TAU]);
      }
      /* garlands strung between the towers: hundreds of little lanterns */
      const tops = cupolas.map(([x, base, lw, lh]) => [x, base + lh * .2]);
      const GAR = [[tops[0], [-31, 30]], [[-24, 44], [-8.5, 52]], [[0.5, 54], [20, 37]], [[28.6, 40], [44, 40]], [[-48, 20], [-30, 26]], [[-60, 8], [-22, 22]], [[18, 26], [62, 6]], [[-40, 30], [-4, 60]], [[-4, 62], [26.5, 46]]];
      const warm = ['#ffd27a', '#ffb347', '#ffe9b8', '#ff9e5a', '#fff2cf'];
      G.garland = [];
      for (const [[x1, y1], [x2, y2]] of GAR) {
        const span = Math.abs(x2 - x1), sag = Math.min(9, span * .18 + 2), n = Math.max(6, Math.round(span / 1.5));
        wg.strokeStyle = 'rgba(40,30,30,.55)'; wg.lineWidth = Math.max(.6, .12 * u); wg.beginPath();
        for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(x1, x2, t), y = lerp(y1, y2, t) - sag * 4 * t * (1 - t); i ? wg.lineTo(X(x), Y(y)) : wg.moveTo(X(x), Y(y)); } wg.stroke();
        for (let i = 1; i < n; i++) { const t = i / n, x = lerp(x1, x2, t), y = lerp(y1, y2, t) - sag * 4 * t * (1 - t) - .5; const col = warm[(i + n) % warm.length]; glow(X(x), Y(y), 2.6 * u, .6); wg.fillStyle = col; wg.beginPath(); wg.arc(X(x), Y(y), Math.max(.9, .38 * u), 0, TAU); wg.fill(); if (r4() < .18) G.garland.push([X(x), Y(y), r4() * TAU]); }
      }
      for (const [xl, xr, y] of G.bridges) for (let x = xl + .8; x < xr; x += 2.2) { glow(X(x), Y(y + 2.2), 2.4 * u, .55); wg.fillStyle = '#ffd890'; wg.beginPath(); wg.arc(X(x), Y(y + 2.2), Math.max(.8, .3 * u), 0, TAU); wg.fill(); }
      for (const pts of G.stairs) for (const [x, y] of pts) { glow(x, y, 3.6 * u, .7); wg.fillStyle = '#ffd890'; wg.fillRect(x - .3 * u, y - .3 * u, Math.max(1, .6 * u), Math.max(1, .6 * u)); }
      Lc.win = wc;
    }
    function buildFg() {
      const [c, g] = mk(W, H), r = rng(31), u = G.u;
      const base = H * (W > H ? .97 : .955);
      g.fillStyle = '#05040b';
      g.beginPath(); g.moveTo(-10, H + 5); g.lineTo(-10, base - 30 * u * .45); let x = -10;
      while (x < W * .32) { x += 6 + r() * 10; g.lineTo(x, base - (1 - x / (W * .32)) * 26 * u * .5 - r() * 6); }
      g.lineTo(W * .36, H + 5); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(W + 10, H + 5); g.lineTo(W + 10, base - 24 * u * .45); x = W + 10;
      while (x > W * .74) { x -= 6 + r() * 10; g.lineTo(x, base - (x - W * .74) / (W * .26) * 20 * u * .5 - r() * 5); }
      g.lineTo(W * .7, H + 5); g.closePath(); g.fill();
      const tree = (x0, y0, s, dir) => { g.strokeStyle = '#05040b'; g.lineCap = 'round';
        const br = (x, y, ang, len, w, d) => { if (d > 6 || len < 2) return; const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x2) / 2 + (r() - .5) * len * .3, (y + y2) / 2, x2, y2); g.stroke(); const n = 2 + (r() < .4 ? 1 : 0); for (let i = 0; i < n; i++) br(x2, y2, ang + (r() - .5) * 1.3 + dir * .12, len * (.62 + r() * .18), w * .62, d + 1); };
        br(x0, y0, -Math.PI / 2 + dir * .35, 15 * s, 4.2 * s, 0); };
      tree(W * .07, base - 10 * u * .45, u * .55, 1);
      const lx = W * .9, ly = base - 14 * u * .45; G.lamp = [lx, ly - 15 * u * .45];
      g.fillStyle = '#05040b'; g.fillRect(lx - 1, ly - 15 * u * .45, 2, 15 * u * .45); g.fillRect(lx - 3 * u * .45, ly - 17.5 * u * .45, 6 * u * .45, 3 * u * .45);
      g.fillStyle = 'rgba(255,210,140,.95)'; g.fillRect(lx - 1.8 * u * .45, ly - 15 * u * .45 - 2.6 * u * .45, 3.6 * u * .45, 2.4 * u * .45);
      Lc.fg = c;
    }
    function seed() {
      const u = G.u, nL = low ? 9 : 18; lans = [];
      for (let i = 0; i < nL; i++) lans.push(newLan(true));
      mists = []; const nm = low ? 3 : 5;
      for (let i = 0; i < nm; i++) mists.push({ band: 0, x: R() * W, y: G.hy - (2 + R() * 6) * u, w: W * (.7 + R() * .5), h: H * (.07 + R() * .05), v: (R() < .5 ? -1 : 1) * (3 + R() * 6), a: .7 + R() * .3 });
      for (let i = 0; i < nm; i++) mists.push({ band: 1, x: R() * W, y: H * (.9 + R() * .08), w: W * (.9 + R() * .6), h: H * (.12 + R() * .08), v: (R() < .5 ? -1 : 1) * (5 + R() * 8), a: .8 + R() * .4 });
      motes = []; for (let i = 0; i < (low ? 6 : 14); i++) motes.push({ x: R() * W, y: G.hy + R() * (H - G.hy), vx: (R() - .5) * 8, vy: (R() - .5) * 6, ph: R() * TAU, sp: .8 + R() * 1.6 });
    }
    function newLan(initial, color) {
      const u = G.u, z = .25 + R() * .75;
      return { x: G.cx + (R() - .5) * 90 * u, y: initial ? G.hy - R() * (G.hy * .95) : G.hy - (R() * 10) * u, z, v: (5 + z * 13) * (H / 900) * (reduced() ? .5 : 1), ph: R() * TAU, sw: 4 + R() * 10, s: (.6 + z * 1.1) * Math.max(1, u / 3.6), born: performance.now(), tint: color || null };
    }
    function moodAt(now) {
      const k = clamp((now - mT0) / mDur, 0, 1), e = easeInOut(k); if (k >= 1) return mB;
      const o = {}; for (const key in mB) { const a = mA[key], b = mB[key]; o[key] = typeof b === 'number' ? lerp(a, b, e) : mix(a, b, e); } return o;
    }
    let cost = 0;
    function frame(now) {
      raf = 0; if (paused || !built) return; const tc = performance.now(); try { frameInner(now); } finally { cost = cost * .95 + (performance.now() - tc) * .05; }
    }
    function frameInner(now) {
      const dt = Math.min(.05, (now - (lastT || now)) / 1000); lastT = now;
      if (low && (frameSkip ^= 1)) { schedule(); return; }
      if (quality === 'auto' && !low) { ftAcc += dt; ftN++; if (ftN >= 120) { if (ftAcc / ftN > .027) { low = true; build(); } ftAcc = 0; ftN = 0; } }
      const m = moodAt(now), t = now / 1000;
      const ck = clamp((now - cT0) / cDur, 0, 1), cam = lerp(cA, cB, easeInOut(ck));
      const dy = f => cam * H * f;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (BD.ok) {
        drawBackdrop(m, cam); drawMist(0, m, dt, dy(.6)); drawLans(false, m, dt, now, dy); drawLans(true, m, dt, now, dy); drawMist(1, m, dt, dy(.85));
        ctx.globalCompositeOperation = 'lighter'; drawMotes(dt, dy(.85)); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; schedule(); return;
      }
      const sk = ctx.createLinearGradient(0, 0, 0, G.hy + dy(.6)); sk.addColorStop(0, m.top); sk.addColorStop(.5, m.mid); sk.addColorStop(.85, m.low); sk.addColorStop(1, m.hor);
      ctx.fillStyle = sk; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = m.star; ctx.drawImage(Lc.stars, 0, 0, Lc.stars.width, Lc.stars.height, 0, -H * .18 + dy(.25), W, Lc.starsH);
      ctx.globalCompositeOperation = 'lighter';
      for (const s of twk) { const a = Math.pow(Math.max(0, Math.sin(t * s.sp + s.ph)), 4) * .9 * m.star; if (a < .03) continue; ctx.globalAlpha = a; ctx.drawImage(SPR.dot, s.x - s.s / 2, s.y - H * .18 + dy(.25) - s.s / 2, s.s, s.s); }
      if (!reduced() && !low) { if (!shoot && t > nextShoot) { shoot = { x: W * (.1 + R() * .6), y: H * (.05 + R() * .2), vx: 380 + R() * 200, vy: 140 + R() * 80, life: 0 }; nextShoot = t + 9 + R() * 14; }
        if (shoot) { shoot.life += dt; const k = shoot.life / .9; if (k >= 1) shoot = null; else { const x = shoot.x + shoot.vx * shoot.life, y = shoot.y + shoot.vy * shoot.life; const gr = ctx.createLinearGradient(x, y, x - shoot.vx * .18, y - shoot.vy * .18); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); ctx.globalAlpha = Math.sin(k * Math.PI) * m.star; ctx.strokeStyle = gr; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - shoot.vx * .18, y - shoot.vy * .18); ctx.stroke(); } } }
      ctx.globalCompositeOperation = 'source-over';
      /* moon */
      const mr = Math.min(W, H) * (W > H ? .055 : .072), mx = W * .82, my = H * .1 + dy(.05);
      ctx.globalAlpha = m.moonA;
      const hg = ctx.createRadialGradient(mx, my, mr * .8, mx, my, mr * 5); hg.addColorStop(0, rgb(hex(m.moon), .28)); hg.addColorStop(.4, rgb(hex(m.moon), .07)); hg.addColorStop(1, rgb(hex(m.moon), 0)); ctx.fillStyle = hg; ctx.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
      const md = ctx.createRadialGradient(mx - mr * .3, my - mr * .3, mr * .1, mx, my, mr); md.addColorStop(0, '#fffdf4'); md.addColorStop(.7, m.moon); md.addColorStop(1, mix(m.moon, '#8a7aa8', .35)); ctx.fillStyle = md; ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
      [[-.3, -.2, .3], [.25, .1, .26], [-.05, .4, .2], [.38, -.35, .14], [-.48, .25, .12]].forEach(([a, b, c]) => { const x = mx + a * mr, y = my + b * mr, rg = ctx.createRadialGradient(x, y, 0, x, y, c * mr); rg.addColorStop(0, 'rgba(140,128,170,.16)'); rg.addColorStop(1, 'rgba(140,128,170,0)'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, c * mr, 0, TAU); ctx.fill(); });
      ctx.globalAlpha = 1;
      /* horizon glow */
      const gy = G.hy + dy(.6), hgl = ctx.createRadialGradient(G.cx, gy, 0, G.cx, gy, Math.max(W, H) * .55); hgl.addColorStop(0, rgb(hex(m.glow), m.glowA)); hgl.addColorStop(.5, rgb(hex(m.glow), m.glowA * .3)); hgl.addColorStop(1, rgb(hex(m.glow), 0)); ctx.fillStyle = hgl; ctx.fillRect(0, 0, W, H);
      ctx.drawImage(Lc.far, 0, dy(.4), W, H);
      drawMist(0, m, dt, dy(.6));
      drawLans(false, m, dt, now, dy);
      ctx.drawImage(Lc.front, 0, dy(.6), W, H);
      ctx.globalAlpha = clamp(m.win * (.93 + .07 * Math.sin(t * 1.7)), 0, 1); ctx.drawImage(Lc.win, 0, dy(.6), W, H);
      ctx.globalCompositeOperation = 'lighter';
      for (const f of G.flick) { const a = (.5 + .5 * Math.sin(t * 2.3 + f[3]) * Math.sin(t * 5.1 + f[3] * 2)) * m.win * .8; ctx.globalAlpha = clamp(a, 0, 1); ctx.drawImage(SPR.win, f[0] - f[2] / 2, f[1] - f[2] / 2 + dy(.6), f[2], f[2]); }
      for (const f of G.garland || []) { const a = Math.pow(Math.max(0, Math.sin(t * 1.9 + f[2] * 3)), 6) * m.win; if (a < .05) continue; ctx.globalAlpha = a; const gs = G.u * 3.2; ctx.drawImage(SPR.win, f[0] - gs / 2, f[1] + dy(.6) - gs / 2, gs, gs); }
      const bs = G.u * 9; ctx.globalAlpha = clamp(m.bellA * (.75 + .25 * Math.sin(t * 1.3)), 0, 1); const bgr = ctx.createRadialGradient(G.bell[0], G.bell[1] + dy(.6), 0, G.bell[0], G.bell[1] + dy(.6), bs); bgr.addColorStop(0, rgb(hex(m.bell), .9)); bgr.addColorStop(1, rgb(hex(m.bell), 0)); ctx.fillStyle = bgr; ctx.fillRect(G.bell[0] - bs, G.bell[1] + dy(.6) - bs, bs * 2, bs * 2);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      drawLans(true, m, dt, now, dy);
      drawMist(1, m, dt, dy(.85));
      ctx.drawImage(Lc.fg, 0, dy(.85), W, H);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
      if (G.lamp) { const ls = G.u * 7; ctx.globalAlpha = .8 + .2 * Math.sin(t * 3.1) * Math.sin(t * 1.7); ctx.drawImage(SPR.halo, G.lamp[0] - ls, G.lamp[1] + dy(.85) - ls, ls * 2, ls * 2); }
      drawMotes(dt, dy(.85));
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      schedule();
    }
    function drawMist(band, m, dt, oy) {
      ctx.save();
      for (const p of mists) { if (p.band !== band) continue; p.x += p.v * dt; if (p.x - p.w / 2 > W) p.x = -p.w / 2; if (p.x + p.w / 2 < 0) p.x = W + p.w / 2;
        ctx.globalAlpha = clamp(m.mistA * p.a * (band ? 2.2 : 1.6), 0, 1); ctx.drawImage(SPR.mist, p.x - p.w / 2, p.y - p.h / 2 + oy, p.w, p.h); }
      ctx.restore();
    }
    function drawLans(front, m, dt, now, dy) {
      ctx.save();
      for (let i = 0; i < lans.length; i++) {
        const L = lans[i]; if ((L.z >= .55) !== front) continue;
        L.y -= L.v * dt; L.ph += dt * .8;
        if (L.y < -40) { if (L.extra) { lans.splice(i, 1); i--; continue; } Object.assign(L, newLan(false)); }
        const age = (now - L.born) / 1000, fin = clamp(age / 2, 0, 1), fout = clamp((L.y + 20) / (H * .12), 0, 1);
        const a = clamp(m.lan, 0, 1.2) * fin * fout * (.78 + L.z * .22); if (a < .02) continue;
        const x = L.x + Math.sin(L.ph) * L.sw, y = L.y + dy(.3 + L.z * .5), s = L.s * 11;
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * .8; ctx.drawImage(SPR.halo, x - s * 1.6, y - s * 1.4, s * 3.2, s * 3.2);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = clamp(a, 0, 1); ctx.drawImage(SPR.lantern, x - s * .36, y - s * .5, s * .72, s);
      }
      ctx.restore();
    }
    function schedule() { if (!raf && !paused) raf = requestAnimationFrame(frame); }
    let rt = 0;
    return {
      init(canvas) {
        cv = canvas; if (!cv) return; ctx = cv.getContext('2d', { alpha: false }); build(); schedule();
        window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { build(); schedule(); }, 160); });
        document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else { lastT = 0; schedule(); } });
      },
      mood(name, ms) { const target = MOODS[name]; if (!target || name === moodName) return; const now = performance.now(); mA = moodAt(now); mB = target; mT0 = now; mDur = reduced() ? 1 : (ms == null ? 1800 : ms); moodName = name; },
      get moodName() { return moodName; },
      camera(y, ms) { const now = performance.now(), ck = clamp((now - cT0) / cDur, 0, 1); cA = lerp(cA, cB, easeInOut(ck)); cB = clamp(y, -.2, 1.2); cT0 = now; cDur = reduced() ? 1 : (ms == null ? 2200 : ms); },
      release(n, color) { if (!built) return; for (let i = 0; i < (n || 8); i++) { const L = newLan(false, color); L.extra = true; L.y = G.hy - R() * 6 * G.u; L.z = .6 + R() * .4; L.v *= 1.8; lans.push(L); } },
      backdrop(urls) { BD.urls = urls == null ? null : (typeof urls === 'string' ? { portrait: urls, landscape: urls } : urls); BD.url = undefined; if (built) pickBackdrop(); },
      refreshBackdrop() { BD.url = undefined; if (built) pickBackdrop(); },
      quality(q) { quality = q; const wasLow = low; low = q === 'low'; if (low !== wasLow) { build(); schedule(); } },
      pause(p) { paused = !!p; if (!paused) { lastT = 0; schedule(); } },
      get low() { return low; },
      _debug: () => ({ costMs: +cost.toFixed(2), lans: lans.map(l => [Math.round(l.x), Math.round(l.y), +l.z.toFixed(2), +l.s.toFixed(2)]).slice(0, 6), n: lans.length, W, H, dpr, low, u: G.u, hy: G.hy })
    };
  })();

  /* ================================================================== INIT */
  function texturesCSS() {
    const enc = s => 'url("data:image/svg+xml,' + encodeURIComponent(s) + '")';
    const r = rng(42);
    let fib = ''; for (let i = 0; i < 26; i++) { const x = r() * 180, y = r() * 180, a = r() * Math.PI, l = 6 + r() * 18; fib += `<path d='M${f2(x)} ${f2(y)}l${f2(Math.cos(a) * l)} ${f2(Math.sin(a) * l)}' stroke='%23704a1a' stroke-opacity='${f2(.06 + r() * .1)}' stroke-width='.6'/>`; }
    const paper = `<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .42  0 0 0 0 .3  0 0 0 0 .12  0 0 0 .2 0'/></filter><rect width='180' height='180' filter='url(%23n)'/>${fib}</svg>`.replace(/%23/g, '#');
    const edge = (vert) => { let d = vert ? 'M7 0' : 'M0 7'; const n = 28; for (let i = 0; i <= n; i++) { const t = i / n * 140, j = (i === 0 || i === n) ? 2 : f2(.4 + r() * 3.4); d += vert ? `L${j} ${f2(t)}` : `L${f2(t)} ${j}`; } d += vert ? 'L7 140Z' : 'L140 7Z'; return d; };
    const top = edge(false), left = edge(true);
    const st = document.documentElement.style;
    st.setProperty('--mc-paper', enc(paper));
    st.setProperty('--mc-deckle-t', enc(`<svg xmlns='http://www.w3.org/2000/svg' width='140' height='7' preserveAspectRatio='none'><path d='${top}'/></svg>`));
    st.setProperty('--mc-deckle-b', enc(`<svg xmlns='http://www.w3.org/2000/svg' width='140' height='7' preserveAspectRatio='none'><path transform='matrix(1 0 0 -1 0 7)' d='${top}'/></svg>`));
    st.setProperty('--mc-deckle-l', enc(`<svg xmlns='http://www.w3.org/2000/svg' width='7' height='140' preserveAspectRatio='none'><path d='${left}'/></svg>`));
    st.setProperty('--mc-deckle-r', enc(`<svg xmlns='http://www.w3.org/2000/svg' width='7' height='140' preserveAspectRatio='none'><path transform='matrix(-1 0 0 1 7 0)' d='${left}'/></svg>`));
  }
  const ready = new Promise(resolve => {
    const done = () => resolve(); setTimeout(done, 3000);
    const go = () => { try { Promise.all([document.fonts.load('800 40px Fraunces'), document.fonts.load('italic 500 20px Fraunces'), document.fonts.load('400 16px "Alegreya Sans"'), document.fonts.load('800 16px "Alegreya Sans"')]).then(done, done); } catch (e) { done(); } };
    const start = () => { const link = document.querySelector('link[href*="fonts.googleapis"]'); if (!link || link.sheet) go(); else { link.addEventListener('load', go); link.addEventListener('error', done); } };
    if (typeof document === 'undefined') return done();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  });
  /* Dusk creeps into the frame edges in the villain's colour (about 5% darker per Dusk). */
  function dusk(level, color) {
    const v = document.getElementById('mc-vignette'); if (!v) return; const k = clamp((level || 0) / 15, 0, 1), c = hex(color || '#2a0f3a');
    v.style.background = `radial-gradient(120% 75% at 50% 38%,transparent ${Math.round(40 - k * 22)}%,${rgb(c, .25 + k * .35)} ${Math.round(80 - k * 18)}%,rgba(4,3,12,${f2(.85 + k * .1)}) 100%)`;
  }
  let inited = false;
  function init() {
    if (inited) return; inited = true;
    try { texturesCSS(); } catch (e) { console.error('textures', e); }
    try { if (Store.get('calm', false)) document.documentElement.classList.add('calm'); } catch (e) {}
    try { scene.init(document.getElementById('mc-scene')); } catch (e) { console.error('scene', e); }
  }

  const api = {
    init, ready, reducedMotion: reduced, PLAYER_COLORS, playerColor, HOUSES, setHouses, AVATARS, HATS, hatSVG, MOODS, artFor, CONTENT_ART, dusk,
    scene, logo, icon, orn, corners, motif, motifKey, MOTIFS: MOTIF_KEYS, crest, crestSVG, avatar, avatarSVG, seal, sealSVG,
    vars, card, cardBack, CARD_TYPES, setImages: setImagesPublic, imageFor, preload, IMAGES, lantern, dice, die, tumble, timerRing, fx, transition, countUp, flipAll, hash, rng, mix, shade
  };
  return api;



})());
