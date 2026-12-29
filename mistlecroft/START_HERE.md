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

## Resume here (kept current; last updated 29 December 2026, 16:52 UTC)
The tip of `claude/nice-johnson-a013mi` is always safe to deploy: engine tests and the build pass before every push.
**The live site is behind this branch** (it shows `9f31f94`). The owner publishes; a session does not.

**Done and pushed**
- The Long Bell, the ending and the Chronicle (`src/43_finale.*`, `HANDOFF_FINALE.md`).
- Own challenge screens, all 11: Duel of Lanterns (`41_table.js`), Gargoyle's Wager (`42_challenges.js`), and Midnight Market, Spire Race,
  Cauldron Contest, The Warding, Hall of Mirrors, Pantry Raid, The Sulking Beast, Rune Weaving and Stargazer's Tug (`src/42x_<id>.js`).
- Rule texts corrected against the engine after a full review (commit `593472b`); `FAMILY_GUIDE.md`.
- Balance: `BALANCE.md` rewritten from 93,400 games. The villain's health is settled: the owner keeps 6.5 (BALANCE.md §4).
- Test tools: `dev/finale/` (finale), `dev/challenges/` (one challenge), `dev/qa/whole.js` (a whole evening, local or `--live`).

**Half done**
- **Layout fixes from the look-and-play review.** The shared half is merged: `dev/qa/FIX_SHARED.md` (table, lobby, Duel,
  results, Corridor, Rite, villain page, finale and ending) is done except the one item it says to skip. Still open:
  `dev/qa/FIX_CHALLENGES.md` (the `42x` and Wager screens), where on a 360×640 phone with 5–6 players the player's own dice or
  choices can sit below the visible area; a helper was working through it on a local branch when this was written (20:10 UTC).
  Until it is merged, six-player evenings are best played on larger phones; with 4 players nothing blocks play.
- A heat spell in the Cauldron used to offer rivals the engine then refused ("Only a rival who Stirred or Added…"). The engine's
  list of targets now holds only the rivals it accepts (`paramSpec`, the rule itself is unchanged).

**Final QA so far (29 December, local mode, commit `9299518`)**
- Whole evenings from lobby to Cup, every phone ending on the same result, 0 console errors, nobody stuck: 2 players (7
  challenges, 148 moves), 4 players at 360×640 (7, 285 moves) and at 915×412 (7, 285), 4 players in reduced motion (5), 5 players
  (5, with a dropout), 6 players (7, 418 moves, refreshes and a dropout). `tools/e2e.js` local: 28 checks pass. Engine tests: 474.
- Texts of the nine `42x` screens against the engine: 17 faults found (odds that ignored Surges, rules left out, a winner
  announced wrongly in rare ties) and all corrected.
- Look-and-play review, 61 challenge runs and 5 finales at 360×640, 412×915 and 915×412: 0 errors, nothing stuck, no
  resemblance to any existing franchise. Faults found: (A) at 360×640 with 6 players the player's own dice or choices fall below
  the fold in Pantry, Duel, Wager, Spire, Mirrors and Market; the last results row is cut; the "more below" arrow covers text.
  (B) villain introduction too fast and cut on small phones; finale Full Moon ring misplaced on small dice; "Another evening"
  has no confirmation; a Spark offered to players with none; lobby start button below the fold; landscape title-card demos.
- Live tests (approved by the owner on 29 December; a few temporary rooms, delete nothing): `tools/e2e.js --live` passed on
  commit `9299518`: 30 checks in 214 s, room `XRKA`; a move reached the other phones in 0.63 s (median), a refresh and a reopened
  tab rejoined the same seat. Still to run: `node dev/qa/whole.js --live --n 2` and `--n 6` (one room each).

**Next steps, in order**
1. Done: all eleven challenge screens are merged.
2. Finish the layout fixes (see "Half done"). The rest of the final QA, local first: whole evenings at 2, 4 and 6 players (`dev/qa/whole.js`, with `--refresh`
   and `--drop`), 360×640, landscape, reduced motion; every new screen's texts against the engine; fix what it finds.
3. The live tests, which the owner approved on 29 December (a small number of temporary rooms; delete nothing, change no
   database setup): `node tools/e2e.js --live` and `node dev/qa/whole.js --live --n 2` and `--n 6`. Report the rooms created.
4. Bring `HANDOFF_CHALLENGES.md` and this note to the final state; report to the owner in plain language.

## Order of work
1. Finish the bespoke challenge screens (see "Resume here"). The finale and ending are done. Anything without its own screen already works through the plain generic one.
2. Balance and `BALANCE.md`: done. The owner decided to keep the villain's health at 6.5.
3. Final QA by a fresh, critical reviewer: whole games at 2, 4 and 6 players on the live site, small phones (360×640), landscape, refresh and dropouts, rule texts matching the engine, and an originality check.
4. Publish, check the live site, and give the client the link with a one-minute guide for the family.
