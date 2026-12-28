# Engine and balance: handoff (paused 28 Dec, usage limit)

**State.** `src/10_engine.js`, `tools/sim.js`, `tools/test.js` parse and work: 473 tests pass. All my simulations are stopped. Nothing is committed. `RULES.md` is now v2.1 and generated to match the engine; I have not re-checked it line by line. **`BALANCE.md` is still the old v1.0 report**, although RULES v2.1 points to it.
Checked: 20,000 games (4,000 each at 2–6 players, `--check`) had 0 refused actions, 0 stuck games, 0 invariant violations. The scratch build and `e2e.js` passed before the last Ambition-length edits; run both again.

## Audit: found and fixed in the engine
- Crashes in `view()`: every Tug; the Beast's briefing; a spectator in the finale.
- Leaks: finale Owlsight showed all rivals; Wager casts and rerolls before the Reveal; first potion named in `brew`; Second Look watchers (`step.anon`); Undertow announced at the lock; Tweak window opening; Secret Passage identity; which potion the Moth ate.
- Rules: blocked Tug nudges paid a Spark; finale `commit` lost potion ids; Loot (drops without a gain, exhausted rankings, decliners); Thunderclap in the Cauldron hit players yet to act; gold Glimmerward rebound ignored protection; Beast Test allowed in round 3; Ghost discards; Tailwind rewards; bot moves and reading screens affected `missed`; Ambition numbers wrong in Short and Long terms; dead v1 code removed.

## Still to audit or fix
- Not my files: `20_net.js` ghost loop skips a connected but idle player; it should not skip a seat with `st.g.P[pid].missed >= 1`. `40_screens.js:332` hard-codes term lengths (use `CONTENT.startOptions`). `41_table.js:387` should show `v.you.ambition.text`. (Line numbers may have moved.)
- Unclear rules, engine's choice kept: no Glowdrop in Tug round 1; Market placement counts for Ambitions; last place's consolation ingredient is a choice step; Tailwind at the Apothecary gives 1 random ingredient; `term.seed` is visible to phones.
- Spells had no audit for strength until today; see "Open tuning".

## Constants changed (old → new; all in the engine and in RULES v2.1)
- `HEART_PER_DIE` 5 → 6, Warden 4.5 → 5.5, Long Night 5.5 → 6.5. `DUSK_PER_CHALLENGE` 1 → 2.
- `WARD_BASE` 2 → 4/3/2/0/−2 for 2–6 players. `WARD_CRAVEN` 3 → 1.
- `BEAST_TWO_FROM` (new): 2 clues from a roll of 4 → 5. `KEEPER_PRIDE` 2/4/6 → 1/2/3. `TOAD_RESOLVE` 1 → 0.
- Ambitions: Alchemist 3 → 2, Beastfriend 6 → 7, Steady Hand 3 → 4, Gambler 2 → 1, Lightbringer 2 → 1, Night Owl 30 → 33, Dawnbringer 3 → 2. New `AMB_LENGTH` table for other term lengths.
- `LENGTH.long` 6 → 7. Timers (s): Draft 45→60, Term 25→30, Brief 12→25, Tweak 7→12, Doors 20→30, Loot 20→25, Workshop 30→45, Shush 10→15, Hunger 8→12, finale Choose 25→40, finale Tweak 7→12, Duel 20→30, Market 40→50, Beast 25→30, Wager/Mirrors/Tug/Warding 20→25, Cauldron/Rune 15→20.

## Latest H1–H24 (4 players, 20,000 mixed games / 5,000 four-Expert games; current constants)
- **Pass on mixed tables (10):** H2 wake 24.6%, 3.3 rounds, 2.7 choices · H4 47% of splits mixed, fixed splits win 38–41% · H8 2.6% · H9 no plan best-replies to itself · H11 0.60, Last Light 37.8% · H13 0.22 potion Glow, Engine 28% · H15 houses 23.2–27.2% · H17 0.8% · H18 0.08 / 3 · H24 2.9 decisions a minute, 28.4 min, 28% empty.
- **Part (12):** H1 shares 31–36%, Dive 1.3 above Glide (limit 1) · H3 ingredient gap 1.05 (limit 1.0), Perfect 26% · H5 ρ 0.75, no-bid 0.1% (10–40) · H6 ward holds 64% / 49%, but always giving 0 earns 4.4 v 4.2 against Experts · H7 round-1 guesses 16%, right 62.5% (max 60), Test +1.9 · H10 6.0 / 39.1 / 38.4 / 13.5% (toll 1 max 5) · H12 44.7% (min 45), 33.8% · H14 35–68% / 30–58% (max 65 / 55), worst holder −3.2 pp · H16 last to top 2 40%, but one random extra die is worth 1.02 Glow (min 1.2) · H20 contested 50% (max 45), big weaves 6.9%; Experts 36% and 21% · H22 Keeper wins 39.6% (max 30), 2.9 Glow · H23 Dusk choir 2.7, warden 3.6, moth 5.0, crown 6.6, gloam 10.8 (4–9).
- **Miss (2):** H19 Ghost 9.6% v Random 3.1% (3–8%, never above Random) · H21 Random 3.1% (5–12), Expert v 3 Cautious 45.9% (max 45).
- Bands I think are wrong: H5 no-bid, H7 round-1 guesses for good players, H19 "never above Random", H21 Random, H22 +5 pp, H23 one range for all villains.
- **By player count (2/3/4/5/6):** halfway leader wins 68/55/45/40/35%; seats within ±2 pp at 2–4 (5 and 6 not measured); minutes at 60% of timers 18.3/18.8/18.9/19.0/19.1, all timers 27.5–28.7. At 2 players the Heart falls in toll 1 in 12%.
- **Length at 4 players:** 3 / 5 / 7 challenges = about 13 / 19 / 25 min of timed play. With lobby and Chronicle I estimate 25–35 min for 5 and 32–45 for 7.

## Rule proposals (not implemented)
1. **DECIDED by the client: 7 challenges is the default.** Done: the lobby starts on `long`, shown as Quick 3 / Medium 5 / Full 7 (ids unchanged). Still to do: judge H1–H24 at 7 challenges, not 5. H10 and H12 both pass at 7 (47.2%).
2. **Gloam:** +1 Dusk per Corridor in which anyone opens the Darkened Door, not per visitor. Dusk 10.8 → 5.8, Heart falls 75 → 87%, H10 goes from part to pass (4,000 games, tested together with 3).
3. **Shadow-walker under the Gloam** is achieved 16% of the time. Counting the Darkened Door as "alone" gives 98%, which is too easy; not dealing it under the Gloam is better.

## Open tuning (not in the engine)
- **Hearthbond is too strong:** Expert owners win 37% (fair share 25%). With base 1 / gold 2 Bond: 30.7%, Keeper 41.7 → 37.8%, H12 45.2% (3,000 Expert games). I recommend it. It changes the numbers, both card texts and RULES §7.
- **Starfall** owners win 36%, **Thunderclap** 18%. Tests (Starfall rare; Thunderclap 2/3 with Brightspur 3/5) were stopped before giving a result.

## Exact next step
1. Apply Hearthbond 1/2 in `10_engine.js` (`spells.hearthbond`: `bond` values and both texts) and RULES §7; run `node tools/sim.js --test`.
2. Run `node tools/sim.js --bands --games 20000` (about 32 min).
3. Fill in and copy `/tmp/claude-0/s/935337507796/scratchpad/balance/BALANCE_draft.md` to `BALANCE.md`; its inputs (`bands1.md`, `chain.txt`, `abl1.txt`, `abl2.txt`) are in the same folder. If scratch is gone, rewrite it from this file.
4. Final checks: build to scratch, `tools/e2e.js`, 20,000 games with `--check`. Then report to the lead.
