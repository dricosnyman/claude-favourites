# Text review of the nine challenge screens against the engine: findings to fix

Files are in `mistlecroft/src/`; "engine" is `10_engine.js`. Line numbers are for commit `e3cd9ab` and may be a few lines off.
No villain or term modifier changes any challenge number in `K`. The one modifier that reaches these screens' sums is
**Comet Season** (`v.term.modifier === 'comet'`): no Surge chain limit, and +1 per bonus die.

## A. Wrong: a player can lose by believing it

1. **Beast, "Then a sure 7" is false after a Second Look** (`42x_beast.js` ~298).
   Now: `n === 2 ? 'Then a sure ' + nxt : 'Then 1 in ' + (n-1) + ' or better…'`, where `n` includes what a rival's notes ruled
   out (`lent()`, ~114). Engine (resolve, ~1461): clues are drawn only from what *you* have not learned, so a Sniff can hand
   you one you already read in the rival's notes (33–67% of the time). Without a Second Look the text is right.
   Fix: when any dish is marked `lent`, show `'Then ' + nxt + ', if your nose finds something new'` instead.

2. **Rune, "It suits no rival best: it should be yours"** (`42x_rune.js` ~289). Such runes were still contested 35–50% of the
   time between ordinary bots. Fix: "It suits no rival best: less likely to be contested", and for the opposite line
   "It suits Ben best too: a roll-off is likely" (keep the name dynamic).

3. **Rune pitch, "Weave four runes…"** (`42x_rune.js` ~48). A roll-off loser gets no rune that round (engine ~1755); most
   weaves end with fewer than four. Fix: pitch "Weave up to four runes…"; in the demo "High roll wins it. The loser gets a
   Spark, but no rune".

4. **Rune, the winner announced at the end can be wrong** (`42x_rune.js` ~195–201). The `rune-final` score leaves out bonuses
   and hexes cast when you have no roll-off (`finishChallenge` adds them later through `pp.adj`), and "X and Y share the best
   weave" ignores the tie-break (the higher pattern). The results note can fail to add up for the same reason.
   Fix: take the winners and scores from `later('awards').rows` (`pos === 1`, `score`) when that event is in the script; in
   the note, add "magic +2" (or −2) when the score differs from sum plus pattern.

5. **Spire, "Ava and Ben cross the last spire together", with "Home first" on both** (`42x_spire.js` ~267–268). The engine's
   tie-break is the higher last lap. Fix: when tied on the total, filter the winners by the highest `e.moves[p]` of the last
   lap and say "Level on 31: Ava's faster last lap decides it"; only if that is level too, say they cross together.

6. **Mirrors: ranges, averages and "who leads" ignore Surges.** Mirror dice do Surge (a 6 rolls a bonus die).
   Lines ~18, 26, 197 ("3 to 18, about 11"): true means are 4.2 per die (4.4 in Comet Season): 1 die 4.2, 2 dice 8.4, 3 dice
   12.5, 4 dice 16.7, 5 dice 20.9; the stated maximum is beaten 10–17% of the time. Line ~100 ("Your 12 leads…", "a tie halves
   it") is shown before the Surge dice fall, and the leader changed afterwards in 27% of shared mirrors.
   Fix: `avg = Math.round(m * 4.2)` (4.4 in Comet Season); caption like "3 dice · about 13 · every 6 Surges" (no hard
   maximum); add ". A six will still Surge" to the leader line when anyone in that mirror shows a 6.
   Trivial: two 1s in mirror 1 each score 1, but it says "Your 1 takes…".

7. **Pantry: the same Surge problem.** Line ~88 "+1 to 6": a shelf is worth 1–5, or 7 and up (mean 4.2). Lines ~68 and ~107
   "+6 this round": a shelf 6 Surges, so it is never exactly 6. Lines ~62–63: the "+x" badge leaves out Comet Season's +1 per
   bonus die and the Mighty Lanterntoad's +2, so die plus badge does not match the gain.
   Fix: "One die, and a 6 Surges"; "+6 and a Surge"; badge = gain minus the die.

8. **A Spark is offered to a player who has none.** `T.tweakCtl` shows the given title even with 0 Sparks if the player can
   still cast something. `42x_spire.js` ~302 ("That 1 drags you back. Reroll it for a Spark?" and "Tap a die to reroll it for a
   Spark") and `42x_pantry.js` ~106 ("Reroll your shelf die for a Spark?").
   Fix: with `c.sparks === 0`, use "Any last-moment magic?" as the Mirrors, Rune and Beast screens already do.

9. **Beast demo teaches wrong odds** (`42x_beast.js` ~264–267). It crosses out two dishes, then says "Guess now, 1 in 4, for
   9". The engine gives exactly one clue at the start, so round 1 is 1 in 5. Fix: cross out one, "Guess now, 1 in 5, for 9";
   after the Sniff's two more, "Next round, 1 in 3, for 7".

10. **Cauldron, "nothing can go wrong"** (`42x_cauldron.js` ~254, under Stir at heat 14 or less). A rival's hex adds heat
    (engine `hex`, ~1623). Fix: "no face boils over".

## B. Misleading, or a correction that was lost

11. **Market** (`42x_market.js`). Line ~260, pitch: it lost "rounded up" (engine uses `ceil`: 9 kept pays 5). Fix: "Every two
    Moonbeams you keep become a Glow, rounded up." Lines ~142, 150, 170, "Glow at least": a hex lowers kept Moonbeams, so it
    is not a minimum. Fix: "Glow if you win them all" (check what the number shown really is before wording it; it must be
    true). Line ~145, "8 kept: +3 Glow": the count ignores bonuses and hexes but the Glow includes them; the results note then
    says "Kept 6". Fix: use the awards row's `score` for the count where available.

12. **Cauldron pitch lost "once"** (`42x_cauldron.js` ~93). Fix: "…once, add a herb for its exact heat…" (`CAULDRON_ADD_MAX`
    is 1).

13. **Warding** (`42x_warding.js`). Line ~219, "Without you, the others need about 7 Light": at 2 players the one rival can
    pour at most 4 and the weakest wave is 5; at 3 players the others need 10 but can pour 8, which holds 28%. Fix: compute
    it: if the others' maximum cannot reach the weakest wave, "Without you it cannot hold, unless Sparks help"; if their
    maximum holds less than half the time, "Without you, even all their Light holds only N% of the time".
    "Dusk" means two things: the dome label "Dusk 12" (~44) and "The dusk is 3 ahead" (~129) mean the wave's Strength, while
    the top bar of the game shows the game's Dusk. Fix: label it "Wave" ("The wave is 3 ahead").
    Missing from the pitch (~58): holding lowers Dusk by 1 and breaking raises it by 1. Add it briefly.

14. **Pantry leaves out two rules.** Slipping out also gives 1 random ingredient (engine ~1257). Fix: on the door pad,
    "Bank 12, and grab a herb". Every player who Hushes pays, but the Snore die rerolls only once; the pad (~109) says only
    "1 Spark: a new snore". Fix: "1 Spark: the snore rolls again (once, however many hush)".

15. **Spire.** Line ~43: the Slipstream figure "+1 to 6, and the wake" ignores the Surge. Cards in Comet Season still read
    7–12 and 5–14; the true middle halves are 7–13 and 5–15. Line ~163: in Comet Season the +1 per bonus die is described as
    "by magic"; say "by the comet". The "Fastest lap" flag earns 1 Spark and the board never says so: "Fastest lap: +1 Spark"
    (in Rivalry Term check the engine for the amount).

16. **Demos that skip rules.** Spire ~285, "6 + 5 − 3 = 8": the 6 would Surge; use 5 + 5 − 3 = 7. Rune ~213, "Five runes
    hang on the loom" with three weavers: the engine offers players + 1; add a fourth weaver or say "One rune more than there
    are weavers".

17. **Tug hints, minor** (`42x_tug.js` ~242–243). "Far out: a long pull, all yours" is the same at every table size, and
    "crowded" / "likely shared" are guesses about people, not rules. Fix: keep to what is true ("Far from where the dice tend
    to open: you will have to pull") and drop the guesses about rivals.

## Checked and correct (do not change)
Market lot counts and texts, crate bands, ties; Spire normal-term figures, the wake, gap texts; Cauldron "N in 6 boil over",
herb heats, tie wording, Perfect 20; Warding "holds N%" and ranges, +4 / +2 / −1, Spark = 2 Light; Mirrors perks, halved
ties, results note; Pantry wake and Hush figures, round 8; Beast "1 chance in N", the die rule, Test rules, 9/7/5, +2 Bond;
Rune pattern reading and totals, ladder values; Tug pay scale, "within 2 of N" percentages, Spark costs.
