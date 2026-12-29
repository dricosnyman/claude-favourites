#!/bin/bash
cd /tmp/claude-0/s/700710134221/scratchpad/bal/eng
sim() { nice -n 12 node tools/sim.js --workers 2 "$@"; }
for H in 6.5 6.75 7; do for M in balanced all8 expert; do sim --games 3000 --mix $M --length long --set HEART_PER_DIE=$H > /tmp/claude-0/s/700710134221/scratchpad/bal/heart_${H}_$M.txt 2>&1; done; done
echo heart-done >> /tmp/claude-0/s/700710134221/scratchpad/bal/progress
for N in 2 3 5 6; do sim --games 2000 --mix all8 --length long --players $N > /tmp/claude-0/s/700710134221/scratchpad/bal/n$N.txt 2>&1; done
sim --games 2000 --mix all8 --length standard --players 4 > /tmp/claude-0/s/700710134221/scratchpad/bal/std4.txt 2>&1
sim --games 2000 --mix all8 --length short --players 4 > /tmp/claude-0/s/700710134221/scratchpad/bal/short4.txt 2>&1
echo headline-done >> /tmp/claude-0/s/700710134221/scratchpad/bal/progress
sim --bands --games 8000 --length long --md /tmp/claude-0/s/700710134221/scratchpad/bal/bands7.md > /tmp/claude-0/s/700710134221/scratchpad/bal/bands7.log 2>&1
echo bands-done >> /tmp/claude-0/s/700710134221/scratchpad/bal/progress
for N in 2 3 4 5 6; do sim --games 4000 --mix all8 --length long --players $N --check > /tmp/claude-0/s/700710134221/scratchpad/bal/chk$N.txt 2>&1; done
echo ALL-DONE >> /tmp/claude-0/s/700710134221/scratchpad/bal/progress
