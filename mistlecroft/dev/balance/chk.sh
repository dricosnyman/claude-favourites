#!/bin/bash
B=/tmp/claude-0/s/935337507796/scratchpad/balance; cd $B; rm -rf snap_chk; mkdir -p snap_chk/src snap_chk/tools; M=/home/user/claude-favourites/mistlecroft; cp $M/src/10_engine.js snap_chk/src/; cp $M/tools/sim.js $M/tools/test.js snap_chk/tools/; cd snap_chk
for n in 2 3 4 5 6; do echo "## $n players"; node tools/sim.js --games 4000 --mix all8 --players $n --check --seed 77 > $B/chk_$n.txt; grep "Completed" $B/chk_$n.txt; done > $B/chk.txt; echo DONE >> $B/chk.txt
