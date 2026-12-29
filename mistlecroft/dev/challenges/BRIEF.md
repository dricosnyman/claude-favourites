# Brief: one bespoke challenge screen for Mistlecroft

You are building the playing screen of ONE challenge of Mistlecroft. Your prompt names the challenge id (for example `market`).
Other agents are building other challenges at the same time, each in its own git worktree, so stay strictly inside your own files.

## What Mistlecroft is
An original online party board game for 2–6 adults, each on their own phone, one sitting of about 45 minutes. Everything lives in
the `mistlecroft/` folder of this repository. It is a static web page built from `mistlecroft/src/` by `node tools/build.js`.
The rules engine (`src/10_engine.js`) is finished and tested; you do not change it. The game already plays every challenge through a
plain generic screen. Two challenges have their own screens and set the standard: Duel of Lanterns (bottom of `src/41_table.js`)
and Gargoyle's Wager (`src/42_challenges.js`). Your job is to give your challenge a screen of that standard.

The client's words, which are binding: "Don't hold back because this is just a family game. Visuals have to be great, game theory
must be great, the whole feeling must be great. Just amaze me." And: **original world only**. Never use names, crests, props or
motifs from any existing wizard franchise, not even altered ones. No regional references. No emoji.

Each challenge must have **its own look and its own way of playing on screen**: not the Wager's template in new colours. The board
should make the rules visible (what I risk, what I know, what the others did) and the reveal should be a small piece of theatre
that every phone shows at the same moment.

## Read first (all paths from `mistlecroft/`)
1. `HANDOFF_CHALLENGES.md`: conventions, test tools, and a design idea for your challenge (an idea, not an order: improve on it).
2. `src/41_table.js` lines 1–85: the registry and the toolbox `T`. Then the Duel of Lanterns at the bottom of that file (the worked
   example), and in the same file what the generic renderer does for your challenge (`GEN.*`, `T.fields`, `META`, `LINE`).
3. `src/42_challenges.js` and `src/42_challenges.css`: the shared parts and the whole Wager, your pattern for structure.
4. `RULES.md` §4 (the challenge skeleton) and the section of §6 for your challenge. `VIEW.md` for the view and the choices.
5. In `src/10_engine.js`: the code of your challenge (search for its id), to see exactly which data the view carries
   (`v.ch.data`, `v.ch.choices`, `v.ch.rolls`, `v.choices.fields`) and which log events each beat receives (`ev(S, '…', {…})`).
   Print real data rather than guess: `node -e` with `require('./dev/finale/gen.js')` or the browser tools below.
6. `src/43_finale.js` is a second, recent example of a full board with steps and beats, if you want one.

## Your files, and only these
- `src/42x_<id>.js` and `src/42x_<id>.css` (new). The build picks up every `src/*.js` and `src/*.css` in filename order, so they
  load after `42_challenges.js`. Do not edit any other tracked file. If you believe a shared file needs a change, do not make it:
  say so in your report, with the exact line.
- Skeleton:
```js
/* MISTLECROFT — <Challenge name> (CHALLENGES builder). <two lines: the idea of the board>. Styles: src/42x_<id>.css. */
(function () {
  'use strict';
  if (!UI.Table || !UI.registerChallenge || !UI.ChKit) return;
  const T = UI.Table, C = T.C, K = T.K, H = T.H, vars = Art.vars, isMe = T.isMe, P = T.P, snd = T.snd, buzz = T.buzz, icon = T.icon, anim = T.anim;
  const { node, locker, second, token, cols, pop, again, at, lastEv, later, k, sum, uid, ic, nm, clone } = UI.ChKit;
  UI.registerChallenge('<id>', { pitch, caption, demo, mount, steps: { choose, peek, … }, beats: { reveal, roll, score, … }, note });
})();
```
- CSS: your own two-letter class prefix that no other file uses (grep `src/` first). Text 13 px or larger. Animate only transform and
  opacity. Media queries for small phones `(max-height:700px) and (orientation:portrait)` and landscape
  `(orientation:landscape) and (max-height:500px)`.
- Conventions that the tests rely on: `data-pick` on everything a player taps to choose; one `data-at="<player id>"` element per
  player on the board; `hidesRivals: true` if the board draws the rivals; `sync(v)` rebuilds everything from `v` alone (a refresh
  calls it); in a beat use `b.ch`, not `T.v.ch`, and `b.wait(ms)`. A beat must finish inside its time (reveal 3 s, roll 6 s,
  score 4 s) and must cope with a missing board.

## Done means
- `UI.registerChallenge('<id>', …)` with: `mount` (board with `sync`), every step your challenge has (choose, and whichever of
  tweak, peek via `second(...)`, react, talk, show apply), the beats (reveal, roll, score as they apply), a 15-second `demo` for
  the title card with `pitch` and `caption`, and a `note` for the results screen.
- Played through the real interface by the test driver, all ending `errors 0` with an empty `stuck` list:
  4 players at 412×915; 2, 3 and 6 players; 4 players at 360×640 and at 915×412; reduced motion (`--calm`); and `rs.js`
  (refresh in every step and beat with one player who never acts).
- You have looked at the screenshots of every step and beat at 412×915, 360×640 and 915×412, and improved the look at least twice
  after seeing it. Nothing overlaps, nothing is cut off, the main button is always in view, small text is readable.
- `node tools/test.js` still says 474 passed and `node tools/build.js --out <scratch>/dist --art art` builds clean.
- Committed on your worktree's branch (do NOT push, do not open a pull request). Commit message: one line starting
  "Mistlecroft: <Challenge name> gets its own screen (…)", then a blank line and these two trailer lines exactly:
  `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>` and
  `Claude-Session: https://claude.ai/code/session_01DqAcaA8ocEFa7sLK2J3GAw`

## Testing (local mode only; never use `--live`, never touch the real servers)
Your prompt gives you a private scratch folder outside the repository. Use it for everything that is not source:
```
cd mistlecroft/dev/challenges
export MC_SCRATCH=<your scratch folder>
./build.sh                                   # builds your worktree into $MC_SCRATCH/dist
node cap.js --ch <id> --n 4 --demo 18        # page 0 by touch, the others bots; stills and beat film strips in $MC_SCRATCH/shots/<id>4
./multi.sh <id> --lag 1200                   # 6 players, 2 players, 360×640, 915×412 (about 2.5 minutes)
node cap.js --ch <id> --n 3 --out <id>3
node cap.js --ch <id> --n 4 --calm --out <id>_calm
node rs.js --ch <id>                         # refresh in every step and beat (about 1.5 minutes)
```
`--k '{"T_TALK":3000}'` shortens engine timers; `--villain`, `--start '{…}'` set up a game. Read the pictures with your file
reader: they are the only way to see your work. The machine is shared with other agents and their browsers, so a run can be
slow; if a beat looks skipped or a run times out, run it again before you conclude anything.

## Report back (your last message; it is all the lead sees)
1. Branch name and commit hash of your work.
2. What the player now sees and does, in five lines.
3. Test results with the real numbers of each run (errors, stuck, players, sizes), and what you did not test.
4. What is still below the standard, honestly.
5. Any fault you found in shared files, the engine or the view, with a way to reproduce it.
6. The paths of the six pictures that show the screen best (title card, choosing, reveal film, score, 360×640, landscape).
