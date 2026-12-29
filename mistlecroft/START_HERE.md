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

## State (29 December 2026)
- Whole games run with four phones in local mode: 474 engine tests and the 28 checks of `tools/e2e.js` pass.
- **The live site is behind this branch.** It shows `9f31f94`. The owner publishes; a session does not.
- Own screens: arrival, Duel of Lanterns, Gargoyle's Wager, results, Corridor, **the Long Bell, the ending and the Chronicle**
  (`HANDOFF_FINALE.md`). Plain generic screens: the other nine challenges.
- `BALANCE.md` still describes v1.0; the current numbers are in `HANDOFF_ENGINE.md`.
- `src/41_table.js` is edited directly. Ignore `dev/screens/parts/` and its `build.sh`: they are older than the source.

## Order of work
1. Finish the nine bespoke challenge screens (`HANDOFF_CHALLENGES.md`). The finale and ending are done. Anything without its own screen already works through the plain generic one.
2. Finish the balance work and `BALANCE.md`.
3. Final QA by a fresh, critical reviewer: whole games at 2, 4 and 6 players on the live site, small phones (360×640), landscape, refresh and dropouts, rule texts matching the engine, and an originality check.
4. Publish, check the live site, and give the client the link with a one-minute guide for the family.
