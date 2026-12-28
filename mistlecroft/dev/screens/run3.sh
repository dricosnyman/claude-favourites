cd /tmp/claude-0/s/935337507796/scratchpad/screens
timeout 1700 node play.js --n 4 --ui 0,1 --max 1600 --dsf 1.5 --length standard --out g4 --delay 300,1500 > g4.txt 2>&1 &
timeout 1700 node play.js --n 3 --ui 0 --max 1600 --dsf 2 --vp 360x640 --length standard --ch beast,market,mirrors,cauldron,warding --out v360 --delay 300,1500 > v360.txt 2>&1 &
timeout 1700 node play.js --n 3 --ui 0 --max 1600 --dsf 1.5 --vp 915x412 --length short --ch duel,tug,wager --out land --delay 300,1500 > land.txt 2>&1 &
wait
