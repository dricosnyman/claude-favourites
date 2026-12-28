# Mistlecroft: The Lantern Cup — Game-Theory Critique of RULES.md v1.0

Reviewer: game-theory critic. Scope: RULES.md (all 18 sections) against BRIEF.md and ARCH.md.
All numbers below come from exact calculations or Monte Carlo runs (100k–400k trials unless stated) in
`/tmp/claude-0/s/935337507796/scratchpad/critic/` (one script per topic; see the Appendix). Where a number
depends on an assumption (resource values, a bot policy), the assumption is stated. RULES.md was not edited.

---

## 1. Executive summary

**Verdict: excellent skeleton, unbalanced numbers, too many subsystems.** The shared challenge skeleton
(secret choice → simultaneous reveal → roll → tweak → score) is the right engine for a phone game and should be
protected at all costs. But the math shows that a third of the challenges have no real decision, the finale
collapses into a coordination convention, one potion recipe is a Glow printer, and the cross-challenge
economy is about twice the size a 45-minute game can carry.

**The seven must-fix (P1) problems:**

| # | Problem | Key evidence | Fix in one line |
|---|---|---|---|
| P1-1 | **The finale is a coordination game with an undersized Heart, and it decides too much** | Heart 92 falls in toll 2 in 89–98% of games (toll 3: ≤5%; survives: 0%). Three pure symmetric equilibria ("everyone dumps in toll 1/2/3"). Finale Glow sd 5.0 vs 5.4 for the whole evening before it. Last Light holder wins 56%. Halfway leader wins 35% (target 45–60%). | Heart = 5 × total Resolve + N × Dusk (≈130); 2-Glow Bell Shard for each non-breaking toll; Valor = damage ÷ 8; Last Light 4. Result: no pure equilibrium (plans 3-3-0 / 1-1-4 / 2-2-2 / 0-2-4 mixed 35/30/23/11%), finale sd 3.4 (0.56× the evening), halfway leader wins 48%. |
| P1-2 | **Glowdrop and gold Greenthumb form a Glow engine** | 1.5 Glow per ingredient, the best rate in the game by 2×. Gold Greenthumb + Glowdrop = +3 Glow every Corridor, risk-free: 12 Glow from Corridor 2 (≈28% of a mean score). Herb Bundle (6) beats Lantern Oil (4). | Glowdrop = 3 ingredients → 2 Glow, drunk only in a Choose step. Gold Greenthumb = 1 chosen ingredient + 1 random. |
| P1-3 | **Rank-based awards neutralise cooperation and prices** | Warding: free-riding wins and the ward holds 2% of waves. Market: bid size only orders the winners, so the equilibrium flips between "everyone bids 10" and "everyone bids 1". Tug: 6 vs 9 points never matter, and an all-MIDDLE table ties 95% of the time. | Warding: Craven penalty and a weaker villain. Market: Glow = half the kept Moonbeams. Tug: secret target number. |
| P1-4 | **Duelling Circle and Lanterns Out are lotteries** | Duel: in volley 2 a "safe counter" with no Parry risk exists 96% of the time; volley 3 is forced; Hits don't hurt the target. Lanterns: alcoves are a uniform guess; high die to Sight is right or within 0.2 points in every roll. | Merge both into one **Duel of Lanterns**: public dice, a secret target and a secret Strike/Guard split, Hit +3 and Parry +3. This gives genuine mixed strategies (43% of situations mix). |
| P1-5 | **Spire Race: Glide is strictly dominated** | Glide EV 8.36 vs Dive 10.35, and Dive totals ≤2 only 11% of the time. Equilibrium: Glide 0%, Dive 45%, Slip 55%. | Glide = 2 dice **+2** → equilibrium G 56% / D 7% / S 37%. |
| P1-6 | **Hidden information on a public replicated log** | Every phone replays all secrets: locked choices before the reveal, private dice, the Craving, Ambitions. | Decide now: an explicit honour mode with opaque lock payloads, or commit–reveal with per-player secret seeds. |
| P1-7 | **Cognitive overload** | 6 personal currencies (plus 5 trackers), 23 spells with about 35 challenge-specific translations plus a finale translation, 11 recipes, 7 Workshop verbs in 30 s. | Use the cut list in §5: down to 4 currencies, 16 spells, 7 potions, 4 Workshop verbs and 11 challenges. |

**Recommended cuts:** Trade, Gift and the Trader Ambition; Lessons as a currency (gild directly at the Study
Hall and similar sources); Growth as a separate track (Growth = the sum of Bond); 4 potions; 7 spells; 4
passages; the "every spell once" finale translation. Merge Duelling Circle and Lanterns Out.

**Simulation hypotheses:** 24 testable claims with metrics and pass bands, in §6. The most important are: no
pure finale timing policy is a best reply to itself; the finale's Glow sd is at most 0.7× the evening's; the
Heart falls in toll 2 in 30–50% of games and in toll 3 in 35–55%; the Warding holds 40–65% of waves; each Spire
option is chosen 15–60% of the time; Glow from potions is at most 4 per player; each Ambition is achieved
35–65% of the time by the Ambition-Focused bot.

---

## 2. Method and the one structural insight

Every challenge converts its internal score to Glow through **Standard Awards by rank** (§4). This has a consequence
the rulebook never states: **only the order of challenge scores matters, never their size.** Any mechanism whose
fun depends on absolute amounts is inert under rank awards. That covers shared rewards (the Warding's +3 to all
committers, a correct Tug band), prices (Market bids), "bigger prize for harder band" (Tug's 9 vs 6) and pot
sizes (Pantry crumbs, which are identical for everyone inside). This single fact explains four of the findings
below. Designers and the engine builder should check every new challenge with the question: *"does this still
work if only the ranking matters?"*

Valuation assumptions (used only where a resource must be priced): Spark ≈ 0.5 Glow (measured: the first Spark
carried into the finale is worth +1.6, the second +0.45, the third about 0; an in-challenge reroll on one
ranked 2-dice roll is worth +0.87); Lesson ≈ 1–1.25; ingredient ≈ 1–1.5 (set by Glowdrop); a gold spell ≈ 2.5
from Resolve alone (measured, §3 P1-1).

---

## 3. Issues

### P1 — must fix

#### P1-1. The finale: an undersized Heart, coordination instead of bluffing, and too much weight
**Evidence** (`finale*.py`, `wholegame*.py`):

*Moon die economics.* Expected toll damage per committed die is 7.0 (1 die), 6.7 (2), 6.4 (3), 6.2 (4),
5.7 (6) and 5.4 (8). P(at least one Eclipse in a toll) is 8%, 16%, 23%, 29%, 41% and 50%. The Eclipse halving is a mild
tax on bursting, not a deterrent.

*Heart timing (4 players, Dusk 5, 2 Sparks each).*

| Resolve | Heart | Policy | Falls in toll 1 | Toll 2 | Toll 3 | Survives |
|---|---|---|---|---|---|---|
| 6,6,6,6 | 92 | spread evenly | 2% | 93% | 5% | 0% |
| 4,5,6,7 | 92 | spread evenly | 6% | 89% | 5% | 0% |
| 4,5,6,7 | 92 | smart (all-in when it should break) | 7% | 93% | 0% | 0% |
| 4,5,6,7 | 116 (base 24) | smart | 0% | 73% | 26% | 1% |
| 4,5,6,7 | **132 (base 28)** | smart | 0% | **33%** | **61%** | 6% |
| 4,5,6,7 | 148 (base 32) | smart | 0% | 11% | 68% | 21% |

The §15 target (toll 2: 35–50%, toll 3: 40–55%, survives 10–25%) is missed badly. With typical Resolve the
table has about 1.6× the damage the Heart needs. Toll 3 and the "villain endures" branch, including the
unspent-die penalty, are almost dead content.

*Equilibria.* Best-response matrix for six commitment policies (Heart 92, Resolve 6 each; row = my policy, cells = my finale Glow):

| me \ field | spread | smart | burst1 | burst2 | late | lowball |
|---|---|---|---|---|---|---|
| spread | 10.9 | 9.4 | 7.4 | 9.3 | 11.0 | 11.3 |
| smart | 15.5 | 12.2 | 7.5 | 11.4 | 10.9 | 13.4 |
| **burst1** (all in toll 1) | 13.3 | 13.4 | **12.3** | 11.1 | 10.9 | 11.2 |
| **burst2** (1 die, then all) | 16.2 | 13.4 | 6.6 | **12.3** | 10.8 | 13.5 |
| **late** (hold to toll 3) | 12.0 | 6.3 | 6.3 | 6.2 | **12.2** | 14.6 |
| lowball | 9.5 | 7.5 | 6.6 | 7.5 | 11.1 | 12.2 |

burst1, burst2 and late are each a best reply to themselves: three self-confirming conventions. Matching the
herd pays about 12.2; mismatching pays 6.2–11. With 12 fixed commitment plans, the pure equilibria are "6-0-0" and
"0-6-0". This is a **coordination game, not a bluff**. Groups will settle on "everyone dumps in toll 1" within two or three
games, and the Last Light then goes to the luckiest roller with the biggest pool. Design note #7 in §18 ("roll
every die was dominant") has come back.

*Weight.* Finale Glow rises about **2.5 per Resolve die**: Resolve 4/5/6/7 earns 7.3/9.6/13.1/14.9. The §13 estimate is
1.75, so Underdog is worth up to about 5 Glow, not 3.5, and each gold spell is worth about 2.5. In a stylised
whole-game model (4 equal players; challenge ranks random with ties; corridors worth about 1.15 Glow each;
Ambitions hit 50%; Keeper's Pride 4 to one player; the actual finale simulator):

| Metric | Current | §15 target |
|---|---|---|
| sd of finale Glow / sd of all Glow before the finale | 5.0 / 5.4 → the finale holds about **46% of the outcome variance** while being about 26% of the points | — |
| Last Light holder wins the game | **56%** | ≤45% |
| Top finale earner wins | 54% | 35–55% |
| Halfway leader wins | **35%** (39% if one player is skilled) | 45–60% |
| Leader after challenge 1 wins | 28–30% | 30–40% |
| Last after challenge 1 finishes top 2 | 37–40% | ≥25% ✔ |

**Fix (rule text):**
- **Heart** = 5 × (total Resolve of all players when the Long Bell begins) + N × Dusk. This replaces `HEART_BASE`. At 4 players with a total Resolve of 22 and Dusk 5, the Heart is 130. It now self-balances whatever the Resolve inflation.
- **Bell Shards**: "In a toll that does not break the Heart, the player(s) with the highest toll damage gain `SHARD` = 2 Glow (split, rounded up)." Each toll now has its own prize: a three-battlefield Blotto, the classic structure that has no pure equilibrium.
- **Valor** = floor(total finale damage / 8) (`VALOR_DIV` 8). **`LAST_LIGHT` = 4.** The unspent-die rule (±1) stays.

**Result in the model, by setting** (4 players; same stylised game; "skilled" = one player +0.6 sd per challenge):

| Setting | Pure symmetric NE among 12 plans | Mixed play (fictitious play) | Finale Glow/player | Finale sd (ratio to evening) | Halfway leader wins | Top finale earner wins | Glow per extra Resolve die |
|---|---|---|---|---|---|---|---|
| Current (Heart 92, Valor/4, LL 6) | 6-0-0, 0-6-0 | collapses to one plan | 11.3 | 5.1 (0.85) | 39% | 51% | 2.5 |
| **Tight** (Heart 130, Shard 2, Valor/8, LL 4) — recommended start | **none** | 3-3-0 35%, 1-1-4 30%, 2-2-2 23%, 0-2-4 11% | 6.5 | **3.4 (0.56)** | **48%** | 31% | 1.7 |
| Climax (Heart 130, Shard 2, Valor/6, LL 6) | none | 1-1-4 49%, 2-2-2 40%, 0-2-4 11% | 8.7 | 4.5 (0.75) | 42% | 42% | 2.0 |
| (Heart 130, Shard 3, Valor/6, LL 6) | none | 3-3-0 36%, 1-1-4 29%, 2-4-0 20%, others 10% | — | — | — | — | — |

"Tight" is real bluffing (four plans in play) and puts the evening back in charge. The skilled player's win rate
rises from 41% to 48%. "Climax" keeps a fatter finale (about 20% of points) but misses the variance target slightly. Let
the engine sim choose between them with H9–H12. Either way, the Heart formula and Shards are the structural fix.
The Last Light stays the loudest moment in the staging even at 4 Glow.

#### P1-2. The Glowdrop engine (Starsalt is money)
**Evidence** (`potions.py`):
- Glowdrop: 2 Starsalt → 3 Glow = **1.5 Glow per ingredient**. Compare Mirrorshade (+1.67 Glow named blind, +2.33
  when you name a favourite who wins 50%, for 3 ingredients = 0.6–0.8 per ingredient) and Brightflask (+4 pips ≈
  +0.9 Glow for 2 ingredients = 0.45). Every other recipe is a trap by comparison.
- **Gold Greenthumb** ("2 ingredients of your choice") is cast in the same Workshop where you brew and drink, so it
  gives **+3 Glow per Corridor with no risk and no interaction**. Gilded by Corridor 2, that is 4 × 3 = **12 Glow**
  (28% of a mean 42-Glow score, or 1.7 challenge wins). It also completes the Alchemist Ambition (+6).
- Knock-on effects: Herb Bundle (4 of your choice = 2 Glowdrops = 6 Glow) beats Lantern Oil (4 Glow). The Root Cellar
  passage (≈4.5 Glow) beats Trophy Crawlspace (3). Puddlewisp Mighty turns Glowdrop into "Starsalt + anything".

**Fix:**
- **Glowdrop** = Starsalt + Starsalt + Dewcap → **2 Glow**. Timing: drink only in a challenge's Choose step, never in
  the Workshop where it was brewed. It then occupies a potion slot, can be eaten by the Moth Queen, and the potion cap of 3 applies.
- **Gold Greenthumb**: "Gain 1 ingredient of your choice and 1 random ingredient."
- **Herb Bundle**: 3 ingredients of your choice. **Root Cellar**: 2 of your choice and 1 random.
- Sim guard: Glow from potions ≤ 4 per player per game on average, and ≤ 8 at the 95th percentile (H10).

#### P1-3. Rank awards break cooperation and auctions (Warding, Market, Tug)
**The Warding** (`warding*.py`; 4 players, 21 legal (wave 1, wave 2) plans, Standard Awards, fictitious play):

| Rules | Equilibrium plans (share) | Ward holds per wave |
|---|---|---|
| Current | (0,0) 28%, (0,2) 20%, (2,2) 20%, (0,3) 12% | **2%** |
| Absolute scoring (Glow = score/2) | (1,1) 94% | 0% (textbook public-goods failure) |
| A: + "Craven": when a wave breaks, its lowest committer(s) score −3 | (3,3) 46%, (4,2) 16%, (2,4) 8% | 28% |
| A + Strength = (N−1) dice + 3 | (3,3) 70% | 35% |

Under rank awards the +3 for a hold cancels between committers, so only "keep my Light" and Valiant matter. Each
Warding therefore adds about +2 Dusk and pays mostly unspent Light, and the pitch ("the ward holds, the Dusk recedes")
almost never happens.
**Fix:** "If the ward breaks, the player(s) who committed the least in that wave score −3 (Craven). Total
challenge score minimum 0." Villain Strength = (N−1) Wand dice + 3. A hold gives +4 (up from +3). Sim target:
hold rate 45–65% (H6). If it cannot reach 40%, cut the challenge.

**Midnight Market** (`market*.py`; 4 players, 3 Lots worth 4/3/2 Glow-equivalent; strategy = (Lot, bid 1–10) or no bid;
replicator dynamics):
- Once you win any Lot, you rank below every non-winner whatever you paid; the bid size only orders the winners.
  Bids are therefore not prices, and the equilibrium is extreme and unstable. With consolation valued at Spark 0.5
  and Lesson 1.0, **42% bid all 10** on the best Lot (finishing last still earns 1 Glow, the Lot, a Spark and a Lesson). With Spark
  0.25 and Lesson 0.5, **76% bid 1** on it. A small valuation change flips the whole market.
- "Is bidding nothing too safe?" **No.** No bid earns 5.6–5.9 Glow against an equilibrium average of 5.8–6.2. The
  real problem is that the bid amount is meaningless, so the auction is really "pick a Lot, then roll off".
- Spell interaction: Brightspur makes your kept total 12 (> 10), a guaranteed sole 1st. Thunderclap does the same.

**Fix (rule text):** "The Market does not use Standard Awards. You gain Glow equal to half your kept Moonbeams,
rounded up (0–5), plus your Lots. Bounty: placing strictly above a Brightest player in kept Moonbeams. Bonus
spells add kept Moonbeams up to a maximum of 10." In the model the bids then track value: 5 on the 4-Glow Lot, 3 on the
3-Glow Lot and 1 on the 2-Glow Lot (shares 34/33/33%). No bid earns 5.0 against 6.2, so it is a sensible AFK default, not a trap.

**Stargazer's Tug** (`tug.py`): the band odds are correct (4 players: LOW 38%, MIDDLE 24%, HIGH 38%). But all
correct players tie, so the 6/9 values never matter. MIDDLE is the focal point and the default. If everyone picks
MIDDLE, the free nudges alone land the Sky in MIDDLE **95%** of the time (89% at 2 players, 98% at 6), and everyone ties for 4
Glow. **Fix:** "Secretly choose a Target from C−6 to C+6. Score = max(0, 10 − 2 × |Sky − Target|)." No two players want
exactly the same Sky, so there is no grand coalition, and your nudges leak your target, which invites bluff nudges.

#### P1-4. Duelling Circle and Lanterns Out are lotteries
**Duel** (`duel.py`): Hits add to the attacker's score and cost the target nothing. Volley 1 has no information, so the
symmetric equilibrium is uniform (1/3 each Form). In volley 2 each rival has 2 known Forms, and for every pair one
Form beats one and ties the other. You hold that "safe counter" for at least one rival **96%** of the time: EV 6.27
with zero Parry risk, against 4.18 and +1.5 to the target for a risky Form. Volley 3 has all Forms known, and you have a beat-or-tie
target 96% of the time. The duel is therefore decided by 2d6 Hit totals (sd 4.5), and Parries mostly happen
by accident in volley 1. It also contains a kingmaking channel: in volley 3, an out-of-contention player can
guarantee a +3 Parry to any chosen rival.

**Lanterns Out** (`lanterns.py`; 4 players, 5 alcoves): alcove choice has no information, so it is uniform in equilibrium.
High die to Sight earns 2.61/round against 2.29. It is strictly better in 61% of rolls, tied on doubles, and in the
remaining cases ((5,4), (6,3), (6,4), (6,5)) the alternative is better by at most 0.20. Round score: mean 2.6, sd 2.2,
which is almost all alcove luck. The design note "pure guessing until the split was added" is still true.

**Fix: merge them into one Bluff challenge, "Duel of Lanterns"** (it also fulfils brief idea #1):
> Three volleys. Each volley everyone rolls 2 Wand dice **in the open** (no Surges). Secretly choose a target and
> which die is your **Strike** and which your **Guard**. If your Strike is higher than your target's Guard: **Hit, +3**.
> Otherwise your target scores a **Parry, +3**. Your Guard defends against every attack aimed at you.

Model (`lduel2.py`, fictitious play on random public dice): **43%** of player-situations play a mixed split, and pure
choices divide between high-Strike (30%) and high-Guard (27%) depending on the table. No split is dominant. Fixed
values matter: with "Hit scores the Strike face" and Parry +2, high-Strike is dominant in 86% of situations, so keep +3/+3.

#### P1-5. Spire Race: Glide is dominated
**Evidence** (`spire*.py`): Glide 2d6 + Surges: EV 8.36, sd 4.48. Dive: EV 10.35, sd 6.54, and P(lap ≤ 2) = 11%. Slipstream
averages 10.06 when the rivals all Glide, 11.93 when they all Dive, and 4.18 when they all Slip. The stationary equilibrium of the ranked
3-lap race is **Glide 0%, Dive 45%, Slip 55%** (Glide earns 2.98 Glow against 3.98–4.01). Tested alternatives that fail:
Dive 1s = −6 (Glide 0%), Glide +1 with Dive −4 (Glide 1%), and a +2/+3 bonus for a Dive with no 1s (Glide 0%). In a ranked race, EV
dominates variance.
**Fix:** "GLIDE: roll 2 Wand dice. Move = total + 2." This gives EV 10.4 with sd 4.5, against Dive's 10.35 with sd 6.5, and an equilibrium of **Glide 56%,
Dive 7%, Slip 37%**. In real, state-dependent play the trailing player dives and the leader glides, which is exactly "safe,
bold or sneaky". Sim band: each option 15–60% (H1).

#### P1-6. Hidden information on a replicated public log (feasibility)
ARCH.md has every phone replay one public, append-only log. In that log a locked choice is readable before the
reveal; private dice (Wager, Lanterns), the Craving, passages, Ambitions and potion names all derive from public
entropy. Kindlewink, Owlsight, Turnabout and Undertow also need "visible to one player only".
**Decide now, because it shapes the action schema:**
- **(a) Honour mode for v1.** The engine never renders others' secrets. Lock payloads are made opaque (XOR with a per-room
  key derived from the seed), so a casual glance at the network tab shows noise. State this in the spec, and test that
  `view()` redacts every secret field (unit tests per challenge).
- **(b) Commit–reveal for v2.** A lock posts `hash(choice‖salt)`. Once all players have locked or timed out, each phone posts its reveal. Private
  draws use a per-player secret seed whose hash is committed at game start and whose seed is revealed at the Reckoning
  (replays verify). A commit without a reveal by the deadline is treated as the Default choice.
Recommendation: ship (a) but make the lock payload an opaque blob in the API now, so that (b) needs no schema change.

#### P1-7. Cognitive overload for a 45-minute first-play game
See §5 for the count and the cut list. The binding constraint is the **Workshop: 7 verbs in 30 seconds**
(brew from 11 recipes, Study, feed, cast Corridor spells, gift, propose or accept trades, drink), plus the **finale
teaching moment at minute 26**. At that point Moon dice, Eclipses, Full Moons, the Heart, Valor, Last Light,
unspent ±1, the villain's finale rule, "every spell once" with translations for 23 spells, the potions' finale
column and the creature's finale power all arrive at once.

### P2 — should fix

**P2-1. Pantry Raid: low drama, and the crumbs are cosmetic.** (`pantry*.py`) Everyone inside shares equally, so all
insiders hold identical bags, and the rank is simply the order of slipping out (only the Floor perturbs it). For
threshold strategies (slip when Snore ≥ T), the best replies cycle between T = 7 and T = 8. At T = 7 the golem wakes
in 6% of raids (2.5 rounds including the automatic round 1); at T = 8, 14% (2.8 rounds). With well-coordinated
Hushes it wakes in 1–4%. That is about 1.5 real decisions per player and little bust drama. A hidden wake threshold (9 + d6) changes nothing.
**Fix:** "Each player still inside rolls their own Shelf die (it Surges) into their own bag." The shared Snore die and
SNORE_WAKE 12 stay. Bags now diverge, the leader slips and trailing players must push. Model: leader/trailer thresholds
cycle around (7,7)–(8,9), the golem wakes in 13–28% of raids, and each player makes 2.7–2.8 choices. Sim band: wake 15–35% (H2).

**P2-2. Sulking Beast: the Test is an ingredient check, and round 1 is trivial.** (`beast*.py`) Without Tests
the optimal play always Sniffs in round 1 (Sniff 2.38 vs Guess 2.00 with 5 candidates). In round 2, Guess beats Sniff only
with 4 or more candidates. The optimal EV is 2.38 out of 10. If a Test resolves instantly, it doubles your hit chance in that round (2/k):
EV is **4.80** with 1 testable candidate held and **6.80** with 2, so two discarded ingredients nearly triple your score. Honest
pooling at the table (4 players) would leave 2.05 candidates and give everyone 5.57, but under rank scoring nobody gains
from sharing, so the talk is noise. **Fix:** "A Test resolves at the Reveal (its answer helps from the next
round). At most one Test per challenge." Scores 9/7/5. EV becomes 2.92 without a Test and 4.90 with one. Also state the Test timing
explicitly (it is ambiguous now).

**P2-3. Gargoyle's Wager: the talk has no incentive.** The default guess (own Stars + N − 1) is the optimal
estimator: P(exact) = 27%, P(off by 1) = 44%, P(off by 2) = 22%, EV 6.0. Under rank scoring, truthful claims help
nobody and lies are discounted, so rational talk is cheap talk. The pitch says "the gargoyles adore a convincing liar", but no rule
rewards it. **Fix:** "Before Talk, each player turns 1 of their 3 dice face up (their choice)." Which die you
show is the bluff: showing a Star invites over-guesses. Optional: "+2 if your exact guess was made while your
shown die was your only Star."

**P2-4. Cauldron Contest: an ingredient check bolted onto blackjack.** (`cauldron.py`) Without ingredients, the
EV-optimal policy settles at heat ≥ 15 every round, giving E[final] 16.4. With 1/2/3 random ingredients the EV is 17.9/18.8/19.3 and
P(Perfect 20) is 36/56/75%. In a ranked table (field settles at 15) the best reply is to push to 17 (4.40 vs 4.00 Glow),
which is good push-your-luck. But holding 0/1/2/4/6 ingredients earns 3.25/3.68/4.00/4.52/4.82 Glow, with P(Perfect)
4/20/32/51/62%, and the Perfect prize is a random potion worth about 2–3 Glow. **Fix:** at most one ADD per contest. Perfect 20
gains 1 Spark, not a potion. Sim: the Glow gap between holding 0 and 4 ingredients is ≤ 1.0 (H3).

**P2-5. House crests are unequal.** *Undertow* (see every choice, then change yours) is worth about 2–4 Glow in
Market or Mirrors, and in the finale it gives perfect information on the breaking toll (a near-certain Last Light). *Kindle*
adds about +6 pips once (6 plus a Surge die, minus an average die). *Tailwind* is worth about 1 Glow and *Rootcraft* about 1–2. The Lantern Rite offers 2 random houses, so seats
start unequal. **Fix:** "Undertow: not in the Long Bell. You may change only a target, alcove, mirror or rune, not a
bid, commitment or band." Sim: each house within ±3 pp of the baseline win rate (H13).

**P2-6. Trade and Gift.** A trade must be proposed and accepted inside a 30-second window that also holds six other
verbs, so in practice they will not happen, or they will stall the Workshop. "Trades with a Brightest player are allowed" is a
**gift-ban loophole**: an out-of-contention player can do a 3-potion-for-1-Dewcap trade with the leader. The Trader
Ambition can be farmed with null trades (a Spark for a Spark) between friendly players. **Fix:** cut Trade, Gift and Trader (§5).

**P2-7. Ambitions are spread from 4% to about 95%.** (`ambitions.py`)

| Ambition | Estimated achievement rate | Problem | Proposed condition |
|---|---|---|---|
| Shadow-walker | **4%** (Warden 3%; 5–6 players 2%) | near impossible | "Be alone at your door or take a Passage in **4** of the 5 Corridors" (≈27% with blind doors, more with reads) |
| Daredevil | **6%** (mean 1.55 Surges per game) | near impossible | "Surge **3** times; finale Full Moons count" (≈35–45%) |
| Collector | 25% even with 6 random ingredients | depends on choice sources | keep, monitor (H11) |
| Trader | ≈90% (null trades) | collusive | cut with trading; replace with **Gambler**: "Win a challenge in which you spent 2+ Sparks" |
| Lightbringer | 28% / 46% / 77% passively at Resolve 4 / 6 / 8; **95%** if you burst all in toll 1 | trivial when pursued | "Deal the most damage in **two** tolls" |
| Night Owl | 15% / 63% / 89% at Resolve 4 / 6 / 8 | a second payout for Resolve (already paid by Valor) | "Deal **30+ damage in one toll**" (rewards the brave burst, which counterweights spreading) |
| Dawnbringer | ≈95% with Dawnflare, ≈20% without | spell-gated | "Dawnflare counts at most 1" |
| Champion / Steady Hand / Comeback | 43% / 50% / 40% | fine | keep |
| Bounty Hunter, Beastfriend, Spellwright, Alchemist | about 40–65% | fine, verify | keep |

**P2-8. Pile-ons and kingmaking through hexes.** Three rivals with Tanglevine (−3), Thornwater (−4) and Thunderclap can
take about 8–10 pips (≈2–3 Glow) from the Brightest in one challenge. The Hollow Choir's Shush and the Duel's Parry feeding are
targetable gifts or attacks. **Fix:** "Each player can be the target of at most one hex per challenge (the first in Priority
order; later hexes on them fizzle and the caster gets 1 Spark back)." The Duel merge removes Parry feeding.

**P2-9. Finale-breaking potions.** Mirrorshade in the finale makes your damage equal to the highest, which guarantees a share
of the Last Light (at least 3 Glow). Owlsight in the finale gives perfect commitment information. Emberheart gives +2 Resolve (≈5 Glow at
the current Valor). **Fix:** no finale effect for Mirrorshade; Owlsight in the finale shows *one* rival's commitment;
cut Emberheart.

**P2-10. Resolve compounding.** Under current Valor each Resolve die is worth about 2.5 Glow, so Study (2 Lessons) → gold
→ +1 Resolve gives +2.5 Glow on top of the better spell. Spellwright (+6) rewards the same investment again. Doublecast adds
passive Resolve. The P1-1 fix brings a die to 1.7 Glow under Valor/8 or 2.0 under Valor/6 (measured). Also cut Doublecast.

**P2-11. Rules that are ambiguous or break the engine:**
- Does a Surge *bonus* Moon die showing 1 halve the toll? (Proposed: bonus dice never Eclipse; a 1 deals 0.)
- Sulking Beast Test timing (see P2-2).
- Beast: "if none remain, they learn the Craving". State that a player who knows the Craving by a round-1 Sniff can still Guess only in round 2.
- Market bonus spells (see P1-3) and Lowlight in the Market: an all-in bid of 10 plus Lowlight earns 1 + Lot + 3 Glow, a Spark and a Lesson, which beats 1st place.
- Consolation in all-tie outcomes: every player's tie group includes last place, so **everyone** gains a Lesson whenever a
  challenge ties fully (all-MIDDLE Tug, all-no-bid Market, all-zero Beast). This inflates Lessons. Rule: "A tie group of all
  players gets no consolation."
- Kindlewink "watched rival cannot change", combined with that rival's own Undertow at the Reveal, has no ordering rule.

**P2-12. Finale teach-load.** "Every spell may be cast once in the finale" requires a finale reading for all 23 spells.
**Fix:** "In the Long Bell, only QUICK spells may be cast (once each), plus potions with a finale entry. Gold spells
give Resolve as now."

### P3 — polish

1. **Tweak windows.** There are about 16 per game at up to 10 s each (≈2.7 min), most of them empty. Shorten `T_TWEAK` to 7 s. Add an
   "auto-Spark" preset ("reroll my 1s"). Skip the window when no player holds a Spark, a QUICK spell or a potion
   (these are public or count-public facts, so nothing leaks).
2. **Serial 8-second windows.** Kindlewink, Owlsight, Turnabout, Undertow, the Moth Queen and the Choir each add a solo window while
   everyone else waits. Batch them into one shared "Second Look" window per step, at most one per challenge.
3. **Uneven doors and passages.** Spark Well alone (3 Sparks ≈ 1.5 Glow given diminishing returns) is weak against Trophy Hall alone
   (4 Glow). Make it 3 Sparks + 1 Glow. Passage values run from about 0.7 (Eavesdropping Vent) to about 4.5 (Root Cellar); normalise to 2.5–3.5.
4. **Ties round up.** This inflates Glow slightly (3-player 1st–2nd tie: 5.5 → 6 each). It is harmless, but round to nearest so totals stay at 16 per challenge at 4 players.
5. **Two players** is a different game: 6/2 awards, automatic targets, and the Choir always Shushes the leader. Either label 2 players as
   "duel mode" or add a neutral Ghost rival.
6. **Cauldron start luck.** A start of 2 vs 12 is a big swing. Try "start heat = 6 + 1 die".
7. **Rune Weaving default** "claim the highest face" makes every Ghost contest the same rune. Use "the highest uncontested-looking
   rune, ties to the one fewest claimed last round".
8. **§13 Glow table is out of date.** Finale ≈ 11–12 per player (not 10), Underdog dice ≈ 2.5 Glow each (not 1.75), and the Glowdrop engine is
   uncounted. Update it after the fixes.

---

## 4. Challenge scorecard

| Challenge | Decision quality (evidence) | Verdict |
|---|---|---|
| **Hall of Mirrors** | **Excellent.** Interior mixed equilibrium. At 4 players the mirrors are used 29/21/13/37% and all payoffs are within 0.02 Glow. At 3 players: 16/51/33%. At 5–6 the middle mirrors thin out (2–5% for mirror 3). | **Keep as is** (at 5–6, consider mirror 3 also giving a Spark) |
| **Cauldron Contest** | Good push-your-luck (best reply pushes from 15 to 17), but an ingredient check | Keep, P2-4 tweak |
| **Rune Weaving** | Plausible congestion plus set collection (not fully modelled) | Keep, verify (H20) |
| **Pantry Raid** | A war of attrition with good bones; low drama; crumbs cosmetic | Keep, P2-1 fix |
| **Midnight Market** | Bids are not prices under rank awards | Keep, P1-3 fix |
| **Spire Race** | One option dominated | Keep, P1-5 fix |
| **The Sulking Beast** | Trivial round 1; Test-dominated | Keep, P2-2 fix |
| **Gargoyle's Wager** | An estimator plus cheap talk | Probation, P2-3 fix |
| **Stargazer's Tug** | Collapses to an all-MIDDLE tie | Probation, P1-3 fix |
| **The Warding** | Public good collapses (holds 2%) | Probation, P1-3 fix; cut if hold < 40% |
| **Duelling Circle** | A lottery with dominant counters | **Merge** → Duel of Lanterns |
| **Lanterns Out** | A lottery with a near-dominant split | **Merge** → Duel of Lanterns |

New families: *Bluff & Read* {Duel of Lanterns, Gargoyle's Wager, Stargazer's Tug}, *Push Your Luck* {Spire Race,
Pantry Raid, Cauldron Contest}, *Tactics* {Midnight Market, Hall of Mirrors, Sulking Beast, Warding, Rune Weaving}.
That is 11 challenges, and the 1–2 per family constraint still works.

---

## 5. Cut or simplify, with a complexity budget

### What a player tracks today vs the target

| Item | Current | Target budget |
|---|---|---|
| Personal currencies | **6**: Glow, Sparks, Lessons, Bond, Ingredients (6 types), Potions (11 types) | **4**: Glow, Sparks, Ingredients (6), Potions (7) |
| Other personal trackers | Passage uses, crest used, Ambition progress, Ash, Shushed, Resolve | Passage uses, crest, Ambition, Bond, Resolve |
| Shared trackers | Dusk, Growth, creature stage, Keeper, Brightest, Lead seat | Dusk, creature (Growth = sum of Bond), Brightest |
| Spells | 23; 4 timings; 2 sides; ≈35 challenge-specific "spell notes" plus a finale translation for each | **16**; ≤ 2 spell notes per challenge; finale = QUICK only |
| Recipes | 11 | **7** |
| Workshop verbs (30 s) | 7 | **4**: Brew, Feed, cast CORRIDOR spells, drink |
| Passages | 12 | **8** |
| Creature powers | 6 creatures × 4 tiers | 6 × 3 tiers (the finale power merged into Mighty) |
| Serial solo windows | 6 kinds | 1 batched "Second Look" |
| Challenge rules | 12 rule sets; 5 to learn per game | 11; each ≤ 2 sentences + ≤ 3 exception lines |
| Finale rules to learn at minute 26 | 11 concepts | 8 (shown at the term reveal and always in the Hall) |

**Guideline:** at most 6 things a new player must hold in their head at any decision point. Today the Workshop asks
for about 9 (satchel, recipes, potions held, Lessons, gild targets, Bond race, Corridor spells, the gift ban and trade offers).

### Cuts (in priority order)
1. **Trade, Gift and the Trader Ambition.** They don't fit in a 30-second window, they create a kingmaking loophole (P2-6), and the Ambition can be farmed with null trades.
2. **Lessons as a currency.** Gild directly instead. Study Hall alone: "gild 1 spell"; shared: 1 Spark each. Forgotten Classroom and Tutor's
   Hour: "gild 1 spell". Honest Mirror: +1 Spark. Last-place consolation: +1 ingredient of your choice. Exam Week becomes "every
   gild also gives 1 Spark". Quickstudy becomes "Gild one of your spells, then discard Quickstudy." This removes a currency and the Study verb.
3. **Growth as its own track.** Growth = the total Bond on the table. Bond comes only from feeding and the Menagerie. Cut Hearthbond's Growth clause,
   Bloomtonic, Creature Treats' Growth clause and the Feeding Nook (replace it with "+2 Bond").
4. **Potions 11 → 7.** Cut Luckroot Tea, Sagebrew, Bloomtonic and Emberheart Elixir (resource converters, or a finale Resolve pump).
   Keep Steadyhand, Brightflask, Glowdrop (nerfed), Owlsight, Mirrorshade, Hushwater and Thornwater.
5. **Spells 23 → 16.** Cut Turnabout (a serial window), Swapwhistle (needs per-challenge semantics), Doublecast (a meta rule plus passive
   Resolve), Gloamward (villain-specific text), Wellspring (dull), Pilfer (take-that plus a Priority sub-rule) and Quickstudy (with Lessons).
6. **Passages 12 → 8.** Cut Painted Door, Lost Satchel, Founder's Portrait and Eavesdropping Vent.
7. **Duelling Circle + Lanterns Out → Duel of Lanterns** (P1-4).
8. **The finale "every spell once"** → QUICK spells only (P2-12).

The setup stays enormous after the cuts: 11 challenges in valid timetables × 5 villains × 10 modifiers × 6 creatures is still
more than 8 million terms.

---

## 6. Hypotheses the Monte Carlo must test (4 players unless stated; ≥ 100k seeded games per configuration)

| ID | Hypothesis | Exact metric | Pass threshold |
|---|---|---|---|
| H1 | Spire choices are balanced | Share of Glide / Dive / Slip over all laps, Expert vs Expert | each option 15–60%; Glide 2d6+2 EV within ±1 of Dive |
| H2 | Pantry has bust drama | Golem wake rate per raid; mean rounds; real (non-auto) choices per player | wake 15–35%; rounds 3.0–4.5; ≥ 2.0 choices |
| H3 | Cauldron is not an ingredient check | Mean Glow (holding 4 ingredients) − mean Glow (holding 0) | ≤ 1.0 Glow; P(Perfect 20) 15–35% |
| H4 | Duel of Lanterns has real splits | Share of situations where the Expert's split is mixed (5–95%); best fixed-split bot's win rate against Expert | ≥ 30% mixed; fixed-split bot ≤ 45% head-to-head |
| H5 | Market bids act as prices | Spearman correlation between Lot value and winning bid; no-bid share | ρ ≥ 0.5; no-bid share 10–40%; no single bid level > 50% of bids |
| H6 | The Warding sometimes holds | Hold rate per wave (Expert); payoff of always-0 vs the median plan | hold 45–65%; always-0 ≤ median |
| H7 | The Beast has a timing decision | Round-1 guess share; overall correct-guess rate; EV gain from a Test | round-1 guesses 10–40%; correct 35–60%; Test gain ≤ +2 points |
| H8 | The Tug doesn't collapse into ties | Share of Tugs where every player scores the same | ≤ 15% |
| H9 | The finale bluff is real | Among commitment policies, does any pure policy best-reply to itself? Mixed-equilibrium entropy | no pure symmetric NE; ≥ 3 plans with ≥ 10% share |
| H10 | The finale lands in the right toll | Heart falls in toll 1 / 2 / 3 / survives | ≤ 5% / 30–50% / 35–55% / 5–20% |
| H11 | The finale is not too decisive | sd(finale Glow) ÷ sd(pre-finale Glow); Last Light holder win rate | ≤ 0.70; ≤ 40% |
| H12 | Evening skill carries | Halfway leader wins; leader after challenge 1 wins | 45–60%; 30–40% |
| H13 | No Glow engine | Glow from potions per player (mean, p95); Engine bot win rate | ≤ 4 / ≤ 8; ≤ 35% |
| H14 | Ambitions are fair | Achievement rate per Ambition (Ambition-Focused bot / others); holder win rate vs baseline | 35–65% / 20–55%; ±4 pp |
| H15 | Houses are fair | Win rate per house | within ±3 pp of baseline |
| H16 | Catch-up works without rigging | P(last after challenge 1 finishes top 2); Underdog-die holder's finale Glow per die | ≥ 25%; 1.2–2.0 Glow per die |
| H17 | Kingmaking is rare | Games where a player with < 5% equity makes a targeted action (hex, Shush, Parry, Mirrorshade) that flips the winner | ≤ 5% |
| H18 | No pile-ons | Glow the Brightest loses to hexes per challenge (mean / p99) | ≤ 1.0 / ≤ 4 |
| H19 | Absent players aren't rewarded | Ghost (Default-only) win rate against 3 Experts | 3–8%, never above Random |
| H20 | Rune Weaving contest rate is healthy | Share of claims that are contested; best pattern distribution | 20–45% contested; Run of 4 / Four of a Kind ≤ 10% |
| H21 | Skill dominates luck | Random bot against 3 Experts; Expert against 3 Cautious | Random 5–12%; Expert ≤ 45% |
| H22 | Creature is not a runaway | Keeper's win rate; Keeper's Pride + creature-power Glow per game | ≤ baseline + 5 pp; ≤ 6 Glow mean |
| H23 | Dusk lands in band | Mean Dusk at the finale per villain (and with the Warding fix) | 4–9 for every villain |
| H24 | Pace | Real decisions per player-minute; total timer time; share of empty Tweak windows | ≥ 2.0; 24–32 min; auto-skip if ≥ 50% empty |

---

## 7. Five things to protect

1. **The universal skeleton.** Secret choose → simultaneous reveal → roll → tweak → score. Nobody waits for a turn, and the 6th
   player costs about 4 minutes. My timer budget gives about 24 minutes of maximum timers for a 4-player game (average challenge 2.2
   min, Corridor 1.0, finale 3.4), consistent with the 38–48 minute target. Every fix above keeps this shape.
2. **Hall of Mirrors** (and the congestion family it represents). At 4 players all four mirrors are used (29/21/13/37%) with payoffs equal
   to 0.02 Glow. It is the cleanest anti-coordination game in the pool, explainable in one sentence, and it feels like reading
   people. Use it as the template when fixing other challenges.
3. **A public timetable plus resources that carry across challenges.** The long-arc decisions are real and measurable. Ingredients
   carried into a Cauldron are worth up to +1.6 Glow. The first Spark carried into the finale is worth +1.6 Glow, the second +0.45 and
   the third 0, so "spend all but one or two" is a genuine, healthy decision. Gold spells feed Resolve. The variable setup gives no
   two evenings the same plan.
4. **Catch-up through tempo, not by taking Glow away.** The Bounty is paid by the bank, Defiance rewards a leader who still wins,
   gifts to the leader are banned and Underdog dice are public. In my model, removing Underdog raises a skilled player's win rate from 41% to 46%,
   so it bites without erasing skill, and the player last after challenge 1 still reaches the top 2 37–40% of the time.
5. **The emotional arc.** The villain's sigil on the leader, Dusk creeping in as a vignette, every phone rolling Moon dice at once,
   the visible Heart cracking, hidden Ambitions revealed one by one, and the Chronicle naming recipes after players. Fix the
   finale's *numbers* (P1-1), but keep its *staging* exactly as written in §16.

---

## Appendix: scripts and what they compute
All scripts are in `/tmp/claude-0/s/935337507796/scratchpad/critic/`:
`common.py` (Wand dice with Surges, Standard Awards with ties) · `spire.py`, `spire_fix.py`, `spire_fix2.py` (lap EVs, 3-lap ranked equilibria, variants) ·
`pantry.py`, `pantry2.py`, `pantry3.py` (threshold best responses, hidden threshold, personal-bag variant) · `cauldron.py` (DP for optimal stopping, P(Perfect 20), ranked sim, ingredient value) ·
`lanterns.py` (split EVs, alcove luck) · `duel.py` (safe-counter frequency) · `lduel.py`, `lduel2.py` (merged duel: fictitious play) ·
`market.py`, `market2.py` (bid equilibria, current vs fixed scoring) · `mirrors.py` (equilibrium by N) ·
`warding.py`, `warding2.py`, `warding3.py` (public-goods equilibria and fixes) · `beast.py`, `beast2.py` (guess/sniff/test DP) · `tug.py` (band odds, all-MIDDLE) ·
`finale.py`–`finale6.py` (damage per die, Heart timing, best-response matrices, Blotto variants) · `wholegame3.py`, `check.py`, `check2.py` (finale settings compared; Night Owl and Lightbringer rates; Glow per Resolve die) · `sparkval.py` (Spark value) ·
`ambitions.py` (achievement estimates) · `potions.py` (Mirrorshade, Glowdrop engine) · `wholegame.py`, `wholegame2.py` (stylised full-game catch-up and variance model) · `timers.py` (timer budget).

Caveat: the whole-game model is stylised (random challenge ranks with an optional skill shift). Treat its percentages as
directional; the real engine simulation (§6) is the arbiter. The challenge-level equilibria use the actual rules and
are robust to the stated valuation assumptions, except where a sensitivity is reported (the Market).
