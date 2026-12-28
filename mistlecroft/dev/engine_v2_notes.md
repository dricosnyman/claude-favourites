# ENGINE handoff — Mistlecroft (RULES v2.0)

State at handoff: `src/10_engine.js` (~3,950 lines) implements RULES **v2.0**, parses, builds (`node tools/build.js --out …` OK), and **2,500 checked v2 games at 2–6 players ran with 0 refused actions, 0 invariant violations, 0 stuck games** (`node tools/sim.js --games 500 --players N --mix all8 --check --quiet`). Balance tuning has NOT started. The unit tests in `tools/sim.js --test` are still the **v1** tests and crash on v2 (see "Known bugs").

## 1. Structure of src/10_engine.js (in file order)
One IIFE; exports `API` to the global `Engine` (Object.assign) and to `module.exports`.
1. **Header comment** — API and action kinds (partly v1 wording: still mentions `test`, trades; update it).
2. **`K`** — every tunable constant (v2 values, RULES §15). Per-game overrides via `options.k` (`kOf(g)` merges, cached by `g.kkey`); the sim mutates `Engine.K` / `Engine.CONTENT` with `--set`.
3. **`CONTENT`** — ingredients, houses (v2 colours/crests), 16 spells, 7 potions, 6 creatures (3 tiers, finale in Mighty), 5 villains, 10 modifiers, 14 ambitions, 9 door types (incl. Crown), 8 passages, 9 lots + `LOT_N`, 11 challenges, families, whispers, forfeits, `startOptions` (length/pace/forfeits for the lobby UI), policies.
4. **Utilities** — `RuleError`/`bad`, `mix32`, `hashStr`, `makeRng` (sfc32), `rngFor(entropy, seq)`, `clone`, `cloneState` (log array shared shallowly), `kOf`, `ev()` (log events with optional `vis:[pids]`).
5. **Lobby** — `lobby()`, `lobbyAction` (join/leave/rename/avatar/kick/start/rematch{same}/tap/pause/pace), `normaliseOptions` (test hooks: `challenges`, `villain`, `creature`, `modifier` incl. `'none'`, `timetable`, `houses`, `replaySeed`, `k`).
6. **Setup** — `makeTimetable` (≤⌈n/3⌉ per family, ≥1 each when n≥3), `buildDeck` (26 cards), `newPlayer`, `startGame` (Choir excluded at N=2).
7. **Steps** — `openStep(S,type,who,timer,lead,extra)`; `pending`, `allDone`.
8. **Resources** — `addGlow` (also appends `g.glowLog` for fly-to-lantern), `addSparks`/`clampSparks`, `addIngs`, `addPotion`, `drawSpell`/`returnSpell`/`addSpell`, caps.
9. **Creature/Dusk/Brightest/Priority** — `thresholds`, `totalBond`, `evalCreature` (stage from TOTAL Bond, Keeper = strict max), `addBond`, `keeperAt(g,pid,stage)`, `changeDusk` (Dawnflare tracked separately for Dawnbringer), `brightestOf`, `priority`, `shush` (time index `g.t`: challenge k = 2k, its Corridor = 2k+1). `gloamed()` is a stub returning false (Gloamward cut).
10. **Effects** — `CREATURE_POWERS` (free QUICK/PREPARED powers), `spellFx`, `potionFx`, `creaturePower`, `hexPlus`, `effectOf(g,pid,cast)`.
11. **Dice** — `newRoll`, `faceVal` (Steadfast), `surgeRoll` (chains, Comet, Toad Mighty +2), `rollSum`, `afterRoll` (surge/fizzle events, Daredevil, Thunderlark Young).
12. **Challenge framework** — `addLead/takeLead` (animation timeline `g.tl`), `beginChallenge` (per-player `ch.pp[pid]`: cast/limit/used/glim/adj/badj/noQuick/mirror/lowlight/starlure/larkSpark/spent; `ch.hexed` hex-cap map), `startChallengePlay`, `chAdvance` (stage machine: each module's `stages()` list), `STAGE` {choose, peek (= Second Look), reveal, react (= Undertow only), roll, tweak (auto-skip via `canTweak`), resolve, talk, apply, score, show}, `validateCasts` (timings P/Q/FP/FQ; Glowdrop timing `CH`), `prepParams`, `processPrepared` (P effects at Reveal; Hushwater via hex cap), `landHex` (**hex cap**: protection → fail, cap unused; Glimmerward gold rebounds; second hex on a target fizzles and refunds 1 Spark), `refGet/refSet/ownRefs`, `validateTweak`, `qAllowed`, `quickParams`, `resolveTweaks` (order: Spark rerolls → spell rerolls → sets → [swaps, unused] → Starfall/Steadfast → hex landing decided → surges → bonuses → hexes), `placeAll` (ties: nearest, halves up), `finishChallenge` (awards or `C.glowOf` for the Market; no consolation on an all-player tie; last place gets an ingredient-of-choice **loot task**; Bounty, Defiance, Lowlight, Starlure, Mirrorshade, Gambler tracking; snapshots c1/half; Choir shush step), `afterChallenge` (Dusk +1 → Corridor).
13. **The 11 challenge modules `CH.*`** — duel (Duel of Lanterns, `duelVals`), spire (Glide +2), pantry (personal Shelf die, shared Snore, Hush), wager (Show step), market (`glowOf` = ⌈kept/2⌉, kept clamped 0–10), mirrors (perks Spark/ingredient/mirror-3 Spark at N≥5), beast (Test inside the lock, answered at Reveal), tug (secret target, nudges), cauldron (6+d6, one ADD, Perfect 20 = Spark), warding ((N−1)d6 + `WARD_BASE`, hold +4, Craven −3, Valiant +2), rune (default by last-round claim counts). Module hooks: `init, roundInit, stages, choosers, validate, dflt, roll, resolve, final, peekInfo, publicChoice, allowP, allowQ, bonus, hex, bonusParams, hexParams, castParams, starfall, steadfast, surges, sparkPhase, canHush, sparkLight, refs, sharedRefs, setShared, undertow ('target'|'mirror'|'rune'), glowOf, ownAdj, noCasts, quickAtChoose, chooseKind, afterTweaks, onReveal`.
14. **Step handlers `STEP.*`** — rite, draft (keep 2 spells + 1 Ambition), term, brief, talk, choose, peek, react, tweak, show, shush, hunger, loot (tasks: take / rank / ings / gild), doors, workshop (multi-action), commit (finale). Helpers: `task`, `drawN`, `openLoot`, `gildCheap`, `gildSpell`, `grantLot`.
15. **Corridor** — `beginCorridor`, `grantLone`, `grantShared`, `grantSharedOne` (Tailwind), `grantPassage` (8), `resolveDoors` (Shadow-walker `st.alone/st.shared`, Mosshorn Young Spark, Warden crowd, Gloam dark door, Crown door), `startWorkshop` (Puddlewisp/Quillsquid/Lanterntoad triggers), `WS_OPS = brew, gild, feed, cast, discard`, `wsOp`, `corridorSpell`, `enforceCaps`, `workshopEnd` (Moth hunger step), `corridorEnd`.
16. **Long Bell** — `heartPerDie`, `beginFinale` (Heart = ⌊perDie × total Resolve⌋ + N × Dusk), `nextToll` (Requiem), `finCastCtx/finAllowed/finParams` (QUICK spells only; potions: Glowdrop/Owlsight(one rival)/Hushwater at commit, Steadyhand/Brightflask/Thornwater at tweak), `STEP.commit`, `validateFinTweak`, `finAdvance` (peek → reveal+roll → tweak (auto-skip) → strike), `finReveal` (Swarm, Hunt), `eclipseFaces`, `finRoll` (Bramblewump Mighty), `finStrike` (bonus Moon dice never Eclipse; Shards on non-breaking tolls; per-toll hex cap), `endFinale` (Valor ÷8, Last Light 4 split nearest-half-up, unspent ±1).
17. **Reckoning** — `ambitionProgress/ambitionMet` (v2 conditions), `reckoning` (Keeper's Pride, Ambitions lowest-first, tie-breaks incl. Moon-die roll-off), `chronicle`.
18. **Apply** — `closeStep` (defaults; `H.safe` fallback for loot), `stepAction`, `workshopAction` (`ws` batch), `whisper`, `dispatch`, `doTimeout` (requires `action.at ≥ deadline` and matching `step`), `applyMut` (in place, used by the sim), `apply` (clone; RuleError → same state + `lastError`; stale system actions → identical state object), `deadline`, `timeout`.
19. **View** — `view`, `diceView`, `chView`, `corView`, `finView`, `castable`, `validateCastShape`, `paramSpec`, `choiceFields`, `choicesFor`, `legal`, `feed`, `log`, `eventText`.
20. **Bots** — `POL` (default=Ghost, balanced, random, greedy, cautious, hoarder, aggressor, ambition, engine, expert; `"base/plan"` swaps only the finale plan), value tables, `duelEval`, `CHB.*` per challenge, `botPrepared`, `wantRerolls`, `botTweak`, `botPeek`, `botReact`, `doorValue`, `botDoors`, `botLoot`, `botWorkshop` (Ghost = first recipe, else gild), `botCommit` (expert mixes the critic's 3-3-0 / 1-1-4 / 2-2-2 / 0-2-4 plans), `botFinTweak`, `botAct`, `safeAction`, `policyOf`, `bot`.
21. **Export** — `API` incl. `_` internals (applyMut, makeRng, placeAll, runePattern, CH, STEP, POL, STALE, RuleError, LOT_V…).

## 2. RULES v2.0 coverage
Implemented: everything in the changelog — 11 challenges incl. Duel of Lanterns; 4 currencies (no Lessons, no Growth track); Workshop Brew/Gild/Feed/Cast (+Discard for caps); no Trade/Gift/Trader; 16 spells / 7 potions / 8 passages; creature 3 tiers with finale in Mighty; new houses; Undertow restricted (target/mirror/rune; not N=2 duel; not finale); hex cap; tweak auto-skip; T_TWEAK 7 s; batched Second Look; Choir excluded at N=2; new Ambitions (Shadow 4 of 5 = `nch − AMB.shadowMiss`, Gambler, Lightbringer 2 tolls, Night Owl 30 in one toll, Daredevil 3 incl. Moon surges, Dawnbringer Dawnflare ≤1); Market ⌈kept/2⌉; Warding Craven; Tug targets; Beast Test at Reveal, 9/7/5; Wager Show; Cauldron 6+d6/one ADD/Spark; Mirrors perks; ties nearest-half-up; no consolation on full ties; finale Heart/Shards/LL 4/Valor÷8; Owlsight finale = one rival; Mirrorshade no finale effect.
Untested or weakly tested on v2 (no v2 unit tests yet): Undertow react path, Owlsight finale peek, hex-cap fizzle refund, Glimmerward gold rebound under the cap, Tutor's Hour gild 2, Moth hunger, Crown door, Exam Week cheap gild + Spark, Puddlewisp Mighty wildcard brew, Quillsquid Mighty double QUICK casts in the finale, Requiem, Long Night (perDie 5.5, 4 tolls).
Not implemented: auto-Spark preset ("reroll my 1s") is left to the UI; H4 (Duel split-mix) and H17 (kingmaking) metrics; opaque lock payloads (honour mode: Net/UI concern).

## 3. Scratch files (`/tmp/claude-0/s/935337507796/scratchpad/engine/`)
All are **already merged** into `src/10_engine.js`; none needs applying.
- `parts/01…10_*.js` — the original v1.0 engine split by section (v1; history only).
- `k2.js` — v2 `K` + `CONTENT` (merged). `ch2.js` — v2 challenge modules (merged). `fin2.js` — v2 Long Bell (merged). `bots2a.js`, `bots2b.js` — v2 bots (merged). `bots_old_tail.js` — v1 bot tail (backup).
- `quick.js`, `dbg.js` (strict driver: throws on any refused action; `node dbg.js <policy> <timetable,csv>`), `speed.js` — dev drivers.
- `base/` — the v1.0 baseline suite outputs (`all8_*p.md`, `expert4.md`, `ghost.md`, `random.md`, `expcau.md`, `h9.md`, `run.sh`). `dist/` — build output.

## 4. tools/sim.js
`node tools/sim.js --games N --players 4 --mix all8 [--check] [--seed S] [--set KEY=VAL …] [--villain x] [--modifier x|none] [--timetable a,b] [--md out.md] [--json out.json] [--quiet]`; `--h9 --games 600` = finale best-response matrix (plans spread/smart/allin/late/expert via `balanced/<plan>`); `--test` = unit tests (v1, broken). 4 worker threads, ~220–390 games/s.
Reports: strategy win rates, Glow by source, §15 key rates, per-challenge table, ambitions by policy, houses/keepers/villains/modifiers, spells, pace, and the hypotheses table **H1, H2, H3, H5, H6, H7, H8, H10, H11, H12, H13, H14, H15, H16, H18, H20, H22, H23, H24** directly; **H9** via `--h9`; **H19/H21** via mixes (`default,expert,expert,expert`; `random,expert,expert,expert`; `expert,cautious,cautious,cautious`); **H4, H17 not measured**. The hypothesis table title still says "(…) under the current rules"; the H4 row text says "not in v1.0 rules" — update.

## 5. BALANCE.md
Holds **v1.0 numbers only** (Part A: baseline, H9 matrix, v1 ambiguities). Part B (v2) must be written.

## 6. Ambiguities resolved (v2, beyond BALANCE.md §A6)
- `WARD_BASE`: §6.10/changelog say +3, §14/§15 say +2 → **2** used (constants table); flag to the lead.
- Last-place "ingredient of your choice" is a loot task resolved in the **next loot step** (the Corridor's, after the doors); Market consolation likewise.
- Glowdrop can be drunk at any challenge Choose step and at a finale commit (+2 Glow at the Reveal); not in other choose-type steps (doors, shush…).
- Study Hall/Classroom/Tutor gild = loot task "gild up to n" (skipped if no plain spell). Tailwind on Study Hall = 1 Spark.
- Market: Lowlight, Starlure and Mirrorshade have no effect (no Standard Awards); kept Moonbeams clamped 0–10 after bonuses/hexes.
- Undertow changes only the challenge's `undertow` field; declaring it elsewhere is refused.
- Pantry: spells cannot reroll the shared Snore die (only Hush); Moonlatch may set it.
- Heart with Warden + Long Night: perDie = 5 + (4.5−5) + (5.5−5) = 5.0. Heart floors perDie × total Resolve.
- Owlsight in the finale requires naming exactly one rival.
- Finale: no protections exist (Glimmerward/Shroud are PREPARED), so finale hexes only face the per-toll cap.
- Creature finale powers need **Mighty**.
- Shadow-walker: alone or Passage in ≥ `nch − 1` Corridors (short games: 2 of 3).
- Gambler counts every Spark spent in that challenge (rerolls, Hush, Ward light, Tug extra nudges).

## 7. Known bugs / debts
1. `tools/sim.js --test` is v1 (duel forms, lessons, Steadfast finale test…) and crashes at the duel test — rewrite for v2, adding per-challenge `view()` redaction tests (RULES §4 asks for them).
2. Header comment of 10_engine.js lists v1 actions (`test`, trades).
3. Dead code kept harmlessly: swap handling in `resolveTweaks/quickParams`, `gloamed`, `FORMS`, `castsPublic` alts, `rd.turn/alt`.
4. `view().you.stats` exposes internal counters (fine, own data).
5. Not yet re-run: the e2e test (`tools/e2e.js`) against the real v2 engine.

## 8. Snapshot of v2 numbers (3,000 games, 4p, all8, untuned) and hunches
Win rates: Expert 34%, Ambition 33%, Engine 33%, Greedy 28%, Aggressor 24%, Hoarder 23%, Cautious 21%, **Random 3.3%** (band 5–12, likely fails with strong bots: random bids/doors are now punished harder).
Glow: mean 37.7 (winner 46.2); awards 18.7, Valor 5.3, Ambition 2.6, finale total ≈ 7.8.
Passing already: H1 (35/36/29), H2 (wake 23%, 3.3 rounds, 2.7 choices), H5 (ρ 0.69, but **no-bid share 0.2%** < 10% → fail on that clause; bots almost always bid), H8 (3%), H11 (0.55; LL holder wins 37.5%), H13, H15 (Tidewell 22.5% borderline), H16, H24 (21 min max timers is **below** the 24–32 band).
Likely failing and why:
- **H10**: toll 1/2/3/survive = 23/58/16/2% (band ≤5/30–50/35–55/5–20). The Heart is still too small relative to burst plans; try `HEART_PER_DIE` 5.5–6 and check bot finale plans (Greedy all-in still common).
- **H6 Warding hold 67%** (band 45–65): slightly high → `WARD_BASE` 3 (the other reading of the rules) probably fixes it.
- **H7 correct guesses 72%** (band 35–60): Tests + sniffing find the Craving too often; consider fewer clues per Sniff or later Test answers (rule change → lead).
- **H12 halfway leader 42.7%** (45–60): close.
- **H14 Ambitions 3–75%**: Collector and Shadow-walker still near-impossible for bots; Steady Hand too easy.
- **H20 Rune contested 52%** (20–45): bot herding; also more runes per round would lower it.
- **H22 Keeper wins 52%** (≤30%): total-Bond stages make the creature reach Mighty often and Keeper's Pride + Mighty powers are strong; tune `KEEPER_PRIDE` and thresholds.
- **H23 Dusk** 0.6–2.8 for four villains (band 4–9): Dawnflare/Bell Rope/held wards drain Dusk; v2's Heart no longer depends much on Dusk, but the band still fails → `DUSK_PER_CHALLENGE` 2 or weaker Dawnflare.
- **H3** gap 0.6 now passes; Perfect 26% passes.

## 9. view(state, pid) and choices (as implemented now)
`view` returns `{ v, phase, me, seq, at, room, host, paused, winner, games, options{length,pace,forfeits,challenges,replay}, players[], lastError (only if for me: {player, seq, kind, message}), taps, term, you, step, prevStep, ch?, cor?, fin?, loot?, result?, dice[], timeline, glowChanges[], choices, feed[] }`.
- **phase**: `lobby | rite | draft | term | challenge | corridor | finale | over`.
- **players[]**: `{id,name,avatar,seat,color,host,ready,gone, glow,sparks,bond,ings(count),pots(count), spells{n,gold,list:[{uid,id|null,gold,shown}]}, passes,house,crest,ash,shushed,whispersLeft,gloamward(false),keeper,brightest,missed,locked,waiting,resolve,finDmg,firsts}` (+ `ambition, ings[], potions[], by` when over).
- **term**: `{villain,creature,modifier,timetable[],nch,ci,dusk,duskMax,bondTotal,stage(0 egg…3 mighty),thresholds[3],keeper,fav,brightest[],liveBrightest[],lead,priority[],seed}`.
- **you**: `{id,glow,sparks,bond,ings[],potions[{uid,id}],spells[{uid,id,gold,shown}],passes,house,crest,ash, ambition{id,have,need,…}, houseOffer[],draftOffer[{uid,id}],ambOffer[], intel, shushed, gloamward, by{source:glow}, stats, gild{n,different}, caps{sparks,satchel,potions,book}}`.
- **step**: `{id,type,opensAt,deadline,who[],done[],mine,waiting,info (my Second Look data),options (shush),ctx (loot: 'market'|'corridor')}`; step types: `rite draft term brief choose peek reveal? react tweak talk show shush hunger loot doors workshop commit` (finale uses `commit`, `peek`, `tweak`).
- **ch**: `{id,n,round,brightest[],data (public challenge data; beast/tug secrets removed; data.mine = my beast clues / my tug target), choices{pid:choice} (own before reveal; all after, via publicChoice), rolls{pid:{type:'wand'|'moon',dice,nat,extra,chains,bonus,hex,sf}}, revealed, revealAt, casts, shroud[], shared, rolloffs, offer (runes), mine{casts,tweak,pp}, out, commit, strength, vals (duel dice after tweaks), shown (wager), testsLeft (beast), hexed[]}`.
- **cor**: `{n,last,doors[],dark,shelf[],green[],apo,passages[] (mine),at,slipped,mine,ready[],casted[]}`. **loot**: my tasks `[{t:'take',from[],n,gold,src} | {t:'rank',door,items[]} | {t:'ings',n,src} | {t:'gild',n,src}]`.
- **fin**: `{toll,tolls,heart,heartMax,res{},start{},why{},dmg{},log[{n,dmg,raw,commit,heartBefore,heartAfter,top,shard?,rolls}],over,fallen,lastLight[],used, rd{n,stage,revealed,revealAt,requiem[],hunted[],swarm[],commit (mine until revealed),rolls{pid:{dice,extra,chains,eclipse[]}},mine{tweak,casts,hushed,eclipse}}}`.
- **dice[]**: every die now on the table: `{owner|null, type:'wand'|'moon', ref, face, nat?, extra?, surge?, shared?, villain?, rune?, woven?, sky?, rolloff?, eclipse?, fullMoon?, round|toll}` (Wager dice hidden until reveal except mine).
- **timeline**: `{seq, marks:[{t:'reveal'|'roll'|'score'|'awards'|'doors'|'strike', at, ms}]}` — server times (action time + 600 ms + preceding animations); steps open (`opensAt`) after them.
- **glowChanges[]**: last 40 `{p,d,src,glow,seq,at}` (src: awards, market, bounty, doors, passages, potions, lots, spells, creature, keeper, ambition, valor, shards, lastLight, unspent).
- **feed[]**: last 40 visible events `{i,seq,at,t,ci,text,private,data}`; `Engine.log(state,pid)` gives all (unredacted if pid omitted).
- **choices** (null when nothing to do): base `{step,type,done,opensAt,deadline,kind}` plus, by type:
  - rite: `fields:[{key:'house',type:'one',options:[{v,label,text}]}]` → `lock{step,house}`
  - draft: fields spells (`many`, min=max=2) + ambition (`one`) → `lock{step,spells:[uid,uid],ambition}`
  - term/brief/talk: `kind:'ready'` → `ready{step}`
  - choose: `{challenge,round,sub ('target'|'nudge' for Tug),fields,casts:[castable],undertow:bool,default}` → `lock{step, choice:{…fields}, casts:[{src:'spell'|'potion'|'creature',uid|power,…params}], undertow?}`. Fields per challenge: duel `target`(player, with dice) + `strike`(0/1 with strike/guard values); spire `move`; pantry `act`; wager `guess`(number 0–3N); market `bids`(lots, budget); mirrors `mirror`(with perk); beast `guess`(one, ruledOut flags) + `sniff`(flag, not round 3) + `test`(one, optional); tug round 1 `target`(number C±6), nudge rounds `nudges`(max 3, free 1, cost 1, dice, sky); cauldron `act`(stir/add with ings, disabled after 1 ADD/settle); warding `light`(number); rune `rune`(faces).
  - castable entry: `{src,uid,power,id,fx,gold,timing,hex,name,text,params:[{key,type:'player'|'players'|'dice'|'faces'|'die'|'their-die'|'number'|'nudges'|'ingredients',…}]}`.
  - peek: `{info, fields}` → `lock{step, choice?}` (finale: `dice?`)
  - react (Undertow): `fields:[{key:'choice',only:<field>,current,fields}]` → `lock{step, choice:{<field>:v}}`
  - show (Wager): `fields:[{key:'die',options:[{v,face}]}]` → `lock{step,die}`
  - tweak: `{challenge,dice:[{ref,v,sides,spark}],sparks,casts,hush,hushCost,sparkLight,sparkLightValue}` → `tweak{step,rerolls:[ref],casts:[…],hush?,sparks?}` (finale: Moon dice refs `d0…`, plus Puddlewisp `{src:'creature',power:'crerollall'}`)
  - shush/hunger: `fields` → `lock{step,target}` / `lock{step,potion}`
  - loot: `{tasks,book,bookCap}` → `lock{step, picks:[per task: [indices] | [ranked indices] | [ings] | [spell uids]], drop:[uids]}`
  - doors: `{doors:[{v,label,lone,shared,dark}],passages:[{v,id,label,text}],passes,tailwind,shelf,green,apo}` → `lock{step,door|'passage',pass?,crown?,tailwind?}`
  - workshop: `{ops,recipes[{id,recipe,can}],rootcraft,wildcard,gild{spells,cost,different,can},corridorSpells[{uid,id,gold,used,params}],fav,over}` → single ops `brew{recipe,ings?,rootcraft?}`, `gild{spell,ings}`, `feed{ings}`, `cast{spell,ings?}`, `discard{items}` or `ws{ops:[{op,…}],ready}`, then `ready{step}`
  - commit: `{fields:[dice 0..res],resolve,heart,casts (Glowdrop, Owlsight{targets:[1]}, Hushwater{target}),requiem}` → `lock{step,dice,casts}`
- Lobby `choices`: `{kind:'join'|'start'|'ready', host, canStart, options: CONTENT.startOptions}`.
