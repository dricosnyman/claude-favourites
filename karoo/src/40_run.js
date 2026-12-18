/* ===== 40_run.js — Agent B: Run (lifecycle, levelling, offers, chests, wave director, interactables, saves) and Combat ===== */
(function () {
  const C = Content;
  const KT = () => window.KN_TEST || null;
  /** call a method on another module defensively (other modules may still be stubs or throw) */
  function b_call(obj, fn) {
    const a = Array.prototype.slice.call(arguments, 2);
    try { if (obj && typeof obj[fn] === 'function') return obj[fn].apply(obj, a); } catch (e) { console.error('[run] ' + fn + ' failed', e); }
    return undefined;
  }
  const snd = (n, o) => b_call(Sfx, 'play', n, o);

  /* ------------------------------------------------------------------ private run state ------------------------------------------------------------------ */
  const B = {
    queue: [], cur: null, offers: null, spawnT: 0, evI: 0, lullT: 0, saveT: 0, flushT: 0, dying: 0, dawn: false, dawnT: 0, ended: true,
    nightmare: false, padN: 0, goldFrac: 0, overMin: 0, bossDead: false, flags: {}, q: {}, qDone0: null, statusT: 0, chestId: 0
  };
  Run._B = B; // debugging / tests

  /* ------------------------------------------------------------------ player ------------------------------------------------------------------ */
  function b_newW(id) { return { id, lv: 1, t: 0, evo: !!(C.WEAPONS[id] && C.WEAPONS[id].isEvo), data: {} }; }
  function b_rank(id) { const r = b_call(Meta, 'rank', id); return (r | 0) || 0; }
  function b_unlocked(key) { const r = b_call(Meta, 'unlocked', key); return r === undefined ? true : !!r; }
  function b_weaponUnlocked(id) {
    const def = C.WEAPONS[id]; if (!def || def.isEvo) return false;
    if (def.owner) return G.P && G.P.char === def.owner;
    if (C.BASE_WEAPONS.indexOf(id) >= 0) return true;
    return b_unlocked('weapon:' + id);
  }

  function createPlayer(charId) {
    const h = C.HEROES[charId] || C.HEROES.riaan;
    return {
      x: 0, y: 0, r: 6, vx: 0, vy: 0, faceX: 1, faceY: 0, flip: false, hp: 100, maxHp: 100, iframes: 0, dashT: 0, dashCd: 0, dashCharges: 1,
      char: h.id, spr: 'hero_' + h.id, level: 1, xp: 0, xpNext: C.xpNext(1), weapons: [b_newW(h.start)], passives: [], boons: {}, st: {},
      rerolls: 0, skips: 0, banishes: 0, revives: 0, banned: [], anim: 0, dead: false
    };
  }

  /** raw stat deltas from hero + garage + passives + boons */
  function b_deltas(P) {
    const d = {}; const add = (k, v) => { if (v) d[k] = (d[k] || 0) + v; };
    const h = C.HEROES[P.char] || {};
    for (const k in (h.stats || {})) add(k, h.stats[k]);
    for (const k in (h.perLevel || {})) add(k, h.perLevel[k] * (P.level - 1));
    for (const it of C.SHOP) add(it.stat, it.per * b_rank(it.id));
    for (const p of P.passives) { const def = C.PASSIVES[p.id]; if (def) add(def.stat, def.per * p.lv); }
    for (const k in P.boons) add(k, P.boons[k]);
    return d;
  }
  function recalc() {
    const P = G.P; if (!P) return;
    const d = b_deltas(P), g = k => d[k] || 0;
    const st = P.st || (P.st = {});
    st.might = Math.max(0.1, 1 + g('might'));
    st.area = Math.max(0.3, 1 + g('area'));
    st.cooldown = clamp(1 + g('cooldown'), 0.35, 2);
    st.amount = g('amount') | 0;
    st.speed = Math.max(0.3, 1 + g('speed'));
    st.duration = Math.max(0.3, 1 + g('duration'));
    st.moveSpeed = 62 * Math.max(0.4, 1 + g('move'));
    st.maxHp = Math.round((100 + g('hpFlat')) * (1 + g('maxhp')));
    st.recovery = g('recovery');
    st.armor = g('armor');
    st.magnet = 38 * (1 + g('magnet'));
    st.luck = Math.max(0, g('luck'));
    st.growth = 1 + g('growth');
    st.greed = 1 + g('greed');
    st.crit = 0.05 + g('crit');
    st.critDmg = 2 + g('critDmg');
    st.revival = g('revival') | 0;
    st.mining = 1 + g('mining');
    st.dashCharges = 1 + (g('dash') | 0);
    if (P.dead) st.moveSpeed = 0;
    const old = P.maxHp || st.maxHp;
    P.maxHp = st.maxHp;
    if (P.maxHp > old) P.hp += P.maxHp - old;
    P.hp = Math.min(P.hp, P.maxHp);
    C.bump();
    return st;
  }

  /* ------------------------------------------------------------------ offers ------------------------------------------------------------------ */
  function b_ownsWeapon(P, id) { for (const w of P.weapons) { if (w.id === id) return w; const d = C.WEAPONS[w.id]; if (d && d.from === id) return w; } return null; }
  function b_ownsPassive(P, id) { for (const p of P.passives) if (p.id === id) return p; return null; }
  function b_wpick(list, rnd) {
    let s = 0; for (const o of list) s += o.w; let x = (rnd || Math.random)() * s;
    for (let i = 0; i < list.length; i++) { x -= list[i].w; if (x < 0) return i; } return list.length - 1;
  }
  function b_decorate(o) {
    const P = G.P;
    if (o.kind === 'weapon' || o.kind === 'evo') {
      const def = C.WEAPONS[o.id]; o.icon = def.icon; o.title = def.name;
      o.desc = o.isNew || o.kind === 'evo' ? def.desc : (def.levels[o.lv - 2] || 'Stronger');
      const pw = def.evoWith && C.PASSIVES[def.evoWith]; if (pw && o.kind === 'weapon') o.hint = 'Evolves with ' + pw.name;
    } else if (o.kind === 'passive') {
      const def = C.PASSIVES[o.id]; o.icon = def.icon; o.title = def.name; o.desc = def.desc;
      const evoFor = P && P.weapons.map(w => C.WEAPONS[w.id]).find(d => d && d.evoWith === o.id && !d.isEvo);
      if (evoFor) o.hint = 'Evolves ' + evoFor.name;
    } else if (o.kind === 'boon') {
      const def = C.BOONS[o.id]; o.icon = def.icon; o.title = def.name; o.desc = def.fmt(o.val);
    } else if (o.kind === 'gold') { o.icon = 'icon_gold'; o.title = 'Petrol Money'; o.desc = '+' + o.val + ' gold'; }
    else if (o.kind === 'heal') { o.icon = 'icon_heart'; o.title = 'Padkos'; o.desc = 'Heal 40% of your HP'; }
    o.rarity = o.rarity || 'common'; o.rarityColor = C.rarityOf(o.rarity).color;
    return o;
  }
  /** VS-style offers: owned upgrades weighted up, new items while slots are free, boons fill the rest. luck → 4th card. */
  function offers(n, opt) {
    const P = G.P; if (!P) return [];
    opt = opt || {};
    const st = P.st, rnd = opt.rnd || Math.random;
    if (opt.shrine) return b_boonOffers(3, st.luck, rnd, true);
    if (!n) n = 3 + (rnd() < 1 - 1 / (1 + st.luck) ? 1 : 0);
    const pool = [];
    for (const w of P.weapons) { const d = C.WEAPONS[w.id]; if (!d.isEvo && w.lv < d.max && P.banned.indexOf(w.id) < 0) pool.push({ kind: 'weapon', id: w.id, lv: w.lv + 1, w: 3 }); }
    for (const p of P.passives) { const d = C.PASSIVES[p.id]; if (p.lv < d.max && P.banned.indexOf(p.id) < 0) pool.push({ kind: 'passive', id: p.id, lv: p.lv + 1, w: 2.4 }); }
    if (P.weapons.length < 6) for (const id in C.WEAPONS) {
      if (!b_weaponUnlocked(id) || b_ownsWeapon(P, id) || P.banned.indexOf(id) >= 0) continue;
      pool.push({ kind: 'weapon', id, lv: 1, isNew: true, w: 1.1 });
    }
    if (P.passives.length < 6) for (const id in C.PASSIVES) {
      if (b_ownsPassive(P, id) || P.banned.indexOf(id) >= 0) continue;
      const pairs = P.weapons.some(w => C.WEAPONS[w.id].evoWith === id && !C.WEAPONS[w.id].isEvo);
      pool.push({ kind: 'passive', id, lv: 1, isNew: true, w: pairs ? 1.8 : 0.9 });
    }
    const out = [];
    while (out.length < n && pool.length) { const i = b_wpick(pool, rnd); out.push(pool[i]); pool.splice(i, 1); }
    if (out.length < n) {
      const bo = b_boonOffers(n - out.length, st.luck, rnd, false);
      for (const b of bo) out.push(b);
    }
    if (!out.length) { out.push({ kind: 'gold', id: 'gold', lv: 0, val: 40 }); out.push({ kind: 'heal', id: 'heal', lv: 0 }); }
    return out.map(b_decorate);
  }
  function b_boonOffers(n, luck, rnd, shrine) {
    const P = G.P, stats = Object.keys(C.BOONS).filter(s => !(P && P.banned.indexOf('boon:' + s) >= 0)), out = [];
    while (out.length < n && stats.length) {
      const i = (rnd() * stats.length) | 0, stat = stats.splice(i, 1)[0];
      let rarity = C.rollRarity(luck || 0, rnd); if (shrine) rarity = C.rarityUp(rarity);
      out.push(b_decorate({ kind: 'boon', id: stat, lv: 0, rarity, val: C.boonValue(stat, rarity, shrine ? 1.5 : 1), shrine: !!shrine }));
    }
    return out;
  }

  function b_apply(o) {
    const P = G.P; if (!P || !o) return;
    if (o.kind === 'weapon') {
      const w = P.weapons.find(x => x.id === o.id);
      if (w) w.lv = Math.min(C.WEAPONS[w.id].max, w.lv + 1);
      else if (P.weapons.length < 6) P.weapons.push(b_newW(o.id));
    } else if (o.kind === 'passive') {
      const p = b_ownsPassive(P, o.id);
      if (p) p.lv = Math.min(C.PASSIVES[p.id].max, p.lv + 1);
      else if (P.passives.length < 6) P.passives.push({ id: o.id, lv: 1 });
    } else if (o.kind === 'boon') {
      P.boons[o.id] = Math.round(((P.boons[o.id] || 0) + o.val) * 1000) / 1000;
    } else if (o.kind === 'gold') b_gold(o.val, true);
    else if (o.kind === 'heal') b_heal(P.maxHp * 0.4);
    else if (o.kind === 'evo') { const w = P.weapons.find(x => C.WEAPONS[x.id].evoTo === o.id); if (w) b_evolve(w); }
    recalc();
  }

  /* ------------------------------------------------------------------ screen queue ------------------------------------------------------------------ */
  function b_queue(item) { B.queue.push(item); b_next(); }
  function b_counts() {
    const P = G.P; let q = (B.cur && B.cur.type === 'levelup') ? 1 : 0; for (const it of B.queue) if (it.type === 'levelup') q++;
    return { rerolls: P.rerolls, skips: P.skips, banishes: P.banishes, queued: q };
  }
  function b_next() {
    if (B.cur || B.ended || B.dying > 0) return;
    if (G.mode !== 'run') return;
    const it = B.queue.shift(); if (!it) return;
    B.cur = it; const T = KT();
    if (it.type === 'levelup') {
      B.offers = offers(); G.mode = 'levelup';
      snd('levelup', { vol: 0.8 }); b_call(Haptic, 'buzz', 15);
      if (T && T.autopick) { Run.choose(B.offers[0]); return; }
      b_call(UI, 'showLevelUp', B.offers, b_counts());
    } else if (it.type === 'chest') {
      B.hold = true; const res = b_openChest(it.tier | 0); B.chestRes = res; G.mode = 'chest';
      if (T) { Run.chestDone(); return; }
      if (b_call(UI, 'showChest', res) === false) Run.chestDone();
    } else if (it.type === 'shrine') {
      B.offers = offers(3, { shrine: true }); G.mode = 'shrine';
      snd('shrine', { vol: 0.8 });
      if (T && T.autopick) { Run.choose(B.offers[0]); return; }
      b_call(UI, 'showShrine', B.offers);
    } else { B.cur = null; b_next(); }
  }
  /** toasts that would spoil a chest reveal wait until the chest closes */
  function b_toast(text, kind) { if (B.hold) { (B.toastQ || (B.toastQ = [])).push([text, kind]); return; } b_call(UI, 'toast', text, kind); }
  function b_release() {
    if (!B.hold) return; B.hold = false;
    b_flushQuests();
    const q = B.toastQ || []; B.toastQ = []; q.forEach(([t, k], i) => { if (i === 0) b_call(UI, 'toast', t, k); else C.later(0.35 * i, () => b_call(UI, 'toast', t, k)); });
  }
  function b_close() {
    b_release();
    B.cur = null; B.offers = null; B.chestRes = null;
    if (!B.ended && (G.mode === 'levelup' || G.mode === 'chest' || G.mode === 'shrine')) G.mode = 'run';
    b_next();
  }

  /* ------------------------------------------------------------------ chests & evolution ------------------------------------------------------------------ */
  function b_evoReady(P) {
    for (const w of P.weapons) {
      const d = C.WEAPONS[w.id]; if (d.isEvo || !d.evoTo || w.lv < d.max) continue;
      if (b_ownsPassive(P, d.evoWith) && C.WEAPONS[d.evoTo]) return w;
    }
    return null;
  }
  function b_evolve(w) {
    const P = G.P, d = C.WEAPONS[w.id], to = d.evoTo; if (!to) return null;
    // let lingering effects finish: a fresh weapon object for the evolution
    const i = P.weapons.indexOf(w);
    if (w.data) { if (w.data.s) w.data.s.life = 0; if (w.data.list) for (const s of w.data.list) s.life = 0; }
    const nw = b_newW(to); nw.evo = true; P.weapons[i] = nw;
    G.run.evolved.push(to);
    b_quest('evolve', 1); if (to === 'flock') b_quest('evo_flock', 1);
    snd('evolve', { vol: 1 }); b_call(Fx, 'flash', '#fff6d0', 0.25); b_call(Fx, 'ring', P.x, P.y, 50, '#ffe08a', 0.6);
    b_toast('Evolved: ' + C.WEAPONS[to].name + '!', 'evolve'); b_call(Haptic, 'buzz', 30);
    return nw;
  }
  function b_chestCands(P, picked, _) {
    const cand = [];
    for (const w of P.weapons) { const d = C.WEAPONS[w.id]; if (!d.isEvo && w.lv < d.max && !(picked && picked.has('weapon:' + w.id))) cand.push({ kind: 'weapon', ref: w, w: 2 }); }
    for (const p of P.passives) { const d = C.PASSIVES[p.id]; if (p.lv < d.max && !(picked && picked.has('passive:' + p.id))) cand.push({ kind: 'passive', ref: p, w: 1 }); }
    return cand;
  }
  function b_chestNew(P, picked) {
    const cand = [];
    if (P.weapons.length < 6) for (const id in C.WEAPONS) if (b_weaponUnlocked(id) && !b_ownsWeapon(P, id) && P.banned.indexOf(id) < 0 && !picked.has('weapon:' + id)) cand.push({ kind: 'weapon', id, w: 1 });
    if (P.passives.length < 6) for (const id in C.PASSIVES) if (!b_ownsPassive(P, id) && P.banned.indexOf(id) < 0 && !picked.has('passive:' + id)) cand.push({ kind: 'passive', id, w: 0.8 });
    return cand;
  }
  /** roll and APPLY a chest: 1 / 3 / 5 items (evolutions first), plus gold */
  function b_openChest(tier, rnd) {
    const P = G.P; rnd = rnd || Math.random;
    const L = 1 + (P.st.luck || 0);
    const p5 = [0.03, 0.06, 0.15][tier] * L, p3 = [0.10, 0.25, 0.5][tier] * L, r = rnd();
    const n = r < p5 ? 5 : r < p5 + p3 ? 3 : 1;
    const items = [], picked = new Set();
    for (let i = 0; i < n; i++) {
      const ew = b_evoReady(P);
      if (ew) {
        const from = ew.id, nw = b_evolve(ew);
        if (nw) { const d = C.WEAPONS[nw.id]; items.push({ kind: 'evo', id: nw.id, from, lv: 1, title: d.name, desc: d.desc, icon: d.icon, isEvo: true }); continue; }
      }
      // 1) owned items that can still level and are not in this chest yet, 2) new items if slots are free, 3) repeats
      let cand = b_chestCands(P, picked, false);
      if (!cand.length) cand = b_chestNew(P, picked);
      if (!cand.length) cand = b_chestCands(P, null, false);
      if (cand.length) {
        const c = cand[b_wpick(cand, rnd)];
        let ref = c.ref, isNew = false;
        if (!ref) { isNew = true; if (c.kind === 'weapon') { ref = b_newW(c.id); P.weapons.push(ref); } else { ref = { id: c.id, lv: 1 }; P.passives.push(ref); } }
        else ref.lv++;
        picked.add(c.kind + ':' + ref.id);
        const d = c.kind === 'weapon' ? C.WEAPONS[ref.id] : C.PASSIVES[ref.id];
        items.push({ kind: c.kind, id: ref.id, lv: ref.lv, title: d.name, desc: isNew ? d.desc : c.kind === 'weapon' ? (d.levels[ref.lv - 2] || '') : d.desc, icon: d.icon, isEvo: false, isNew });
        recalc();
      } else {
        const g = Math.round(25 * (tier + 1) * (1 + rnd()));
        items.push({ kind: 'gold', id: 'gold', lv: 0, title: 'Gold', desc: '+' + g + ' gold', icon: 'icon_gold', isEvo: false, gold: g });
        b_gold(g, true);
      }
    }
    const base = [12, 30, 60][tier] || 12;
    const gold = b_gold(base * (0.8 + rnd() * 0.6) * ((G.stage && G.stage.gold) || 1), false);
    G.run.chests++; b_quest('chests', 1);
    recalc();
    for (const it of items) { it.tier = tier; it.isEvo = !!it.isEvo; }
    const hasEvo = items.some(i => i.isEvo);
    const res = { tier, items, gold, hasEvo, evo: hasEvo ? items.find(i => i.isEvo).id : null, rarity: n >= 5 ? 'legendary' : n >= 3 ? 'epic' : hasEvo ? 'rare' : 'common' };
    return res;
  }

  /* ------------------------------------------------------------------ xp, gold, heal ------------------------------------------------------------------ */
  function b_xp(v) {
    const P = G.P; if (!P || B.ended) return;
    const dbl = (P.level === 20 || P.level === 40) ? 2 : 1;
    P.xp += v * P.st.growth * dbl;
    let guard = 0;
    while (P.xp >= P.xpNext && guard++ < 50) {
      P.xp -= P.xpNext; P.level++; P.xpNext = C.xpNext(P.level); G.run.level = P.level;
      if (P.level >= 25 && !B.flags.l25) { B.flags.l25 = 1; b_quest('level25', 1); }
      if (P.level >= 40 && !B.flags.l40) { B.flags.l40 = 1; b_quest('level40', 1); }
      if ((C.HEROES[P.char] || {}).perLevel) recalc();
      if (B.dawn) continue; // victory vacuum: no more choice screens
      b_call(Fx, 'ring', P.x, P.y, 26, '#9fe8ff', 0.4);
      B.queue.push({ type: 'levelup' });
    }
    b_next();
  }
  /** add gold (scaled by greed / stage / nightmare unless raw). returns amount added */
  function b_gold(v, raw) {
    if (!G.run) return 0;
    const P = G.P;
    let g = raw ? v : v * 0.6 * (P ? P.st.greed : 1) * (B.nightmare ? 1.5 : 1); // 0.6: global gold economy knob
    g += B.goldFrac; const n = Math.floor(g); B.goldFrac = g - n;
    if (n > 0) { G.run.gold += n; G.run.goldTotal += n; b_quest('gold', n); }
    return n;
  }
  function b_heal(v) {
    const P = G.P; if (!P) return;
    const before = P.hp; P.hp = Math.min(P.maxHp, P.hp + v);
    const got = Math.round(P.hp - before);
    if (got > 0) { b_call(Fx, 'burst', P.x, P.y - 4, { n: 6, colors: ['#7aff8a', '#d0ffd0'], spd: 30, life: 0.5, size: 1, grav: -30 }); }
  }

  /* ------------------------------------------------------------------ quests (batched) ------------------------------------------------------------------ */
  function b_quest(track, n) { B.q[track] = (B.q[track] || 0) + n; if (track !== 'kills' && track !== 'gold') b_flushQuests(); }
  function b_flushQuests() {
    if (B.hold) return; // quest toasts would spoil an open chest
    for (const k in B.q) { const n = B.q[k]; if (n) b_call(Meta, 'questAdd', k, n); }
    B.q = {};
  }
  function b_questsDone() {
    const q = (G.save && G.save.quests) || {}, out = {};
    for (const id in q) if (q[id] && q[id].done) out[id] = 1;
    return out;
  }

  /* ------------------------------------------------------------------ spawning ------------------------------------------------------------------ */
  const b_min = () => Math.floor((G.time || 0) / 60);
  /** stage difficulty phases in over the first 7 minutes (every run starts with the same Lv 1 kit) */
  function b_stageK(v) { const m = (G.time || 0) / 60, k = 0.25 + 0.75 * Math.min(1, m / 7); return 1 + ((v || 1) - 1) * k; }
  function b_hpMul() { const m = (G.time || 0) / 60; return (1 + 0.14 * m + 0.024 * m * m) * (0.6 + 0.4 * Math.min(1, m / 2)) * b_stageK(G.stage && G.stage.hp) * (B.nightmare ? 1.6 : 1) * (1 + B.overMin); }
  /** spawn a stage enemy with time / stage / nightmare scaling. o: {hpK, noDrop, raw, elite, mini, force} */
  function spawnFoe(type, x, y, o) {
    o = o || {};
    const def = C.ENEMIES[type]; if (!def) return null;
    if (!o.force && G.enemies.length >= 380) return null;
    const e = b_call(Engine, 'spawnEnemy', type, x, y, { elite: !!o.elite, miniboss: !!o.mini, scale: o.scale || 1, force: !!o.force, kbRes: o.kbRes }); if (!e) return null;
    e.data = e.data || {};
    if (!o.raw) {
      const st = G.stage || {}, m = (G.time || 0) / 60;
      e.maxHp = e.hp = Math.max(1, Math.round(def.hp * b_hpMul() * (o.hpK || 1)));
      e.dmg = def.dmg * b_stageK(st.dmg) * (1 + 0.045 * m) * (o.dmgK || 1) * (0.55 + 0.45 * Math.min(1, m / 4)); // dusk ramp: gentle first minutes
      e.spd = def.spd * (st.spd || 1) * (B.nightmare ? 1.15 : 1) * Math.min(2, 1 + 0.25 * B.overMin) * (o.spdK || 1);
      e.xp = def.xp * (st.xp || 1) * (1 + 0.03 * m) * (o.xpK || 1);
    }
    e.data.spd0 = e.spd;
    if (o.noDrop) e.data.noDrop = true;
    return e;
  }
  function b_spawnAt(type, o) {
    const P = G.P; let p;
    if ((G.time || 0) < 20 && P) { const v = G.view || { w: 216, h: 480 }, sd = Math.random() < 0.5 ? -1 : 1; p = { x: P.x + sd * (v.w / 2 + 14), y: P.y + rand(-v.h * 0.3, v.h * 0.3) }; } // opening trickle: from the near sides
    else p = b_call(Engine, 'spawnRing') || { x: P.x + 150, y: P.y };
    return spawnFoe(type, p.x, p.y, o);
  }
  function b_viewR() { const v = G.view || { w: 216, h: 480 }; return { rx: v.w / 2 + 22, ry: v.h / 2 + 22 }; }
  function b_event(ev) {
    const P = G.P; if (!P) return;
    if (ev.kind === 'boss') { b_spawnBoss(); return; }
    if (G.boss && ev.kind !== 'ring' && ev.kind !== 'swarm') return;
    const type = ev.type; if (!type || !C.ENEMIES[type]) return;
    const def = C.ENEMIES[type];
    if (ev.kind === 'swarm') {
      const a = rand(0, TAU), V = b_viewR(), cx = P.x + Math.cos(a) * V.rx * 1.05, cy = P.y + Math.sin(a) * V.ry * 1.05, px = -Math.sin(a), py = Math.cos(a);
      const n = Math.round(ev.n * (B.nightmare ? 1.3 : 1));
      for (let i = 0; i < n; i++) { const off = (i - n / 2) * 8 + rand(-3, 3), back = rand(0, 26); spawnFoe(type, cx + px * off + Math.cos(a) * back, cy + py * off + Math.sin(a) * back, { force: true }); }
      if (n >= 30) b_call(UI, 'toast', 'A swarm of ' + def.name.toLowerCase() + 's!', 'warn');
    } else if (ev.kind === 'ring') {
      const V = b_viewR(), n = Math.round(ev.n * (B.nightmare ? 1.3 : 1));
      for (let i = 0; i < n; i++) { const a = i * TAU / n; spawnFoe(type, P.x + Math.cos(a) * V.rx * 0.95, P.y + Math.sin(a) * V.ry * 0.8, { force: true }); }
      b_call(UI, 'toast', 'You are surrounded!', 'warn'); snd('warn', { vol: 0.6 });
    } else if (ev.kind === 'elite') {
      const e = b_spawnAt(type, { hpK: 14, xpK: 6, dmgK: 1.3, elite: true, force: true, scale: 1.45 });
      if (e) e.data.elite = true;
      B.lullT = Math.max(B.lullT, 10);
    } else if (ev.kind === 'mini') {
      const e = b_spawnAt(type, { hpK: 40, xpK: 12, dmgK: 1.6, spdK: 0.95, mini: true, force: true, scale: 2.2, kbRes: 0.92 });
      if (e) { e.data.mini = true; e.mass = 20; }
      B.lullT = Math.max(B.lullT, 15);
      b_call(UI, 'toast', 'A giant ' + def.name + ' approaches!', 'warn'); snd('warn', { vol: 0.9 }); b_call(Fx, 'shake', 1.5); b_call(Haptic, 'buzz', 20);
    }
  }
  /** recent total damage per second (rolling ~60 s, sampled each second in update) */
  function b_recentDps() { const q = B.dmgQ; if (!q || q.length < 5) return 0; return (q[q.length - 1] - q[0]) / (q.length - 1); }
  /** boss HP: hero level matters most, equipped evolutions a bit; a soft floor keeps overpowered builds in a ~30 s fight */
  function bossHp(def, P) {
    const evos = P.weapons.filter(w => C.WEAPONS[w.id] && C.WEAPONS[w.id].isEvo).length;
    const L = P.level - 1, lf = 1 + 0.16 * Math.min(L, 44) + 0.06 * Math.max(0, L - 44); // gentler past L45
    const lvl = def.hp * (G.stage.hp || 1) * lf * (1 + 0.35 * evos) * (B.nightmare ? 1.6 : 1);
    const floor = b_recentDps() * 3.5 * (def.floorK || 1);
    return Math.round(Math.max(lvl, floor));
  }
  function b_spawnBoss() {
    if (G.boss && !G.boss.dead) return;
    if (B.bossDead) return;
    const P = G.P, def = C.BOSSES[G.stage.boss]; if (!def) return;
    const p = b_call(Engine, 'spawnRing') || { x: P.x, y: P.y - 160 };
    const e = b_call(Engine, 'spawnBoss', def.id, p.x, p.y); if (!e) return;
    e.data = e.data || {};
    e.maxHp = e.hp = bossHp(def, P);
    e.boss = true; e.dmg = def.dmg * (G.stage.dmg || 1); e.xp = 0; e.spd = def.spd; e.kbRes = def.kbRes == null ? 0.95 : def.kbRes;
    G.boss = e; e.name = def.name;
    b_call(UI, 'bossWarning', def.name); b_call(Music, 'play', 'boss'); snd('boss', { vol: 1 });
    b_call(Fx, 'shake', 2.5); b_call(Haptic, 'buzz', 40);
  }
  /** weighted pick (def.w); types at their on-screen cap (def.cap) are skipped */
  function b_pickType(types, counts) {
    let sum = 0; const ok = t => !(C.ENEMIES[t].cap && counts && (counts[t] || 0) >= C.ENEMIES[t].cap);
    for (const t of types) if (ok(t)) sum += (C.ENEMIES[t].w || 1);
    if (sum <= 0) return types[0];
    let x = Math.random() * sum; for (const t of types) { if (!ok(t)) continue; x -= (C.ENEMIES[t].w || 1); if (x < 0) return t; } return types[0];
  }
  function b_typeCounts() { const c = {}; for (const e of G.enemies) if (!e.dead) c[e.type] = (c[e.type] || 0) + 1; return c; }
  function b_director(dt) {
    const st = G.stage, t = G.time, P = G.P;
    while (B.evI < st.events.length && st.events[B.evI].t <= t) { const ev = st.events[B.evI++]; try { b_event(ev); } catch (e) { console.error('event', e); } }
    if (B.dawn) return;
    if (t >= 600 && !B.bossDead && (!G.boss || G.boss.dead)) b_spawnBoss(); // resumed saves / safety
    B.lullT -= dt;
    const m = Math.min(st.waves.length - 1, Math.floor(t / 60)), row = st.waves[m];
    const nmK = B.nightmare ? 1.3 : 1;
    let target = row.count * nmK;
    if (G.boss && !G.boss.dead) target *= 0.6;
    if (B.lullT > 0) target *= 0.35;
    if (B.overMin) target *= 1 + 0.2 * B.overMin;
    B.spawnT -= dt;
    if (B.spawnT <= 0) {
      B.spawnT = row.every / nmK;
      const alive = G.enemies.length;
      let n = 0;
      if (alive < target) n = Math.min(Math.ceil(target - alive), 4 + m * 2);
      else if (alive < target * 1.5 && B.lullT <= 0) n = 1 + (m >> 2);
      n = Math.min(n, 380 - alive);
      let i = 0; const counts = n > 0 ? b_typeCounts() : null;
      while (i < n) {
        const type = b_pickType(row.types, counts), def = C.ENEMIES[type]; counts[type] = (counts[type] || 0) + 1;
        if (def.pack) {
          const p = b_call(Engine, 'spawnRing') || { x: P.x + 150, y: P.y };
          for (let k = 0; k < def.pack && i < n; k++, i++) spawnFoe(type, p.x + rand(-10, 10), p.y + rand(-10, 10), {});
        } else { b_spawnAt(type, {}); i++; }
      }
    }
  }

  /* ------------------------------------------------------------------ props / interactables ------------------------------------------------------------------ */
  /** props broken (gone) or used (shrines) this run, by World prop id 'cx,cy,i' — survives a resume */
  B.gone = new Set(); B.usedIds = new Set();
  B.propScan = () => { if (!B.usedIds.size) return; const L = G.props || []; for (const p of L) if (!p.used && p.data && p.data.wasUsed) { p.used = true; p.charge = 0; } };
  function chunkProps(cx, cy, rng) { return b_chunkProps(cx, cy, rng).map((o, i) => { const id = cx + ',' + cy + ',' + i; if (B.gone.has(id)) return { kind: 'gone', x: o.x, y: o.y }; if (B.usedIds.has(id)) o.data = { wasUsed: true }; return o; }); }
  function b_chunkProps(cx, cy, rng) {
    const S = 192, x0 = cx * S, y0 = cy * S, out = [];
    const ok = (x, y, pad) => { if (x * x + y * y < 46 * 46) return false; for (const o of out) if (dist2(o.x, o.y, x, y) < pad * pad) return false; return true; };
    const add = (kind, edge, pad) => { for (let k = 0; k < 6; k++) { const x = x0 + rng.range(edge, S - edge), y = y0 + rng.range(edge, S - edge); if (ok(x, y, pad || 26)) { out.push({ kind, x: Math.round(x), y: Math.round(y) }); return true; } } return false; };
    // tutorial placements near the start
    if (cx === 0 && cy === -1) out.push({ kind: 'windpump', x: 46, y: -128 });
    if (cx === -1 && cy === 0) out.push({ kind: 'padstal', x: -118, y: 74 });
    if (cx === 0 && cy === 0) { out.push({ kind: 'crate', x: 60, y: 30 }); out.push({ kind: 'rock', x: -50, y: -40 }); out.push({ kind: 'ore', x: 70, y: -70 }); }
    const nR = rng.int(1, 3);
    for (let i = 0; i < nR; i++) add(rng.chance(0.14) ? 'ore' : 'rock', 14, 24);
    if (rng.chance(0.05)) add('diamond', 20, 30);
    if (rng.chance(0.42)) add('crate', 14, 20);
    if (rng.chance(0.15)) add('crate', 14, 20);
    if (!(cx === 0 && cy === -1) && rng.chance(0.11)) add('windpump', 36, 50);
    else if (!(cx === -1 && cy === 0) && rng.chance(0.075)) add('padstal', 36, 50);
    return out;
  }
  function padstalPrice() { return Math.round(25 * Math.pow(1.35, B.padN)); }
  function b_drop(kind, x, y, val) { return b_call(Engine, 'spawnPickup', kind, x + rand(-6, 6), y + rand(-6, 6), val); }
  function b_coins(x, y, total, maxPieces) {
    total = Math.max(1, Math.round(total)); const n = Math.min(maxPieces || 6, total), per = Math.floor(total / n);
    let left = total; for (let i = 0; i < n; i++) { const v = i === n - 1 ? left : per; left -= v; b_drop('coin', x, y, v); }
  }
  function breakProp(p) {
    if (!p || p.used && p.kind !== 'windpump' || p.dead || !G.run) return;
    p.used = true; p.dead = true; p.charge = 0; if (p.id) B.gone.add(p.id);
    const k = p.kind, m = b_min(), sg = (G.stage && G.stage.gold) || 1;
    if (k === 'rock' || k === 'ore' || k === 'diamond') {
      G.run.mined++; b_quest('mined', 1);
      const cols = k === 'diamond' ? ['#bff4ff', '#6fd8ff', '#ffffff'] : k === 'ore' ? ['#ffd25a', '#a08060', '#fff0a0'] : ['#8a7a6a', '#b0a090', '#5a4a3a'];
      b_call(Fx, 'burst', p.x, p.y - 3, { n: k === 'rock' ? 8 : 14, colors: cols, spd: 60, life: 0.5, size: 2, grav: 90 });
      snd('mine', { vol: 0.6, pitch: k === 'diamond' ? 1.5 : k === 'ore' ? 1.2 : 0.9 });
      if (k === 'rock') { b_coins(p.x, p.y, 1 + (Math.random() < 0.5 ? 1 : 0), 2); b_drop('gem', p.x, p.y, 2 + Math.floor(m / 3)); }
      else if (k === 'ore') { b_coins(p.x, p.y, (6 + randi(0, 5)) * sg, 4); b_drop('gem', p.x, p.y, 5 + m); b_call(Fx, 'shake', 0.6); }
      else {
        b_coins(p.x, p.y, (20 + randi(0, 15)) * sg, 7); b_drop('gem', p.x, p.y, 12 + 2 * m); b_quest('diamond', 1);
        if (Math.random() < 0.35) b_drop('chest', p.x, p.y, 0);
        b_call(Fx, 'shake', 1); b_call(Fx, 'flash', '#bff4ff', 0.12);
      }
    } else if (k === 'crate') {
      G.run.crates++; b_quest('crates', 1);
      b_call(Fx, 'burst', p.x, p.y - 3, { n: 8, colors: ['#a0703a', '#d0a060', '#5a3a20'], spd: 55, life: 0.45, size: 2, grav: 90 });
      snd('thud', { vol: 0.45, pitch: 1.3 });
      const lv = G.P ? G.P.level : 1, tbl = C.CRATE_DROPS.filter(d => !d.lv || lv >= d.lv), d = tbl[b_wpick(tbl)];
      if (d.kind === 'coin') b_drop('coin', p.x, p.y, Math.max(1, Math.round((2 + m * 0.5) * sg)));
      else if (d.kind === 'bag') b_coins(p.x, p.y, (8 + m * 2) * sg, 4);
      else if (d.kind === 'gem') b_drop('gem', p.x, p.y, 4 + m * 2);
      else b_drop(d.kind, p.x, p.y, 0);
    }
    b_call(World, 'removeProp', p);
  }
  function useShrine(p) {
    G.run.shrines++; b_quest('shrines', 1); if (p.id) B.usedIds.add(p.id);
    b_call(Fx, 'ring', p.x, p.y, p.r + 8, '#9fd8ff', 0.6); b_call(Fx, 'beam', p.x, p.y, '#9fd8ff');
    b_queue({ type: 'shrine' });
  }
  function buyPadstal(p) {
    const price = padstalPrice();
    if (G.run.gold < price) return false;
    G.run.gold -= price; B.padN++; G.run.padstals++; b_quest('padstals', 1);
    snd('buy', { vol: 0.8 }); b_call(Fx, 'beam', p.x, p.y, '#ffcf8a'); b_call(UI, 'toast', 'Bought a padstal chest (' + price + ' gold)', 'info');
    b_queue({ type: 'chest', tier: 0 });
    return true;
  }

  /* ------------------------------------------------------------------ events from Engine ------------------------------------------------------------------ */
  function b_onKill(e) {
    if (!G.run || B.ended || !e) return;
    e.data = e.data || {};
    if (e.data.head) return; // serpent body segment
    G.run.kills++; B.q.kills = (B.q.kills || 0) + 1;
    if (e.boss) { b_bossDown(e); return; }
    if (e.data.noDrop || B.dawn) return;
    const xp = e.xp || 1;
    b_drop('gem', e.x, e.y, Math.max(1, Math.round(xp * (0.85 + Math.random() * 0.3))));
    if (Math.random() < 0.01) b_drop('coin', e.x, e.y, 1 + Math.floor((G.time || 0) / 300));
    if (e.data.mini || e.miniboss) {
      G.run.minis = (G.run.minis || 0) + 1; G.run.elitesKilled++; b_quest('minis', 1);
      b_drop('chest', e.x, e.y, 1); b_coins(e.x, e.y, 10 * ((G.stage && G.stage.gold) || 1), 4);
      b_call(Fx, 'shake', 2); b_call(Fx, 'flash', '#fff0c0', 0.15); B.lullT = Math.max(B.lullT, 8);
    } else if (e.elite || e.data.elite) {
      G.run.elitesKilled++; b_drop('chest', e.x, e.y, 0); b_coins(e.x, e.y, 5, 3);
    }
  }
  function b_bossDown(e) {
    B.bossDead = true; G.boss = null; G.run.bossKilled = true;
    snd('bossdie', { vol: 1 }); b_call(Fx, 'hitstop', 0.3); b_call(Fx, 'shake', 4); b_call(Haptic, 'buzz', 60);
    b_coins(e.x, e.y, 40 * ((G.stage && G.stage.gold) || 1), 10);
    b_startDawn();
  }
  function b_startDawn() {
    if (B.dawn) return;
    B.dawn = true; B.dawnT = 3.4; G.vacuumT = 5;
    for (const e of G.enemies) { e.data = e.data || {}; e.data.noDrop = true; }
    b_call(Fx, 'dawn'); // the Engine's sweep burns every enemy it passes (no drops)
  }
  function b_onPickup(p) {
    if (!G.run || B.ended || !p) return;
    const P = G.P;
    switch (p.kind) {
      case 'gem': b_xp((p.val || 1) * (G.loadshed > 0 ? 1.5 : 1)); break;
      case 'coin': b_gold(p.val || 1); break;
      case 'food': b_heal(30); G.run.food = (G.run.food || 0) + 1; b_quest('food', 1); snd('heal', { vol: 0.7 }); break;
      case 'magnet': G.vacuumT = Math.max(G.vacuumT || 0, 2.5); snd('magnet', { vol: 0.8 }); break;
      case 'freeze': G.freezeT = Math.max(G.freezeT || 0, 5); snd('freeze', { vol: 0.9 }); b_call(Fx, 'flash', '#9fe8ff', 0.2); break;
      case 'bomb': b_bomb(); break;
      case 'chest': b_queue({ type: 'chest', tier: p.val | 0 }); break;
    }
  }
  function b_bomb() {
    const P = G.P; snd('bomb', { vol: 1 }); b_call(Fx, 'flash', '#ffffff', 0.3); b_call(Fx, 'shake', 3); b_call(Haptic, 'buzz', 30);
    b_quest('bombs', 1);
    for (const e of G.enemies.slice()) {
      if (e.dead || !b_call(Engine, 'onScreen', e.x, e.y, 10)) continue;
      let dmg;
      if (e.data && e.data.head) continue;
      if (e.boss) dmg = e.maxHp * 0.04; else if (e.miniboss || e.elite || (e.data && (e.data.mini || e.data.elite))) dmg = e.maxHp * 0.25; else dmg = e.hp + 1;
      const l = Math.hypot(e.x - P.x, e.y - P.y) || 1;
      b_call(Engine, 'damage', e, dmg, { kbx: (e.x - P.x) / l, kby: (e.y - P.y) / l, kb: 2, silent: !e.boss });
    }
  }

  /* ------------------------------------------------------------------ hurt / death ------------------------------------------------------------------ */
  function hurt(amount, src) {
    const P = G.P; if (!P || B.ended || B.dying > 0 || !G.run) return;
    const T = KT(); if (T && T.god) return;
    if (B.dawn || G.mode !== 'run') return;
    if (P.iframes > 0) return;
    let dmg = Math.max(1, (amount || 0) - (P.st.armor || 0));
    P.hp -= dmg; P.iframes = 0.6; G.run.dmgTaken = (G.run.dmgTaken || 0) + dmg;
    Bus.emit('hurt', { dmg, src });
    snd('hurt', { vol: 0.8 }); b_call(Haptic, 'buzz', 12); b_call(Fx, 'shake', 1);
    if (P.hp <= 0) {
      if (P.revives > 0) b_revive();
      else b_die();
    }
  }
  const PS_REV = { x: 0, y: 0, vx: 0, vy: 0, dmg: 80, kb: 5, src: 'revive', data: { kbP: true } };
  function b_revive() {
    const P = G.P; P.revives--; P.hp = Math.round(P.maxHp * 0.5); P.iframes = 2.5;
    snd('heal', { vol: 1 }); b_call(Fx, 'flash', '#ffffff', 0.4); b_call(Fx, 'ring', P.x, P.y, 90, '#fff6d0', 0.6);
    PS_REV.x = P.x; PS_REV.y = P.y; b_call(Engine, 'inRadius', P.x, P.y, 100, e => { if (!e.dead) Combat.hit(e, PS_REV); });
    b_call(UI, 'toast', 'Back on your feet!', 'info');
  }
  function b_die() {
    const P = G.P; P.hp = 0; P.dead = true; B.dying = 1.3; P.st.moveSpeed = 0;
    snd('death', { vol: 1 }); b_call(Fx, 'shake', 3); b_call(Haptic, 'buzz', 80);
    b_call(Fx, 'burst', P.x, P.y - 4, { n: 24, colors: ['#ffffff', '#ff6a6a', '#ffd25a'], spd: 70, life: 0.8, size: 2 });
    Bus.emit('death', P);
  }

  /* ------------------------------------------------------------------ end of run ------------------------------------------------------------------ */
  function b_end(win, opt) {
    if (B.ended) return null; opt = opt || {};
    const P = G.P, stg = G.stage, R = G.run;
    B.dying = 0; B.cur = null; B.queue.length = 0;
    B.hold = false; B.toastQ = []; b_lsEnd(false);
    if (P && G.time >= 480) b_quest('survive8', 0); // (counted live)
    b_flushQuests();
    const bonus = win ? Math.round((stg.bonus || 100) * (B.nightmare ? 1.5 : 1)) : 0;
    const goldHome = Math.max(0, R.gold) + bonus;
    const unlocked = [];
    if (win) {
      b_quest('beat_' + stg.id, 1); b_quest('bosses', 1); if (B.nightmare) b_quest('nightmare', 1);
      const sv = G.save;
      if (sv) {
        sv.beaten = sv.beaten || {}; sv.nightmare = sv.nightmare || {};
        const first = !sv.beaten[stg.id]; sv.beaten[stg.id] = true; if (B.nightmare) sv.nightmare[stg.id] = true;
        const nx = C.nextStage(stg.id);
        if (nx && first) { b_call(Meta, 'unlock', 'stage:' + nx.id); unlocked.push('stage:' + nx.id); }
        if (first && !nx) unlocked.push('ending');
        sv.stats = sv.stats || {}; const hw = sv.stats.heroWins || (sv.stats.heroWins = {});
        if (P && !hw[P.char]) { hw[P.char] = 1; b_quest('herowin', 1); }
      }
    }
    b_quest('runs', 1);
    b_flushQuests();
    b_call(Meta, 'addGold', goldHome);
    const sv = G.save;
    if (sv) {
      const s = sv.stats || (sv.stats = {});
      const add = (k, v) => { s[k] = (s[k] || 0) + (v || 0); };
      add('kills', R.kills); add('runs', 1); add('wins', win ? 1 : 0); add('mined', R.mined); add('time', Math.round(G.time)); add('evolved', R.evolved.length);
      add('chests', R.chests); add('goldEarned', R.goldTotal + bonus);
      s.bestLevel = Math.max(s.bestLevel || 0, P ? P.level : 0);
      const bt = s.bestTime || (s.bestTime = {}); bt[stg.id] = Math.max(bt[stg.id] || 0, Math.round(G.time));
    }
    // newly completed quests
    const now = b_questsDone(), qs = [];
    for (const q of C.QUESTS) if (now[q.id] && !(B.qDone0 && B.qDone0[q.id])) { qs.push(q.name); if (q.reward && q.reward.unlock) unlocked.push(q.reward.unlock); }
    b_call(Meta, 'save');
    clearSave();
    const summary = {
      win: !!win, stage: stg.id, stageName: stg.name, hero: P && P.char, time: G.time, level: P ? P.level : 1, kills: R.kills, gold: Math.max(0, R.gold), bonus,
      total: goldHome, unlocked, unlockedText: unlocked.map(unlockName), quests: qs, nightmare: B.nightmare, evolved: R.evolved.slice(), mined: R.mined, chests: R.chests,
      dmg: R.dmg, wdmg: Object.assign({}, R.wdmg), weapons: P ? P.weapons.map(w => ({ id: w.id, lv: w.lv })) : [], quit: !!opt.quit,
      loadsheds: R.loadsheds || 0, nextUpgrade: nextUpgrade()
    };
    B.ended = true; B.summary = summary;
    if (opt.quit) { G.mode = 'title'; G.boss = null; b_call(Music, 'stop'); b_call(UI, 'show', 'title'); return summary; }
    G.mode = win ? 'win' : 'dead';
    snd(win ? 'victory' : 'death', { vol: 1 });
    if (!win) b_call(Music, 'stop');
    b_call(UI, 'showEnd', summary);
    return summary;
  }
  /** cheapest next garage rank and how much gold is still missing (for the "one more run" line) */
  function nextUpgrade() {
    let total = 0; for (const it of C.SHOP) total += b_rank(it.id);
    const bank = (G.save && G.save.gold) || 0; let best = null;
    for (const it of C.SHOP) {
      const r = b_rank(it.id); if (r >= it.max) continue;
      let cost = b_call(Meta, 'cost', it.id); if (!(cost > 0)) cost = C.shopCost(it, r, total);
      if (!best || cost < best.cost) best = { id: it.id, name: it.name, rank: r + 1, cost, need: Math.max(0, cost - bank) };
    }
    return best;
  }
  function unlockName(key) {
    const [k, id] = String(key).split(':');
    if (k === 'hero' && C.HEROES[id]) return C.HEROES[id].name + ' ' + C.HEROES[id].title;
    if (k === 'weapon' && C.WEAPONS[id]) return C.WEAPONS[id].name;
    if (k === 'stage') { const s = C.STAGES.find(x => x.id === id); return s ? s.name + ' — ' + s.sub : id; }
    if (k === 'ending') return 'You reached the Cape!';
    return key;
  }
  C.unlockName = unlockName;

  /* ------------------------------------------------------------------ mid-run save ------------------------------------------------------------------ */
  function b_saveRun() {
    const P = G.P; if (!P || !G.run || B.ended || B.dying > 0 || !G.stage) return;
    const q = B.queue.map(x => ({ type: x.type, tier: x.tier | 0 }));
    if (B.cur && B.cur.type !== 'chest') q.unshift({ type: B.cur.type, tier: B.cur.tier | 0 });
    const R = G.run;
    Store.set('run', {
      v: 1, stage: G.stage.id, hero: P.char, nightmare: B.nightmare, time: G.time, x: Math.round(P.x), y: Math.round(P.y),
      level: P.level, xp: P.xp, xpNext: P.xpNext, hp: P.hp, weapons: P.weapons.map(w => ({ id: w.id, lv: w.lv, evo: !!w.evo })), passives: P.passives.map(p => ({ id: p.id, lv: p.lv })),
      boons: Object.assign({}, P.boons), rerolls: P.rerolls, skips: P.skips, banishes: P.banishes, revives: P.revives, banned: P.banned.slice(),
      run: Object.assign({}, R, { evolved: R.evolved.slice(), wdmg: Object.assign({}, R.wdmg) }), padN: B.padN, evI: B.evI, bossDead: B.bossDead, overMin: B.overMin,
      flags: Object.assign({}, B.flags), queue: q, goldFrac: B.goldFrac, qDone0: B.qDone0, gone: Array.from(B.gone).slice(-3000), usedIds: Array.from(B.usedIds), lsPlan: (B.lsPlan || []).slice(), lsN: B.lsN | 0, loadshed: G.loadshed > 0 ? G.loadshed : 0, saved: Date.now()
    });
  }
  function hasSave() { const s = Store.get('run', null); return !!(s && s.v === 1 && s.stage && s.hero); }
  function clearSave() { Store.del('run'); }
  function savedInfo() { const s = Store.get('run', null); if (!s) return null; return { stage: s.stage, hero: s.hero, time: s.time, level: s.level, gold: s.run && s.run.gold, saved: s.saved }; }
  function resumeSaved() {
    const s = Store.get('run', null);
    if (!s || s.v !== 1 || !C.STAGES.some(x => x.id === s.stage)) { clearSave(); return false; }
    start(s.stage, s.hero, { nightmare: s.nightmare, _resume: s });
    return true;
  }

  /* ------------------------------------------------------------------ lifecycle ------------------------------------------------------------------ */
  function start(stageId, heroId, opts) {
    opts = opts || {};
    const rs = opts._resume || null;
    // an abandoned saved run still pays out its gold (counts as a death)
    if (!rs && hasSave()) { const old = Store.get('run', null); if (old && old.run && old.run.gold > 0) { b_call(Meta, 'addGold', old.run.gold); b_call(Meta, 'save'); } clearSave(); }
    C.clearJobs();
    const stage = C.stageById(stageId);
    G.stage = stage; G.time = 0; G.tick = 0; G.boss = null; G.freezeT = 0; G.vacuumT = 0; G.overtime = 0;
    G.enemies.length = 0; G.shots.length = 0; G.foeShots.length = 0; G.pickups.length = 0; G.parts.length = 0; G.texts.length = 0;
    G.run = { kills: 0, gold: 0, goldTotal: 0, dmg: 0, dmgTaken: 0, mined: 0, chests: 0, level: 1, bossKilled: false, elitesKilled: 0, minis: 0, padstals: 0, shrines: 0,
      crates: 0, food: 0, evolved: [], wdmg: {}, hero: heroId, stage: stage.id, nightmare: !!opts.nightmare };
    Object.assign(B, { queue: [], cur: null, offers: null, spawnT: 0.3, evI: 0, lullT: 0, saveT: 0, flushT: 0, dying: 0, dawn: false, dawnT: 0, ended: false,
      nightmare: !!opts.nightmare, padN: 0, goldFrac: 0, overMin: 0, bossDead: false, flags: {}, q: {}, qDone0: b_questsDone(), statusT: 0, summary: null,
      gone: new Set(), usedIds: new Set(), dmgQ: [], dmgT: 0, hold: false, toastQ: [], lsPlan: [], lsN: 0, lsOn: false });
    if (G.loadshed > 0) { G.loadshed = 0; Bus.emit('loadshed', { on: false }); }
    G.loadshed = 0; B.lsPlan = b_lsPlan(stage);
    const heroOk = C.HEROES[heroId] ? heroId : 'riaan';
    const P = G.P = createPlayer(heroOk);
    recalc(); P.hp = P.maxHp;
    P.rerolls = 1 + 2 * b_rank('reroll'); P.skips = 1 + b_rank('skip'); P.banishes = b_rank('banish'); P.revives = P.st.revival; P.dashCharges = P.st.dashCharges;
    if (rs) {
      P.level = rs.level || 1; P.xp = rs.xp || 0; P.xpNext = rs.xpNext || C.xpNext(P.level);
      P.weapons = (rs.weapons || []).filter(w => C.WEAPONS[w.id]).map(w => Object.assign(b_newW(w.id), { lv: w.lv || 1 }));
      if (!P.weapons.length) P.weapons = [b_newW(C.HEROES[heroOk].start)];
      P.passives = (rs.passives || []).filter(p => C.PASSIVES[p.id]).map(p => ({ id: p.id, lv: p.lv || 1 }));
      P.boons = Object.assign({}, rs.boons || {});
      P.rerolls = rs.rerolls | 0; P.skips = rs.skips | 0; P.banishes = rs.banishes | 0; P.revives = rs.revives | 0; P.banned = (rs.banned || []).slice();
      recalc(); P.hp = clamp(rs.hp || P.maxHp, 1, P.maxHp); P.iframes = 2;
      P.x = rs.x || 0; P.y = rs.y || 0;
      G.time = rs.time || 0;
      Object.assign(G.run, rs.run || {}); G.run.evolved = (rs.run && rs.run.evolved) || []; G.run.wdmg = (rs.run && rs.run.wdmg) || {};
      B.padN = rs.padN | 0; B.evI = rs.evI | 0; B.bossDead = !!rs.bossDead; B.overMin = rs.overMin | 0; B.flags = rs.flags || {}; B.goldFrac = rs.goldFrac || 0;
      if (rs.qDone0) B.qDone0 = rs.qDone0;
      B.gone = new Set(rs.gone || []); B.usedIds = new Set(rs.usedIds || []);
      B.lsPlan = (rs.lsPlan || []).filter(t => t > G.time); B.lsN = rs.lsN | 0; B.resumeLs = rs.loadshed > 0 ? rs.loadshed : 0;
      // skip past events (boss is re-spawned by the director if it was alive)
      while (B.evI < stage.events.length && stage.events[B.evI].t <= G.time && stage.events[B.evI].kind !== 'boss') B.evI++;
      B.queue = (rs.queue || []).map(q => ({ type: q.type, tier: q.tier | 0 }));
      B.spawnT = 0; B.lullT = 3;
    }
    G.run.level = P.level;
    b_call(World, 'reset', stage);
    if (rs) { P.x = rs.x || 0; P.y = rs.y || 0; G.cam.x = P.x; G.cam.y = P.y; }
    b_call(Music, 'play', G.time >= 600 && !B.bossDead ? 'boss' : stage.music);
    G.mode = 'run';
    try { Input.enabled = true; } catch (e) {} // a run means gameplay input (menus switch it off)
    if (rs) b_call(UI, 'toast', 'Run resumed — ' + fmtTime(G.time), 'info');
    if (rs && B.resumeLs > 0) { B.lsOn = true; b_lsStart(B.resumeLs, true); B.resumeLs = 0; }
    b_saveRun();
    b_next();
    return P;
  }

  function update(dt) {
    const P = G.P; if (!P || !G.run || B.ended) return;
    if (G.mode !== 'run') return;
    G.time += dt; G.tick++;
    C.tickJobs(dt);
    if (B.dying > 0) { B.dying -= dt; if (B.dying <= 0) b_end(false); return; }
    // hero i-frames: ticked here (the Engine leaves them to Run); skip a tick if something else already changed them
    if (P.iframes > 0) { if (B.ifSeen == null || P.iframes === B.ifSeen) P.iframes = Math.max(0, P.iframes - dt); B.ifSeen = P.iframes; } else B.ifSeen = null;
    if (P.st.recovery > 0 && P.hp < P.maxHp) P.hp = Math.min(P.maxHp, P.hp + P.st.recovery * dt);
    // weapons
    for (let i = 0; i < P.weapons.length; i++) {
      const w = P.weapons[i], def = C.WEAPONS[w.id];
      if (def && def.fire) { try { def.fire(w, P, dt); } catch (e) { if (!w.data._err) { w.data._err = 1; console.error('weapon ' + w.id, e); } } }
    }
    b_statuses(dt);
    b_props(dt);
    b_director(dt);
    // timeline
    if (G.time >= 480 && !B.flags.s8) { B.flags.s8 = 1; b_quest('survive8', 1); }
    if (G.time >= 780 && !B.bossDead) {
      const om = Math.floor((G.time - 780) / 60) + 1;
      if (om !== B.overMin) { B.overMin = om; G.overtime = om; b_call(Fx, 'flash', '#ff2030', 0.5); b_call(UI, 'toast', om === 1 ? 'The night turns red…' : 'The red night deepens…', 'warn'); snd('warn', { vol: 1 }); }
    }
    if (B.dawn) { B.dawnT -= dt; if (B.dawnT <= 0) { b_end(true); return; } }
    b_loadshed(dt);
    // housekeeping
    B.saveT += dt; if (B.saveT >= 15) { B.saveT = 0; b_saveRun(); }
    B.dmgT = (B.dmgT || 0) + dt; if (B.dmgT >= 1) { B.dmgT -= 1; const q = B.dmgQ || (B.dmgQ = []); q.push(G.run.dmg); if (q.length > 61) q.shift(); B.propScan(); }
    B.flushT += dt; if (B.flushT >= 1.5) { B.flushT = 0; b_flushQuests(); }
    if ((G.tick & 15) === 0) b_call(Music, 'intensity', G.boss ? 1 : clamp(0.15 + G.enemies.length / 260, 0, 1));
  }
  /* ---------- load shedding: rolling blackouts (stages 2–5, sometimes Pretoria after the first win) ---------- */
  function b_lsPlan(stage) {
    const idx = C.STAGES.indexOf(stage), out = [];
    let n = 0;
    if (idx >= 1) n = Math.random() < 0.5 ? 1 : 2;
    else if (G.save && G.save.beaten && G.save.beaten.pretoria && Math.random() < 0.3) n = 1;
    if (n === 1) out.push(rand(180, 520));
    else if (n === 2) { out.push(rand(180, 330)); out.push(rand(out[0] + 100, 540)); }
    return out;
  }
  function b_lsStart(dur, quiet) {
    G.loadshed = dur; B.lsN = (B.lsN || 0) + 1; const N = randi(2, 6); B.lsStage = N;
    Bus.emit('loadshed', { on: true, stage: N, secs: dur });
    if (!quiet) { snd('powerdown', { vol: 1 }); b_call(UI, 'toast', 'LOAD SHEDDING — STAGE ' + N, 'warn'); b_call(Haptic, 'buzz', 30); }
  }
  function b_lsEnd(survived) {
    if (!(G.loadshed > 0) && !B.lsOn) return;
    G.loadshed = 0; B.lsOn = false; Bus.emit('loadshed', { on: false });
    if (survived) { snd('powerup', { vol: 1 }); b_toast('Power is back! ×1.5 XP while it lasted', 'info'); b_quest('loadshed', 1); G.run.loadsheds = (G.run.loadsheds || 0) + 1; }
  }
  function b_loadshed(dt) {
    if (G.loadshed > 0) { B.lsOn = true; G.loadshed -= dt; if (G.loadshed <= 0) b_lsEnd(true); return; }
    const plan = B.lsPlan; if (!plan || !plan.length || B.dawn) return;
    if (G.time >= plan[0]) {
      if (G.boss && !G.boss.dead) { plan.length = 0; return; }   // never during the boss
      plan.shift(); B.lsOn = true; b_lsStart(rand(25, 30));
    }
  }
  /** burn ticks (Run-owned: e.data.bDps; e.burnT drives the Engine's orange tint) */
  function b_statuses(dt) {
    const L = G.enemies;
    for (let i = 0; i < L.length; i++) {
      const e = L[i]; if (e.dead || !(e.burnT > 0)) continue; const d = e.data; if (!d || !(d.bDps > 0)) continue;
      e.burnT -= dt; d.bAcc = (d.bAcc || 0) + d.bDps * dt; d.bTk = (d.bTk || 0) - dt;
      if (d.bTk <= 0 || e.burnT <= 0) {
        d.bTk = 0.5; const a = d.bAcc; d.bAcc = 0;
        if (a >= 0.5 && !e.hidden) {
          if (G.run) { G.run.dmg += a; const k = d.bSrc || 'burn'; G.run.wdmg[k] = (G.run.wdmg[k] || 0) + a; }
          b_call(Engine, 'damage', e, a, { burn: true, kb: 0, kbx: 0, kby: 0 });
        }
        if (e.burnT <= 0) { e.burnT = 0; d.bDps = 0; }
      }
    }
  }
  /** prop charge decays when the hero steps away (Run-owned) */
  function b_props(dt) {
    const L = G.props; if (!L) return;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; if (!(p.charge > 0) || !p.data || p.kind === 'decor') continue;
      if (G.time - (p.data.touch || 0) > 0.15) {
        const k = p.def && p.def.decay != null ? p.def.decay : 0.6;
        p.charge = k === false ? p.charge : Math.max(0, p.charge - dt * k);
      }
    }
  }

  /* ------------------------------------------------------------------ public API ------------------------------------------------------------------ */
  Object.assign(Run, {
    start, update, hurt, recalc, createPlayer, chunkProps, resumeSaved, hasSave, clearSave, savedInfo, nextUpgrade,
    offers: (n, o) => offers(n, o),
    spawnFoe, breakProp, useShrine, buyPadstal, padstalPrice,
    addXp: b_xp, addGold: b_gold, heal: b_heal, openChest: b_openChest, evolveReady: () => G.P ? !!b_evoReady(G.P) : false,
    queueChest(tier) { b_queue({ type: 'chest', tier: tier | 0 }); },
    current() { return B.cur ? { type: B.cur.type, offers: B.offers, chest: B.chestRes, counts: G.P ? b_counts() : null } : null; },
    choose(o) {
      if (!B.cur || (B.cur.type !== 'levelup' && B.cur.type !== 'shrine')) return;
      if (o && o.kind === 'boon' && B.cur.type === 'shrine') b_call(Fx, 'ring', G.P.x, G.P.y, 30, o.rarityColor || '#fff', 0.5);
      if (o && o.kind === 'weapon' && o.isNew) b_quest('weapons', 1);
      b_apply(o); snd('click', { vol: 0.6 });
      b_close();
    },
    reroll() {
      const P = G.P; if (!P || !B.cur || P.rerolls <= 0) return B.offers || [];
      P.rerolls--; B.offers = B.cur.type === 'shrine' ? offers(3, { shrine: true }) : offers(B.offers ? B.offers.length : 0);
      snd('click', { vol: 0.6, pitch: 1.3 });
      return B.offers;
    },
    skip() {
      const P = G.P; if (!P || !B.cur || P.skips <= 0) return false;
      P.skips--; b_xp(0); snd('click', { vol: 0.5, pitch: 0.8 }); b_close(); return true;
    },
    banish(o) {
      const P = G.P; if (!P || !B.cur || P.banishes <= 0 || !o) return B.offers || [];
      P.banishes--; P.banned.push(o.kind === 'boon' ? 'boon:' + o.id : o.id);
      B.offers = B.cur.type === 'shrine' ? offers(3, { shrine: true }) : offers(B.offers ? B.offers.length : 0);
      return B.offers;
    },
    chestDone() { if (!B.cur || B.cur.type !== 'chest') return; b_close(); },
    pause() {
      if (!G.run || B.ended) return;
      b_saveRun();
      if (G.mode === 'run') G.mode = 'pause';
    },
    unpause() { if (G.mode === 'pause' && !B.ended) { G.mode = B.cur ? ({ levelup: 'levelup', chest: 'chest', shrine: 'shrine' })[B.cur.type] || 'run' : 'run'; b_next(); } },
    quit() { if (!G.run || B.ended) { G.mode = 'title'; b_call(UI, 'show', 'title'); return null; } return b_end(false, { quit: true }); },
    save: b_saveRun,
    isOver: () => B.ended,
    summary: () => B.summary
  });

  /* ------------------------------------------------------------------ Combat ------------------------------------------------------------------ */
  Object.assign(Combat, {
    /** weapon hit: might, crit (overcrit above 100%), statuses, knockback direction */
    hit(e, s) {
      if (!e || e.dead || !s) return 0;
      const sd = s.data;
      if (s.nohit || (sd && sd.nohit)) return 0;
      const base = s.dmg; if (!(base > 0)) return 0;
      let tgt = e, segK = 1;
      if (e.data && e.data.head) { // serpent body: forward to the head, once per shot per tick, at half strength
        tgt = e.data.head; if (!tgt || tgt.dead) return 0;
        const sd2 = s.data || (s.data = {}); if (sd2._wyT === G.tick && sd2._wy === tgt) return 0;
        sd2._wyT = G.tick; sd2._wy = tgt; segK = 0.5;
      } else if (e.boss && e.data && e.data.segs) { const sd2 = s.data || (s.data = {}); if (sd2._wyT === G.tick && sd2._wy === e) return 0; sd2._wyT = G.tick; sd2._wy = e; }
      const P = G.P, st = P && P.st;
      let dmg = base * segK * (st ? st.might : 1) * (0.93 + Math.random() * 0.14);
      let crits = 0; const c = st ? st.crit : 0;
      if (c >= 1) { crits = 1; if (Math.random() < c - 1) crits = 2; } else if (Math.random() < c) crits = 1;
      if (crits) dmg *= Math.pow(st.critDmg || 2, crits);
      // knockback direction
      let kx, ky;
      if (sd && sd.kbP && P) { kx = e.x - P.x; ky = e.y - P.y; }
      else if (s.kbFrom) { kx = e.x - s.kbFrom.x; ky = e.y - s.kbFrom.y; }
      else if (s.vx || s.vy) { kx = s.vx; ky = s.vy; }
      else { kx = e.x - (s.x || 0); ky = e.y - (s.y || 0); }
      const l = Math.hypot(kx, ky) || 1; kx /= l; ky /= l;
      const kb = tgt !== e ? 0 : (s.kb == null ? 1 : s.kb);
      // statuses
      const td = tgt.data || (tgt.data = {});
      if (s.slow && !tgt.boss) { tgt.slowT = Math.max(tgt.slowT || 0, s.slow * (st ? st.duration : 1)); tgt.slowAmt = Math.max(tgt.slowAmt || 0, 1 - (s.slowF || 0.5)); }
      else if (s.slow) { tgt.slowT = Math.max(tgt.slowT || 0, s.slow * 0.5); tgt.slowAmt = Math.max(tgt.slowAmt || 0, 0.2); }
      if (s.burn) { if (!(tgt.burnT > 0)) td.bDps = 0; tgt.burnT = Math.max(tgt.burnT || 0, s.burn.t * (st ? st.duration : 1)); if (dmg * s.burn.f > (td.bDps || 0)) { td.bDps = dmg * s.burn.f; td.bSrc = s.src; } }
      if (s.freeze && !tgt.boss && Math.random() < s.freeze) Combat.stun(tgt, 1.2);
      if (G.run) { G.run.dmg += dmg; const k = s.src || '?'; G.run.wdmg[k] = (G.run.wdmg[k] || 0) + dmg; }
      b_call(Engine, 'damage', tgt, dmg, { crit: crits, kbx: kx, kby: ky, kb, src: s.src });
      return dmg;
    },
    /** stop an enemy in its tracks (bosses are immune) */
    stun(e, t) {
      if (!e || e.dead || e.boss || (e.data && e.data.head)) return;
      e.freezeT = Math.max(e.freezeT || 0, t);
    },
    /** weapons chip boulders and break crates */
    hitProp(p, s) {
      if (!p || !s || p.used || p.dead) return;
      if (s.nohit || (s.data && s.data.nohit) || !(s.dmg > 0)) return;
      const def = C.PROPS[p.kind]; if (!def || !def.breakable) return;
      p.data = p.data || {};
      if ((p.data.hitT || 0) > G.time) return;
      p.data.hitT = G.time + 0.22;
      p.hp -= s.dmg * ((G.P && G.P.st.might) || 1);
      p.flash = 0.1;
      if (p.hp <= 0) breakProp(p);
      else { b_call(Fx, 'burst', p.x, p.y - 3, { n: 2, colors: ['#a09080', '#d0c0a0'], spd: 30, life: 0.3, size: 1, grav: 80 }); if (p.kind !== 'crate') snd('mine', { vol: 0.2, pitch: 1.4 }); }
    }
  });

  /* ------------------------------------------------------------------ wiring ------------------------------------------------------------------ */
  Bus.on('kill', b_onKill);
  Bus.on('steal', o => { if (o && o.gold > 0 && G.run && !B.flags.stolenTip) { B.flags.stolenTip = 1; b_call(UI, 'toast', 'A baboon grabbed ' + o.gold + ' gold! Catch it!', 'warn'); } });
  Bus.on('pickup', b_onPickup);
  // Android may kill a background tab at any time: save the run whenever the page is hidden.
  try {
    document.addEventListener('visibilitychange', () => { if (document.hidden && G.run && !B.ended) b_saveRun(); });
    window.addEventListener('pagehide', () => { if (G.run && !B.ended) b_saveRun(); });
  } catch (e) {}
})();
