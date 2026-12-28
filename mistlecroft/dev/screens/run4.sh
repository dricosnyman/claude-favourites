cd /tmp/claude-0/s/935337507796/scratchpad/screens
cp -r dist distB
timeout 1700 node play.js --n 6 --ui 0,1,2 --max 1600 --dsf 1.5 --length standard --out g6 --delay 300,1500 > g6.txt 2>&1 &
timeout 1700 node play.js --n 2 --ui 0,1 --max 1600 --dsf 1.5 --length standard --out g2 --delay 300,1500 > g2.txt 2>&1 &
timeout 1700 node play.js --n 3 --ui 0 --max 1600 --dsf 1.5 --calm --length standard --out calm --delay 300,1500 > calm.txt 2>&1 &
wait
