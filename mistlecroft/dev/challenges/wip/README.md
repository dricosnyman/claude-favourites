# Unfinished: text corrections for the nine 42x challenge screens

A reviewer compared every text on the nine `src/42x_*.js` screens with the engine: `TEXT_FINDINGS.md` lists 17 faults
(wrong odds where dice Surge, rules left out, a winner announced wrongly in two cases).
The files here are a helper's corrected copies as they stood at 16:50 UTC on 29 December: tested by the helper, NOT yet
reviewed or merged. They are not part of the build (it reads only `src/`).
To finish: diff each file against `src/`, check the changes against TEXT_FINDINGS.md, copy them into `src/`, run
`node tools/test.js`, build, and play each challenge once (`dev/challenges/cap.js --ch <id> --n 4`). Then delete this folder.
