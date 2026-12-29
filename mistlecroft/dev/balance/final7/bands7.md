# Bands H1–H24: 4 players, 8000 mixed games

mixed: 8000 games, stuck 0, refused 0, invariant violations 0
experts: 2000 games, stuck 0, refused 0, invariant violations 0
kingmaking: 800 games, stuck 0, refused 0, invariant violations 0
Win rates in mixed tables: expert 42.5%, ambition 30.4%, engine 28.5%, greedy 27.6%, aggressor 25.7%, hoarder 21.4%, cautious 21.2%, random 2.6% (no strategy above 35%, Expert 38%).

| ID | metric | band | mixed tables | | four Experts | |
|---|---|---|---|---|---|---|
| H1 | Spire Glide / Dive / Slip share; mean lap | each 15–60%; Glide within 1 of Dive | 33.6% / 35.8% / 30.6%; 12.1 / 13.5 / 12.8 | part (3/4) | 25.0% / 36.4% / 38.6%; 12.5 / 13.8 / 13.2 | part (3/4) |
| H2 | Pantry wake rate; rounds per raid; real choices per player | 15–35%; 3.0–4.5; ≥ 2.0 | 25.2%; 3.3; 2.7 | pass | 35.6%; 3.6; 2.8 | part (2/3) |
| H3 | Cauldron Glow holding 0/1/2/3/4+ ingredients; Perfect 20 rate | 4+ minus 0 ≤ 1.0; 15–35% | 3.48 / 4.11 / 4.24 / 4.46 / 4.54; 26.4% | part (1/2) | 3.58 / 4.08 / 4.21 / 4.68 / 4.75; 40.8% | miss |
| H4 | Duel positions whose equilibrium split is mixed | ≥ 30% | – |  | 46.5% | pass |
| H4 | fixed splits against an Expert, share of duels won: high 40.4%, low 36.8%, random 38.3% (band ≤ 45%) | | | | | |
| H5 | Market ρ(Lot value, winning bid); no-bid share; most common bid | ρ ≥ 0.5; 10–40%; ≤ 50% | 0.74; 0.1%; 3 (26.2%) | part (2/3) | 0.87; 0.0%; 2 (26.3%) | part (2/3) |
| H6 | Warding hold rate per wave; waves where all commit the same; Light committed 0/1/2/3/4 | 45–65%; (cut if > 60%) | 65.7%; 18.3%; 5.3% / 5.8% / 24.6% / 59.3% / 5.0% | part (1/2) | 49.5%; 1.0%; 16.1% / 25.4% / 16.0% / 19.0% / 23.5% | pass |
| H6 | Glow of always 0 / 2 / 3 Light against three Experts: 4.45 v 4.23, 2.86 v 4.78, 3.02 v 4.70 | | | | | |
| H7 | Beast round-1 guesses; correct guesses; Test gain (points) | 10–40%; 35–60%; ≤ +2 | 16.0%; 62.8%; 1.84 | part (2/3) | 0.0%; 55.2%; 1.53 | part (2/3) |
| H8 | Tugs where every player scores the same | ≤ 15% | 3.0% | pass | 5.9% | pass |
| H9 | Finale plans played | ≥ 3 plans with ≥ 10% | early 47.0%, spreads 21.2%, middle 16.2%, late 11.6%, holds back 2.9%, last 1.0% | pass | early 43.8%, middle 26.5%, late 20.3%, spreads 5.8%, holds back 2.9%, last 0.6% | pass |
| H10 | Heart falls in toll 1 / 2 / 3 / survives | ≤ 5% / 30–50% / 35–55% / 5–20% | 3.7% / 32.9% / 42.8% / 16.9% | pass | 2.9% / 31.7% / 51.6% / 10.3% | pass |
| H11 | sd(finale Glow) / sd(pre-finale Glow); Last Light holder wins | ≤ 0.70; ≤ 40% | 3.8 / 7.5 = 0.50; 34.4% | pass | 3.8 / 6.9 = 0.54; 37.6% | pass |
| H12 | Halfway leader wins; leader after challenge 1 wins | 45–60%; 30–40% | 46.4%; 34.3% | pass | 43.9%; 32.7% | part (1/2) |
| H13 | Glow from potions per player (mean, p95); Engine bot win rate | ≤ 4, ≤ 8; ≤ 35% | 0.30, 2; 28.5% | pass | 0.29, 2; not seated | pass |
| H14 | Ambition achieved: Ambition bot / other bots (min–max); worst holder deviation | 35–65% / 20–55%; ±4 pp | 29–82.0% / 33–67.2%; -4.4 pp (alchemist) | part (1/5) | not seated / 34–87.8%; 7.2 pp (collector) | part (1/3) |
| H15 | House win rates | ±3 pp of 25% | emberwick 27.2%, tidewell 24.9%, stormcrest 24.9%, fernhollow 22.7% | pass | emberwick 25.8%, tidewell 24.0%, stormcrest 26.8%, fernhollow 23.6% | pass |
| H16 | Last after challenge 1 reaches top 2; extra finale Glow per Underdog die (1 / 2 dice) | ≥ 25%; 1.2–2.0 | 40.0%; 1.72 / 1.36 | pass | 44.2%; 1.74 / 1.60 | pass |
| H16 | one extra Resolve die given at random is worth 1.15 Glow (Experts 1.00; band 1.2–2.0) | | | | | |
| H17 | Games flipped by a targeted action of a player under 5% equity; such actions per game | ≤ 5% | 1.9%; 1.00 | pass | 1.8%; 1.15 | pass |
| H18 | Glow the Brightest loses to hexes per challenge (mean / p99) | ≤ 1.0 / ≤ 4 | 0.09 / 3 | pass | 0.02 / 0 | pass |
| H19 | Ghost against 3 Experts; Random against the same | 3–8%, never above Random | 8.9%; 1.9% | miss | | |
| H20 | Rune contested claims; weaves with a Run of 4 or Four of a Kind | 20–45%; ≤ 10% | 50.9%; 6.7% | part (1/2) | 36.7%; 20.5% | part (1/2) |
| H21 | Random against 3 Experts; Expert against 3 Cautious | 5–12%; ≤ 45% | 1.9%; 50.1% | 0/2 | | |
| H22 | Keeper win rate; Keeper's Pride + creature Glow per game | ≤ baseline + 5 pp; ≤ 6 | 40.3%; 3.36 | part (1/2) | 41.3%; 3.59 | part (1/2) |
| H23 | Mean Dusk at the finale per villain | 4–9 each | choir 3.8, crown 8.0, gloam 6.3, moth 7.2, warden 5.2 | part (4/5) | choir 2.8, crown 5.0, gloam 4.9, moth 6.3, warden 4.8 | part (4/5) |
| H24 | Decisions per player-minute (at 60% of timers); timer minutes if all run out; Tweak windows nobody used | ≥ 2.0; 24–32; < 50% empty | 2.9; 37.9; 26.2% | part (2/3) | 2.9; 37.9; 27.4% | part (2/3) |

Equity temperature per stage (fitted): 2, 10, 8.5, 7.5, 6.5, 6, 5.5, 5.

### H9: finale commitment plans, best-response matrix (4 players, 200 games per cell, all other play "balanced")

Cell = my mean finale Glow (my game win rate) when I play the row plan and every rival plays the column plan. **Bold** = best reply to that column.

| me \ field | spread | smart | allin | burst | late | nash |
|---|---|---|---|---|---|---|
| spread | 8.8 (25%) | 8.3 (20%) | 9.0 (27%) | 7.9 (25%) | 10.7 (33%) | 8.0 (22%) |
| smart | 9.0 (27%) | 8.7 (25%) | 8.8 (26%) | 8.7 (22%) | **10.8 (37%)** | 8.6 (28%) |
| allin | 8.3 (33%) | 7.9 (21%) | 7.6 (25%) | 8.3 (28%) | 9.0 (26%) | 8.3 (25%) |
| burst | 9.2 (27%) | 8.6 (22%) | 8.3 (21%) | 8.4 (25%) | 10.6 (29%) | 8.6 (25%) |
| late | 9.9 (32%) | **9.8 (33%)** | 9.5 (29%) | **9.4 (29%)** | 8.9 (25%) | **8.9 (27%)** |
| nash | **10.1 (25%)** | 9.2 (27%) | **9.5 (34%)** | 9.3 (28%) | 9.9 (28%) | 8.8 (25%) |

Plans that are a best reply to themselves (pure symmetric equilibria): none.
Heart falls in toll 1/2/3 when everyone plays the same plan — spread: 1%/37%/45%; smart: 1%/60%/29%; allin: 81%/0%/0%; burst: 13%/78%/0%; late: 0%/0%/81%; nash: 2%/31%/52%.
