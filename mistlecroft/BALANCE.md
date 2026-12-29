# Mistlecroft: balance report (RULES v2.1, 7 challenges)

Written 29 December 2026 from fresh simulations of the current engine. It replaces the v1.0 report, which is kept as
`dev/balance/BALANCE_v1.0.md`. "Glow" is the score. Everything is for 4 players and a Full term of 7 challenges unless a line
says otherwise. No rule or number was changed to write this report.

## 1. In plain words

- **The game holds together.** In 93,400 simulated games between computer players, no game got stuck, no move was refused and no
  rule check failed. 20,000 of those games were replayed with every safety check switched on, at every player count from 2 to 6.
- **The finale peaks where it should.** The villain's bell breaks in 83% of games: 4% in the first toll, 33% in the second, 43% in
  the third. The villain survives one game in six. All four numbers are inside their targets.
- **Skill counts, but nobody is out of it.** Whoever leads at halfway wins 46% of games (pure chance would be 25%). Whoever is
  last after the first challenge still finishes in the top two 40% of the time.
- **No house, villain or opening is a trap.** The four houses win between 23% and 27%. All five villains fall in 79–87% of games.
- **The finale does not decide everything.** It is worth about 8 of a typical 48 Glow, and its swing is half of the evening's.
- **Of the 24 targets, 12 pass outright, 9 pass in part, 3 miss.** Section 3 lists them; section 6 says which misses matter.
  None of them makes the game unfair or unfinishable. The two that a table of people is most likely to feel are noted there.
- **The villain's health stays as it is.** Section 4 has the options that were measured; the owner chose to keep it
  (29 December: "Keep it. Leave the villain as it is; no change to the game").

## 2. What was simulated

| Run | Games | Purpose |
|---|---|---|
| All 24 targets (`--bands`) | 34,400 | 8,000 mixed tables, 2,000 tables of four Experts, and 24,400 in the special set-ups some targets need |
| Villain's health | 27,000 | 3 sizes × 3 kinds of table × 3,000 |
| Other player counts and lengths | 12,000 | 2, 3, 5 and 6 players at 7 challenges; 4 players at 3 and at 5 challenges; 2,000 each |
| Full checks (`--check`) | 20,000 | 4,000 at each of 2, 3, 4, 5 and 6 players, with the invariant and secrecy checkers on every action |

A "mixed" table is 4 different strategies drawn from the 8 in RULES §15. "Experts" is four copies of the strongest computer
player. The rulebook asks for 100,000 games per set-up; these runs are 800 to 8,000. At 8,000 games a percentage is good to
about ±1 point, at 2,000 to about ±2, so a "miss by 1 point" below is within the noise.
Raw output: `dev/balance/final7/` (`bands7.md`, `baseline_all8_4p_3000.md`, `summary.md`, and `run.sh`, which reproduces it all).

## 3. The 24 targets at 7 challenges

| | Target | Band | Mixed tables | Four Experts | Verdict |
|---|---|---|---|---|---|
| H1 | Spire: Glide / Dive / Slipstream share; Dive minus Glide | each 15–60%; within 1 | 34 / 36 / 31%; 1.4 | 25 / 36 / 39%; 1.3 | part |
| H2 | Pantry: golem wakes; rounds; real choices | 15–35%; 3.0–4.5; ≥ 2 | 25%; 3.3; 2.7 | 36%; 3.6; 2.8 | pass |
| H3 | Cauldron: Glow with 4+ ingredients minus none; Perfect 20 | ≤ 1.0; 15–35% | 1.06; 26% | 1.17; 41% | part |
| H4 | Duel: positions with a mixed best split; best fixed split wins | ≥ 30%; ≤ 45% | – | 47%; 40% | pass |
| H5 | Market: bids track value; nobody bids; commonest bid | ρ ≥ 0.5; 10–40%; ≤ 50% | 0.74; 0.1%; 26% | 0.87; 0%; 26% | part |
| H6 | Warding: holds per wave; everyone gives the same | 45–65%; under 60% | 66%; 18% | 50%; 1% | pass (Experts) |
| H7 | Beast: guesses in round 1; right guesses; Test gain | 10–40%; 35–60%; ≤ 2 | 16%; 63%; 1.8 | 0%; 55%; 1.5 | part |
| H8 | Tug: everyone scores the same | ≤ 15% | 3% | 6% | pass |
| H9 | Finale: plans in real use; a plan that beats itself | ≥ 3 plans over 10%; none | 4 plans; none | 3 plans; none | pass |
| H10 | Heart falls in toll 1 / 2 / 3 / survives | ≤ 5 / 30–50 / 35–55 / 5–20% | 3.7 / 32.9 / 42.8 / 16.9% | 2.9 / 31.7 / 51.6 / 10.3% | pass |
| H11 | Finale swing ÷ evening swing; Last Light holder wins | ≤ 0.70; ≤ 40% | 0.50; 34% | 0.54; 38% | pass |
| H12 | Halfway leader wins; leader after challenge 1 wins | 45–60%; 30–40% | 46%; 34% | 44%; 33% | pass |
| H13 | Glow from potions (mean, top 5%); Engine player wins | ≤ 4, ≤ 8; ≤ 35% | 0.3, 2; 29% | 0.3, 2 | pass |
| H14 | Ambitions met; holder against the same players without it | 20–65%; ±4 points | 33–66% by Ambition; −5 to +5 | 34–88% | part |
| H15 | Houses | 22–28% each | 22.7–27.2% | 23.6–26.8% | pass |
| H16 | Last after challenge 1 reaches top 2; an Underdog die is worth | ≥ 25%; 1.2–2.0 Glow | 40%; 1.7 | 44%; 1.7 | pass |
| H17 | Games turned by a player who cannot win | ≤ 5% | 1.9% | 1.8% | pass |
| H18 | Glow the leader loses to hexes per challenge (mean, worst 1%) | ≤ 1.0, ≤ 4 | 0.09, 3 | 0.02, 0 | pass |
| H19 | An absent player's Ghost against three Experts | 3–8%, never above Random | 8.9% (Random 1.9%) | | miss |
| H20 | Runes: contested claims; Run of 4 or Four of a Kind | 20–45%; ≤ 10% | 51%; 7% | 37%; 21% | part |
| H21 | Random against three Experts; Expert against three Cautious | 5–12%; ≤ 45% | 1.9%; 50% | | miss |
| H22 | Keeper wins; Keeper's Glow from the creature | ≤ 30%; ≤ 6 | 40%; 3.4 | 41%; 3.6 | part |
| H23 | Dusk at the finale, per villain | 4–9 each | 3.8 (Choir) to 8.0 (Crown) | 2.8 to 6.3 | part |
| H24 | Decisions per player-minute; minutes if every timer runs out; unused reroll windows | ≥ 2; 24–32; under 50% | 2.9; 37.9; 26% | 2.9; 37.9; 27% | part |

Also asked by the rulebook: in mixed tables no strategy should win more than 35% (the Expert 38%). The Expert wins 42.5%;
the others are between 21% and 30%, and Random 2.6%. **Miss by 4.5 points.** It means the strongest computer player is a little
too far ahead of the other computer players, not that one way of playing beats all others: four Experts against each other
pass the finale and bluffing targets above.

## 4. The villain's health: decided, no change

**The rule now.** The Heart is 6.5 per Moon die that the table holds (a little more or less per villain), plus the players
times Dusk. The aim: the bell should rarely break in toll 1, break in toll 2 in at most half of games, and the villain should
survive at most one game in five.

**Measured, 3,000 games per cell. Heart falls in toll 1 / toll 2 / toll 3 / villain survives:**

| Heart per die | Mixed tables | Four "balanced" players | Four Experts |
|---|---|---|---|
| **6.5 (now)** | 3.4 / 32.8 / 42.6 / **17.4%**: all four in band | 1.3 / **53.5** / 33.3 / 9.4%: toll 2 too often, toll 3 just short | 2.7 / 32.0 / 52.0 / 10.1%: all four in band |
| 6.75 | 2.6 / **27.3** / 44.8 / **21.4%**: two out of band | 0.8 / 47.7 / 36.1 / 12.7%: all four in band | 2.1 / **27.6** / 53.3 / 13.5%: one out of band |
| 7.0 | 2.0 / **22.1** / 44.7 / **27.6%**: two out of band | 0.5 / 40.4 / 39.3 / 17.0%: all four in band | 1.7 / **22.4** / 54.3 / 17.5%: one out of band |

**The options.**
1. **Leave it at 6.5.** Mixed tables and Experts meet every target. Only a table of four identical "balanced" players misses:
   the bell breaks in toll 2 in 53.5% of their games (target 50% at most).
2. **Raise it to 6.75.** That fixes the four-identical-players table, and breaks two targets at mixed tables: the villain then
   survives 21% of games and toll 2 drops under 30%.
3. **Raise it to 7.0.** The same, more strongly: the villain survives more than one mixed game in four.

**Decided on 29 December by the owner: option 1, leave it.** This was also the recommendation. A family is a mixed table, not four copies of one fixed plan, and at mixed tables the
present number is the only one of the three that passes everything. A stronger villain would send more evenings home without
the bell breaking, which is the less satisfying ending. If, after a few real evenings, the bell seems to break too early too
often, 6.75 is the next step and costs one number in `Engine.K` (`HEART_PER_DIE`).

## 5. Other player counts and lengths (mixed tables, 2,000 games each)

| Table | Heart falls in toll 1 / 2 / 3 / survives | Halfway leader wins | Last after challenge 1 reaches top 2 | Minutes if every timer runs out |
|---|---|---|---|---|
| 2 players, 7 challenges | 10.7 / 28.8 / 32.6 / 24.9% | 71% (chance: 50%) | (always: there are two places) | 36.6 |
| 3 players, 7 challenges | 5.7 / 32.0 / 39.0 / 19.7% | 57% (chance: 33%) | 59% | 37.5 |
| **4 players, 7 challenges** | 3.4 / 32.8 / 42.6 / 17.4% | 46% (chance: 25%) | 40% | 37.9 |
| 5 players, 7 challenges | 2.5 / 34.1 / 46.2 / 13.3% | 43% (chance: 20%) | 32% | 38.1 |
| 6 players, 7 challenges | 1.1 / 33.5 / 48.9 / 12.6% | 34% (chance: 17%) | 30% | 38.2 |
| 4 players, 5 challenges | 4.5 / 36.4 / 41.7 / 14.2% | 45% | 40% | 28.5 |
| 4 players, 3 challenges | 5.6 / 36.0 / 42.1 / 13.3% | 44% | 38% | 19.1 |

Three to six players, and all three lengths, behave like the 4-player game. **Two players is the outlier:** the bell breaks in
the first toll in one game in nine, and the villain survives one game in four, because with only two pouches of dice one
lucky or unlucky throw is a large share of the Heart. It is playable and fair to both, but swingier.

## 6. What the misses mean

**Would be felt at a real table**
- **H24, length.** If every timer ran out, a Full evening would take 37.9 minutes of play; the target of 24–32 was written
  for 5 challenges (28.5 there, in band). Steps end as soon as everybody has locked in. A table that uses 60% of each timer
  plays for about 25 minutes; with the lobby, the first explanations and the ending, expect 35 to 45 minutes.
- **H14, Ambitions are not equally hard.** Across all players, Alchemist is met in 33% of games and Comeback in 66%; an
  Ambition is worth 6 Glow. Players keep one of two offered, which softens it. A holder of Alchemist wins 5 points less often
  than the same players do otherwise, the worst case.
- **H19, the Ghost.** A seat played by the Ghost wins 8.9% against three Experts. The target wanted it under 8% and never
  above a random player (1.9%). The Ghost plays the Cautious strategy so that an absent player's evening is not thrown away;
  it cannot be both sensible and as weak as random. A player who leaves still loses more than nine games in ten.

**Targets that the previous lead judged to be set wrong, with the evidence in one sentence each**
- **H5, "nobody bids on a Lot in 10–40% of auctions" (measured 0.1%).** Every Lot is worth more than the half Glow a kept
  Moonbeam pays, so somebody always bids; bids still follow value (ρ 0.74), which is what the target was for.
- **H7, "10–40% guess in round 1" (Experts 0%).** A blind guess is right one time in six for 9 points, which an Expert never
  takes; people with a hunch do, and the mixed tables sit at 16%.
- **H21, "a random player wins 5–12% against Experts" (1.9%).** Over 7 challenges and a finale, picking at random loses to
  three good players almost every time; reaching 5% would need a game with less skill in it.
- **H22, "the Keeper wins at most 30%" (40%).** The creature's gifts and Keeper's Pride are worth 3.4 Glow a game against a
  winning margin of 6.3; the Keeper wins often mainly because whoever is doing well has the ingredients to feed it.
- **H23, "Dusk 4–9 for every villain" (Hollow Choir 3.8).** The Choir has no evening rule that raises Dusk; its Heart is made
  0.5 per die larger instead, and it falls in 81% of games like the others.

**Small or inside the noise**
- **H1** Dive beats Glide by 1.4 a lap (limit 1); all three moves are used about a third of the time.
- **H3** Players holding 4 or more ingredients score 1.06 Glow more in the Cauldron than players holding none (limit 1.0).
  Four Experts stir a Perfect 20 in 41% of contests (limit 35%); mixed tables 26%.
- **H6** At mixed tables the ward holds 65.7% of waves (limit 65%); Experts 49.5%.
- **H20** Runes are contested in 51% of claims at mixed tables (limit 45%); Experts 37%, but they weave a Run of 4 or Four of a
  Kind in 21% of games (limit 10%).
- **H12** Four Experts: the halfway leader wins 43.9% (target 45–60%); mixed tables 46.4%.
- **Expert against three Cautious players wins 50%** (limit 45%).

## 7. Where the Glow comes from (mixed tables, 3,000 games)

| Source | Glow per player | Share |
|---|---|---|
| Challenge placings | 25.9 | 53% |
| Bounties (finishing above the Brightest) | 2.3 | 5% |
| Midnight Market: kept Moonbeams and Lots | 2.3 | 5% |
| Corridor doors and passages | 4.1 | 8% |
| Spells, potions, creature gifts | 2.2 | 4% |
| Secret Ambition (met in 45% of cases) | 2.7 | 6% |
| Keeper's Pride | 0.7 | 1% |
| The Long Bell: Valour 6.3, Shards 0.9, Last Light 0.8, unspent dice 0.4 | 8.4 | 17% |
| **Total** | **48.5** | |

A typical winner scores about 58 and wins by about 6. The player with the most Glow from the finale wins the game 38% of the
time; the Last Light holder 35%.

## 8. The finale's bluff (H9)

Six fixed plans were played against each other, 200 games per pairing. No plan is the best answer to itself, so there is
nothing to "solve". Holding back is the best or nearly the best reply to every other plan (8.9–9.9 Glow from the finale); but against a
table that all holds back, committing with judgement earns more (10.8 against 8.9). Experts make the first, second or last toll their
main one in 44%, 27% and 20% of finales. One extra Moon die is worth 1.0–1.2 Glow given at random, and 1.7 when it comes from
the Underdog rule, because it goes to somebody who is behind.

## 9. History

The engine audit (22 mismatches fixed, 474 tests), the tuning from v2.0 to v2.1 and the changes made for 7 challenges are
listed at the top of `RULES.md` and in `HANDOFF_ENGINE.md`. The step-by-step tuning data is in `dev/balance/` (`chain.txt`,
`abl1.txt`, `bands1.md` for 5 challenges, `len7/` for the Heart per villain); `dev/balance/BALANCE_draft.md` is an unfinished
5-challenge draft that this report supersedes.

## 10. To reproduce

    cd mistlecroft
    node tools/sim.js --bands --games 8000 --length long --md /tmp/bands7.md          # section 3 (about 20 minutes)
    node tools/sim.js --games 3000 --mix all8 --length long --set HEART_PER_DIE=6.75   # section 4; also --mix balanced, --mix expert
    node tools/sim.js --games 2000 --mix all8 --length long --players 2                # section 5
    node tools/sim.js --games 4000 --mix all8 --length long --players 6 --check        # the full checks
