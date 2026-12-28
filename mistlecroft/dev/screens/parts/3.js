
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
    const prevV = T.v; T.st = state; const v = T.v = Engine.view(state, Net.me); if (!v || !v.you) return; if (v.ch) chs[v.ch.id] = v.ch;
    T.el.dataset.phase = v.phase;
    const news = lastSeq ? (state.log || []).filter(e => e.seq > lastSeq && (!e.vis || e.vis.includes(v.me))) : [];
    const script = v.seq !== lastSeq || first ? buildScript(v) : null; lastSeq = v.seq;
    if (!shown) syncHud(v); T.warm(v);
    const end = script ? script.beats[script.beats.length - 1] : null, t = now();
    if (script) scriptSeq = v.timeline ? v.timeline.seq : scriptSeq;
    for (const e of news) if (e.t === 'whisper') bubble(e.p, e.emoji);
    if (news.length < 90) news.forEach(e => report(e, script));
    if (script && t < end.at + end.ms - 300 && !(first && v.step && t > v.step.opensAt)) { run(script); return; }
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
    clearTimeout(openTimer); const v = T.v, st = v.step; syncHud(v, true); pausedView(v);
    if (askew.size && (v.phase !== 'challenge' || (v.ch && v.ch.round !== T.askRound) || (st && st.type === 'choose' && v.ch && v.ch.id !== 'duel'))) { askew.clear(); refreshAvatars(); } if (v.ch) T.askRound = v.ch.round;
    if (v.phase === 'over') { closeCtl(); clearAct(); if (uiKey !== 'over') { uiKey = 'over'; closeBoard(); const d = PHS.over, el = (d && d.render ? d.render : GEN.over)(T, v); if (el) { T.boardEl.appendChild(el); T.scene('villain', v.term.villain, 'dim'); } } return; }
    if (!st) return; uiKey = null;
    if (st.id === stepId && T.ctl) { patchStep(v); return; }
    const d = st.opensAt - now(); if (d > 250 && !open && st.id !== stepId) { closeCtl(); openTimer = setTimeout(() => { if (T.el && T.v.step && T.v.step.id === st.id && !T.playing) openStep(T.v); }, Math.min(d, 20000)); if (['term', 'draft'].includes(st.type)) return; ensureBoard(v); if (T.board && T.board.sync) T.board.sync(v); return; }
    openStep(v);
  }

  /* ================================================================== THE STEP SYSTEM */
  const draftKey = v => 'mc.draft.' + v.room + '.' + (v.games || 0) + '.' + v.step.id;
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
    const land = glide(); openStep2(v); land();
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
      case 'keeper': if (e.p) tickerSay((own ? 'You are' : P(e.p).name + ' is') + ' the Keeper now.', 'paw'); break;
      case 'shush': snd('hex', { vol: .5 }); if (!own) { tickerSay((e.by === me ? 'You shushed ' : P(e.by) ? P(e.by).name + ' shushed ' : 'Hush falls on ') + P(e.p).name + '.', 'hush'); pingRival(e.p); break; } T.moment(() => h('div.mo.gloam', null, h('span.mo-i', { html: Art.icon('hush', 64) }), h('div.t-title', null, 'You are Shushed'), h('p', null, (e.by && e.by !== me && P(e.by) ? P(e.by).name + ' did this. ' : '') + 'No QUICK spells until the next challenge ends.')), 2600); break;
      case 'rejoin': tickerSay(T.name(e.p) + ' is back.', 'lantern'); break;
      case 'timeout': if (e.who && e.who.includes(me)) tickerSay('Time ran out. The castle chose for you.', 'clock', 3200); break;
      case 'moth-eats': if (e.n) T.moment(() => h('div.mo.gloam', null, h('span.mo-p', null, painted('villain', 'moth')), h('div.t-title', null, 'Hunger'), h('p', null, 'The Moth Queen drinks ' + plural(e.n, 'potion') + '. Dusk +' + e.n + '.')), 2600); break;
      case 'quill-ink': tickerSay('Quillsquid ink: you saw ' + P(e.target).name + '’s spellbook.', 'eye'); break;
      case 'creature-power': if (own) tickerSay('A gift from the ' + C.creatures[v.term.creature].name + (e.sparks ? ': +' + plural(e.sparks, 'Spark') : e.glow ? ': +' + e.glow + ' Glow' : '') + '.', 'paw'); break;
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
