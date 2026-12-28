cd /tmp/claude-0/s/935337507796/scratchpad/screens
(timeout 900 node play.js --n 6 --ui 0,3 --pace brisk --dsf 1 --out z6 --max 850 --delay 300,900 > z6.txt 2>&1; timeout 500 node play.js --n 3 --ui 0 --pace brisk --length short --vp 915x412 --dsf 1.5 --out zl --max 480 --delay 300,900 > zl.txt 2>&1) &
(timeout 700 node play.js --n 2 --ui 0,1 --pace brisk --dsf 1 --out z2 --max 650 --delay 300,900 > z2.txt 2>&1; timeout 700 node play.js --n 4 --ui 0 --pace brisk --vp 360x640 --dsf 2 --out z4 --max 650 --delay 300,900 > z4.txt 2>&1) &
wait
