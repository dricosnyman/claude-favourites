#!/bin/bash
B=/tmp/claude-0/s/935337507796/scratchpad/balance; cd $B
while pgrep -f "abl.sh" >/dev/null; do sleep 5; done
( cd expG; node tools/sim.js --games 4000 --mix all8 --villain gloam > $B/prop1.txt; node tools/sim.js --games 1000 --mix expert --villain gloam > $B/prop1x.txt )
cd $B; echo "--games 4000 --mix all8 --villain gloam
--games 1000 --mix expert --villain gloam" | ./grid.sh prop0.txt "\| H(10|12|14|23) |shadow|villain|refused"
