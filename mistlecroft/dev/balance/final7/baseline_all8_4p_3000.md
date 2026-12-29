## Simulation: 3000 games, 4 players, mix `all8`, overrides `HEART_PER_DIE=6.5`

Completed 3000, stuck/crashed 0, bot actions refused 0, invariant violations 0. 59 games/s.

### Win rate per strategy (baseline 25.0%)
| strategy | seats | wins | win rate |
|---|---|---|---|
| expert | 1516 | 650 | 42.9% |
| ambition | 1509 | 461 | 30.6% |
| engine | 1503 | 427 | 28.4% |
| greedy | 1463 | 415 | 28.4% |
| aggressor | 1457 | 358 | 24.6% |
| hoarder | 1529 | 328 | 21.5% |
| cautious | 1504 | 321 | 21.3% |
| random | 1519 | 40 | 2.6% |

### Glow per player by source (mean)
| source | mean Glow | share |
|---|---|---|
| awards | 25.88 | 53.3% |
| valor | 6.31 | 13.0% |
| doors | 2.86 | 5.9% |
| ambition | 2.70 | 5.6% |
| bounty | 2.30 | 4.7% |
| market | 2.13 | 4.4% |
| spells | 1.70 | 3.5% |
| passages | 1.25 | 2.6% |
| shards | 0.92 | 1.9% |
| lastLight | 0.83 | 1.7% |
| keeper | 0.68 | 1.4% |
| unspent | 0.35 | 0.7% |
| potions | 0.30 | 0.6% |
| lots | 0.20 | 0.4% |
| creature | 0.15 | 0.3% |
| **total** | **48.5** | winner mean 57.8, 1st–2nd margin 6.3 |

### Key rates versus the RULES §15 targets
| metric | simulated | target |
|---|---|---|
| Halfway leader (unique) wins | 45.6% | 45–60% |
| Leader after challenge 1 (unique) wins | 34.0% | 30–40% |
| Last after challenge 1 finishes top 2 | 40.1% | ≥ 25% |
| Most finale Glow wins the game | 37.7% | (no band) |
| Last Light winner wins the game | 35.1% | ≤ 40% |
| Heart falls | 82.6% | 80–95% |
| …in toll 1 / 2 / 3 / 4 (of games) | 3.4% / 32.8% / 42.6% / 3.8% | ≤ 5% / 30–50% / 35–55% |
| Final roll-off needed | 0.0% | rare |

### Challenges
| challenge | games | mean score | mean spread (max−min) | 1st-place ties | game winner placed 1st | winner Glow − others | top strategy share of 1sts |
|---|---|---|---|---|---|---|---|
| beast | 1644 | 3.4 | 5.7 | 40.6% | 52.4% | 0.95 | expert 15.6% |
| cauldron | 2086 | 15.9 | 9.8 | 14.1% | 46.9% | 1.39 | expert 19.1% |
| duel | 2147 | 8.9 | 8.2 | 15.1% | 46.2% | 1.34 | expert 16.1% |
| market | 1681 | 7.3 | 6.4 | 67.2% | 41.5% | -0.34 | cautious 22.3% |
| mirrors | 1692 | 30.3 | 42.7 | 1.9% | 39.7% | 1.16 | greedy 16.2% |
| pantry | 2076 | 12.8 | 14.4 | 6.0% | 44.0% | 1.38 | greedy 21.3% |
| rune | 1678 | 15.6 | 16.6 | 2.0% | 41.1% | 1.18 | expert 25.9% |
| spire | 2083 | 38.4 | 18.5 | 0.3% | 40.7% | 1.15 | greedy 17.3% |
| tug | 2114 | 5.2 | 5.6 | 22.9% | 42.9% | 0.97 | cautious 16.0% |
| wager | 2130 | 5.7 | 7.2 | 32.6% | 52.3% | 1.26 | greedy 18.8% |
| warding | 1669 | 7.8 | 2.5 | 33.0% | 45.7% | 0.74 | greedy 19.2% |

Mean Glow from each challenge by strategy (awards, Lots, Bounty and spells):
| challenge | aggressor | ambition | cautious | engine | expert | greedy | hoarder | random |
|---|---|---|---|---|---|---|---|---|
| beast | 5.19 | 5.06 | 4.75 | 4.72 | 4.67 | 3.31 | 4.60 | 3.80 |
| cauldron | 5.17 | 4.96 | 4.38 | 4.91 | 5.39 | 5.30 | 4.61 | 2.39 |
| duel | 4.85 | 4.90 | 4.50 | 4.87 | 5.21 | 5.03 | 4.48 | 2.82 |
| market | 4.23 | 4.40 | 5.23 | 4.57 | 2.98 | 3.11 | 4.33 | 4.35 |
| mirrors | 5.18 | 5.07 | 4.35 | 4.61 | 4.77 | 5.12 | 4.18 | 4.34 |
| pantry | 5.18 | 5.12 | 3.99 | 4.71 | 5.32 | 5.41 | 4.38 | 2.84 |
| rune | 4.69 | 4.75 | 4.40 | 4.42 | 6.23 | 5.13 | 4.24 | 4.14 |
| spire | 4.94 | 4.88 | 4.19 | 4.62 | 5.08 | 5.46 | 4.03 | 4.51 |
| tug | 4.66 | 4.80 | 5.24 | 4.71 | 4.82 | 4.39 | 4.89 | 3.29 |
| wager | 4.89 | 4.71 | 4.41 | 4.45 | 4.82 | 5.29 | 4.38 | 2.58 |
| warding | 4.78 | 4.16 | 5.13 | 4.35 | 4.36 | 5.27 | 4.15 | 4.56 |

### Ambitions
| ambition | held | achieved | holder win rate | versus the same bots on average | achieved by policy |
|---|---|---|---|---|---|
| alchemist | 880 | 33.1% | 20.7% | -5.0 pp | ambition 31.3%, aggressor 43.5%, hoarder 21.3%, random 34.3%, greedy 53.5%, engine 25.2%, expert 36.6%, cautious 18.6% |
| beastfriend | 1436 | 45.0% | 30.4% | 4.7 pp | ambition 70.7%, aggressor 34.8%, hoarder 39.9%, random 13.9%, greedy 29.3%, engine 57.9%, expert 65.3%, cautious 40.9% |
| bountyhunter | 897 | 34.2% | 24.2% | -1.7 pp | ambition 38.3%, aggressor 31.9%, hoarder 30.6%, random 25.0%, greedy 33.0%, engine 38.7%, expert 34.6%, cautious 39.6% |
| champion | 1346 | 40.9% | 28.2% | 2.7 pp | ambition 44.1%, aggressor 47.5%, hoarder 36.7%, random 11.0%, greedy 48.0%, engine 42.2%, expert 48.9%, cautious 45.3% |
| collector | 488 | 41.0% | 23.0% | -0.2 pp | ambition 80.0%, aggressor 26.7%, hoarder 36.4%, random 5.6%, greedy 40.8%, engine 43.3%, expert 94.9%, cautious 30.6% |
| comeback | 243 | 65.8% | 18.9% | 1.8 pp | ambition 66.7%, aggressor 70.4%, hoarder 79.3%, random 61.5%, greedy 75.9%, engine 66.7%, expert 66.7%, cautious 50.0% |
| daredevil | 1205 | 57.7% | 28.2% | 3.4 pp | ambition 65.5%, aggressor 57.6%, hoarder 56.9%, random 45.0%, greedy 54.4%, engine 66.1%, expert 57.9%, cautious 57.1% |
| dawnbringer | 542 | 44.3% | 21.4% | -3.3 pp | ambition 65.2%, aggressor 41.8%, hoarder 38.0%, random 20.3%, greedy 32.0%, engine 45.1%, expert 69.7%, cautious 48.3% |
| gambler | 539 | 58.6% | 24.5% | 1.9 pp | ambition 71.4%, aggressor 72.0%, hoarder 43.1%, random 39.6%, greedy 74.6%, engine 67.8%, expert 64.2%, cautious 52.5% |
| lightbringer | 542 | 58.9% | 24.9% | 1.2 pp | ambition 36.0%, aggressor 40.0%, hoarder 78.3%, random 54.0%, greedy 76.8%, engine 58.1%, expert 69.8%, cautious 54.5% |
| nightowl | 543 | 53.2% | 20.6% | -4.0 pp | ambition 37.3%, aggressor 37.5%, hoarder 72.5%, random 61.1%, greedy 74.2%, engine 46.3%, expert 61.3%, cautious 37.0% |
| shadow | 403 | 59.6% | 23.1% | -0.9 pp | ambition 55.6%, aggressor 37.0%, hoarder 34.1%, random 92.8%, greedy 47.4%, engine 58.3%, expert 80.8%, cautious 52.9% |
| spellwright | 1448 | 42.1% | 23.1% | -2.8 pp | ambition 48.2%, aggressor 31.0%, hoarder 48.8%, random 6.8%, greedy 35.4%, engine 42.9%, expert 66.8%, cautious 45.2% |
| steady | 1488 | 35.5% | 24.5% | -1.5 pp | ambition 39.4%, aggressor 46.2%, hoarder 29.7%, random 5.6%, greedy 36.3%, engine 39.2%, expert 42.2%, cautious 37.6% |

### Houses, Keepers, villains, modifiers
| item | n | win rate / note |
|---|---|---|
| house emberwick | 3335 | 27.0% |
| house fernhollow | 3046 | 22.5% |
| house stormcrest | 2973 | 25.1% |
| house tidewell | 2646 | 25.4% |
| seat 1 (joining order) | 3000 | 23.9% |
| seat 2 (joining order) | 3000 | 23.4% |
| seat 3 (joining order) | 3000 | 25.7% |
| seat 4 (joining order) | 3000 | 27.0% |
| keeper bramblewump:egg | 4 | 0.0% |
| keeper bramblewump:grown | 93 | 26.9% |
| keeper bramblewump:mighty | 408 | 40.7% |
| keeper bramblewump:young | 21 | 19.0% |
| keeper lanterntoad:egg | 1 | 0.0% |
| keeper lanterntoad:grown | 73 | 31.5% |
| keeper lanterntoad:mighty | 400 | 52.8% |
| keeper lanterntoad:young | 25 | 16.0% |
| keeper mosshorn:egg | 3 | 33.3% |
| keeper mosshorn:grown | 86 | 32.6% |
| keeper mosshorn:mighty | 385 | 39.5% |
| keeper mosshorn:young | 31 | 22.6% |
| keeper puddlewisp:egg | 4 | 0.0% |
| keeper puddlewisp:grown | 66 | 25.8% |
| keeper puddlewisp:mighty | 413 | 42.4% |
| keeper puddlewisp:young | 9 | 33.3% |
| keeper quillsquid:egg | 3 | 0.0% |
| keeper quillsquid:grown | 74 | 29.7% |
| keeper quillsquid:mighty | 368 | 39.1% |
| keeper quillsquid:young | 26 | 23.1% |
| keeper thunderlark:egg | 2 | 50.0% |
| keeper thunderlark:grown | 85 | 38.8% |
| keeper thunderlark:mighty | 385 | 47.8% |
| keeper thunderlark:young | 31 | 19.4% |
| villain choir | 601 | mean Dusk at finale 3.9, Heart falls 81.4% |
| villain crown | 580 | mean Dusk at finale 7.9, Heart falls 79.3% |
| villain gloam | 615 | mean Dusk at finale 6.3, Heart falls 81.1% |
| villain moth | 621 | mean Dusk at finale 7.4, Heart falls 87.0% |
| villain warden | 583 | mean Dusk at finale 5.1, Heart falls 84.2% |
| modifier comet | 316 | Heart falls 83.9% |
| modifier exam | 275 | Heart falls 86.5% |
| modifier founders | 311 | Heart falls 81.4% |
| modifier harvest | 322 | Heart falls 81.1% |
| modifier hatchling | 293 | Heart falls 85.3% |
| modifier longnight | 298 | Heart falls 76.2% |
| modifier open | 294 | Heart falls 82.7% |
| modifier rivalry | 297 | Heart falls 82.5% |
| modifier thinwalls | 291 | Heart falls 82.8% |
| modifier wild | 303 | Heart falls 84.5% |

### Spells owned at the end (win rate of owners, baseline 25.0%)
hearthbond 33.3% · greenthumb 33.0% · starfall 31.5% · moonlatch 28.4% · lowlight 27.8% · starlure 26.9% · sparkwell 24.4% · dawnflare 24.1% · tanglevine 23.0% · brightspur 22.8% · shroud 22.4% · kindlewink 22.3% · steadfast 21.8% · flitterbang 21.5% · glimmerward 20.3% · thunderclap 18.7%

### Pace
Player actions per game 288 (72 per player), system actions 0.0, steps 78. Timer budget per game: **37.9 min** if every timer runs out; animations 6.3 min of that. Players who use 60% of each timer: **25.2 min**. Decisions per player-minute at 60%: 2.9.
Minutes of timer per game by step: choose 7.9, workshop 5.3, tweak 3.9, doors 3.5, loot 3.1, brief 2.9, commit 1.8, draft 1.0, talk 0.5, rite 0.5, term 0.5, shush 0.4, hunger 0.1, show 0.1, peek 0.1, react 0.1.

### Hypotheses H1–H24 (RULES.md §15)
| ID | metric | simulated | pass band | verdict |
|---|---|---|---|---|
| H1 | Spire Glide / Dive / Slip share; mean lap | 33.6% / 35.8% / 30.6%; 12.1 / 13.4 / 12.8 | each 15–60%; Glide within 1 of Dive | part (3/4) |
| H2 | Pantry wake rate; rounds per raid; real choices per player | 25.2%; 3.3; 2.7 | 15–35%; 3.0–4.5; ≥ 2.0 | pass |
| H3 | Cauldron Glow holding 0/1/2/3/4+ ingredients; Perfect 20 rate | 3.51 / 4.09 / 4.22 / 4.37 / 4.61; 25.6% | 4+ minus 0 ≤ 1.0; 15–35% | part (1/2) |
| H5 | Market ρ(Lot value, winning bid); no-bid share; most common bid | 0.74; 0.1%; 3 (26.3%) | ρ ≥ 0.5; 10–40%; ≤ 50% | part (2/3) |
| H6 | Warding hold rate per wave; waves where all commit the same; Light committed 0/1/2/3/4 | 65.4%; 17.3%; 5.5% / 5.9% / 24.4% / 59.0% / 5.2% | 45–65%; (cut if > 60%) | part (1/2) |
| H7 | Beast round-1 guesses; correct guesses; Test gain (points) | 16.0%; 62.6%; 1.83 | 10–40%; 35–60%; ≤ +2 | part (2/3) |
| H8 | Tugs where every player scores the same | 3.0% | ≤ 15% | pass |
| H9 | Finale plans played | early 47.1%, spreads 21.3%, middle 16.3%, late 11.5%, holds back 2.8%, last 1.0% | ≥ 3 plans with ≥ 10% | pass |
| H10 | Heart falls in toll 1 / 2 / 3 / survives | 3.4% / 32.8% / 42.6% / 17.4% | ≤ 5% / 30–50% / 35–55% / 5–20% | pass |
| H11 | sd(finale Glow) / sd(pre-finale Glow); Last Light holder wins | 3.8 / 7.5 = 0.51; 35.1% | ≤ 0.70; ≤ 40% | pass |
| H12 | Halfway leader wins; leader after challenge 1 wins | 45.6%; 34.0% | 45–60%; 30–40% | pass |
| H13 | Glow from potions per player (mean, p95); Engine bot win rate | 0.30, 2; 28.4% | ≤ 4, ≤ 8; ≤ 35% | pass |
| H14 | Ambition achieved: Ambition bot / other bots (min–max); worst holder deviation | 31–80.0% / 33–68.6%; -5.0 pp (alchemist) | 35–65% / 20–55%; ±4 pp | part (1/5) |
| H15 | House win rates | emberwick 27.0%, tidewell 25.4%, stormcrest 25.1%, fernhollow 22.5% | ±3 pp of 25% | pass |
| H16 | Last after challenge 1 reaches top 2; extra finale Glow per Underdog die (1 / 2 dice) | 40.1%; 1.68 / 1.35 | ≥ 25%; 1.2–2.0 | pass |
| H20 | Rune contested claims; weaves with a Run of 4 or Four of a Kind | 50.8%; 7.2% | 20–45%; ≤ 10% | part (1/2) |
| H22 | Keeper win rate; Keeper's Pride + creature Glow per game | 40.5%; 3.34 | ≤ baseline + 5 pp; ≤ 6 | part (1/2) |
| H23 | Mean Dusk at the finale per villain | choir 3.9, crown 7.9, gloam 6.3, moth 7.4, warden 5.1 | 4–9 each | part (4/5) |
| H24 | Decisions per player-minute (at 60% of timers); timer minutes if all run out; Tweak windows nobody used | 2.9; 37.9; 26.1% | ≥ 2.0; 24–32; < 50% empty | part (2/3) |
