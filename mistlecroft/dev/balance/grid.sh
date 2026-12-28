#!/bin/bash
# grid.sh <outfile> <pattern> ; reads arg lines on stdin; runs on a private snapshot of the engine and tools
O=/tmp/claude-0/s/935337507796/scratchpad/balance/$1; D=/tmp/claude-0/s/935337507796/scratchpad/balance/snap_$1; M=/home/user/claude-favourites/mistlecroft; P=$2
rm -rf $D; mkdir -p $D/src $D/tools; cp $M/src/10_engine.js $D/src/; cp $M/tools/sim.js $M/tools/test.js $D/tools/; cd $D; : > $O
while IFS= read -r L; do [ -z "$L" ] && continue; echo "## $L" >> $O; node tools/sim.js $L 2>&1 | grep -E "$P" | cut -c1-420 >> $O; done; echo DONE >> $O
