# Mistlecroft: The Lantern Cup — balance report (RULES v2.1)

This report replaces the v1.0 report. It covers the rules audit, the tuning that led to RULES v2.1, and what is still open. "Glow" is the game's score. All tables are for 4 players and a standard term of 5 challenges unless they say otherwise.

## 1. In plain words

- **The rules engine now does what the rulebook says.** The audit found 22 mismatches. Three of them crashed a player's screen and nine leaked something that should be secret. All are fixed, and @TESTS@ automatic tests now guard them, including a proof that no player's screen data depends on another player's secrets.
- **The game is fair and hard to break.** In @GAMESTOTAL@ simulated games no game got stuck, no computer player's move was refused, and no rule check failed. No strategy, house, seat or creature dominates.
- **The finale now peaks at the right moment.** Before tuning, the villain's bell broke in the very first round in @OLDT1@ of games. Now that happens in @NEWT1@; most games are decided in round two or three, and the villain survives about one game in @SURV1IN@.
- **The Warding is saved.** It was on probation because good players all did the same thing. One number changed (the penalty for giving least went from 3 to 1), and now they do not.
- **Skill counts, but nobody is out of it.** Whoever leads at halfway wins @HALF@ of games (pure chance would be 25%). Whoever is last after the first challenge still finishes in the top two @LAST2@ of the time.
- **The evening is shorter than planned.** This is the main open decision. A standard game takes about 25–35 minutes, not 45. The Long option (7 challenges) takes about 32–45 minutes and is just as well balanced. If 45 minutes is the goal, 7 challenges should be the default (§8, proposal 1).

## 2. The 24 checks

"Mixed" is a table of 4 different strategies drawn from the 8 in RULES §15 (@NMIX@ games). "Experts" is four copies of the strongest bot (@NEXP@ games). A check passes when every number in it is inside its band; the verdict is for the mixed tables unless the check names Experts.

@HTABLE@

**Score: @SCORE@.** What the misses mean:

@MISSES@

## 3. What changed

| Constant | v2.0 | v2.1 | Why |
|---|---|---|---|
| `HEART_PER_DIE` (Warden, Long Night) | 5 (4.5, 5.5) | 6 (5.5, 6.5) | The Heart fell in toll 1 in a quarter of games, so the finale was often over before players could react to each other. |
| `DUSK_PER_CHALLENGE` | 1 | 2 | Three of the five villains reached the finale with under 3 Dusk of 15, so lowering Dusk did nothing. |
| `WARD_CRAVEN` | 3 | 1 | With 3, four Experts gave the same Light in 100% of waves (see §4). |
| `WARD_BASE` | 2 | 4 / 3 / 2 / 0 / −2 for N = 2–6 | One number cannot fit all tables: with +2 the ward held 85% of waves at 2 players and 6% at 6 (Experts). |
| `BEAST_TWO_FROM` (new name for a number in the rules) | 2 clues on 4+ | 2 clues on 5+ | Clues came so fast that waiting was safe: too many right answers, too many ties for 1st. |
| `KEEPER_PRIDE` | 2 / 4 / 6 | 1 / 2 / 3 | The Keeper won half of all games. |
| `TOAD_RESOLVE` | 1 | 0 | The Keeper of a Mighty Lanterntoad won 57% of games against 40–46% for the other creatures. |
| Ambitions (5 challenges) | Alchemist 3, Beastfriend 6, Steady Hand 3, Gambler 2, Lightbringer 2, Night Owl 30, Dawnbringer 3 | 2, 7, 4, 1, 1, 33, 2 | Success ranged from 3% to 75%. An Ambition is worth 6 Glow, so a bad deal cost a player the evening. |
| `AMB_LENGTH` (new) | none | a table per term length | With one table for all lengths, Steady Hand would be impossible in a Short term and most Ambitions would be free in a Long one. |
| `LENGTH.long` | 6 | 7 | Long was only 3 minutes longer than Standard. |
| Timers | see RULES v2.0 | Brief 12 → 25 s, Tweak 7 → 12, Doors 20 → 30, Workshop 30 → 45, Loot 20 → 25, Draft 45 → 60, Term 25 → 30, Shush 10 → 15, Hunger 8 → 12, finale Choose 25 → 40, finale Tweak 7 → 12, Duel 20 → 30, Market 40 → 50, Beast 25 → 30, Wager, Mirrors, Tug and Warding 20 → 25, Cauldron and Runes 15 → 20 | All timers together lasted 21 minutes (band H24: 24–32), and 12 seconds is not enough to read a new challenge. A step still ends the moment everybody has locked. |

**Tried and left alone**: `AMBITION_GLOW` 4, 5 and 8, `UNDERDOG_STEP` 8, `UNDERDOG_MAX` 1, `VALOR_DIV` 6 and 10, `LAST_LIGHT` 6, `SHARD` 3, `DUSK_START` 1–2, `BEAST_SCORES`, `RUNE_PATTERNS`, `LARK_FINALE`. None fixed anything that the changes above had not already fixed (§7).

## 4. Before and after, one step at a time

Each row adds one change to the row above (mixed: 8,000 games; Experts: 1,500).

@CHAIN@

## 5. Player counts and lengths

@COUNTS@

## 6. How long an evening takes

The engine's own clock gives a hard answer, because every step has a timer and nothing waits outside a timer except the lobby and the last screen.

@TIME@

**Real estimate for four adults who use about 60% of each timer: about 19 minutes of play, plus 6–10 minutes for the lobby, the first explanation and the Chronicle. That is 25–30 minutes, and at most about 38 if every timer runs out.** The v2.0 rulebook promised 36–46 minutes; it had counted table talk on top of the timers, but the talk happens inside them.

## 7. Ablations

Each row switches one thing off or changes it, from the final v2.1 numbers (3,000 mixed games).

@ABLATE@

## 8. Proposals that change a rule (not implemented; for the lead)

@PROPOSALS@

## 9. The audit

**Bugs found and fixed in the engine**

1. A player's screen crashed in every Stargazer's Tug.
2. A player's screen crashed in the Beast's briefing.
3. A spectator's screen crashed in the finale.
4. In the finale, Owlsight showed every rival's commitment. The rule says one.
5. In Gargoyle's Wager, spells, rerolls and fizzles were visible before the Reveal and gave away hidden dice.
6. The public log named the first potion of the term when it was brewed.
7. Everyone could see who was using the Second Look.
8. Undertow was announced and spent at the lock instead of at the Reveal, and was offered where it could not work.
9. In the Tug, a nudge stopped by Glimmerward or Shroud counted as a hex and paid a Spark.
10. The finale's commit event lost the names of potions that had just been drunk.
11. Leftover rewards: a drop was applied even when no spell was gained, a used-up ranking gave nothing, and players who declined at a shared Library got nothing.
12. The Tweak window opened, or stayed shut, on facts that told rivals about your potions and Sparks.
13. Thunderclap in the Cauldron hit players who had not acted yet.
14. A hex sent back by a gold Glimmerward ignored the caster's own protection.
15. The Beast's Test was allowed in round 3, where it is useless.
16. A Ghost over its limit threw away good items before duplicates.
17. Tailwind gave the wrong reward at the Library and the Greenhouse.
18. The public log revealed which Secret Passage a player took.
19. The Moth Queen's meal revealed which potion was eaten.
20. A Ghost's moves reset the player's missed-turn counter, and timeouts on reading screens counted as absence.
21. Old v1.0 code was still in place; removed.
22. Ambition cards showed the numbers for 5 challenges in every term length.

**Rulings the rulebook leaves open** (the engine's choice is given; tell the balance agent if you want another):
- Glowdrop cannot be drunk in round 1 of the Tug, because that round has no Choose step for it.
- Market placement (by Moonbeams kept) counts for Champion, Steady Hand, Comeback and Gambler.
- The last-placed player's consolation ingredient is a choice, so most Corridors start with a short choice for one player.
- Tailwind at the Apothecary gives 1 random ingredient.
- The term's random seed is visible in the data sent to each phone ("honour mode", RULES §4).

**Not in the engine**: in `src/20_net.js` the Ghost only takes over for players who are *offline*. Someone who is connected but has put the phone down makes the table wait for every timer, although RULES §4 gives the seat to the Ghost after one missed timer. The exact change: in the referee's ghost loop, do not skip a seat whose `st.g.P[pid].missed >= 1`.

## 10. What the bots cannot tell us

- **Whether it is fun.** The numbers say that choices matter and that games stay close. They do not say that a reveal gets a laugh.
- **How people bluff.** The bots read frequencies, not faces. Gargoyle's Wager, the Duel and the finale will feel more personal, and probably be less even, among friends.
- **What people overlook.** Bots never forget a potion or misread a card. Real first-timers will use fewer spells, brew less and feed the creature more because it is cute.
- **Grudges and mercy.** Kingmaking is rare among bots because they aim hexes at the leader. People aim them at their brother.
- **Real speed.** The 60% figure is an assumption. Watch the first real evening with a stopwatch; every timer is one number in the engine.
- **How strong the best player will be.** The Expert solves small games exactly and beats three cautious players about half the time. No human will play every challenge that well, so expect smaller skill gaps than §2 shows.

## 11. How to repeat this

```
node tools/sim.js --test                                        # rules tests and the secrecy proof
node tools/sim.js --bands --games 20000                         # the table in §2 (about an hour on 4 cores)
node tools/sim.js --games 20000 --mix all8 --players 5          # one configuration, every statistic
node tools/sim.js --games 3000 --mix all8 --set HEART_PER_DIE=5 # try a number without editing the engine
node tools/sim.js --games 4000 --mix all8 --check               # plus invariants after every action and a replay check
```
