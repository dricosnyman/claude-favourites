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

## Resume here (kept current; last updated 29 December 2026, 13:10 UTC)
The tip of `claude/nice-johnson-a013mi` is always safe to deploy: engine tests and the build pass before every push.
**The live site is behind this branch** (it shows `9f31f94`). The owner publishes; a session does not.

**Done and pushed**
- The Long Bell, the ending and the Chronicle (`src/43_finale.*`, `HANDOFF_FINALE.md`).
- Own challenge screens: Duel of Lanterns, Gargoyle's Wager, The Warding, Hall of Mirrors.
- Rule texts corrected against the engine after a full review (commit `593472b`); `FAMILY_GUIDE.md`.
- Balance: `BALANCE.md` rewritten from 93,400 games. The villain's health is settled: the owner keeps 6.5 (BALANCE.md §4).
- Test tools: `dev/finale/` (finale), `dev/challenges/` (one challenge), `dev/qa/whole.js` (a whole evening, local or `--live`).

**Half done, and where**
- Seven challenge screens were being built by helpers when this was written: `market`, `spire`, `cauldron`, `pantry`, `beast`,
  `rune`, `tug`. Each lives in two new files, `src/42x_<id>.js` and `src/42x_<id>.css`, on a helper's own local branch
  (`worktree-agent-…`, see `git worktree list`). **Those branches are not pushed.** If the machine was replaced, they are gone:
  a challenge is finished only if its two files are on this branch. Any that is missing still plays on the plain shared screen.
- **Unfinished safety copies** of those helpers' files, as they stood at 13:10 UTC (all seven, after a usage-limit pause), are in `dev/challenges/wip/` (not built, may not
  run). Each copy is deleted when its real screen is merged; start from the copy rather than from nothing.
- To build a missing one: give a helper `dev/challenges/BRIEF.md` and the challenge id, in its own worktree started from this
  branch's tip; look at its pictures; then copy its two files in, run `node tools/test.js`, build, play it once with
  `node dev/challenges/cap.js --ch <id> --n 4`, commit and push. At most two or three helpers at a time.

**Next steps, in order**
1. Finish and merge the seven screens above.
2. Final QA by a fresh, critical reviewer, local first: whole evenings at 2, 4 and 6 players (`dev/qa/whole.js`, with `--refresh`
   and `--drop`), 360×640, landscape, reduced motion; every new screen's texts against the engine; fix what it finds.
3. The live tests, which the owner approved on 29 December (a small number of temporary rooms; delete nothing, change no
   database setup): `node tools/e2e.js --live` and `node dev/qa/whole.js --live --n 2` and `--n 6`. Report the rooms created.
4. Bring `HANDOFF_CHALLENGES.md` and this note to the final state; report to the owner in plain language.

## Order of work
1. Finish the bespoke challenge screens (see "Resume here"). The finale and ending are done. Anything without its own screen already works through the plain generic one.
2. Balance and `BALANCE.md`: done. The owner decided to keep the villain's health at 6.5.
3. Final QA by a fresh, critical reviewer: whole games at 2, 4 and 6 players on the live site, small phones (360×640), landscape, refresh and dropouts, rule texts matching the engine, and an originality check.
4. Publish, check the live site, and give the client the link with a one-minute guide for the family.
