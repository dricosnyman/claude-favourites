# Mistlecroft: The Lantern Cup — Rulebook and Content Spec

Version 1.0, the lead designer's draft for the engine, the critic and the simulations.

Conventions used throughout:
- **N** = number of players (2–6). All divisions **round down** unless a rule says otherwise.
- **Wand die** = d6. **Moon die** = d12 (finale only). "Roll" always means the server's random number generator; shaking or tapping the phone is only theatre.
- **Priority order**: ascending Glow; ties are broken by seat order, starting from the **Lead seat**. The Lead seat starts with the host and moves one seat clockwise after every challenge.
- **Rival** = any other player. **Item** = an ingredient, a potion or a Spark.
- Every number in `CAPS_LIKE_THIS` is a tunable constant (listed in §15).

---

## 1. Overview

### The fantasy
You are first-year students at **Mistlecroft Academy**, a school of magic on a flat-topped mountain wrapped in a tablecloth of cloud. Tonight is the **Lantern Cup**: one school term squeezed into one evening. Every challenge you win pours **Glow** into your lantern. A dark power, chosen at random each game, is waking somewhere in the school. It grows stronger as the term goes on, and at the end of the night it attacks the Bell Tower in **the Long Bell**, the finale where every phone rolls at once. When the last bell has rung, the student with the brightest lantern wins the Cup.

### The evening's arc
1. **Arrival.** The Lantern Rite (your house), two starting spells, a secret Ambition, and the term reveal: the villain, the creature's egg, the modifier and the timetable of five challenges.
2. **The term.** Five challenges, all on one skeleton (secret choice, reveal together, roll, score). Each is followed by a **Corridor**: doors, private passages, brewing, study, trading, and feeding the growing creature.
3. **The Long Bell.** Everything converges here: gold spells become Moon dice, every spell can be cast once more, hoarded potions and Sparks are spent, the creature fights for its Keeper, and the Dusk you allowed decides the villain's strength. The hardest blow in the breaking toll lands the **Last Light**.
4. **The Reckoning and the Chronicle.** Ambitions are revealed one by one, the winner's lantern blazes, and a recap of the night is ready to share.

### Minute-by-minute timeline for 4 players
| Clock | What happens |
|---|---|
| 0:00–1:00 | Join with a room code or link. A 20-second cold open: the mountain, the lanterns, the villain's silhouette. |
| 1:00–3:30 | Lantern Rite (house), starting-spell draft (keep 2 of 3), Ambition (keep 1 of 2), term reveal, and a 30-second practice roll that teaches Sparks. |
| 3:30–8:00 | Challenge 1 (about 3:00), then Corridor 1 (about 1:30). |
| 8:00–12:30 | Challenge 2 and Corridor 2. |
| 12:30–17:00 | Challenge 3 and Corridor 3. The halfway point; the Chronicle snapshots the standings. |
| 17:00–21:30 | Challenge 4 and Corridor 4. |
| 21:30–26:00 | Challenge 5 and the **Last Corridor** (the final Workshop before the finale). |
| 26:00–31:30 | The Long Bell: a 30-second intro, then 3 tolls of about 1:30 each, then the Last Light. |
| 31:30–34:00 | The Reckoning: finale awards, Keeper's Pride, Ambitions revealed one by one, the winner. |
| 34:00–36:00 | The Chronicle. Then "Play again", which keeps the room and the players. |

Allowing for talk, laughter and the first-game tutorial cards, a real session at 4 players runs 38–48 minutes. Because play is mostly simultaneous, 6 players add only about 4 minutes.

---

## 2. Components and player state

### Dice
- **Wand die (d6)**, ivory with gold ink. A natural **6 Surges**: after all rerolls, every die whose final face is a 6 adds one bonus Wand die to that roll's total. A bonus die that shows 6 Surges again, up to `SURGE_CHAIN_MAX` = 2 bonus dice from any one original die. Bonus dice cannot be rerolled. A challenge that compares or counts faces rather than adding them says "no Surges".
- A natural **1 Fizzles**. It has no rules effect beyond the challenge's own text. With the optional *Forfeits* toggle on, a final Fizzle makes your phone show a silly table forfeit (see §16). Fizzles are always counted for the Chronicle.
- **Moon die (d12)**, midnight blue with silver ink, used only in the finale. Face 1 is the **Eclipse**: it deals 0, and if any of your committed Moon dice shows an Eclipse after rerolls, your damage for that toll is halved. Face 12 is the **Full Moon**: it deals 12 and Surges (adds a bonus Moon die, chain maximum 2). Faces 2–11 deal their number.
- **Shared dice** are rolled by the server for the table (the Pantry shelves, the Snore die, a villain's Strength). They are nobody's "own roll", so personal reroll spells cannot touch them unless a rule says so.

### Resources
| Resource | Visibility | Cap | Use |
|---|---|---|---|
| **Glow** | public | none, minimum 0 | Victory points. Fills your lantern. |
| **Sparks** | public count | `SPARK_CAP` = 5 | Pay 1 Spark to reroll one of your own dice (Wand or Moon) in a Tweak window. Some challenges use Sparks too. |
| **Lessons** | public count | 6 | Study: pay `STUDY_COST` = 2 Lessons to turn one of your spells to its gold side. |
| **Bond** | public | none | Your standing with the term's creature. The highest Bond is its **Keeper**. |
| **Ingredients** | count public, types hidden | satchel of `SATCHEL_CAP` = 6 | Brewing, feeding the creature, Cauldron Contest heat, Sulking Beast tests. |
| **Potions** | count public, names hidden | 3 | Single use. Can be gifted. |
| **Spells** | count and number gilded are public; names hidden until first cast | spellbook of `BOOK_CAP` = 4 | Cast one per challenge. Once you cast a spell, its name stays visible to everyone for the rest of the game. |
| **Passage uses** | public count | starts at `PASSAGE_USES` = 2 | Take your private secret passage in a Corridor. |
| **Ambition** | hidden until the Reckoning | 1 | Worth `AMBITION_GLOW` = 6 if achieved. |
| **Resolve** | public (finale only) | — | Your pool of Moon dice for the whole finale. |

Shared table state: **Dusk** (0–15, public; it sets the villain's finale strength), the creature's **Growth** and stage, the timetable, the current **Brightest** player(s), and villain tokens (Ash, Shushed).

Whenever a cap is exceeded, the player chooses what to discard. The bot default is to discard the lowest-value item: a duplicate ingredient first.

### Card types
- **Spell cards** (23 spells; 35-card deck: commons ×2, uncommons ×1, rares ×1). Each has a base side and a gold side.
- **Challenge cards** (12), **Villain cards** (5), **Creature cards** (6), **Term Modifier cards** (10), **Ambition cards** (14), **Door cards** (8 types), **Passage cards** (12), **Market Lot cards** (9) and **Recipe cards** (11).

### Each player's starting state
0 Glow, 1 Spark, 0 Lessons, 2 random ingredients, 2 spells (from the draft), 0 potions, 2 passage uses, 0 Bond, 1 house, 1 Ambition.

---

## 3. Setup and variability

All randomisation uses one seeded generator per game. The seed is stored, so any game can be replayed exactly.

1. **Villain**: 1 of 5.
2. **Creature**: 1 of 6. It starts as an egg (Growth 0).
3. **Term Modifier**: 1 of 10.
4. **Timetable**: 5 of the 12 challenges, in a random order, with these constraints. The challenges belong to three families: *Bluff & Read* {Duelling Circle, Gargoyle's Wager, Lanterns Out, Stargazer's Tug}, *Push Your Luck* {Spire Race, Pantry Raid, Cauldron Contest} and *Tactics* {Midnight Market, Hall of Mirrors, The Sulking Beast, The Warding, Rune Weaving}. A timetable has at least 1 and at most 2 challenges from each family. The whole timetable is shown at the start, so players can plan the evening.
5. **The Lantern Rite (house choice).** Each student steps up to the Founders' Stair, where four great lanterns hang unlit. Each phone privately shows **2 random houses of the 4**, each with its crest power. You secretly touch your wand to one lantern, and all phones reveal together as each lantern flares in its house colour around the chosen students. Houses may repeat.

| House | Colour and creature crest | Crest power (once per game) |
|---|---|---|
| **Emberwick** | ember-red, fox | *Kindle*: in a Tweak window, set one of your Wand dice to 6 (it Surges). |
| **Fernhollow** | moss-green, badger | *Rootcraft*: in a Workshop, brew any known potion using any 2 ingredients. |
| **Tidewell** | sea-blue, heron | *Undertow*: at a Reveal, after seeing all choices, change your own choice to another legal one (you have 8 seconds). |
| **Stormcrest** | storm-violet, owl | *Tailwind*: in a Corridor, after doors resolve, also take the *shared* reward of any one other door on display. |

6. **Starting spells**: each player is dealt 3 spells from the commons and uncommons and keeps 2. The third goes back into the deck, and the deck is shuffled.
7. **Ambitions**: each player is dealt 2 of the 14 Ambitions and secretly keeps 1. Duplicates between players are possible.
8. **Recipe book**: all 11 recipes are known to everyone.
9. **Per corridor, also random**: the door offers, the spells on the Library shelf, the ingredients in the Greenhouse, each player's private passage, and the Darkened door (the Gloam villain only).

**How many distinct games?** The family constraint allows 390 challenge sets, giving 46,800 ordered timetables. Multiplied by 5 villains, 10 modifiers and 6 creatures, that is **about 14 million term setups**, before spell drafts, Ambitions, door offers and passages. No two evenings play alike, and no single setup element can be "solved", because the villain, the creature and the modifier each change a different lever: Dusk, the Bond economy, and one rule.

---

## 4. The challenge skeleton

Every challenge is built from the same six steps. Multi-round challenges loop steps 2–5 once per round. A few challenges roll first and choose afterwards; their text says so.

| Step | Timer (default) | What happens | What each phone shows |
|---|---|---|---|
| **1. Briefing** | 12 s (skip when all tap Ready) | The challenge card, its two-sentence pitch and its scoring. The first time a group sees a challenge, a 15-second demo plays (its script is in §6). | The card art, the pitch, a "your useful spells" glow on matching spells in your book, and the current Brightest marked with the villain's sigil. |
| **2. Choose** | `T_CHOOSE` = 30 s (overrides listed per challenge) | Make your secret choice. You may attach **one PREPARED spell** and any number of PREPARED potions. Lock in. The step ends early when everyone has locked. | Your options as big cards, a tray to attach spells and potions, a timer ring, and the rivals' lock lights (they show who has locked, never what). |
| **3. Reveal** | 3 s | Every choice, plus any attached spells and potions, flips at the same moment on every phone. | The Circle: every player's portrait with their choice flipping face up. |
| **4. Roll** | 6 s | Everyone who must roll does so together. Auto-rolls at timeout. | Your dice, big and tumbling (shake or tap); rivals' dice small around the Circle. |
| **5. Tweak** | `T_TWEAK` = 10 s (ends early when all tap Done) | Secretly submit: Spark rerolls (1 Spark per die), **one QUICK spell** (only if you cast no PREPARED spell this challenge) and any QUICK potions. The window runs even for players who have nothing to do, so it never leaks information. | Your dice with a Spark button under each, plus your QUICK spells and potions. |
| **6. Score** | 4 s | Effects resolve in a fixed order (below), scores update, and at the end of the challenge Glow flies into the lanterns. | The scoreboard animates, then the lantern fill. |

**One spell per challenge.** Across all rounds of a challenge, you may cast one spell in total (PREPARED or QUICK). CORRIDOR spells are separate (see §5). Potions are unlimited, but each is used up. In a multi-round challenge, a spell or potion affects only the round in which it is used, unless its text says "this challenge" or depends on your final placement.

**Order of resolution in the Score step.** This order is deterministic:
1. Rerolls (Spark rerolls, then rerolls from spells and potions; a die is rerolled at most once per source).
2. Set-face effects (Moonlatch, *Kindle*).
3. Dice swaps (Swapwhistle).
4. Surges (bonus dice are rolled now).
5. Bonuses to your own totals (Brightspur, Brightflask, creature bonuses).
6. Hexes against rivals, applied in Priority order of the casters. A hex is a negative effect that one player causes to another. A hex aimed at a player protected by Glimmerward or Shroud fails at this point.
7. Challenge-specific resolution, then scoring.

**The no-roll rule.** In a challenge or round in which you make no personal roll, "+N to a roll total" means "+N to your challenge score", and "−N to a rival's roll total" means "−N to their challenge score (minimum 0)". Where a challenge needs a different translation, it says so under *Spell notes*.

### Standard Awards (Glow by final placement)
Every challenge produces a **challenge score** for each player. Players are ranked by it, and Glow is awarded from this table:

| N | 1st | 2nd | 3rd | 4th | 5th | 6th |
|---|---|---|---|---|---|---|
| 2 | 6 | 2 | | | | |
| 3 | 7 | 4 | 1 | | | |
| 4 | 7 | 5 | 3 | 1 | | |
| 5 | 7 | 5 | 4 | 2 | 1 | |
| 6 | 7 | 6 | 4 | 3 | 2 | 1 |

- **Ties**: tied players share the positions they occupy. Each gets the average of those positions' awards, **rounded up**. Their *placement* is the best position of the tie group.
- **Halves**: the *top half* is placement ≤ ⌈N/2⌉; the *bottom half* is placement > ⌈N/2⌉ (N=2: 2nd; N=3: 3rd; N=4: 3rd–4th; N=5: 4th–5th; N=6: 4th–6th).
- **Consolation**: every bottom-half player gains 1 Spark. Every player whose tie group includes the last position also gains 1 Lesson.
- **Bounty**: every player who places strictly above at least one **Brightest** player gains `BOUNTY` = +1 Glow (at most +1 per challenge).
- **Defiance**: a Brightest player who places 1st (ties included) gains 1 Spark.
- **Brightest**: at the start of each challenge, the player(s) with the most Glow, if at least one player has less. There is no Brightest in challenge 1.

### Timers, absent players and the bot policy
- Timers are long enough to think and short enough to keep the pace. The host can set the pace to *Relaxed* (+50%) or *Brisk* (−25%).
- **Timeout**: an unlocked player gets the challenge's listed **Default** choice, with no spells, potions or Sparks spent.
- **Disconnects**: after one missed timer, a **Ghost** takes over the seat. It plays the *Cautious* bot policy (§15). It never casts hexes and never trades. When the player rejoins, they take the seat back at the next step. Their state lives on the server, so a refresh, a sleeping phone or a lost connection costs nothing.
- **Lag fairness**: every lock is time-stamped by the server, and a 400 ms grace window applies to the timer. Nothing rewards speed: no rule depends on who locked first.
- **Host hand-over**: if the host leaves, the next seat becomes host. The host has no secret powers, only pause, pace and kick.

### What the shared Hall view shows (on every phone and on an optional TV)
The top strip of every phone always shows the lanterns (Glow), Dusk as a creeping vignette with a number, the creature and its stage, the timetable with the current challenge lit, and the Brightest marker. Swipe down to open the full **Hall**: everyone's public state, cast spells, the Bond track and the log. Any extra device can open the Hall as a TV spectator screen.

---

## 5. Between challenges: the Corridor

After every challenge (5 Corridors per game; the 5th is the **Last Corridor**) the school's corridors shift. The Corridor has two steps and is fully simultaneous. Its target length is 75 seconds.

### Step A: Doors (20 s to choose, 4 s reveal)
The Hall shows **Doors** face up with their offers. The **Library** is always present. Add `DOORS_EXTRA` random other door types, all different: 2 at N = 3–4, 3 at N = 5–6 and 1 at N = 2.

Each phone also privately shows **one secret Passage**, drawn at random for that player each Corridor (the Passages shift). Choose one door, or your Passage if you have a use left. On reveal, everyone sees who went through which door. Passage-takers show as "slipped away", without saying where.

- **Alone at a door**: take its *lone* reward.
- **Sharing a door** ("bumped heads"): everyone there takes its *shared* reward. Where items are picked one by one, they pick in Priority order (trailing players first).

| Door | Lone reward | Shared reward |
|---|---|---|
| **Library** (always) | The shelf shows 3 spells: take 2. | In Priority order, each takes 1 from the shelf. Anyone left without a spell gains 1 Lesson. |
| **Greenhouse** | The 4 ingredients shown. | In Priority order, each takes 1 of the 4. Anyone left without one gains 1 Spark. |
| **Study Hall** | 2 Lessons | 1 Lesson each |
| **Spark Well** | 3 Sparks | 1 Spark each |
| **Trophy Hall** | 4 Glow | 1 Glow each |
| **Menagerie** | +3 Bond and Growth +2 | +1 Bond each and Growth +1 in total |
| **Apothecary** | The potion shown plus 1 ingredient | Roll-off for the potion (each rolls a Wand die; highest wins; tied players reroll). The others take 1 ingredient. |
| **Bell Rope** | Dusk −2 and 2 Glow | Dusk −1 in total and 1 Glow each |

If a spell would exceed BOOK_CAP, you may discard a spell from your book to make room, or decline the new one. A gold spell you discard goes back to the deck on its base side.

**Passages** (pool of 12; lone, private and never shared):
1. *Whispering Stacks*: look at 4 spells from the deck and keep 1.
2. *Root Cellar*: gain 3 ingredients of your choice.
3. *Forgotten Classroom*: gain 2 Lessons, then you may Study at once.
4. *Moonlit Balcony*: gain 2 Sparks and 1 Glow.
5. *Abandoned Lab*: gain 1 random potion.
6. *Feeding Nook*: +3 Bond and Growth +1.
7. *Founder's Portrait*: your house crest power becomes usable again (maximum one stored use).
8. *Eavesdropping Vent*: see every rival's spellbook and potions, and gain 1 Spark.
9. *Trophy Crawlspace*: gain 3 Glow.
10. *Lost Satchel*: take 1 random ingredient from each rival who has at least 2.
11. *Bell Loft*: Dusk −2 and gain 1 Glow.
12. *Painted Door*: go through any one door on display as if you were alone there, even if others are there too. They still share it among themselves and do not count you.

### Step B: Workshop (`T_WORKSHOP` = 30 s, ends early when all tap Ready)
Everything here is simultaneous and resolves instantly:
- **Brew**: discard a recipe's ingredients and take the potion (maximum 3 potions held).
- **Study**: pay 2 Lessons to turn a spell gold.
- **Feed the creature**: give any number of ingredients. Each gives +1 Bond and +1 Growth; the creature's **favourite** gives +2 Bond and +2 Growth.
- **Cast CORRIDOR spells**: each of your CORRIDOR spells once per Corridor.
- **Gift**: send up to 2 items in total per Workshop to rivals. You **cannot gift to a Brightest player**, so a player who is out of the race cannot crown the leader.
- **Trade**: propose an offer to one rival (items for items, up to 3 items a side). They accept or decline before the timer ends. Offers expire with the Workshop, and a Shushed player can neither propose nor accept. Trades with a Brightest player are allowed, because both sides must agree.
- **Use Workshop potions** (Glowdrop, Sagebrew, Bloomtonic, Luckroot Tea).

### Then
1. The villain's corridor effect, if any (Moth Queen, Gloam).
2. Creature stage and Keeper are re-evaluated **immediately** whenever Growth or Bond changes, at any point in the game. The Keeper is the player with strictly the most Bond. On a tie, the current Keeper stays; if there is no Keeper yet, nobody becomes Keeper until someone leads alone.
3. The Brightest is recalculated, the Lead seat moves on, and the next challenge's Briefing begins.

**Corridor defaults** (timeout or Ghost): the door is the Library. In the Workshop, a Ghost brews any recipe it can (preferring Glowdrop), Studies if it can, and otherwise does nothing.

In the **Last Corridor**, the doors and Workshop run as normal, and then the finale begins.

---

## 6. The challenge pool (12 challenges; 5 per game)

Unless a challenge says otherwise, its challenge score is converted to Glow by the Standard Awards (§4), and consolation, Bounty and Defiance apply. "Tie-break" means a rule inside the challenge that splits tied challenge scores before Standard Awards are shared.

### 6.1 Duelling Circle — *Bluff & Read*, about 2:30
**Pitch.** Over three volleys, secretly pick a Form (Flare, Ward or Trick) and a rival to aim it at, and each Form can be used only once. Flare beats Trick, Trick beats Ward and Ward beats Flare: win to roll for points, but lose and your target scores a Parry.

**Rules.** Each player owns the three Forms, each usable once. There are 3 volleys. In each volley, choose (`T_CHOOSE` = 25 s) one unused Form and one target rival. At N = 2 the target is automatic.

**Resolution (for each attacker A against target B).**
- A's Form beats B's Form: a **Hit**. A rolls 2 Wand dice and adds the total to A's score.
- Same Form: a **Clash**. A rolls 1 Wand die and adds it.
- B's Form beats A's: a **Parry**. B gains +3 score (this is not a roll). B scores a Parry against every attacker whose Form B's Form beats, even when B was aiming elsewhere.

Forms already used are public, so in volley 3 everyone's Form is known and only targets are secret. Rolls in a volley happen together; the Tweak window follows.

**Scaling.** The same rules apply at every N. More players means more incoming attacks, so Parries matter more.

**Tie-break.** None; Standard Awards are shared.

**Default.** A random unused Form; the target is the rival with the highest challenge score so far (ties: the next such rival in seat order).

**Spell notes.** Bonus and hex spells modify Hit and Clash roll totals (minimum 0). Parries are not rolls. *Shroud*: any attack aimed at you misses and scores nothing for either side. *Kindlewink* shows the watched rival's Form and target. *Turnabout* locks two Form-and-target pairs.

**Demo.** Three chibi students hold up hand-sign cards. Flare beats Trick, so a golden Hit and two dice tumble. A third student had Ward up against an incoming Flare: "PARRY +3!" Caption: "Each Form only once. Who will you aim at?"

### 6.2 Spire Race — *Push Your Luck*, about 2:30
**Pitch.** Race brooms around the school's spires for three laps, secretly choosing each lap whether to Glide, Dive or Slipstream. Diving rolls more dice but every 1 drags you backwards, and Slipstreaming rides the wake of the fastest flyer.

**Rules.** 3 laps. In each lap, choose one:
- **GLIDE**: roll 2 Wand dice. Move = total.
- **DIVE**: roll 3 Wand dice. Move = total, but every die showing 1 (Surge dice included) counts **−3**. A lap's move is at least 0.
- **SLIPSTREAM**: roll 1 Wand die. Move = the die plus half (rounded down) of the single highest move this lap by a rival who did not Slipstream. If every player Slipstreams, it is the die alone.

**Resolution.** Glide and Dive moves resolve fully (including Tweaks), then Slipstream moves are calculated.

**Score.** Total distance after 3 laps. **Fastest Lap**: the single highest lap move of the race, if it belongs to one player only, earns that player 1 Spark.

**Tie-break.** The higher lap-3 move.

**Scaling.** Identical at every N.

**Default.** GLIDE.

**Spell notes.** *Steadfast* makes Dive's 1s count 4. Bonuses and hexes apply to the lap move. A hex on a Glider or Diver also lowers what Slipstreamers draft from them.

**Demo.** Brooms whip around a spire. One rider Dives and rolls 6-5-1: "1 drags you back: 6+5−3 = 8." Another Slipstreams: "Your die plus half the leader's move." Caption: "Safe, bold, or sneaky?"

### 6.3 Pantry Raid — *Push Your Luck*, about 2:30
**Pitch.** Sneak into the kitchens and split each shelf of treats with whoever is still inside, while the cook-golem's snores build towards waking. Each round, secretly Stay or Slip out with your bag; anyone inside when it wakes drops everything.

**Rules.** Snore starts at 0. Everyone starts inside with an empty bag. Rounds:
1. **Choose** (players still inside; `T_CHOOSE` = 15 s): STAY or SLIP. In round 1 everyone automatically stays.
2. **Reveal.** Each Slipper banks their bag into their score. Slippers split the **Floor** pile equally (remainder stays on the floor) and each gains 1 random ingredient. Slippers are out for the rest of the raid.
3. **Roll** (if anyone is still inside): 3 shared dice, two gold **Shelf** dice and one grey **Snore** die.
4. **Tweak**: any player still inside may pay 1 Spark to **Hush**. If at least one player Hushes, the Snore die is rerolled once, and every Husher pays.
5. **Resolve.** Snore += the Snore die. If Snore ≥ `SNORE_WAKE` = 12, the golem **wakes**: everyone inside loses their bag and the raid ends. Otherwise, crumbs = the Shelf dice total (Shelf dice Surge) and are split equally among the players inside, into their bags. The remainder goes to the Floor.

The raid also ends when nobody is left inside, or after round 8, when everyone inside banks automatically.

**Score.** Banked crumbs.

**Tie-break.** The player who slipped out later.

**Scaling.** Identical at every N. More players means thinner shares and fatter Floors.

**Default.** STAY if Snore ≤ 5, otherwise SLIP.

**Spell notes.** There are no personal rolls, so the no-roll rule applies to your **bag** while you are inside and to your score once you are out. *Flitterbang* or *Steadyhand* may reroll one Shelf die (affecting everyone inside), or the Snore die once per round. *Moonlatch* may set the Snore die. Changes to shared dice apply in Priority order.

**Demo.** A torch-lit pantry and a snoring stone golem with a Snore meter at 9/12. Two raiders tiptoe out with sacks; one stays and grabs a shelf of 11 crumbs, alone. Caption: "Stay for more, or slip out before it wakes?"

### 6.4 Gargoyle's Wager — *Bluff & Read*, about 2:30
**Pitch.** Everyone rolls three dice in secret, then the table chats, bluffs and lies before each player secretly guesses how many **Stars** (fives and sixes) are showing across every hand. Closest guesses score; the gargoyles adore a convincing liar.

**Rules (rolls first).**
1. **Roll**: each player rolls 3 Wand dice, seen only on their own phone. No Surges.
2. **Tweak**: private Spark rerolls and QUICK effects.
3. **Talk** (`T_TALK` = 45 s): open table talk. Claims may be lies. Shushed players may send only their emoji Whispers.
4. **Choose** (20 s): guess G, the total number of Stars among all dice (0 to 3N).
5. **Reveal**: all dice and guesses flip together.

**Score.** |G − actual| = 0: 10; 1: 6; 2: 3; 3 or more: 0.

**Tie-break.** None.

**Scaling.** Expected Stars = N. Identical rules at every N.

**Default.** Your own Stars + (N − 1).

**Spell notes.** *Kindlewink* and *Owlsight* (PREPARED, cast during the Choose step) reveal the watched rivals' dice to you instead of their guess. Bonus spells use the no-roll rule (+N score). *Moonlatch* sets one of your dice before the Talk. *Swapwhistle* swaps one of your dice with a random hidden die of a rival; both of you see the result.

**Demo.** Four gargoyles, each hiding three dice under a wing. A speech bubble: "I've got NO stars, honestly." Guesses flip: 3, 4, 6, 4. Dice revealed: 4 Stars. "Exact! +10." Caption: "Count the stars. Trust nobody."

### 6.5 Midnight Market — *Tactics*, about 2:00
**Pitch.** A travelling night market sets out its Lots, and everyone secretly splits 10 Moonbeams between them. The highest bid on each Lot wins it, but the challenge is ranked by the Moonbeams you **keep**.

**Rules.** Draw Lots from the Lot deck: max(2, min(N − 1, 4)) Lots. Each player has 10 Moonbeams (this challenge only).
- **Choose** (`T_CHOOSE` = 40 s): bid whole Moonbeams on any Lots (total ≤ 10). A bid of 0 is no bid.
- **Reveal.** For each Lot, the highest bidder wins it and pays their bid. Losing bids are returned. Tied highest bids go to a **roll-off**: each rolls a Wand die (Sparks may reroll it), the highest wins, and ties reroll. A Lot with no bids is discarded.

**Score.** Moonbeams kept, which is 10 minus the bids paid on Lots you won.

**Lot deck (9).** *Gilded Tome* (look at 3 spells, take 1 on its gold side); *Potion Crate* (2 random potions); *Spark Jar* (3 Sparks); *Herb Bundle* (4 ingredients of your choice); *Tutor's Hour* (3 Lessons); *Creature Treats* (+4 Bond, Growth +2); *Lantern Oil* (4 Glow); *Night Key* (+1 Passage use and 1 Spark); *Sealed Crate* (roll 2 Wand dice when you win it: 2–5 two random ingredients, 6–8 one random potion, 9–11 a random spell on its gold side, 12 six Glow).

**Tie-break.** None. If everyone bids nothing, all tie and share the awards.

**Default.** No bids.

**Spell notes.** Bonus spells add +N kept Moonbeams for scoring only. Hexes subtract from a rival's kept score (minimum 0). Reroll spells work on roll-offs. *Kindlewink* shows one rival's full bid sheet.

**Demo.** Lanterns sway over three stalls: a gold tome, a jar of sparks, a crate. Bids flip: 3, 0, 5, 2. The 5 wins the tome. "You kept 10 Moonbeams: first place!" Caption: "Win the shiny things, or keep your coin?"

### 6.6 Hall of Mirrors — *Tactics*, about 2:30
**Pitch.** Enchanted mirrors each promise a prize worth more dice the deeper you go, and everyone secretly steps up to one. Stand alone and you roll for the whole prize; share a mirror and only the best roller there scores.

**Rules.** M = min(max(N, 3), 5) mirrors, numbered 1 to M. Mirror k rolls k Wand dice. Mirror 1, the *Honest Mirror*, also gives 1 Lesson to everyone standing at it. Mirror 2, the *Laughing Mirror*, also gives 1 Spark to everyone there. There are 3 rounds. Each round, choose a mirror (20 s), reveal, roll and tweak.
- **Alone**: score your total.
- **Shared**: everyone at the mirror rolls its dice. Only the highest total scores it. If the highest totals tie, each tied player scores half their total, rounded up.

**Score.** The sum over 3 rounds.

**Tie-break.** None.

**Default.** A random mirror.

**Spell notes.** Normal. *Kindlewink* shows one rival's mirror. *Shroud* does not stop players from sharing your mirror.

**Demo.** Four tall mirrors glow with 1, 2, 3 and 4 dice. Two students crowd the 4-dice mirror, roll 15 against 12, and only the 15 scores. A third stands alone at mirror 3 and scores 11. Caption: "Go deep, or go alone?"

### 6.7 The Sulking Beast — *Tactics*, about 2:30
**Pitch.** The term's creature is sulking and craves one of the six ingredients. Each round, either lock in a guess for big points or Sniff around for more private clues, but every round you wait is worth less.

**Rules.** The **Craving** is drawn secretly (1 of 6 ingredients). Each player privately learns one ingredient that is *not* the Craving (random; players may learn the same one). There are up to 3 rounds:
1. **Choose** (25 s): GUESS (name one ingredient) or SNIFF. As a free extra action, you may also **Test**: discard 1 ingredient from your satchel to learn privately whether it is the Craving (once per round). In round 3, only GUESS is allowed.
2. **Reveal**: everyone sees *who* guessed, never *what*.
3. **Roll**: each Sniffer rolls 1 Wand die. On 1–3 they learn 1 new non-Craving, on 4–5 they learn 2, and on 6 they learn 2 and gain 1 Spark. Clues are drawn at random from the non-Cravings that player does not yet know. If none remain, they learn the Craving.

Guessers are out of later rounds. Open table talk is allowed throughout: share clues, trade them or lie about them.

**Score** (after round 3, the Craving is revealed): a correct guess scores 10 in round 1, 7 in round 2 and 4 in round 3. A wrong guess scores 0. Every correct guesser also gains +2 Bond and Growth +1.

**Tie-break.** None.

**Scaling.** Identical at every N.

**Default.** SNIFF. In round 3, a random ingredient among those you have not eliminated.

**Spell notes.** The no-roll rule applies only if your guess is correct (bonuses add to a correct score; hexes subtract from a rival's score). *Kindlewink* reveals one rival's clue list. Reroll spells may reroll your Sniff die.

**Demo.** A sulky creature with its back turned; six ingredient icons, two crossed out on your phone. One student slams down "Moonmoss!" early. Another sniffs and rolls a 5: two more crossed out. Reveal: Moonmoss. "+10, and it purrs." Caption: "Guess now for more, or wait to be sure?"

### 6.8 Stargazer's Tug — *Bluff & Read*, about 2:30
**Pitch.** Everyone secretly bets on whether tonight's star count will land Low, Middle or High, then all roll two dice into the shared sky. Over two rounds of nudges, you each pull the sky towards your band without giving your band away.

**Rules.** Centre C = 7N. **LOW** wins if the Sky is at most C − 2; **MIDDLE** if it is between C − 1 and C + 1; **HIGH** if it is at least C + 2.
1. **Choose** (20 s): a band. It stays hidden until the end.
2. **Roll**: everyone rolls 2 Wand dice in public. No Surges. Sky = the sum of all dice.
3. **Nudge rounds** (×2, 20 s each): secretly choose 1 free nudge (move one of your own dice up or down by 1, staying within 1–6) or pass. You may buy up to 2 extra nudges for 1 Spark each. All nudges reveal together and the Sky updates. Then round 2 follows.

**Score.** A correct LOW or HIGH scores 6. A correct MIDDLE scores 9. A wrong band scores 0.

**Tie-break.** The fewer Sparks spent in this challenge.

**Scaling.** The band edges scale with C. At N = 4, MIDDLE hits about 25% of the time unnudged, and LOW and HIGH about 37% each.

**Default.** MIDDLE, with no nudges.

**Spell notes.** Spells are cast in a nudge round's Choose step and resolve at its reveal. Any "+N" or "−N" effect, whether a bonus or a hex, becomes "nudge the Sky by up to N in total, on any dice, yours or rivals'." *Flitterbang* rerolls your dice; *Moonlatch* sets one of yours. *Glimmerward* and *Shroud* stop rivals from nudging *your* dice.

**Demo.** A dome of stars over 8 dice totalling 27. Arrows flick dice up and down: 27 → 29 → 30. "HIGH wins at 30!" Caption: "Pull the sky your way. Don't let them guess which way."

### 6.9 Cauldron Contest — *Push Your Luck*, about 2:30
**Pitch.** Stir your cauldron towards a Perfect 20 without boiling over: each round, secretly Stir for a random die, Add an ingredient for its exact heat, or Settle. The highest brew at or under 20 wins.

**Rules.** Each player's starting heat = 2 Wand dice, rolled publicly. No Surges in this challenge. Ingredient heat values: Dewcap 1, Moonmoss 2, Frostfern 3, Starsalt 4, Emberroot 5, Stormseed 6. There are up to 4 rounds:
1. **Choose** (15 s): STIR (+1 Wand die), ADD (discard one ingredient and add its heat) or SETTLE (you are locked for the rest of the challenge).
2. **Reveal**: everyone's choice, including the ingredient added.
3. **Roll**: the Stirrers roll. Then Tweak.
4. Heat over 20 means **Boiled Over**: score 0 and out.

The contest ends after round 4, or when everyone has Settled or Boiled.

**Score.** Final heat if it is 20 or less. A **Perfect 20** also gains 1 random potion.

**Tie-break.** Fewer rounds of action (Settling earlier wins a tie).

**Scaling.** Identical at every N.

**Default.** STIR if heat ≤ 14, otherwise SETTLE.

**Spell notes.** A bonus spell lets you change your heat by up to N in either direction. A hex *adds* up to N heat to a rival, but only to a rival who Stirred or Added this round. *Glimmerward* and *Shroud* protect you as usual.

**Demo.** Four bubbling cauldrons: 17, 12, 19, 15. The 12 adds Emberroot: 17. The 17 stirs and rolls a 4: "BOILED!" Green smoke and a kazoo. Caption: "Push to 20, but never past it."

### 6.10 Lanterns Out — *Bluff & Read*, about 2:30
**Pitch.** The lanterns go out: roll two dice in secret, then hide in one alcove and search another, splitting your dice between Stealth and Sight. Catch rivals whose Stealth is lower than your Sight, and stay unseen for points.

**Rules (rolls first).** A = min(N + 1, 6) alcoves. There are 3 rounds:
1. **Roll**: 2 Wand dice, private. No Surges.
2. **Tweak**: private Spark rerolls and QUICK effects.
3. **Choose** (25 s): a Hide alcove, a Search alcove (it may be your own), and which die is **Sight** and which is **Stealth**.
4. **Reveal**: everything flips.

**Resolution.** For every searcher S and every rival H hiding in S's Search alcove: if S's Sight > H's Stealth, H is **Caught** and S scores +3. Equal values let H slip by. A hider whom nobody catches scores +2 (**Unseen**). A caught hider scores 0 for hiding that round.

**Tie-break.** The most catches.

**Scaling.** A = N + 1, capped at 6. At N = 2 there are 3 alcoves.

**Default.** A random Hide alcove, a random different Search alcove, and the higher die to Sight.

**Spell notes.** A bonus spell adds +N to one of your dice values (it may exceed 6). A hex gives −N to one rival die (minimum 0). Both are applied in the Tweak window, so the target sees the change before assigning. *Shroud*: you cannot be caught. *Kindlewink* shows one rival's alcoves and dice assignment.

**Demo.** Dark corridors and five glowing archways. Your dice: 6 and 2. You put Sight 6 into alcove 3 and hide with Stealth 2 in alcove 5. Reveal: you catch a hider with Stealth 4 (+3), and nobody searched alcove 5 (+2). Caption: "Split your dice: see or be unseen."

### 6.11 The Warding — *Tactics*, about 2:00
**Pitch.** Tonight's villain batters the school's wards twice, and everyone secretly pours Light into the barrier. If it holds, everyone who chipped in is rewarded and the Dusk recedes, but Light you keep is worth points, so the stingy are tempted to let others pay.

**Rules.** Each player has 6 Light for this challenge. There are 2 waves:
1. **Choose** (20 s): commit 0–4 Light (no more than you have left).
2. **Reveal** the commitments.
3. **Roll**: the villain's **Strength** = the sum of N shared Wand dice. No Surges; no rerolls.
4. **Tweak**: each player may spend Sparks; each adds +2 Light to their commitment, and this Light is not taken from the 6.
5. **Resolve.** Ward = the sum of all commitments. If Ward ≥ Strength, the ward **holds**: Dusk −1, and each player who committed at least 1 Light scores +3. Otherwise it **breaks**: Dusk +1. Either way, the wave's top committer(s), with at least 1 Light, score +2 (*Valiant*).

**Score.** Wave points, plus 1 per unspent Light at the end.

**Tie-break.** The higher total commitment.

**Scaling.** Strength uses N dice, so the expected Strength (3.5N) keeps pace with the expected Light.

**Default.** Commit 2 each wave.

**Spell notes.** A bonus spell adds +N Light to your commitment. A hex removes N of a rival's committed Light (minimum 0), and this can break the ward. *Glimmerward* and *Shroud* protect your commitment.

**Demo.** A shimmering dome; four students pour beams in: 3, 0, 4, 2. The villain's dice roll 11 and the dome holds at 9 + 2 Spark-light. "+3 to everyone who helped. The one who gave 0 keeps their Light." Caption: "Give, or let the others give?"

### 6.12 Rune Weaving — *Tactics*, about 2:30
**Pitch.** Glowing runes tumble onto the loom and everyone secretly claims one, but two claims on the same rune mean a roll-off. Weave four runes into pairs, sets and runs for points.

**Rules.** There are 4 rounds:
1. **Roll** N + 1 shared Wand dice: these are the runes on offer (faces 1–6). No Surges.
2. **Choose** (15 s): claim one rune.
3. **Reveal.** An uncontested claim takes the rune. A contested rune goes to a roll-off: each claimant rolls a Wand die, the highest wins, ties reroll, and Sparks may reroll. The losers get nothing this round, plus 1 Spark.

**Score.** The sum of your rune faces, plus your single best pattern: Pair +3, Two Pair +7, Run of 3 +6, Three of a Kind +9, Run of 4 +12, Four of a Kind +15.

**Tie-break.** The higher best pattern.

**Default.** Claim the highest uncontested-looking rune (the highest face; ties broken by leftmost).

**Spell notes.** Your claimed runes count as your dice: *Flitterbang* rerolls one, *Moonlatch* sets one, and *Swapwhistle* swaps one with a rival's. Bonus spells add to a roll-off or to your score. Hexes reduce a rival's roll-off or score. QUICK effects can be used in any round's Tweak window, which opens after the roll-offs, or after the Reveal when there are none.

**Demo.** Five runes glow: 2, 4, 4, 5, 6. Two students claim the 6 and roll off; the other picks a 4. Fast-forward: a weave of 3-4-5-6 (Run of 4, +12). Caption: "Claim what others won't, and weave a pattern."

---

## 7. Spells (23)

**Timings.** **PREPARED (P)**: attach to your secret choice; it is revealed with it. **QUICK (Q)**: cast in a Tweak window. **CORRIDOR (C)**: cast in a Workshop, each once per Corridor, and not counted against the one-spell-per-challenge limit.

**Gilding.** Study (2 Lessons, in a Workshop) flips a spell to its gold side permanently. Each gold spell in your book at the start of the finale adds +1 Resolve (maximum +3).

**Finale translation.** In the Long Bell, every spell in your book may be cast **once** (P with your commitment, Q in the Tweak window, C during any Choose step). "Roll total" means your toll damage. "Place 1st" means dealing the most damage this toll, and "bottom half" means the bottom half of damage this toll. "Your choice" means your commitment.

**Kindlewink timing (also used by Owlsight).** Lock a provisional choice as normal. When the Choose step ends, you see the watched rival's locked choice and have 8 s to change yours. If two watchers watch each other, both see the other's provisional choice and both may change. The watched player cannot change.

**Draft rarity.** The 35-card deck holds **Common** spells ×2, **Uncommon** ×1 and **Rare** ×1. Starting drafts use Commons and Uncommons only.

| # | Spell | Rarity | Timing | Base effect | Gold side |
|---|---|---|---|---|---|
| 1 | **Flitterbang** | Common | Q | Reroll up to 2 of your dice from one roll. | Reroll any number of them. |
| 2 | **Brightspur** | Common | Q | +2 to one of your roll totals. | +4. |
| 3 | **Tanglevine** | Common | Q, hex | −3 to one rival's roll total (minimum 0). | −5, and that rival's dice cannot Surge this roll (applied before Surges). |
| 4 | **Glimmerward** | Common | P | Hexes against you this challenge fail; gain 1 Spark per failed hex. | Each failed hex also rebounds on its caster. |
| 5 | **Kindlewink** | Common | P | Watch one rival (see Kindlewink timing above). | Watch two rivals. |
| 6 | **Sparkwell** | Common | C | Gain 1 Spark. | Gain 2 Sparks. |
| 7 | **Greenthumb** | Common | C | Gain 1 random ingredient. | Gain 2 ingredients of your choice. |
| 8 | **Quickstudy** | Common | C | Gain 1 Lesson. | Gain 1 Lesson and 1 Spark. |
| 9 | **Hearthbond** | Common | C | +2 Bond. | +3 Bond and Growth +1. |
| 10 | **Lowlight** | Common | P | If your placement is in the bottom half, gain 3 Glow. | 4 Glow and 1 Spark. |
| 11 | **Steadfast** | Common | Q | In one roll, your 1s count as 4 (Dive 1s included; in the finale, Eclipses count 4 and do not halve). | 1s and 2s count as 5. |
| 12 | **Dawnflare** | Common | C | Dusk −1 and gain 1 Spark. | Dusk −2 and gain 1 Spark. |
| 13 | **Starlure** | Uncommon | P | If you place 1st (ties included), gain 3 Glow; otherwise gain 1 Spark. | 5 Glow, or otherwise 2 Sparks. |
| 14 | **Turnabout** | Uncommon | P | Lock two choices. Both are revealed; you then pick which one counts (8 s). | Also +1 to your next roll total this challenge. |
| 15 | **Shroud** | Uncommon | P | Rivals' choices aimed at you miss (Duel attacks, Lanterns catches, Tug nudges on your dice), and their hexes on you fail. | Also gain 1 Spark. |
| 16 | **Pilfer** | Uncommon | C | Take 1 random ingredient from a rival. Each rival can be Pilfered at most once per Corridor (the first caster in Priority order). | Take 2 random ingredients or 1 random potion. |
| 17 | **Wellspring** | Uncommon | P | Gain 2 Sparks; you may go over the cap until this challenge ends. | Gain 3 Sparks. |
| 18 | **Gloamward** | Uncommon | P | The villain's evening rule ignores you until the end of the next Corridor, and you cannot be Shushed. Finale: the villain's finale rule ignores you for one toll. | Also gain 1 Spark. Finale: the whole finale. |
| 19 | **Starfall** | Uncommon | Q | Roll 1 extra die of the same type and add it to one of your roll totals (it can Surge). | Roll 2 extra dice. |
| 20 | **Moonlatch** | Rare | Q | Set one of your dice to any face (a Wand 6 or a Moon 12 Surges). | Set two dice. |
| 21 | **Thunderclap** | Rare | Q, hex | Every rival gets −1 to their roll total (or score, under the no-roll rule) this round. | −2. |
| 22 | **Swapwhistle** | Rare | Q | Swap one of your dice with one of a rival's dice of the same type from this roll. | Two swaps. |
| 23 | **Doublecast** | Rare | P | You may cast 1 extra spell this challenge. Finale: +1 Resolve while it is in your book (no cast needed). | 2 extra spells. Finale: +2 Resolve. |

Design intent: the four timings make spellbooks into styles. CORRIDOR spells build an engine, PREPARED spells are about reading the table, and QUICK spells fix luck. Hexes are capped by the one-spell rule, and Glimmerward makes hexing a gamble.

---

## 8. Ingredients and potions

**Ingredients (6)**, each with a heat value used by the Cauldron Contest: **Dewcap** 1, **Moonmoss** 2, **Frostfern** 3, **Starsalt** 4, **Emberroot** 5, **Stormseed** 6. Supply is unlimited; each random draw is uniform across the 6.

**Ways to gain them**: starting kit (2), the Greenhouse door, the Apothecary (shared), Pantry Raid (1 per Slipper), the Root Cellar and Lost Satchel passages, Greenthumb, Pilfer, the Herb Bundle and Sealed Crate lots, gifts, trades, and the Puddlewisp creature.

**Brewing** happens only in a Workshop: discard the exact ingredients and gain the potion, holding at most 3 potions. The first player to brew each recipe in a game gets it named after them in the Chronicle ("Mara's Mirrorshade").

**Using potions.** A potion is used at its listed timing and discarded. Any number of potions may be used per challenge. Potions are hidden until used.

| Potion | Recipe | Timing | Effect | In the finale |
|---|---|---|---|---|
| **Steadyhand Draught** | Dewcap + Frostfern | Q | Reroll any number of your dice from one roll. | The same, with Moon dice. |
| **Brightflask** | Starsalt + Emberroot | Q | +4 to one roll total. | +4 toll damage. |
| **Luckroot Tea** | Dewcap + Moonmoss | Workshop or any Choose | Gain 2 Sparks. | The same. |
| **Glowdrop** | Starsalt + Starsalt | Workshop | Gain 3 Glow. | Gain 3 Glow (Choose step). |
| **Owlsight Draught** | Moonmoss + Frostfern + Starsalt | P | Kindlewink on every rival. | See all commitments before finalising yours. |
| **Mirrorshade** | Moonmoss + Moonmoss + Stormseed | P | Name a rival. If you place below them, you take the Glow of their placement instead of yours. Your consolation and Bounty still use your real placement. | After hexes, your toll damage becomes the highest rival toll damage, if that is higher. |
| **Hushwater** | Frostfern + Stormseed | P | Name a rival: they cannot cast QUICK spells this challenge and are Shushed until the end of the next challenge. | They cannot cast QUICK spells this toll. |
| **Emberheart Elixir** | Emberroot + Emberroot + Stormseed | P | This challenge your Surges have no chain limit, and each bonus die adds +1. | +2 Resolve (drink in the Last Corridor or in any Choose step). |
| **Bloomtonic** | Dewcap + Moonmoss + Emberroot | Workshop | +3 Bond and Growth +2. | — |
| **Sagebrew** | Dewcap + Starsalt + Stormseed | Workshop | Gain 2 Lessons. | — |
| **Thornwater** | Stormseed + Stormseed | Q, hex | −4 to one rival's roll total. | −4 to one rival's toll damage. |

**Shushed** (from Hushwater or the Hollow Choir): until the stated time, you may send only **3 emoji Whispers** (from a set of 12 shown to everyone) and you cannot propose or accept trades or gifts. *Honour rule*: at a shared table, you mime instead of speaking. Your phone shows a stitched-lips seal; everyone else's shows a moth on your portrait.

---

## 9. Creatures (6)

One creature is drawn for the term. It hatches from an egg and grows with **Growth**. It belongs to no one, but it loves whoever feeds it most. The **Keeper** is the player with strictly the most **Bond** (on a tie the current Keeper stays). Only the Keeper uses its powers. Powers are cumulative: a Grown creature also has its Young power. Bond and Growth come from feeding in the Workshop (+1 each per ingredient, +2 each for the favourite), the Menagerie door, Hearthbond, Bloomtonic, Creature Treats, the Feeding Nook and the Sulking Beast.

**Growth thresholds (Young / Grown / Mighty)**: N = 2: 3/6/10; N = 3: 3/7/12; N = 4: 4/9/15; N = 5: 5/11/18; N = 6: 6/13/21.

**Keeper's Pride** (at the Reckoning, to the final Keeper): Young +2 Glow, Grown +4, Mighty +6.

| Creature | Favourite | Young | Grown | Mighty | Finale (Keeper) |
|---|---|---|---|---|---|
| **Bramblewump**, a sulky, thorn-furred beast that sneezes sparks | Emberroot | Q, once per challenge: reroll one of your dice. | Q, once per challenge: one rival −2 to a roll total. | At each challenge's start, gain 1 Spark. | Your first Eclipse each toll is rerolled free. |
| **Lanterntoad**, a pudding-round toad whose throat glows | Starsalt | Q, once per challenge: +1 to one roll total. | At each Workshop's start, gain 1 Glow. | Each of your Surges adds +2 more. | +1 Resolve, and your Full Moons count 14. |
| **Puddlewisp**, a giggling fountain spirit | Dewcap | At each Workshop's start, gain 1 random ingredient. | At a shared door, you pick first, ignoring Priority order. | When brewing, one ingredient of each recipe may be any type. | Once: after a roll, reroll all your Moon dice free. |
| **Thunderlark**, a storm-feathered songbird | Stormseed | Gain 1 Spark the first time you Surge in each challenge. | Q, once per challenge: Starfall (base side) free. | Your hexes are 2 stronger. | +3 damage every toll in which you commit 1 or more dice. |
| **Mosshorn**, a tiny stag with a garden on its antlers | Moonmoss | At each Workshop's start, gain 1 Lesson. | Studying costs you 1 Lesson. | P, once per challenge: Shroud (base side) free. | Your Eclipses count 0 but never halve your toll. |
| **Quillsquid**, a pocket squid that writes in glowing ink | Frostfern | At each Workshop's start, see one rival's spellbook. | P, once per challenge: Kindlewink (base side) free. | You may cast 1 extra spell per challenge. | You may cast each of your spells twice in the finale. |

Creature powers granted for free do not count as your spell for the challenge.

---

## 10. The finale and the villains

### 10.1 Dusk
Dusk starts at `DUSK_START` = 0 and rises by 1 after every challenge as night falls, so it is 5 at the finale before anything else moves it. Villain rules, broken wards and Darkened doors raise it. Held wards, the Bell Rope, the Bell Loft and Dawnflare lower it. It stays between 0 and 15.

### 10.2 The Long Bell (common structure)
- **Heart** = N × (`HEART_BASE` = 18 + Dusk), shown as a great black bell wreathed in the villain's colour.
- **Resolve** (Moon dice for the whole finale) = `RESOLVE_BASE` 4, plus 1 per gold spell (maximum `GOLD_RESOLVE_MAX` = 3), plus creature, potion and Doublecast bonuses, plus **Underdog**: +1 per full `UNDERDOG_STEP` = 6 Glow you trail the Brightest player by at the finale's start, maximum +2. All Resolve is public.
- **3 tolls.** Each toll:
  1. **Omen** (3 s): the villain's rule for this toll.
  2. **Choose** (25 s): commit 0 or more of your remaining Moon dice, and attach PREPARED spells and potions. CORRIDOR spells may also be cast now.
  3. **Reveal**: every commitment flips together.
  4. **Roll**: all committed Moon dice tumble on every phone at once.
  5. **Tweak** (12 s): Sparks reroll Moon dice (1 Spark each), plus QUICK spells and potions.
  6. **Resolve**: rerolls, then sets, then swaps, then Full Moon Surges. Sum the dice (an Eclipse counts 0). If any committed die shows an Eclipse, **halve** the sum. Then add bonuses, then apply hexes, then the villain's modifiers. The result is your **toll damage** (minimum 0).
  7. **Strike**: damage hits the Heart in ascending order, the smallest blow first. If the Heart drops to 0 or below, **Last Light**: the player(s) with the highest toll damage *this toll* gain `LAST_LIGHT` = 6 Glow (split between tied players, rounded up). The finale ends at once.
- **If the Heart survives toll 3, the villain endures.** There is no Last Light. Each unspent Resolve die costs 1 Glow.
- **If the Heart falls**, each unspent Resolve die is worth +1 Glow.
- **Valor**: every player gains floor(total finale damage / `VALOR_DIV` = 4) Glow.

The tension: spreading your dice is safer (each Eclipse halves only one toll) and earns the most Valor, but the Last Light goes to whoever hits hardest in the toll that breaks the Heart. Everyone can see the Heart and everyone's remaining Resolve, so each toll is a simultaneous guess about when the bell will break.

### 10.3 Villains (5)
Each villain has an **evening rule** and a **finale rule**, and supplies the flavour for the Warding challenge.

**1. The Gloam**, a living dusk that seeped out of the Old Bell Tower and hunts the brightest flame.
- *Evening, Darkened Door*: each Corridor, one random non-Library door is Darkened. Its sharers do **not** split: each takes the full lone reward, and a lone visitor takes the lone reward twice. Duplicated items are drawn fresh. Dusk +1 for every player who walks through it.
- *Finale, The Hunt*: each toll, the player(s) who committed the most dice (at least 1) are Hunted: their Eclipse faces are 1 **and** 2 this toll.

**2. The Hollow Choir**, grey ghosts in choir robes who sing the voices out of the living.
- *Evening, Stolen Voices*: after each challenge, the last-placed player chooses one rival to be **Shushed** until the end of the next challenge. If several players tie for last, the first of them in Priority order chooses. The choice timer is 10 s; the default is the Brightest player, or else a random rival.
- *Finale, Requiem*: in tolls 2 and 3, the player(s) who dealt the most damage in the previous toll cannot cast spells (potions are still allowed).

**3. The Rust Warden**, an empty suit of armour that patrols the halls with a ring of a thousand keys.
- *Evening, Lockdown*: each Corridor shows one fewer extra door (minimum: the Library plus 1). Everyone has 3 Passage uses. Each Corridor in which 3 or more players share one door: Dusk +1.
- *Finale, Iron Plate*: Moon dice showing 2–4 deal 0. `HEART_BASE` = 15.

**4. The Moth Queen**, a moth the size of a chapel, made of dust and moonlight, who drinks bottled magic.
- *Evening, Hunger*: at the end of each Workshop, every player holding 2 or more potions loses one of their choice (8 s; the default is a random one), and Dusk +1 for each potion eaten.
- *Finale, Swarm*: at each toll's reveal, if commitments differ, the player(s) who committed the fewest dice lose 1 unspent Resolve die (if they have one).

**5. The Ashen Crown**, a crown of cinders that grants wishes and keeps the change.
- *Evening, Bargains*: every Corridor adds a **Crown Door**. Everyone who enters it, alone or not, takes the lone reward of any one other door on display, drawn fresh (that door's own visitors are unaffected). They also gain 1 **Ash** (public) and raise Dusk by +1.
- *Finale, Coronation*: each Ash you hold adds one Eclipse face for you (1 Ash: Eclipse on 1–2; 2 Ash: 1–3; 3 or more: 1–4).

---

## 11. Term modifiers (10)

1. **Harvest Moon**: the Greenhouse shows 6 ingredients, and SATCHEL_CAP is 8.
2. **Exam Week**: Study costs 1 Lesson, and last place gains 2 Lessons instead of 1.
3. **Comet Season**: Wand-die Surges have no chain limit, and each Wand bonus die adds +1.
4. **The Long Night**: the finale has 4 tolls, everyone gets +1 Resolve, and HEART_BASE is +6.
5. **Open Corridors**: every Corridor shows one extra door.
6. **Founders' Day**: house crest powers can be used twice.
7. **Thin Walls**: everyone has 3 Passage uses, and each Corridor shows you 2 Passages to choose from.
8. **Wild Magic**: you may cast up to 2 spells per challenge.
9. **Rivalry Term**: the Bounty is +2, and Defiance gives 2 Sparks.
10. **Restless Hatchling**: every Growth threshold is 2 lower (minimum 1), and the favourite gives +3 Bond.

---

## 12. Secret Ambitions (14; each worth 6 Glow)

Each player is dealt 2 and keeps 1. Progress is tracked privately on your phone ("2 of 3"). "Top half" means a placement of at most ⌈N/2⌉.

| Ambition | Condition |
|---|---|
| **Alchemist** | Brew 3 potions over the game. |
| **Spellwright** | End with 2 or more gold spells. |
| **Beastfriend** | End with 6 or more Bond. |
| **Champion** | Place 1st (ties count) in 2 or more challenges. |
| **Steady Hand** | Place in the top half in 3 or more challenges. |
| **Comeback** | Place last in a challenge and 1st in a later one. |
| **Shadow-walker** | Never share a door: in all 5 Corridors, be alone at your door or take a Passage. |
| **Trader** | Complete 2 accepted trades with 2 different rivals. |
| **Lightbringer** | Deal the most damage in at least one finale toll (ties count). |
| **Collector** | End any Workshop holding 5 different ingredient types. |
| **Daredevil** | Surge 5 or more times in challenges (bonus dice that Surge count). |
| **Bounty Hunter** | Claim 2 or more Bounties. |
| **Night Owl** | Deal 40 or more total damage in the finale. |
| **Dawnbringer** | Lower Dusk by 3 or more yourself. Each Dusk point counts: from Bell Rope (lone), Bell Loft, Dawnflare, and each held ward wave you committed to. |

---

## 13. Scoring, catch-up, end of game and tie-breaks

### Sources of Glow (expected values per player in a 4-player game, before tuning)
Standard Awards about 20 (the winner usually 26–32), Bounties about 1.5, doors and passages about 4, Glowdrop and lots about 2, Ambition 6 at a roughly 55% hit rate (about 3.3), Keeper's Pride about 1 (it is concentrated on one player), and the finale about 10 (Valor about 8, unspent dice about 1, Last Light 6 shared out at about 1.5 on average). **Mean final score is about 42; a typical winner scores 50–55.** The finale is about 22% of the winner's Glow: big enough to swing a close game, too small to erase a well-played evening.

### The Reckoning (end-of-game order)
1. Finale awards: Valor, then Last Light, then unspent-dice Glow or penalty.
2. Keeper's Pride.
3. Ambitions are revealed one by one, starting from the lowest-Glow player. Achieved Ambitions add 6 Glow with a lantern flare.
4. Final standings.

### Final tie-breaks (in order)
1. Most challenges placed 1st (ties count).
2. Most total finale damage.
3. Most Bond.
4. **Lantern roll-off**: the tied players each roll one Moon die (no rerolls); the highest wins, and ties reroll.

There is always exactly one winner. Nobody is eliminated, and the villain enduring never means that nobody wins.

### Catch-up, with the exact maths
| Mechanism | Exact rule | Approximate value |
|---|---|---|
| Consolation | Bottom half +1 Spark; last +1 Lesson. | About 0.7 + 0.5 Glow-equivalent per challenge. |
| Priority order | Trailing players pick first at shared doors, roll-offs excepted. | About 0.5 Glow per collision. |
| Bounty | +1 Glow for placing above a Brightest player. | About 1–2 per game for chasers. |
| Underdog Resolve | +1 Moon die per full 6 Glow behind, maximum +2. | About 1.75 Glow of Valor per die, plus better Last Light odds. |
| No gifts to the Brightest | Gifts cannot reach the leader. | Stops kingmaking. |
| Hidden Ambitions | 6 Glow each, unseen until the Reckoning. | Nobody is ever sure they are out of it. |

### Why the leader is not simply punished
- **Nothing ever removes Glow from a player for leading.** The Bounty is paid by the bank and must be *earned* by beating the leader on the day. A leader who still wins the challenge collects Defiance Sparks.
- Catch-up hands out **tempo resources** (Sparks, Lessons, first pick), not points. A trailing player still has to play well to convert them.
- Underdog dice are capped and public, and worth about 3.5 Glow at most. They are a rope, not an elevator.
- **Early challenges matter fully**: Standard Awards are flat across the term (there is no ×2 or ×3 late-game multiplier), so a win in challenge 1 is worth exactly as much as a win in challenge 5. Early wins also buy compounding resources (first Library picks, Study, the creature lead).
- Kingmaking is blunted by four rules: decisions are simultaneous and secret, nothing can be gifted to the Brightest, hexes are limited to one spell per challenge, and hidden Ambitions mean that even a player far behind cannot be sure who is truly winning.

---

## 14. Scaling for 2–6 players

| Parameter | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|
| Standard Awards (1st…last) | 6-2 | 7-4-1 | 7-5-3-1 | 7-5-4-2-1 | 7-6-4-3-2-1 |
| Extra doors beside the Library | 1 | 2 | 2 | 3 | 3 |
| Library shelf / Greenhouse items | 3 / 4 | 3 / 4 | 3 / 4 | 4 / 5 | 4 / 5 |
| Market Lots | 2 | 2 | 3 | 4 | 4 |
| Mirrors | 3 | 3 | 4 | 5 | 5 |
| Alcoves (Lanterns Out) | 3 | 4 | 5 | 6 | 6 |
| Runes per round | 3 | 4 | 5 | 6 | 7 |
| Warding Strength dice / Tug centre | 2 / 14 | 3 / 21 | 4 / 28 | 5 / 35 | 6 / 42 |
| Creature thresholds | 3/6/10 | 3/7/12 | 4/9/15 | 5/11/18 | 6/13/21 |
| Heart (Dusk 5) | 46 | 69 | 92 | 115 | 138 |
| Expected length | 28–35 min | 33–40 | 38–48 | 41–50 | 44–55 |

**Two players.** Duel targets are automatic. The other player is always either the Brightest or the chaser, so the Bounty becomes a pure "beat the leader" bonus. The Hollow Choir always lets the trailing player Shush the other. The 6-2 award split keeps single challenges decisive enough. All other rules are unchanged.

**Five or six players.** All decisions remain simultaneous, so length grows only through reveal animations (staggered by 80 ms per seat) and the talk phases. The bigger shelves stop shared doors from starving players. With more Parries and contested mirrors, the reading game deepens instead of getting more random.

---

## 15. Balance plan

### Tunable constants (defaults)
`SURGE_CHAIN_MAX` 2 · `SPARK_CAP` 5 · `STUDY_COST` 2 · `SATCHEL_CAP` 6 · `BOOK_CAP` 4 · `PASSAGE_USES` 2 · `AMBITION_GLOW` 6 · `BOUNTY` 1 · Standard Awards table · consolation (1 Spark, 1 Lesson) · `DOORS_EXTRA` by N · door rewards (lone and shared) · passage rewards · `T_CHOOSE` 30 · `T_TWEAK` 10 · `T_WORKSHOP` 30 · `T_TALK` 45 · `SNORE_WAKE` 12 · Pantry round cap 8 · Wager scores 10/6/3 · Market budget 10 · Mirror perks · Beast scores 10/7/4 · Sniff table · Tug band scores 6/9 · Cauldron target 20 · Lanterns +3/+2 · Warding Light 6, maximum 4, hold +3, Valiant +2 · Rune pattern values · Growth thresholds · Keeper's Pride 2/4/6 · `DUSK_START` 0 and +1 per challenge · `HEART_BASE` 18 · `RESOLVE_BASE` 4 · `GOLD_RESOLVE_MAX` 3 · `UNDERDOG_STEP` 6, maximum 2 · `LAST_LIGHT` 6 · `VALOR_DIV` 4 · unspent die ±1 · each spell, potion and creature number.

### Bot strategies to compare
1. **Random**: a legal choice uniformly at random, and resources spent at random.
2. **Greedy-Luck**: the highest-variance option everywhere (Dive, deep mirrors, Stay); Sparks spent at once; all-in at the finale's first chance.
3. **Cautious**: the lowest-variance option; Sparks saved for Eclipses; finale dice spread evenly. This is also the Ghost policy.
4. **Hoarder**: saves potions and Sparks for the finale; drafts Resolve sources (gold spells, Emberheart).
5. **Aggressor**: casts hexes at the Brightest at every opportunity, takes Pilfer and Thornwater, and targets the leader in Duel and Lanterns.
6. **Ambition-Focused**: chooses the most achievable Ambition and optimises toward it.
7. **Engine**: CORRIDOR spells, Study and the creature Keepership first.
8. **Expert**: a one-ply expected-value lookahead with opponent modelling (the frequencies of rivals' past choices) and Last Light timing based on the visible Heart and Resolve.

### Target bands (4 players, at least 100,000 seeded games per configuration)
- In mixed tables of the 8 bots, **no strategy wins more than 35%** (Expert ≤ 38% is acceptable). The Random bot wins **5–12%**: luck is present but skill dominates.
- **The leader at the halfway point** (after challenge 3) wins **45–60%**. The leader after challenge 1 wins **30–40%**, so early challenges matter.
- The player who earns the most Glow in the finale wins the game **35–55%**. The Last Light winner wins the game **at most 45%**.
- The Heart falls in **75–90%** of games: in toll 1 at most 10%, toll 2 about 35–50%, toll 3 about 40–55%.
- Every Ambition is achieved **40–65%** of the time by the Ambition-Focused bot and 20–55% by the others. No Ambition's holder wins more than 5 percentage points above the baseline.
- Every house, creature Keeper, spell (conditional on being owned at the end) and villain sits within ±4 pp of the baseline win rate. The average Dusk at the finale is between 4 and 9 for every villain.
- In each challenge, no single strategy takes first place more than 50% of the time.
- A player last after challenge 1 finishes in the top 2 **at least 25%** of the time.
- **Kingmaking metric**: in at most 10% of games does a player with under 5% win equity make a decision that flips the winner.
- Pace: on average at least 2 decisions per player per minute, and a simulated 4-player game uses 26–34 minutes of timers.

### Planned ablations
Turn off Bounty, Underdog, consolation or hidden Ambitions, one at a time. Also try AMBITION_GLOW at 4/6/8, VALOR_DIV at 3/4/5, LAST_LIGHT at 4/6/8, HEART_BASE at 15/18/21, and a ×2 multiplier on the final challenge (expected to be rejected, because it devalues early challenges).

---

## 16. Feel script (for the visual and audio builder)

**Art direction.** Painterly night: deep indigo skies, candle-amber light, parchment UI with gold-leaf edges, soft volumetric mist. Each house has its own lantern colour. The villain's colour creeps into the frame edges as Dusk rises: the vignette darkens about 5% per Dusk. Characters are round, expressive chibi students, with portrait hats the players choose in the lobby.

**Music.** A music-box leitmotif ("The Lantern Song") is re-orchestrated per phase. Its layers adapt: cello drones are added as Dusk rises, and the villain's own instrument (Gloam: bowed glass; Choir: wordless voices; Warden: clock ticks and chains; Moth Queen: rustling strings; Crown: low brass) takes over in the finale.

**Haptics vocabulary.** *Tick* (10 ms, a lock), *Double* (two 20 ms pulses, a reveal), *Roll* (a 300 ms rumble while shaking), *Surge* (an escalating triple), *Thud* (one 80 ms pulse, a Fizzle or Eclipse), *Heartbeat* (repeating, in the finale's last toll).

| Moment | Visual | Sound | Haptic |
|---|---|---|---|
| Lobby | Your portrait walks up the mountain path; the cloud tablecloth pours over the cliffs. | Wind and distant bells. | — |
| **Lantern Rite** (shared) | Four unlit lanterns. On reveal, every phone shows each lantern igniting in turn, with its students' portraits rising into the light. | A rising four-note chord, one note per house. | Double |
| Term reveal | The villain card burns in from its edges; the creature egg wobbles; the timetable unrolls. | The villain's sting, then a heartbeat. | Tick |
| Choose | Choices as illuminated cards; rivals' lock lights blink amber. | Soft ticking that quickens in the last 5 s. | Tick on lock |
| **Reveal** (shared) | All cards flip at the same server timestamp (scheduled 600 ms ahead to absorb lag). | A unified "whumph" and a choir swell. | Double |
| **Roll** (shared) | Dice tumble on every phone; your dice are big, rivals' small. | Wooden clatter, spatialised. | Roll |
| Surge | The die bursts gold and a bonus die drops from above; a "SURGE!" banner flashes on everyone's Circle. | A rising glissando. | Surge |
| Fizzle | A sooty puff and your hat goes askew. With Forfeits on, the forfeit card ("Speak only in questions until your next roll", "Compliment the player to your left in rhyme"). | A deflating kazoo. | Thud |
| Tweak | Spark buttons glitter; rerolled dice spin. | A sparkle per Spark. | Tick |
| Score | Glow streams across the Circle into the lanterns; positions shuffle. | Chimes, one per point. | — |
| Brightest marked | The villain's sigil (an eye, a moth, a key, a crown or a ghost mouth) settles over the leader's lantern. | A low whisper. | — |
| Doors (shared reveal) | The corridor shifts and the doors swing open together; collisions show bonked heads and stars. | Stone grinding, then a door creak. | Double |
| Secret Passage (private) | Your screen alone slides open a bookcase; on rivals' phones your portrait vanishes in a swirl. | A secret click. | Tick |
| Brewing | Ingredients drop into a cauldron; the colour blooms; the recipe's name is inked. | A bubbling pop and a cork. | Tick |
| Creature grows (shared) | Every phone shows the creature's growth moment: the egg cracks, or it stretches and sneezes sparks. The Keeper's portrait gets a paw-print crown. | A creature call, unique to each species. | Double |
| Shushed | Stitched-lips seal on your phone; moths around your portrait on others'. | A breathy "shhh". | Thud |
| **The Long Bell** (shared) | The Heart bell swings in the tower, and every phone darkens to the villain's colour. | The bell tolls three times. | Heartbeat |
| Commitment reveal | Columns of Moon dice rise behind each portrait. | Rising strings. | Double |
| Moon roll | Silver dice crash onto a starfield; Full Moons flare, and Eclipses suck light out of the frame. | A deep clatter; a reverse cymbal for an Eclipse. | Roll, Thud |
| Strike | Blows land smallest first; a crack spreads across the Heart; numbers fly. | Hits escalating in pitch. | Tick per hit |
| **Last Light** (shared) | Slow-motion: the final blow, the bell shatters into light, and the striker's lantern blazes white on every phone. | The leitmotif at full orchestra. | Surge |
| Reckoning | Ambitions flip one by one; lanterns rise into the sky in order, and the winner's lantern hangs highest. | A drum roll per reveal and a fanfare for the winner. | Double |

---

## 17. The Chronicle (end-of-night recap)

The Chronicle is generated from the game log with templates (no free text is needed) and is shareable as a scrollable page plus one summary image card.

1. **Title page**: "The Lantern Cup, Term of the [Villain]", with the date, the players' portraits and houses, the creature and the modifier.
2. **The final lanterns**: standings, the score breakdown per player (challenges, corridors, finale, Ambition, Keeper), and the winner's portrait with the Cup.
3. **Challenge headlines**, one per challenge, written from the most dramatic logged event: "Sam slipped out of the pantry one snore before the golem woke," or "A Parry from nowhere: Ana read the Flare."
4. **Moments**: the biggest single roll, the longest Surge chain, the most painful Fizzle, the closest finish, the boldest bluff (a Wager liar who won), the heaviest hex and the kindest gift.
5. **Named recipes**: "Mara's Mirrorshade", first brewed in Corridor 2.
6. **The creature's diary**: when it hatched and grew, who fed it, and who kept it.
7. **The Long Bell**: the Heart's fall toll by toll, and who struck the Last Light.
8. **Ambitions**: each one revealed, achieved or failed.
9. **Superlatives** (one per player, never mean): *Bravest Crash*, *Silver Tongue*, *Golem Whisperer*, *Lantern of Patience*, *Most Generous*, *The Unshushable* and others, chosen by log heuristics.
10. **The halfway snapshot**: the standings after challenge 3, for "what if" talk.
11. **Replay seed**: "Play this exact term again" restarts the same setup with new dice.

---

## 18. Designer's notes: fixes from the mental playtest

These came from a paper game at 4 players (Moth Queen, Lanterntoad, Comet Season; Raid, Duel, Market, Cauldron, Lanterns):
1. **Pantry Raid** rounds 1–2 had no risk with a wake threshold of 13. Lowered to 12, with round 1 auto-staying.
2. **Market Lots** paid Glow directly, which caused swings. Players are now ranked by Moonbeams kept, so each Lot is a trade between resources and Glow.
3. **Late multipliers** (×2 or ×3) made challenge 1 nearly meaningless. Awards are now flat, and the finale's share is bounded at about 22%.
4. **A Ward reaction window** broke simultaneity. Glimmerward is now PREPARED: protecting yourself is a secret bet.
5. **Kindlewink deadlock**, where two players watch each other, is solved by the provisional-lock rule.
6. **Gifts to the leader** were a kingmaking channel, so they are now forbidden.
7. **"Roll every die in the finale"** was dominant. Now the Last Light rewards the breaking toll only and an Eclipse halves only its own toll, so spreading versus bursting is a real choice.
8. **Lanterns Out** was pure guessing until the Stealth/Sight dice split was added.
9. **The Hollow Choir** auto-Shushed the leader. The trailing player now chooses whom to Shush.
