/* ===== 30_content.js — Agent B: content tables (weapons, evolutions, passives, boons, enemies, bosses, stages, heroes, props, quests, garage) =====
   Everything here is original to Karoo Nights. Weapon behaviour lives in fire(w, P, dt); the hero's computed stats are in P.st (Run.recalc).
   Damage numbers in weapon tables are BEFORE might/crit (Combat.hit applies those). */
(function () {
  const C = Content;

  /* ------------------------------------------------------------------ shared helpers ------------------------------------------------------------------ */
  let b_ver = 1;                                   // bumped by Run.recalc → weapon stat caches refresh
  C.bump = () => { b_ver++; };
  const T = () => (window.KN_TEST || null);
  const b_snd = (n, o) => { try { Sfx.play(n, o); } catch (e) {} };
  const b_lastSnd = {};
  /** throttled sound: at most one per `gap` seconds of run time */
  const b_sndT = (n, gap, o) => { const t = G.time || 0, l = b_lastSnd[n]; if (l != null && t - l < gap && t >= l) return; b_lastSnd[n] = t; b_snd(n, o); };
  let b_fx = 1, b_fy = 0;
  /** facing direction of the hero, normalised (sets b_fx, b_fy) */
  function b_face(P) {
    let fx = P.faceX || 0, fy = P.faceY || 0; const l = Math.hypot(fx, fy);
    if (l < 0.01) { fx = P.flip ? -1 : 1; fy = 0; } else { fx /= l; fy /= l; }
    b_fx = fx; b_fy = fy; return Math.atan2(fy, fx);
  }
  /** pseudo shot used for direct hits (strikes, explosions) — Combat.hit reads x,y,dmg,kb,src and statuses */
  const b_ps = (src, o) => Object.assign({ x: 0, y: 0, vx: 0, vy: 0, dmg: 0, kb: 1, src, slow: 0, burn: null, freeze: 0, kbFrom: null, data: {} }, o || {});
  /** hit everything in a radius around (x,y) */
  function b_area(x, y, R, ps) {
    ps.x = x; ps.y = y;
    Engine.inRadius(x, y, R, e => { if (!e.dead && !e.hidden) Combat.hit(e, ps); });
  }
  /** chip props inside a radius (explosions break crates and chip boulders) */
  function b_areaProps(x, y, R, ps) {
    const L = G.props; if (!L) return;
    for (let i = 0; i < L.length; i++) { const p = L[i]; if (p.used || p.dead) continue; const k = C.PROPS[p.kind]; if (!k || !k.breakable) continue; if (dist2(x, y, p.x, p.y) < (R + p.r) * (R + p.r)) Combat.hitProp(p, ps); }
  }
  const b_light = (r, color, a) => ({ r, color, a });
  /** weapon stats from base + level ups + hero stats (cached until level / stats change) */
  function ws(w, P) {
    const d = w.data || (w.data = {});
    if (d._v === b_ver && d._lv === w.lv && d._s) return d._s;
    const def = C.WEAPONS[w.id], b = def.base, st = P.st || {};
    const o = d._s || {};
    for (const k in o) delete o[k];
    for (const k in b) o[k] = b[k];
    const ups = def.up || [];
    for (let i = 0; i < w.lv - 1 && i < ups.length; i++) { const u = ups[i]; for (const k in u) { if (k === 'cdM') o.cd *= u[k]; else o[k] = (o[k] || 0) + u[k]; } }
    o.cd = (o.cd || 1) * (st.cooldown || 1);
    o.amt = Math.max(1, (o.amt || 1) + ((st.amount | 0) * (def.noAmt ? 0 : 1)));
    o.area = (o.area || 1) * (st.area || 1);
    o.spd = (o.spd || 1) * (st.speed || 1);
    o.dur = (o.dur || 1) * (st.duration || 1);
    d._s = o; d._v = b_ver; d._lv = w.lv; return o;
  }
  C.wstats = ws;
  /** draw an Art sprite centred at (sx,sy) with rotation/scale/alpha (draw hooks) */
  function b_spr(ctx, key, frame, sx, sy, ang, sc, alpha) {
    const img = Art.get(key, frame | 0); if (!img) return;
    const w = img.width * (sc || 1), h = img.height * (sc || 1);
    if (!ang && (alpha == null || alpha >= 1)) { ctx.drawImage(img, Math.round(sx - w / 2), Math.round(sy - h / 2), w, h); return; }
    ctx.save(); if (alpha != null) ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(Math.round(sx), Math.round(sy)); if (ang) ctx.rotate(ang);
    ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore();
  }
  /** scheduled callbacks on the run clock (weapons + bosses use these; cleared on run start) */
  const b_jobs = [];
  C.later = (delay, fn) => { b_jobs.push({ t: delay, fn }); };
  C.tickJobs = dt => {
    for (let i = b_jobs.length - 1; i >= 0; i--) { const j = b_jobs[i]; j.t -= dt; if (j.t <= 0) { b_jobs.splice(i, 1); try { j.fn(); } catch (e) { console.error('job', e); } } }
  };
  C.clearJobs = () => { b_jobs.length = 0; for (const k in b_lastSnd) delete b_lastSnd[k]; };
  const NOHIT = true;

  /* ------------------------------------------------------------------ rarity ------------------------------------------------------------------ */
  C.RARITY = [
    { id: 'common', name: 'Common', mult: 1, w: 70, color: '#cfd3dc' },
    { id: 'rare', name: 'Rare', mult: 1.6, w: 20, color: '#4fb0ff' },
    { id: 'epic', name: 'Epic', mult: 2.4, w: 8, color: '#c06bff' },
    { id: 'legendary', name: 'Legendary', mult: 3.5, w: 2, color: '#ffbe3b' }
  ];
  C.rarityOf = id => C.RARITY.find(r => r.id === id) || C.RARITY[0];
  /** one tier up (legendary stays legendary) */
  C.rarityUp = id => { const i = C.RARITY.findIndex(r => r.id === id); return C.RARITY[Math.min(C.RARITY.length - 1, Math.max(0, i) + 1)].id; };
  /** roll a rarity id; luck (0..) pushes the odds upward */
  C.rollRarity = (luck, rnd) => {
    const L = Math.max(0, luck || 0), r = rnd || Math.random;
    const w = [70, 20 * (1 + L), 8 * Math.pow(1 + L, 1.5), 2 * Math.pow(1 + L, 2)];
    let s = w[0] + w[1] + w[2] + w[3], x = r() * s;
    for (let i = 0; i < 4; i++) { x -= w[i]; if (x < 0) return C.RARITY[i].id; }
    return 'common';
  };

  /** XP needed to go from `level` to level+1 (DESIGN: 5, +10/level to 20, +13 to 40, +16 after; +600 at 20, +2400 at 40) */
  const XP_EARLY = [0, 3, 6, 10, 15, 26, 42]; // levels 1–6: a quick first minute (level 2 in seconds, level 5 by ~40 s)
  C.xpNext = level => {
    let n;
    if (level < XP_EARLY.length) return XP_EARLY[level];
    if (level < 20) n = 5 + 10 * (level - 1);
    else if (level < 40) n = 195 + 13 * (level - 20);
    else n = 195 + 13 * 20 + 16 * (level - 40);
    if (level === 20) n += 600;
    if (level === 40) n += 2400;
    return n;
  };
  /** gem tier by value (Engine picks the Art key from this too) */
  C.gemTier = v => v <= 2 ? 0 : v <= 9 ? 1 : v <= 49 ? 2 : 3;

  /* ------------------------------------------------------------------ level text ------------------------------------------------------------------ */
  function b_upText(u, noun) {
    const out = [];
    for (const k in u) {
      const v = u[k];
      if (k === 'amt') out.push('+' + v + ' ' + noun + (v > 1 ? 's' : ''));
      else if (k === 'dmg') out.push('+' + v + ' damage');
      else if (k === 'cdM') out.push('−' + Math.round((1 - v) * 100) + '% cooldown');
      else if (k === 'area') out.push('+' + Math.round(v * 100) + '% area');
      else if (k === 'pierce') out.push('pierces ' + v + ' more');
      else if (k === 'dur') out.push('+' + Math.round(v * 100) + '% duration');
      else if (k === 'spd') out.push('+' + Math.round(v * 100) + '% speed');
      else if (k === 'len') out.push('+' + v + ' thorns per line');
      else if (k === 'kb') out.push('much bigger knockback');
      else if (k === 'chain') out.push('+' + v + ' chain');
    }
    return out.join(', ');
  }

  /* ================================================================== WEAPONS ================================================================== */
  const W = {};
  function defW(o) {
    o.icon = 'icon_' + o.id; o.max = o.isEvo ? 1 : 8; o.isEvo = !!o.isEvo;
    if (!o.isEvo) o.levels = (o.up || []).map(u => b_upText(u, o.noun || 'projectile'));
    else o.levels = [];
    W[o.id] = o; return o;
  }
  /** generic burst cadence: when the cooldown elapses queue `amt` shots spaced by `gap`; calls shoot(i, S) */
  function b_burst(w, P, dt, S, gap, shoot) {
    const d = w.data; w.t += dt;
    if (w.t >= S.cd) { w.t = 0; d.q = (d.q | 0) + S.amt; d.qi = 0; d.qt = 0; }
    if (d.q > 0) { d.qt -= dt; while (d.q > 0 && d.qt <= 0) { d.qt += gap; d.q--; shoot(d.qi++, S); if (gap <= 0) d.qt = 0; } }
  }

  /* ---------- Spark Sling → Comet Sling ---------- */
  const L_PEBBLE = b_light(12, '#ffd27a', 0.55), L_COMET = b_light(26, '#8fd3ff', 0.8);
  defW({
    id: 'sling', name: 'Spark Sling', noun: 'pebble', evoWith: 'band', evoTo: 'comet',
    desc: 'Flicks a glowing pebble at the nearest enemy.',
    base: { dmg: 12, cd: 1.0, amt: 1, pierce: 1, area: 1, spd: 1, dur: 1 },
    up: [{ amt: 1 }, { dmg: 5 }, { amt: 1 }, { pierce: 1 }, { amt: 1 }, { dmg: 5 }, { pierce: 1, cdM: 0.85 }],
    fire(w, P, dt) {
      b_burst(w, P, dt, ws(w, P), 0.085, (i, S) => {
        const e = Engine.nearest(P.x, P.y, 175);
        let a; if (e) a = angleTo(P.x, P.y - 3, e.x, e.y) + rand(-0.07, 0.07) * (i ? 1 : 0); else a = b_face(P) + rand(-0.25, 0.25);
        const sp = 195 * S.spd;
        Engine.spawnShot({ x: P.x, y: P.y - 3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 3 * Math.sqrt(S.area), dmg: S.dmg, pierce: S.pierce, life: 1.1,
          spr: 'shot_pebble', rot: true, kb: 1, src: 'sling', hitCd: 0, area: Math.sqrt(S.area), scale: Math.sqrt(S.area), light: L_PEBBLE, data: {} });
        b_sndT('shoot', 0.05, { vol: 0.22, pitch: rand(0.92, 1.12) });
      });
    }
  });
  const PS_COMET = b_ps('comet', { kb: 1.4 });
  function b_cometBoom(s, big) {
    const R = (big ? 26 : 18) * (s.data.ar || 1);
    PS_COMET.dmg = s.dmg * (big ? 0.8 : 0.5);
    b_area(s.x, s.y, R, PS_COMET); b_areaProps(s.x, s.y, R, PS_COMET);
    Fx.burst(s.x, s.y, { n: big ? 14 : 7, colors: ['#bfe9ff', '#6ec6ff', '#ffffff', '#ffd27a'], spd: 70, life: 0.4, size: 2 });
    Fx.ring(s.x, s.y, R, '#9fdcff', 0.3); Fx.light(s.x, s.y, R * 2, '#8fd3ff', 0.9);
    b_sndT('explode', 0.08, { vol: big ? 0.35 : 0.2, pitch: 1.3 });
  }
  defW({
    id: 'comet', name: 'Comet Sling', isEvo: true, from: 'sling',
    desc: 'Hurls blazing comets that punch through the pack and burst.',
    base: { dmg: 26, cd: 0.8, amt: 3, pierce: 5, area: 1, spd: 1, dur: 1 },
    fire(w, P, dt) {
      b_burst(w, P, dt, ws(w, P), 0.07, (i, S) => {
        const e = Engine.nearest(P.x, P.y, 200);
        let a; if (e) a = angleTo(P.x, P.y - 3, e.x, e.y) + (i ? rand(-0.18, 0.18) : 0); else a = b_face(P) + rand(-0.3, 0.3);
        const sp = 175 * S.spd;
        Engine.spawnShot({ x: P.x, y: P.y - 3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 6 * Math.sqrt(S.area), dmg: S.dmg, pierce: S.pierce, life: 1.3,
          spr: 'shot_comet', rot: true, kb: 1.6, src: 'comet', hitCd: 0, area: Math.sqrt(S.area), scale: Math.sqrt(S.area), light: L_COMET, data: { ar: S.area },
          update: s => { s.x += s.vx * DT; s.y += s.vy * DT; if (Math.random() < 0.5) Fx.burst(s.x, s.y, { n: 1, colors: ['#8fd3ff', '#ffffff'], spd: 10, life: 0.3, size: 1 }); },
          onHit: (s) => b_cometBoom(s, false), onEnd: s => b_cometBoom(s, true) });
        b_sndT('shoot', 0.05, { vol: 0.3, pitch: 0.7 });
      });
    }
  });

  /* ---------- Ember Orbit → Sunwheel ---------- */
  const L_EMBER = b_light(16, '#ff9a3c', 0.7), L_SUN = b_light(24, '#ffcf4a', 0.85);
  function b_orbit(s, dt) {
    const P = G.P, d = s.data; if (!P) return;
    d.a += d.w * dt; d.g = Math.min(1, (d.g || 0) + dt * 5);
    let R = d.R * d.g; if (s.life < 0.3 && !d.perm) R *= Math.max(0, s.life / 0.3) * 0.5 + 0.5;
    s.x = P.x + Math.cos(d.a) * R; s.y = P.y - 3 + Math.sin(d.a) * R * 0.9;
    s.vx = -Math.sin(d.a) * d.w * R; s.vy = Math.cos(d.a) * d.w * R;
    if (Math.random() < (d.perm ? 0.25 : 0.12)) Fx.burst(s.x, s.y, { n: 1, colors: d.perm ? ['#ffe27a', '#ff9a3c'] : ['#ffb347', '#ff6a2c'], spd: 8, life: 0.35, size: 1 });
  }
  defW({
    id: 'embers', name: 'Ember Orbit', noun: 'coal', evoWith: 'hourglass', evoTo: 'sunwheel',
    desc: 'Glowing braai coals circle you, scorching whatever they touch.',
    base: { dmg: 22, cd: 2.6, amt: 2, pierce: Infinity, area: 1, spd: 1, dur: 1 },
    up: [{ amt: 1 }, { area: 0.25 }, { dmg: 9 }, { amt: 1 }, { dur: 0.5 }, { dmg: 9 }, { amt: 1 }],
    fire(w, P, dt) {
      const S = ws(w, P), d = w.data;
      if (d.on) { d.left -= dt; if (d.left <= 0) { d.on = false; w.t = 0; } return; }
      w.t += dt;
      if (w.t >= S.cd) {
        const life = 3.0 * S.dur, n = S.amt, R = 30 * Math.sqrt(S.area), a0 = rand(0, TAU);
        d.on = true; d.left = life;
        for (let i = 0; i < n; i++) Engine.spawnShot({ x: P.x, y: P.y, vx: 0, vy: 0, r: 4 * Math.sqrt(S.area), dmg: S.dmg, pierce: Infinity, life, spr: 'shot_ember', rot: false,
          kb: 1.2, src: 'embers', hitCd: 0.45, area: Math.sqrt(S.area), scale: Math.sqrt(S.area), keep: true, light: L_EMBER, update: b_orbit, data: { a: a0 + i * TAU / n, R, w: 3.4 * S.spd, kbP: true } });
        b_snd('whoosh', { vol: 0.3, pitch: 1.2 });
      }
    }
  });
  defW({
    id: 'sunwheel', name: 'Sunwheel', isEvo: true, from: 'embers',
    desc: 'A permanent blazing wheel of sunfire that sets enemies alight.',
    base: { dmg: 44, cd: 1, amt: 5, pierce: Infinity, area: 1, spd: 1, dur: 1 },
    fire(w, P, dt) {
      const S = ws(w, P), d = w.data, n = S.amt, R = 50 * Math.sqrt(S.area);
      const list = d.list || (d.list = []);
      let alive = 0; for (let i = 0; i < list.length; i++) if (!list[i].data.gone) alive++;
      if (alive !== n || d.R !== R || d.dmg !== S.dmg) {
        for (const s of list) { s.life = 0; s.data.gone = true; }
        list.length = 0; d.R = R; d.dmg = S.dmg;
        for (let i = 0; i < n; i++) list.push(Engine.spawnShot({ x: P.x, y: P.y, vx: 0, vy: 0, r: 6 * Math.sqrt(S.area), dmg: S.dmg, pierce: Infinity, life: 1e9, spr: 'shot_sunfire',
          rot: false, kb: 1.4, src: 'sunwheel', hitCd: 0.4, area: Math.sqrt(S.area), scale: Math.sqrt(S.area), keep: true, light: L_SUN, burn: { t: 2.5, f: 0.35 }, update: b_orbit,
          onEnd: s => { s.data.gone = true; }, data: { a: i * TAU / n, R, w: 3.6 * S.spd, perm: true, kbP: true } }));
      }
    }
  });

  /* ---------- Boomerang → Twin Gale ---------- */
  function b_boomUpd(s, dt) {
    const d = s.data, P = G.P; d.t += dt; d.spin += dt * 20;
    if (d.t < d.out) { const k = 1 - d.t / d.out; s.vx = d.dx * d.v * (0.15 + k); s.vy = d.dy * d.v * (0.15 + k); }
    else {
      const dx = P.x - s.x, dy = P.y - 3 - s.y, l = Math.hypot(dx, dy) || 1;
      d.rv = Math.min(d.v * 1.35, (d.rv || 0) + d.v * 3.2 * dt);
      s.vx = dx / l * d.rv; s.vy = dy / l * d.rv; if (l < 7 || d.t > 3.2) s.life = 0;
    }
    s.x += s.vx * dt; s.y += s.vy * dt;
  }
  function b_spinDraw(ctx, s, sx, sy) { b_spr(ctx, s.data.key, 0, sx, sy, s.data.spin, s.data.sc || 1); }
  const L_BOOM = b_light(12, '#ffe0a0', 0.4), L_GALE = b_light(22, '#bff7e0', 0.6);
  defW({
    id: 'boomerang', name: 'Boomerang', noun: 'boomerang', evoWith: 'veldskoen', evoTo: 'twingale',
    desc: 'Thrown at the nearest enemy; it flies out, curves back and cuts through everything.',
    base: { dmg: 16, cd: 1.5, amt: 1, pierce: Infinity, area: 1, spd: 1, dur: 1 },
    up: [{ amt: 1 }, { dmg: 7 }, { area: 0.25 }, { amt: 1 }, { spd: 0.25 }, { dmg: 7 }, { amt: 1 }],
    fire(w, P, dt) {
      b_burst(w, P, dt, ws(w, P), 0.16, (i, S) => {
        const e = Engine.nearest(P.x, P.y, 150);
        let a = e ? angleTo(P.x, P.y, e.x, e.y) : b_face(P); a += i ? rand(-0.5, 0.5) : 0;
        const v = 175 * S.spd, sc = Math.sqrt(S.area);
        Engine.spawnShot({ x: P.x, y: P.y - 3, vx: 0, vy: 0, r: 5 * sc, dmg: S.dmg, pierce: Infinity, life: 3.5, draw: b_spinDraw, rot: false, kb: 1.2, src: 'boomerang',
          hitCd: 0.45, area: sc, keep: true, light: L_BOOM, update: b_boomUpd, data: { t: 0, out: 0.55, dx: Math.cos(a), dy: Math.sin(a), v, spin: 0, key: 'shot_boomerang', sc } });
        b_sndT('whoosh', 0.1, { vol: 0.25, pitch: 1.4 });
      });
    }
  });
  function b_galeUpd(s, dt) {
    const d = s.data, P = G.P; d.t += dt; d.spin += dt * 22;
    const p = Math.min(1, d.t / d.T), r = 8 + d.R * Math.sin(Math.PI * p), ang = d.a0 + d.sgn * TAU * 1.15 * p;
    const nx = P.x + Math.cos(ang) * r, ny = P.y - 3 + Math.sin(ang) * r * 0.85;
    s.vx = (nx - s.x) / dt; s.vy = (ny - s.y) / dt; s.x = nx; s.y = ny;
    if (p >= 1) s.life = 0;
    if (Math.random() < 0.35) Fx.burst(s.x, s.y, { n: 1, colors: ['#d8fff0', '#7fe0c0'], spd: 12, life: 0.3, size: 1 });
  }
  defW({
    id: 'twingale', name: 'Twin Gale', isEvo: true, from: 'boomerang',
    desc: 'Two great boomerangs spiral out around you and back, shredding the swarm.',
    base: { dmg: 48, cd: 1.0, amt: 1, pierce: Infinity, area: 1, spd: 1, dur: 1 },
    fire(w, P, dt) {
      b_burst(w, P, dt, ws(w, P), 0.25, (i, S) => {
        const sc = Math.sqrt(S.area) * 1.3, a0 = rand(0, TAU);
        for (let k = 0; k < 2; k++) Engine.spawnShot({ x: P.x, y: P.y, vx: 0, vy: 0, r: 8 * sc, dmg: S.dmg, pierce: Infinity, life: 5, draw: b_spinDraw, rot: false, kb: 1.6,
          src: 'twingale', hitCd: 0.3, area: sc, keep: true, light: L_GALE, update: b_galeUpd,
          data: { t: 0, T: 1.7 / Math.max(0.6, S.spd), R: 80 * Math.sqrt(S.area), a0: a0 + k * Math.PI, sgn: k ? -1 : 1, spin: 0, key: 'shot_gale', sc: sc * 0.8, kbP: true } });
        b_snd('whoosh', { vol: 0.35, pitch: 0.8 });
      });
    }
  });

  /* ---------- Storm Call → Highveld Supercell ---------- */
  const PS_STORM = b_ps('storm', { kb: 0.5 }), PS_CELL = b_ps('supercell', { kb: 0.7 });
  function b_strike(x, y, R, ps, big) {
    Fx.bolt(x + rand(-14, 14), y - 150, x, y, big ? '#e9f6ff' : '#bfe6ff');
    Fx.light(x, y, R * 3, '#9fd8ff', 1);
    Fx.burst(x, y, { n: big ? 10 : 6, colors: ['#ffffff', '#bfe6ff', '#7fb8ff'], spd: 60, life: 0.3, size: 1 });
    Fx.ring(x, y, R, '#cfeaff', 0.25);
    b_area(x, y, R, ps); b_areaProps(x, y, R, ps);
    b_sndT('zap', 0.06, { vol: big ? 0.5 : 0.4, pitch: rand(0.85, 1.15) });
  }
  defW({
    id: 'storm', name: 'Storm Call', noun: 'strike', evoWith: 'coffee', evoTo: 'supercell',
    desc: 'Calls lightning down on random enemies around you.',
    base: { dmg: 20, cd: 2.2, amt: 1, area: 1, spd: 1, dur: 1 },
    up: [{ amt: 1 }, { dmg: 8 }, { amt: 1 }, { area: 0.3 }, { amt: 1 }, { dmg: 8 }, { amt: 1, cdM: 0.9 }],
    fire(w, P, dt) {
      b_burst(w, P, dt, ws(w, P), 0.11, (i, S) => {
        const e = Engine.randomOnScreen();
        if (!e) return;
        PS_STORM.dmg = S.dmg; b_strike(e.x, e.y, 14 * Math.sqrt(S.area), PS_STORM, false);
      });
    }
  });
  defW({
    id: 'supercell', name: 'Highveld Supercell', isEvo: true, from: 'storm',
    desc: 'A thunderhead follows you. Every strike forks to four more enemies.',
    base: { dmg: 40, cd: 1.5, amt: 4, area: 1, spd: 1, dur: 1 },
    fire(w, P, dt) {
      b_burst(w, P, dt, ws(w, P), 0.1, (i, S) => {
        const e = Engine.randomOnScreen(); if (!e) return;
        PS_CELL.dmg = S.dmg; b_strike(e.x, e.y, 18 * Math.sqrt(S.area), PS_CELL, true);
        // chain
        const hit = [e]; let cur = e;
        for (let k = 0; k < 4; k++) {
          let best = null, bd = 75 * 75;
          Engine.inRadius(cur.x, cur.y, 75, o => { if (o.dead || o.hidden || hit.indexOf(o) >= 0) return; const dd = dist2(cur.x, cur.y, o.x, o.y); if (dd < bd) { bd = dd; best = o; } });
          if (!best) break;
          Fx.bolt(cur.x, cur.y - 3, best.x, best.y - 3, '#d9f3ff'); Fx.light(best.x, best.y, 30, '#9fd8ff', 0.8);
          PS_CELL.x = cur.x; PS_CELL.y = cur.y; PS_CELL.dmg = S.dmg * 0.7; Combat.hit(best, PS_CELL);
          hit.push(best); cur = best;
        }
      });
    }
  });

  /* ---------- Dust Devil → Sandstorm (auras) ---------- */
  function b_auraUpd(s, dt) {
    const P = G.P, d = s.data; s.x = P.x; s.y = P.y - 2; d.a += dt * d.spin;
    if (d.vortex) { // drag nearby enemies inward (not bosses, not burrowed)
      const Rv = s.r + 34, v = d.vortex * dt;
      Engine.inRadius(P.x, P.y, Rv, e => { if (e.boss || e.hidden || e.dying > 0 || (e.data && e.data.head)) return; const dx = P.x - e.x, dy = P.y - e.y, l = Math.hypot(dx, dy); if (l > 14) { e.x += dx / l * v; e.y += dy / l * v; } });
    }
    if (d.pull) {
      const L = G.pickups, R2 = (s.r + 10) * (s.r + 10);
      for (let i = 0; i < L.length; i++) { const p = L[i]; if (p.kind !== 'gem' && p.kind !== 'coin') continue; const dx = P.x - p.x, dy = P.y - p.y, q = dx * dx + dy * dy; if (q < R2 && q > 4) { const l = Math.sqrt(q); p.x += dx / l * 110 * dt; p.y += dy / l * 110 * dt; } }
    }
  }
  function b_auraDraw(ctx, s, sx, sy) {
    const d = s.data, R = s.r;
    ctx.save();
    ctx.globalAlpha = d.big ? 0.16 : 0.12; ctx.fillStyle = d.c1;
    ctx.beginPath(); ctx.arc(sx, sy, R, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.35; ctx.strokeStyle = d.c1; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(sx, sy, R - 0.5, 0, TAU); ctx.stroke();
    // swirling specks
    const n = d.big ? 34 : 20;
    for (let i = 0; i < n; i++) {
      const f = ((i * 53) % 97) / 97, rr = R * (0.25 + 0.75 * f), a = d.a * (1.6 - f) + i * 2.399;
      ctx.globalAlpha = 0.45 + 0.45 * (1 - f); ctx.fillStyle = i % 3 ? d.c2 : d.c1;
      const sz = i % 4 === 0 ? 2 : 1;
      ctx.fillRect(Math.round(sx + Math.cos(a) * rr), Math.round(sy + Math.sin(a) * rr * 0.8), sz, sz);
    }
    ctx.restore();
  }
  function b_auraFire(w, P, S, o) {
    const d = w.data;
    const R = o.R * Math.sqrt(S.area);
    if (!d.s || d.s.data.gone) {
      d.s = Engine.spawnShot({ x: P.x, y: P.y, vx: 0, vy: 0, r: R, dmg: S.dmg, pierce: Infinity, life: 1e9, draw: b_auraDraw, rot: false, kb: o.kb, src: w.id,
        hitCd: S.cd, slow: o.slow, slowF: o.slowF, area: 1, keep: true, update: b_auraUpd, onEnd: s => { s.data.gone = true; },
        light: b_light(R * 1.2, o.c1, 0.25), data: { a: 0, spin: o.spin, c1: o.c1, c2: o.c2, big: o.big, pull: o.pull, vortex: o.vortex || 0, kbP: true } });
    }
    const s = d.s; s.r = R; s.dmg = S.dmg; s.hitCd = S.cd; if (s.light) s.light.r = R * 1.2;
  }
  defW({
    id: 'dust', name: 'Dust Devil', noun: 'gust', evoWith: 'hide', evoTo: 'sandstorm', noAmt: true,
    desc: 'A whirl of grit around you that grinds and slows anything close.',
    base: { dmg: 8, cd: 0.6, amt: 1, area: 1, spd: 1, dur: 1 },
    up: [{ dmg: 3 }, { area: 0.25 }, { cdM: 0.85 }, { dmg: 4 }, { area: 0.25 }, { cdM: 0.85 }, { dmg: 5 }],
    fire(w, P, dt) { b_auraFire(w, P, ws(w, P), { R: 30, kb: 0.25, slow: 0.6, slowF: 0.6, spin: 3, c1: '#d9b27a', c2: '#a8845a' }); }
  });
  defW({
    id: 'sandstorm', name: 'Sandstorm', isEvo: true, from: 'dust', noAmt: true,
    desc: 'A roaring storm wall: shreds, slows hard and drags gems to you.',
    base: { dmg: 32, cd: 0.4, amt: 1, area: 1, spd: 1, dur: 1 },
    fire(w, P, dt) { b_auraFire(w, P, ws(w, P), { R: 62, kb: 0.1, slow: 1.0, slowF: 0.45, spin: 4, c1: '#f0c27a', c2: '#c0905a', big: true, pull: true, vortex: 26 }); }
  });

  /* ---------- Thorn Line → Acacia Wrath ---------- */
  function b_spikeUpd(s, dt) { s.data.t += dt; }
  function b_spikeDraw(ctx, s, sx, sy) {
    const d = s.data, k = Math.min(1, d.t / 0.08), fade = s.life < 0.15 ? s.life / 0.15 : 1;
    const img = Art.get(d.key, 0); if (!img) return;
    const w = img.width * d.sc, h = img.height * d.sc * k;
    ctx.save(); ctx.globalAlpha = fade;
    ctx.drawImage(img, Math.round(sx - w / 2), Math.round(sy + img.height * d.sc * 0.3 - h), w, h);
    ctx.restore();
  }
  function b_thornQueue(w, P, S, dirs, len, key) {
    const d = w.data, pend = d.pend || (d.pend = []);
    const gap = 12 * Math.sqrt(S.area);
    for (let j = 0; j < dirs.length; j++) {
      const a = dirs[j], c = Math.cos(a), s = Math.sin(a);
      for (let i = 0; i < len; i++) pend.push({ x: P.x + c * (14 + i * gap), y: P.y + s * (14 + i * gap) * 0.9, t: i * 0.045, key });
    }
  }
  function b_thornPend(w, S, dt, extra) {
    const pend = w.data.pend; if (!pend || !pend.length) return;
    for (let i = pend.length - 1; i >= 0; i--) {
      const q = pend[i]; q.t -= dt; if (q.t > 0) continue;
      pend[i] = pend[pend.length - 1]; pend.pop();
      const sc = Math.sqrt(S.area);
      Engine.spawnShot(Object.assign({ x: q.x, y: q.y, vx: 0, vy: 0, r: 6 * sc, dmg: S.dmg, pierce: Infinity, life: 0.5, draw: b_spikeDraw, rot: false, kb: 0.8, src: w.id,
        hitCd: 9, area: sc, update: b_spikeUpd, data: { t: 0, key: q.key, sc } }, extra || null));
      if (Math.random() < 0.5) Fx.burst(q.x, q.y + 3, { n: 2, colors: ['#7a5a3a', '#c8a070'], spd: 25, life: 0.3, size: 1, grav: 60 });
    }
  }
  defW({
    id: 'thorns', name: 'Thorn Line', noun: 'thorn line', evoWith: 'hat', evoTo: 'acacia',
    desc: 'Thorns burst from the ground in a line where you are heading.',
    base: { dmg: 24, cd: 1.35, amt: 1, len: 4, area: 1, spd: 1, dur: 1 },
    up: [{ len: 2 }, { dmg: 8 }, { amt: 1 }, { area: 0.25 }, { len: 2 }, { dmg: 8 }, { amt: 1 }],
    fire(w, P, dt) {
      const S = ws(w, P); w.t += dt;
      if (w.t >= S.cd) {
        w.t = 0; const a = b_face(P), dirs = [];
        for (let j = 0; j < S.amt; j++) dirs.push(a + (j === 0 ? 0 : (j % 2 ? 1 : -1) * Math.ceil(j / 2) * 0.42));
        b_thornQueue(w, P, S, dirs, S.len, 'shot_thorn'); b_snd('thud', { vol: 0.3, pitch: 1.4 });
      }
      b_thornPend(w, S, dt, null);
    }
  });
  defW({
    id: 'acacia', name: 'Acacia Wrath', isEvo: true, from: 'thorns',
    desc: 'A cross of giant acacia thorns in four directions. Leaves enemies bleeding.',
    base: { dmg: 50, cd: 1.2, amt: 1, len: 9, area: 1, spd: 1, dur: 1 },
    fire(w, P, dt) {
      const S = ws(w, P); w.t += dt;
      if (w.t >= S.cd) {
        w.t = 0; const a = b_face(P), dirs = [];
        const n = 3 + S.amt; for (let j = 0; j < n; j++) dirs.push(a + j * TAU / n);
        b_thornQueue(w, P, S, dirs, S.len, 'shot_thorn'); b_snd('thud', { vol: 0.4, pitch: 1.0 });
      }
      b_thornPend(w, S, dt, { burn: { t: 3, f: 0.3 }, kb: 1.1 });
    }
  });

  /* ---------- Frost Fan → Blizzard ---------- */
  const L_ICE = b_light(12, '#9fe8ff', 0.55);
  function b_iceShot(P, a, S, src, extra) {
    const sp = 170 * S.spd, sc = Math.sqrt(S.area);
    Engine.spawnShot(Object.assign({ x: P.x, y: P.y - 3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 4 * sc, dmg: S.dmg, pierce: S.pierce, life: 0.9, spr: 'shot_ice', rot: true,
      kb: 0.6, src, hitCd: 0, area: sc, scale: sc, slow: 1.4, slowF: 0.5, light: L_ICE, data: {} }, extra || null));
  }
  defW({
    id: 'ice', name: 'Frost Fan', noun: 'shard', evoWith: 'rooibos', evoTo: 'blizzard',
    desc: 'A fan of ice shards in the direction you face. Chills what it hits.',
    base: { dmg: 15, cd: 1.2, amt: 3, pierce: 3, area: 1, spd: 1, dur: 1 },
    up: [{ amt: 1 }, { dmg: 6 }, { pierce: 1 }, { amt: 1 }, { area: 0.25 }, { dmg: 7 }, { amt: 2 }],
    fire(w, P, dt) {
      const S = ws(w, P); w.t += dt;
      if (w.t >= S.cd) {
        w.t = 0; const a = b_face(P), n = S.amt, spread = Math.min(1.3, 0.2 * (n - 1));
        for (let i = 0; i < n; i++) b_iceShot(P, a + (n > 1 ? -spread / 2 + spread * i / (n - 1) : 0), S, 'ice');
        b_snd('shoot', { vol: 0.25, pitch: 1.6 });
      }
    }
  });
  defW({
    id: 'blizzard', name: 'Blizzard', isEvo: true, from: 'ice',
    desc: 'Shards whirl out in every direction and can freeze enemies solid.',
    base: { dmg: 26, cd: 0.9, amt: 14, pierce: 5, area: 1, spd: 1, dur: 1 },
    fire(w, P, dt) {
      const S = ws(w, P), d = w.data; w.t += dt;
      if (w.t >= S.cd) {
        w.t = 0; d.rot = (d.rot || 0) + 0.21; const n = S.amt + 2 * ((P.st.amount | 0));
        for (let i = 0; i < n; i++) b_iceShot(P, d.rot + i * TAU / n, S, 'blizzard', { freeze: 0.12 });
        b_snd('freeze', { vol: 0.25, pitch: 1.5 });
      }
    }
  });

  /* ---------- Hadeda → Hadeda Flock (familiars) ---------- */
  const PS_HAD = b_ps('hadeda', { kb: 2.2 });
  function b_hadUpd(s, dt) {
    const d = s.data, P = G.P; d.t += dt;
    if (d.st === 0) { // orbit above the hero
      d.a += dt * 2.1; const tx = P.x + Math.cos(d.a) * 30, ty = P.y - 16 + Math.sin(d.a) * 13;
      const k = Math.min(1, dt * 6); s.vx = (tx - s.x) / Math.max(dt, 1e-3) * k; s.vy = (ty - s.y) / Math.max(dt, 1e-3) * k;
      s.x += (tx - s.x) * k; s.y += (ty - s.y) * k; d.cool -= dt;
      if (d.cool <= 0) {
        const e = Engine.nearest(s.x, s.y, 165);
        if (e) { d.st = 1; d.tgt = e; d.tx = e.x; d.ty = e.y; b_sndT('hadeda', 1.1, { vol: 1, pitch: rand(0.9, 1.1) }); }
        else d.cool = 0.3;
      }
    } else if (d.st === 1) { // dive
      if (d.tgt && !d.tgt.dead) { d.tx = d.tgt.x; d.ty = d.tgt.y; }
      const dx = d.tx - s.x, dy = d.ty - s.y, l = Math.hypot(dx, dy) || 1, v = 290;
      s.vx = dx / l * v; s.vy = dy / l * v;
      if (l < 6 || d.t > 3) {
        d.st = 2; d.t = 0; d.tgt = null;
        PS_HAD.dmg = d.dmg; PS_HAD.src = d.src; PS_HAD.kbFrom = null;
        b_area(d.tx, d.ty, d.R, PS_HAD); b_areaProps(d.tx, d.ty, d.R, PS_HAD);
        Fx.ring(d.tx, d.ty, d.R, '#f4ead0', 0.3); Fx.burst(d.tx, d.ty, { n: 8, colors: ['#9b8f7a', '#d9d0b8', '#5f7f6a'], spd: 50, life: 0.45, size: 1, grav: 40 });
        Fx.shake(0.6); b_sndT('thud', 0.08, { vol: 0.35, pitch: 0.9 });
      } else { s.x += s.vx * dt; s.y += s.vy * dt; }
    } else { // fly back
      const tx = P.x + Math.cos(d.a) * 30, ty = P.y - 16 + Math.sin(d.a) * 13;
      const dx = tx - s.x, dy = ty - s.y, l = Math.hypot(dx, dy) || 1, v = 210;
      s.vx = dx / l * v; s.vy = dy / l * v; s.x += s.vx * dt; s.y += s.vy * dt;
      if (l < 8 || d.t > 2) { d.st = 0; d.cool = d.cd; }
    }
  }
  function b_hadDraw(ctx, s, sx, sy) {
    const d = s.data, fr = d.st === 1 ? 2 : ((G.time * 8 + d.ph) | 0) % 2;
    const img = Art.get('fam_hadeda', fr); if (!img) return;
    const w = img.width * d.sc, h = img.height * d.sc;
    // shadow on the ground
    ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = '#000';
    ctx.fillRect(Math.round(sx - w * 0.3), Math.round(sy + 12), Math.round(w * 0.6), 2);
    ctx.globalAlpha = 1; ctx.translate(Math.round(sx), Math.round(sy)); if (s.vx < 0) ctx.scale(-1, 1);
    if (d.st === 1) ctx.rotate(Math.atan2(Math.abs(s.vy), Math.abs(s.vx)) * 0.6 * (s.vy >= 0 ? 1 : -1));
    ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore();
  }
  function b_hadFire(w, P, S, o) {
    const d = w.data, n = S.amt + (o.extra || 0), list = d.list || (d.list = []);
    let alive = 0; for (const s of list) if (!s.data.gone) alive++;
    if (alive !== n) {
      for (const s of list) { s.life = 0; s.data.gone = true; } list.length = 0;
      for (let i = 0; i < n; i++) list.push(Engine.spawnShot({ x: P.x, y: P.y - 20, vx: 0, vy: 0, r: 5, dmg: S.dmg * 0.2, pierce: Infinity, life: 1e9, draw: b_hadDraw,
        rot: false, kb: 0.5, src: w.id, hitCd: 0.6, area: 1, keep: true, update: b_hadUpd, onEnd: s => { s.data.gone = true; },
        data: { st: 0, a: i * TAU / n, t: 0, cool: 0.6 + i * 0.4, cd: S.cd, dmg: S.dmg, R: 22, ph: i * 0.37, sc: o.sc, src: w.id } }));
    }
    for (const s of list) { s.data.cd = S.cd; s.data.dmg = S.dmg; s.data.R = o.R * Math.sqrt(S.area); s.dmg = S.dmg * 0.2; }
  }
  defW({
    id: 'hadeda', name: 'Hadeda', noun: 'hadeda', evoWith: 'coin', evoTo: 'flock',
    desc: 'A loud ibis familiar. It circles you, then dive-bombs enemies with a shriek.',
    base: { dmg: 25, cd: 2.3, amt: 1, area: 1, spd: 1, dur: 1 },
    up: [{ dmg: 8 }, { cdM: 0.85 }, { amt: 1 }, { area: 0.3 }, { dmg: 10 }, { cdM: 0.85 }, { amt: 1 }],
    fire(w, P, dt) { b_hadFire(w, P, ws(w, P), { R: 22, sc: 1 }); }
  });
  defW({
    id: 'flock', name: 'Hadeda Flock', isEvo: true, from: 'hadeda',
    desc: 'Three hadedas (and more). Every 10 s the flock screeches and stuns the screen.',
    base: { dmg: 85, cd: 1.3, amt: 1, area: 1, spd: 1, dur: 1 },
    fire(w, P, dt) {
      const S = ws(w, P), d = w.data; b_hadFire(w, P, S, { R: 36, sc: 1.15, extra: 2 });
      d.scr = (d.scr || 0) + dt;
      if (d.scr >= 10) {
        d.scr = 0; let n = 0;
        for (const e of G.enemies) if (!e.dead && !e.boss && Engine.onScreen(e.x, e.y, 0)) { Combat.stun(e, 1.8); n++; }
        Fx.ring(P.x, P.y, 60, '#fff3d0', 0.5); Fx.ring(P.x, P.y, 130, '#fff3d0', 0.7); Fx.shake(2.5);
        b_snd('hadeda', { vol: 1, pitch: 0.75 }); C.later(0.15, () => b_snd('hadeda', { vol: 0.9, pitch: 1.05 }));
        try { Haptic.buzz(20); } catch (e) {}
      }
    }
  });

  /* ---------- Firecrackers → Grand Finale (lobbed shells) ---------- */
  const PS_FW = b_ps('fireworks', { kb: 1.5 }), PS_FIN = b_ps('finale', { kb: 1.6 });
  const FW_COLS = [['#ff5a5a', '#ffd25a', '#ffffff'], ['#5ad1ff', '#ffffff', '#a07aff'], ['#7aff8a', '#ffe95a', '#ffffff'], ['#ff7ad9', '#ffd25a', '#ffffff']];
  function b_shellUpd(s, dt) {
    const d = s.data; d.t += dt; const p = Math.min(1, d.t / d.T);
    s.x = lerp(d.x0, d.tx, p); s.y = lerp(d.y0, d.ty, p); d.z = d.H * 4 * p * (1 - p);
    if (Math.random() < 0.6) Fx.burst(s.x, s.y - d.z, { n: 1, colors: ['#ffd25a', '#ff8a3c'], spd: 6, life: 0.25, size: 1 });
    if (p >= 1) { s.life = 0; d.boom(s); }
  }
  function b_shellDraw(ctx, s, sx, sy) {
    const d = s.data;
    ctx.save(); ctx.globalAlpha = 0.3; ctx.fillStyle = '#000'; ctx.fillRect(Math.round(sx - 2), Math.round(sy + 1), 4, 2); ctx.restore();
    b_spr(ctx, 'shot_shell', 0, sx, sy - d.z, d.t * 10, d.sc || 1);
  }
  function b_fwBoom(x, y, R, ps, cols, big) {
    b_area(x, y, R, ps); b_areaProps(x, y, R, ps);
    Fx.burst(x, y, { n: big ? 18 : 10, colors: cols, spd: big ? 95 : 70, life: 0.55, size: 2, grav: 30 });
    Fx.ring(x, y, R, cols[0], 0.3); Fx.light(x, y, R * 2.4, cols[0], 1);
    if (big) Fx.shake(1);
    b_sndT('explode', 0.07, { vol: big ? 0.45 : 0.3, pitch: rand(0.9, 1.2) });
  }
  function b_lob(P, S, src, boom, sc) {
    let tx, ty; const e = Engine.randomOnScreen();
    if (e && dist2(P.x, P.y, e.x, e.y) < 150 * 150) { tx = e.x; ty = e.y; } else { const a = rand(0, TAU), r = rand(40, 95); tx = P.x + Math.cos(a) * r; ty = P.y + Math.sin(a) * r; }
    const T0 = 0.55 + Math.min(0.4, dist(P.x, P.y, tx, ty) / 400);
    Engine.spawnShot({ x: P.x, y: P.y - 4, vx: 0, vy: 0, r: 0.1, dmg: 0, pierce: Infinity, life: 3, draw: b_shellDraw, rot: false, kb: 0, src, nohit: NOHIT, noHit: true, area: 1,
      light: b_light(10, '#ffb347', 0.5), update: b_shellUpd, data: { nohit: true, t: 0, T: T0, x0: P.x, y0: P.y - 4, tx, ty, z: 0, H: 34, boom, sc } });
    b_sndT('whoosh', 0.08, { vol: 0.2, pitch: 1.7 });
  }
  defW({
    id: 'fireworks', name: 'Firecrackers', noun: 'shell', evoWith: 'pockets', evoTo: 'finale',
    desc: 'Lobs firecracker shells that burst in a colourful blast.',
    base: { dmg: 20, cd: 2.0, amt: 1, area: 1, spd: 1, dur: 1 },
    up: [{ amt: 1 }, { dmg: 8 }, { area: 0.25 }, { amt: 1 }, { dmg: 8 }, { cdM: 0.85 }, { amt: 1 }],
    fire(w, P, dt) {
      b_burst(w, P, dt, ws(w, P), 0.13, (i, S) => {
        const R = 24 * Math.sqrt(S.area), dmg = S.dmg;
        b_lob(P, S, 'fireworks', s => { PS_FW.dmg = dmg; b_fwBoom(s.x, s.y, R, PS_FW, pick(FW_COLS), false); }, 1);
      });
    }
  });
  defW({
    id: 'finale', name: 'Grand Finale', isEvo: true, from: 'fireworks',
    desc: 'Cluster shells: each blast scatters five more multicolour bursts.',
    base: { dmg: 46, cd: 1.6, amt: 4, area: 1, spd: 1, dur: 1 },
    fire(w, P, dt) {
      b_burst(w, P, dt, ws(w, P), 0.12, (i, S) => {
        const R = 28 * Math.sqrt(S.area), dmg = S.dmg;
        b_lob(P, S, 'finale', s => {
          PS_FIN.dmg = dmg; b_fwBoom(s.x, s.y, R, PS_FIN, pick(FW_COLS), true);
          for (let k = 0; k < 5; k++) {
            const a = k * TAU / 5 + rand(-0.3, 0.3), r = rand(22, 38), x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r * 0.85, cols = FW_COLS[k % FW_COLS.length];
            C.later(0.12 + k * 0.06, () => { PS_FIN.dmg = dmg * 0.55; b_fwBoom(x, y, R * 0.6, PS_FIN, cols, false); });
          }
        }, 1.3);
      });
    }
  });

  /* ---------- Sun Lens → Solar Flare (rotating beams) ---------- */
  const PS_BEAM = b_ps('beam', { kb: 0.25 }), PS_SOLAR = b_ps('solar', { kb: 0.35, burn: { t: 2, f: 0.25 } });
  function b_beamDraw(ctx, s, sx, sy) {
    const d = s.data; if (d.on <= 0) return;
    const k = Math.min(1, d.on / 0.15, d.left / 0.2), L = d.L, W = d.W * k;
    for (let i = 0; i < d.n; i++) {
      const a = d.a + i * TAU / d.n;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.translate(Math.round(sx), Math.round(sy)); ctx.rotate(a);
      ctx.globalAlpha = 0.22; ctx.fillStyle = d.c1; ctx.fillRect(4, -W, L, W * 2);
      ctx.globalAlpha = 0.5; ctx.fillStyle = d.c1; ctx.fillRect(4, -W / 2, L, W);
      ctx.globalAlpha = 0.95; ctx.fillStyle = '#fffbe8'; ctx.fillRect(4, -Math.max(0.5, W / 5), L, Math.max(1, W / 2.5));
      // sparkle at the tip
      ctx.globalAlpha = 0.8; ctx.fillRect(L + 2, -1, 2, 2);
      ctx.restore();
    }
  }
  function b_beamWeapon(w, P, dt, S, o, ps) {
    const d = w.data;
    if (!d.s || d.s.data.gone) {
      d.s = Engine.spawnShot({ x: P.x, y: P.y, vx: 0, vy: 0, r: 0.1, dmg: 0, pierce: Infinity, life: 1e9, draw: b_beamDraw, rot: false, kb: 0, src: w.id, nohit: NOHIT, noHit: true, keep: true, area: 1,
        update: s => { s.x = G.P.x; s.y = G.P.y - 4; }, onEnd: s => { s.data.gone = true; }, data: { nohit: true, on: 0, left: 0, a: rand(0, TAU), n: 1, L: 0, W: 0, c1: o.c1 } });
    }
    const b = d.s.data, L = o.L * Math.sqrt(S.area), Wd = o.W * Math.sqrt(S.area);
    b.L = L; b.W = Wd; b.n = o.n + (S.amt - 1);
    b.a += dt * o.rot * S.spd;
    if (b.left > 0) {
      b.on += dt; b.left -= dt;
      d.tk = (d.tk || 0) - dt;
      // lights along the beam
      for (let i = 0; i < b.n; i++) { const a = b.a + i * TAU / b.n; for (let j = 1; j <= 3; j++) Fx.light(P.x + Math.cos(a) * L * j / 3, P.y - 4 + Math.sin(a) * L * j / 3, Wd * 4 + 8, o.c1, 0.5); }
      if (d.tk <= 0) {
        d.tk = 0.08; ps.dmg = S.dmg; ps.kbFrom = P;
        const now = G.time, cd = o.hitCd;
        Engine.inRadius(P.x, P.y - 4, L + 8, e => {
          if (e.dead || e.hidden) return; const ex = e.x - P.x, ey = e.y - P.y + 4;
          for (let i = 0; i < b.n; i++) {
            const a = b.a + i * TAU / b.n, c = Math.cos(a), sn = Math.sin(a), t = ex * c + ey * sn;
            if (t < 0 || t > L + e.r) continue;
            if (Math.abs(ex * sn - ey * c) > Wd + e.r) continue;
            const ed = e.data || (e.data = {}); const k = 'bm_' + w.id;
            if ((ed[k] || 0) > now) return;
            ed[k] = now + cd; ps.x = P.x; ps.y = P.y; Combat.hit(e, ps); return;
          }
        });
      }
      if (b.left <= 0) { b.on = 0; w.t = 0; }
    } else {
      w.t += dt;
      if (w.t >= S.cd) { b.on = 0.0001; b.left = o.on * S.dur; b_snd('shrine', { vol: 0.25, pitch: 1.8 }); }
    }
  }
  defW({
    id: 'beam', name: 'Sun Lens', noun: 'beam', evoWith: 'biltong', evoTo: 'solar',
    desc: 'Focuses a sweeping beam of sunlight that circles around you.',
    base: { dmg: 10, cd: 2.3, amt: 1, area: 1, spd: 1, dur: 1 },
    up: [{ dmg: 4 }, { area: 0.25 }, { dur: 0.3 }, { dmg: 5 }, { amt: 1 }, { spd: 0.3 }, { dmg: 6 }],
    fire(w, P, dt) { b_beamWeapon(w, P, dt, ws(w, P), { L: 78, W: 3, rot: 1.8, on: 3.2, hitCd: 0.3, n: 1, c1: '#ffd84a' }, PS_BEAM); }
  });
  defW({
    id: 'solar', name: 'Solar Flare', isEvo: true, from: 'beam',
    desc: 'Twin flare beams, far wider and longer, that set the night on fire.',
    base: { dmg: 26, cd: 0.9, amt: 1, area: 1, spd: 1, dur: 1 },
    fire(w, P, dt) { b_beamWeapon(w, P, dt, ws(w, P), { L: 140, W: 9, rot: 2.1, on: 6, hitCd: 0.25, n: 2, c1: '#ff9a3c' }, PS_SOLAR); }
  });

  /* ---------- Taxi Hooter → Taxi Rank Chorus (Drico only) ---------- */
  function b_waveUpd(s, dt) {
    const d = s.data; d.t += dt; const p = Math.min(1, d.t / d.T), rr = d.R * easeOut(p);
    d.rr = rr; const ps = d.ps; ps.dmg = d.dmg; ps.kb = d.kb; ps.kbFrom = d; ps.x = d.x; ps.y = d.y;
    Engine.inRadius(d.x, d.y, rr + 6, e => {
      if (e.dead || e.hidden || d.hit.indexOf(e) >= 0) return;
      const dd = dist(d.x, d.y, e.x, e.y); if (dd > rr + e.r) return;
      if (d.spread < TAU) { let da = Math.atan2(e.y - d.y, e.x - d.x) - d.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) > d.spread / 2 + 0.15) return; }
      d.hit.push(e); Combat.hit(e, ps);
    });
    if (p >= 1) s.life = 0;
  }
  /** neon sound wave: a glowing filled cone/disc, three thick bright arcs and a trailing ripple */
  function b_waveDraw(ctx, s, sx, sy) {
    const d = s.data, p = Math.min(1, d.t / d.T), rr = d.rr || 1, fade = 1 - p * p;
    const ox = sx + (d.x - s.x), oy = sy + (d.y - s.y), full = d.spread >= TAU, a0 = d.ang - d.spread / 2, a1 = d.ang + d.spread / 2;
    const arc = r => { ctx.beginPath(); if (full) ctx.arc(ox, oy, r, 0, TAU); else ctx.arc(ox, oy, r, a0, a1); };
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // soft body of the wave
    ctx.globalAlpha = 0.16 * fade; ctx.fillStyle = d.c2; ctx.beginPath();
    if (full) { ctx.arc(ox, oy, rr, 0, TAU); ctx.arc(ox, oy, Math.max(0, rr - 14), 0, TAU, true); } else { ctx.moveTo(ox, oy); ctx.arc(ox, oy, rr, a0, a1); ctx.closePath(); }
    ctx.fill();
    // thick neon arcs: outer glow, bright band, hot core
    const cols = d.cols || [d.c1, d.c2, d.c1];
    for (let k = 0; k < 3; k++) {
      const r = rr - k * 7 - Math.sin(d.t * 40 + k) * 1.2; if (r <= 3) continue; // ripple
      ctx.strokeStyle = cols[k % cols.length];
      ctx.globalAlpha = 0.35 * fade; ctx.lineWidth = 5 - k; arc(r); ctx.stroke();
      ctx.globalAlpha = (0.95 - k * 0.22) * fade; ctx.lineWidth = Math.max(1, 3 - k); arc(r); ctx.stroke();
    }
    ctx.globalAlpha = fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; arc(rr); ctx.stroke();
    ctx.restore();
  }
  function b_wave(P, S, o) {
    const a = b_face(P);
    Fx.ring(P.x, P.y - 3, o.spread >= TAU ? o.R * 0.5 : 18, o.c1, 0.25, { w: 2 }); Fx.light(P.x, P.y - 3, o.R, o.c2, 0.8);
    Engine.spawnShot({ x: P.x, y: P.y, vx: 0, vy: 0, r: 0.1, dmg: 0, pierce: Infinity, life: 2, draw: b_waveDraw, rot: false, kb: 0, src: o.src, nohit: NOHIT, noHit: true, keep: true, area: 1,
      update: b_waveUpd, data: { nohit: true, t: 0, T: o.T, R: o.R * Math.sqrt(S.area), x: P.x, y: P.y - 3, ang: a, spread: o.spread, dmg: S.dmg, kb: o.kb + (S.kb || 0),
        hit: [], ps: b_ps(o.src), c1: o.c1, c2: o.c2, cols: o.cols } });
  }
  defW({
    id: 'hooter', name: 'Taxi Hooter', noun: 'blast', evoWith: 'piggy', evoTo: 'taxirank', owner: 'drico',
    desc: 'Drico leans on the hooter: a cone of sound that blasts enemies back.',
    base: { dmg: 19, cd: 1.3, amt: 1, area: 1, spd: 1, dur: 1, kb: 0 },
    up: [{ dmg: 7 }, { area: 0.25 }, { cdM: 0.85 }, { amt: 1 }, { dmg: 9 }, { area: 0.25 }, { kb: 1.5 }],
    fire(w, P, dt) {
      b_burst(w, P, dt, ws(w, P), 0.18, (i, S) => {
        b_wave(P, S, { src: 'hooter', T: 0.42, R: 94, spread: 1.5, kb: 3.5, c1: '#fff36a', c2: '#ff4fd8', cols: ['#fff36a', '#ff4fd8', '#4ff0ff'] });
        b_sndT('hooter', 0.15, { vol: 0.7, pitch: rand(0.95, 1.05) }); Fx.shake(1);
      });
    }
  });
  defW({
    id: 'taxirank', name: 'Taxi Rank Chorus', isEvo: true, from: 'hooter',
    desc: 'The whole rank joins in: rolling 360° shockwaves that clear the road.',
    base: { dmg: 26, cd: 1.5, amt: 2, area: 1, spd: 1, dur: 1, kb: 0 },
    fire(w, P, dt) {
      b_burst(w, P, dt, ws(w, P), 0.22, (i, S) => {
        b_wave(P, S, { src: 'taxirank', T: 0.55, R: 118, spread: TAU, kb: 4.5, c1: i % 2 ? '#4ff0ff' : '#ff4fd8', c2: '#fff36a', cols: i % 2 ? ['#4ff0ff', '#fff36a', '#ff4fd8'] : ['#ff4fd8', '#fff36a', '#4ff0ff'] });
        Fx.ring(P.x, P.y - 3, 118 * Math.sqrt(S.area), i % 2 ? '#4ff0ff' : '#ff4fd8', 0.5, { w: 3 });
        b_sndT('hooter', 0.12, { vol: 0.8, pitch: 0.8 + 0.12 * i }); Fx.shake(1.2);
      });
    }
  });
  C.WEAPONS = W;
  C.BASE_WEAPONS = ['sling', 'embers', 'boomerang', 'storm', 'dust', 'thorns'];

  /* ================================================================== PASSIVES ================================================================== */
  const PA = {};
  [
    ['biltong', 'Biltong', 'might', 0.10, 'Damage +10%'],
    ['hide', 'Kudu Hide', 'armor', 1, 'Armor +1 (less damage taken)'],
    ['rusks', 'Rusks', 'maxhp', 0.20, 'Max HP +20%'],
    ['rooibos', 'Rooibos', 'recovery', 0.2, 'Recover +0.2 HP per second'],
    ['coffee', 'Moer Coffee', 'cooldown', -0.08, 'Weapons fire 8% faster'],
    ['hat', 'Wide Brim Hat', 'area', 0.10, 'Area +10%'],
    ['band', 'Rubber Band', 'speed', 0.10, 'Projectile speed +10%'],
    ['hourglass', 'Hourglass', 'duration', 0.10, 'Effects last 10% longer'],
    ['pockets', 'Extra Pockets', 'amount', 1, 'One more projectile', 2],
    ['veldskoen', 'Veldskoene', 'move', 0.10, 'Move speed +10%'],
    ['magnet', 'Magnet', 'magnet', 0.25, 'Pickup radius +25%'],
    ['coin', 'Lucky Coin', 'luck', 0.10, 'Luck +10%'],
    ['mapbook', 'Map Book', 'growth', 0.08, 'XP gain +8%'],
    ['piggy', 'Piggy Bank', 'greed', 0.15, 'Gold gain +15%']
  ].forEach(([id, name, stat, per, desc, max]) => { PA[id] = { id, name, desc, icon: 'icon_' + id, max: max || 5, stat, per }; });
  C.PASSIVES = PA;

  /* ================================================================== BOONS ================================================================== */
  const pct = v => Math.round(v * 100) + '%';
  const BO = {};
  [
    ['might', 'Might', 0.05, v => '+' + pct(v) + ' damage'],
    ['area', 'Reach', 0.05, v => '+' + pct(v) + ' area'],
    ['cooldown', 'Haste', -0.03, v => '−' + pct(-v) + ' cooldown'],
    ['speed', 'Velocity', 0.07, v => '+' + pct(v) + ' projectile speed'],
    ['duration', 'Endurance', 0.06, v => '+' + pct(v) + ' duration'],
    ['move', 'Swiftness', 0.05, v => '+' + pct(v) + ' move speed'],
    ['maxhp', 'Vigour', 0.10, v => '+' + pct(v) + ' max HP (and heal)'],
    ['recovery', 'Mending', 0.15, v => '+' + (Math.round(v * 100) / 100) + ' HP/s'],
    ['armor', 'Toughness', 1, v => '+' + Math.round(v) + ' armor'],
    ['magnet', 'Pull', 0.15, v => '+' + pct(v) + ' pickup radius'],
    ['luck', 'Fortune', 0.06, v => '+' + pct(v) + ' luck'],
    ['growth', 'Wisdom', 0.05, v => '+' + pct(v) + ' XP'],
    ['greed', 'Greed', 0.08, v => '+' + pct(v) + ' gold'],
    ['crit', 'Precision', 0.03, v => '+' + pct(v) + ' crit chance'],
    ['critDmg', 'Ferocity', 0.15, v => '+' + pct(v) + ' crit damage']
  ].forEach(([stat, name, base, fmt]) => { BO[stat] = { stat, name, icon: 'icon_st_' + stat, base, fmt }; });
  /** value of a boon at a rarity (armor rounds) */
  C.boonValue = (stat, rarity, k) => { const b = BO[stat]; let v = b.base * C.rarityOf(rarity).mult * (k || 1); if (stat === 'armor') v = Math.max(1, Math.round(v)); else v = Math.round(v * 1000) / 1000; return v; };
  C.BOONS = BO;

  /* ================================================================== STATUS (used by Combat) ================================================================== */
  // per-enemy timers kept in e.data: frz (seconds frozen) — Run.update ticks them.

  /* ================================================================== ENEMIES ================================================================== */
  const EN = {};
  function defE(o) { o.spr = o.spr || 'en_' + o.id; EN[o.id] = o; return o; }
  defE({ id: 'gloomling', name: 'Gloomling', hp: 8, spd: 30, dmg: 5, xp: 1, r: 5, ai: 'chase', frames: 4 });
  defE({ id: 'duskbat', name: 'Dusk Bat', hp: 6, spd: 44, dmg: 5, xp: 1, r: 4, ai: 'zigzag', fly: true, frames: 3 });
  defE({ id: 'thornback', name: 'Thornback', hp: 26, spd: 23, dmg: 8, xp: 2, r: 7, ai: 'chase', kbRes: 0.5, frames: 4 });
  defE({ id: 'jackal', name: 'Shadow Jackal', hp: 14, spd: 46, dmg: 5, xp: 1, r: 6, ai: 'pack', frames: 4, pack: 3 });
  defE({ id: 'golem', name: 'Ironstone Golem', hp: 110, spd: 15, dmg: 8, xp: 4, r: 10, ai: 'chase', kbRes: 0.85, mass: 4, frames: 4, w: 0.55, cap: 14 });
  defE({ id: 'crow', name: 'Night Crow', hp: 7, spd: 50, dmg: 5, xp: 1, r: 4, ai: 'zigzag', fly: true, frames: 3 });
  defE({ id: 'scarecrow', name: 'Straw Wight', hp: 26, spd: 22, dmg: 8, xp: 2, r: 7, ai: 'ranged', kbRes: 0.4, frames: 3, w: 0.3, shot: { dmg: 3, spd: 60, every: 5.2 } });
  defE({ id: 'mole', name: 'Dune Mole', hp: 22, spd: 34, dmg: 7, xp: 2, r: 6, ai: 'burrow', frames: 3 });
  defE({ id: 'scorpion', name: 'Ochre Scorpion', hp: 24, spd: 30, dmg: 7, xp: 2, r: 6, ai: 'dash', kbRes: 0.3, frames: 4 });
  defE({ id: 'tumbleweed', name: 'Tumbleweed', hp: 18, spd: 72, dmg: 8, xp: 1, r: 6, ai: 'cross', kbRes: 0.3, frames: 4 });
  defE({ id: 'wraith', name: 'Veld Wraith', hp: 20, spd: 34, dmg: 8, xp: 2, r: 6, ai: 'chase', ghost: true, frames: 3 });
  defE({ id: 'imp', name: 'Frost Imp', hp: 16, spd: 38, dmg: 8, xp: 2, r: 5, ai: 'ranged', frames: 3, w: 0.3, shot: { dmg: 3, spd: 66, every: 5 } });
  defE({ id: 'baboon', name: 'Pass Baboon', hp: 24, spd: 50, dmg: 4, xp: 2, r: 6, ai: 'thief', frames: 4 });
  defE({ id: 'crab', name: 'Rock Crab', hp: 32, spd: 28, dmg: 8, xp: 2, r: 6, ai: 'sideways', kbRes: 0.5, frames: 3 });
  defE({ id: 'gull', name: 'Storm Gull', hp: 10, spd: 66, dmg: 6, xp: 1, r: 5, ai: 'cross', fly: true, frames: 3 });
  defE({ id: 'mist', name: 'Sea Mist', hp: 40, spd: 26, dmg: 9, xp: 3, r: 8, ai: 'chase', ghost: true, frames: 3 });
  defE({ id: 'mistling', name: 'Mistling', hp: 9, spd: 44, dmg: 5, xp: 1, r: 4, ai: 'chase', ghost: true, frames: 3 });
  // internal: frost serpent body segment (damage is redirected to the head)
  defE({ id: 'wyrmseg', name: 'Pass Wyrm', spr: 'boss_wyrm_seg', hp: 1e9, spd: 0, dmg: 9, xp: 0, r: 11, ai: 'chase', kbRes: 1, mass: 99, hidden: false, internal: true, frames: 2,
    update(e, dt) {
      const h = e.data.head; if (!h || h.dead) { if (!e.dead) Engine.kill(e); return; }
      const tr = h.data.trail; if (!tr || !tr.length) return;
      const k = Math.min(tr.length - 1, (e.data.idx + 1) * 5), pt = tr[k];
      e.vx = (pt[0] - e.x) / dt; e.vy = (pt[1] - e.y) / dt; e.x = pt[0]; e.y = pt[1]; e.kbx = 0; e.kby = 0; if (Math.abs(e.vx) > 3) e.flip = e.vx < 0;
    } });

  /* The Sea Mist splits into three mistlings when it dies. */
  EN.mist.onDeath = function (e) {
    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3 + rand(-0.3, 0.3);
      const m = Run.spawnFoe('mistling', e.x + Math.cos(a) * 8, e.y + Math.sin(a) * 8, { noDrop: true });
      if (m) { m.kbx = Math.cos(a) * 80; m.kby = Math.sin(a) * 80; }
    }
    Fx.burst(e.x, e.y, { n: 8, colors: ['#cfe6f0', '#9fbfd0'], spd: 40, life: 0.5, size: 2 });
  };
  /* Ranged foes: tell the Engine's 'ranged' AI how fast their shots fly and how far they keep. */
  EN.scarecrow.init = e => { e.data.shotSpd = 66; e.data.range = 78; };
  EN.imp.init = e => { e.data.shotSpd = 84; e.data.range = 64; };
  C.ENEMIES = EN;

  /* ================================================================== BOSSES ================================================================== */
  /* Telegraph marks: a no-hit shot that draws the danger zone, fills up over `delay` (≥ 0.8 s), then resolves.
     shape: 'circle' {x,y,r} | 'line' {x,y,x2,y2,w} | 'cone' {x,y,r,ang,spread} | 'band' {y,w} (horizontal, full view) */
  const WARN_C = '#ff3b6b';
  function b_warnUpd(s, dt) {
    const d = s.data, o = d.o; d.t += dt;
    if (o.follow && !d.fired && d.boss && !d.boss.dead) { o.x = d.boss.x; o.y = d.boss.y; }
    if (!d.fired && d.t >= o.delay) {
      d.fired = true; const P = G.P;
      if (P && o.dmg > 0 && b_inShape(o, P.x, P.y, P.r || 6)) Run.hurt(o.dmg, d.src);
      if (o.fire) try { o.fire(o); } catch (e) { console.error('warn fire', e); }
    }
  }
  function b_inShape(o, px, py, pr) {
    if (o.shape === 'circle') return dist2(px, py, o.x, o.y) < (o.r + pr * 0.6) * (o.r + pr * 0.6);
    if (o.shape === 'band') return Math.abs(py - o.y) < o.w / 2 + pr * 0.5;
    if (o.shape === 'line') {
      const dx = o.x2 - o.x, dy = o.y2 - o.y, l2 = dx * dx + dy * dy || 1;
      const t = clamp(((px - o.x) * dx + (py - o.y) * dy) / l2, 0, 1), qx = o.x + dx * t, qy = o.y + dy * t;
      return dist2(px, py, qx, qy) < (o.w / 2 + pr * 0.5) * (o.w / 2 + pr * 0.5);
    }
    if (o.shape === 'cone') {
      if (dist2(px, py, o.x, o.y) > (o.r + pr) * (o.r + pr)) return false;
      let da = Math.atan2(py - o.y, px - o.x) - o.ang; da = Math.atan2(Math.sin(da), Math.cos(da));
      return Math.abs(da) < o.spread / 2;
    }
    return false;
  }
  function b_warnDraw(ctx, s, sx, sy) {
    const d = s.data, o = d.o, p = Math.min(1, d.t / o.delay);
    const ox = sx - s.x, oy = sy - s.y; // world → screen offset
    const pulse = 0.55 + 0.45 * Math.sin(d.t * 18);
    ctx.save();
    if (d.fired) { ctx.globalAlpha = Math.max(0, 1 - (d.t - o.delay) / 0.3) * 0.6; ctx.fillStyle = o.flash || '#ffffff'; }
    const path = () => {
      ctx.beginPath();
      if (o.shape === 'circle') ctx.arc(o.x + ox, o.y + oy, o.r, 0, TAU);
      else if (o.shape === 'cone') { ctx.moveTo(o.x + ox, o.y + oy); ctx.arc(o.x + ox, o.y + oy, o.r, o.ang - o.spread / 2, o.ang + o.spread / 2); ctx.closePath(); }
      else if (o.shape === 'band') ctx.rect(ox + G.P.x - 400, o.y + oy - o.w / 2, 800, o.w);
      else if (o.shape === 'line') {
        const a = Math.atan2(o.y2 - o.y, o.x2 - o.x), nx = -Math.sin(a) * o.w / 2, ny = Math.cos(a) * o.w / 2;
        ctx.moveTo(o.x + ox + nx, o.y + oy + ny); ctx.lineTo(o.x2 + ox + nx, o.y2 + oy + ny); ctx.lineTo(o.x2 + ox - nx, o.y2 + oy - ny); ctx.lineTo(o.x + ox - nx, o.y + oy - ny); ctx.closePath();
      }
    };
    if (d.fired) { path(); ctx.fill(); ctx.restore(); return; }
    // base zone
    ctx.globalAlpha = 0.16 + 0.1 * pulse; ctx.fillStyle = WARN_C; path(); ctx.fill();
    ctx.globalAlpha = 0.6 + 0.4 * pulse; ctx.strokeStyle = WARN_C; ctx.lineWidth = 1; path(); ctx.stroke();
    // fill-up progress
    ctx.globalAlpha = 0.32; ctx.fillStyle = '#ff7a96';
    ctx.beginPath();
    if (o.shape === 'circle') { ctx.arc(o.x + ox, o.y + oy, Math.max(0.5, o.r * p), 0, TAU); ctx.fill(); }
    else if (o.shape === 'cone') { ctx.moveTo(o.x + ox, o.y + oy); ctx.arc(o.x + ox, o.y + oy, Math.max(0.5, o.r * p), o.ang - o.spread / 2, o.ang + o.spread / 2); ctx.closePath(); ctx.fill(); }
    else if (o.shape === 'band') { ctx.rect(ox + G.P.x - 400, o.y + oy - o.w / 2 * p, 800, o.w * p); ctx.fill(); }
    else if (o.shape === 'line') {
      const a = Math.atan2(o.y2 - o.y, o.x2 - o.x), nx = -Math.sin(a) * o.w / 2, ny = Math.cos(a) * o.w / 2;
      const ex = lerp(o.x, o.x2, p), ey = lerp(o.y, o.y2, p);
      ctx.moveTo(o.x + ox + nx, o.y + oy + ny); ctx.lineTo(ex + ox + nx, ey + oy + ny); ctx.lineTo(ex + ox - nx, ey + oy - ny); ctx.lineTo(o.x + ox - nx, o.y + oy - ny); ctx.closePath(); ctx.fill();
    }
    // exclamation marks for big zones
    if (o.shape !== 'band' && (o.r || o.w || 0) > 20) { ctx.globalAlpha = pulse; ctx.fillStyle = '#ffe0e8'; const cx = (o.shape === 'line' ? (o.x + o.x2) / 2 : o.x) + ox, cy = (o.shape === 'line' ? (o.y + o.y2) / 2 : o.y) + oy; ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 5, 2, 6); ctx.fillRect(Math.round(cx) - 1, Math.round(cy) + 3, 2, 2); }
    ctx.restore();
  }
  /** spawn a telegraph mark. o: {shape, x,y, r|x2,y2,w|ang,spread, delay (≥0.8), dmg, fire(o)?} */
  C.warn = function (o, src) {
    o.delay = Math.max(0.8, o.delay || 1);
    // anchor the mark at the hero (always on screen, so it is never culled); the draw hook maps world → screen from it
    const P = G.P, sx = P ? P.x : o.x, sy = P ? P.y : o.y;
    b_sndT('warn', 0.25, { vol: 0.35 });
    return Engine.spawnShot({ x: sx, y: sy, vx: 0, vy: 0, r: 0.1, dmg: 0, pierce: Infinity, life: o.delay + 0.32, draw: b_warnDraw, rot: false, kb: 0, src: 'warn', nohit: NOHIT, noHit: true, keep: true, area: 1,
      update: b_warnUpd, data: { nohit: true, o, t: 0, fired: false, boss: src && src.boss ? src : null, src: src || { boss: true, dmg: o.dmg, data: {} } } });
  };
  function b_foeRing(x, y, n, spd, dmg, a0, life) {
    for (let i = 0; i < n; i++) { const a = (a0 || 0) + i * TAU / n; Engine.spawnFoeShot({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: 3, dmg, life: life || 4, spr: 'shot_foe', color: '#ff3b6b' }); }
  }
  function b_foeFan(x, y, ang, spread, n, spd, dmg, life) {
    for (let i = 0; i < n; i++) { const a = ang - spread / 2 + spread * (n > 1 ? i / (n - 1) : 0.5); Engine.spawnFoeShot({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: 3, dmg, life: life || 3, spr: 'shot_foe', color: '#ff3b6b' }); }
  }
  /* boss brain: attacks are functions (e, act, dt) → true when finished */
  function b_brain(e, dt, attacks) {
    const d = e.data;
    if (d.cd == null) { d.cd = 2.2; d.ai = (Math.random() * attacks.length) | 0; }
    if (d.act) { d.act.t += dt; e.tell = d.act.t < 0.9 ? 1 : 0; let done = false; try { done = d.act.fn(e, d.act, dt); } catch (er) { console.error('boss', er); done = true; } if (done) { d.act = null; e.tell = 0; d.cd = e.hp < e.maxHp * 0.5 ? 1.5 : 2.3; } return true; }
    d.cd -= dt; if (d.cd <= 0 && G.P) { const fn = attacks[d.ai++ % attacks.length]; d.act = { fn, t: 0, step: 0 }; }
    return false;
  }
  /** boss steering: update hooks move the enemy themselves (the Engine skips integration + knockback for them) */
  function b_bossMove(e, dt, spd, keep) {
    const P = G.P; if (!P) return;
    const dx = P.x - e.x, dy = P.y - e.y, l = Math.hypot(dx, dy) || 1;
    const lead = l > 200 ? 2.6 : l > 110 ? 1.4 : 1; // leash: the boss never loses the hero
    if (G.freezeT > 0) spd *= 0.35;
    if (l > (keep || 0)) { e.vx = dx / l * spd * lead; e.vy = dy / l * spd * lead; } else { e.vx = (e.vx || 0) * 0.9; e.vy = (e.vy || 0) * 0.9; }
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (Math.abs(dx) > 2) e.flip = dx < 0;
  }
  const b_dmgMul = () => (G.stage && G.stage.dmg) || 1;
  const BOSS = {};
  function b_summonRing(type, n, R) {
    const P = G.P; for (let i = 0; i < n; i++) { const a = i * TAU / n; Run.spawnFoe(type, P.x + Math.cos(a) * R, P.y + Math.sin(a) * R, {}); }
  }

  /* ---- The Jacaranda Treant ---- */
  BOSS.treant = {
    id: 'treant', name: 'The Jacaranda Treant', spr: 'boss_treant', hp: 900, spd: 40, dmg: 16, r: 20, kbRes: 0.95, frames: 3,
    update(e, dt) {
      if (!b_brain(e, dt, BOSS.treant.attacks)) b_bossMove(e, dt, e.spd, 20); else b_bossMove(e, dt, e.spd * 0.3, 40);
      if (Math.random() < 0.08) Fx.burst(e.x + rand(-14, 14), e.y - 20, { n: 1, colors: ['#b28cff', '#e0c8ff'], spd: 10, life: 1.2, size: 1, grav: 12 });
    },
    attacks: [
      // Root eruption: rings of roots under and around the hero
      (e, a) => {
        if (a.step === 0) { a.step = 1; const P = G.P, dm = 20 * b_dmgMul();
          C.warn({ shape: 'circle', x: P.x, y: P.y, r: 18, delay: 1.0, dmg: dm, fire: o => b_rootFx(o) }, e);
          for (let i = 0; i < 4; i++) { const ang = i * TAU / 4 + rand(-0.4, 0.4), r = rand(34, 52); C.warn({ shape: 'circle', x: P.x + Math.cos(ang) * r, y: P.y + Math.sin(ang) * r, r: 16, delay: 1.25, dmg: dm, fire: o => b_rootFx(o) }, e); } }
        return a.t > 1.6;
      },
      // Petal storm: wind-up ring at the treant, then a ring of petals (two waves)
      (e, a) => {
        if (a.step === 0) { a.step = 1; C.warn({ shape: 'circle', x: e.x, y: e.y, r: 30, delay: 1.0, dmg: 0, follow: false }, e); }
        if (a.step === 1 && a.t > 1.0) { a.step = 2; b_foeRing(e.x, e.y - 8, 16, 55, 9 * b_dmgMul(), rand(0, 1)); b_snd('whoosh', { vol: 0.5, pitch: 0.7 }); }
        if (a.step === 2 && a.t > 1.7) { a.step = 3; b_foeRing(e.x, e.y - 8, 16, 45, 9 * b_dmgMul(), rand(0, 1)); }
        return a.t > 2.2;
      },
      // Seed call: gloomlings sprout in a loose ring
      (e, a) => { if (a.step === 0) { a.step = 1; b_summonRing('gloomling', 10, 90); Fx.flash('#b28cff', 0.15); b_snd('boss', { vol: 0.4, pitch: 1.4 }); } return a.t > 0.8; }
    ]
  };
  function b_rootFx(o) { Fx.burst(o.x, o.y, { n: 8, colors: ['#5a3a2a', '#8a5a3a', '#b28cff'], spd: 50, life: 0.45, size: 2, grav: 80 }); Fx.shake(0.8); b_sndT('thud', 0.05, { vol: 0.4 }); }

  /* ---- The Harvester ---- */
  BOSS.harvester = {
    id: 'harvester', name: 'The Harvester', spr: 'boss_harvester', hp: 800, spd: 44, dmg: 18, r: 18, kbRes: 0.95, frames: 3,
    update(e, dt) { if (!b_brain(e, dt, BOSS.harvester.attacks)) b_bossMove(e, dt, e.spd, 24); else b_bossMove(e, dt, e.spd * 0.25, 40); },
    attacks: [
      // Scythe sweep: wide cone toward the hero
      (e, a) => {
        if (a.step === 0) { a.step = 1; const P = G.P; a.ang = angleTo(e.x, e.y, P.x, P.y);
          C.warn({ shape: 'cone', x: e.x, y: e.y, r: 78, ang: a.ang, spread: 1.9, delay: 1.05, dmg: 26 * b_dmgMul(),
            fire: o => { Fx.burst(o.x + Math.cos(o.ang) * 40, o.y + Math.sin(o.ang) * 40, { n: 14, colors: ['#ffe08a', '#c8a040', '#ffffff'], spd: 90, life: 0.4, size: 1 }); Fx.shake(1.4); b_snd('whoosh', { vol: 0.7, pitch: 0.6 }); } }, e); }
        return a.t > 1.5;
      },
      // Hay bales: three lobbed impacts that track the hero
      (e, a) => {
        const P = G.P;
        if (a.step < 3 && a.t > a.step * 0.45) { a.step++; C.warn({ shape: 'circle', x: P.x + (P.vx || 0) * 0.3, y: P.y + (P.vy || 0) * 0.3, r: 20, delay: 0.95, dmg: 18 * b_dmgMul(),
          fire: o => { Fx.burst(o.x, o.y, { n: 10, colors: ['#e8c060', '#a08030'], spd: 60, life: 0.5, size: 2, grav: 60 }); Fx.shake(1); b_sndT('thud', 0.05, { vol: 0.5 }); } }, e); }
        return a.t > 2.4;
      },
      // Crow call: a murder of crows from the edges
      (e, a) => { if (a.step === 0) { a.step = 1; for (let i = 0; i < 9; i++) { const p = Engine.spawnRing(); Run.spawnFoe('crow', p.x, p.y, {}); } b_snd('boss', { vol: 0.4, pitch: 1.6 }); } return a.t > 0.8; }
    ]
  };

  /* ---- The Koppie Colossus ---- */
  BOSS.colossus = {
    id: 'colossus', name: 'The Koppie Colossus', spr: 'boss_colossus', hp: 1000, spd: 34, dmg: 22, r: 24, kbRes: 1, frames: 3,
    update(e, dt) {
      const d = e.data;
      if (d.charge > 0) { d.charge -= dt; e.vx = d.cvx; e.vy = d.cvy; e.x += e.vx * dt; e.y += e.vy * dt; e.tell = 0; if (Math.random() < 0.6) Fx.burst(e.x, e.y + 10, { n: 2, colors: ['#a0603a', '#d09060'], spd: 30, life: 0.4, size: 2 }); return; }
      if (!b_brain(e, dt, BOSS.colossus.attacks)) b_bossMove(e, dt, e.spd, 26); else b_bossMove(e, dt, 0, 999);
    },
    attacks: [
      // Ground slam around itself
      (e, a) => {
        if (a.step === 0) { a.step = 1; C.warn({ shape: 'circle', x: e.x, y: e.y, r: 66, delay: 1.25, dmg: 30 * b_dmgMul(), follow: true,
          fire: o => { Fx.shake(3); Fx.ring(o.x, o.y, 66, '#ffb070', 0.4); Fx.burst(o.x, o.y, { n: 20, colors: ['#a0603a', '#d09060', '#ffe0a0'], spd: 110, life: 0.5, size: 2, grav: 60 }); b_snd('explode', { vol: 0.7, pitch: 0.5 }); try { Haptic.buzz(25); } catch (x) {} } }, e); }
        return a.t > 1.7;
      },
      // Boulder rain around the hero
      (e, a) => {
        const P = G.P;
        if (a.step < 6 && a.t > a.step * 0.18) { a.step++; const ang = rand(0, TAU), r = a.step === 1 ? 0 : rand(20, 70);
          C.warn({ shape: 'circle', x: P.x + Math.cos(ang) * r, y: P.y + Math.sin(ang) * r, r: 17, delay: 1.0, dmg: 20 * b_dmgMul(),
            fire: o => { Fx.burst(o.x, o.y, { n: 10, colors: ['#8a6a5a', '#c09070'], spd: 60, life: 0.45, size: 2, grav: 90 }); Fx.shake(1); b_sndT('thud', 0.05, { vol: 0.5, pitch: 0.7 }); } }, e); }
        return a.t > 2.3;
      },
      // Charge along a marked line
      (e, a) => {
        const P = G.P;
        if (a.step === 0) { a.step = 1; const ang = angleTo(e.x, e.y, P.x, P.y), L = 170; a.ang = ang;
          C.warn({ shape: 'line', x: e.x, y: e.y, x2: e.x + Math.cos(ang) * L, y2: e.y + Math.sin(ang) * L, w: 30, delay: 1.1, dmg: 0 }, e); }
        if (a.step === 1 && a.t > 1.1) { a.step = 2; const d = e.data; d.charge = 0.7; d.cvx = Math.cos(a.ang) * 240; d.cvy = Math.sin(a.ang) * 240; Fx.shake(1.5); b_snd('dash', { vol: 0.7, pitch: 0.5 }); }
        return a.t > 2.0;
      }
    ]
  };

  /* ---- The Pass Wyrm (segmented) ---- */
  BOSS.wyrm = {
    id: 'wyrm', name: 'The Pass Wyrm', spr: 'boss_wyrm', hp: 1500, spd: 50, dmg: 16, r: 15, kbRes: 1, frames: 3, segments: 10,
    update(e, dt) {
      const d = e.data, P = G.P;
      if (!d.segs) { d.segs = []; d.trail = []; d.wig = 0;
        // pre-fill the trail behind the head (away from the hero) so the body arrives stretched out
        const aw = Math.atan2(e.y - P.y, e.x - P.x); for (let i = 0; i < 80; i++) d.trail.push([e.x + Math.cos(aw) * i * 2, e.y + Math.sin(aw) * i * 2]);
        for (let i = 0; i < BOSS.wyrm.segments; i++) { const pt = d.trail[Math.min(79, (i + 1) * 5)]; const s = Run.spawnFoe('wyrmseg', pt[0], pt[1], { noDrop: true, raw: true, force: true }); if (s) { s.data.head = e; s.data.idx = i; s.boss = false; s.scale = 1 - i * 0.035; d.segs.push(s); } } }
      // serpentine movement
      d.wig += dt * 3;
      if (d.lunge > 0) { d.lunge -= dt; e.vx = d.lvx; e.vy = d.lvy; e.x += e.vx * dt; e.y += e.vy * dt; }
      else {
        const busy = b_brain(e, dt, BOSS.wyrm.attacks);
        const dx = P.x - e.x, dy = P.y - e.y, l = Math.hypot(dx, dy) || 1, sp = busy ? e.spd * 0.5 : e.spd * (l > 220 ? 2.5 : 1);
        const ang = Math.atan2(dy, dx) + Math.sin(d.wig) * 0.7;
        e.vx = Math.cos(ang) * sp; e.vy = Math.sin(ang) * sp; e.x += e.vx * dt; e.y += e.vy * dt;
      }
      if (Math.abs(e.vx) > 3) e.flip = e.vx < 0;
      const tr = d.trail, last = tr[0];
      if (!last || dist2(last[0], last[1], e.x, e.y) > 4) { tr.unshift([e.x, e.y]); if (tr.length > 80) tr.pop(); }
    },
    onDeath(e) { const segs = e.data.segs || []; segs.forEach((s, i) => C.later(0.06 * i, () => { if (!s.dead) { Fx.burst(s.x, s.y, { n: 10, colors: ['#bfe8ff', '#ffffff', '#6fa8d0'], spd: 60, life: 0.5, size: 2 }); Engine.kill(s); } })); },
    attacks: [
      // Frost breath: cone then a spray of ice
      (e, a) => {
        const P = G.P;
        if (a.step === 0) { a.step = 1; a.ang = angleTo(e.x, e.y, P.x, P.y); C.warn({ shape: 'cone', x: e.x, y: e.y, r: 90, ang: a.ang, spread: 0.9, delay: 1.0, dmg: 22 * b_dmgMul(),
          fire: o => { b_foeFan(o.x, o.y, o.ang, 0.9, 9, 110, 8 * b_dmgMul(), 1.4); Fx.burst(o.x + Math.cos(o.ang) * 30, o.y + Math.sin(o.ang) * 30, { n: 16, colors: ['#e0f6ff', '#9fdcff'], spd: 90, life: 0.4, size: 1 }); b_snd('freeze', { vol: 0.6, pitch: 0.6 }); } }, e); }
        return a.t > 1.5;
      },
      // Icicle rain
      (e, a) => {
        const P = G.P;
        if (a.step < 5 && a.t > a.step * 0.22) { a.step++; const ang = rand(0, TAU), r = a.step === 1 ? 0 : rand(25, 65);
          C.warn({ shape: 'circle', x: P.x + Math.cos(ang) * r, y: P.y + Math.sin(ang) * r, r: 15, delay: 0.95, dmg: 18 * b_dmgMul(),
            fire: o => { Fx.burst(o.x, o.y, { n: 10, colors: ['#e0f6ff', '#9fdcff', '#ffffff'], spd: 60, life: 0.4, size: 1, grav: 60 }); b_sndT('freeze', 0.05, { vol: 0.4, pitch: 1.3 }); } }, e); }
        return a.t > 2.2;
      },
      // Lunge: marked line, then the head (and body) whips through
      (e, a) => {
        const P = G.P;
        if (a.step === 0) { a.step = 1; a.ang = angleTo(e.x, e.y, P.x, P.y); const L = 190; C.warn({ shape: 'line', x: e.x, y: e.y, x2: e.x + Math.cos(a.ang) * L, y2: e.y + Math.sin(a.ang) * L, w: 26, delay: 1.1, dmg: 0 }, e); }
        if (a.step === 1 && a.t > 1.1) { a.step = 2; e.data.lunge = 0.75; e.data.lvx = Math.cos(a.ang) * 250; e.data.lvy = Math.sin(a.ang) * 250; b_snd('dash', { vol: 0.6, pitch: 0.7 }); }
        return a.t > 2.0;
      }
    ]
  };

  /* ---- The Southeaster (cloud spirit) ---- */
  function b_clothDraw(ctx, s, sx, sy) {
    const d = s.data, p = Math.min(1, d.t / d.T), ox = sx - s.x, oy = sy - s.y;
    const x0 = G.P.x - 200 + p * 400; ctx.save();
    for (let i = 0; i < 9; i++) { const xx = x0 - i * 10 + ox, yy = d.y + oy + Math.sin(i * 1.7 + d.t * 6) * 4; ctx.globalAlpha = 0.75 - i * 0.07; ctx.fillStyle = i % 2 ? '#e8f0ff' : '#ffffff'; ctx.beginPath(); ctx.arc(xx, yy, d.w / 2 + 2 - i * 0.6, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  BOSS.southeaster = {
    id: 'southeaster', name: 'The Southeaster', spr: 'boss_southeaster', hp: 700, spd: 34, dmg: 18, r: 24, kbRes: 1, frames: 4, fly: true, ghost: true, floorK: 0.7,
    update(e, dt) {
      const P = G.P, d = e.data; d.h = (d.h || 0) + dt;
      const busy = b_brain(e, dt, BOSS.southeaster.attacks);
      // hover above-ish the hero, drifting side to side
      const tx = P.x + Math.sin(d.h * 0.6) * 54, ty = P.y - 50 + Math.sin(d.h * 1.1) * 12;
      const dx = tx - e.x, dy = ty - e.y, l = Math.hypot(dx, dy) || 1, sp = (busy ? 0.5 : 1) * e.spd * (l > 200 ? 3 : 1);
      const v = Math.min(sp, l * 3); e.vx = dx / l * v; e.vy = dy / l * v; e.x += e.vx * dt; e.y += e.vy * dt; if (Math.abs(e.vx) > 3) e.flip = e.vx < 0;
      if (Math.random() < 0.15) Fx.burst(e.x + rand(-20, 20), e.y + 14, { n: 1, colors: ['#e8f0ff', '#b0c4e0'], spd: 12, life: 0.8, size: 2, grav: 20 });
    },
    attacks: [
      // The tablecloth rolls over the mountain — a band across the screen at the hero's height
      (e, a) => {
        const P = G.P;
        if (a.step === 0) { a.step = 1; a.y = P.y; C.warn({ shape: 'band', x: P.x, y: P.y, w: 34, delay: 1.3, dmg: 24 * b_dmgMul(),
          fire: o => { Engine.spawnShot({ x: G.P.x, y: o.y, vx: 0, vy: 0, r: 0.1, dmg: 0, pierce: Infinity, life: 0.6, draw: b_clothDraw, nohit: true, noHit: true, keep: true, src: 'warn', update: (s, dt) => { s.data.t += dt; s.x = G.P.x; }, data: { nohit: true, t: 0, T: 0.6, y: o.y, w: o.w } }); b_snd('whoosh', { vol: 0.8, pitch: 0.5 }); Fx.shake(1.2); } }, e); }
        return a.t > 1.8;
      },
      // Gale lines: three gusts toward the hero
      (e, a) => {
        const P = G.P;
        if (a.step === 0) { a.step = 1; const base = angleTo(e.x, e.y, P.x, P.y);
          for (let i = -1; i <= 1; i++) { const ang = base + i * 0.45, L = 220; C.warn({ shape: 'line', x: e.x, y: e.y, x2: e.x + Math.cos(ang) * L, y2: e.y + Math.sin(ang) * L, w: 16, delay: 1.1, dmg: 18 * b_dmgMul(),
            fire: o => { const ang2 = Math.atan2(o.y2 - o.y, o.x2 - o.x); for (let k = 0; k < 4; k++) Engine.spawnFoeShot({ x: o.x + Math.cos(ang2) * k * 10, y: o.y + Math.sin(ang2) * k * 10, vx: Math.cos(ang2) * 150, vy: Math.sin(ang2) * 150, r: 3, dmg: 8 * b_dmgMul(), life: 1.6, spr: 'shot_foe', color: '#ff3b6b' }); } }, e); }
          b_snd('whoosh', { vol: 0.5, pitch: 0.9 }); }
        return a.t > 1.6;
      },
      // Squall: rain circles + mists roll in
      (e, a) => {
        const P = G.P;
        if (a.step === 0) { a.step = 1; for (let i = 0; i < 5; i++) { const p = Engine.spawnRing(); Run.spawnFoe('mist', p.x, p.y, {}); } }
        if (a.step < 7 && a.t > (a.step - 1) * 0.2 + 0.2) { a.step++; const ang = rand(0, TAU), r = rand(0, 70);
          C.warn({ shape: 'circle', x: P.x + Math.cos(ang) * r, y: P.y + Math.sin(ang) * r, r: 14, delay: 0.9, dmg: 16 * b_dmgMul(),
            fire: o => { Fx.burst(o.x, o.y, { n: 8, colors: ['#bfe0ff', '#ffffff'], spd: 50, life: 0.35, size: 1, grav: 120 }); b_sndT('splash', 0.05, { vol: 0.4 }); } }, e); }
        return a.t > 2.3;
      }
    ]
  };
  C.BOSSES = BOSS;

  /* ================================================================== STAGES & WAVES ================================================================== */
  // Shared per-minute template; indices point into the stage roster (early → late). count = minimum on screen, every = spawn interval (s).
  const WAVE_T = [
    [0, [0], 22, 0.7], [1, [0, 1], 28, 0.8], [2, [0, 1, 2], 40, 0.75], [3, [0, 2, 3], 56, 0.7], [4, [0, 2, 3], 74, 0.65],
    [5, [2, 3, 4], 105, 0.55], [6, [0, 1, 3, 4], 150, 0.5], [7, [2, 3, 4], 185, 0.45], [8, [1, 3, 4], 225, 0.42], [9, [0, 1, 2, 3, 4], 280, 0.38],
    [10, [0, 3], 120, 0.6], [11, [1, 3], 150, 0.55], [12, [2, 4], 180, 0.5]
  ];
  // Timed events: swarms (line from one side), rings (encircle), elites, minibosses (2:30 / 5:00 / 7:30), boss at 10:00.
  const EVENT_T = [
    { t: 48, kind: 'swarm', r: 1, n: 18 }, { t: 105, kind: 'elite', r: 2 }, { t: 150, kind: 'mini', r: 2 }, { t: 200, kind: 'ring', r: 0, n: 36 },
    { t: 255, kind: 'elite', r: 3 }, { t: 300, kind: 'mini', r: 4 }, { t: 340, kind: 'swarm', r: 3, n: 22 }, { t: 392, kind: 'ring', r: 0, n: 64 },
    { t: 418, kind: 'elite', r: 4 }, { t: 450, kind: 'mini', r: 3 }, { t: 480, kind: 'swarm', r: 1, n: 46 }, { t: 525, kind: 'elite', r: 2 },
    { t: 545, kind: 'ring', r: 2, n: 50 }, { t: 572, kind: 'elite', r: 4 }, { t: 600, kind: 'boss' }, { t: 660, kind: 'ring', r: 0, n: 60 }, { t: 720, kind: 'swarm', r: 3, n: 40 }
  ];
  function b_stage(o) {
    o.waves = WAVE_T.map(([min, idx, count, every]) => ({ min, types: idx.map(i => o.roster[i]), count: Math.round(count * (o.countMul || 1)), every }));
    o.events = EVENT_T.map(ev => Object.assign({}, ev, ev.r != null ? { type: o.roster[ev.r] } : {}));
    if (o.extra) o.events = o.events.concat(o.extra).sort((a, b) => a.t - b.t);
    return o;
  }
  C.STAGES = [
    b_stage({ id: 'pretoria', name: 'Pretoria', sub: 'Jacaranda Night', night: 0.68, music: 'pretoria', ground: 'jacaranda', boss: 'treant', seed: 1101,
      roster: ['gloomling', 'duskbat', 'thornback', 'jackal', 'golem'], hp: 1.0, dmg: 1.0, spd: 1.0, gold: 1.0, xp: 1.0, countMul: 1.0, bonus: 100,
      blurb: 'Purple petals, street lamps and the first shadows of the trip.' }),
    b_stage({ id: 'freestate', name: 'Free State', sub: 'Sunflower Plains', night: 0.74, music: 'freestate', ground: 'sunflower', boss: 'harvester', seed: 2202,
      roster: ['gloomling', 'crow', 'mole', 'scarecrow', 'thornback'], hp: 1.4, dmg: 1.15, spd: 1.03, gold: 1.15, xp: 1.05, countMul: 1.0, bonus: 150,
      extra: [{ t: 280, kind: 'swarm', type: 'crow', n: 30 }],
      blurb: 'Endless dark gold fields. Something walks between the maize rows.' }),
    b_stage({ id: 'karoo', name: 'Great Karoo', sub: 'Starlit Desert', night: 0.62, music: 'karoo', ground: 'karoo', boss: 'colossus', seed: 3303,
      roster: ['scorpion', 'tumbleweed', 'jackal', 'wraith', 'golem'], hp: 1.8, dmg: 1.25, spd: 1.05, gold: 1.3, xp: 1.1, countMul: 1.05, bonus: 220,
      extra: [{ t: 130, kind: 'swarm', type: 'tumbleweed', n: 24 }, { t: 430, kind: 'swarm', type: 'tumbleweed', n: 40 }],
      blurb: 'A billion stars, red earth, and nothing for a hundred kilometres.' }),
    b_stage({ id: 'hexriver', name: 'Hex River Pass', sub: 'Frost Mountains', night: 0.72, music: 'hexriver', ground: 'frost', boss: 'wyrm', seed: 4404,
      roster: ['duskbat', 'baboon', 'wraith', 'imp', 'golem'], hp: 2.3, dmg: 1.4, spd: 1.07, gold: 1.5, xp: 1.15, countMul: 1.08, bonus: 300,
      extra: [{ t: 230, kind: 'swarm', type: 'baboon', n: 12 }],
      blurb: 'Snow on the peaks, ice on the road, and baboons after your gold.' }),
    b_stage({ id: 'cape', name: 'Cape Town', sub: 'Table Mountain', night: 0.6, music: 'cape', ground: 'fynbos', boss: 'southeaster', seed: 5505,
      roster: ['gull', 'crab', 'baboon', 'mist', 'scorpion'], hp: 2.9, dmg: 1.55, spd: 1.1, gold: 1.7, xp: 1.2, countMul: 1.12, bonus: 450,
      extra: [{ t: 170, kind: 'swarm', type: 'gull', n: 30 }, { t: 500, kind: 'ring', type: 'mist', n: 24 }],
      blurb: 'The last leg. The mountain wears its tablecloth tonight.' })
  ];
  C.stageById = id => C.STAGES.find(s => s.id === id) || C.STAGES[0];
  C.nextStage = id => { const i = C.STAGES.findIndex(s => s.id === id); return i >= 0 && i < C.STAGES.length - 1 ? C.STAGES[i + 1] : null; };

  /* ================================================================== HEROES ================================================================== */
  C.HEROES = {
    riaan: { id: 'riaan', name: 'Riaan', title: 'the Ranger', start: 'sling', perk: '+10% projectile speed. +1% damage every level.', stats: { speed: 0.10 }, perLevel: { might: 0.01 }, unlock: null, color: '#7ac46a' },
    thandi: { id: 'thandi', name: 'Thandi', title: 'the Storm-Caller', start: 'storm', perk: 'Weapons fire 8% faster.', stats: { cooldown: -0.08 }, unlock: { quest: 'q_beat_pretoria' }, color: '#8fb8ff' },
    koos: { id: 'koos', name: 'Oom Koos', title: 'the Braai Master', start: 'embers', perk: '+25 max HP, 5% slower.', stats: { hpFlat: 25, move: -0.05 }, unlock: { quest: 'q_kills_2500' }, color: '#ff9a3c' },
    lerato: { id: 'lerato', name: 'Lerato', title: 'the Scout', start: 'boomerang', perk: '+15% move speed and an extra dash.', stats: { move: 0.15, dash: 1 }, unlock: { quest: 'q_level_25' }, color: '#ffd25a' },
    zola: { id: 'zola', name: 'Zola', title: 'the Birder', start: 'hadeda', perk: '+20% luck.', stats: { luck: 0.20 }, unlock: { quest: 'q_evolve' }, color: '#b0e0a0' },
    sipho: { id: 'sipho', name: 'Sipho', title: 'the Miner', start: 'thorns', perk: 'Mines 3× faster. +25% gold.', stats: { mining: 2, greed: 0.25 }, unlock: { quest: 'q_mined_150' }, color: '#c8a070' },
    drico: { id: 'drico', name: 'Drico', title: 'the Driver', start: 'hooter', perk: '+10% damage, area and move speed.', stats: { might: 0.10, area: 0.10, move: 0.10 }, unlock: { quest: 'q_beat_cape' }, secret: true, color: '#ffe08a' }
  };
  C.HERO_ORDER = ['riaan', 'thandi', 'koos', 'lerato', 'zola', 'sipho', 'drico'];

  /* ================================================================== PROPS ================================================================== */
  const PR = {};
  function b_mineNear(prop, dt, time) {
    const P = G.P; if (!P || prop.used) return;
    if (dist(P.x, P.y, prop.x, prop.y) > prop.r + (P.r || 6) + 4) return;
    prop.data.touch = G.time;
    prop.charge = Math.min(1, (prop.charge || 0) + dt * (P.st.mining || 1) / time);
    if (Math.random() < 0.25) Fx.burst(prop.x + rand(-prop.r, prop.r) * 0.6, prop.y - prop.r * 0.4, { n: 1, colors: ['#a09080', '#d0c0a0'], spd: 30, life: 0.3, size: 1, grav: 80 });
    b_sndT('mine', 0.22, { vol: 0.3, pitch: rand(0.9, 1.2) });
    if (prop.charge >= 1) Run.breakProp(prop);
  }
  PR.rock = { kind: 'rock', r: 9, hp: 30, solid: true, spr: 'prop_rock', breakable: true, mine: 0.6, decay: 0.15, near(p, dt) { b_mineNear(p, dt, 0.6); } };
  PR.ore = { kind: 'ore', r: 9, hp: 60, solid: true, spr: 'prop_ore', breakable: true, mine: 1.0, decay: 0.12, light: { r: 18, color: '#ffcf4a', a: 0.35 }, near(p, dt) { b_mineNear(p, dt, 1.0); } };
  PR.diamond = { kind: 'diamond', r: 9, hp: 100, solid: true, spr: 'prop_diamond', breakable: true, mine: 1.6, decay: 0.1, light: { r: 24, color: '#9fe8ff', a: 0.5 }, near(p, dt) { b_mineNear(p, dt, 1.6); } };
  PR.crate = { kind: 'crate', r: 7, hp: 10, solid: false, spr: 'prop_crate', breakable: true, near(p, dt) { const P = G.P; if (P && !p.used && dist(P.x, P.y, p.x, p.y) < p.r + (P.r || 6) + 1) Run.breakProp(p); } };
  PR.windpump = { kind: 'windpump', r: 22, hp: 0, solid: false, decay: 0.7, spr: 'prop_windpump', interact: true, light: { r: 30, color: '#9fd8ff', a: 0.35 },
    near(p, dt) {
      const P = G.P; if (!P || p.used) { if (p) p.charge = 0; return; }
      if (dist(P.x, P.y, p.x, p.y) > p.r) return;
      p.data.touch = G.time; p.charge = Math.min(1, (p.charge || 0) + dt / 3);
      if (Math.random() < 0.3) Fx.burst(p.x + rand(-p.r, p.r), p.y + rand(-p.r, p.r) * 0.6, { n: 1, colors: ['#9fd8ff', '#ffffff'], spd: 5, life: 0.8, size: 1, grav: -40 });
      if (p.charge >= 1) { p.used = true; p.charge = 0; Run.useShrine(p); }
    } };
  PR.padstal = { kind: 'padstal', r: 16, hp: 0, solid: true, decay: 6, reach: 8, spr: 'prop_padstal', interact: true, light: { r: 34, color: '#ffcf8a', a: 0.45 },
    near(p, dt) {
      const P = G.P; if (!P) return;
      if (dist(P.x, P.y, p.x, p.y) > p.r + (P.r || 6) + 8) return;
      const price = Run.padstalPrice();
      if (G.time - (p.data.lastNear || -99) > 1.5) p.data.warned = false; // walked away and came back
      p.data.lastNear = G.time;
      if ((G.run && G.run.gold || 0) < price) { p.charge = 0; if (!p.data.warned) { p.data.warned = true; try { UI.toast('Padstal chest: ' + price + ' gold', 'info'); } catch (e) {} } return; }
      p.data.touch = G.time; p.charge = Math.min(1, (p.charge || 0) + dt / 1.0);
      if (p.charge >= 1) { p.charge = 0; Run.buyPadstal(p); }
    } };
  C.PROPS = PR;
  /** crate drop table (weights; magnet needs hero Lv 8+, freeze Lv 4+) */
  C.CRATE_DROPS = [{ kind: 'food', w: 32 }, { kind: 'coin', w: 34 }, { kind: 'bag', w: 8 }, { kind: 'magnet', w: 10, lv: 8 }, { kind: 'freeze', w: 8, lv: 4 }, { kind: 'bomb', w: 5 }, { kind: 'gem', w: 3 }];

  /* ================================================================== QUESTS ================================================================== */
  C.QUESTS = [
    { id: 'q_beat_pretoria', name: 'Jacaranda Dawn', desc: 'Beat Pretoria.', goal: 1, track: 'beat_pretoria', reward: { unlock: 'hero:thandi', gold: 100 } },
    { id: 'q_beat_freestate', name: 'Harvest Moon', desc: 'Beat the Free State.', goal: 1, track: 'beat_freestate', reward: { gold: 250 } },
    { id: 'q_beat_karoo', name: 'Stars Over Koppies', desc: 'Beat the Great Karoo.', goal: 1, track: 'beat_karoo', reward: { gold: 400 } },
    { id: 'q_beat_hexriver', name: 'Through the Pass', desc: 'Beat the Hex River Pass.', goal: 1, track: 'beat_hexriver', reward: { gold: 600 } },
    { id: 'q_beat_cape', name: 'Cape of Storms', desc: 'Beat Cape Town.', goal: 1, track: 'beat_cape', reward: { unlock: 'hero:drico', gold: 1000 } },
    { id: 'q_kills_500', name: 'Pest Control', desc: 'Defeat 500 creatures (total).', goal: 500, track: 'kills', reward: { gold: 100 } },
    { id: 'q_kills_2500', name: 'Braai Season', desc: 'Defeat 2,500 creatures (total).', goal: 2500, track: 'kills', reward: { unlock: 'hero:koos' } },
    { id: 'q_kills_10000', name: 'Night Shift', desc: 'Defeat 10,000 creatures (total).', goal: 10000, track: 'kills', reward: { gold: 800 } },
    { id: 'q_kills_50000', name: 'Legend of the N1', desc: 'Defeat 50,000 creatures (total).', goal: 50000, track: 'kills', reward: { gold: 3000 } },
    { id: 'q_level_25', name: 'Long Road', desc: 'Reach level 25 in one run.', goal: 1, track: 'level25', reward: { unlock: 'hero:lerato' } },
    { id: 'q_level_40', name: 'Seasoned Traveller', desc: 'Reach level 40 in one run.', goal: 1, track: 'level40', reward: { gold: 400 } },
    { id: 'q_evolve', name: 'Metamorphosis', desc: 'Evolve any weapon.', goal: 1, track: 'evolve', reward: { unlock: 'hero:zola' } },
    { id: 'q_evolve_5', name: 'Mad Scientist', desc: 'Evolve 5 weapons (total).', goal: 5, track: 'evolve', reward: { gold: 500 } },
    { id: 'q_mined_30', name: 'Rock Hound', desc: 'Mine 30 boulders (total).', goal: 30, track: 'mined', reward: { gold: 80 } },
    { id: 'q_mined_150', name: 'Deep Shaft', desc: 'Mine 150 boulders (total).', goal: 150, track: 'mined', reward: { unlock: 'hero:sipho' } },
    { id: 'q_diamond', name: 'Kimberley Luck', desc: 'Mine 5 diamond rocks.', goal: 5, track: 'diamond', reward: { gold: 250 } },
    { id: 'q_shrines', name: 'Wind Whisperer', desc: 'Charge 5 windpump shrines.', goal: 5, track: 'shrines', reward: { unlock: 'weapon:ice' } },
    { id: 'q_chests', name: 'Treasure Hunter', desc: 'Open 12 chests.', goal: 12, track: 'chests', reward: { unlock: 'weapon:hadeda' } },
    { id: 'q_minis', name: 'Giant Slayer', desc: 'Defeat 3 minibosses.', goal: 3, track: 'minis', reward: { unlock: 'weapon:fireworks' } },
    { id: 'q_survive_8', name: 'Into the Small Hours', desc: 'Survive 8 minutes in one run.', goal: 1, track: 'survive8', reward: { unlock: 'weapon:beam' } },
    { id: 'q_padstal', name: 'Farm Stall Regular', desc: 'Buy 5 padstal chests.', goal: 5, track: 'padstals', reward: { gold: 150 } },
    { id: 'q_crates', name: 'Crate Smasher', desc: 'Break 60 crates.', goal: 60, track: 'crates', reward: { gold: 120 } },
    { id: 'q_food', name: 'Boerewors Roll', desc: 'Eat 25 boerewors rolls.', goal: 25, track: 'food', reward: { gold: 100 } },
    { id: 'q_gold', name: 'Petrol Money', desc: 'Collect 3,000 gold (total).', goal: 3000, track: 'gold', reward: { gold: 300 } },
    { id: 'q_bosses', name: 'Dawn Bringer', desc: 'Defeat 3 stage bosses.', goal: 3, track: 'bosses', reward: { gold: 300 } },
    { id: 'q_nightmare', name: 'Bad Dream', desc: 'Beat any stage on Nightmare.', goal: 1, track: 'nightmare', reward: { gold: 1000 } },
    { id: 'q_loadshed', name: 'Candles and Torches', desc: 'Survive 3 load-shedding blackouts.', goal: 3, track: 'loadshed', reward: { gold: 300 } },
    { id: 'q_heroes', name: 'Full Car', desc: 'Win a stage with 4 different heroes.', goal: 4, track: 'herowin', reward: { gold: 500 } }
  ];

  /* ================================================================== GARAGE (permanent upgrades) ================================================================== */
  // cost of the next rank = base × (rank+1) × (1 + 0.1 × total ranks bought)
  C.SHOP = [
    { id: 'might', name: 'Might', stat: 'might', per: 0.05, max: 5, base: 80, desc: '+5% damage per rank' },
    { id: 'armor', name: 'Armor', stat: 'armor', per: 1, max: 3, base: 90, desc: '+1 armor per rank' },
    { id: 'maxhp', name: 'Max HP', stat: 'maxhp', per: 0.10, max: 3, base: 60, desc: '+10% max HP per rank' },
    { id: 'recovery', name: 'Recovery', stat: 'recovery', per: 0.1, max: 5, base: 60, desc: '+0.1 HP/s per rank' },
    { id: 'cooldown', name: 'Cooldown', stat: 'cooldown', per: -0.025, max: 2, base: 250, desc: '−2.5% cooldown per rank' },
    { id: 'area', name: 'Area', stat: 'area', per: 0.05, max: 2, base: 110, desc: '+5% area per rank' },
    { id: 'speed', name: 'Projectile Speed', stat: 'speed', per: 0.10, max: 2, base: 50, desc: '+10% projectile speed per rank' },
    { id: 'duration', name: 'Duration', stat: 'duration', per: 0.15, max: 2, base: 80, desc: '+15% duration per rank' },
    { id: 'amount', name: 'Amount', stat: 'amount', per: 1, max: 1, base: 1200, desc: '+1 projectile on every weapon' },
    { id: 'move', name: 'Move Speed', stat: 'move', per: 0.05, max: 2, base: 70, desc: '+5% move speed per rank' },
    { id: 'magnet', name: 'Magnet', stat: 'magnet', per: 0.25, max: 2, base: 50, desc: '+25% pickup radius per rank' },
    { id: 'luck', name: 'Luck', stat: 'luck', per: 0.10, max: 3, base: 110, desc: '+10% luck per rank' },
    { id: 'growth', name: 'Growth', stat: 'growth', per: 0.03, max: 5, base: 120, desc: '+3% XP per rank' },
    { id: 'greed', name: 'Greed', stat: 'greed', per: 0.10, max: 5, base: 50, desc: '+10% gold per rank' },
    { id: 'revival', name: 'Revival', stat: 'revival', per: 1, max: 1, base: 900, desc: 'Get back up once per run' },
    { id: 'reroll', name: 'Reroll', stat: 'reroll', per: 2, max: 5, base: 40, desc: '+2 rerolls per run per rank' },
    { id: 'skip', name: 'Skip', stat: 'skip', per: 1, max: 5, base: 30, desc: '+1 skip per run per rank' },
    { id: 'banish', name: 'Banish', stat: 'banish', per: 1, max: 5, base: 45, desc: '+1 banish per run per rank' },
    { id: 'dash', name: 'Second Wind', stat: 'dash', per: 1, max: 1, base: 300, desc: '+1 dash charge' }
  ];
  C.shopCost = (item, rank, totalRanks) => Math.round(item.base * (rank + 1) * (1 + 0.1 * (totalRanks || 0)));
})();
