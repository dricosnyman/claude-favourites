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
| `HANDOFF_ENGINE.md`, `HANDOFF_SCREENS.md`, `HANDOFF_CHALLENGES.md`, `HANDOFF_FINALE.md` | exact state and next step of each part (the finale's is a record of finished work) |
| `dev/` | test scripts, notes and screenshots (`dev/shots/`) |

## Commands (from `mistlecroft/`)
- Build: `node tools/build.js --out dist --art art`, then serve `dist/`. `?local=1` plays without a server, with several tabs in one browser.
- Engine tests: `node tools/test.js`. Simulations: `node tools/sim.js --games 2000 --players 4 --length long` or `--bands`.
- Four-phone test: `node tools/e2e.js` (local) or `node tools/e2e.js --live` (real servers). `--dist <dir>` tests an existing build.

## Services
- **Supabase** project `dczcuklexllvrnoniecw`. The key in `20_net.js` is the publishable one and is meant to be public. Schema: `supabase/schema.sql`. Players can read the log; writes go only through two functions. The storage bucket `mc` and the `releases` table are no longer used.
- **Vercel** project `mistlecroft` (`prj_MtSwo0wusmilzcd0UlVqrbQPCnWM`, team `team_tn45WJ0FpcwL8ifGNIy7hRt8`). Pushing does NOT publish. To publish, create a production deployment with the Vercel tools: `gitSource` = github, org `dricosnyman`, repo `claude-favourites`, this branch, `project: mistlecroft`, `target: production`. Settings are in `vercel.json`. Then open the site and check it.
- A cloud session needs these hosts allowed: `dczcuklexllvrnoniecw.supabase.co`, `mistlecroft.vercel.app`.

## Resume here (kept current; last updated 29 December 2026, 22:55 UTC)
The tip of `claude/nice-johnson-a013mi` is always safe to deploy: engine tests and the build pass before every push.
**The live site is behind this branch.** On 29 December at 22:50 UTC it showed `main` at `2756e58` byte for byte: all eleven
challenge screens, the finale and practice mode, but **not** the 17 text corrections, the small-phone fixes or the Cauldron
target fix that came after. This branch holds everything: `main` was merged into it (practice mode, no conflicts). The owner
publishes; a session does not.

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
