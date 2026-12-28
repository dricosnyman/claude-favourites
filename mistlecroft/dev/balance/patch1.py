import re,sys
F='/home/user/claude-favourites/mistlecroft/src/10_engine.js'
s=open(F,encoding='utf-8').read()
def rep(a,b,n=1):
    global s
    c=s.count(a)
    if c!=n: print('COUNT',c,'expected',n,'::',a[:140]); sys.exit(1)
    s=s.replace(a,b)

# --- header comment
rep("""              test{step, ing}  (Sulking Beast) · whisper{emoji}
              workshop ops: brew study feed cast gift trade accept decline cancel drink discard, or ws{ops:[...], ready}
""","""              whisper{emoji}   (the Beast's Test travels inside the lock: choice.test)
              workshop ops: brew gild feed cast discard, or ws{ops:[...], ready}
""")
# --- step 1: Tug and Beast view
rep("if (ch.id === 'tug') data.mine = { band: ch.data.band[pid] || null };","if (ch.id === 'tug') data.mine = { target: ch.data.target[pid] != null ? ch.data.target[pid] : null };")
rep("tested: ch.data.tested[pid] === ch.round };","tested: (ch.data.tested[pid] || 0) > 0 };")
# --- step 3: Wager privacy
rep("""  function spendCast(S, g, pid, e, c, ctx) {
    const P = g.P[pid];
    if (e.kind === 'spell') { const s = P.book.find(x => x.uid === e.uid); if (s && !s.shown) s.shown = true; if (ctx && ctx.pp) ctx.pp.cast++; }""",
"""  function spendCast(S, g, pid, e, c, ctx) {
    const P = g.P[pid];
    if (e.kind === 'spell') { const s = P.book.find(x => x.uid === e.uid); if (s && !s.shown) { if (ctx && ctx.held) ctx.held.show.push([pid, s.uid]); else s.shown = true; } if (ctx && ctx.pp) ctx.pp.cast++; }""")
rep("else if (e.kind === 'crest') { P.crest--; }\n  }\n  function castEvent(S, g, pid, e, c, extra) {","else if (e.kind === 'crest') { P.crest--; if (ctx && ctx.held) ctx.held.crest[pid] = (ctx.held.crest[pid] || 0) + 1; }\n  }\n  function castEvent(S, g, pid, e, c, extra, vis) {")
rep("return ev(S, 'cast', d);","return ev(S, 'cast', d, vis);")
rep("""      if (t.rerolls.length) ev(S, 'spark-reroll', { p: pid, n: t.rerolls.length, refs: t.rerolls.slice() });
      for (const c of t.casts) {
        const e = effectOf(g, pid, c); if (!e) continue;
        spendCast(S, g, pid, e, c, { pp: ch.pp[pid] });
        effs.push({ pid, e, c });
        castEvent(S, g, pid, e, c, { when: 'tweak' });
      }""","""      if (t.rerolls.length) ev(S, 'spark-reroll', Object.assign({ p: pid, n: t.rerolls.length }, held ? {} : { refs: t.rerolls.slice() }));
      for (const c of t.casts) {
        const e = effectOf(g, pid, c); if (!e) continue;
        const own = held && !e.hex;   // private dice: your own QUICK effects stay secret until the Reveal
        spendCast(S, g, pid, e, c, { pp: ch.pp[pid], held: own ? held : null });
        effs.push({ pid, e, c });
        castEvent(S, g, pid, e, c, { when: 'tweak' }, own ? [pid] : null);
        if (own) held.casts.push([pid, { p: pid, kind: e.kind, id: e.id, gold: !!e.gold, fx: e.fx, target: null, targets: null, when: 'tweak', late: true }]);
      }""")
rep("const rd = ch.rd, order = priority(g), effs = [];\n    for (const pid of order) {\n      const t = rd.tw[pid]; if (!t) continue;\n      const P = g.P[pid], k = kOf(g);",
"const rd = ch.rd, order = priority(g), effs = [];\n    const held = PRIVATE_DICE[ch.id] && !rd.revealed ? (rd.held = rd.held || { show: [], crest: {}, casts: [] }) : null;\n    for (const pid of order) {\n      const t = rd.tw[pid]; if (!t) continue;\n      const k = kOf(g);")
rep("""      processPrepared(S, g, ch, R);
      ch.rd.revealed = true;
      const show = {};""","""      releaseHeld(S, g, ch);
      for (const pid of priority(g)) if (ch.rd.under[pid]) { g.P[pid].crest--; ev(S, 'crest', { p: pid, power: 'undertow' }); }
      processPrepared(S, g, ch, R);
      ch.rd.revealed = true;
      const show = {};""")
rep("""  function guarded(g, ch, target) {""","""  /* the Wager's private QUICK effects become public at the Reveal */
  function releaseHeld(S, g, ch) {
    const h = ch.rd.held; if (!h) return;
    for (const [pid, uid0] of h.show) { const s = g.P[pid].book.find(x => x.uid === uid0); if (s) s.shown = true; }
    for (const [, d] of h.casts) ev(S, 'cast', d);
    ch.rd.held = null;
  }
  function guarded(g, ch, target) {""")
rep("rd.under[pid] = true; g.P[pid].crest--; ev(S, 'crest', { p: pid, power: 'undertow' }); }","rd.under[pid] = true; }   // spent and announced at the Reveal")
rep("  const PRIVATE_DICE = { wager: true };\n","")
rep("  const FORMS = ['flare', 'ward', 'trick'];\n","  const PRIVATE_DICE = { wager: true };   // challenges whose personal dice stay secret until the Reveal\n")
# wager: fizzles only once the dice are public
rep("""    peekInfo: (g, ch, x) => ({ dice: ch.rd.rolls[x].dice.slice(), sf: ch.rd.rolls[x].sf }),
    resolve(S, g, ch) {
      const k = kOf(g), rd = ch.rd; let actual = 0;""","""    surges() {},   // no Surges; fizzles are counted once the dice are public
    peekInfo: (g, ch, x) => ({ dice: ch.rd.rolls[x].dice.slice(), sf: ch.rd.rolls[x].sf }),
    resolve(S, g, ch, R) {
      const k = kOf(g), rd = ch.rd; let actual = 0;
      for (const p of g.order) afterRoll(S, g, p, rd.rolls[p], R, 'wager');""")
# view: crest shown to rivals must not reveal a private Kindle
rep("passes: P.passes, house: P.house, crest: P.crest, ash: P.ash, shushed: shushed(g, pv.id), whispersLeft",
    "passes: P.passes, house: P.house, crest: P.crest + (pv.id !== pid && g.ch && g.ch.rd && g.ch.rd.held ? g.ch.rd.held.crest[pv.id] || 0 : 0), ash: P.ash, shushed: shushed(g, pv.id), whispersLeft")
# --- step 4: Brew leak
rep("ev(S, 'brew', { p: pid, first: first ? id : null }); ev(S, 'brew-private', { p: pid, id, uid: made.uid }, [pid]);","ev(S, 'brew', { p: pid }); ev(S, 'brew-private', { p: pid, id, uid: made.uid, first }, [pid]);   // potion names are hidden: \"first of the term\" is told to the brewer and in the Chronicle")
rep("case 'brew': return n(e.p) + ' brewed a potion' + (e.first ? ' — the first ' + C.potions[e.first].name + ' of the term!' : '.');\n      case 'brew-private': return 'You brewed ' + C.potions[e.id].name + '.';",
    "case 'brew': return n(e.p) + ' brewed a potion.';\n      case 'brew-private': return 'You brewed ' + C.potions[e.id].name + (e.first ? ' — the first of the term! It will carry your name in the Chronicle.' : '.');")
# --- step 5: Second Look watchers are secret until the Reveal
rep("v.step = st ? { id: st.id, type: st.type, opensAt: st.opensAt, deadline: st.deadline, who: st.who.slice(), done: st.who.filter(p => st.done[p]),",
    "const anon = !!st && st.type === 'peek' && !over;   // RULES §4: the others only learn that \"someone is taking a second look\"\n    const seen = anon ? st.who.filter(p => p === pid) : st ? st.who : [];\n    v.step = st ? { id: st.id, type: st.type, anon, opensAt: st.opensAt, deadline: st.deadline, who: seen.slice(), done: seen.filter(p => st.done[p]),")
rep("locked: !!(st && st.who.includes(pv.id) && st.done[pv.id]), waiting: !!(st && st.who.includes(pv.id) && !st.done[pv.id]),",
    "locked: !!(st && st.who.includes(pv.id) && st.done[pv.id] && (st.type !== 'peek' || pv.id === pid)), waiting: !!(st && st.who.includes(pv.id) && !st.done[pv.id] && (st.type !== 'peek' || pv.id === pid)),")
rep("if (changed.length) ev(S, 'peek-change', { who: changed }, changed);","for (const pid of changed) ev(S, 'peek-change', { who: [pid] }, [pid]);")
# --- step 6: undertow offer
rep("undertow: P.house === 'tidewell' && P.crest > 0, payload: '{step, choice:{...fields}, casts:[{src,uid|power,...params}], alt?, undertow?}'","undertow: P.house === 'tidewell' && P.crest > 0 && !!C.undertow && !(C.undertow === 'target' && g.N === 2), payload: '{step, choice:{...fields}, casts:[{src,uid|power,...params}], undertow?}'")
# --- step 7: Tug nudges that are blocked are not hexes
rep("""          let failed = false;
          for (const m of x.c.moves) {
            if (m.owner !== x.pid && guarded(g, ch, m.owner)) { failed = m.owner; continue; }
            clampDie(m.owner, m.die, m.dir); moves.push({ p: x.pid, owner: m.owner, die: m.die, dir: m.dir, spell: x.e.id });
          }
          if (failed) hexFails(S, g, ch, x.pid, failed, x.e.id);""","""          const blocked = {};
          for (const m of x.c.moves) {
            if (m.owner !== x.pid && guarded(g, ch, m.owner)) { blocked[m.owner] = (blocked[m.owner] || 0) + 1; continue; }
            clampDie(m.owner, m.die, m.dir); moves.push({ p: x.pid, owner: m.owner, die: m.die, dir: m.dir, spell: x.e.id });
          }
          for (const t in blocked) ev(S, 'nudge-blocked', { p: x.pid, target: t, n: blocked[t] });   // RULES §6.8: these nudges are not hexes, so no Spark for the Glimmerward""")
i=s.index("  function hexFails(S, g, ch, caster, target, label) {"); j=s.index("  /* RULES §4 hex cap:",i); s=s[:i]+s[j:]
rep("      case 'shush': return n(e.p) + ' is Shushed'","      case 'nudge-blocked': return n(e.target) + '\\u2019s dice shrugged off ' + e.n + ' nudge' + (e.n > 1 ? 's' : '') + ' from ' + n(e.p) + '.';\n      case 'shush': return n(e.p) + ' is Shushed'")
# --- step 8: finale commit event cast ids
rep("casts: Object.fromEntries(g.order.map(p => [p, rd.casts[p].map(c => { const e = effectOf(g, p, c) || {}; return { src: c.src, id: e.id || null }; })])) });",
    "casts: Object.fromEntries(g.order.map(p => [p, all.filter(x => x.pid === p).map(x => ({ src: x.c.src, id: x.e.id }))])) });")
# --- step 9: drops only happen when a spell needs the room; a full book at a shared shelf takes the Spark
rep("""        for (const u of sub.drop) { const i = P.book.findIndex(s => s.uid === u); if (i >= 0) { returnSpell(g, R, P.book[i].id); P.book.splice(i, 1); ev(S, 'drop-spell', { p: pid }); } }
        let room = Math.max(bookCap(g) - P.book.length, sub.drop.length);
""","")
rep("t.from.forEach((id, j) => { if (a && a.includes(j) && room > 0) { addSpell(g, pid, id, t.gold); got.push(id); room--; } else returnSpell(g, R, id); });",
    "t.from.forEach((id, j) => { if (a && a.includes(j) && makeRoom(pid)) { addSpell(g, pid, id, t.gold); got.push(id); } else returnSpell(g, R, id); });")
rep("""      const g = S.g, order = priority(g);
      for (const pid of order) {
        if (!st.who.includes(pid)) continue;
        const P = g.P[pid], sub = st.sub[pid], tasks = g.loot[pid] || [];""","""      const g = S.g, order = priority(g), drops = {};
      for (const pid of st.who) drops[pid] = st.sub[pid].drop.slice();
      const makeRoom = pid => {   // a new spell needs a free slot, or one of the spells its owner offered to drop
        const P = g.P[pid];
        if (P.book.length < bookCap(g)) return true;
        while (drops[pid] && drops[pid].length) {
          const u = drops[pid].shift(), i = P.book.findIndex(s => s.uid === u);
          if (i >= 0) { returnSpell(g, R, P.book[i].id); P.book.splice(i, 1); ev(S, 'drop-spell', { p: pid }); return true; }
        }
        return false;
      };
      for (const pid of order) {
        if (!st.who.includes(pid)) continue;
        const P = g.P[pid], sub = st.sub[pid], tasks = g.loot[pid] || [];""")
rep("""          const P = g.P[pid], ti = rk.group.indexOf(pid), sub = st.sub[pid];
""","""          const sub = st.sub[pid];
""")
rep("""          let got = -1;
          for (const j of pref) if (!taken[j]) { if (door === 'library' && P.book.length >= bookCap(g)) break; got = j; break; }
          if (got < 0 && taken.every(x => x)) {
            addSparks(g, pid, door === 'library' ? kOf(g).LIB_SHARED_MISS_SPARK : kOf(g).GREEN_SHARED_MISS_SPARK);
            res[pid] = null; continue;
          }
          if (got < 0) { res[pid] = null; continue; }
""","""          let got = pref.find(j => !taken[j]);
          if (got == null) { const i = taken.indexOf(false); got = i >= 0 ? i : -1; }   // "each takes 1": your ranking ran out, so the first one left
          if (got >= 0 && door === 'library' && !makeRoom(pid)) got = -1;               // a full book with nothing offered to drop: declined
          if (got < 0) {   // anyone left without one gains 1 Spark
            addSparks(g, pid, door === 'library' ? kOf(g).LIB_SHARED_MISS_SPARK : kOf(g).GREEN_SHARED_MISS_SPARK);
            res[pid] = null; continue;
          }
""")
rep("          void ti;\n","")
# --- step 10: when the Tweak window opens
rep("""  /* RULES §4: the Tweak window is skipped when no player has a Spark, a QUICK potion or an uncast QUICK spell (or a free QUICK power) */
  function canTweak(S, g, ch, pid) {
    const P = g.P[pid], pp = ch.pp[pid];
    if (P.sparks > 0) return true;
    if (P.pots.some(x => CONTENT.potions[x.id].timing === 'Q')) return true;""","""  /* RULES §4: the Tweak window is skipped when nobody could use it: no Spark with something to spend it on, no potion
     (any potion, so that a skipped window never tells the table which potions you hold), no uncast QUICK spell or power */
  function canTweak(S, g, ch, pid) {
    const P = g.P[pid], pp = ch.pp[pid], C = CH[ch.id];
    if (P.sparks > 0 && (ownRefs(g, ch, pid).some(r => r.spark) || (C.canHush && C.canHush(g, ch, pid)) || (C.sparkLight && C.sparkLight(g, ch, pid)))) return true;
    if (P.pots.length) return true;""")
rep("""    if (P.sparks > 0 && fin.rd.rolls[pid]) return true;
    if (P.pots.some(x => CONTENT.potions[x.id].timing === 'Q')) return true;""","""    if (P.sparks > 0 && fin.rd.rolls[pid]) return true;
    if (P.pots.length) return true;""")
# --- step 11: Thunderclap in the Cauldron only reaches rivals who acted
rep("const targets = x.e.fx === 'hexAll' ? rivals(g, x.pid) : [x.c.target];\n      for (const t of targets) { const v = landHex(S, g, ch.hexed, x.pid, t, x.e.id, protOf(g, ch, t));",
    "const targets = x.e.fx === 'hexAll' ? rivals(g, x.pid).filter(t => !C.hexable || C.hexable(g, ch, t)) : [x.c.target];\n      for (const t of targets) { const v = landHex(S, g, ch.hexed, x.pid, t, x.e.id, q => protOf(g, ch, q));")
rep("    acted: (ch, p) => !!(ch.rd.ch[p]","    hexable: (g, ch, t) => CH.cauldron.acted(ch, t),   // RULES §6.9: heat can only be added to a rival who Stirred or Added\n    acted: (ch, p) => !!(ch.rd.ch[p]")
# --- step 12: rebounds
i=s.index("  function landHex(S, g, cap, caster, target, label, prot) {"); j=s.index("  const protOf = ",i)
s=s[:i]+"""  function landHex(S, g, cap, caster, target, label, protFn) {
    const prot = protFn ? protFn(target) : 0;
    if (prot) {
      if (prot === 1 || prot === 2) addSparks(g, target, 1);
      ev(S, 'hex-fail', { p: caster, target, label, rebound: prot === 2 });
      if (prot !== 2) return null;
      const back = protFn(caster);                       // a rebound is a hex on its caster: their own protection stops it, and so does the cap
      if (back) { if (back !== 3) addSparks(g, caster, 1); ev(S, 'hex-fail', { p: target, target: caster, label, rebound: false }); return null; }
      if (cap[caster]) return null;
      cap[caster] = true; return caster;
    }
    if (cap[target]) { addSparks(g, caster, kOf(g).HEX_REFUND); ev(S, 'hex-fizzle', { p: caster, target, label }); return null; }
    cap[target] = true; return target;
  }
"""+s[j:]
rep("landHex(S, g, ch.hexed, caster, target, e.id, protOf(g, ch, target));","landHex(S, g, ch.hexed, caster, target, e.id, q => protOf(g, ch, q));")
rep("landHex(S, g, rd.hexed, pid, c.target, e.id, 0)","landHex(S, g, rd.hexed, pid, c.target, e.id, null)")
rep("landHex(S, g, rd.hexed, x.pid, t, x.e.id, 0)","landHex(S, g, rd.hexed, x.pid, t, x.e.id, null)")
# --- step 13: no Test in the last round
rep("        const ing = String(c.test);\n","        const ing = String(c.test);\n        if (ch.round >= k.BEAST_ROUNDS) bad('Round ' + k.BEAST_ROUNDS + ' is for guessing only: a Test would come too late.');\n")
rep("if (ch.data.tested[pid] < k.BEAST_TESTS) f.push({ key: 'test'","if (ch.data.tested[pid] < k.BEAST_TESTS && ch.round < k.BEAST_ROUNDS) f.push({ key: 'test'")
# --- step 14: caps
rep("""      while (P.ings.length > satchelCap(g)) { let wi = 0, wv = 1e9; P.ings.forEach((x, i) => { const v = ingValue(g, pid, x);""",
    """      while (P.ings.length > satchelCap(g)) { let wi = 0, wv = 1e9; const dup = P.ings.some(x => countOf(P.ings, x) > 1); P.ings.forEach((x, i) => { if (dup && countOf(P.ings, x) < 2) return; const v = ingValue(g, pid, x);""")
rep("while (P.pots.length > potionCap(g)) { P.pots.splice(0, 1);","while (P.pots.length > potionCap(g)) { let wi = 0; P.pots.forEach((x, i) => { if ((POTION_V[x.id] || 3) < (POTION_V[P.pots[wi].id] || 3)) wi = i; }); P.pots.splice(wi, 1);")
# --- step 17: passages stay private
rep("""ev(S, 'take-spells', { p: pid, n: got.length, src: t.src || null });""","""ev(S, 'take-spells', { p: pid, n: got.length, src: pubSrc(t.src) });""")
rep("ev(S, 'gain-ings', { p: pid, n: l.length, src: t.src || null });","ev(S, 'gain-ings', { p: pid, n: l.length, src: pubSrc(t.src) });")
rep("ev(S, 'gild', { p: pid, id: s.shown ? s.id : null, src: src || null,","ev(S, 'gild', { p: pid, id: s.shown ? s.id : null, src: pubSrc(src),")
rep("  const gildCheap = (g, pid) =>","  const PASSAGE_SRC = { stacks: 1, cellar: 1, classroom: 1 };   // which Passage you took is yours to tell (RULES §5)\n  const pubSrc = src => !src ? null : PASSAGE_SRC[src] ? 'passage' : src;\n  const gildCheap = (g, pid) =>")
rep("if (real || why) ev(S, 'dusk', { d: real, dusk: g.dusk, p: pid || null, why: why || null });","if (real || why) ev(S, 'dusk', { d: real, dusk: g.dusk, p: why === 'loft' ? null : pid || null, why: why === 'loft' ? 'passage' : why || null });")
# moth: names of eaten potions stay hidden
rep("ev(S, 'moth-eats', { who: eaten.map(x => x.p), ids: eaten.map(x => x.id) });","ev(S, 'moth-eats', { who: eaten.map(x => x.p), n: eaten.length });\n      for (const x of eaten) ev(S, 'moth-ate', { p: x.p, id: x.id }, [x.p]);")
rep("return 'The Moth Queen drinks ' + e.ids.length + ' potion' + (e.ids.length === 1 ? '' : 's')","return 'The Moth Queen drinks ' + e.n + ' potion' + (e.n === 1 ? '' : 's')")
rep("      case 'crest': return n(e.p)","      case 'moth-ate': return 'The Moth Queen drank your ' + C.potions[e.id].name + '.';\n      case 'crest': return n(e.p)")
# --- step 19: a Ghost's move does not count as the player's own
rep("""      try { dispatch(S, { seq: a.seq, player: p.for, kind: inner.kind, payload: inner.payload || {}, entropy: a.entropy, at: a.at }, R); }
      catch (e) {""","""      const GP = S.g && S.g.P[p.for], missed = GP ? GP.missed : 0;
      try { dispatch(S, { seq: a.seq, player: p.for, kind: inner.kind, payload: inner.payload || {}, entropy: a.entropy, at: a.at }, R); if (GP) GP.missed = Math.max(GP.missed, missed); }   // only the player's own move ends the Ghost
      catch (e) {""")
rep("payload: '{step, door, pass?, painted?, crown?, tailwind?}'","payload: '{step, door, pass?, crown?, tailwind?}'")
# dead code: swaps were cut in v2
i=s.index("    // 3. swaps\n"); j=s.index("    // 4. Starfall, Steadfast",i); s=s[:i]+s[j:].replace("    // 4. Starfall, Steadfast","    // 3. Starfall, Steadfast",1)
i=s.index("      case 'swap': {\n        const list = Array.isArray(c0.swaps)"); j=s.index("      case 'hex': r.target = rivalParam(g, pid, c0.target); if (C.hexParams)",i); s=s[:i]+s[j:]
rep("case 'reroll': case 'set': case 'steadfast': case 'swap': return own;","case 'reroll': case 'set': case 'steadfast': return own;")
rep("    if (e.id === 'tanglevine' || e.id === 'thornwater' || e.id === 'chex') { /* target already set */ }\n","")
rep("    // 5. bonuses to your own totals","    // 4. bonuses to your own totals")
rep("    // 6. hexes in Priority order of the casters","    // 5. hexes in Priority order of the casters")
rep("and applied at step 6","and applied at step 5")
open(F,'w',encoding='utf-8').write(s)
print('ok',len(s))
