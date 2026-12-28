#!/bin/bash
B=/tmp/claude-0/s/935337507796/scratchpad/balance; cd $B
while pgrep -f "grid.sh g7.txt" >/dev/null; do sleep 2; done
P="H(10|11|12|15|16|22|23) |Timer budget|Error|refused|\| H6|\| H2 "
{ for n in 2 3 5 6; do echo "--games 1500 --mix all8 --players $n"; echo "--games 500 --mix expert --players $n"; done; } | ./grid.sh q1.txt "$P"
( cd expG; for a in "--games 2000 --mix all8 --villain gloam"; do echo "## gloam per corridor $a"; node tools/sim.js $a | grep -E "$P|villain"; done ) > q1g.txt
cd $B; echo "--games 2000 --mix all8 --villain gloam
--games 2500 --mix expert/early,expert,expert,expert" | ./grid.sh q1b.txt "$P|villain|expert"
