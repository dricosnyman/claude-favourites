#!/bin/bash
# before/after record: old numbers put back with --set, then one group of changes at a time
B=/tmp/claude-0/s/935337507796/scratchpad/balance; cd $B
while pgrep -f "q2.sh" >/dev/null; do sleep 5; done
O_HEART="--set HEART_PER_DIE=5 --set WARDEN_HEART_PER_DIE=4.5 --set LONGNIGHT_HEART_PER_DIE=5.5"; O_DUSK="--set DUSK_PER_CHALLENGE=1"; O_WARD="--set WARD_BASE=2 --set WARD_CRAVEN=3"; O_BEAST="--set BEAST_TWO_FROM=4"; O_PRIDE="--set KEEPER_PRIDE=[0,2,4,6]"; O_TOAD="--set TOAD_RESOLVE=1"
O_AMB="--set AMB.alchemist=3 --set AMB.beastfriend=6 --set AMB.steady=3 --set AMB.gambler=2 --set AMB.lightbringer=2 --set AMB.nightowl=30 --set AMB.dawnbringer=3"
G="--games 8000 --mix all8"; X="--games 1500 --mix expert"
{ for m in "$G" "$X"; do
echo "$m $O_HEART $O_DUSK $O_WARD $O_BEAST $O_PRIDE $O_TOAD $O_AMB"
echo "$m $O_DUSK $O_WARD $O_BEAST $O_PRIDE $O_TOAD $O_AMB"
echo "$m $O_WARD $O_BEAST $O_PRIDE $O_TOAD $O_AMB"
echo "$m $O_BEAST $O_PRIDE $O_TOAD $O_AMB"
echo "$m $O_PRIDE $O_TOAD $O_AMB"
echo "$m $O_TOAD $O_AMB"
echo "$m $O_AMB"
done; } | ./grid.sh chain.txt "\| H[0-9]+ |refused|villain|lanterntoad:mighty|pp \||^\| (expert|random|cautious|ambition|engine) \| [0-9]"
