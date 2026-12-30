# Mistlecroft: start here

An original online party board game for 2–6 adults, each on their own phone, in one sitting of about 45 minutes with one winner.
Play it: **https://mistlecroft.vercel.app**. Branch: **`claude/nice-johnson-a013mi`** (it continues `claude/playman-summer-games-3vxff7`, which stops at `9f31f94` and is no longer pushed to). Everything lives in `mistlecroft/`.
This note is for a Claude session that takes over with only this repository. Read it, then the handoff for the part you work on.

## What the client wants (binding)
- "Don't hold back because this is just a family game. Visuals have to be great, game theory must be great, the whole feeling must be great. Just amaze me."
- Finished in one sitting like a board game; every game is different; a rematch starts a new one. At most 6 players, usually 4, all adults. One person wins.
- **Original world only.** Never use names, crests, props or motifs from any existing wizard franchise, not even altered ones.
- Do not name things after the client's country or region.
- New games start on 7 challenges (the lobby shows Quick 3, Medium 5, Full 7).
- Higgsfield may be used for art. The art set (57 paintings) is finished.
- Subagents use the same model as the main session. Commit and push every finished piece.

## Where things are
| File | What |
|---|---|
| `BRIEF.md`, `ARCH.md`, `VIEW.md` | concept, technical contract, and what `Engine.view()` returns per phase (fields may be added, never changed) |
| `RULES.md`, `CRITIQUE.md`, `BALANCE.md` | rulebook (source of truth), the design critique behind the balance targets H1–H24, balance report |
| `src/10_engine.js` | pure, deterministic rules engine and bots |
| `src/20_net.js` | multiplayer: Supabase action log, presence, referee, "ghost" players |
| `src/30_art.js`, `40_screens.js`, `41_table.js`, `50_audio.js`, `shell.html` | art toolkit, lobby screens, in-game frame and step system, sound, design tokens |
| `src/42_challenges.*`, `src/43_finale.*` | bespoke screens for the challenges, and the finale and ending |
| `src/44_practice.*`, `src/45_guide_data.js`, `src/46_guide.*` | practice against bots; the texts and worked examples of "Learn the mini-games" (the only copy); the screen that shows them |
| `HANDOFF_ENGINE.md`, `HANDOFF_SCREENS.md`, `HANDOFF_CHALLENGES.md`, `HANDOFF_FINALE.md` | exact state and next step of each part (the finale's is a record of finished work) |
| `dev/` | test scripts, notes and screenshots (`dev/shots/`) |

## Commands (from `mistlecroft/`)
- Build: `node tools/build.js --out dist --art art`, then serve `dist/`. `?local=1` plays without a server, with several tabs in one browser.
- Engine tests: `node tools/test.js` (they also replay every example of the mini-game guide through the engine). Simulations: `node tools/sim.js --games 2000 --players 4 --length long` or `--bands`.
- Four-phone test: `node tools/e2e.js` (local) or `node tools/e2e.js --live` (real servers). `--dist <dir>` tests an existing build.

## Services
- **Supabase** project `dczcuklexllvrnoniecw`. The key in `20_net.js` is the publishable one and is meant to be public. Schema: `supabase/schema.sql`. Players can read the log; writes go only through two functions. The storage bucket `mc` and the `releases` table are no longer used.
- **Vercel** project `mistlecroft` (`prj_MtSwo0wusmilzcd0UlVqrbQPCnWM`, team `team_tn45WJ0FpcwL8ifGNIy7hRt8`). Pushing does NOT publish. To publish, create a production deployment with the Vercel tools: `gitSource` = github, org `dricosnyman`, repo `claude-favourites`, this branch, `project: mistlecroft`, `target: production`. Settings are in `vercel.json`. Then open the site and check it.
- A cloud session needs these hosts allowed: `dczcuklexllvrnoniecw.supabase.co`, `mistlecroft.vercel.app`.

## Resume here (kept current; last updated 30 December 2026)
The tip of `claude/nice-johnson-a013mi` is always safe to deploy: engine tests and the build pass before every push.
**This branch is ahead of `main` by one feature: "Learn the mini-games"** (30 December, see the section at the end of this
file). `main` is at `5882647`, which holds everything before it. The owner publishes; a session does not, and does not push
to `main`.

**The work the owner asked for is finished.** Nothing is half done. What is left is the owner's: publish, then try it on real phones.

**Done and pushed**
- The Long Bell, the ending and the Chronicle (`src/43_finale.*`, `HANDOFF_FINALE.md`).
- Own challenge screens, all 11: Duel of Lanterns (`41_table.js`), Gargoyle's Wager (`42_challenges.js`), and Midnight Market, Spire Race,
  Cauldron Contest, The Warding, Hall of Mirrors, Pantry Raid, The Sulking Beast, Rune Weaving and Stargazer's Tug (`src/42x_<id>.js`).
- Rule texts corrected against the engine after a full review (commit `593472b`), and the texts of the nine `42x` screens
  (17 faults, commit `f0e30e5`); `FAMILY_GUIDE.md`.
- Balance: `BALANCE.md` rewritten from 93,400 games. The villain's health is settled: the owner keeps 6.5 (BALANCE.md §4).
- Layout fixes from the look-and-play review (`dev/qa/FIX_SHARED.md`, `dev/qa/FIX_CHALLENGES.md`, both marked done; commits
  `7c049d0`, `7fa7485`): with six players on a 360×640 phone every screen keeps the player's own dice, choices and the main
  button in view.
- A heat spell in the Cauldron used to offer rivals the engine then refused. The engine's list of targets (`paramSpec`) now
  holds only the rivals it accepts; the rule itself is unchanged.
- Test tools: `dev/finale/` (finale), `dev/challenges/` (one challenge), `dev/qa/whole.js` (a whole evening, local or `--live`).

**Final QA (29 December, on the build of commit `7fa7485`; later commits change notes only)**
- Engine tests: 474 pass. Simulations with rule checks after the Cauldron change: 2,300 games, none stuck, no action refused,
  no rule broken.
- Whole evenings in local mode, lobby to Cup, every phone ending on the same result, 0 console errors, nobody stuck: 6 players
  at 360×640 (7 challenges, 450 moves, refreshes and a dropout), 6 players at 412×915 (7, 487, refreshes and a dropout), 6
  players in landscape 915×412 (5, 330), 5 players at 360×640 (5, 256, a dropout), 4 players (7, 278, refreshes and a
  dropout), 4 players in landscape (7, 303), 4 players in reduced motion (5, 254), 2 players (7, 135, refreshes).
- `tools/e2e.js` local: 28 checks pass. Finale: 14 reloads at every kind of moment, 0 failures (`dev/finale/refresh.js`); rare
  cases (Second Look, guest view, Chronicle pages, tie roll-off, Skip) all pass (`dev/finale/rare.js`).
- Every challenge replayed by touch in landscape with spells in hand (14 runs) and, by the helpers, at 360×640 with 6 players
  and at 412×915 with 4: 0 errors. The only "stuck" entry is the test's own: its touch driver cannot give a spell back when a
  full book takes a new one in the Market.
- Look-and-play review by a fresh reviewer (61 challenge runs, 5 finales): no errors, nothing stuck, no resemblance to any
  existing franchise; its layout faults are the ones fixed above.
- **Live tests** (approved by the owner on 29 December: a few temporary rooms, delete nothing). These use the real database
  with the page built from this branch, not the published site. On the final build: `tools/e2e.js --live` passed, 30 checks in
  183 s (room `LRRL`), a move reached the other phones in 0.60 s (median); whole evenings passed at 2 players (room `JFSU`,
  7 challenges, 141 moves, with refreshes) and at 6 players (room `WSEK`, 7 challenges, 398 moves, refreshes and a dropout).
  An earlier run on commit `9299518` made room `XRKA`. Nothing was deleted.

- **After merging practice mode from `main`** (another session's commit `2756e58`; it changes `20_net.js`, so the tests were
  repeated on the merged build): engine tests 474; `dev/qa/practice.js` passed with 3 bots, with 1 bot at 360×640 and with
  `--wait 45`; `tools/e2e.js` local 28 checks; a whole evening with 6 players at 360×640 (5 challenges, 319 moves, refreshes and
  a dropout); `tools/e2e.js --live` 30 checks in 189 s (room `SCLF`, which makes five test rooms in the database).

**Not verified anywhere**
- Real phones: touch, frame rate, Safari, and sound by ear. Everything above ran in headless Chromium.
- The published site with this version, because this version has not been published yet.

**Known and left**
- Small things listed in `HANDOFF_CHALLENGES.md` ("Known faults in shared code", "Below the standard"): for example a short
  Tweak window for a player with nothing to do, the Market "find" picker needing a scroll on small phones, and vector
  drawings next to painted backdrops.

**Next steps**
1. The owner publishes this branch (see "Services") and checks the live site. `main` is one merge behind it: bringing `main` up to this branch is a fast-forward.
2. One evening on real phones, with sound. Note what feels wrong and fix that.

## Order of work
1. Bespoke screens for all eleven challenges, the finale and the ending: done.
2. Balance and `BALANCE.md`: done. The owner decided to keep the villain's health at 6.5.
3. Final QA by a fresh, critical reviewer: done in local mode and against the real database (see "Resume here"). Not done: real phones, and the published site.
4. Publish, check the live site, and give the client the link with a one-minute guide for the family.

## Practice mode (added 29 December 2026)
"Practise against bots" at the gatehouse opens `?practice=1`: one person against one to three bots on their own phone, with coach tips and no timers. Nothing goes to the server.
- `src/44_practice.js/.css`: setup screen and tips. Check the tip texts against `RULES.md` whenever a rule changes.
- `src/20_net.js`: `PRACTICE`, `isBot`, `botTurn`, `seatBots` (local backend, no timeouts, bots play as themselves through `Engine.bot`). `src/40_screens.js`: the button, routing and settings line. `src/41_table.js`: no fuse in practice.
- Test: `node dev/qa/practice.js --n 3` (a whole game by touch, with a refresh and 20 s offline) and `--wait 45` (nobody moves on while the player thinks).

## Learn the mini-games (added 30 December 2026)
A guide inside the game: a list of the eleven mini-games; for each one the goal, what you do, how you score, a tip, and a worked
example for four players (You, Ben, Cleo, Dev) with Watch/Pause, Back, Next, swipe and the arrow keys. A first page, "Know these
things first", holds six basics and the Glow-per-place table (read from `Engine.K.AWARDS`, not typed in again).
- **Where players find it:** "Learn the mini-games" next to "How to play" on the first screen and in the lobby; a link at the
  bottom of the "How to play" sheet; and during an evening: tap the title at the top, then "Mini-games" in "This evening",
  which opens the mini-game being played.
- **One source:** `src/45_guide_data.js` (`UI.GuideData`). The header of that file explains the short notation of the examples.
  The stand-alone page it came from (`dev/guide/guide-source.html`) was deleted so that there is only one copy.
- **The screen:** `src/46_guide.js/.css` (`UI.guide.open(id, { tab, at })`, `UI.guide.close()`). It is a layer over the current
  screen (z-index 52: above sheets, below toasts and the reconnect notice). It sends nothing, does not pause or change the
  game, and the table keeps drawing underneath, so closing always shows the current screen. `#app` is `inert` while it is open.
  After a refresh the guide is closed. Reopened within ten minutes it returns to the same page and step.
- **Noticing your turn:** a bar under the title, checked every 0.4 s. In an evening it says "It is your turn in the game: N s
  left" with a "Go" button, chimes and buzzes once, and turns red for the last 10 seconds. In practice mode there is no countdown.
- **Not on the title card:** a "See a full example" line under the demo was tried and removed. At 360×640 and 375×812 it pushed
  the card below the fold for 20 of 22 title cards.
- **Tests:** `node tools/test.js` has a section "the mini-game guide": `dev/guide/check-examples.js` replays all examples
  through the engine's own scoring (54 checks) and fails the run if a rule change breaks one; it also checks that the guide
  covers exactly the engine's mini-games under the engine's names. Numbers that stand only in a sentence are **not** checked
  by a machine: after a rule change read the sentences of that mini-game too.
  `node dev/qa/guide.js` (local only, no network) opens every page and step at 360×640, 375×812, 915×412 and 1280×800 and
  checks the buttons, Watch, and opening and closing from the first screen, the lobby, practice mode and the middle of an
  evening with a refresh. `--only layout` or `--only flows` runs half of it.
- **Checked on 30 December, all local, nothing on the network:** engine tests 478 pass (474 plus the guide's four);
  `dev/qa/guide.js`: 65 pages and steps at each of the four sizes with no sideways scrolling, nothing sticking out and the
  buttons on screen, also in reduced motion at 360×640; Watch stops at the last step and when the guide closes; all open and
  close flows pass, including a reader who does nothing (the step ends by its own timer, the guide stays open) and a refresh;
  `tools/e2e.js` local 28 checks; a whole evening with 6 players at 360×640 (341 moves, with refreshes); `dev/qa/practice.js`
  with one bot at 360×640. Not checked: real phones, sound by ear, a screen reader, and the published site.
- **Texts corrected against the engine** when the guide was built in (the examples' numbers were all right; these are sentences):
  Sparks do not reroll in Stargazer's Tug or The Warding, and the bottom-half Spark is not a refund; which rolls never Surge, and
  "two extra dice for each 6"; the leader is whoever led when the mini-game began; a Test in The Sulking Beast is once per
  mini-game and only in rounds 1 and 2; Warding: level players each lose 1 or each get 2, and the villain's dice for every table
  size; Tug: a die stays between 1 and 6; Mirrors: everybody at mirrors 1 and 2 gets the extra, and there is no tie-break;
  Market: what the places still decide; Cauldron example: Ben cannot see that you settle; Mirrors example: why Ben finished last;
  Pantry: "cook-golem", the game's own word.

