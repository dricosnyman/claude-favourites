# KAROO NIGHTS — design doc and team contract

An original survivors-like roguelite for an Android phone, played by a passenger on the N1 from Pretoria to Cape Town.
One self-contained offline HTML file (plus optional PWA wrapper). HD pixel art: crisp low-res sprites, smooth modern light and glow.
Everything is original: names, creatures, art, music. Mechanics lessons only from the genre (see "Research takeaways").

Pitch: **Survive the night. Drive to the Cape.** Each stage is one leg of the real N1 route at night. Shadow creatures pour out of the dark;
your hero's weapons fire on their own; you steer, pick upgrades and grab loot. Survive until 10:00, kill the stage boss and dawn breaks.
Beating a stage unlocks the next leg on the route map.

---------------------------------------------------------------------------------------------------------------------------------

## 1. Research takeaways we are building on (numbers are tuning baselines)

- One verb (move). Auto-fire. Decisions = where to stand + which card. Rewards every few seconds.
- Weak → god-like in one run. Evolutions (max weapon + paired passive → boss chest) create mid-run goals.
- Slot-machine chest = the jackpot moment: 1–1.5 s build-up, rarity beam, items revealed, gold ticker, fanfare.
- 6 weapon slots + 6 passive slots. Weapons Lv 1–8, passives Lv 1–5. 3 choices per level (4th card chance = 1 − 1/(1+luck)). Reroll / Skip / Banish (limited, from meta).
- XP to next level: 5 at Lv1, +10 per level to Lv20, +13 per level to Lv40, +16 after. One-off +600 at Lv20 and +2400 at Lv40 with ×2 XP until that level is reached.
- Gems: tiers by value (≤2 blue, ≤9 green, ≤49 red, else purple). Over 350 gems on the floor → new XP goes into one big purple gem.
- Waves on a per-minute script: roster + minimum on-screen count + spawn interval; refill to the minimum. Hard cap 380 enemies. Far off-screen enemies are moved back near the player instead of deleted.
- Chests: 1 item, 10% → 3 items, 3% → 5 items (each × (1+luck)). Evolutions take priority when eligible.
- Breakables drop: heal (common), gold, magnet vacuum (from Lv 8), freeze (from Lv 4), screen-bomb (rare).
- Megabonk: map is full of choices. **Padstal** (roadside farm stall) = chest you buy with gold, price 25 × 1.35^n. **Windpump shrine** = stand in it 3 s to charge → choose 1 of 3 stat boons with rarity. Rarity weights 70 / 20 / 8 / 2 (common / rare / epic / legendary), luck shifts upward. Overcrit: crit chance > 100% rolls a second crit.
- DRG:S: digging. **Ore boulders** sit everywhere; walking into one mines it automatically (and weapons chip it). They drop gold and XP, gold-vein and diamond rocks drop much more. Boulders are solid: they block the player and most ground enemies (flyers and wraiths pass), so you can use them as cover / chokepoints.
- Elites drop chests and get a light beam. Bosses telegraph every attack generously (touch precision is poor).
- A 10–20 s lull after each elite/miniboss. Queue choice screens so only one shows at a time.
- Mobile: portrait first, landscape works. Floating joystick that appears under the thumb (lower ~70% of screen), radius ~60 CSS px, dead zone ~12%, full speed by ~65% deflection, base follows the thumb when dragged past the edge. Double-tap = dash. Auto-pause on hide. **Mid-run save** (Android kills background tabs). 30 fps battery saver. Haptics 10–20 ms on big events. Cards ≥ 56 px tall with a 350 ms input lock.
- Clutter: player always drawn on top with an outline; enemy bullets a distinct colour (hot pink/red) from player effects; damage numbers toggle; particle caps; audio voice cap with ducking.
- Performance: ≤ 380 enemies, ≤ 300 player shots, ≤ 300 particles, ≤ 350 gems, ≤ 40 damage numbers. All sprites pre-rendered at boot. Spatial hash. No per-frame allocation in hot loops where avoidable. Adaptive quality: if frames average > 22 ms for 2 s, halve particles and drop the glow pass.

## 2. The game

### Run structure (one stage = one run, about 10–12 minutes)
- 0:00 dusk → deepening night → 10:00 **the stage boss arrives** ("the last shadow before dawn"). Waves keep coming, lighter, during the boss.
- Minibosses (big elite versions of stage enemies, 3× size feel, golden outline, light beam) at 2:30, 5:00 and 7:30. Each drops a chest. A 15 s lull follows each.
- Kill the boss → **dawn sweep**: warm light floods the screen from the east, every enemy burns away, gems are vacuumed, victory screen.
- If the boss is still alive at 13:00 the night turns red: enemies gain +100% HP and speed every minute (soft cap, keeps runs finite).
- Death keeps the gold you collected. Victory adds a bonus and unlocks the next stage.
- Optional **Nightmare** toggle per stage once beaten: enemies +60% HP, +15% speed, +30% spawns; gold ×1.5.

### Stages (the N1, in order)
| id | name | subtitle | look | enemy roster (early → late) | boss |
|---|---|---|---|---|---|
| pretoria | Pretoria | Jacaranda Night | dark lawns, purple jacaranda trees, petal carpets, street lamps, low walls | gloomling, duskbat, thornback, jackal, golem | treant — the Jacaranda Treant |
| freestate | Free State | Sunflower Plains | dark gold fields, sunflowers, maize rows, grain silos, fences | gloomling, crow, scarecrow, mole, thornback | harvester — the Harvester (scarecrow giant) |
| karoo | Great Karoo | Starlit Desert | red-ochre earth, karoo bushes, koppies, windpumps, sheep skulls | jackal, scorpion, tumbleweed, wraith, golem | colossus — the Koppie Colossus |
| hexriver | Hex River Pass | Frost Mountains | blue-grey rock, snow patches, bare vineyards | imp, baboon, wraith, golem, duskbat | wyrm — the Pass Wyrm (segmented frost serpent) |
| cape | Cape Town | Table Mountain | fynbos, proteas, pale sand, tide pools | crab, gull, baboon, mist, scorpion | southeaster — the Southeaster (a giant cloud spirit; its "tablecloth" rolls over you) |

### Heroes (start weapon · passive · unlock)
| id | name | start weapon | perk | unlock |
|---|---|---|---|---|
| riaan | Riaan the Ranger | sling | +10% projectile speed; +1% damage per level | free |
| thandi | Thandi the Storm-Caller | storm | −8% cooldown | beat Pretoria |
| koos | Oom Koos the Braai Master | embers | +25 max HP, −5% move speed | kill 2,500 enemies (total) |
| lerato | Lerato the Scout | boomerang | +15% move speed, +1 dash charge | reach level 25 in a run |
| zola | Zola the Birder | hadeda | +20% luck | evolve any weapon |
| sipho | Sipho the Miner | thorns | mines 3× faster, +25% gold | mine 150 boulders (total) |
| drico | Drico the Driver | hooter | +10% everything-ish: +10% might, area, move | beat Cape Town (secret until then) |

### Weapons (Lv 1–8) and evolutions (weapon Lv 8 + paired passive owned → next chest)
| id | name | behaviour | pairs with | evolution id → name |
|---|---|---|---|---|
| sling | Spark Sling | glowing pebble at nearest enemy; levels add count, damage, pierce | band | comet → Comet Sling (big piercing comets that explode) |
| embers | Ember Orbit | coals orbit the hero | hourglass | sunwheel → Sunwheel (permanent blazing ring, burns) |
| boomerang | Boomerang | thrown at nearest, flies out and returns, pierces all | veldskoen | twingale → Twin Gale (two spiralling boomerangs) |
| storm | Storm Call | lightning strikes random enemies on screen | coffee | supercell → Highveld Supercell (strikes chain to 4 more) |
| dust | Dust Devil | damaging aura around the hero, slows | hide | sandstorm → Sandstorm (huge aura that also pulls gems in) |
| thorns | Thorn Line | thorns erupt in a line where you are heading | hat | acacia → Acacia Wrath (thorn cross in 4 directions, bleeds) |
| ice | Frost Fan | fan of ice shards in facing direction, slows | rooibos | blizzard → Blizzard (shards in all directions, freeze chance) |
| hadeda | Hadeda | ibis familiar dive-bombs enemies (loud!) | coin | flock → Hadeda Flock (3 birds + a screech that stuns the screen every 10 s) |
| fireworks | Firecrackers | lobbed shells explode in an area | pockets | finale → Grand Finale (cluster shells, multicolour) |
| beam | Sun Lens | a rotating beam of focused light | biltong | solar → Solar Flare (two beams, much wider) |
| hooter | Taxi Hooter | (Drico only) sound-wave cone ahead, big knockback | piggy | taxirank → Taxi Rank Chorus (360° shockwave rings) |

Unlocked from the start: sling, embers, boomerang, storm, dust, thorns. ice, hadeda, fireworks, beam unlock through quests. hooter is Drico's alone.

### Passives (Lv 1–5)
| id | name | stat | per level |
|---|---|---|---|
| biltong | Biltong | might (damage) | +10% |
| hide | Kudu Hide | armor | +1 |
| rusks | Rusks | max HP | +20% |
| rooibos | Rooibos | recovery | +0.2 HP/s |
| coffee | Moer Coffee | cooldown | −8% |
| hat | Wide Brim Hat | area | +10% |
| band | Rubber Band | projectile speed | +10% |
| hourglass | Hourglass | duration | +10% |
| pockets | Extra Pockets | amount | +1 (max Lv 2) |
| veldskoen | Veldskoene | move speed | +10% |
| magnet | Magnet | pickup radius | +25% |
| coin | Lucky Coin | luck | +10% |
| mapbook | Map Book | growth (XP) | +8% |
| piggy | Piggy Bank | greed (gold) | +15% |

### Stat boons (no slot; offered by windpump shrines, and on level-up when slots are full; rarity scales the size)
might, area, cooldown, speed, duration, move, maxhp (also heals), recovery, armor, magnet, luck, growth, greed, crit, critDmg.
Rarity multipliers on the base boon size: common ×1, rare ×1.6, epic ×2.4, legendary ×3.5.

### Map interactables (generated per chunk)
- **Boulders** `rock` (common), `ore` (gold vein, uncommon), `diamond` (rare): solid circles, mined by walking into them (hold contact ~0.6 s / 1.0 s / 1.6 s) or by weapon hits. Drop gold + gems; diamond may drop a chest.
- **Crates** `crate`: breakable by weapons or touch. Drops: food (heal 30), gold, magnet (vacuum), freeze (5 s), bomb (damages everything on screen).
- **Windpump shrine** `windpump`: stand inside its ring for 3 s → choose 1 of 3 boons. One use. ~1 per 3×3 chunks.
- **Padstal** `padstal`: stand at it 1 s with enough gold → buy a chest. Price 25 × 1.35^n (n = stalls bought this run). Reusable.
- Off-screen arrows point to the nearest unused shrine/padstal and to chests on the floor.

### Pickups
gem (xp), coin (gold), food (heal 30), magnet, freeze, bomb, chest (tiers 0 wood, 1 silver from minibosses, 2 gold from bosses).

### Meta (between runs)
- **Gold** is the one currency. In a run it buys padstal chests; whatever you carry home goes to the bank. Spend now or bank it: that is the trade-off.
- **Garage** (permanent upgrades, VS-style ranks): might, armor, maxhp, recovery, cooldown, area, speed, duration, amount (1 rank), move, magnet, luck, growth, greed, revival (1), reroll (5), skip (5), banish (5), dash (+1 charge, 1 rank). Cost = base × rank + 10% surcharge per total ranks bought.
- **Quests** (~24) unlock heroes, weapons and gold. The route map shows progress Pretoria → Cape Town.
- **Stats**: kills, runs, best times, gold earned.

---------------------------------------------------------------------------------------------------------------------------------

## 3. Technical contract (READ THIS, builders)

### Files and ownership
```
karoo/
  DESIGN.md            lead
  src/shell.html       Agent C (UI)   — the HTML/CSS shell: #game canvas, #ui overlay root. No <script>.
  src/00_core.js       lead           — helpers, G state, namespaces, Bus, RNG, Grid, Store. DO NOT EDIT (ask the lead).
  src/10_art.js        Agent C        — Art: every sprite, icon, tile, pixel font.
  src/20_engine.js     Agent A        — Engine, World, Input, Fx, Sfx, Music, Gfx (render pipeline).
  src/30_content.js    Agent B        — Content tables (weapons, passives, enemies, bosses, stages, waves, heroes, props, quests, shop).
  src/40_run.js        Agent B        — Run (lifecycle, stats, levelling, offers, chests, waves director, interactables), Combat.
  src/50_ui.js         Agent C        — UI (screens, HUD, level-up, chest show), Meta (save data, garage, quests view), PWA install button.
  src/99_main.js       lead           — boot.
  tools/build.js       lead           — node karoo/tools/build.js [--out file] [--body]
  tools/smoke.js       lead           — headless playtest, see "Testing".
```
Scripts are concatenated in filename order into ONE classic `<script>` (shared global scope). Each module fills its namespace with
`Object.assign(Name, {...})` (the namespaces are declared in 00_core.js with safe stubs so any module can be tested alone).
Never redeclare a namespace or a core helper. Prefix private top-level helpers with your module letter to avoid clashes
(`a_`, `b_`, `c_`), or keep them inside an IIFE.

### Coordinates, time, units
- World units = **art pixels**. +x right, +y down. Infinite world; player spawns at (0,0).
- Fixed simulation step `DT = 1/60` s. `Engine` calls `Run.update(DT)` then updates entities, only while `G.mode === 'run'`.
- Speeds in art px per second. Hero base move speed 62 px/s. Enemy speeds 20–70.
- The view is about 216 art px wide in portrait (≈ 480 tall); about 400×216 in landscape. Spawn ring = just outside the view.

### Global state `G` (declared in core; owners noted)
```
G.mode      'boot'|'title'|'run'|'pause'|'levelup'|'chest'|'shrine'|'dead'|'win'   (UI and Run set it)
G.time      run clock in seconds (Run advances it)
G.tick      sim ticks this run
G.stage     the stage def object from Content.STAGES
G.P         the hero (shape below; Run.createPlayer builds it)
G.enemies   [enemy]      (Engine owns the arrays' lifecycles; anyone may push via the spawn APIs)
G.shots     [shot]       player projectiles / hit volumes
G.foeShots  [foeShot]    enemy projectiles
G.pickups   [pickup]
G.props     [prop]       interactables + solid decor near the player (World keeps it in sync with loaded chunks)
G.parts, G.texts         particles / damage numbers (Fx)
G.lights    []           transient lights for THIS frame: {x,y,r,color,a}; cleared by Engine after each render
G.cam       {x,y}        camera centre in world px (Engine)
G.view      {w,h,S,dpr,portrait}  art-res view size and integer scale (Engine sets on resize)
G.run       per-run tallies {kills, gold, dmg, mined, chests, level, bossKilled, elitesKilled, padstals, shrines, evolved:[]}
G.save      persistent save (Meta owns the schema)
G.settings  {sound:1, music:1, haptics:1, fps30:0, shake:1, dmgNums:1, quality:'auto'}  (Meta loads/saves)
G.boss      the live boss enemy or null (Run)
G.freezeT   seconds of enemy freeze remaining (Run sets; Engine honours)
```

### The hero `G.P` (Run.createPlayer(charId) builds it; Engine moves it)
```
{x,y,r:6, vx,vy, faceX:1, faceY:0, flip:false, hp, maxHp, iframes:0, dashT:0, dashCd:0, dashCharges, char, spr:'hero_<id>',
 level:1, xp:0, xpNext:5, weapons:[{id, lv, t:0, evo:false, data:{}}], passives:[{id, lv}], boons:{stat:value},
 st:{...computed stats...}, rerolls, skips, banishes, revives, banned:[], anim:0}
```
`P.st` keys (Run.recalc() computes from hero + garage + passives + boons): might, area, cooldown (multiplier, lower = faster), amount (int),
speed, duration, moveSpeed (px/s), maxHp, recovery (hp/s), armor, magnet (px), luck, growth, greed, crit (chance 0..), critDmg, revival, mining (speed mult), dashCharges.

### Enemy object (Engine.spawnEnemy builds it from Content.ENEMIES[type] / Content.BOSSES[id])
```
{type, x,y, vx,vy, r, hp, maxHp, spd, dmg, xp, spr, frame, anim, flash:0, kbx:0,kby:0, kbRes:0..1, mass,
 elite:false, boss:false, fly:false, ghost:false, ai, t:0, dead:false, slowT:0, burnT:0, data:{}, scale:1}
```
AI strings Engine implements: `'chase'` (straight at hero with separation), `'zigzag'` (flutter), `'dash'` (chase, pause, lunge),
`'ranged'` (keep ~70 px, fire foeShots every few s), `'cross'` (fly a straight line across the view, despawn after), `'pack'` (chase but circle in),
`'burrow'` (hidden, pops up near hero), `'thief'` (grabs gold on contact then flees; drops it back when killed), `'sideways'` (crab: strafes while closing in).
A def may supply `update(e, dt)` to override (bosses do). Separation via the grid keeps swarms from stacking.

### Shots (player) — `Engine.spawnShot(o)` returns the shot
```
{x,y, vx,vy, r, dmg, pierce:1 (Infinity ok), life (s), spr (Art key) or draw(ctx,s,sx,sy), rot:true, kb:1, src:weaponId,
 hitCd:0 (seconds before the same enemy can be hit again; 0 = once), area:1, light:{r,color,a}?, update(s,dt)?, onHit(s,e)?, onEnd(s)?, data:{}}
```
Engine: moves (x += vx*dt unless `update` exists), calls `update`, collides with enemies through the grid, calls `Combat.hit(e, s)`,
decrements pierce, ends at life ≤ 0 / pierce ≤ 0 / far away (calls `onEnd`). Shots also chip boulders/crates (`Combat.hitProp`).

### Foe shots — `Engine.spawnFoeShot({x,y,vx,vy,r,dmg,life,spr,color})`. Engine moves them and calls `Run.hurt(dmg, shot)` on contact.

### Damage flow
`Combat.hit(e, s)` (B: crit roll, overcrit, might, status effects) → `Engine.damage(e, amount, {crit, kbx, kby, kb, silent})` (A: hp, flash, knockback,
damage number, hit sound, hit-stop for bosses) → on hp ≤ 0 `Engine.kill(e)` (A: death burst, remove) → `Bus.emit('kill', e)`
→ Run (B) drops gems/coins/chests, counts kills, quests.
Hero hurt: Engine detects contact (enemy circle vs hero) and calls `Run.hurt(e.dmg, e)` (B: armor, iframes 0.5 s, death/revive, Bus 'hurt').

### Pickups — `Engine.spawnPickup(kind, x, y, val)`
kinds: `gem` (val = xp; Art key from tier), `coin` (val = gold), `food`, `magnet`, `freeze`, `bomb`, `chest` (val = tier 0|1|2).
Engine: idle bob, glow, magnet pull within `P.st.magnet` (or everything while `G.vacuumT > 0`), gem merge cap, collection → `Bus.emit('pickup', p)`;
Run (B) applies the effect. Chests are collected by touch, never vacuumed.

### Props / World
- Engine's `World` loads chunks of 192×192 px in a 5×5 window around the hero (deterministic per stage seed + chunk coords).
- For each new chunk it calls `Art.decorate(stageId, cx, cy, rng)` → `[{spr, x, y, solid?, r?, layer?:'ground'|'tall'}]` (decor; C)
  and `Run.chunkProps(cx, cy, rng)` → `[{kind, x, y}]` (interactables; B) and builds prop objects:
  `{id, kind, x, y, r, hp, maxHp, solid, spr, frame, charge:0, used:false, layer, data:{}}` using `Content.PROPS[kind]` for r/hp/solid/spr.
- Destroyed/used props are remembered by `id` (`'cx,cy,i'`) so they do not come back.
- Solid props push the hero and ground enemies out (circle vs circle). Flyers and ghosts ignore them.
- Every tick, for each interactable prop within reach of the hero, Engine calls `Content.PROPS[kind].near(prop, dt)` (B) — mining, shrine charge,
  padstal purchase all live there. Engine draws a progress ring for any prop with `charge > 0`.
- Ground: `Art.ground(stageId)` returns a seamless tile canvas (≥ 128 px); Engine tiles it under everything.

### Rendering (Agent A, Gfx)
- Low-res buffer = view + 2 px margin, camera floored; upscale with integer scale S and the fractional camera offset (smooth scroll).
- Order: ground → ground-layer decor → shadows → Y-sorted (props 'tall', pickups, enemies, hero, flyers lifted 6 px) → shots → foe shots →
  particles → lightmap (night) → additive glow → damage numbers → joystick → `UI.drawHud(ctx, G.view)` on the full-res canvas.
- Sprite anchor: bottom-centre of the sprite sits at `(x, y + r)`. Shots and particles are centred. Hero gets a 1 px bright outline and draws last.
- Hit flash = white silhouette (Gfx caches `whiteOf(canvas)`); elites/minibosses = golden outline version + light beam.
- Night: lightmap at art res; ambient darkness from `G.stage.night` and the clock (dusk → night → dawn). Lights: hero lantern (r ≈ 90),
  shots with `light`, gems (tiny), fires, props with `light`, every `G.lights` entry. Enemy eyes glow (2 bright pixels drawn after the lightmap) —
  swarms of eyes in the dark is the signature look.

### Art (Agent C) — `Art.init()` pre-renders everything at boot (< 300 ms target)
- `Art.get(key, frame=0)` → canvas (frames wrap). Unknown key → a magenta placeholder (never throw).
- `Art.ground(stageId)` → seamless tile canvas. `Art.decorate(stageId, cx, cy, rng)` → decor list (see World).
- `Art.text(ctx, str, x, y, {scale=1, color='#fff', align='left', shadow=true})` → pixel bitmap font (digits, A–Z, a–z, punctuation, ×, %, +, −, :, /).
  `Art.textWidth(str, scale)`.
- `Art.icon(key)` → 16×16 canvas for UI (same as `Art.get('icon_'+key)`).
- `Art.look(stageId)` → `{ambient:'#hex' (night tint), night:0..1 (how dark at midnight), lantern:'#hex' (hero light colour), accent:'#hex', fog?:'#hex', petals?:'#hex' (ambient falling particles colour or null)}` —
  the single source of each stage's colour mood. Engine reads it for the lightmap and ambient particles (with a fallback).
- Palettes: hue-shifted ramps, shadows toward purple/blue, highlights toward warm yellow; 1 px outline in the darkest ramp colour (not pure black);
  hero and pickups brightest, ground dark and desaturated.
- Required keys (all must exist):
  - heroes: `hero_riaan hero_thandi hero_koos hero_lerato hero_zola hero_sipho hero_drico` — 16×18-ish, 4 walk frames (frame 0 = idle-ish), facing right.
  - enemies: `en_gloomling en_duskbat en_thornback en_jackal en_golem en_crow en_scarecrow en_mole en_scorpion en_tumbleweed en_wraith en_imp en_baboon en_crab en_gull en_mist en_mistling` — 2–4 frames, facing right.
  - bosses: `boss_treant boss_harvester boss_colossus boss_wyrm boss_wyrm_seg boss_southeaster` — 40–64 px, 2–4 frames.
  - familiar: `fam_hadeda` (3 frames: glide, flap, dive).
  - shots: `shot_pebble shot_comet shot_ember shot_sunfire shot_boomerang shot_gale shot_thorn shot_ice shot_shell shot_spark shot_foe` (foe = hot pink/red orb).
  - pickups: `gem_0 gem_1 gem_2 gem_3 coin food magnet freeze bomb chest_0 chest_1 chest_2` (food = a boerewors roll; freeze = a pocket watch; bomb = firecracker bundle).
  - props: `prop_rock prop_ore prop_diamond prop_crate prop_windpump (4 frames, blades turning) prop_padstal`.
  - icons (16×16): `icon_<every weapon id, evolution id and passive id>`, `icon_st_<every boon stat>`, `icon_gold icon_skull icon_clock icon_heart icon_reroll icon_skip icon_banish icon_chest icon_lock icon_star icon_pause`.

### Content (Agent B) — data shapes other agents rely on
```
Content.WEAPONS[id] = {id, name, desc, icon:'icon_'+id, max:8, evoWith:'band', evoTo:'comet', isEvo:false, owner?:'drico',
                       levels:['Lv2 text', ...7 strings], fire(w, P, dt)}      // evolutions: same shape with isEvo:true, max:1
Content.PASSIVES[id] = {id, name, desc, icon, max:5, stat, per}
Content.BOONS[stat]  = {stat, name, icon:'icon_st_'+stat, base, fmt(v)}
Content.ENEMIES[id]  = {id, name, spr:'en_'+id, hp, spd, dmg, xp, r, ai, fly?, ghost?, kbRes?, frames?, update?(e,dt), onDeath?(e)}
Content.BOSSES[id]   = {id, name, spr, hp, spd, dmg, r, update(e,dt), onDeath?(e)}
Content.STAGES       = [{id, name, sub, night:0..1, music:'pretoria', ground palette hint, boss:'treant', roster:[...], waves:[...], seed}]
Content.HEROES[id]   = {id, name, title, start:'sling', perk:'text', stats:{...}, unlock:{quest:'id'} | null}
Content.PROPS[kind]  = {r, hp, solid, spr, light?, near(prop, dt), onBreak?(prop)}
Content.QUESTS       = [{id, name, desc, goal, track:'kills'|'mined'|..., reward:{gold?, unlock?:'hero:thandi'|'weapon:ice'}}]
Content.SHOP         = [{id, name, stat, per, max, base}]
```

### Run (Agent B) — API others call
```
Run.start(stageId, heroId, {nightmare})   sets up G for a new run, G.mode='run', World.reset, Music.play
Run.resumeSaved()                          restores a mid-run save (hero build, time, stage) and continues; enemies re-spawn
Run.hasSave() / Run.clearSave()
Run.update(dt)                             clock, waves, weapons fire, regen, boss timeline, win/lose checks (called by Engine)
Run.hurt(amount, src)
Run.offers(n?)            → [{kind:'weapon'|'passive'|'evo'|'boon'|'gold'|'heal', id, lv, rarity, title, desc, icon, isNew}]
Run.choose(offer)         apply a level-up / shrine choice, then continue (next queued screen or back to 'run')
Run.reroll() → offers     Run.skip()     Run.banish(offer) → offers
Run.pause() / Run.unpause()   (sets G.mode, saves the run)
Run.quit()                ends the run (counts as death for rewards), returns to title
Run.recalc()              recompute P.st
```
Screen queue: Run owns a queue of pending choice screens (levelups, chests, shrines). It sets `G.mode` and calls exactly one of
`UI.showLevelUp(offers, {rerolls, skips, banishes})`, `UI.showChest(result)` or `UI.showShrine(offers)`. UI calls back `Run.choose(offer)`,
`Run.reroll()`, `Run.skip()`, `Run.banish(offer)` or, for chests, `Run.chestDone()`.
Chest result shape: `{tier, items:[{kind, id, lv, title, icon, isEvo}], gold}` (already applied when shown).
End of run: Run sets `G.mode='dead'|'win'` and calls `UI.showEnd({win, stage, time, level, kills, gold, bonus, unlocked:[...], quests:[...]})`.

### UI (Agent C) — API others call
```
UI.init()  UI.show(name, data?)  — 'title' | 'route' (stage select map) | 'heroes' | 'garage' | 'quests' | 'settings' | 'pause'
UI.showLevelUp(offers, counts)   UI.showChest(result)   UI.showShrine(offers)   UI.showEnd(summary)
UI.drawHud(ctx, view)            — called every frame in run-ish modes; draw at FULL resolution with the pixel font at integer scale
UI.toast(text, kind)             — 'evolve' | 'quest' | 'warn' | 'info'
UI.bossWarning(name)             — big "the X approaches" banner
```
HUD shows: XP bar (top, full width), level, clock (big, centre), kills, gold, HP bar under the hero (Engine draws that one), weapon + passive
icons with levels (small, top-left rows), boss HP bar when `G.boss`, pause button (top-right, ≥ 44 CSS px), low-HP red vignette pulse.

### Meta (Agent C)
`Meta.load()` → fills `G.save` and `G.settings` from localStorage (key prefix `kn.`); `Meta.save()`; `Meta.buy(shopId)`; `Meta.rank(shopId)`;
`Meta.unlocked('hero:thandi')`; `Meta.unlock(key)`; `Meta.addGold(n)`; `Meta.questProgress(id)`.
`G.save = {v:1, gold, ranks:{}, unlocks:[...], quests:{id:{p, done}}, stats:{kills, runs, wins, mined, time, bestLevel, evolved, chests}, beaten:{stageId:true}, nightmare:{stageId:true}}`
Quest progress is updated by Run (B) through `Meta.questAdd(track, n)`; Meta marks completion, grants rewards and calls `UI.toast`.

### Engine / Fx / Sfx / Music / Input (Agent A) — API others call
```
Engine.init(canvas)  Engine.start()  Engine.spawnEnemy(type, x, y, opts) → e   Engine.spawnBoss(id, x, y) → e
Engine.spawnShot(o) Engine.spawnFoeShot(o) Engine.spawnPickup(kind, x, y, val) Engine.damage(e, amt, o) Engine.kill(e)
Engine.nearest(x, y, maxDist) → e|null   Engine.inRadius(x, y, r, cb)   Engine.randomOnScreen() → e|null
Engine.spawnRing() → {x,y} (a point just outside the view)   Engine.onScreen(x, y, pad)
World.reset(stage)   World.removeProp(prop)
Fx.burst(x, y, {n, color|colors, spd, life, size, grav})   Fx.ring(x, y, r, color, life)   Fx.number(x, y, value, crit)
Fx.shake(amount)  Fx.hitstop(seconds)  Fx.flash(color, seconds)  Fx.light(x, y, r, color, a)  Fx.bolt(x1, y1, x2, y2, color)  Fx.beam(x, y, color) (chest beam)
Fx.dawn()  (the victory sweep)
Sfx.play(name, {vol, pitch})   names: shoot hit crit kill gem coin levelup chest tick reveal hurt heal boss bossdie explode zap whoosh thud mine
                                       shrine buy click evolve victory death magnet bomb warn dash freeze hadeda hooter splash
Sfx.unlock()  (first touch)   Music.play(track)  Music.stop()  Music.intensity(0..1)   tracks: title pretoria freestate karoo hexriver cape boss
Input.vec {x,y} (−1..1)   Input.dashPressed (consumed by Engine)   Input.enabled
Haptic.buzz(ms)
```

### Testing (everyone)
- Build: `node karoo/tools/build.js --out /tmp/claude-0/s/935337507796/scratchpad/<you>.html [--skip 20_engine.js,...]` (skip another agent's half-finished module; its stub stays)
- Headless playtest: `node karoo/tools/smoke.js --html <that file> --secs 40 --shots <dir> [--landscape] [--stage karoo] [--hero riaan] [--god] [--fast 4]`
  It boots the page, starts a run via `Run.start`, steers in circles, auto-picks offers (`window.KN_TEST`), and prints errors, entity counts,
  fps and the final state. Screenshots land in `<dir>`. Look at them.
- Test hooks: `window.KN_TEST = {autopick:true, god:false, fast:1}` — when present, Run auto-chooses the first offer instead of opening the UI
  (still calling `UI.show*` is fine but must not block), chest animation is skipped, `god` makes Run.hurt a no-op, `fast` multiplies sim steps per frame.
- The page must boot with **zero console errors**, even if another agent's module is still a stub.
