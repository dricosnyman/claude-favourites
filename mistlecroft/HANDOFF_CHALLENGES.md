# Handoff: the challenge screens

**State (29 December 2026): all eleven challenges have their own screen.** Nothing is half done. This note records what each
screen is, how it was tested, what is still below the standard, and how to build or replace one.

## Where each one lives
| Challenge | id | Files | CSS prefix | The idea of the board |
|---|---|---|---|---|
| Duel of Lanterns | `duel` | end of `src/41_table.js` | `du` | two lanterns and beams; the worked example in the registry's header |
| Gargoyle's Wager | `wager` | `src/42_challenges.js`, `.css` | `wg`, `wl` | stone gargoyles hide dice under their wings; a line of stars takes the guess |
| Midnight Market | `market` | `src/42x_market.*` | `mk` | stalls under striped awnings; a purse of lanterns and Moonbeams; SOLD stamps |
| Spire Race | `spire` | `src/42x_spire.*` | `sx` | riders on brooms in lanes over the rooftops; landing ghosts; wakes |
| Cauldron Contest | `cauldron` | `src/42x_cauldron.*` | `cu` | smoked-glass cauldrons with heat rising to the brim; a brass rule with the rivals' pegs |
| The Warding | `warding` | `src/42x_warding.*` | `wd` | a dome of glass panes; the wave climbs its rim; the odds in words |
| Hall of Mirrors | `mirrors` | `src/42x_mirrors.*` | `mr` | arched gold mirrors; reflections crowd and crack; afterimages of last round |
| Pantry Raid | `pantry` | `src/42x_pantry.*` | `py` | twelve copper pans count the snores; a sleeping cook-golem; two rooms |
| The Sulking Beast | `beast` | `src/42x_beast.*` | `sb` | a curled beast in a ring of six dishes; private claw-scratches |
| Rune Weaving | `rune` | `src/42x_rune.*` | `rn` | runes hang from a loom beam; a weave frame per player; a ladder of patterns |
| Stargazer's Tug | `tug` | `src/42x_tug.*` | `sg` | an observatory slit with a brass scale; the Great Star; a secret number |

The build joins every `src/*.js` and `src/*.css` in filename order, so the `42x_` files load after `42_challenges.js`, which offers
the shared parts as `UI.ChKit` (`node`, `locker`, `second`, `token`, `cols`, `pop`, `again`, `at`, `lastEv`, `later`, `k`, `sum`,
`uid`, `ic`, `nm`, `clone`). A challenge without a registered screen still plays on the plain generic one in `41_table.js`.

## How they were built and tested
Each of the nine `42x_` screens was built by one helper from `dev/challenges/BRIEF.md`, in its own worktree, and merged only
after the lead had looked at its pictures and replayed it in the main tree. Every helper reported, in local mode with page 0
played by touch and the rest by bots, **0 console errors and no stuck step** in all of these runs:
4 players at 412×915 (with the title-card demo); 2, 3 and 6 players; 4 players at 360×640 and at 915×412; reduced motion;
and `rs.js` (a refresh in every step and beat while one player never acts). Several also ran 5 players and a played or forced
Second Look. `node tools/test.js` (474) and the build passed before each merge. A fresh reviewer then checked the texts against
the engine and looked at every screen at three sizes: see "Final QA" in `START_HERE.md` for what that found and what was fixed.

## To build or replace one
1. Give a helper `dev/challenges/BRIEF.md` and the challenge id, in its own worktree started from this branch's tip, with a
   private scratch folder. The brief lists what to read, the conventions the tests rely on and what "done" means.
2. Look at its pictures at 412×915, 360×640 and 915×412 before merging; copy its two files into `src/`; run `node tools/test.js`,
   build, and play it once: `cd dev/challenges && node cap.js --ch <id> --n 4 --demo 18 --max 110`.
3. Test tools in `dev/challenges/`: `build.sh`, `cap.js` (stills and beat films), `multi.sh` (6 players, 2 players, small phone,
   landscape), `rs.js` (refresh). `dev/qa/whole.js` plays a whole evening.

## Conventions, learned the hard way
- **Prefix every class, state classes too.** `src/shell.html` has short global classes that silently break a board that reuses
  them: `.sr` (hides the element), `.gh`, `.win`, `.tk`, `.rc`, `.rg`, `.nx`, `.w`, `.at`, `.hot`, `.gone`, `.lb`, `.over`, `.full`.
  Only the shared ones stay bare: `.on`, `.nope`, `.sealed`, `.locked`, `.twk`, `.die`, `.lbl`.
- `data-pick` on everything a player taps to choose (the test driver taps those; it skips `.on` and `.nope`). One
  `data-at="<player id>"` per player on the board. `hidesRivals: true` if the board draws the rivals. `sync(v)` rebuilds from `v`
  alone. In a beat use `b.ch`, not `T.v.ch`, and `b.wait(ms)`; a beat must fit its time (reveal 3 s, roll 6 s, score 4 s) and
  cope with a missing board.
- A step that moves the layout on `pointerdown` should ignore the `click` that follows a real touch (the Tug does), or the
  click lands on whatever is under the finger by then.
- `UI.registerChallenge` also accepts `watch: { <step> }` for what a player sees while others act.

## Known faults in shared code that the screens work around (not fixed)
- **`view().ch` is empty while a challenge's last round is scored.** A phone refreshed in that last score beat has no board and
  shows the plain lines until the awards. Every screen's beats return quietly in that case.
- **A Tweak window can open for players with nothing to do** (for example after settling in the Cauldron). It passes by itself
  after 0.7 s.
- **`T.playTweaks` always floats a hex as a minus.** In the Cauldron a hex adds heat; that screen shows its own "+n heat".
- **`ANCHOR.roll` in `41_table.js` lacks `rune-claims`**, so after a rune reveal the roll beat has no events of its own; the Rune
  screen reads the script's events instead.
- **Engine, cosmetic:** the `market` event carries no final roll-off dice, so a die rerolled in a tie shows as a glowing orb;
  Starfall is offered in the Tug but the engine refuses it (the Tug screen hides it); the Tug's dice reach the spell tray without
  faces (the Tug screen fills them in); the Cauldron gets a 6-second roll mark even when nobody stirs (its beat ends early);
  Hush is offered in the Pantry to a player with no Spark (the pad says so).
- **Fixed, 29 December:** a heat spell in the Cauldron offered rivals the engine then refused. `paramSpec` in the engine now
  lists only rivals who Stirred or Added (after the reveal, so nothing hidden is given away). The rule in `hexParams` is unchanged.
- **The touch driver in `dev/challenges/lib.js`** records why a step stuck (button state, engine error, selection). It cannot
  give a spell back when a full book takes a new one, so a Market "find" with a full book shows as stuck in its log; a player
  is asked which spell to give back.
- **The shared spell editor** (choosing a spell's target or dice in the tray) shrinks the stage while it is open and can cover
  much of a board on small phones and in landscape. It is the same for every challenge.
- The shared "Surge!" and "It wakes!" banners sit at a fixed height and cover part of a board for about a second.

## Below the standard, by the helpers' own account
- **Drawings.** The beast, the golem, the stalls, the riders and the runes are clean vector drawings next to painted backdrops,
  not paintings.
- **Crowded tables on small phones.** Fixed on 29 December (`dev/qa/FIX_CHALLENGES.md`, commit `7fa7485`): with 6 players and
  spells in hand at 360×640, every screen keeps the player's own dice, choices and the main button in view. The price: some
  decoration is hidden there (the golem's die faces, faint Spire cards, Rune's round line, the empty dice tray in Mirrors).
  Still open: the Market "find" picker (the shared Corridor picker) needs a scroll for its last herbs on small phones.
- **Busy last beats.** When spells, Surges and the final result share one 4-second score beat (Spire, Rune, Pantry, Beast), the
  last flourish is on screen for about a second before the awards.
- **No real phone, no sound by ear.** All testing was in headless Chromium.
