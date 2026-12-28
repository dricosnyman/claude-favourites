#!/bin/bash
B=/tmp/claude-0/s/935337507796/scratchpad/balance; cd $B; rm -rf snap_sp; mkdir -p snap_sp/src snap_sp/tools; M=/home/user/claude-favourites/mistlecroft; cp $M/src/10_engine.js snap_sp/src/; cp $M/tools/sim.js $M/tools/test.js snap_sp/tools/; cd snap_sp
node tools/sim.js --games 3000 --mix expert --seed 9 > $B/sp_expert.txt
node tools/sim.js --games 3000 --mix balanced --seed 9 > $B/sp_balanced.txt
