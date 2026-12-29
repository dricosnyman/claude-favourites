# Layout faults to fix on the challenge screens (from the final look-and-play QA)

**Status: done** (commit `7fa7485`, 29 December 2026). Every A and B item and the quick C items are fixed. What gave way: with 5–6 players on a 360×640 phone and spells in hand, some decoration is hidden (the golem's die faces, Spire card pictures turn faint, Rune's round line, the empty dice tray in Mirrors while choosing). Left open: the Market "find" picker is the shared Corridor picker, and on small phones the last herbs still need a scroll. This list is kept as a record.

The game is stable: 61 challenge runs, 0 errors, nothing stuck. The faults are layout, mostly at **360×640 with 5–6 players**,
where a real phone is even shorter than 640 px because of the browser's bars. Pictures: P = `/tmp/claude-0/s/700710134221/scratchpad/qa_look/shots`
(taken on an older build; texts have changed since, layout has not).

Rule for every fix: at 360×640 with 6 players **and a spell in the tray**, everything a player must tap or read to act (their own
dice, the choices, the main button) lies fully inside the stage without scrolling. Where something has to give, shrink or
compress the decoration and the rivals, never the player's own controls. Rivals in one compact row is the pattern Beast,
Cauldron and Warding already use. Do not change what a screen looks like at 412×915 with 4 players unless an item says so.

## A. Must fix
A1. Your own dice or choices are below the visible area at 360×640 with 6 players:
- **Pantry** (`42x_pantry.*`): Stay / Slip out are out of view with a spell in the tray (`P/S6_pantry/06_r2_choose.png`) and cut in
  half without one (`P/S6_pantry/12_r3_choose.png`); this step has a 15-second timer. The shelf die and the Hush pad are hidden in
  the reroll step (`P/S6_pantry/03_r1_tweak.png`). Shrink the golem panel and put the rivals in one compact row.
- **Gargoyle's Wager** (`42_challenges.js`, `42_challenges.css`): your three dice are nearly hidden in the reroll step
  (`P/S6_wager/03_r1_tweak.png`); when guessing, the "more below" arrow covers the star scale and your own dice are out of view
  (`P/S6_wager/06_r1_choose.png`).
- **Spire** and **Mirrors**, reroll step: your dice are cut (`P/S6_spire/05_r1_tweak.png`, `P/S6_mirrors/06_r1_tweak.png`).
- **Market**: the + and − of the lower two stalls are cut, and the "Glow you keep" panel is out of view
  (`P/S6_market/01_r1_choose.png`).
(The Duel has the same fault but lives in a shared file; somebody else is fixing it.)

## B. Should fix
B6. **Market results do not add up**: Lantern Oil's 4 Glow is missing from the results row, so a player is shown 5th with +3 and
    then marked "Now the brightest" (`P/L6_market/10_r9_awards.jpg`). In the results note (`note(row, awards)`), say it, for
    example "Kept 6 · Lantern Oil +4 Glow".
B8. **Players who are finished are still asked to choose.** Cauldron asks "Ladle, herb or lid?" after you have settled
    (`P/S6_cauldron/09_r2_choose_watch.png`); Beast asks "Who dares to guess?" after you have guessed. Say what is true, for
    example "You have settled at 9. Watching the others" and "Your guess is in. Watching the others".
B9. **Covered names and numbers at 360×640 with 6 players:**
    - Beast: a leaf badge hides the names ("Be", "Cl") and dice hide the clue counts (`P/S6_beast/05_r1_tweak.png`).
    - Warding: the first die covers the wave number "2", and the "Ward" and wave labels overlap their numbers
      (`P/S6_warding/05_r1_tweak.png`); score badges touch rivals' names at every size.
    - Tug: rivals have no names, only pictures (`P/S6_tug/01_r1_choose.png`). Show at least a shortened name.
    - Mirrors: the locked-in seal covers rivals' scores, also at 412×915 (`P/L6_mirrors/09_r2_choose.png`); "Laughing" is cut to
      "Laugh…" at 360×640 with 6 players.
B12. **Title-card demos in landscape (915×412) are badly laid out:** Beast, the sixth ingredient is cut off
    (`P/W4_beast/01_brief.png`); Rune, tiles squeezed and the empty weave floats above the beam (`P/W4_rune/01_brief.png`);
    Warding, the dome is pushed into the lower left (`P/W4_warding/01_brief.png`); Mirrors, thin and off-centre
    (`P/W4_mirrors/01_brief.png`).

## C. Polish (do these if they are quick and safe)
- "Keep them" on the reroll button when there is a single die (Pantry, Mirrors, Beast): "Keep it".
- "Herb" and "ingredient" are used for the same thing. The rulebook and the family guide say "ingredient"; the shared screens say
  "herb" in short labels. Leave short labels, but do not use both words on one screen.
- First-time players: Warding, each rival card has three unlabelled figures (points, Light poured, Light left): label or simplify.
  Cauldron, the brass rule with coloured dots beside your pot is not explained: one short caption. Beast, "Test" does not say
  that the answer comes privately at the reveal: add it. Wager, the 10 / 6 / 3 pay scale appears only after you have picked a
  number: show it from the start.
- Wager in landscape: the main button overlaps the satchel (`P/W4_wager/05_r1_tweak.png`).
