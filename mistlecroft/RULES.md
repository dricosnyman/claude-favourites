# Mistlecroft: The Lantern Cup — Rulebook and Content Spec

**Version 2.1.** Version 2.0 (revised after CRITIQUE.md, under the lead's binding decisions) with numbers tuned by simulation. This is the source of truth for the engine, the UI and the simulations.

## Changelog v2.0 → v2.1 (numbers, plus two small rule changes)
The evidence for each change is in `HANDOFF_ENGINE.md` and `dev/balance/` (the tuning runs); `BALANCE.md` reports the finished game at 7 challenges. Where the older v2.0 list below names a different number, this list wins.
- **Rule change, the Gloam**: a Darkened Door raises Dusk by 1 per Corridor in which anyone opens it, not by 1 per visitor.
- **Rule change, Shadow-walker** is not dealt under the Gloam, whose Darkened Door draws a crowd.
- **Length**: a game is 7 challenges by default. The lobby calls the lengths Quick (3), Medium (5) and Full (7).
- **Finale**: `HEART_PER_DIE` 5 → 6.5, plus a small step per villain (`VILLAIN_HEART`): Hollow Choir +0.5, Gloam 0, Rust Warden −0.5, Ashen Crown −0.5, Moth Queen −1; the Long Night adds +0.5. The Heart fell in the first toll in a quarter of games, and some villains were much harder to beat than others.
- **Hearthbond**: +2 / +3 Bond → +1 / +2, because its owners won 37% of four-Expert games (a fair share is 25%).
- **Dusk**: `DUSK_PER_CHALLENGE` 1 → 2, because most villains reached the finale with almost no Dusk.
- **The Warding**: Craven −3 → −1, which turns "everyone gives the same" into a real decision. `WARD_BASE` is now set per player count: +4 / +3 / +2 / +0 / −2 for N = 2 / 3 / 4 / 5 / 6 (was +2 for all).
- **Sulking Beast**: a Sniff finds 1 clue on 1–4 (was 1–3), 2 clues on 5, and 2 clues plus a Spark on 6.
- **Creatures**: Keeper's Pride 2/4/6 → 1/2/3. The Mighty Lanterntoad no longer gives +1 Resolve.
- **Ambitions**: Alchemist 3 → 2 potions, Beastfriend 6 → 7 Bond, Steady Hand 3 → 4 challenges, Gambler 2 → 1 Spark, Lightbringer 2 → 1 toll, Night Owl 30 → 33 damage, Dawnbringer 3 → 2 Dusk. These are the 5-challenge numbers; every length has its own (§12).
- **Timers**: most choice timers are longer (§4–§6, §10.2), so that nobody has to read a card in 12 seconds. The whole timer budget goes from 21 to 28 minutes at 5 challenges (38 at 7). The step still ends as soon as everyone has locked.
- The longest term is 7 challenges (was 6). The length estimates in §1 and §14 are corrected.

## Changelog v1.0 → v2.0 (the delta for the engine builder)
**Structure**
- 11 challenges (was 12): **Duelling Circle and Lanterns Out are merged** into **Duel of Lanterns** (§6.1). The families are now Bluff & Read {Duel of Lanterns, Gargoyle's Wager, Stargazer's Tug}, Push Your Luck {Spire Race, Pantry Raid, Cauldron Contest} and Tactics {Midnight Market, Hall of Mirrors, Sulking Beast, Warding, Rune Weaving}.
- 4 personal currencies: Glow, Sparks, ingredients, potions. **Lessons are removed.** Spells are gilded at the Study Hall, by the Workshop **Gild** action (3 different ingredients), by passages and by lots.
- **Growth is removed** as a track. The creature's stage is set by the total Bond of all players.
- **Trade, Gift and the Trader Ambition are removed.** The Workshop has 4 actions: Brew, Gild, Feed, Cast.
- Content counts: **16 spells** (cut Turnabout, Swapwhistle, Doublecast, Gloamward, Wellspring, Pilfer and Quickstudy), **7 potions** (cut Luckroot Tea, Sagebrew, Bloomtonic and Emberheart), **8 passages** (cut Painted Door, Lost Satchel, Founder's Portrait and Eavesdropping Vent). Creatures have 3 tiers; the finale power is folded into Mighty.
- **Honour mode** (§4): secrets are hidden by the UI only, with no commit–reveal cryptography.
- Houses are re-coloured and re-crested: Emberwick copper and cream with a fox; Fernhollow sage and plum with a hare; Tidewell teal and pearl with a heron; Stormcrest indigo and silver with a moth. *Undertow* is restricted.
- The setting is now a valley drowned in mist. Avatars are a familiar plus a hat; students are never drawn as portraits.

**Finale (§10)**
- Heart = `HEART_PER_DIE` 5 × (total Resolve of all players) + N × Dusk. `HEART_BASE` is removed.
- **Bell Shards**: the top damage in each toll that does not break the Heart earns 2 Glow. `LAST_LIGHT` drops 6 → 4, and `VALOR_DIV` rises 4 → 8. The unspent-die ±1 rule stays.
- Only **QUICK spells** (once each) and potions that have a finale entry can be used in the finale. Gold spells still add Resolve (maximum +3). Surge bonus Moon dice never Eclipse.

**Challenge fixes**
- Spire Race: Glide gets +2.
- Pantry Raid: each player inside rolls their **own** Shelf die, and the Floor is removed.
- Midnight Market: Glow = ⌈kept Moonbeams ÷ 2⌉ + Lots, with no Standard Awards.
- Stargazer's Tug: a secret **target number** replaces the bands.
- The Warding: Strength = (N−1) dice + 2 (the base was re-tuned from the critic's +3: see §6.10), a hold pays +4, and a break costs the lowest committer −3 (*Craven*).
- Sulking Beast: scores 9/7/5, and a Test (once per challenge) is answered at the Reveal.
- Gargoyle's Wager: each player shows 1 of their 3 dice before the Talk.
- Cauldron: starting heat is 6 + 1 die, at most one ADD per contest, and a Perfect 20 gives 1 Spark.
- Mirrors: the Honest Mirror gives a Spark and the Laughing Mirror gives an ingredient.

**Economy and rules fixes**
- Glowdrop is now 3 ingredients → 2 Glow, drunk only in a Choose step. Gold Greenthumb gives 1 chosen ingredient + 1 random.
- Herb Bundle: 3 chosen ingredients. Root Cellar: 2 chosen + 1 random. Spark Well (lone): 3 Sparks + 1 Glow.
- Mirrorshade has no finale effect. Owlsight in the finale shows one rival's commitment.
- **Hex cap**: each player can be hexed at most once per challenge.
- A tie group of all players gets no consolation. Shared awards round to the nearest whole number, halves up.
- New Ambitions: Shadow-walker 4 of 5, Daredevil 3 Surges, Lightbringer two tolls, Night Owl 30 in one toll, Gambler replaces Trader, and Dawnbringer counts Dawnflare at most once.
- `T_TWEAK` is 7 s, and the Tweak window is auto-skipped when nobody could use it. A single batched **Second Look** window replaces the serial solo windows. The Hollow Choir is not drawn at 2 players.
- §15's target bands are now the critic's hypotheses H1–H24.

---

Conventions:
- **N** = number of players (2–6). Divisions **round down** unless stated otherwise.
- **Wand die** = d6. **Moon die** = d12 (finale only). Every roll is made by the seeded engine RNG; shaking or tapping the phone is theatre.
- **Priority order**: ascending Glow, ties broken by seat order starting at the **Lead seat**. The Lead seat starts at the host and moves one seat clockwise after each challenge.
- **Rival** = any other player. **Item** = an ingredient, a potion or a Spark. `CAPS` = a tunable constant (§15).
- Example player names in this document are neutral placeholders (Ava, Sam, Leo, Mira).

---

## 1. Overview

### The fantasy
You are first-year students at **Mistlecroft Academy**, which rises from a valley drowned in mist on a crown of rock threaded with stairways and bridges, its towers strung with hundreds of floating lanterns. Tonight is the **Lantern Cup**: one school term in one evening. Every challenge you win pours **Glow** into your lantern. A dark power, a different one each game, wakes beneath the school and grows as the night deepens. In **the Long Bell** it attacks the Bell Tower while every phone rolls at once. When the last bell has rung, the brightest lantern wins the Cup.

### The evening's arc
1. **Arrival.** The Lantern Rite (your house), two starting spells, a secret Ambition, and the term reveal: the villain, the creature's egg, the modifier and the timetable of seven challenges.
2. **The term.** Seven challenges, all on one skeleton: secret choice, reveal together, roll, score. Each is followed by a **Corridor** of doors, private passages, brewing, gilding, and feeding the creature, which grows.
3. **The Long Bell.** Everything converges: gold spells become Moon dice, hoarded potions and Sparks are spent, the creature fights for its Keeper, and the Dusk you allowed sets the villain's strength. Every toll has a prize, and the hardest blow in the breaking toll lands the **Last Light**.
4. **The Reckoning and the Chronicle.** Ambitions are revealed one by one, the winner's lantern blazes, and the night's recap is ready to share.

### Minute-by-minute timeline for 4 players
| Clock | What happens |
|---|---|
| 0:00–1:00 | Join with a code or link; pick a familiar and a hat. A 20-second cold open: the misty valley, the lanterns, the villain's silhouette. |
| 1:00–4:00 | Lantern Rite (house), spell draft (keep 2 of 3), Ambition (keep 1 of 2) and the term reveal. |
| 4:00–7:15 | Challenge 1 (about 2:00), then Corridor 1 (about 1:15). |
| 7:15–10:30 | Challenge 2 and Corridor 2. |
| 10:30–13:45 | Challenge 3 and Corridor 3. |
| 13:45–17:00 | Challenge 4 and Corridor 4. Halfway: the Chronicle snapshots the standings (after challenge 4 of 7, 3 of 5, 2 of 3). |
| 17:00–23:30 | Challenges 5 and 6, each with its Corridor. |
| 23:30–26:45 | Challenge 7 and the **Last Corridor**. |
| 26:45–30:30 | The Long Bell: 3 tolls of about 1:00 each, then the Last Light. |
| 30:30–32:00 | The Reckoning: finale awards, Keeper's Pride, Ambitions revealed one by one, the winner. |
| 32:00–34:30 | The Chronicle, then "Play again" with the same room. |

This is a table that uses about 60% of each timer. If every timer ran out, the timed part would last 38 minutes instead of 25. With the lobby and the Chronicle, a Full 4-player evening of 7 challenges runs **32–45 minutes**; a Medium one of 5 runs **25–35 minutes**. The number of players changes this by less than a minute, because everything is simultaneous.

---

## 2. Components and player state

### Dice
- **Wand die (d6).** A final **6 Surges**: after all rerolls, each die whose final face is a 6 adds one bonus Wand die to that roll's total. A bonus 6 Surges again, up to `SURGE_CHAIN_MAX` = 2 bonus dice per original die. Bonus dice cannot be rerolled. Challenges that compare or count faces say "no Surges".
- A final **1 Fizzles**. It has no rules effect unless a challenge says so. Your avatar's hat goes askew, and with the optional *Forfeits* toggle a silly table forfeit appears (§16). Fizzles are counted for the Chronicle.
- **Moon die (d12)**, finale only. Face 1 is the **Eclipse**: it deals 0, and if any of your *committed* dice shows an Eclipse after rerolls, your toll damage is halved. Face 12 is the **Full Moon**: it deals 12 and Surges (one bonus Moon die, chain maximum 2). **Bonus Moon dice never Eclipse**: a 1 on a bonus die deals 0 and does not halve.
- **Shared dice** are rolled for the table (the Snore die, villain Strength, Rune offers). Personal effects cannot touch them unless a rule says so.

### Currencies (4) and trackers
| Item | Visibility | Cap | Use |
|---|---|---|---|
| **Glow** | public | minimum 0 | Victory points; fills your lantern. |
| **Sparks** | public count | `SPARK_CAP` 5 | Pay 1 to reroll one of your own dice in a Tweak window. Some challenges use them too. |
| **Ingredients** (6 types) | count public, types hidden | `SATCHEL_CAP` 6 | Brew, Gild, Feed, Cauldron heat, Beast Tests. |
| **Potions** (7 types) | count public, names hidden | `POTION_CAP` 3 | Single use. |
| *Spells* | count and number of gold public; names hidden until first cast, then public for the rest of the game | `BOOK_CAP` 4 | One cast per challenge. |
| *Bond* (tracker) | public | — | Feeding the creature. The highest Bond is the **Keeper**. |
| *Passage uses* | public | `PASSAGE_USES` 2 | Take your private passage in a Corridor. |
| *Ambition* | hidden until the Reckoning | 1 | `AMBITION_GLOW` 6 if achieved. |
| *Resolve* | public, finale only | — | Your Moon dice for the whole finale. |

Shared state: **Dusk** (0–15, public; it scales the villain), the creature's stage (its Growth = total Bond on the table), the timetable, the Brightest player(s), and the villain tokens (Ash, Shushed).

Whenever a cap is exceeded, the player discards their choice. The Ghost default is to discard a duplicate ingredient first, then the lowest-value item.

### Card types
Spells (16; 26-card deck), Challenges (11), Villains (5), Creatures (6), Term Modifiers (10), Ambitions (14), Door types (8), Passages (8), Market Lots (9), Recipes (7), Houses (4).

### Starting state per player
0 Glow, 1 Spark, 2 random ingredients, 2 spells (drafted), 0 potions, 2 passage uses, 0 Bond, a house, an Ambition, and the avatar chosen in the lobby (one of 12 familiars and one of 6 hats).

---

## 3. Setup and variability

One seeded RNG per game; the seed is stored, so any game can be replayed.
1. **Villain**: 1 of 5 (at N = 2, the Hollow Choir is excluded).
2. **Creature**: 1 of 6. It starts as an egg.
3. **Term Modifier**: 1 of 10.
4. **Timetable**: 7 of the 11 challenges in random order, with 1–3 from each family (Bluff & Read 3, Push Your Luck 3, Tactics 5). Medium has 5 challenges, 1–2 per family; Quick has 3, one per family. It is shown in full at the start, so players can plan the evening.
5. **The Lantern Rite.** The students climb the Founders' Stair, where four great lanterns float unlit above the mist. Each phone privately offers **2 of the 4 houses**, each with its crest power. You secretly touch your wand to one. All phones reveal together: each lantern flares in its colours, and the avatars who chose it rise into its light. Houses may repeat.

| House | Colours and crest | Crest power (once per game) |
|---|---|---|
| **Emberwick** | copper and cream, fox | *Kindle*: in a Tweak window, set one of your Wand dice to 6 (it Surges). |
| **Fernhollow** | sage and plum, hare | *Rootcraft*: in a Workshop, brew any recipe using any 2 ingredients. |
| **Tidewell** | teal and pearl, heron | *Undertow*: declare it with your lock. After the Reveal you get 8 s to change your **target, mirror or rune** to another legal one. It cannot change a bid, commitment, number or stay/slip choice, and it cannot be used in the Long Bell. |
| **Stormcrest** | indigo and silver, moth | *Tailwind*: in a Corridor, after doors resolve, also take the *shared* reward of any one other door on display. |

6. **Starting spells**: each player is dealt 3 from the commons and uncommons and keeps 2. The rest return to the deck, which is shuffled.
7. **Ambitions**: each player is dealt 2 of 14 (13 under the Gloam, which leaves out Shadow-walker) and secretly keeps 1.
8. **Random each Corridor**: door offers, Library spells, Greenhouse ingredients, each player's private passage, and the Gloam's Darkened door.

**Distinct games**: a Full term has 215 valid challenge sets, or 1,083,600 ordered timetables. Multiplied by 5 villains, 10 modifiers and 6 creatures, that is **about 325 million term setups**, before drafts, Ambitions, doors and passages. The villain, the creature and the modifier each move a different lever (Dusk, the Bond race, one rule), so no setup plays like another.

---

## 4. The challenge skeleton

Every challenge uses the same steps; multi-round challenges loop steps 2–6 for each round. Three challenges (Duel of Lanterns, Gargoyle's Wager, Rune Weaving) roll before choosing; their text says so.

| Step | Timer | What happens | What each phone shows |
|---|---|---|---|
| **1. Briefing** | 25 s (ends when all tap Ready) | The challenge card: its two-sentence pitch and its scoring. A 15-second demo plays the first time a group meets the challenge. | Card art, the pitch, a glow on spells in your book that are useful here, and the villain's sigil over the Brightest. |
| **2. Choose** | `T_CHOOSE` 30 s (per-challenge overrides) | Make your secret choice. Optionally attach **one PREPARED spell** and any PREPARED potions, then lock. The step ends early when everyone has locked. | Your options as big cards, the spell and potion tray, a timer ring, and rivals' lock lights (who has locked, never what). |
| **3. Second Look** | 8 s, only if someone is entitled | Everyone entitled by Kindlewink, Owlsight or the Quillsquid sees what they are entitled to, all at once, and may change their own choice. Watched players cannot change. | Watchers see the peeked choice; everyone else sees "someone is taking a second look…" |
| **4. Reveal** | 3 s | Every choice, spell and potion flips at the same moment on every phone. *Undertow* (8 s), if declared, happens now. | The Circle: every avatar with its choice flipping face up. |
| **5. Roll** | 6 s | Everyone who must roll rolls together; auto-roll at timeout. | Your dice big (shake or tap), rivals' dice small around the Circle. |
| **6. Tweak** | `T_TWEAK` 12 s (ends when all tap Done) | Secretly submit Spark rerolls (1 Spark per die), **one QUICK spell** (if you cast no PREPARED spell this challenge) and any QUICK potions. The window is **skipped** when no player has a Spark, a potion or an uncast QUICK spell. | Your dice with a Spark button under each, plus your QUICK spells and potions. |
| **7. Score** | 4 s | Resolve in the fixed order below, then score. At the end of the challenge, Glow flies into the lanterns. | The scoreboard animates, then the lanterns fill. |

**One spell per challenge**, across all its rounds (PREPARED or QUICK). CORRIDOR spells are separate. Potions are unlimited, each single use. In multi-round challenges, a spell or potion affects only the round it is used in, unless its text says "this challenge" or depends on your final placement.

**Resolution order** (deterministic):
1. Rerolls: Sparks, then spells and potions. A die is rerolled at most once per source.
2. Set-face effects (Moonlatch, *Kindle*).
3. Surges.
4. Bonuses to your own totals.
5. Hexes against rivals, in Priority order of the casters.
6. Challenge resolution, then scoring.

**Hexes.** A hex is any effect one player causes against another (Tanglevine, Thunderclap, Thornwater, the Bramblewump). **Hex cap**: a player can be the target of at most one hex per challenge. The first in Priority order lands. Any later hex aimed at that player fizzles, and its caster gets 1 Spark back (the spell or potion is still used). A hex aimed at a player protected by Glimmerward or Shroud fails, and the cap is not used up.

**The no-roll rule.** In a round where you make no personal roll, "+N to a roll total" means +N to your challenge score, and "−N to a rival's roll total" means −N to their score (minimum 0). Challenges with a different translation say so under *Spell notes*.

### Standard Awards (Glow by placement)
Each challenge produces a **challenge score**. Players are ranked by it:

| N | 1st | 2nd | 3rd | 4th | 5th | 6th |
|---|---|---|---|---|---|---|
| 2 | 6 | 2 | | | | |
| 3 | 7 | 4 | 1 | | | |
| 4 | 7 | 5 | 3 | 1 | | |
| 5 | 7 | 5 | 4 | 2 | 1 | |
| 6 | 7 | 6 | 4 | 3 | 2 | 1 |

- **Ties** share the awards of the positions they occupy: the average, rounded to the nearest whole number with halves up. A tie group's *placement* is its best position.
- **Halves**: the top half is placement ≤ ⌈N/2⌉; the bottom half is placement > ⌈N/2⌉.
- **Consolation**: each bottom-half player gains 1 Spark. Each player in the tie group that holds last place also gains 1 ingredient of their choice. **A tie group of all players gets no consolation.**
- **Bounty**: each player placed strictly above at least one **Brightest** player gains `BOUNTY` +1 Glow (at most +1 per challenge).
- **Defiance**: a Brightest player who places 1st (ties included) gains 1 Spark.
- **Brightest**: at the start of each challenge, the player(s) with the most Glow, provided someone has less. There is none in challenge 1.

### Honour mode (hidden information)
Version 1 is an **honour-mode** game. Every client receives the full state. Secrets (locked choices before their reveal, private dice, the Craving, Ambitions, spell, potion and ingredient identities, passage offers) are hidden **by the UI only**: `Engine.view()` redacts them and the screens never render them. Simultaneous choices become visible when their step resolves (Reveal, or Second Look for the entitled watcher). There is no commit–reveal cryptography. Lock payloads should travel as opaque blobs, so that a later cryptographic mode needs no schema change. Every challenge needs a unit test proving that `view()` redacts each of its secret fields.

### Timers, absent players and lag
- The host can set the pace to Relaxed (+50%) or Brisk (−25%).
- **Timeout**: an unlocked player gets the challenge's **Default** choice and spends no spells, potions or Sparks.
- **Ghost**: after one missed timer, a Ghost plays the seat using the *Cautious* policy (§15). It never hexes. The player takes the seat back at the next step; all state lives in the shared game state, so refreshes and sleeping phones cost nothing.
- **Lag**: the server time-stamps locks with a 400 ms grace window. No rule ever rewards speed.
- **Host hand-over**: the next seat inherits the host role, which has only pause, pace and kick.

### The Hall (shared view)
The top strip of every phone always shows the lanterns, Dusk (a creeping vignette plus a number), the creature and its stage, the timetable, and the Brightest's sigil. Swipe down for the full Hall: public state, cast spells, the Bond track and the log. Any extra device can open the Hall as a TV screen.

---

## 5. Between challenges: the Corridor

After each challenge comes a Corridor (7 per Full game; the last one is the **Last Corridor**). It is fully simultaneous, with a target length of 75 s.

### Step A: Doors (30 s to choose, 4 s reveal)
Doors are shown face up with their offers. The **Library** is always present, plus `DOORS_EXTRA` other door types, all different (N = 2: 1; N = 3–4: 2; N = 5–6: 3). Each phone also privately shows **one Passage**, dealt at random for that player each Corridor. Choose a door, or your Passage if you have a use left. On the reveal, everyone sees who went through which door; Passage-takers show only as "slipped away".
- **Alone at a door**: take the *lone* reward.
- **Sharing a door** ("bumped heads"): everyone there takes the *shared* reward. Item picks are made in Priority order (trailing players first).

| Door | Lone reward | Shared reward |
|---|---|---|
| **Library** (always) | 3 spells shown (4 at N ≥ 5): take 2. | In Priority order, each takes 1. Anyone left without a spell gains 1 Spark. |
| **Greenhouse** | All 4 ingredients shown (5 at N ≥ 5). | In Priority order, each takes 1. Anyone left without one gains 1 Spark. |
| **Study Hall** | Gild 1 of your spells and gain 1 Spark. | 1 Spark each. |
| **Spark Well** | 3 Sparks and 1 Glow. | 1 Spark each. |
| **Trophy Hall** | 4 Glow. | 1 Glow each. |
| **Menagerie** | +3 Bond. | +1 Bond each. |
| **Apothecary** | The potion shown, plus 1 random ingredient. | Roll-off for the potion (1 Wand die each; highest wins; ties reroll). The others gain 1 random ingredient. |
| **Bell Rope** | Dusk −2 and 2 Glow. | Dusk −1 in total, and 1 Glow each. |

If a new spell would exceed BOOK_CAP, discard a spell to make room or decline the new one. A discarded gold spell returns to the deck on its base side.

**Passages** (8; private, never shared):
1. *Whispering Stacks*: look at 4 spells from the deck and keep 1.
2. *Root Cellar*: 2 ingredients of your choice and 1 random.
3. *Forgotten Classroom*: gild 1 of your spells and gain 1 Spark.
4. *Moonlit Balcony*: 2 Sparks and 1 Glow.
5. *Abandoned Lab*: 1 random potion.
6. *Feeding Nook*: +3 Bond.
7. *Trophy Crawlspace*: 3 Glow.
8. *Bell Loft*: Dusk −2 and 1 Glow.

### Step B: Workshop (`T_WORKSHOP` 45 s, ends when all tap Ready)
**Four actions**, all simultaneous and instant:
1. **Brew**: discard a recipe's ingredients and take the potion (POTION_CAP 3).
2. **Gild**: discard **3 ingredients of different types** to turn one of your spells gold, permanently.
3. **Feed**: give the creature ingredients. Each gives +1 Bond; its **favourite** gives +2 Bond.
4. **Cast**: each of your CORRIDOR spells, once per Corridor.

There is no trading and no gifting.

### Then
1. The villain's Corridor effect, if any (Moth Queen).
2. Creature stage and Keeper are re-evaluated **immediately whenever Bond changes**, at any time. The Keeper is the player with strictly the most Bond; on a tie the current Keeper stays, and if nobody has been Keeper yet, nobody is until one player leads alone.
3. Recompute the Brightest, advance the Lead seat, and start the next Briefing. After the Last Corridor, the Long Bell begins.

**Defaults** (timeout or Ghost): the Library door. In the Workshop, a Ghost brews the first recipe it can, otherwise Gilds if it can, and otherwise does nothing.

---

## 6. The challenge pool (11 challenges; 7 per Full game)

Unless stated otherwise, the challenge score becomes Glow through Standard Awards, and consolation, Bounty and Defiance apply. A "tie-break" splits equal challenge scores before awards are shared.

### 6.1 Duel of Lanterns — *Bluff & Read*, about 2:30
**Pitch.** Everyone rolls two dice in the open, then secretly splits them into a Strike and a Guard and picks a rival to aim at. Strike higher than your target's Guard for a Hit, or they score a Parry, and your one Guard must hold against everyone aiming at you.

**Rules.** 3 volleys. Each volley:
1. **Roll**: each player rolls 2 Wand dice, visible to all. No Surges.
2. **Tweak**: Spark rerolls (the results are public) and QUICK effects.
3. **Choose** (30 s): a target rival, and which die is your **Strike** and which your **Guard**.
4. **Reveal** all targets and splits.

**Resolution.** For each attacker A aiming at B: if A's Strike > B's Guard, it is a **Hit** and A scores +3. Otherwise (equal or lower) it is a **Parry** and B scores +3. Your Guard defends against every attack aimed at you.

**Score**: the total over 3 volleys. **Tie-break**: the most Hits.

**Scaling.** The same at every N. At N = 2 the target is automatic and only the split is secret. More players means more incoming attacks, so the Guard matters more.

**Default.** Higher die as Strike; the target is the rival whose higher die is lowest (ties: the next in seat order).

**Spell notes.** In the Tweak, a bonus adds +N to one of your dice (it may exceed 6) and a hex gives −N to one rival die (minimum 0). Both are visible before anyone chooses. *Shroud*: attacks aimed at you score nothing for either side. *Kindlewink* shows one rival's target and split.

**Why it works.** Dice are public and the split is secret, so you bluff with your own pair. A high Strike invites Parries against your weak Guard. The critic's model found a mixed split in 43% of situations, and no dominant split.

**Demo.** Four familiars, each with two glowing dice above it. Yours: 5 and 2. You aim Strike 5 at the fox, which guarded with 4: "HIT +3!" The hare aimed Strike 3 at you, but your Guard is 2… "Hit for the hare." Caption: "Strike high or guard high? Everyone can see your dice."

### 6.2 Spire Race — *Push Your Luck*, about 2:30
**Pitch.** Race brooms around the school's floating spires for three laps, secretly choosing each lap to Glide, Dive or Slipstream. Diving rolls more dice but every 1 drags you backwards; Slipstreaming rides the wake of the fastest flyer.

**Rules.** 3 laps; each lap choose one:
- **GLIDE**: roll 2 Wand dice. Move = total + 2.
- **DIVE**: roll 3 Wand dice. Move = total, but each die (Surge dice included) showing 1 counts −3. The lap move is at least 0.
- **SLIPSTREAM**: roll 1 Wand die. Move = the die + ⌊½ × the highest move this lap by a rival who did not Slipstream⌋. If every player Slipstreams, the move is the die alone.

**Resolution.** Glide and Dive moves resolve fully first (including Tweaks), then Slipstream moves.

**Score**: total distance. **Fastest Lap**: the unique highest single-lap move of the race earns 1 Spark. **Tie-break**: the higher lap-3 move.

**Scaling.** The same at every N.

**Default.** GLIDE.

**Spell notes.** *Steadfast* makes Dive 1s count 4. Hexes on a Glider or Diver also lower what Slipstreamers take from them.

**Maths.** Glide EV 10.4 (sd 4.5) against Dive EV 10.35 (sd 6.5). Equilibrium: Glide 56%, Dive 7%, Slip 37%. In state-dependent play, trailing players dive and leaders glide.

**Demo.** Brooms whip around a lantern-hung spire. A rider Dives and rolls 5-5-1: "1 drags you back: 5+5−3 = 7." (A 6 would Surge, so the demo avoids one.) Another Glides 4+3: "+2: that's 9." A third Slipstreams: "Your die plus half the leader's move." Caption: "Safe, bold, or sneaky?"

### 6.3 Pantry Raid — *Push Your Luck*, about 2:30
**Pitch.** Sneak into the kitchens and grab a shelf of treats each round while the cook-golem's snores build towards waking. Each round, secretly Stay or Slip out with your bag; anyone inside when it wakes drops everything.

**Rules.** Snore starts at 0. Everyone starts inside with an empty bag. Each round:
1. **Choose** (players inside; 15 s): STAY or SLIP. Round 1 is an automatic STAY.
2. **Reveal.** Slippers bank their bag into their score, gain 1 random ingredient, and are out for the rest of the raid.
3. **Roll** (if anyone is inside): the shared grey **Snore** die, plus a personal **Shelf** die for each player inside (it Surges).
4. **Tweak.** Sparks reroll your own Shelf die. Any player inside may also pay 1 Spark to **Hush**: if anyone Hushes, the Snore die is rerolled once, and every Husher pays.
5. **Resolve.** Snore += Snore die. If Snore ≥ `SNORE_WAKE` 12, the golem **wakes**: everyone inside loses their bag and the raid ends. Otherwise each player inside adds their Shelf total to their own bag.

The raid also ends when nobody is inside, or after round 8, when everyone still inside banks.

**Score**: banked crumbs. **Tie-break**: the player who slipped out later.

**Scaling.** The same at every N.

**Default.** STAY if Snore ≤ 6, otherwise SLIP.

**Spell notes.** Shelf dice are your own rolls, so all spells work on them normally. *Moonlatch* may instead set the Snore die (shared changes apply in Priority order).

**Maths.** With personal bags the leader slips early and trailing players must push. Leader and trailer thresholds cycle around Snore 7–9, the golem wakes in 13–28% of raids, and each player makes 2.7–2.8 real choices (critic model; band H2).

**Demo.** A torch-lit pantry, a snoring stone golem, and the Snore meter at 9/12. Two raiders tiptoe out with sacks of 8 and 11. One stays, rolls a Shelf 6 with a Surge for 10 more, and the golem only snorts. Caption: "Stay for more, or slip out before it wakes?"

### 6.4 Gargoyle's Wager — *Bluff & Read*, about 2:30
**Pitch.** Everyone rolls three dice in secret and shows the table just one of them, then the talk, bluffs and lies begin. Each player secretly guesses how many **Stars** (fives and sixes) are showing across every hand; the closest guesses score.

**Rules (rolls first).**
1. **Roll**: 3 Wand dice, private. No Surges.
2. **Tweak**: private Spark rerolls and QUICK effects.
3. **Show** (10 s): turn 1 of your 3 dice face up for everyone. The default is your lowest die.
4. **Talk** (`T_TALK` 45 s): open table talk; lies are allowed. Shushed players use emoji Whispers only.
5. **Choose** (25 s): guess G, the total Stars among all dice (0 to 3N).
6. **Reveal** all dice and guesses.

**Score**: |G − actual| = 0 → 10; 1 → 6; 2 → 3; ≥ 3 → 0. **Tie-break**: none.

**Scaling.** Expected Stars = N. The same rules at every N.

**Default.** Your own Stars, plus the Stars among rivals' shown dice, plus (N − 1) × ⅔, rounded to the nearest whole number (this is the unbiased estimate).

**Spell notes.** *Kindlewink* (Second Look) shows one rival's hidden dice instead of their guess. Bonuses use the no-roll rule. *Moonlatch* sets one of your dice before the Show.

**Why it works.** Which die you show is the bluff. Showing a Star while hiding two blanks invites over-guesses, which pays you under rank scoring.

**Demo.** Four gargoyles hide three dice under a wing; each flips one into view (a 6, a 2, a 5, a 1). "I've got NO stars, honestly." Guesses flip: 3, 4, 6, 4. Actual: 4. "Exact! +10." Caption: "Show one, hide two, trust nobody."

### 6.5 Midnight Market — *Tactics*, about 2:00
**Pitch.** A travelling night market lays out its Lots, and everyone secretly splits 10 Moonbeams between them. The highest bid on each Lot wins it, and every two Moonbeams you keep become a Glow.

**Rules.** Lots = max(2, min(N − 1, 4)). Each player has 10 Moonbeams (this challenge only).
- **Choose** (50 s): whole-Moonbeam bids on any Lots (total ≤ 10). A bid of 0 is no bid.
- **Reveal.** Each Lot goes to its highest bidder, who pays the bid; losing bids are returned. Ties go to a roll-off (Wand die; Sparks may reroll; ties reroll). A Lot with no bids is discarded.

**Scoring (no Standard Awards).** Glow = ⌈kept Moonbeams ÷ 2⌉ (0–5), plus the Lots you won. For **placement** (consolation, Bounty, Defiance, the Ambitions that count placings, the Hollow Choir's last place and the final tie-break), players are ranked by kept Moonbeams.

**Lots (9).** *Gilded Tome* (look at 3 spells, take 1 on its gold side) · *Potion Crate* (2 random potions) · *Spark Jar* (3 Sparks) · *Herb Bundle* (3 ingredients of your choice) · *Tutor's Hour* (gild up to 2 of your spells) · *Creature Treats* (+4 Bond) · *Lantern Oil* (4 Glow) · *Night Key* (+1 Passage use and 1 Spark) · *Sealed Crate* (roll 2 Wand dice on winning: 2–5 two random ingredients; 6–8 a random potion; 9–11 a random gold spell; 12 six Glow).

**Default.** No bids.

**Spell notes.** Bonuses add kept Moonbeams (maximum 10 kept). Hexes subtract from a rival's kept Moonbeams (minimum 0). Placement effects (*Starlure*, *Lowlight*, *Mirrorshade*) have no effect here. *Kindlewink* shows one rival's bid sheet. Rerolls work on roll-offs. *Undertow* cannot change bids.

**Maths.** With half-kept scoring, bids track value: about 5 on a 4-Glow Lot, 3 on a 3-Glow Lot, 1 on a 2-Glow Lot. No bid earns 5 Glow, against an equilibrium average of 6.2, which makes it a sensible absent-player default rather than a trap (critic model; band H5).

**Demo.** Lanterns sway over three stalls: a gold tome, a jar of sparks, a crate. Bids flip: 3, 0, 5, 2. "The 5 wins the tome: 5 kept, +3 Glow and a gold spell. The 0 kept 10: +5 Glow." Caption: "Buy the shiny things, or keep your coin?"

### 6.6 Hall of Mirrors — *Tactics*, about 2:30
**Pitch.** Enchanted mirrors each promise a prize worth more dice the deeper you go, and everyone secretly steps up to one. Stand alone and you roll for the whole prize; share a mirror and only the best roller there scores.

**Rules.** M = min(max(N, 3), 5) mirrors; mirror k rolls k Wand dice. Mirror 1 (*Honest*) also gives everyone there 1 Spark; mirror 2 (*Laughing*) gives everyone there 1 random ingredient. 3 rounds: choose (25 s), reveal, roll, tweak.
- **Alone**: score your total.
- **Shared**: everyone there rolls its dice, and only the highest total scores. If the top totals tie, each tied player scores half their total, rounded up.

**Score**: the sum over 3 rounds. **Tie-break**: none.

**Scaling.** At N = 4 the critic's equilibrium uses the four mirrors 29/21/13/37%, with payoffs within 0.02 Glow of each other. At N = 5–6, mirror 3 also gives 1 Spark, to keep the middle mirrors alive.

**Default.** A random mirror.

**Spell notes.** Normal. *Kindlewink* shows one rival's mirror. *Undertow* may change your mirror.

**Demo.** Four tall mirrors glow with 1, 2, 3 and 4 dice. Two familiars crowd the 4-dice mirror and roll 15 against 12; only the 15 scores. A third stands alone at mirror 3 and scores 11. Caption: "Go deep, or go alone?"

### 6.7 The Sulking Beast — *Tactics*, about 2:30
**Pitch.** The term's creature is sulking and craves one of the six ingredients. Each round, either lock in a guess for big points or Sniff around for more private clues, but every round you wait is worth less.

**Rules.** The **Craving** (1 of 6 ingredients) is drawn secretly. Each player privately learns 1 random non-Craving (players may learn the same one). Up to 3 rounds:
1. **Choose** (30 s): GUESS (name an ingredient) or SNIFF. Once per challenge, you may also **Test**: discard 1 ingredient from your satchel. The answer (is it the Craving?) arrives privately at the Reveal and helps from the next round. Round 3 allows GUESS only.
2. **Reveal**: everyone sees *who* guessed, never *what*.
3. **Roll**: each Sniffer rolls 1 Wand die. On 1–4 they learn 1 new non-Craving; on 5, 2; on 6, 2 plus 1 Spark. Clues are drawn at random from the non-Cravings that player does not know yet. If none remain, they learn the Craving, but they can still only Guess in a later round.

Guessers sit out the later rounds. Open talk is allowed (share clues, or lie).

**Score.** The Craving is revealed after round 3. A correct guess scores **9** in round 1, **7** in round 2 and **5** in round 3; a wrong guess scores 0. Correct guessers also gain +2 Bond. **Tie-break**: none.

**Scaling.** The same at every N.

**Default.** SNIFF. In round 3, a random ingredient you have not eliminated.

**Spell notes.** Bonuses add to a correct score only; hexes subtract from a rival's score (minimum 0). *Kindlewink* shows one rival's clue list. Rerolls work on the Sniff die.

**Maths.** Only the order of the scores matters for the awards, so the question is when to jump ahead of the others. In equilibrium (4 players, Tests available) about 80% of guesses come in round 2 with two or three ingredients left, about 20% wait for round 3, and 60% are right (band H7). Before v2.1 the clues came so fast that waiting was nearly safe.

**Demo.** A sulky creature with its back turned and six ingredient icons, two crossed out on your phone. One familiar slams down a guess early; another sniffs, rolls a 5, and two more are crossed out. Reveal: Moonmoss. "+9, and it purrs." Caption: "Guess now for more, or wait to be sure?"

### 6.8 Stargazer's Tug — *Bluff & Read*, about 2:30
**Pitch.** Everyone secretly picks a target number for tonight's star count, then all roll two dice into the shared sky. Over two rounds of nudges you pull the sky towards your number, and every nudge you make tells the table where you are pulling.

**Rules.** Centre C = 7N.
1. **Choose** (25 s): a secret **Target** T, from C − 6 to C + 6. It stays hidden until the end.
2. **Roll**: everyone rolls 2 Wand dice in public. No Surges. Sky = the sum of all dice.
3. **Nudge rounds** (×2, 25 s each): secretly choose 1 free nudge (move one of your own dice ±1, keeping it within 1–6) or pass. You may buy up to 2 extra nudges at 1 Spark each. All nudges reveal together and the Sky updates.

**Score** = max(0, 10 − 2 × |Sky − T|). **Tie-break**: fewer Sparks spent.

**Scaling.** C and the target range scale with N. Nudge capacity per round is between 1 and 3 per player.

**Default.** T = C, no nudges.

**Spell notes.** Spells are cast in a nudge round's Choose and resolve at its reveal. Any "+N" or "−N" effect, whether a bonus or a hex, becomes "nudge the Sky by up to N in total, on any dice, yours or rivals'". These nudges are not hexes and do not use the hex cap. *Flitterbang* rerolls your dice; *Moonlatch* sets one. *Glimmerward* and *Shroud* stop rivals from nudging your dice.

**Why it works.** No two players want exactly the same Sky, so there is no grand coalition. Your round-1 nudges leak your Target, which invites bluff nudges (band H8: all-tie outcomes ≤ 15%).

**Demo.** A dome of stars over 8 dice totalling 27. Arrows flick dice up and down: 27 → 29 → 30. Targets flip: 30 (+10), 28 (+6), 25 (+0), 31 (+8). Caption: "Pull the sky to your number. Don't let them guess it."

### 6.9 Cauldron Contest — *Push Your Luck*, about 2:30
**Pitch.** Stir your cauldron towards a Perfect 20 without boiling over: each round, secretly Stir for a random die, Add an ingredient for its exact heat, or Settle. The highest brew at or under 20 wins.

**Rules.** Starting heat = 6 + 1 Wand die, rolled in public. No Surges. Ingredient heat: Dewcap 1, Moonmoss 2, Frostfern 3, Starsalt 4, Emberroot 5, Stormseed 6. Up to 4 rounds:
1. **Choose** (20 s): STIR (+1 Wand die), ADD (discard 1 ingredient and add its heat; **at most once per contest**) or SETTLE (locked for the rest of the contest).
2. **Reveal** (including the ingredient added).
3. **Roll** (Stirrers), then Tweak.
4. Heat over 20 means **Boiled Over**: score 0, and you are out.

The contest ends after round 4, or when everyone has Settled or Boiled.

**Score**: final heat (≤ 20). A **Perfect 20** also gains 1 Spark. **Tie-break**: fewer rounds acted (the earlier Settler wins).

**Scaling.** The same at every N.

**Default.** STIR if heat ≤ 14, otherwise SETTLE.

**Spell notes.** A bonus changes your heat by up to N in either direction. A hex *adds* up to N heat to a rival, but only to one who Stirred or Added this round.

**Maths.** The ranked best reply pushes from 15 to 17, which is real push-your-luck. With one ADD, the Glow gap between holding 0 and 4 ingredients is targeted at ≤ 1.0 (band H3).

**Demo.** Four bubbling cauldrons: 17, 12, 19, 15. The 12 adds Emberroot: 17. The 17 stirs and rolls a 4: "BOILED!" Green smoke and a kazoo. Caption: "Push to 20, never past it."

### 6.10 The Warding — *Tactics*, about 2:00
**Pitch.** Tonight's villain batters the school's wards twice, and everyone secretly pours Light into the barrier. If it holds, everyone who chipped in scores and the Dusk recedes; if it breaks, whoever gave the least is branded a coward.

**Rules.** Each player has 6 Light for this challenge. 2 waves:
1. **Choose** (25 s): commit 0–4 Light (no more than you have left).
2. **Reveal** the commitments.
3. **Roll**: villain **Strength** = (N − 1) shared Wand dice + `WARD_BASE` (+4 / +3 / +2 / +0 / −2 for N = 2 / 3 / 4 / 5 / 6). No Surges; no rerolls.
4. **Tweak**: each Spark spent adds +2 Light to your commitment (not taken from your 6).
5. **Resolve**: Ward = the sum of commitments. If Ward ≥ Strength the ward **holds**: Dusk −1, and each player who committed ≥ 1 scores **+4**. Otherwise it **breaks**: Dusk +1, and the player(s) with the lowest commitment score **−1** (*Craven*). Either way, the top committer(s) with ≥ 1 score +2 (*Valiant*).

**Score**: the wave points plus 1 per unspent Light, minimum 0 in total. **Tie-break**: the higher total commitment.

**Scaling.** `WARD_BASE` falls as the table grows, because a bigger table free-rides more: each extra player adds 3.5 Strength but, in equilibrium, only about 2 Light.

**Default.** Commit 2 each wave.

**Spell notes.** A bonus adds +N Light to your commitment. A hex removes N of a rival's committed Light (minimum 0), which can break the ward. *Glimmerward* and *Shroud* protect your commitment. *Undertow* cannot change commitments.

**Maths.** With Craven −3 the only equilibrium is that everyone gives the same: four Experts gave identical Light in about 85% of waves, which is exactly the decision-free tie this challenge was on probation for. With Craven −1, giving nothing becomes a real temptation, Experts mix over all five amounts, no two waves look alike, and the ward holds about 49% of waves (64% in mixed tables; band H6 is 45–65%). **The probation is over: the Warding stays.**

**Demo.** A shimmering dome; four familiars pour beams in: 3, 0, 4, 2. The villain rolls 10 and the dome holds at 9 + 2 Spark-light. "+4 to everyone who helped." Next wave it shatters: "CRAVEN −1" stamps the one who gave 0. Caption: "Give, or let the others give?"

### 6.11 Rune Weaving — *Tactics*, about 2:30
**Pitch.** Glowing runes tumble onto the loom and everyone secretly claims one, but two claims on the same rune mean a roll-off. Weave four runes into pairs, sets and runs for points.

**Rules.** 4 rounds:
1. **Roll** N + 1 shared Wand dice: the runes on offer (faces 1–6). No Surges.
2. **Choose** (20 s): claim one rune.
3. **Reveal.** An uncontested claim takes its rune. A contested rune goes to a roll-off (1 Wand die each; highest wins; ties reroll; Sparks may reroll). Losers get nothing this round, plus 1 Spark.

**Score**: the sum of your rune faces plus your single best pattern: Pair +3, Two Pair +7, Run of 3 +6, Three of a Kind +9, Run of 4 +12, Four of a Kind +15. **Tie-break**: the higher best pattern.

**Scaling.** N + 1 runes per round keeps the contest rate steady (band H20: 20–45%).

**Default.** The highest rune that looks uncontested: the highest face, with ties broken towards the rune position claimed by the fewest players last round, then the leftmost.

**Spell notes.** Claimed runes count as your dice: *Flitterbang* rerolls one, and *Moonlatch* sets one. Bonuses add to a roll-off or to your score; hexes reduce a rival's roll-off or score. QUICK effects are used in a round's Tweak window, which opens after the roll-offs, or after the Reveal when there are none. *Undertow* may change your rune.

**Demo.** Five runes glow: 2, 4, 4, 5, 6. Two familiars claim the 6 and roll off; another quietly takes a 4. Fast-forward: a weave of 3-4-5-6, "Run of 4, +12". Caption: "Claim what others won't, and weave a pattern."

---

## 7. Spells (16)

**Timings.** **PREPARED (P)**: attached to your secret choice and revealed with it. **QUICK (Q)**: cast in a Tweak window. **CORRIDOR (C)**: cast in the Workshop, once per Corridor each, and not counted towards the one-spell-per-challenge limit.

**Gold.** A gilded spell uses its gold side for the rest of the game. Each gold spell held when the Long Bell begins adds +1 Resolve (maximum +3, `GOLD_RESOLVE_MAX`). Gilding sources: the Study Hall (lone), the Gild action (3 different ingredients), the Forgotten Classroom, Tutor's Hour, Gilded Tome, the Sealed Crate and the Mosshorn.

**In the Long Bell, only QUICK spells may be cast**, each once in the whole finale. "Roll total" means your toll damage. PREPARED and CORRIDOR spells have no finale effect, beyond adding Resolve if they are gold.

**Kindlewink timing.** Lock a provisional choice. In the Second Look, you see the watched rival's locked choice and may change your own. Watchers who watch each other both see the other's provisional choice, and both may change.

**Deck.** 26 cards: **Common** ×2, **Uncommon** ×1, **Rare** ×1. Starting drafts use Commons and Uncommons only.

| # | Spell | Rarity | Timing | Base | Gold |
|---|---|---|---|---|---|
| 1 | **Flitterbang** | C | Q | Reroll up to 2 of your dice from one roll. | Reroll any number. |
| 2 | **Brightspur** | C | Q | +2 to one of your roll totals. | +4. |
| 3 | **Tanglevine** | C | Q, hex | −3 to one rival's roll total (minimum 0). | −5, and their dice cannot Surge this roll (applied before Surges). |
| 4 | **Glimmerward** | C | P | Hexes aimed at you this challenge fail; gain 1 Spark per failed hex. | Each failed hex also rebounds onto its caster. |
| 5 | **Sparkwell** | C | C | Gain 1 Spark. | Gain 2 Sparks. |
| 6 | **Greenthumb** | C | C | Gain 1 random ingredient. | Gain 1 ingredient of your choice and 1 random. |
| 7 | **Hearthbond** | C | C | +1 Bond. | +2 Bond. |
| 8 | **Lowlight** | C | P | If you place in the bottom half, gain 3 Glow. | 4 Glow and 1 Spark. |
| 9 | **Steadfast** | C | Q | In one roll your 1s count as 4. This covers Dive 1s, and in the finale Eclipses count 4 and do not halve. | 1s and 2s count as 5. |
| 10 | **Dawnflare** | C | C | Dusk −1 and gain 1 Spark. | Dusk −2 and gain 1 Spark. |
| 11 | **Kindlewink** | U | P | Watch one rival (Second Look). | Watch two rivals. |
| 12 | **Starlure** | U | P | If you place 1st (ties included), gain 3 Glow; otherwise gain 1 Spark. | 5 Glow / 2 Sparks. |
| 13 | **Shroud** | U | P | Rival choices aimed at you miss (Duel attacks, Tug nudges on your dice), and their hexes on you fail. | Also gain 1 Spark. |
| 14 | **Starfall** | U | Q | Roll 1 extra die of the same type and add it to one of your roll totals (it can Surge). | 2 extra dice. |
| 15 | **Moonlatch** | R | Q | Set one of your dice to any face (a Wand 6 or Moon 12 Surges). | Two dice. |
| 16 | **Thunderclap** | R | Q, hex | Every rival gets −1 to their roll total (or score) this round. Each target counts toward the hex cap. | −2. |

Spellbook styles: CORRIDOR spells build an engine, PREPARED spells read the table, and QUICK spells tame luck and carry into the finale.

---

## 8. Ingredients and potions

**Ingredients (6)**, with their Cauldron heat: **Dewcap** 1, **Moonmoss** 2, **Frostfern** 3, **Starsalt** 4, **Emberroot** 5, **Stormseed** 6. Supply is unlimited; a random draw is uniform across the six.

**Ways to gain them**: the starting kit (2), the Greenhouse, the Apothecary, Pantry Raid, the Laughing Mirror, last-place consolation, the Root Cellar, Greenthumb, Herb Bundle, Sealed Crate, the Puddlewisp.

**Ways to spend them**: Brew, Gild (3 different types), Feed, Cauldron ADD, Beast Test.

**Brewing** happens only in a Workshop: discard the exact ingredients and take the potion. The first brewer of each recipe in a game has it named after them in the Chronicle ("Mira's Mirrorshade").

| Potion | Recipe | Timing | Effect | Long Bell |
|---|---|---|---|---|
| **Steadyhand Draught** | Dewcap + Frostfern | Q | Reroll any number of your dice from one roll. | The same, with Moon dice. |
| **Brightflask** | Starsalt + Emberroot | Q | +4 to one roll total. | +4 toll damage. |
| **Glowdrop** | Starsalt + Starsalt + Dewcap | any Choose step | Gain 2 Glow. It can be drunk only in a Choose step (never in a Workshop), so it occupies a potion slot until then. | The same. |
| **Owlsight Draught** | Moonmoss + Frostfern + Starsalt | P | Watch every rival (Second Look). | In a toll's Second Look, see one rival's commitment. |
| **Mirrorshade** | Moonmoss + Moonmoss + Stormseed | P | Name a rival. If you place below them, you take the Glow of their placement instead of yours. Your consolation and Bounty use your real placement. | — (no effect) |
| **Hushwater** | Frostfern + Stormseed | P, hex | Name a rival: they cannot cast QUICK spells this challenge and are Shushed until the end of the next challenge. | They cannot cast QUICK spells this toll. |
| **Thornwater** | Stormseed + Stormseed | Q, hex | −4 to one rival's roll total. | −4 to one rival's toll damage. |

**Shushed** (from Hushwater or the Hollow Choir): until the stated time, you may send only **3 emoji Whispers** (from a set of 12) and you may not speak at the table (honour rule). Your screen shows a stitched-lips seal, and grey ghost-notes drift around your avatar on everyone else's.

---

## 9. Creatures (6)

One creature is drawn per term. It hatches from an egg and grows with the **total Bond** of all players. Only the **Keeper**, the player with strictly the most Bond, uses its powers. Powers are cumulative (a Grown creature keeps its Young power). Powers it grants for free do not count as your spell.

**Bond sources**: Feed (+1 per ingredient, +2 for the favourite), the Menagerie, Hearthbond, the Feeding Nook, Creature Treats, and a correct Beast guess.

**Stage thresholds (total Bond: Young / Grown / Mighty)**: N = 2: 3/6/10 · N = 3: 3/7/12 · N = 4: 4/9/15 · N = 5: 5/11/18 · N = 6: 6/13/21.

**Keeper's Pride** at the Reckoning: Young +1, Grown +2, Mighty +3 Glow.

| Creature | Favourite | Young | Grown | Mighty (evening, then finale) |
|---|---|---|---|---|
| **Bramblewump**, a sulky thorn-furred beast that sneezes sparks | Emberroot | Q, once per challenge: reroll one of your dice. | Q, once per challenge: one rival −2 to a roll total (a hex). | Gain 1 Spark at each challenge's start. Finale: your first Eclipse in each toll is rerolled free. |
| **Lanterntoad**, a pudding-round toad with a glowing throat | Starsalt | Q, once per challenge: +1 to one roll total. | Gain 1 Glow at each Workshop's start. | Each of your Surges adds +2. Finale: your Full Moons count 14. |
| **Puddlewisp**, a giggling fountain spirit | Dewcap | Gain 1 random ingredient at each Workshop's start. | At a shared door you pick first, ignoring Priority order. | When brewing, one ingredient of a recipe may be any type. Finale: once, after a roll, reroll all your Moon dice free. |
| **Stormlark** (id `thunderlark`), a storm-feathered songbird | Stormseed | Gain 1 Spark the first time you Surge in each challenge. | Q, once per challenge: a free Starfall (base side). | Your hexes are 2 stronger. Finale: +3 damage in each toll you commit 1 or more dice. |
| **Mosshorn**, a tiny stag with a garden on its antlers | Moonmoss | Gain 1 Spark whenever you are alone at a door or take a Passage. | Gilding costs you 2 ingredients of any types. | P, once per challenge: a free Shroud (base side). Finale: your Eclipses count 0 but never halve your toll. |
| **Quillsquid**, a pocket squid that writes in glowing ink | Frostfern | At each Workshop's start, see one rival's spellbook. | P, once per challenge: a free Kindlewink (base side). | You may cast 1 extra spell per challenge. Finale: each of your QUICK spells may be cast twice. |

---

## 10. The finale and the villains

### 10.1 Dusk
`DUSK_START` 0, then +2 after every challenge as night falls (so 14 at the finale of a Full game before other changes). Villain rules, broken wards and Darkened doors raise it. Held wards, the Bell Rope, the Bell Loft and Dawnflare lower it. Range 0–15.

### 10.2 The Long Bell
- **Resolve** (your Moon dice for the whole finale) = `RESOLVE_BASE` 4 + 1 per gold spell (maximum 3) + **Underdog**: +1 per full `UNDERDOG_STEP` 6 Glow you trail the Brightest at the finale's start, maximum +2. Resolve is public.
- **Heart** = Heart per die × (the total Resolve of all players), rounded down, + N × Dusk. Heart per die is `HEART_PER_DIE` 6.5 plus the villain's `VILLAIN_HEART`: Hollow Choir +0.5, Gloam 0, Rust Warden −0.5, Ashen Crown −0.5, Moth Queen −1. Example at 4 players against the Gloam: total Resolve 22 and Dusk 5 give 143 + 20 = **163**. Because the Heart scales with the table's dice, it self-balances whatever the Resolve inflation.
- **3 tolls.** Each toll:
  1. **Omen** (3 s): the villain's rule for this toll.
  2. **Choose** (40 s): commit 0 or more of your remaining Moon dice, and attach PREPARED potions (Owlsight, Hushwater). Glowdrop may be drunk.
  3. **Second Look** (Owlsight only), then **Reveal**: commitments flip together.
  4. **Roll**: every committed Moon die tumbles on every phone at once.
  5. **Tweak** (`T_TWEAK`): Sparks reroll Moon dice (1 each), QUICK spells (each once per finale), QUICK potions.
  6. **Resolve**: rerolls, then sets, then Full Moon Surges. Sum (an Eclipse counts 0). If any *committed* die shows an Eclipse, halve the sum. Then add bonuses, then hexes (the hex cap applies per toll), then villain modifiers. The result is your **toll damage** (minimum 0).
  7. **Strike**: blows hit the Heart in ascending order of damage, smallest first.
     - If the Heart drops to 0 or below, **Last Light**: the player(s) with the highest damage this toll gain `LAST_LIGHT` 4 Glow (shared between tied players, rounded to the nearest, halves up). The finale ends.
     - Otherwise, **Bell Shard**: the player(s) with the highest damage this toll (at least 1) gain `SHARD` 2 Glow (shared the same way).
- **Valor**: each player gains ⌊total finale damage ÷ `VALOR_DIV` 8⌋ Glow.
- **Unspent dice**: if the Heart fell, each unspent Resolve die is worth +1 Glow. If the villain **endures** (the Heart survives toll 3), there is no Last Light and each unspent die costs 1 Glow.

**Why it works (simulated, 4 players, 7 challenges; BALANCE.md §8).** Every toll has a prize, so commitment timing is a three-battlefield Blotto, and no plan is the best answer to itself. Holding back is the best or nearly the best reply to every other plan; but at a table where everybody holds back, committing with judgement earns more (10.8 Glow against 8.9). Experts make the first, second or last toll their main one in about 44%, 27% and 20% of finales. Finale Glow averages about 8.4 per player, and its sd is about 0.50× that of the evening's Glow. The halfway leader wins about 46% of games, and one extra Resolve die is worth about 1.0–1.2 Glow (1.7 when it is an Underdog die).

### 10.3 Villains (5)
Each villain has an **evening rule**, a **finale rule**, and the voice of the Warding.

**1. The Gloam**, a living dusk that seeped out of the Old Bell Tower and hunts the brightest flame.
- *Evening, Darkened Door*: each Corridor, one random non-Library door is Darkened. Its visitors do not split: each takes the full lone reward (duplicates are drawn fresh), and a lone visitor takes it twice. If anyone opens it, Dusk +1 (once per Corridor).
- *Finale, The Hunt*: in each toll, the player(s) who committed the most dice (at least 1) are Hunted: their Eclipse faces are 1–2 this toll.

**2. The Hollow Choir**, grey ghosts in choir robes who sing the voices out of the living. Not used at N = 2.
- *Evening, Stolen Voices*: after each challenge, the last-placed player chooses a rival to be **Shushed** until the end of the next challenge (15 s; the first tied-last player in Priority order chooses; the default is the Brightest, or otherwise a random rival).
- *Finale, Requiem*: in every toll after the first, the player(s) with the most damage in the previous toll cannot cast spells (potions are allowed).

**3. The Rust Warden**, an empty suit of armour that walks the bridges with a ring of a thousand keys.
- *Evening, Lockdown*: each Corridor shows one fewer extra door (minimum: the Library plus 1). Everyone has 3 Passage uses. Each Corridor in which 3 or more players share a door: Dusk +1.
- *Finale, Iron Plate*: Moon dice showing 2–4 deal 0. The mean face falls from 6.42 to 5.67, so the Warden's Heart per die is 0.5 smaller.

**4. The Moth Queen**, a moth the size of a chapel, made of dust and moonlight, who drinks bottled magic.
- *Evening, Hunger*: at the end of each Workshop, every player holding 2 or more potions loses one of their choice (12 s; the default is random). Dusk +1 per potion eaten.
- *Finale, Swarm*: at each toll's Reveal, if the commitments differ, the player(s) who committed the fewest dice lose 1 unspent Resolve die (if any).

**5. The Ashen Crown**, a crown of cinders that grants wishes and keeps the change.
- *Evening, Bargains*: every Corridor adds a **Crown Door**. Everyone who enters, alone or not, takes the lone reward of any one other door on display, drawn fresh. They also gain 1 **Ash** (public) and Dusk +1.
- *Finale, Coronation*: each Ash you hold adds an Eclipse face for you (1 Ash: 1–2; 2 Ash: 1–3; 3 or more: 1–4).

---

## 11. Term modifiers (10)

1. **Harvest Moon**: the Greenhouse shows 6 ingredients, and SATCHEL_CAP is 8.
2. **Exam Week**: Gilding costs 2 ingredients of any types, and every gild from any source also gives 1 Spark.
3. **Comet Season**: Wand Surges have no chain limit, and each Wand bonus die adds +1.
4. **The Long Night**: the finale has 4 tolls, everyone gets +1 Resolve, and the Heart per die is 0.5 larger.
5. **Open Corridors**: one extra door every Corridor.
6. **Founders' Day**: crest powers can be used twice.
7. **Thin Walls**: 3 Passage uses, and each Corridor shows you 2 Passages to choose from.
8. **Wild Magic**: up to 2 spells per challenge.
9. **Rivalry Term**: the Bounty is +2, and Defiance gives 2 Sparks.
10. **Restless Hatchling**: every stage threshold is 2 lower (minimum 1), and the favourite gives +3 Bond.

---

## 12. Secret Ambitions (14; each worth 6 Glow)

Each player is dealt 2 and keeps 1. Progress is tracked privately ("2 of 3"). Top half = placement ≤ ⌈N/2⌉.

| Ambition | Condition |
|---|---|
| **Alchemist** | Brew 3 potions over the game. |
| **Spellwright** | End with 3 or more gold spells. |
| **Beastfriend** | End with 9 or more Bond. |
| **Champion** | Place 1st (ties count) in 3 or more challenges. |
| **Steady Hand** | Place in the top half in 5 or more challenges. |
| **Comeback** | Place last in a challenge and 1st in a later one. |
| **Shadow-walker** | Be alone at your door or take a Passage in 4 of the 7 Corridors. Not dealt under the Gloam. |
| **Gambler** | Place 1st (ties count) in a challenge in which you spent a Spark. |
| **Lightbringer** | Deal the most damage (ties count) in a toll of the finale. |
| **Collector** | End any Workshop holding 5 different ingredient types. |
| **Daredevil** | Surge 4 or more times (Wand Surges, bonus dice included, and finale Full Moons count). |
| **Bounty Hunter** | Claim 3 or more Bounties. |
| **Night Owl** | Deal 33 or more damage in a single toll. |
| **Dawnbringer** | Lower Dusk by 3 or more yourself (Bell Rope lone, Bell Loft, held ward waves you committed to; Dawnflare counts at most 1). |

These are the numbers for a Full term of 7 challenges. In shorter terms the card shows these instead (all others stay the same):

| Challenges | Alchemist | Spellwright | Beastfriend | Champion | Steady Hand | Shadow-walker | Collector | Daredevil | Bounty Hunter | Dawnbringer |
|---|---|---|---|---|---|---|---|---|---|---|
| 3 (Quick) | 1 | 1 | 5 | 1 | 2 | 3 of 3 | 4 | 2 | 1 | 2 |
| 5 (Medium) | 2 | 2 | 7 | 2 | 4 | 4 of 5 | 5 | 3 | 2 | 2 |
| 7 (Full) | 3 | 3 | 9 | 3 | 5 | 4 of 7 | 5 | 4 | 3 | 3 |

---

## 13. Scoring, catch-up, end of game and tie-breaks

### Sources of Glow (4-player estimates; the simulations will confirm)
Simulated with v2.1, mixed strategies, 7 challenges (3,000 games; BALANCE.md §7). Standard Awards about 25.9 per player, the Market about 2.1 plus Lots 0.2, Bounties 2.3, doors and passages 4.1, spells 1.7, potions 0.3 (H13), Ambition 2.7 (a hit rate near 45%), Keeper's Pride 0.7 on average, and the finale about 8.4 (Valor 6.3, Shards 0.9, Last Light 0.8, unspent dice 0.4). **The mean final score is about 48; a typical winner scores about 58 and wins by about 6.** The finale is about 17% of the points and about 0.50× the evening's Glow sd: big enough to swing a close game, too small to override the evening.

### The Reckoning
1. Finale awards: Valor, Shards and Last Light, then the unspent-dice adjustment.
2. Keeper's Pride.
3. Ambitions are revealed one by one, from the lowest-Glow player up; each achieved one adds +6 with a lantern flare.
4. Final standings.

### Final tie-breaks (in order)
1. Most challenge 1st places (ties count).
2. Most total finale damage.
3. Most Bond.
4. **Lantern roll-off**: the tied players each roll a Moon die (no rerolls); the highest wins, and ties reroll.

There is always exactly one winner. Nobody is eliminated, and the villain enduring never means nobody wins.

### Catch-up, with the exact maths
| Mechanism | Rule | Approximate value |
|---|---|---|
| Consolation | Bottom half +1 Spark; last place +1 ingredient of choice; never on an all-player tie. | About 0.5 + 1 Glow-equivalent per challenge. |
| Priority order | Trailing players pick first at shared doors. | About 0.5 Glow per collision. |
| Bounty | +1 Glow for placing above a Brightest player. | About 1–2 per game for chasers. |
| Underdog Resolve | +1 Moon die per full 6 Glow behind, maximum +2. | About 1.7 Glow per die (H16 band 1.2–2.0). |
| Hidden Ambitions | 6 Glow each, unseen until the Reckoning. | Nobody is ever sure they are out of it. |

### Why the leader is not simply punished
- Nothing ever removes Glow for leading. The Bounty is paid by the bank and must be earned by beating the leader on the day, and a leader who still wins collects Defiance Sparks.
- Catch-up gives **tempo** (Sparks, ingredients, first pick), not points; it still has to be converted with skill.
- Underdog dice are public, capped and worth about 3.4 Glow at most.
- **Early challenges matter fully**: awards are flat across the term (there is no late multiplier), early wins compound into first picks and creature leads, and the finale is about 17% of the points.
- Kingmaking is blunted: decisions are simultaneous and secret, there is no trading or gifting, each player can be hexed at most once per challenge, and hidden Ambitions mean nobody can be sure who is truly winning.

---

## 14. Scaling for 2–6 players

| Parameter | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|
| Standard Awards | 6-2 | 7-4-1 | 7-5-3-1 | 7-5-4-2-1 | 7-6-4-3-2-1 |
| Extra doors beside the Library | 1 | 2 | 2 | 3 | 3 |
| Library shelf / Greenhouse items | 3 / 4 | 3 / 4 | 3 / 4 | 4 / 5 | 4 / 5 |
| Market Lots | 2 | 2 | 3 | 4 | 4 |
| Mirrors | 3 | 3 | 4 | 5 (mirror 3 +1 Spark) | 5 (mirror 3 +1 Spark) |
| Runes per round | 3 | 4 | 5 | 6 | 7 |
| Warding Strength | 1d6+4 | 2d6+3 | 3d6+2 | 4d6 | 5d6−2 |
| Tug centre C | 14 | 21 | 28 | 35 | 42 |
| Creature thresholds (total Bond) | 3/6/10 | 3/7/12 | 4/9/15 | 5/11/18 | 6/13/21 |
| Typical Heart (Gloam, 5.5 Resolve each, Dusk 5) | 81 | 122 | 163 | 203 | 244 |
| Expected length, Medium (5 challenges) | 24–34 min | 24–34 | 25–35 | 25–35 | 25–36 |
| Expected length, Full (7 challenges) | 31–43 min | 31–44 | 32–45 | 32–45 | 32–46 |

**Two players** play a "duet" of the same rules. Duel of Lanterns targets are automatic, the Bounty becomes "beat the leader", and the Hollow Choir is not drawn.

**Five or six players**: everything stays simultaneous, so only the reveal animations (staggered 80 ms per seat) and the talk phases lengthen. Bigger shelves keep shared doors from starving players, and more incoming attacks make the Duel's Guard matter more.

---

## 15. Balance plan

### Constants (defaults)
| Constant | Default | Notes |
|---|---|---|
| `SURGE_CHAIN_MAX` | 2 | Comet Season: unlimited |
| `SPARK_CAP` / `SATCHEL_CAP` / `POTION_CAP` / `BOOK_CAP` | 5 / 6 / 3 / 4 | Harvest Moon satchel 8 |
| `PASSAGE_USES` | 2 | Warden and Thin Walls: 3 |
| `AMBITION_GLOW` | 6 | |
| `BOUNTY` / Defiance | +1 Glow / +1 Spark | Rivalry Term: +2 / 2 |
| Standard Awards | §4 table | ties: average, rounded to nearest, halves up |
| Consolation | bottom half +1 Spark; last place +1 chosen ingredient | none on an all-player tie |
| `HEX_CAP` | 1 per target per challenge (per toll in the finale) | a fizzled hex refunds 1 Spark |
| `DOORS_EXTRA` | 1/2/2/3/3 for N = 2–6 | door and passage rewards: §5 |
| `GILD_COST` | 3 ingredients of different types | Mosshorn Grown and Exam Week: 2 of any type |
| Timers | Rite 30, Draft 60, Term 30, Brief 25, `T_CHOOSE` 30, Second Look 8, Reveal 3, Roll 6, `T_TWEAK` 12, Doors 30, Loot 25, `T_WORKSHOP` 45, `T_TALK` 45, Show 10, finale Choose 40 (s); each challenge's own Choose timer is in §6 | Relaxed ×1.5, Brisk ×0.75 |
| Term length | Quick 3, Medium 5, Full 7 challenges (ids `short`, `standard`, `long`) | The default is Full (client decision) |
| Duel of Lanterns | volleys 3, `HIT` +3, `PARRY` +3 | |
| Spire Race | laps 3, `GLIDE_BONUS` +2, Dive 1 = −3 | |
| Pantry Raid | `SNORE_WAKE` 12, round cap 8 | |
| Gargoyle's Wager | 10 / 6 / 3 / 0, 1 die shown | |
| Midnight Market | 10 Moonbeams, Glow = ⌈kept/2⌉, Lots max(2, min(N−1, 4)) | |
| Hall of Mirrors | rounds 3, mirrors min(max(N,3),5), perks Spark / ingredient | |
| Sulking Beast | 9 / 7 / 5, Sniff 1–4:1, 5:2, 6:2+Spark, 1 Test, +2 Bond | |
| Stargazer's Tug | target C±6, score 10 − 2·distance, 2 nudge rounds, ≤ 2 bought nudges | |
| Cauldron Contest | start 6 + d6, target 20, rounds 4, ADD ≤ 1, Perfect +1 Spark | |
| The Warding | Light 6, ≤ 4 per wave, `WARD_BASE` 4/3/2/0/−2 for N = 2–6, hold +4, Craven −1, Valiant +2 | |
| Rune Weaving | rounds 4, runes N+1, patterns 3/7/6/9/12/15 | |
| Creature | thresholds §9, Keeper's Pride 1/2/3 | |
| Dusk | `DUSK_START` 0, +2 per challenge, range 0–15 | |
| Finale | `RESOLVE_BASE` 4, `GOLD_RESOLVE_MAX` 3, `UNDERDOG_STEP` 6 (max +2), `HEART_PER_DIE` 6.5, `VILLAIN_HEART` Choir +0.5 / Gloam 0 / Warden −0.5 / Crown −0.5 / Moth −1, Long Night +0.5, `SHARD` 2, `LAST_LIGHT` 4, `VALOR_DIV` 8, unspent ±1, tolls 3 | |
| Content numbers | every spell, potion, lot and creature value in §5–§9 | |

### Bot strategies
1. **Random**: uniform legal choices.
2. **Greedy-Luck**: highest variance everywhere; spends Sparks at once; bursts early in the finale.
3. **Cautious**: lowest variance; saves Sparks for Eclipses; spreads finale dice. This is also the Ghost.
4. **Hoarder**: saves potions and Sparks; maximises Resolve.
5. **Aggressor**: hexes the Brightest at every chance; uses Hushwater and Thornwater; aims the Duel at the leader.
6. **Ambition-Focused**: optimises its kept Ambition.
7. **Engine**: CORRIDOR spells, Gild and Keepership first.
8. **Expert**: a one-ply expected-value lookahead with opponent modelling (frequencies of rivals' past choices) and finale timing read from the Heart and Resolve.

### Official target bands (from the critic's simulation hypotheses; 4 players; the critic asked for at least 100,000 seeded games per configuration, and BALANCE.md §2 says how many were really run)
| ID | Hypothesis | Metric | Pass |
|---|---|---|---|
| H1 | Spire choices are balanced | share of Glide / Dive / Slip (Expert vs Expert) | each 15–60%; Glide EV within ±1 of Dive |
| H2 | Pantry has bust drama | wake rate; mean rounds; real choices per player | 15–35%; 3.0–4.5; ≥ 2.0 |
| H3 | Cauldron is not an ingredient check | Glow(4 ingredients) − Glow(0); P(Perfect 20) | ≤ 1.0; 15–35% |
| H4 | Duel of Lanterns has real splits | share of mixed Expert splits; best fixed-split bot head-to-head | ≥ 30%; ≤ 45% |
| H5 | Market bids act as prices | Spearman ρ(Lot value, winning bid); no-bid share; any one bid level | ρ ≥ 0.5; 10–40%; ≤ 50% |
| H6 | The Warding holds | hold rate per wave; always-0 payoff vs the median plan | 45–65%; always-0 ≤ median |
| H7 | The Beast has a timing decision | round-1 guess share; correct rate; Test gain | 10–40%; 35–60%; ≤ +2 points |
| H8 | The Tug avoids ties | share of Tugs where everyone scores the same | ≤ 15% |
| H9 | The finale bluff is real | any pure policy that best-replies to itself; plans with ≥ 10% share | none; ≥ 3 |
| H10 | The finale lands in the right toll | Heart falls in toll 1 / 2 / 3 / survives | ≤ 5% / 30–50% / 35–55% / 5–20% |
| H11 | The finale is not too decisive | sd(finale Glow) ÷ sd(pre-finale Glow); Last Light holder win rate | ≤ 0.70; ≤ 40% |
| H12 | Evening skill carries | the halfway leader wins; the leader after challenge 1 wins | 45–60%; 30–40% |
| H13 | No Glow engine | potion Glow per player (mean / p95); Engine bot win rate | ≤ 4 / ≤ 8; ≤ 35% |
| H14 | Ambitions are fair | achieved (Ambition-Focused / others); holder vs baseline | 35–65% / 20–55%; ±4 pp |
| H15 | Houses are fair | win rate per house | ±3 pp |
| H16 | Catch-up without rigging | last after challenge 1 finishes top 2; Glow per Underdog die | ≥ 25%; 1.2–2.0 |
| H17 | Kingmaking is rare | games where a player under 5% equity flips the winner with a targeted action | ≤ 5% |
| H18 | No pile-ons | Glow the Brightest loses to hexes per challenge (mean / p99) | ≤ 1.0 / ≤ 4 |
| H19 | Absent players are not rewarded | Ghost win rate against 3 Experts | 3–8%, never above Random |
| H20 | Rune contest rate is healthy | contested claims; Run of 4 or Four of a Kind | 20–45%; ≤ 10% |
| H21 | Skill beats luck | Random vs 3 Experts; Expert vs 3 Cautious | 5–12%; ≤ 45% |
| H22 | The creature is not a runaway | Keeper win rate; Keeper Glow (Pride + powers) | ≤ baseline + 5 pp; ≤ 6 mean |
| H23 | Dusk lands in band | mean Dusk at the finale, per villain | 4–9 |
| H24 | Pace | decisions per player-minute; total timer time; empty Tweak share | ≥ 2.0; 24–32 min; auto-skip working |

Also: in mixed tables of the 8 bots, no strategy wins more than 35% (Expert ≤ 38%).

### Ablations (done; numbers in BALANCE.md §7)
Bounty, Underdog, consolation and Ambitions were each switched off once, and `AMBITION_GLOW` 4/8, `VALOR_DIV` 6/10, `LAST_LIGHT` 6, `SHARD` 3, `UNDERDOG_STEP` 8 and `UNDERDOG_MAX` 1 were tried. None gave a better game than the defaults above. The critic's "Climax" setting (Valor ÷ 6, Last Light 6) breaks H11: the finale's swing rises to 0.81 of the evening's, and the Last Light holder wins 48% of games.

---

## 16. Feel script (for the visual and audio builder)

**Art direction.** Painterly night. Mistlecroft rises from a valley drowned in mist, on a crown of rock threaded with stairways and bridges, its towers strung with hundreds of floating lanterns. Deep indigo skies, candle-amber light, parchment UI with gold-leaf edges, soft volumetric mist. Each house's colours (Emberwick copper and cream, Fernhollow sage and plum, Tidewell teal and pearl, Stormcrest indigo and silver) tint its lanterns and its avatars' hat ribbons. As Dusk rises, the villain's colour creeps into the frame edges (vignette +5% per Dusk).

**Avatars.** Each player is a **familiar wearing a hat**: one of 12 familiars and one of 6 hats, chosen in the lobby. Students are never drawn as portraits. Familiars react with idle, cheer, sulk and gasp loops. On a Fizzle, the hat goes askew until your next roll.

**Music.** A music-box leitmotif, "The Lantern Song", is re-orchestrated per phase. As Dusk rises, cello drones are added. In the finale, the villain's instrument takes over: Gloam, bowed glass; Choir, wordless voices; Warden, clock ticks and chains; Moth Queen, rustling strings; Crown, low brass.

**Haptics.** *Tick* (10 ms, a lock), *Double* (2 × 20 ms, a reveal), *Roll* (a 300 ms rumble), *Surge* (an escalating triple), *Thud* (80 ms, a Fizzle or Eclipse), *Heartbeat* (repeating, in the final toll).

| Moment | Visual | Sound | Haptic |
|---|---|---|---|
| Lobby | Familiars hop across a lantern-lit bridge over the mist; hats settle on with a pop. | Wind and distant bells. | Tick on pick |
| **Lantern Rite** (shared) | Four unlit lanterns float above the mist; on reveal each ignites in its house colours, and the avatars who chose it rise into its light. | A rising four-note chord, one note per house. | Double |
| Term reveal | The villain card burns in from its edges; the creature egg wobbles; the timetable unrolls down a stairway. | The villain's sting, then a heartbeat. | Tick |
| Choose | Options as illuminated cards; rivals' lock lights blink amber. | Soft ticking that quickens in the last 5 s. | Tick on lock |
| Second Look | Watchers' screens show a lantern-lit keyhole; everyone else sees a drifting eye. | A hush. | — |
| **Reveal** (shared) | All cards flip at one server-scheduled moment (600 ms ahead, to absorb lag). | A unified whumph and a choir swell. | Double |
| **Roll** (shared) | Dice tumble on every phone; yours big, rivals' small around the Circle. | Wooden clatter. | Roll |
| Surge | The die bursts gold and a bonus die drops in; a "SURGE!" banner shows on every Circle. | A rising glissando. | Surge |
| Fizzle | A sooty puff and the hat flops askew. With Forfeits on, a forfeit card ("Speak only in questions until your next roll"). | A deflating kazoo. | Thud |
| Score | Glow streams across the Circle into the lanterns; positions shuffle. | Chimes, one per Glow. | — |
| Brightest marked | The villain's sigil (a dusk-eye, a ghost-mouth, a key, a moth, a crown) settles over the leader's lantern. | A low whisper. | — |
| Doors (shared) | The stairways swing and re-join; the doors open together; collisions show bonked familiars and stars. | Stone grinding, then a creak. | Double |
| Secret Passage (private) | Your screen alone slides open a bookcase; on rivals' screens your familiar vanishes in a swirl of mist. | A secret click. | Tick |
| Brew / Gild | Ingredients drop into a cauldron and the colour blooms, or gold leaf washes over a spell card. | A bubbling pop / a bright shimmer. | Tick |
| Creature grows (shared) | The egg cracks, or the creature stretches and shows off; the Keeper's avatar gets a paw-print crown. | A species-specific call. | Double |
| Shushed | A stitched-lips seal on your screen; grey ghost-notes around your avatar on others'. | A breathy "shhh". | Thud |
| **The Long Bell** (shared) | The Heart bell swings in the tower, and every phone darkens to the villain's colour. | Three tolls. | Heartbeat |
| Commitment reveal | Columns of Moon dice rise behind each avatar. | Rising strings. | Double |
| Moon roll | Silver dice crash onto a starfield; Full Moons flare, and Eclipses suck the light out of the frame. | A deep clatter; a reverse cymbal on an Eclipse. | Roll / Thud |
| Strike and Shard | Blows land smallest first and a crack spreads across the Heart. A Bell Shard spins off to the toll's top striker. | Hits rising in pitch; a glass ping. | Tick per hit |
| **Last Light** (shared) | In slow motion the bell shatters into light, and the striker's lantern blazes white on every phone. | The leitmotif at full orchestra. | Surge |
| Reckoning | Ambitions flip one by one; lanterns rise into the sky in order, the winner's highest. | A drum roll per reveal; a fanfare. | Double |

---

## 17. The Chronicle (end-of-night recap)

Generated from the game log with templates (no free text), and shareable as a scrolling page plus one summary image.
1. **Title**: "The Lantern Cup — Term of the [Villain]", with the date, the avatars and houses, the creature and the modifier.
2. **Final lanterns**: the standings, each player's breakdown (challenges, Corridors, finale, Ambition, Keeper), and the winner's familiar holding the Cup.
3. **Challenge headlines**, one per challenge, from the most dramatic logged event: "Sam slipped out of the pantry one snore before the golem woke." "A Parry from nowhere: Ava guarded high."
4. **Moments**: the biggest roll, the longest Surge chain, the worst Fizzle, the closest finish, the boldest Wager bluff, the heaviest hex.
5. **Named recipes**: "Mira's Mirrorshade", first brewed in Corridor 2.
6. **The creature's diary**: when it hatched and grew, who fed it, who kept it.
7. **The Long Bell**: the Heart toll by toll, the Shards, and who struck the Last Light.
8. **Ambitions**: each revealed as achieved or failed.
9. **Superlatives** (one per player, never mean): *Bravest Crash*, *Silver Tongue*, *Golem Whisperer*, *Lantern of Patience*, *The Unshushable* and others, chosen by log heuristics.
10. **The halfway snapshot**: the standings after challenge 4 of 7 (3 of 5, 2 of 3).
11. **Replay seed**: "Play this exact term again" uses the same setup with new dice.
