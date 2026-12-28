## Simulation: 20000 games, 4 players, mix `all8`

Completed 20000, stuck/crashed 0, bot actions refused 0, invariant violations 0. 498 games/s.

### Win rate per strategy (baseline 25.0%)
| strategy | seats | wins | win rate |
|---|---|---|---|
| ambition | 10045 | 3358 | 33.4% |
| expert | 10072 | 3342 | 33.2% |
| engine | 10030 | 3233 | 32.2% |
| greedy | 9980 | 2738 | 27.4% |
| hoarder | 10061 | 2447 | 24.3% |
| aggressor | 9919 | 2357 | 23.8% |
| cautious | 9933 | 2104 | 21.2% |
| random | 9960 | 421 | 4.2% |

### Glow per player by source (mean)
| source | mean Glow | share |
|---|---|---|
| awards | 18.59 | 49.4% |
| valor | 5.30 | 14.1% |
| ambition | 2.57 | 6.8% |
| doors | 1.70 | 4.5% |
| bounty | 1.54 | 4.1% |
| market | 1.45 | 3.9% |
| keeper | 1.25 | 3.3% |
| passages | 1.18 | 3.1% |
| spells | 1.14 | 3.0% |
| lastLight | 0.98 | 2.6% |
| unspent | 0.96 | 2.5% |
| shards | 0.51 | 1.3% |
| potions | 0.22 | 0.6% |
| lots | 0.13 | 0.3% |
| creature | 0.09 | 0.2% |
| **total** | **37.6** | winner mean 46.2, 1st–2nd margin 6.1 |

### Key rates versus the RULES §15 targets
| metric | simulated | target |
|---|---|---|
| Halfway leader (unique) wins | 42.8% | 45–60% |
| Leader after challenge 1 (unique) wins | 33.0% | 30–40% |
| Last after challenge 1 finishes top 2 | 40.2% | ≥ 25% |
| Most finale Glow wins the game | 39.0% | 35–55% |
| Last Light winner wins the game | 38.3% | ≤ 45% |
| Heart falls | 98.1% | 75–90% |
| …in toll 1 / 2 / 3 / 4 (of games) | 21.8% / 58.4% / 16.7% / 1.1% | ≤10% / 35–50% / 40–55% |
| Final roll-off needed | 0.0% | rare |

### Challenges
| challenge | games | mean score | mean spread (max−min) | 1st-place ties | game winner placed 1st | winner Glow − others | top strategy share of 1sts |
|---|---|---|---|---|---|---|---|
| beast | 7556 | 3.9 | 5.0 | 53.3% | 60.0% | 0.92 | aggressor 14.8% |
| cauldron | 10534 | 16.2 | 9.0 | 13.9% | 44.3% | 1.27 | greedy 17.7% |
| duel | 10358 | 8.9 | 8.2 | 16.6% | 46.1% | 1.24 | greedy 14.9% |
| market | 7436 | 7.5 | 6.1 | 73.4% | 48.5% | -0.10 | cautious 20.9% |
| mirrors | 7566 | 28.9 | 44.0 | 2.2% | 39.6% | 1.07 | greedy 16.3% |
| pantry | 10354 | 12.9 | 14.2 | 6.6% | 43.1% | 1.34 | greedy 22.0% |
| rune | 7443 | 14.9 | 15.5 | 3.1% | 38.9% | 1.06 | greedy 16.2% |
| spire | 10429 | 38.1 | 18.8 | 0.4% | 38.4% | 1.06 | greedy 18.2% |
| tug | 10449 | 5.3 | 5.5 | 24.4% | 45.8% | 1.10 | hoarder 15.0% |
| wager | 10454 | 5.7 | 7.0 | 36.1% | 54.6% | 1.28 | greedy 20.0% |
| warding | 7421 | 7.6 | 3.0 | 40.5% | 51.3% | 0.93 | cautious 21.1% |

### Ambitions
| ambition | held | achieved | holder win rate | achieved by policy |
|---|---|---|---|---|
| alchemist | 5865 | 15.5% | 18.0% | ambition 17.1%, aggressor 20.7%, hoarder 8.0%, random 19.1%, greedy 26.9%, engine 11.7%, expert 12.9%, cautious 8.0% |
| beastfriend | 9663 | 52.2% | 31.0% | ambition 69.3%, aggressor 47.0%, hoarder 50.8%, random 27.5%, greedy 41.6%, engine 63.2%, expert 61.2%, cautious 49.9% |
| bountyhunter | 5659 | 43.9% | 25.9% | ambition 45.3%, aggressor 44.0%, hoarder 43.8%, random 31.0%, greedy 45.6%, engine 49.3%, expert 47.0%, cautious 44.8% |
| champion | 8215 | 54.0% | 29.3% | ambition 58.1%, aggressor 63.0%, hoarder 52.8%, random 17.5%, greedy 60.3%, engine 58.3%, expert 59.7%, cautious 57.6% |
| collector | 3442 | 2.0% | 14.6% | ambition 0.8%, aggressor 2.2%, hoarder 0.7%, random 3.5%, greedy 4.4%, engine 1.0%, expert 0.8%, cautious 1.5% |
| comeback | 1673 | 46.2% | 21.0% | ambition 45.1%, aggressor 46.7%, hoarder 49.2%, random 42.0%, greedy 56.6%, engine 44.4%, expert 36.5%, cautious 49.8% |
| daredevil | 8160 | 53.5% | 26.4% | ambition 59.5%, aggressor 54.1%, hoarder 50.8%, random 42.8%, greedy 59.0%, engine 56.3%, expert 58.9%, cautious 46.2% |
| dawnbringer | 3579 | 19.1% | 17.2% | ambition 34.5%, aggressor 13.6%, hoarder 18.2%, random 8.7%, greedy 13.2%, engine 22.1%, expert 28.2%, cautious 20.3% |
| gambler | 3478 | 21.4% | 19.4% | ambition 28.3%, aggressor 31.7%, hoarder 4.1%, random 8.4%, greedy 35.4%, engine 27.0%, expert 25.2%, cautious 16.7% |
| lightbringer | 3563 | 3.8% | 15.0% | ambition 7.4%, aggressor 3.9%, hoarder 0.2%, random 1.6%, greedy 0.0%, engine 8.9%, expert 5.8%, cautious 3.8% |
| nightowl | 3545 | 56.5% | 25.9% | ambition 50.9%, aggressor 44.2%, hoarder 72.9%, random 51.2%, greedy 86.0%, engine 52.2%, expert 55.9%, cautious 38.6% |
| shadow | 3628 | 41.3% | 20.5% | ambition 48.6%, aggressor 31.3%, hoarder 26.7%, random 66.1%, greedy 27.0%, engine 40.6%, expert 44.9%, cautious 36.6% |
| spellwright | 9791 | 50.1% | 26.4% | ambition 60.4%, aggressor 43.6%, hoarder 56.0%, random 23.7%, greedy 48.6%, engine 50.3%, expert 56.2%, cautious 55.0% |
| steady | 9739 | 64.5% | 30.7% | ambition 73.0%, aggressor 74.1%, hoarder 61.4%, random 21.3%, greedy 66.1%, engine 68.6%, expert 71.3%, cautious 68.3% |

### Houses, Keepers, villains, modifiers
| item | n | win rate / note |
|---|---|---|
| house emberwick | 22499 | 27.1% |
| house fernhollow | 20027 | 23.3% |
| house stormcrest | 20108 | 25.4% |
| house tidewell | 17366 | 23.8% |
| keeper bramblewump:egg | 82 | 20.7% |
| keeper bramblewump:grown | 738 | 37.7% |
| keeper bramblewump:mighty | 2182 | 54.4% |
| keeper bramblewump:young | 334 | 26.0% |
| keeper lanterntoad:egg | 66 | 16.7% |
| keeper lanterntoad:grown | 680 | 46.0% |
| keeper lanterntoad:mighty | 2271 | 70.1% |
| keeper lanterntoad:young | 336 | 26.2% |
| keeper mosshorn:egg | 73 | 12.3% |
| keeper mosshorn:grown | 665 | 41.5% |
| keeper mosshorn:mighty | 2158 | 55.6% |
| keeper mosshorn:young | 356 | 28.1% |
| keeper puddlewisp:egg | 72 | 13.9% |
| keeper puddlewisp:grown | 640 | 39.2% |
| keeper puddlewisp:mighty | 2278 | 55.8% |
| keeper puddlewisp:young | 287 | 25.8% |
| keeper quillsquid:egg | 84 | 21.4% |
| keeper quillsquid:grown | 685 | 39.6% |
| keeper quillsquid:mighty | 2200 | 53.9% |
| keeper quillsquid:young | 363 | 26.2% |
| keeper thunderlark:egg | 88 | 13.6% |
| keeper thunderlark:grown | 737 | 40.3% |
| keeper thunderlark:mighty | 2151 | 62.5% |
| keeper thunderlark:young | 353 | 24.9% |
| villain choir | 3997 | mean Dusk at finale 0.5, Heart falls 99.9% |
| villain crown | 3929 | mean Dusk at finale 3.0, Heart falls 98.1% |
| villain gloam | 3977 | mean Dusk at finale 8.3, Heart falls 94.1% |
| villain moth | 4073 | mean Dusk at finale 2.2, Heart falls 98.7% |
| villain warden | 4024 | mean Dusk at finale 0.9, Heart falls 99.6% |
| modifier comet | 1955 | Heart falls 98.3% |
| modifier exam | 2008 | Heart falls 98.7% |
| modifier founders | 2103 | Heart falls 98.2% |
| modifier harvest | 2085 | Heart falls 97.6% |
| modifier hatchling | 1971 | Heart falls 98.2% |
| modifier longnight | 1939 | Heart falls 97.2% |
| modifier open | 2027 | Heart falls 98.1% |
| modifier rivalry | 1988 | Heart falls 98.3% |
| modifier thinwalls | 1947 | Heart falls 98.7% |
| modifier wild | 1977 | Heart falls 97.9% |

### Spells owned at the end (win rate of owners, baseline 25.0%)
hearthbond 41.5% · starfall 29.7% · greenthumb 29.1% · moonlatch 29.1% · starlure 26.4% · lowlight 25.7% · brightspur 23.8% · dawnflare 23.4% · sparkwell 23.1% · tanglevine 22.3% · kindlewink 22.3% · steadfast 22.0% · glimmerward 21.8% · shroud 21.7% · flitterbang 21.7% · thunderclap 19.9%

### Pace
Player actions per game 213 (53 per player), system actions 0.0, steps 56. Timer budget per game: **21.0 min** if every timer runs out (target 26–34), **13.1 min** typical (animations + about half of each decision timer). Decisions per player per typical minute: 4.1 (target ≥ 2).

### Critic hypotheses (CRITIQUE.md §6) under the current rules and bots
| ID | metric | simulated | pass band |
|---|---|---|---|
| H1 | Spire Glide / Dive / Slip share | 34.3% / 36.6% / 29.1% | each 15–60% |
| H2 | Pantry wake rate; rounds per raid; real choices per player | 22.1%; 3.3; 2.7 | wake 15–35%; 3.0–4.5; ≥ 2.0 |
| H3 | Cauldron Glow holding 0/1/2/3/4+ ingredients; Perfect 20 rate | 3.52 / 4.15 / 4.20 / 4.50 / 4.31; 25.0% | gap (4+ − 0) ≤ 1.0; Perfect 15–35% |
| H4 | Duel of Lanterns split mix | n/a (challenge not in v1.0 rules) | ≥ 30% mixed |
| H5 | Market ρ(Lot value, winning bid); no-bid share; most common bid | 0.70; 0.1%; 4 (28.1%) | ρ ≥ 0.5; 10–40%; ≤ 50% |
| H6 | Warding hold rate per wave | 67.5% | 45–65% |
| H7 | Beast round-1 guesses; correct guesses; Test gain (points) | 15.9%; 73.9%; 1.76 | 10–40%; 35–60%; ≤ +2 |
| H8 | Tugs where every player scores the same | 2.4% | ≤ 15% |
| H9 | Finale: pure policy best-replies to itself? | run `--h9` (matrix) | no pure symmetric NE |
| H10 | Heart falls in toll 1 / 2 / 3 / survives | 21.8% / 58.4% / 16.7% / 1.9% | ≤5% / 30–50% / 35–55% / 5–20% |
| H11 | sd(finale Glow) / sd(pre-finale Glow); Last Light holder wins | 3.4 / 6.1 = 0.56; 38.3% | ≤ 0.70; ≤ 40% |
| H12 | Halfway leader wins; leader after challenge 1 wins | 42.8%; 33.0% | 45–60%; 30–40% |
| H13 | Glow from potions per player (mean, p95); Engine bot win rate | 0.22, 2; 32.2% | ≤ 4, ≤ 8; ≤ 35% |
| H14 | Ambition achieved by the Ambition bot (min–max); worst holder win-rate deviation | 1–73%; 10.4 pp | 35–65%; ±4 pp |
| H15 | House win rates | emberwick 27.1%, tidewell 23.8%, stormcrest 25.4%, fernhollow 23.3% | ±3 pp of 25% |
| H16 | Last after challenge 1 reaches top 2; finale Glow per Underdog die (1 / 2 dice) | 40.2%; 1.64 / 1.37 | ≥ 25%; 1.2–2.0 |
| H17 | Kingmaking flips | not measured (needs equity estimates) | ≤ 5% |
| H18 | Hex pips against the Brightest per challenge (mean / p99) | 0.84 / 9 | ≤ 1 Glow / ≤ 4 Glow (pips here) |
| H19 | Ghost (default) vs 3 Experts | run `--mix default,expert,expert,expert` | 3–8%, ≤ Random |
| H20 | Rune contested claims; Run of 4 + Four of a Kind | 52.2%; 5.7% | 20–45%; ≤ 10% |
| H21 | Random vs 3 Experts; Expert vs 3 Cautious | run the two mixes | Random 5–12%; Expert ≤ 45% |
| H22 | Keeper win rate; Keeper's Pride + creature Glow per game | 50.7%; 5.38 | ≤ baseline + 5 pp; ≤ 6 |
| H23 | Mean Dusk at the finale per villain | choir 0.5, crown 3.0, gloam 8.3, moth 2.2, warden 0.9 | 4–9 each |
| H24 | Decisions per player-minute; max timer minutes; empty Tweak windows | 4.1; 21.0; 28.2% | ≥ 2.0; 24–32; auto-skip if ≥ 50% |
