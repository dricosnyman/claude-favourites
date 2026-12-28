# Bands H1–H24: 4 players, 20000 mixed games

mixed: 20000 games, stuck 0, refused 0, invariant violations 0
experts: 5000 games, stuck 0, refused 0, invariant violations 0
kingmaking: 2000 games, stuck 0, refused 0, invariant violations 0
Win rates in mixed tables: expert 39.5%, ambition 32.5%, engine 28.0%, greedy 27.2%, aggressor 24.4%, hoarder 24.1%, cautious 20.2%, random 3.8% (no strategy above 35%, Expert 38%).

| ID | metric | band | mixed tables | | four Experts | |
|---|---|---|---|---|---|---|
| H1 | Spire Glide / Dive / Slip share; mean lap | each 15–60%; Glide within 1 of Dive | 33.4% / 35.8% / 30.8%; 12.0 / 13.3 / 12.7 | part (3/4) | 25.4% / 35.6% / 39.0%; 12.6 / 13.6 / 13.0 | part (3/4) |
| H2 | Pantry wake rate; rounds per raid; real choices per player | 15–35%; 3.0–4.5; ≥ 2.0 | 24.6%; 3.3; 2.7 | pass | 35.6%; 3.6; 2.8 | part (2/3) |
| H3 | Cauldron Glow holding 0/1/2/3/4+ ingredients; Perfect 20 rate | 4+ minus 0 ≤ 1.0; 15–35% | 3.51 / 4.09 / 4.22 / 4.51 / 4.56; 26.0% | part (1/2) | 3.63 / 4.08 / 4.16 / 4.63 / 4.96; 39.4% | miss |
| H4 | Duel positions whose equilibrium split is mixed | ≥ 30% | – |  | 46.8% | pass |
| H4 | fixed splits against an Expert, share of duels won: high 40.6%, low 37.6%, random 39.1% (band ≤ 45%) | | | | | |
| H5 | Market ρ(Lot value, winning bid); no-bid share; most common bid | ρ ≥ 0.5; 10–40%; ≤ 50% | 0.75; 0.1%; 3 (26.0%) | part (2/3) | 0.88; 0.0%; 2 (25.4%) | part (2/3) |
| H6 | Warding hold rate per wave; waves where all commit the same; Light committed 0/1/2/3/4 | 45–65%; (cut if > 60%) | 64.1%; 18.4%; 5.1% / 5.6% / 24.8% / 59.6% / 4.9% | pass | 48.5%; 1.0%; 15.9% / 23.8% / 16.7% / 20.2% / 23.3% | pass |
| H6 | Glow of always 0 / 2 / 3 Light against three Experts: 4.44 v 4.24, 2.87 v 4.78, 3.00 v 4.71 | | | | | |
| H7 | Beast round-1 guesses; correct guesses; Test gain (points) | 10–40%; 35–60%; ≤ +2 | 15.8%; 62.5%; 1.92 | part (2/3) | 0.0%; 54.2%; 1.50 | part (2/3) |
| H8 | Tugs where every player scores the same | ≤ 15% | 2.6% | pass | 6.6% | pass |
| H9 | Finale plans played | ≥ 3 plans with ≥ 10% | early 49.6%, middle 18.4%, spreads 16.8%, late 10.4%, holds back 4.0%, last 0.8% | pass | early 41.9%, middle 29.6%, late 19.3%, spreads 4.8%, holds back 3.8%, last 0.6% | pass |
| H10 | Heart falls in toll 1 / 2 / 3 / survives | ≤ 5% / 30–50% / 35–55% / 5–20% | 6.0% / 39.1% / 38.4% / 13.5% | part (3/4) | 3.7% / 36.9% / 47.3% / 9.1% | pass |
| H11 | sd(finale Glow) / sd(pre-finale Glow); Last Light holder wins | ≤ 0.70; ≤ 40% | 3.7 / 6.1 = 0.60; 37.8% | pass | 3.6 / 5.6 = 0.65; 40.8% | part (1/2) |
| H12 | Halfway leader wins; leader after challenge 1 wins | 45–60%; 30–40% | 44.7%; 33.8% | part (1/2) | 43.0%; 32.7% | part (1/2) |
| H13 | Glow from potions per player (mean, p95); Engine bot win rate | ≤ 4, ≤ 8; ≤ 35% | 0.22, 2; 28.0% | pass | 0.20, 2; not seated | pass |
| H14 | Ambition achieved: Ambition bot / other bots (min–max); worst holder deviation | 35–65% / 20–55%; ±4 pp | 35–68.2% / 30–58.2%; -3.2 pp (steady) | part (3/5) | not seated / 27–73.8%; -5.2 pp (steady) | part (1/3) |
| H15 | House win rates | ±3 pp of 25% | emberwick 27.2%, tidewell 24.1%, stormcrest 25.1%, fernhollow 23.2% | pass | emberwick 26.7%, tidewell 23.4%, stormcrest 26.2%, fernhollow 24.0% | pass |
| H16 | Last after challenge 1 reaches top 2; extra finale Glow per Underdog die (1 / 2 dice) | ≥ 25%; 1.2–2.0 | 40.2%; 1.77 / 1.42 | pass | 43.4%; 1.89 / 1.68 | pass |
| H16 | one extra Resolve die given at random is worth 1.02 Glow (Experts 1.18; band 1.2–2.0) | | | | | |
| H17 | Games flipped by a targeted action of a player under 5% equity; such actions per game | ≤ 5% | 0.8%; 0.54 | pass | 1.4%; 0.75 | pass |
| H18 | Glow the Brightest loses to hexes per challenge (mean / p99) | ≤ 1.0 / ≤ 4 | 0.08 / 3 | pass | 0.02 / 1 | pass |
| H19 | Ghost against 3 Experts; Random against the same | 3–8%, never above Random | 9.6%; 3.1% | miss | | |
| H20 | Rune contested claims; weaves with a Run of 4 or Four of a Kind | 20–45%; ≤ 10% | 50.3%; 6.9% | part (1/2) | 36.0%; 21.3% | part (1/2) |
| H21 | Random against 3 Experts; Expert against 3 Cautious | 5–12%; ≤ 45% | 3.1%; 45.9% | 0/2 | | |
| H22 | Keeper win rate; Keeper's Pride + creature Glow per game | ≤ baseline + 5 pp; ≤ 6 | 39.6%; 2.86 | part (1/2) | 41.2%; 3.14 | part (1/2) |
| H23 | Mean Dusk at the finale per villain | 4–9 each | choir 2.7, crown 6.6, gloam 10.8, moth 5.0, warden 3.6 | part (2/5) | choir 2.5, crown 4.3, gloam 10.3, moth 4.4, warden 3.0 | part (2/5) |
| H24 | Decisions per player-minute (at 60% of timers); timer minutes if all run out; Tweak windows nobody used | ≥ 2.0; 24–32; < 50% empty | 2.9; 28.4; 27.7% | pass | 2.9; 28.5; 28.6% | pass |

Equity temperature per stage (fitted): 2, 10, 7.5, 6.5, 5.5, 5.

### H9: finale commitment plans, best-response matrix (4 players, 500 games per cell, all other play "balanced")

Cell = my mean finale Glow (my game win rate) when I play the row plan and every rival plays the column plan. **Bold** = best reply to that column.

| me \ field | spread | smart | allin | burst | late | nash |
|---|---|---|---|---|---|---|
| spread | 8.3 (25%) | 7.6 (21%) | 8.1 (27%) | 7.5 (23%) | 9.9 (32%) | 7.7 (24%) |
| smart | 8.3 (28%) | 8.1 (25%) | 7.8 (27%) | 8.4 (27%) | **10.1 (35%)** | 8.0 (22%) |
| allin | 8.0 (27%) | 8.2 (24%) | 7.2 (25%) | 7.8 (23%) | 8.3 (26%) | 7.7 (21%) |
| burst | 8.7 (29%) | 8.0 (26%) | 7.2 (24%) | 7.8 (25%) | 9.9 (36%) | 8.1 (23%) |
| late | **9.4 (34%)** | **9.1 (30%)** | **8.4 (29%)** | **8.9 (30%)** | 8.3 (25%) | **9.0 (29%)** |
| nash | 8.9 (28%) | 8.7 (28%) | 8.4 (30%) | 8.9 (29%) | 8.9 (29%) | 8.2 (25%) |

Plans that are a best reply to themselves (pure symmetric equilibria): none.
Heart falls in toll 1/2/3 when everyone plays the same plan — spread: 1%/43%/45%; smart: 3%/61%/27%; allin: 87%/0%/0%; burst: 17%/76%/0%; late: 0%/0%/81%; nash: 2%/36%/48%.
