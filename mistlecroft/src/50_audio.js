/* ==========================================================================
   MISTLECROFT — Audio (UI builder). Everything is synthesized with Web Audio.

   API
   Audio.init()                    read saved settings (boot calls it)
   Audio.unlock()                  call from the first user gesture (creates/resumes the context)
   Audio.play(name, {vol, pitch})  one-shot SFX. names:
        flip deal shake land whoosh cast chime success fail glow gong page whisper ooh aah
        tap toggle join leave error reveal surge fizzle tick heartbeat point seal drumroll
        in the game: ignite beam hit parry miss count sting door bonk bubble brew plop gild crunch hatch kazoo
        spark hex call (the creature: pass kind: 'quillsquid'…) · the ending: toll shatter fanfare
   Audio.music(on)                 start/stop the evening soundtrack (true/false)
   Audio.intensity(n)              0 ambient · 1 evening · 2 challenge · 3 finale (crossfades layers)
   Audio.duck(amount=.6, ms=1400)  dip the music under a big moment
   Audio.settings()                → {mute, music, sfx}
   Audio.set({mute, music, sfx})   persist and apply (music/sfx are 0..1)
   Audio.muted                     boolean
   The soundtrack is original: a slow 4/4 modal piece (D dorian with a lydian lift) for warm pad,
   low drone, glass bells, harp arpeggios, a music-box line, heartbeat drum and tremolo strings.
   ========================================================================== */
(function () {
  'use strict';
  let ac = null, master, comp, sfxBus, musBus, duckG, verb, verbIn, noiseBuf = null, unlocked = false;
  let S = { mute: false, music: .55, sfx: .9 };
  const layers = {}; let level = 1, musicOn = false, schedId = 0, nextBar = 0, bar = 0, wantMusic = true;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const R = Math.random;

  function load() { const s = Store.get('audio', null); if (s && typeof s === 'object') S = Object.assign(S, s); }
  function save() { Store.set('audio', S); }
  function ctx() {
    if (ac) return ac;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    try { ac = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ac = new AC(); } catch (e2) { return null; } }
    master = ac.createGain(); master.gain.value = S.mute ? 0 : 1;
    comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .2;
    master.connect(comp); comp.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.gain.value = S.sfx; sfxBus.connect(master);
    musBus = ac.createGain(); musBus.gain.value = S.music * .55; duckG = ac.createGain(); duckG.gain.value = 1; musBus.connect(duckG); duckG.connect(master);
    verb = ac.createConvolver(); verb.buffer = impulse(3.2, 2.6); verbIn = ac.createGain(); verbIn.gain.value = 1; verbIn.connect(verb); const vo = ac.createGain(); vo.gain.value = .42; verb.connect(vo); vo.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
    ['pad', 'drone', 'bells', 'harp', 'box', 'pulse', 'drum', 'trem'].forEach(k => { const g = ac.createGain(); g.gain.value = 0; g.connect(musBus); const s = ac.createGain(); s.gain.value = k === 'pulse' || k === 'drum' ? .12 : .5; g.connect(s); s.connect(verbIn); layers[k] = g; });
    document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend().catch(() => {}); else if (unlocked) ac.resume().catch(() => {}); });
    return ac;
  }
  function impulse(sec, decay) {
    const len = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) { const t = i / len; d[i] = (R() * 2 - 1) * Math.pow(1 - t, decay) * (i < 90 ? i / 90 : 1); } }
    return b;
  }
  /* ---------------------------------------------------------------- building blocks */
  function out(vol, rev, dest) { const g = ac.createGain(); g.gain.value = vol; g.connect(dest || sfxBus); if (rev) { const s = ac.createGain(); s.gain.value = rev; g.connect(s); s.connect(verbIn); } return g; }
  function env(g, t, a, peak, d, sus, rel) { const p = g.gain; p.cancelScheduledValues(t); p.setValueAtTime(0.0001, t); p.linearRampToValueAtTime(peak, t + a); if (sus == null) p.exponentialRampToValueAtTime(0.0001, t + a + d); else { p.setTargetAtTime(sus * peak, t + a, d / 3); p.setTargetAtTime(0.0001, t + a + d, rel / 4); } }
  function osc(type, f, t, dur, dest, o) {
    o = o || {}; const s = ac.createOscillator(), g = ac.createGain(); s.type = type; s.frequency.setValueAtTime(f, t);
    if (o.to) s.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + (o.glide || dur));
    if (o.detune) s.detune.value = o.detune;
    if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; l.connect(lg); lg.connect(s.frequency); l.start(t); l.stop(t + dur + .1); }
    s.connect(g); g.connect(dest); env(g, t, o.a || .005, o.v == null ? 1 : o.v, dur, o.sus, o.rel || .2); s.start(t); s.stop(t + dur + (o.rel || .2) + .1); return s;
  }
  function noise(t, dur, dest, o) {
    o = o || {}; const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; let node = s;
    if (o.bp || o.lp || o.hp) { const f = ac.createBiquadFilter(); f.type = o.bp ? 'bandpass' : o.lp ? 'lowpass' : 'highpass'; f.frequency.setValueAtTime(o.bp || o.lp || o.hp, t); f.Q.value = o.q || 1; if (o.sweep) for (const [dt, fv] of o.sweep) f.frequency.exponentialRampToValueAtTime(fv, t + dt); node.connect(f); node = f; }
    const g = ac.createGain(); node.connect(g); g.connect(dest); env(g, t, o.a || .003, o.v == null ? 1 : o.v, dur, o.sus, o.rel || .1);
    s.start(t, R() * 1.5); s.stop(t + dur + (o.rel || .1) + .2); return g;
  }
  function bell(f, t, vol, dest, decay) { const parts = [[1, 1], [2.756, .5], [5.404, .25], [8.933, .12]]; parts.forEach(([m, a], i) => osc('sine', f * m, t, (decay || 2.2) / (1 + i * .8), dest, { v: vol * a, a: .002 })); }
  function pluck(f, t, vol, dest, bright) {
    const s = ac.createOscillator(), f1 = ac.createBiquadFilter(), g = ac.createGain(); s.type = 'triangle'; s.frequency.value = f;
    const s2 = ac.createOscillator(); s2.type = 'sine'; s2.frequency.value = f * 2; const g2 = ac.createGain(); g2.gain.value = .3; s2.connect(g2); g2.connect(f1);
    f1.type = 'lowpass'; f1.frequency.setValueAtTime(bright || 3200, t); f1.frequency.exponentialRampToValueAtTime(500, t + .6); s.connect(f1); f1.connect(g); g.connect(dest);
    env(g, t, .004, vol, 1.4); s.start(t); s.stop(t + 1.6); s2.start(t); s2.stop(t + 1.6);
  }
  /* ---------------------------------------------------------------- SFX */
  const SFX = {
    tap(t, o) { const d = out(.35 * o.vol); osc('sine', 1300 * o.pitch, t, .06, d, { to: 900 * o.pitch, v: .6 }); noise(t, .02, d, { hp: 3000, v: .15 }); },
    toggle(t, o) { const d = out(.3 * o.vol); osc('triangle', 660 * o.pitch, t, .05, d, { v: .5 }); osc('triangle', 990 * o.pitch, t + .05, .08, d, { v: .5 }); },
    flip(t, o) { const d = out(.7 * o.vol, .08); noise(t, .12, d, { bp: 1800 * o.pitch, q: 1.2, sweep: [[.1, 5200 * o.pitch]], v: .7 }); noise(t + .1, .03, d, { hp: 2500, v: .6 }); osc('sine', 220, t + .1, .05, d, { to: 140, v: .3 }); },
    deal(t, o) { const d = out(.6 * o.vol, .05); noise(t, .18, d, { lp: 3200, q: .7, sweep: [[.18, 700]], v: .8 }); osc('sine', 150, t + .15, .07, d, { to: 90, v: .4 }); },
    page(t, o) { const d = out(.55 * o.vol, .1); const g = noise(t, .42, d, { bp: 2400, q: .6, sweep: [[.4, 1200]], v: .5, a: .04 }); for (let i = 0; i < 9; i++) g.gain.setValueAtTime(.2 + R() * .5, t + .04 + i * .04); noise(t + .36, .05, d, { hp: 2000, v: .4 }); },
    shake(t, o) { const d = out(.55 * o.vol, .06); for (let i = 0; i < 16; i++) { const tt = t + i * .042 + R() * .025; noise(tt, .018, d, { bp: 1800 + R() * 2400, q: 3, v: .5 + R() * .5 }); if (i % 3 === 0) osc('sine', 700 + R() * 600, tt, .03, d, { v: .25 }); } },
    land(t, o) { const d = out(.85 * o.vol, .06); noise(t, .012, d, { hp: 2400, v: .9 }); osc('sine', 210 * o.pitch, t, .09, d, { to: 120 * o.pitch, v: .9 }); osc('triangle', 920 * o.pitch, t, .05, d, { v: .25 }); },
    whoosh(t, o) { const d = out(.6 * o.vol, .3); noise(t, .75, d, { bp: 320, q: 1.6, sweep: [[.35, 3200 * o.pitch], [.75, 600]], v: .9, a: .25, sus: .2, rel: .3 }); },
    cast(t, o) { SFX.whoosh(t, o); const d = out(.28 * o.vol, .7); [0, 4, 7, 11, 14].forEach((s, i) => osc('sine', mtof(81 + s) * o.pitch, t + .18 + i * .045, .9, d, { v: .35, vib: [6, 6] })); bell(mtof(93) * o.pitch, t + .4, .15, d, 1.6); },
    chime(t, o) { const d = out(.5 * o.vol, .55); bell(mtof(84) * o.pitch, t, .5, d, 2.4); },
    point(t, o) { const d = out(.4 * o.vol, .4); bell(mtof(88) * o.pitch, t, .4, d, 1.2); bell(mtof(95) * o.pitch, t + .07, .25, d, 1.2); },
    success(t, o) { const d = out(.45 * o.vol, .55); [0, 4, 7, 9, 14].forEach((s, i) => { bell(mtof(74 + s) * o.pitch, t + i * .085, .38, d, 1.8); }); osc('triangle', mtof(50) * o.pitch, t, .8, d, { v: .3, a: .02 }); },
    fail(t, o) { const d = out(.5 * o.vol, .25); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.connect(d); osc('triangle', mtof(67), t, .28, f, { to: mtof(66), v: .7 }); osc('triangle', mtof(62), t + .26, .7, f, { to: mtof(58), glide: .7, v: .7, vib: [5, 8] }); },
    glow(t, o) { const d = out(.32 * o.vol, .5); osc('sine', 600 * o.pitch, t, .5, d, { to: 1250 * o.pitch, v: .4, a: .05, vib: [9, 14] }); bell(mtof(96) * o.pitch, t + .25, .12, d, 1); },
    gong(t, o) { const d = out(.75 * o.vol, .8); const f0 = 98 * o.pitch; [[1, 1, 5], [1.48, .6, 4], [2.12, .45, 3.4], [2.9, .3, 2.6], [3.62, .2, 2], [4.27, .15, 1.6]].forEach(([m, a, dc]) => osc('sine', f0 * m * 1.02, t, dc, d, { to: f0 * m, glide: .4, v: a * .6, a: .01 })); noise(t, .25, d, { lp: 900, v: .5 }); duck(.7, 2600); },
    whisper(t, o) { const d = out(.5 * o.vol, .7); for (let i = 0; i < 3; i++) { const tt = t + i * .32 + R() * .08; noise(tt, .28, d, { bp: 2600 + R() * 1400, q: 2.2, sweep: [[.28, 1800 + R() * 900]], v: .45, a: .09 }); noise(tt, .3, d, { bp: 5200, q: 3, v: .2, a: .1 }); } },
    ooh(t, o) { crowd(t, o, [[320, 800], [380, 940]], 1); },
    aah(t, o) { crowd(t, o, [[700, 1150], [780, 1250]], 1.2); },
    join(t, o) { const d = out(.4 * o.vol, .5); bell(mtof(79) * o.pitch, t, .4, d, 1.6); bell(mtof(86) * o.pitch, t + .14, .35, d, 1.8); },
    leave(t, o) { const d = out(.35 * o.vol, .5); bell(mtof(84) * o.pitch, t, .35, d, 1.4); bell(mtof(77) * o.pitch, t + .14, .3, d, 1.6); },
    error(t, o) { const d = out(.35 * o.vol); osc('square', 140, t, .09, d, { v: .25 }); osc('square', 120, t + .12, .14, d, { v: .25 }); },
    reveal(t, o) { SFX.whoosh(t, { vol: o.vol * .7, pitch: 1.2 }); const d = out(.45 * o.vol, .6); [0, 7, 12, 16].forEach((s, i) => bell(mtof(76 + s) * o.pitch, t + .32 + i * .03, .3, d, 2)); },
    surge(t, o) { const d = out(.4 * o.vol, .6); [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => osc('sine', mtof(79 + s) * o.pitch, t + i * .035, .6, d, { v: .3, vib: [7, 10] })); noise(t, .6, d, { hp: 6000, v: .15, a: .1 }); },
    fizzle(t, o) { const d = out(.5 * o.vol, .2); for (let i = 0; i < 12; i++) noise(t + i * .03 + R() * .02, .02, d, { bp: 900 + R() * 2600, q: 4, v: .5 * (1 - i / 12) }); osc('sawtooth', 420, t, .5, (() => { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1200; f.connect(d); return f; })(), { to: 90, v: .2 }); },
    tick(t, o) { const d = out(.3 * o.vol); osc('sine', 1800 * o.pitch, t, .025, d, { v: .5 }); noise(t, .01, d, { bp: 3000, v: .3 }); },
    heartbeat(t, o) { const d = out(.7 * o.vol); [0, .22].forEach((dt, i) => { osc('sine', 62, t + dt, .18, d, { to: 44, v: i ? .6 : .9 }); noise(t + dt, .06, d, { lp: 180, v: .5 }); }); },
    seal(t, o) { const d = out(.6 * o.vol, .15); osc('sine', 160, t, .12, d, { to: 70, v: .9 }); noise(t, .04, d, { lp: 1200, v: .6 }); noise(t + .03, .25, d, { bp: 3500, q: .8, v: .12, a: .05 }); },
    /* ---- the Long Bell and the ending (43_finale.js) */
    toll(t, o) { const d = out(.8 * o.vol, .9); const f0 = 65.4 * o.pitch; [[1, 1, 6], [2, .7, 5], [2.4, .5, 4.2], [3, .34, 3.4], [4.2, .2, 2.6], [5.4, .12, 2]].forEach(([m, a, dc]) => osc('sine', f0 * m, t, dc, d, { v: a * .6, a: .004 })); noise(t, .05, d, { bp: 900, q: .8, v: .5 }); osc('sine', f0 * 2.01, t, 5, d, { v: .12, vib: [1.3, 2] }); },
    shatter(t, o) { const d = out(.7 * o.vol, .7); SFX.gong(t, { vol: o.vol * .8, pitch: .8 }); for (let i = 0; i < 26; i++) { const tt = t + .12 + i * .045 + R() * .05; bell((1400 + R() * 3800) * o.pitch, tt, .28 * (1 - i / 34), d, .5 + R() * .9); if (i % 2) noise(tt, .03, d, { hp: 3800, v: .35 }); } noise(t + .1, 1.6, d, { hp: 5200, v: .16, a: .02 }); },
    fanfare(t, o) { const d = out(.5 * o.vol, .6); [[0, 62], [.16, 66], [.32, 69], [.5, 74], [.5, 66], [.86, 74], [.86, 78], [.86, 69]].forEach(([x, m]) => { osc('triangle', mtof(m) * o.pitch, t + x, x > .8 ? 1.5 : .32, d, { v: .34, a: .015 }); bell(mtof(m + 12) * o.pitch, t + x, .2, d, x > .8 ? 2.2 : 1); }); osc('sine', mtof(38) * o.pitch, t + .86, 1.6, d, { v: .4, a: .03 }); },
    drumroll(t, o) { const d = out(.4 * o.vol, .2); const n = 26; for (let i = 0; i < n; i++) { const k = i / n; noise(t + i * .05, .04, d, { bp: 220 + k * 120, q: .9, v: .3 + k * .6 }); } },
    /* ---- the table (in-game) */
    drum(t, o) { const d = out(.85 * o.vol, .35); osc('sine', 92 * o.pitch, t, .5, d, { to: 46 * o.pitch, v: 1 }); noise(t, .09, d, { lp: 420, v: .55 }); },
    ignite(t, o) { const d = out(.42 * o.vol, .5); noise(t, .5, d, { bp: 700, q: .8, sweep: [[.18, 2600], [.5, 900]], v: .6, a: .05 }); osc('sine', 392 * o.pitch, t + .06, 1.3, d, { v: .5, a: .04, vib: [5, 3] }); bell(784 * o.pitch, t + .1, .3, d, 2.2); },
    beam(t, o) { const d = out(.42 * o.vol, .45); osc('sawtooth', 300 * o.pitch, t, .26, (() => { const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(4200, t + .22); f.Q.value = 1.4; f.connect(d); return f; })(), { to: 1500 * o.pitch, v: .8, a: .02 }); noise(t, .28, d, { bp: 1500, q: 1.2, sweep: [[.24, 5200]], v: .5, a: .04 }); },
    hit(t, o) { const d = out(.7 * o.vol, .35); osc('sine', 150, t, .22, d, { to: 60, v: 1 }); noise(t, .16, d, { bp: 1800, q: .7, sweep: [[.16, 500]], v: .8 }); [0, 7].forEach(s => bell(mtof(72 + s) * o.pitch, t + .02, .25, d, 1)); },
    parry(t, o) { const d = out(.45 * o.vol, .7); [1, 1.19, 1.5].forEach((m, i) => bell(1180 * m * o.pitch, t + i * .012, .34, d, 1.5)); noise(t, .05, d, { hp: 4200, v: .5 }); osc('sine', 330, t, .3, d, { to: 420, v: .3 }); },
    miss(t, o) { const d = out(.4 * o.vol, .4); noise(t, .6, d, { bp: 1400, q: 1.4, sweep: [[.5, 380]], v: .6, a: .08 }); },
    count(t, o) { const d = out(.26 * o.vol, .2); bell(mtof(91) * o.pitch, t, .4, d, .5); },
    sting(t, o) { const d = out(.5 * o.vol, .9); [38, 45, 50, 56].forEach((m, i) => osc(i % 2 ? 'triangle' : 'sawtooth', mtof(m) * o.pitch, t + i * .05, 2.2, (() => { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(1500, t + .9); f.frequency.linearRampToValueAtTime(240, t + 2.6); f.connect(d); return f; })(), { v: .26, a: .35, vib: [4, 2] })); noise(t, 2, d, { bp: 480, q: 3, sweep: [[1.8, 1400]], v: .16, a: .5 }); },
    door(t, o) { const d = out(.55 * o.vol, .45); for (let i = 0; i < 7; i++) osc('sawtooth', (170 + i * 14 + R() * 24) * o.pitch, t + i * .07, .06, (() => { const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900 + i * 160; f.Q.value = 6; f.connect(d); return f; })(), { v: .5, a: .01 }); osc('sine', 88, t, .16, d, { to: 55, v: .9 }); noise(t + .1, .6, d, { bp: 900, q: .7, sweep: [[.6, 2600]], v: .2, a: .3 }); },
    bonk(t, o) { const d = out(.6 * o.vol, .15); osc('sine', 330 * o.pitch, t, .16, d, { to: 160 * o.pitch, v: 1 }); osc('triangle', 720 * o.pitch, t, .07, d, { to: 420, v: .5 }); [0, .16, .32].forEach((x, i) => bell(1500 + i * 260, t + .18 + x, .12, d, .5)); },
    bubble(t, o) { const d = out(.4 * o.vol, .2); for (let i = 0; i < 9; i++) { const f = 260 + R() * 520; osc('sine', f, t + i * .07 + R() * .03, .07, d, { to: f * 1.9, v: .5 }); } },
    brew(t, o) { SFX.bubble(t, o); SFX.bubble(t + .45, o); const d = out(.4 * o.vol, .6); osc('sine', 130, t, 1.2, d, { to: 520, v: .3, a: .2 }); [0, 5, 9, 12].forEach((s, i) => bell(mtof(76 + s), t + 1.05 + i * .06, .32, d, 1.8)); },
    plop(t, o) { const d = out(.5 * o.vol, .15); osc('sine', 420 * o.pitch, t, .1, d, { to: 900 * o.pitch, v: .8 }); noise(t + .02, .06, d, { bp: 900, v: .3 }); },
    gild(t, o) { const d = out(.34 * o.vol, .7); for (let i = 0; i < 14; i++) bell(mtof(84 + [0, 2, 4, 7, 9, 12, 14][i % 7] + (i > 6 ? 5 : 0)), t + i * .055, .2, d, 1.1); noise(t, 1, d, { hp: 5200, v: .14, a: .4 }); },
    crunch(t, o) { const d = out(.5 * o.vol, .1); for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) noise(t + i * .17 + k * .022, .02, d, { bp: 700 + R() * 1500, q: 2, v: .8 - k * .15 }); },
    hatch(t, o) { const d = out(.6 * o.vol, .3); [0, .28, .5, .62, .7].forEach((x, i) => { noise(t + x, .05, d, { bp: 2200 + i * 300, q: 2.5, v: .7 }); osc('triangle', 900 - i * 60, t + x, .03, d, { v: .4 }); }); SFX.success(t + .85, { vol: o.vol, pitch: 1.12 }); },
    kazoo(t, o) { const d = out(.3 * o.vol, .12); const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 1.6; f.connect(d); [[0, 392], [.2, 370], [.4, 349]].forEach(([x, fr]) => osc('sawtooth', fr, t + x, .17, f, { v: .8, a: .02, vib: [28, 14] })); osc('sawtooth', 330, t + .6, .8, f, { to: 120, glide: .8, v: .8, vib: [22, 16] }); },
    spark(t, o) { const d = out(.32 * o.vol, .3); noise(t, .06, d, { hp: 4500, v: .6 }); osc('square', 1900 * o.pitch, t, .05, d, { to: 700, v: .12 }); bell(2100 * o.pitch, t + .02, .22, d, .5); },
    hex(t, o) { const d = out(.45 * o.vol, .5); osc('sawtooth', 220, t, .7, (() => { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.connect(d); return f; })(), { to: 98, v: .5, vib: [11, 18] }); [0, 1, 6].forEach((s, i) => osc('sine', mtof(63 + s), t + i * .05, .8, d, { v: .25, vib: [7, 9] })); },
    call(t, o) { /* the creature: o.kind = species */ const d = out(.45 * o.vol, .5), k = o.kind;
      if (k === 'lanterntoad') [0, .24].forEach(x => osc('sawtooth', 120, t + x, .17, (() => { const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 4; f.connect(d); return f; })(), { to: 175, v: 1, vib: [32, 30] }));
      else if (k === 'puddlewisp') [0, .09, .17, .28, .36].forEach((x, i) => osc('sine', 900 + (i % 3) * 220, t + x, .09, d, { to: 1400 + i * 90, v: .5 }));
      else if (k === 'thunderlark') { [0, .1, .2, .34].forEach((x, i) => osc('sine', 2100 + i * 240, t + x, .1, d, { to: 2900 - i * 120, v: .4 })); noise(t + .4, .7, d, { lp: 240, v: .6, a: .1 }); }
      else if (k === 'mosshorn') osc('triangle', 330, t, .9, d, { to: 440, glide: .3, v: .6, a: .08, vib: [6, 7] });
      else if (k === 'quillsquid') [0, .16, .3].forEach(x => { noise(t + x, .1, d, { bp: 700, q: 5, sweep: [[.1, 1600]], v: .7 }); osc('sine', 500, t + x, .1, d, { to: 260, v: .4 }); });
      else { osc('sawtooth', 160, t, .5, (() => { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; f.connect(d); return f; })(), { to: 105, v: .8, vib: [16, 14] }); noise(t + .55, .18, d, { hp: 2400, v: .6 }); } }
  };
  function crowd(t, o, formants, spread) {
    const d = out(.45 * o.vol, .6), n = 7;
    for (let i = 0; i < n; i++) {
      const tt = t + R() * .14 * spread, dur = 1 + R() * .5, f0 = (i % 2 ? 190 : 125) * (1 + (R() - .5) * .25) * o.pitch;
      const s = ac.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f0 * .92, tt); s.frequency.linearRampToValueAtTime(f0 * 1.12, tt + dur * .45); s.frequency.linearRampToValueAtTime(f0 * .86, tt + dur);
      const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 4.5 + R() * 2; lg.gain.value = f0 * .015; l.connect(lg); lg.connect(s.frequency);
      const g = ac.createGain(); env(g, tt, .25, .18, dur * .6, .6, .4);
      const [fa, fb] = formants[i % formants.length];
      const b1 = ac.createBiquadFilter(); b1.type = 'bandpass'; b1.frequency.value = fa; b1.Q.value = 6; const b2 = ac.createBiquadFilter(); b2.type = 'bandpass'; b2.frequency.value = fb; b2.Q.value = 8; const g2 = ac.createGain(); g2.gain.value = .5;
      s.connect(b1); s.connect(b2); b2.connect(g2); b1.connect(g); g2.connect(g); g.connect(d);
      s.start(tt); s.stop(tt + dur + .6); l.start(tt); l.stop(tt + dur + .6);
    }
    noise(t, 1.1, d, { bp: 900, q: .5, v: .06, a: .3 });
  }
  function play(name, o) {
    if (S.mute || !unlocked) return; const c = ctx(); if (!c || !SFX[name]) return; if (c.state !== 'running') return;
    o = Object.assign({ vol: 1, pitch: 1 }, o || {}); o.vol = clamp(o.vol, 0, 2);
    try { SFX[name](c.currentTime + .01, o); } catch (e) { console.warn('sfx ' + name, e); }
  }
  function duck(amount, ms) { if (!ac) return; const t = ac.currentTime, a = amount == null ? .6 : amount, d = (ms || 1400) / 1000; duckG.gain.cancelScheduledValues(t); duckG.gain.setTargetAtTime(1 - a, t, .05); duckG.gain.setTargetAtTime(1, t + d * .5, d / 3); }

  /* ---------------------------------------------------------------- the soundtrack
     8-bar loop, 66 bpm. Chords as midi notes [bass, ...voicing]; scale = melody notes for the bar. */
  const BPM = 66, BEAT = 60 / BPM, BAR = BEAT * 4;
  const D = [50, 52, 53, 55, 57, 59, 60], BbL = [46, 48, 50, 52, 53, 55, 57], Gd = [55, 57, 58, 60, 62, 64, 65], Ahm = [57, 58, 61, 62, 64, 65, 67];
  const SONG = [
    { b: 38, v: [50, 53, 57, 64], s: D }, { b: 34, v: [50, 53, 57, 64], s: BbL }, { b: 41, v: [48, 53, 57, 64, 67], s: D }, { b: 40, v: [48, 55, 60, 62], s: D },
    { b: 43, v: [50, 53, 57, 58, 62], s: Gd }, { b: 34, v: [50, 53, 57, 60], s: BbL }, { b: 33, v: [50, 52, 57, 62], s: Ahm }, { b: 33, v: [49, 52, 57, 61, 64], s: Ahm }
  ];
  const RHY = [[1.5, .5, 1, 1], [1, 1, 2], [.5, .5, .5, .5, 2], [2, 1, 1], [3, 1], [1, .5, .5, 2], [-2, 1, 1], [-1, 1, 1, 1]];
  const LEVELS = { 0: { pad: .55, drone: .5, bells: .5 }, 1: { pad: .5, drone: .45, bells: .4, harp: .45, box: .35 }, 2: { pad: .42, drone: .5, bells: .25, harp: .5, box: .25, pulse: .5, drum: .55 }, 3: { pad: .5, drone: .55, bells: .3, harp: .55, box: .3, pulse: .6, drum: .75, trem: .4 } };
  let melDeg = 4;
  function scheduleBar(t, i) {
    const C = SONG[i % SONG.length], lv = LEVELS[level] || LEVELS[1], fast = level >= 3;
    if (lv.pad) C.v.forEach((m, k) => { [-7, 7].forEach(dt => { const s = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); s.type = k % 2 ? 'triangle' : 'sawtooth'; s.frequency.value = mtof(m); s.detune.value = dt + (R() - .5) * 4;
      f.type = 'lowpass'; f.frequency.setValueAtTime(level >= 3 ? 1500 : 820, t); f.frequency.linearRampToValueAtTime(level >= 3 ? 2200 : 1150, t + BAR * .6); f.frequency.linearRampToValueAtTime(level >= 3 ? 1500 : 760, t + BAR * 1.2); f.Q.value = .7;
      s.connect(f); f.connect(g); g.connect(layers.pad); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.045, t + BAR * .35); g.gain.setValueAtTime(.045, t + BAR * .9); g.gain.linearRampToValueAtTime(.0001, t + BAR * 1.35); s.start(t); s.stop(t + BAR * 1.4); }); });
    if (lv.drone) { osc('sine', mtof(C.b), t, BAR * 1.05, layers.drone, { v: .32, a: .6, sus: .9, rel: 1.2 }); osc('triangle', mtof(C.b + 12), t, BAR * 1.05, layers.drone, { v: .08, a: .8, sus: .8, rel: 1 }); }
    if (lv.bells && R() < .8) { const n = C.v[Math.floor(R() * C.v.length)] + 24; bell(mtof(n), t + BEAT * (R() < .5 ? 0 : 2) + R() * .05, .08, layers.bells, 4); }
    if (lv.harp) { const notes = C.v.concat(C.v.map(m => m + 12)).sort((a, b) => a - b); const steps = fast ? 16 : 8, up = (i % 2 === 0); for (let k = 0; k < steps; k++) { const idx = up ? k % notes.length : (notes.length - 1 - k % notes.length); pluck(mtof(notes[idx] + 12), t + k * BAR / steps + (k % 2 ? .02 : 0), .09 * (k % 4 === 0 ? 1.25 : 1), layers.harp, fast ? 4200 : 2800); } }
    if (lv.box && (i % 2 === 1 || level >= 2) && R() < .85) { let tt = t; const rh = RHY[Math.floor(R() * RHY.length)]; for (const len of rh) { if (len < 0) { tt += -len * BEAT; continue; } melDeg = clamp(melDeg + [-2, -1, -1, 1, 1, 2, 0, 3, -3][Math.floor(R() * 9)], 1, 11); const sc = C.s, m = sc[melDeg % 7] + 12 * Math.floor(melDeg / 7) + 12; osc('sine', mtof(m), tt, Math.min(1.6, len * BEAT * 1.4), layers.box, { v: .16, a: .004 }); osc('sine', mtof(m + 24), tt, .25, layers.box, { v: .03, a: .002 }); tt += len * BEAT; } }
    if (lv.pulse) { for (let k = 0; k < 8; k++) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; f.connect(layers.pulse); osc('sawtooth', mtof(C.b + 12), t + k * BEAT / 2, BEAT * .3, f, { v: k % 2 ? .05 : .08, a: .01 }); } }
    if (lv.drum) { [0, 2].forEach(b => { const tt = t + b * BEAT; osc('sine', 64, tt, .22, layers.drum, { to: 42, v: .5 }); osc('sine', 60, tt + .2, .18, layers.drum, { to: 42, v: .3 }); noise(tt, .08, layers.drum, { lp: 220, v: .3 }); }); if (level >= 3) for (let k = 0; k < 16; k++) noise(t + k * BEAT / 4, .03, layers.drum, { hp: 6000, v: k % 4 === 2 ? .12 : .05 }); }
    if (lv.trem) C.v.slice(1).forEach(m => { const s = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(), f = ac.createBiquadFilter(); s.type = 'sawtooth'; s.frequency.value = mtof(m + 12); f.type = 'lowpass'; f.frequency.value = 2400; l.frequency.value = 7.5; lg.gain.value = .5; l.connect(lg); const gg = ac.createGain(); gg.gain.value = .5; lg.connect(gg.gain); s.connect(f); f.connect(gg); gg.connect(g); g.connect(layers.trem); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.03, t + .4); g.gain.linearRampToValueAtTime(.0001, t + BAR); s.start(t); s.stop(t + BAR + .1); l.start(t); l.stop(t + BAR + .1); });
  }
  function tick() {
    if (!ac || !musicOn) return;
    while (nextBar < ac.currentTime + .6) { if (nextBar < ac.currentTime) nextBar = ac.currentTime + .05; try { scheduleBar(nextBar, bar); } catch (e) { console.warn('music', e); } nextBar += BAR; bar++; }
  }
  function applyLevel(ms) {
    if (!ac) return; const t = ac.currentTime, lv = LEVELS[level] || LEVELS[1];
    for (const k in layers) layers[k].gain.setTargetAtTime(lv[k] || 0, t, (ms || 2000) / 3000);
  }
  function music(on) {
    wantMusic = on !== false; Store.set('musicWanted', wantMusic);
    if (!wantMusic) { musicOn = false; clearInterval(schedId); schedId = 0; if (ac) for (const k in layers) layers[k].gain.setTargetAtTime(0, ac.currentTime, .6); return; }
    if (!unlocked || !ctx()) return;
    if (musicOn) return; musicOn = true; nextBar = ac.currentTime + .1; applyLevel(3000); tick(); schedId = setInterval(tick, 150);
  }
  function intensity(n) { level = clamp(n | 0, 0, 3); applyLevel(); }
  function unlock() {
    const c = ctx(); if (!c) return;
    if (c.state !== 'running') c.resume().catch(() => {});
    if (!unlocked) { unlocked = true; try { const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } catch (e) {} if (wantMusic) setTimeout(() => music(true), 60); }
  }
  function set(o) {
    Object.assign(S, o || {}); save();
    if (ac) { const t = ac.currentTime; master.gain.setTargetAtTime(S.mute ? 0 : 1, t, .05); sfxBus.gain.setTargetAtTime(S.sfx, t, .05); musBus.gain.setTargetAtTime(S.music * .55, t, .1); }
    if (S.music <= .01 && musicOn) music(false); else if (S.music > .01 && !musicOn && unlocked) music(true);
  }
  const api = {
    init() { load(); wantMusic = Store.get('musicWanted', true); },
    unlock, play, music, intensity, duck, set,
    settings: () => Object.assign({}, S)
  };
  Object.assign(Audio, api);
  Object.defineProperty(Audio, 'muted', { get: () => S.mute, configurable: true });
  Object.defineProperty(Audio, 'level', { get: () => level, configurable: true });
  Object.defineProperty(Audio, 'context', { get: () => ac, configurable: true });
  Object.defineProperty(Audio, 'unlocked', { get: () => unlocked, configurable: true });
})();
