# Mistlecroft — balance report (ENGINE builder)

This file has two parts. **Part A** is the baseline for RULES.md **v1.0**, simulated with the complete v1.0 engine before the critique was applied. **Part B** (added when v2.0 is implemented) reports v2.0 against the critic's hypotheses H1–H24. The ambiguities resolved in the engine are listed in §A6 (v1.0) and §B (v2.0).

How to reproduce (Node 22, 4 cores):
```
node tools/sim.js --test                                   # 51 unit tests: reveals, ties, Last Light, Mirrorshade, shared doors, 2p/6p, Kindlewink, pause…
node tools/sim.js --games 10000 --players 4 --mix all8     # 8 RULES §15 strategies, 4 drawn per game
node tools/sim.js --games 2000 --mix all8 --check          # + invariant checker every action, determinism replay 1 game in 50
node tools/sim.js --h9 --games 600                         # finale best-response matrix (H9)
node tools/sim.js --games 4000 --mix default,expert,expert,expert   # H19 (Ghost); random,expert,… for H21
node tools/sim.js ... --set HEART_BASE=24 --set "AWARDS.4=[7,5,3,1]" --set spells.brightspur.base.n=3   # tune any constant
```

---

## Part A — RULES.md v1.0 baseline

### A1. Health
| check | result |
|---|---|
| Games simulated | 10,000 (4p, all8) + 5,000 (4p, 4× Expert) + 12,000 (4p, H19/H21 mixes) + 3,000 each at 2/3/5/6 players + 15,000 (H9 matrix) + 1,250 stress games (every policy × N) |
| Stuck or crashed games | **0** |
| Bot actions refused by the engine | **0** (after fixes) |
| Invariant violations (`--check`: no negative resources, Spark/Lesson caps every action, satchel/potion/book caps at every Briefing and at the end, spell-card conservation 35, Dusk 0–15, Resolve ≥ 0) | **0** in 6,000 checked games at 2–6 players |
| Determinism (replaying the log with the cloning `apply()` reproduces the in-place state byte for byte) | **pass** (1 game in 50 under `--check`) |
| Every game ends in phase `over` with exactly one `state.winner` | **pass** (tie-breaks reached the Lantern roll-off in 0.0% of games) |
| Speed | **~390 games/s** on 4 cores (≈135 games/s per core in place; the cloning `apply()` the phones use runs ≈52 games/s per core). 10,000 4-player games take ≈25 s. |

### A2. Strategy win rates (4 players, 10,000 games, 4 of the 8 §15 strategies per game; baseline 25%)
| strategy | win rate | §15 target |
|---|---|---|
| Greedy-Luck | **55.3%** | ≤ 35% ✗ |
| Expert | 26.4% | ≤ 38% ✓ |
| Engine | 24.1% | ✓ |
| Ambition-Focused | 24.0% | ✓ |
| Hoarder | 24.0% | ✓ |
| Aggressor | 22.4% | ✓ |
| Cautious | 15.3% | ✓ |
| Random | 8.7% | 5–12% ✓ |

**Greedy's edge is entirely its all-in finale.** Greedy evening play with a spread finale wins 17.5% (vs Expert/Hoarder/Engine); any bot with an all-in finale wins ~51–57% against spread/smart fields. The H9 matrix (A4) shows *all-in* is the only plan that is a best reply to itself, and a best reply to every plan.

Other mixes: Ghost (`default`) vs 3 Experts **16.9%** (H19 band 3–8% ✗: the Ghost plays too well, mostly because the Experts lose the finale race to its spread too); Random vs 3 Experts **10.3%** (H21 ✓); Expert vs 3 Cautious **39.6%** (H21 ≤ 45% ✓).

### A3. Glow by source (mean per player, 4p)
| source | Glow | share |
|---|---|---|
| Standard Awards | 20.0 | 47% |
| Valor | 8.8 | 21% |
| Unspent dice (+1 each, Heart fell) | 2.6 | 6% |
| Ambition | 2.4 | 6% |
| Doors | 2.1 | 5% |
| Last Light | 1.5 | 4% |
| Bounty | 1.5 | 4% |
| Spells (Lowlight/Starlure) | 1.2 | 3% |
| Passages | 0.8 | 2% |
| Keeper's Pride | 0.8 | 2% |
| Potions (Glowdrop) | 0.6 | 1% |
| Lots, creature | 0.15 | <1% |
| **Total** | **42.4** (winner 53.1, 1st–2nd margin 8.4) | RULES §13 predicted 42 / 50–55 ✓ |

The finale (Valor + Last Light + unspent) is **12.9 Glow = 30%** of a player's points (§13 estimated 22%). Bots did not find the Glowdrop engine (potions 0.6 Glow/player), so H13 passes for bots; the critic's exploit is real for humans.

### A4. §15 targets and the critic's hypotheses (v1.0, 4p, all8 unless noted)
| metric | v1.0 simulated | target |
|---|---|---|
| Halfway leader wins | **34.8%** (Expert mirror 26.3%) | 45–60% ✗ |
| Leader after challenge 1 wins | 31.6% | 30–40% ✓ |
| Last after challenge 1 reaches the top 2 | 45.3% | ≥ 25% ✓ |
| Top finale earner wins | **68.5%** | 35–55% ✗ |
| Last Light holder wins | **68.9%** | ≤ 45% ✗ |
| Heart falls | **100%** (toll 1 / 2 / 3: **75% / 24% / 1%**) | 75–90% (≤10 / 35–50 / 40–55) ✗ |
| H1 Spire Glide / Dive / Slip | 37 / 46 / 18% (Experts 35 / 50 / 15%) | each 15–60% ✓ (bots, not equilibrium) |
| H2 Pantry wake; rounds; real choices per player | 18.5%; 3.1; 2.6 | 15–35%; 3.0–4.5; ≥ 2.0 ✓ |
| H3 Cauldron Glow holding 0/1/2/3/4+ ingredients; Perfect 20 | 3.33 / 3.96 / 4.21 / 4.64 / 4.66; 26% | gap ≤ 1.0 ✗ (1.33) |
| H5 Market ρ(value, winning bid); no-bid; modal bid | 0.31; 9%; 2 (41%) | ≥ 0.5 ✗; 10–40%; ≤ 50% |
| H6 Warding hold rate | **19%** (Experts **10.5%**) | 45–65% ✗ |
| H7 Beast round-1 guesses; correct; Test gain | 32%; 71%; +2.6 points | 10–40%; 35–60% ✗; ≤ +2 ✗ |
| H8 Tug all-same score | 13.6% | ≤ 15% ✓ (bots spread their bands) |
| H9 finale: pure plans that best-reply to themselves | **all-in** (and it best-replies to everything) | none ✗ |
| H10 Heart toll 1 / 2 / 3 / survives | 75 / 24 / 1 / 0% | ≤5 / 30–50 / 35–55 / 5–20 ✗ |
| H11 sd(finale Glow) / sd(pre-finale Glow) | 6.6 / 6.2 = **1.07** | ≤ 0.70 ✗ |
| H13 potions Glow mean, p95; Engine bot win | 0.55, 3; 24.1% | ≤ 4, ≤ 8; ≤ 35% ✓ |
| H14 Ambition achievement (Ambition bot) | 6% (Collector) … 76% (Steady Hand); Trader 0% for all bots; worst holder deviation 13.7 pp | 35–65%; ±4 pp ✗ |
| H15 Houses | Emberwick 27.0, Stormcrest 25.1, Tidewell 23.9, Fernhollow 22.8% | ±3 pp ✓ (Fernhollow borderline) |
| H16 Finale Glow per Underdog die | 2.3 / 2.2 | 1.2–2.0 ✗ |
| H18 hex pips vs the Brightest per challenge (mean / p99) | 0.8 / 10 | ✓ / ✗ |
| H20 Rune contested claims; Run of 4 + Four of a Kind | 54%; 5.7% | 20–45% ✗; ≤ 10% ✓ |
| H22 Keeper win rate; Pride + creature Glow | 35.1%; 3.2 | ≤ 30%; ≤ 6 ✗/✓ |
| H23 mean Dusk at the finale | Choir 0.8, Warden 1.2, Moth 2.1, Crown 3.1, Gloam 7.2 | 4–9 each ✗ |
| H24 decisions per player-minute; max timers; empty Tweak windows | 4.2; **20.9 min**; 36% | ≥ 2.0; 24–32 (§15: 26–34) ✗; < 50% |

H9 matrix (my mean finale Glow, my win rate; rows = my plan, columns = the plan all 3 rivals use; 600 games per cell):

| me \ field | spread | smart | all-in | late | expert |
|---|---|---|---|---|---|
| spread | 12.1 (25%) | 11.7 (18%) | 9.9 (7%) | 12.4 (10%) | 11.4 (18%) |
| smart | 13.9 (35%) | 12.6 (25%) | 10.7 (8%) | 13.6 (14%) | 13.3 (28%) |
| **all-in** | **17.1 (57%)** | **17.3 (56%)** | **14.8 (25%)** | **16.0 (35%)** | **16.7 (52%)** |
| late | 14.9 (43%) | 13.2 (29%) | 9.0 (9%) | 15.2 (25%) | 13.8 (32%) |
| expert | 14.7 (39%) | 13.4 (26%) | 11.6 (11%) | 14.3 (20%) | 13.1 (25%) |

### A5. Observations for the designer (v1.0)
1. **Dusk collapses.** Mean Dusk at the finale is 0.8–3.1 for four of five villains (target 4–9). Cause: **Dawnflare** (a common ×2 Corridor spell, −1 Dusk every Corridor, free) plus the Bell Rope and Bell Loft. The Heart therefore averages ≈ 4 × (18 + 2) = 80 and falls in toll 1. v2.0's Heart formula (5 × total Resolve + N × Dusk) removes most of this dependence, and "Dawnflare counts once" for Dawnbringer only fixes the Ambition, not the Dusk drain. Watch H23 in v2.
2. **The all-in finale is dominant** (A2, A4). Last Light + Valor on a burst outweigh the Eclipse halving.
3. **Ambitions at the extremes**: Trader 0% (bots rarely hold the asked-for ingredient), Collector 3–6%, Shadow-walker 8% (1% for most bots), Daredevil 17%; Steady Hand 68–78%, Champion 56% (all-in finale bots inflate nothing here; these are evening rates).
4. **Warding** holds 10–19% of waves: free-riding wins under rank awards, exactly as the critic predicted.
5. **Beast**: correct guesses 71% with instant Tests; a Test is worth +2.6 points.
6. **Timers**: 20.9 minutes of maximum timers at 4 players, short of the 26–34 target, before any v2 trimming (T_TWEAK 7 s, auto-skip). Most real time will be talk.
7. **Keepers win 35%** (10 pp above baseline): Keeper's Pride plus the Lanterntoad/Mosshorn powers; Lanterntoad Mighty Keepers won 62%.

### A6. Ambiguities in RULES.md v1.0 and how the engine resolved them
Many of these disappear with v2.0; they are listed so the designer can confirm or overrule.
1. **Arrival order**: Lantern Rite → one combined draft step (keep 2 spells + 1 Ambition) → term-reveal Ready step. The term (villain, creature, modifier, timetable) is in the state from the start, so drafts can be informed by it (§3 vs §1 disagreed on the order).
2. **Term length** host option: short / standard / long = 3 / 5 / 6 challenges (family rule generalised to "at most ⌈n/3⌉ per family, at least 1 each when n ≥ 3"). `options.challenges` (1–6) exists for tests; `options.rounds` is ignored.
3. **Undertow** is armed secretly with the Choose lock and is consumed when armed; the 8 s window follows the Reveal; challenges only (not doors, not the finale). (v2.0 now says "declare it with your lock".)
4. **Tailwind** is declared with the door choice (not after the door reveal) so no extra window is needed; its shared reward is drawn fresh (Library: 1 random spell to take or decline).
5. **Brightest** is fixed at each challenge's start for Bounty, Defiance and the Choir default; the gift ban uses the live leader(s).
6. **Over-cap items**: Sparks and Lessons over the cap are lost at once (Wellspring excepted until the challenge ends). Ingredients, potions and spells may sit over the cap until the end of the next Workshop, where the player fixes it or the engine discards the lowest-value item (a duplicate ingredient first). Loot picks enforce the book cap but always allow a 1-for-1 swap.
7. **Shared item picks "in Priority order"** are simultaneous ranked preference lists resolved in Priority order (equivalent to sequential picking, without a serial step).
8. **Darkened door**: the first sharer in Priority order takes the displayed items, the others fresh draws. Gloamward visitors add no Dusk (and take no Ash at the Crown Door).
9. **Painted Door**: the lone reward is drawn fresh if anyone else stands at that door; it cannot be painted into the Crown Door; it counts as "alone" for Shadow-walker.
10. **Hex definition**: only effects labelled hex (Tanglevine, Thunderclap, Thornwater, Bramblewump, Hushwater) are blocked by Glimmerward/Shroud; Swapwhistle is not a hex. Glimmerward lasts the rest of the challenge from its reveal; Shroud only its round (no "this challenge" in its text).
11. **Spell limit** per challenge = 1 + Wild Magic + Quillsquid Mighty + Doublecast's extra; Doublecast itself counts as a cast; free creature powers do not; Hushwater blocks QUICK spells but not potions.
12. **Pantry**: each reroll spell rerolls one shared die; spells reroll the Snore die at most once per round, after the Hush; Starfall under the no-roll rule adds its dice total; caught players rank below every slipper in the tie-break, and the round-8 automatic bank counts as the latest slip.
13. **Wager**: Steadfast changes faces (gold makes 1–2 count as 5, i.e. Stars); Starfall adds its total to the score.
14. **Market**: roll-off ties reroll automatically without modifiers; Starfall and Swapwhistle cannot be cast; a Sealed Crate spell may exceed the book cap until the Workshop.
15. **Beast**: the Test resolves instantly (a separate `test` action during Choose); bonuses apply only to a correct score; hexes to anyone's.
16. **Tug**: no spells at the band choice; in the nudge rounds QUICK and PREPARED effects are attached to the nudge lock; Kindlewink shows the nudge plan; a spell whose nudges hit a protected rival counts as one failed hex.
17. **Cauldron**: the opening 2 dice have no Tweak; bonus spells only for players who Stirred or Added that round; hexes pick an amount up to N; Thunderclap heats every rival who acted.
18. **Lanterns Out**: Starfall cannot be cast; Shroud protects only the round it is attached in.
19. **Warding**: Dawnbringer credit for a held wave only when Dusk actually fell; Spark-light counts for Valiant and for "committed at least 1".
20. **Rune Weaving**: Sparks reroll only roll-off dice (claimed runes count as dice for spells only); Steadfast permanently changes claimed runes; Swapwhistle swaps runes only; Flitterbang keeps its own "up to 2".
21. **Finale**: the Heart is fixed at the start but later Dusk changes move it by N per point; creature finale powers need the creature hatched (Young+); evening once-per-challenge creature powers do not apply in the finale; any number of spells per toll (each once, twice for the Quillsquid Keeper); Lowlight/Starlure rank by toll damage; Mirrorshade needs no target; Emberheart's Resolve can be committed in the same toll; bonus Moon dice showing 1 deal 0 and never halve; Steadfast covers every Eclipse face (Ash, Hunt); the Rust Warden's 2–4 rule reads the face shown; Lightbringer needs damage > 0; Requiem needs the previous top damage > 0; the Moth Queen's Swarm takes a die only if one stays unspent after the commitment.
22. **Shushed "until the end of the next challenge"** uses a time index (challenge k = 2k, its Corridor = 2k + 1); after the last challenge it covers the Last Corridor.
23. **Consolation in a full-table tie**: implemented as written (everyone gains the last-place Lesson). v2.0 removes it.
24. **Mirrorshade** "place below them" = a worse placement position; you take their tie group's award. **Bounty**: a Brightest player can earn it by beating another Brightest player. **Comeback**: "last" = the tie group containing the last position.
25. **In-game leave or kick** marks the seat `gone` (bots keep playing it, so the referee still covers it); only a lobby leave removes a seat. **Pause** shifts the open step's deadline by the paused time.
26. **Quillsquid Young** shows a random rival's spellbook each Workshop. The Apothecary's shared roll-off is automatic (no Sparks).
27. **Ghost policy** = `default`: Cautious play, no hexes, no trades (RULES §4).
