#!/bin/bash
B=/tmp/claude-0/s/935337507796/scratchpad/balance; cd $B
while pgrep -f "chain.sh" >/dev/null; do sleep 5; done
P="\| H(10|11|12|14|16|22|23|24) |Timer budget|Error|refused|^\| (expert|random|ambition) \| [0-9]|total"
{ for x in "" "--set BOUNTY=0" "--set UNDERDOG_MAX=0" "--set CONSOLE_SPARK=0 --set CONSOLE_INGS=0" "--set AMBITION_GLOW=0" "--set AMBITION_GLOW=4" "--set AMBITION_GLOW=8" "--set VALOR_DIV=6 --set LAST_LIGHT=6" "--set SHARD=3"; do echo "--games 3000 --mix all8 $x"; done; echo "--games 3000 --mix all8 --length long"; echo "--games 3000 --mix all8 --length short"; for n in 2 3 5 6; do echo "--games 3000 --mix all8 --players $n"; done; for n in 2 3 5 6; do echo "--games 800 --mix expert --players $n"; done; } | ./grid.sh abl.txt "$P|pp \||\| H(2|6|15) "
