# Handoff: SCREENS (the frame, arrival, Corridor, results)

**Corrected 29 December.** This note was written before the files were committed and was out of date in four places:
- Everything is committed. `src/41_table.js` is edited directly. The scratch folder, `parts/` and `build.sh` no longer exist as
  sources: ignore `dev/screens/parts/` and never run `dev/screens/build.sh`.
- The finale and the ending now have their own screens (`src/43_finale.*`, see `HANDOFF_FINALE.md`).
- Both "known bugs" below are closed: the lost selection was the test reading too early, and the brightest tag was moved.
- The scripts in `dev/screens/` still point at the old scratch folder; `dev/challenges/` and `dev/finale/` hold working tools.
The rest is kept as written, for the registry notes and the list of what was never re-tested.

Scratch = /tmp/claude-0/s/935337507796/scratchpad/screens (can be cleared; the repo copy is complete).
My files: src/41_table.js (new), src/shell.html, src/30_art.js, src/40_screens.js, src/50_audio.js. Nothing committed.
41_table.js is generated: edit Scratch/parts/1-7.js and parts/table.css, then run Scratch/build.sh.
If Scratch is gone, edit src/41_table.js and the TABLE:BEGIN/END block in shell.html directly, and never run build.sh.

## Built and tested
- Frame (HUD, dock, satchel and other sheets, timer, feed), step system, timeline runner, arrival, title card,
  Duel of Lanterns, results, whole Corridor, generic renderer for the other 10 challenges, finale and ending.
- Last build before the pause: full standard games at 2, 4, 6 players and a short game where one phone never acts, 0 errors.
- Last-second send: a touched choice counts (also after a refresh); an untouched one is left to the engine and counts as missed.
- Earlier builds, 0 errors at the end: 360x640, landscape 915x412, reduced motion, build without paintings,
  refresh in most step types, rematch, pause, leave and rejoin.

## Built but not re-tested
- Landscape HUD title at 14px. Landscape, reduced motion, no-art and the refresh sweep have not run on the final build.
- Refresh during a `react` step (Undertow) was never tested. No 5-player game was run.
- Only headless Chromium was used: no real phone, sound never heard, frame rate there 13-21 fps.

## Missing from the brief
- Nothing is absent, but the 10 other challenges, the finale and the ending only have the plain generic look
  (planned for src/42_challenges.js and src/43_finale.js).

## Small-phone fixes of 29 December (commits `7c049d0`, `7fa7485`)
From the look-and-play review (`dev/qa/FIX_SHARED.md`): the lobby's start button is pinned at the bottom for the host; a second
identical name gets a "2"; Share, WhatsApp and Copy fit one line; larger "How to play" cards; Duel rivals stand in one row on
short screens; results rows are compact for 5–6 players; the "more below" arrow is a small round button at the right edge;
`T.tweakCtl` never offers a Spark to a player with none; Corridor doors, the passage and the Rite's house powers fit 360×640;
early ticker news (Keeper, Shush, creature gifts) waits for the script. In landscape the stage column may shrink
(`minmax(0,1fr)` on `.tb-frame`), so the main button no longer covers the satchel.

## Registry API (full docs at the top of 41_table.js; the Duel at its end is the worked example)
- UI.registerChallenge(id, { pitch, caption, demo(el,T)->stop, mount(T,v)->{el,sync(v),hidesRivals,destroy},
  steps:{choose,tweak,peek,react,talk,show}, beats:{reveal,roll,score,tweaks}, note(row,awards) })
- UI.registerPhase(id, { mount, steps, beats, render(T,v) }), id: rite draft term corridor finale over
- Step: (T,c,v,board) -> ctl { el, valid(), value(), label, sub, hint, okNow, next, casts, kind, lockedLabel, pass, auto,
  onLock, onUnlock, onChange, update, destroy, solo }. Keep the selection in T.sel and call T.changed().
- Beat: async (T,b,board), b = { t, at, ms, events, main, ch, find, all, wait(ms), sleep(ms), hurry() }.
  Use b.ch, not T.v.ch. Anything left out falls back to the generic version.

## Known bugs (both closed, see the top)
- OPEN, cause unknown: the final refresh sweep logged once "commit: selection LOST {"dice":2} -> {}" on the finale's dice
  step (kept in the sweep before). It may be the test reading too early. Scratch/commit.js checks it; stopped before a result.
- "Now the brightest" briefly covers the winner's name on the results screen.

## Engine and view()
- view().ch is gone while a challenge's last round is still being scored: finishChallenge clears g.ch in the same action.
  Repro: last round of any challenge. Worked around with b.ch; a phone refreshed in that beat has no ch.
- Tweak windows open for players with nothing to do. Repro: settle in the Cauldron Contest. The UI passes after 0.7 s.
- Forfeit log text ends in two full stops; `roll` events have no text; goldText such as "+4." is too terse alone.
- Paintings total about 12.7 MB (about 230 KB per ingredient icon): small versions are needed.

## Best screenshots (Scratch/shots/best/, taken shortly before the last small fixes)
01-rite, 04-villain, 05-title-card, 07-duel-choose, 08-duel-beams, 09-duel-hit, 10-awards_0, 11-doors, 12-bookcase,
13-workshop, satchel, villain, small-phone-360x640 (.png). Frame sequences: Scratch/film/duel_beat-reveal.jpg, mir_beat-reveal.jpg

## Next step
Run `node Scratch/commit.js` (about 6 min). If the shown number changes after a refresh, fix loadSel/openStep in parts/3.js.
Then run resil.js once on the final build, and start src/42_challenges.js.
