#!/bin/bash
B=/tmp/claude-0/s/935337507796/scratchpad/balance; cd $B
while pgrep -f "q1.sh" >/dev/null; do sleep 2; done
{ echo "--games 3000 --mix all8 --length long"; echo "--games 3000 --mix all8 --length short"; echo "--games 1000 --mix all8 --players 6 --timetable warding"; } | ./grid.sh q2.txt "\| H(6|10|11|12|14|16|22|23|24) |Timer budget|Error|refused|pp \|"
rm -rf snap_bands; mkdir -p snap_bands/src snap_bands/tools; M=/home/user/claude-favourites/mistlecroft; cp $M/src/10_engine.js snap_bands/src/; cp $M/tools/sim.js $M/tools/test.js snap_bands/tools/
cd snap_bands; node tools/sim.js --bands --games 20000 --md $B/bands1.md > $B/bands1.log 2>&1
