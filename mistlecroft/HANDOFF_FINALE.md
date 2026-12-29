# Handoff: the finale screens (Long Bell, Reckoning, Cup, Chronicle)

**State: finished and tested in local mode.** `src/43_finale.js` and `src/43_finale.css` register the phases `finale` and `over`.
Nothing here is half done. The generic finale and ending in `41_table.js` (`GEN.steps.commit`, `GEN.beats.strike`, `GEN.over`) are
now only a fallback.

## What the player sees
- **The Long Bell.** The Heart is a bronze bell (drawn in SVG) hanging over the villain's painting, with the Heart number on it.
  It swings when struck, cracks open as the Heart falls, and loses a piece from its lip for each Bell Shard. Under it, everybody's
  seat: a pouch while choosing, then a column of Moon dice and a damage number. The rule of tonight's villain is a chip at the top
  (tap it for the rule sheet).
- **Choosing.** Your own Moon dice lie on velvet: tap a die, or − and +, to decide how many to hurl. Rerolls show your dice large,
  with Eclipses dark, iron-plated faces struck through, and Full Moons ringed.
- **A toll.** Omen card (3 s), pouches shake and open (3 s), dice tumble into the columns (6 s), then the strike (5 s): rerolls and
  spells, blows fly into the bell smallest first, the Heart counts down, a Shard goes to the hardest striker.
- **The ending**, one show on the shared clock (about 22 s at 4 players, with a personal Skip): the bell breaks into twelve pieces
  and dawn comes, or the bell tolls on and the villain endures; the Reckoning, where each lantern climbs its own lane as Valour,
  Last Light, unspent dice, Keeper's Pride and each Ambition are added; a hush; then the Cup with the standings.
- **The Chronicle**: seven pages behind the Cup (title, where the Glow came from, headlines, moments and recipes, the bell toll by
  toll, Ambitions and titles, the halfway standings). The host has "Another evening" and "Play this exact term again". Both ask for a second tap ("Tap again: everyone returns to the lobby", 5 s) before they send everyone back.

## How it is built (read with the header of `43_finale.js`)
- The last strike, the awards, Ambitions and the winner are one action, so the phase is `over` at once. The strike plays in its
  beat; the ending is a list of cues timed from the end of that beat (`v.timeline`, else the `winner` event + 5.6 s). A phone that
  arrives late runs the cues it missed silently, so a refresh lands in the right act.
- The ending counts the lanterns itself: `UI.registerPhase('over', { render, holdsGlow: true })` makes `syncHud` in `41_table.js`
  leave the Glow numbers alone, and the show sets them with `T.setGlow`. That flag is the only change to shared code.
- The strike beat must fit `A_STRIKE` (5 s): the blows share out whatever time the spells leave, and the beat stops touching the
  board once the script has moved on (`live()`).
- The bell moves only with transform and opacity. The WebGL draft that used to be in `dev/finale/draft/` was not used and is
  deleted (it is in git history at `fd54466`).
- New sounds in `50_audio.js`: `toll`, `shatter`, `fanfare`. Nobody has heard them: see below.
- Small phones and landscape have their own rules at the end of each part of `43_finale.css`. At 360×640 the pouch moves beside
  the avatar while choosing, and while rerolling with spells on offer the bell gives way to a "Heart N" chip.

## Small-phone fixes of 29 December (commit `7c049d0`)
From `dev/qa/FIX_SHARED.md`: with six players at 360×640 the die size follows the real seat width, so totals stay visible; the
pouch badge moves down when a tag is shown; damage numbers have six places. The "Heart N" chip stays for the whole reroll step
when a player has magic in hand (the bell no longer jumps back after locking). The Full Moon ring was misplaced by a clash of
class names: the Library's `.full` rule also hit the finale dice, and now applies only inside `.loot`. In landscape, Skip sits
in the caption panel, away from the Reckoning lanes. The villain page before the first challenge shows "Tonight's rule" with
the engine's own text and stays 11 s (the client holds it; engine timers are untouched).

## Tested (local mode, headless Chromium, 29 December)
| What | Result |
|---|---|
| Whole finales by touch on one phone, bots on the others: 2, 4, 5 and 6 players; all five villains; bell broken in toll 2 and 3, villain enduring; a Long Night of 4 tolls | 0 console errors, nobody stuck |
| 360×640 at 4 and 6 players, 915×412 at 4 and 6 players, reduced motion | 0 errors; every step and the Cup's buttons fit without scrolling, looked at in screenshots |
| `dev/finale/refresh.js`: reload in every step and beat and five times in the ending | 13 reloads, 0 errors, right act each time, dock Glow right |
| `dev/finale/rare.js`: Second Look step, guest view, all Chronicle pages, a tie broken by the roll-off, Skip | 12 checks pass |
| `tools/test.js`, `tools/build.js`, `tools/e2e.js` (four phones, local) | 474 pass, build clean, 28 checks pass |

## Not verified
- No real phone: touch feel, frame rate and the three new sounds are untested. Headless Chromium has no speakers.
- No test on the live servers (`--live`).
- A phone that loads during the very last strike has no board: it shows a plain banner for those seconds, then the ending.
- The Second Look in the finale (Owlsight) and the roll-off were only reached with made-up data (`rare.js`), not in a played game.
- The Chronicle has no single summary image to share (RULES §17 asks for one); the pages are meant to be screenshotted.

## Test tools (`dev/finale/`), all local
    cd mistlecroft && export MC_OUT=/tmp/mc-finale && node tools/build.js --out $MC_OUT/dist --art art
    node dev/finale/cap.js --n 4 --villain gloam --seed 7 --from 1 --ending 40     # stills and film strips in $MC_OUT/shots/gloam4
    node dev/finale/cap.js --n 6 --villain choir --seed 11 --vp 360x640 --dsf 2 --out small6
    node dev/finale/refresh.js ; node dev/finale/rare.js ; node dev/finale/refresh_commit.js
`gen.js` plays an evening in Node with bots (`node dev/finale/gen.js` lists outcomes by seed); `scene.js` opens pages on any moment
of it. Played live from the stopping point the dice differ, so the seed does not fix how the finale ends. Pictures: `dev/shots/23`–`30`.
