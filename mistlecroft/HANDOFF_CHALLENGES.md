# Handoff: the challenge screens
Mistlecroft has eleven challenges. Duel of Lanterns has its own screen in `src/41_table.js`. This job gives the other ten their own screens, in `src/42_challenges.js` and `src/42_challenges.css` (the build adds both by itself). A challenge that is not registered there still works: it uses the plain generic renderer.

## Status
- **Finished: Gargoyle's Wager** (`wager`). Board, all steps, reveal, scoring, demo, results note.
  - Played through the real UI by tapping, with 0 console errors: 2, 3, 4 and 6 players at 412×915; 4 players at 360×640 and 915×412.
  - One phone refreshed in every kind of step and beat while another player never acted (3 players): it recovered each time. That run found stacked dice after a refresh; fixed, and the tweak step checked again.
  - Not tested: reduced motion (`--calm`), the Second Look (`peek`) step, 5 players. Pictures: `dev/shots/ch-wager-*.jpg`.
- **Partial:** none. **Not started, in the order asked for:** `market`, `spire`, `cauldron`, `warding`, `mirrors`, `pantry`, `beast`, `rune`, `tug`.
- Shared files changed: none.

## Next step: Midnight Market
1. Read `HANDOFF_SCREENS.md`, the header of `src/41_table.js` (the registry), the wager block in `42_challenges.js` as the pattern, and `RULES.md` for the challenge.
2. Add `UI.registerChallenge('market', {…})` before the closing `})();` of `42_challenges.js`, and its styles with their own two-letter prefix.
3. Test, look at every picture, improve, commit, go on to the next. Needs Node, Playwright (set `PLAYWRIGHT` to its folder if it is not found) and Python with Pillow:
```
cd mistlecroft/dev/challenges
./build.sh                                  # builds into $MC_SCRATCH (default /tmp/mc-challenges)
node cap.js --ch market --n 4 --demo 18     # one touch player + bots; pictures of every step and beat in $MC_SCRATCH/shots/market4
./multi.sh market --lag 1200                # 6 players, 2 players, 360×640, 915×412 (2.5 minutes)
node cap.js --ch market --n 4 --calm --out market_calm
node rs.js --ch market                      # refresh in every step and beat, one player who never acts (1.5 minutes)
```
Every line ends with `errors 0` and an empty `stuck` list when all is well. `--k '{"T_TALK":3000}'` shortens engine timers.

## Conventions in 42_challenges.js
- Put `data-pick` on everything a player taps to choose: the test driver taps those (it skips `.on` and `.nope`).
- The board needs one `data-at="<player id>"` element per player, and `hidesRivals: true` if it draws the rivals itself. `sync(v)` must rebuild everything from `v` alone, because a refresh calls it.
- In a beat use `b.ch`, not `T.v.ch`, and `b.wait(ms)`, which counts from the shared start of the beat. Beats last: reveal 3 s, roll 6 s, score 4 s, awards 4 s.
- Helpers: `node(svg)`, `locker(seat)` wax seals for players who locked in, `second(choose, show)` builds the Second Look step, `lastEv(type)` for results notes, `later(type)` peeks at a later event of the same script, `token(pid,size)`, `cols(pid)` colour variables, `pop`, `again(el,cls)`. Some are not used yet.
- CSS: `wg` and `wl` are the wager. Media queries: `(max-height:700px) and (orientation:portrait)` and `(orientation:landscape) and (max-height:500px)`. The stage is about 690 px high at 412×915, 420 at 360×640, 330 in landscape. Text 13 px or more, animate only transform and opacity, no emoji, nothing that resembles an existing wizard franchise.

## Design ideas for the rest (ideas only, nothing built)
- **market**: a stall with a striped awning per lot; move real coins from a purse of 10 (kept coins shown in pairs, each pair lights 1 Glow). Reveal lot by lot, SOLD stamp, dice for ties, then kept purses turn to Glow.
- **spire**: lanes over a rooftop skyline, lantern posts every 10; three manoeuvre cards showing flight path and range, with a ghost band on my lane. Glide and Dive move first, Slip follows in the wake.
- **cauldron**: big cauldron with a heat gauge to 20, rivals small. Stir shows its range and odds, Add shows the exact new heat, Settle puts the lid on. Boiling over foams; exactly 20 turns gold.
- **warding**: a dome of light against a wave of dusk; pour 0–4 of six orbs. Beams fill the dome, then the villain's dice raise the wave one by one. Valiant and Craven stamps.
- **mirrors**: 3–5 ornate mirrors with their dice; avatars slide in, crowded mirrors show it, the best total glows and the others mist over.
- **pantry**: sleeping cook-golem with a snore meter to 12, bags inside, the door outside; Stay or Slip with the odds of waking. Tiptoe out, snore die, then the golem wakes.
- **beast**: curled-up creature in a ring of six ingredients with my private crossings-out; guess (9, 7 or 5 points by round), sniff or test. A spotlight circles before the craving is shown.
- **rune**: a loom with hanging runes; tapping previews my weave of four and its pattern score. Threads run from avatars, and tangles go to a roll-off.
- **tug**: observatory sky with the great star at the current total, my secret target marked only on my phone. Nudges appear as arrows, the star slides, targets flip at the end.

## Known problems (engine and view; not fixed here)
- `view().ch` is empty while the last round is scored. If a phone is refreshed during that reveal or score, no board can be mounted and it shows the castle with the generic lines until the awards. Repro: `node rs.js --ch wager`, pictures `beat-reveal` and `beat-score`.
- Reported by the earlier screen builder, not confirmed here: reroll windows open for players with nothing to do, such as someone who has settled in the Cauldron.
- Wager, still below the bar: with 4 rivals the figures are small at 360×640 and tight in landscape, and guesses on the same number partly cover each other.
