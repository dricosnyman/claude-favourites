# Engine and balance: handoff (29 December)

For someone new to this project. Mistlecroft is a party game for 2–6 phones. `RULES.md` is the rulebook. `src/10_engine.js` holds the rules, the numbers (`Engine.K`), the card texts (`Engine.CONTENT`) and the computer players. `tools/sim.js` plays games between computer players and `tools/test.js` holds the rules tests. "Glow" is the score; a "toll" is one of the 3 rounds of the finale; the "Heart" is the villain's health; "Dusk" makes it bigger. H1–H24 are the balance targets in RULES §15.

**Owner's files:** `src/10_engine.js`, `tools/sim.js`, `tools/test.js`, `RULES.md` (numbers), `BALANCE.md`, `dev/balance/`. `view()` may gain fields but never lose or change one. A rule change needs the lead's approval.

**State:** 474 tests pass and nothing is half done. `tools/e2e.js` has not been run since the changes below. No long check (`--check`) has been run on them either; before them, 20,000 games had no error.

## The lead's six decisions
1. **7 challenges by default:** done (lobby, engine default, Ambition numbers, RULES). Judge H1–H24 at 4 players and 7 challenges; check other sizes only for H10, H12 and length.
2. **Hearthbond 1 / 2 Bond:** done. Owners in four-Expert games win 33% at 7 challenges (fair share 25%). **Starfall and Thunderclap: left alone**, because small changes did not help: Starfall as a rare 35 → 33%, Thunderclap doubled to 2/3 stayed at 19%, Brightspur 3/5 changed nothing (`dev/balance/len7/s1_spells.txt`, 2,000 games each).
3. **Gloam, +1 Dusk per Corridor and not per visitor:** done. Its mean Dusk is now 6.3 (was 11).
4. **No Shadow-walker under the Gloam:** done.
5. **Bands judged wrong** (H5 no-bid, H7 round 1, H19, H21 Random, H22, H23): agreed; BALANCE.md must give the evidence in one sentence each. H23 now passes by itself.
6. **More finales reaching toll 3:** partly done, see below.

## Numbers changed since the last handoff (engine and RULES agree)
- Heart per Resolve die: `HEART_PER_DIE` 6 → 6.5, plus the new `VILLAIN_HEART` table: Choir +0.5, Gloam 0, Warden −0.5, Crown −0.5, Moth −1. `LONGNIGHT_HEART` +0.5. These replace `WARDEN_HEART_PER_DIE` and `LONGNIGHT_HEART_PER_DIE`. Reason: against the Moth the Heart fell in 75% of games and against the Choir in 92%; now all five are 80–90%.
- `K.AMB` and the Ambition card texts now hold the 7-challenge numbers; `AMB_LENGTH` holds the shorter terms. The values for each length did not change.
- All earlier changes (v2.0 → v2.1) are listed at the top of RULES.md.

## When the Heart falls (7 challenges, 4 players, 1,500 games each)
| Table | toll 1 / 2 / 3 / survives | before (Heart 6) |
|---|---|---|
| 8 strategies mixed (`all8`) | 3.4 / 32.0 / 44.1 / 16.9% | 4.9 / 38.7 / 38.7 / 14.3% |
| four `balanced` | 1.5 / **53.3** / 33.3 / 9.3% | 2.4 / 61.7 / 26.9 / 7.8% |
| four `expert` | not measured with the new numbers | 3.8 / 39.2 / 46.8 / 7.9% |

The aim is toll 2 at 50% or less and survival at 20% or less. Only `balanced` still misses, by 3 points. A flat 6.5 without the villain table gave `balanced` 49.3%, but mixed tables then survived 23%. Try `HEART_PER_DIE` 6.75, or accept it: four identical players who all follow one fixed plan are not a real table.

## H1–H24 at 7 challenges (`all8`, 1,500 games, current numbers)
- **Pass:** H2 (wake 25%), H8 (3.1%), H9, H10 (above), H11 (0.50; Last Light holder wins 35%), H13 (Engine 29.5%), H15 (23.3–26.2%), H16 (40%), H23 (Dusk 4.1–7.9).
- **Part:** H1 (Dive 1.4 above Glide, limit 1) · H3 (ingredient gap 1.2, limit 1.0) · H5 (no-bid 0%) · H6 (ward holds 65.8%, limit 65) · H7 (right 61.5%, limit 60) · H12 (halfway leader wins 44.4%, minimum 45; first leader 33.6%) · H14 (Ambitions met 31–73%, limit 55; Comeback worst, +6 pp) · H20 (contested 51%, limit 45) · H22 (Keeper wins 39.6%, limit 30) · H24 (37.9 minutes if all timers run out; the 24–32 band was written for 5 challenges).
- **Not yet measured at 7:** H4, H17, H18, H19, H21. At 5 challenges: H4 47% pass, H17 0.8% pass, H18 0.08 pass, H19 Ghost 9.6% v Random 3.1% miss, H21 3.1% and 45.9% miss.
- **Length at 7:** 25 minutes of play if people use 60% of each timer; 32–45 with lobby and recap (an estimate).

## State of the documents
- **RULES.md** is v2.1 and matches the engine numbers above. I proofread §1–§5 and §8–§14; §6 only where lines changed. Still at 5 challenges: the finale paragraph "Why it works" (§10.2) and "Sources of Glow" (§13).
- **BALANCE.md is still the old v1.0 report.** `dev/balance/BALANCE_draft.md` is a draft for 5 challenges with `@PLACEHOLDERS@`. Correct two things in it: "100% of waves" for the Warding should be "about 85%", and `DUSK_START` was never tested. The leaks among the 22 audit bugs number eight, not nine.
- Data in `dev/balance/`: `bands1.md` (all bands at 5), `chain.txt` (each change one at a time; print with `chainfmt.py` after fixing its path), `abl1.txt` (switching features off), `abl2.txt` and `chk_N.txt` (other player counts), `len7/` (7 challenges). Older scripts there contain dead `/tmp` paths; use `q.sh`.

## Next steps (run in `mistlecroft/`)
1. Decide on the Heart: `echo "--games 1500 --mix balanced --length long --set HEART_PER_DIE=6.75" | dev/balance/q.sh /tmp/heart`; repeat with `all8` and `expert`.
2. All bands at 7: `node tools/sim.js --bands --games 8000 --length long --workers 2 --md /tmp/bands7.md` (allow 30 minutes or more; run it in the background).
3. Headline checks: `--games 2000 --mix all8 --length long --players N` for N = 2, 3, 5, 6, and `--length standard` for N = 4.
4. Write BALANCE.md from the draft, then update RULES §10.2 and §13 with the 7-challenge numbers.
5. Final checks: `node tools/sim.js --test`; `node tools/sim.js --games 4000 --mix all8 --players N --check` for N = 2–6; `node tools/build.js --out /tmp/dist`; `node tools/e2e.js --dist /tmp/dist`.
6. For the screens' owner: `src/41_table.js` line 1148 still says "Each visitor adds 1 Dusk"; it should say "If anyone comes, Dusk rises by 1".
7. Delete this file when nothing is open.
