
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
  const textOf = x => x.src === 'spell' || x.src === 'potion' ? T.magic(x.src, x.id, x.gold) : x.src === 'crest' ? 'Turn one of your dice into a 6. It Surges.' : x.text;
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
      if (c.undertow) row.appendChild(tapOn(h('button.mg' + (S.undertow ? '.on' : ''), { 'aria-pressed': String(!!S.undertow) }, h('span.mg-a', null, houseEl('tidewell', 40)), h('span.mg-t', null, h('b', null, 'Undertow'), h('i', null, S.undertow ? 'Change after the reveal' : 'Tidewell, once a game'))), () => { S.undertow = !S.undertow; paint(); T.changed(); }));
      for (const x of list) { const q = of(x), on = !!q; row.appendChild(tapOn(h('button.mg' + (on ? '.on' : '') + (x.gold ? '.gold' : '') + (on && !complete(x, q) ? '.todo' : ''), { 'aria-pressed': String(on) }, h('span.mg-a', null, painted(...castArt(x))), h('span.mg-t', null, h('b', null, x.name), h('i', null, on ? sumOf(x, q) : short(x)))), () => toggle(x))); }
      if (open && of(open)) ed.appendChild(editor(open, of(open)));
      el.classList.toggle('open', !!ed.children.length);
    }
    const short = x => { return x.src === 'crest' ? 'Emberwick, once a game' : textOf(x) || 'A gift from ' + C.creatures[T.v.term.creature].name; };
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
    T.say(nothing ? 'Nothing to tweak. Watching the others…' : canSpark && c.dice.length ? (o.title || 'Tap a die to reroll it for a Spark') : (o.title || 'Any last-moment magic?'));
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
    const su = b.all('surge'), fi = b.all('fizzle');
    for (const e of su) { const a = T.anchor(e.p), c = Art.fx.center(a), mine = isMe(e.p), extra = [].concat(...(e.chains || [])); Art.fx.burst(c.x, c.y, { color: '#ffd27a', radius: mine ? 150 : 90, count: mine ? 34 : 16 }); snd('surge', { vol: mine ? 1 : .55 }); if (mine) { buzz(H.surge); T.banner('Surge!', extra.length ? 'Bonus ' + (extra.length > 1 ? 'dice' : 'die') + ': ' + extra.join(' + ') : null, 'gold', 1100); } else T.float(a, 'Surge! +' + extra.reduce((s, x) => s + x, 0), 'gold'); if (board && board.bonus) board.bonus(e.p, extra); await b.sleep(mine ? 650 : 260); }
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
  function nextMoment() { const m = momentQ.shift(); if (!m || !T.el) { momentOn = false; return; } if (T.playing && T.beat && T.beat.t !== 'doors') { momentQ.unshift(m); momentOn = true; setTimeout(nextMoment, 300); return; } momentOn = true; const el = h('button.mom', { 'aria-live': 'polite' }, m[0]()); over.appendChild(el); let done = false; const end = () => { if (done) return; done = true; el.classList.add('out'); setTimeout(() => { el.remove(); nextMoment(); }, 420); }; el.addEventListener('click', end); setTimeout(end, m[1]); }
