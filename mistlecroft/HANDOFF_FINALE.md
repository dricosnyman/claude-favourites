# Handoff: the finale screens (Long Bell, Reckoning, Chronicle)

**State.** The game builds and plays to the end, but the finale and the ending still use the plain generic renderer (`GEN.*` in
`src/41_table.js`; see `dev/shots/22-finale-generic-commit.jpg`). `src/43_finale.js` does **not exist yet**: only step 1 of 4 is finished.

## Finished (step 1)
- **"Selection lost" on refresh at the dice step (`commit`): not a real bug.** `T.sel` is `{}` for about 0.2–0.4 s after a reload, until the
  step opens; then the saved choice returns. The old test read it too early. Checked with `dev/screens/commit.js` (refresh right at opening
  and after a choice) and `dev/finale/refresh_commit.js` (early, touched, again): kept every time, no console errors.
- Real bug found on the way and fixed: drafts were stored under `mc.draft.[object Object]…`, the same key in every room, so a tab that
  changed rooms could pick up an old choice. The key now uses the room code (`draftKey` in `41_table.js`).
- "Now the brightest" is now a tag on the row's edge and no longer covers the winner's name (`dev/shots/20-brightest-tag.jpg`; style `.rs-b`).
- The Ambition card shows `v.you.ambition.text` (`dev/shots/21-ambition-card.jpg`).

Shared files changed: `src/41_table.js` only (those three small edits). `src/43_finale.css` holds just `.rs-b`; put the finale styles below it.

## Partial: a draft that has NEVER been run (`dev/finale/draft/`, not in the build)
Only `node --check` was done on the two files joined. No shader has been compiled, no CSS exists for any `fn-*`/`fp-*`/`fr-*` class, and there
is no `UI.registerPhase` call. Use it, or throw it away.
- `1_belfry.js`: one WebGL canvas behind the table: the villain's painting (breathes, flinches, burns away) and a turning bronze bell, the
  Heart, whose cracks open with damage. API: `Bel.get(villainId)` → `at.{crack,heat,rage,gain,burn,burst,fade,rays,bx,by,bs…}`, `toll() hit() shard() gone()`,
  `Bel.drop()`. Fallback without WebGL: the painting plus `bellSVG()`.
- `2_board_and_choosing.js`: `VIL` (colours, focal points, one-line rules, words for both endings), `ruleSheet()`, `mount` (sky, seats with a dice
  pouch and a dice column), `steps.commit/peek/tweak` (lift your Moon dice off the velvet). Its first file opens an IIFE: close it with `})();`.

## Not started
The beats `omen`, `reveal`, `roll`, `strike`; the villain's fall and its survival; the Reckoning; the Chronicle; the rematch screen. None of the
finale test matrix (five villains, both outcomes, 2/4/6 players, refresh in every step, time-out, 360×640, 915×412, reduced motion) has been run.

## Design plan
- Files: `UI.registerPhase('finale', {mount, steps, beats})` and `UI.registerPhase('over', {render})`. The toolbox `T = UI.Table` is documented at the top of
  `41_table.js`, the rules in `RULES.md` §10, §13, §16 (feel script), §17 (Chronicle contents), the state in `VIEW.md`.
- A toll: omen 3 s (bell swings, rule line) → sealed pouches while choosing → reveal 3 s (pouches shake, burst open, dice columns rise) → roll 6 s
  (dice fly to the bell and rain down; Eclipses go dark, Full Moons flare) → tweak → strike 5 s (blows smallest first, each a comet into the bell,
  number falls, crack grows; the last blow waits a beat; the Bell Shard spins to the top striker).
- The last strike, Last Light or survival, Keeper's Pride, Ambitions and the winner all happen in **one** action, and the phase is `over` at once. So
  play the strike in its beat, then run the rest inside `over.render` as one show timed from the log's `winner` event (`at` + 600 + 5000 ms), so
  that a refresh lands in the right act. Allow a personal Skip.
- Win: silence, the bell shatters in slow motion, the villain burns away, dawn. Survival: three tolls, lanterns go out, one flame stays lit.
- Reckoning: each player's lantern climbs its own lane to the height of its Glow; add Valour, Shards, Last Light, unspent dice and Keeper's Pride,
  then flip Ambitions one at a time (lowest Glow first), so overtaking is visible. Ties: show the deciding tie-break or `result.rolloff` (d12s).
  Dim everyone, drum roll, then the winner with the Cup.
- Chronicle: screens that each make a good screenshot, from `v.result.chronicle` plus `Net.state.log` (`hex`, `fizzle.forfeit`, `awards`, `strike`).

## Things to know
- On a refresh during the last strike `T.board` is null (the phase is already `over`): the beat must cope. A beat is cut off after `b.ms`.
- The engine accepts `rematch` from any seated player; only the current screen limits it to the host.
- No new engine or `view()` faults found. `UI`, `Net`, `Art` are top-level consts, not on `window`. `h()` drops CSS variables in style objects: use `Art.vars(el, {...})`.
- For new sounds (deep toll, shatter, fanfare) add entries to `SFX` in `src/50_audio.js`; none were added.

## Test tools (`dev/finale/`)
`gen.js` plays a whole evening in Node with bots; `scene.js` opens browser pages on any moment of it (`open`, `until`, `film`, and stops `at.commit(n)`,
`at.tweak(n)`, `at.over()`), so the finale is seconds away instead of minutes. Playwright is expected at the path in `dev/screens/lib.js`.

## Next step
    cd mistlecroft && export MC_OUT=/tmp/mc-finale && node tools/build.js --out $MC_OUT/dist --art art
    node dev/finale/refresh_commit.js        # proves the tools work (about 40 s)
    { cat dev/finale/draft/1_belfry.js dev/finale/draft/2_board_and_choosing.js; echo "  UI.registerPhase('finale', { mount, steps });"; echo '})();'; } > src/43_finale.js
Rebuild, open `at.commit(1)` with `scene.js`, fix the shaders, write the `.fn*` CSS, then do the beats. Until `beats` exist, the generic ones run.
