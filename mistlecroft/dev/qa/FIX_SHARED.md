# Layout faults to fix on the shared screens and the finale (from the final look-and-play QA)

**Status: done** (commits `7c049d0` and `7fa7485`, 29 December 2026). Every A and B item is fixed, and every C item except the one the list says to skip. Left open: with 4–5 doors in the Corridor on a 360×640 phone, the hint line and the door details still need a scroll (the doors, the passage and the button do not). This list is kept as a record.

The game is stable: no errors, nothing stuck. The faults are layout, mostly at **360×640 with 5–6 players**, where a real phone
is even shorter than 640 px because of the browser's bars. Pictures: P = `/tmp/claude-0/s/700710134221/scratchpad/qa_look/shots`
(taken on an older build; layout has not changed since).

Rule for every fix: at 360×640 with 6 players and a spell in the tray, everything a player must tap or read to act lies fully
inside the visible area without scrolling. Do not change what a screen looks like at 412×915 with 4 players unless an item says so.

## A. Must fix
A1. **Duel of Lanterns** (end of `src/41_table.js`; its styles are in `src/shell.html`, classes `du-…`), 360×640, 6 players: the text
    says "Tap one of your dice" but only the tops of the dice show (`P/S6_duel/03_r1_tweak.png`); when choosing, the Strike and
    Guard labels are hidden and the arrow sits on the swap button (`P/S6_duel/12_r2_choose.png`). Compress the rivals into one
    compact row on short screens with 5–6 players and keep the player's own dice and labels fully in view.
A2. **Results screen after a challenge** (`41_table.js`, the `awards` beat; classes `res…`, `rs-…` in `shell.html`), 360×640, 6
    players: the last-placed player's row is half hidden, and this is a timed moment with no button
    (`P/S6_market/07_r9_awards.jpg`, `P/S6_beast/18_r9_awards.jpg`). Smaller rows for 5–6 players, with the note on one line.
A3. **The "more below" arrow covers what people are reading** (`.tb-more` in `41_table.js` `mount()` and `shell.html`). On the Beast
    title card it hides the middle of every demo caption, even at 412×915 (`P/L6_beast/01_brief.png`); at 360×640 it sits on the
    villain's name (`P/term/03.png`); it also covers door, spell and ingredient text. Move it to the right edge (a small round
    button) so it never lies on centred text, and hide it when less than about 12 px is left to scroll.

## B. Should fix
B1. **Villain introduction (the `term` step), 360×640:** the description is cut off, then covered when "I am ready" appears; the
    page moves on by itself after about 5 seconds, so it cannot be read; and it never states the villain's evening rule
    (`P/term/02.png`, `P/term/03.png`). Smaller painting on short screens, one line for the evening rule
    (`C.villains[id].evening` and `.eveningText`), and each page stays long enough to read (do not change engine timers; the step's
    own paging is in `41_table.js`).
B2. **Finale, small dice: the Full Moon ring is out of place** (`src/43_finale.css`, `.fn-d.full::after`, and how `.fn-d` holds its
    canvas). The die drops halfway out of its ring, shows a dark red hole and covers the "Hunted" tag; it happens on every 12 in
    portrait runs; the big dice are fine (`P/fin_gloam/13_t2_tweak.png`, `P/fin_choir/05_t1_tweak.png`). Likely cause: the ring's
    scale animation `blHalo2` or the die's canvas size inside the `.fn-d` grid cell.
B3. **Finale, 6 players, 360×640** (`43_finale.js`, `43_finale.css`): a player with three dice has the total hidden behind the
    third die (`P/fin_choir/05_t1_tweak.png`); the pouch covers the "No spells" tag so it reads "o spells"
    (`P/fin_choir/10_t2_commit.png`); damage numbers print over each other at the start of the ending
    (`P/fin_choir/25_over_00s.png`).
B4. **Finale: the picture jumps.** On a short phone with spells in hand the bell is replaced by a "Heart 111" chip during the
    reroll step, and the bell returns the moment you lock in (compare `P/fin_choir/21_t3_tweak.png` with
    `22_t3_tweak_locked.png`). Make it steady for the whole reroll step: either a small bell in both states or the chip in both.
B5. **"Another evening" is one tap with no question** (`43_finale.js`, in `rest()`): it sits under the Chronicle's Next button and
    sends the whole room back to the lobby. Ask first (for example the button turns to "Tap again: everyone returns to the
    lobby" for a few seconds). The same for "Play this exact term again".
B7. **A Spark is offered to players who have none.** The shared `T.tweakCtl` in `41_table.js` shows the caller's title ("Tap one of
    your dice to reroll it for a Spark") even when `c.sparks` is 0 (`P/S6_duel/09_r2_tweak.png`). With 0 Sparks say
    "Any last-moment magic?" (or "Nothing to tweak…" as now when there is nothing at all), whatever title the caller passed.
B10. **Lobby** (`src/40_screens.js`, `shell.html`): term length and "Ring the bell" (start) are far below the first screen with no
    hint (`P/lobby_360x640_6/15_lobby_alone.png`): pin the start button to the bottom of the screen for the host. Two players can
    have the same name and familiar (`P/lobby_360x640_6/18_lobby_full.png`): this needs no engine change, just show a small "2"
    after the second identical name on screen (lobby and table) so they can be told apart. Small labels are 10.5–12.5 px: raise
    to 13 px.
B11. **"How to play" cards have text of 5–10 px** (`40_screens.js`, `HOWTO`; `P/lobby_360x640_6/07_howto0.png`): the small cards
    drawn as pictures carry unreadable text. Make the cards larger, or give them no text (`Art.card` with empty `text`).
B13. **Landscape Reckoning:** the fourth player's score is hidden behind "Skip" (`P/fin_warden/28_over_16s.png`). Move Skip out of
    the lanes' way.
B14. **Corridor and Lantern Rite, 360×640, 6 players:** the secret passage is below the visible doors, so a new player may never see
    it (`P/corr_360x640_6/05_corridor_doors.png`); in the Rite the house powers are cut off until you scroll (`01_rite_rite.png`
    in the same folder).

## C. Polish (do these if they are quick and safe)
- "Choose 2 more" appears before any spell has been picked in the draft: "Choose 2".
- "Last Light" is clipped at the bottom at 360×640 in the ending (`P/fin_gloam/18_over_05s.png`).
- The Keeper is announced in the ticker while Market lots are still being sold, which spoils the reveal
  (`P/T2_market/04_r1_tweak.png`): hold such ticker lines until the script has played.
- Names are shortened in the landscape header ("Gargoyle's Wa…").
- The floating "Surge! +N" over rivals (`T.playLuck` in `41_table.js`) leaves out Comet Season's +1 per bonus die.
- Two players got the same title "Steady Lantern" in the Chronicle: this comes from the engine (`chronicle()`), do not change the
  engine; skip.
