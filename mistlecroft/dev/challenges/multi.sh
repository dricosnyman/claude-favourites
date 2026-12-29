#!/bin/bash
# multi.sh <challenge> [cap.js options]: 6 players, 2 players, small phone, landscape, one after another (about 2.5 minutes: run it in the background)
cd "$(dirname "$0")"; S="${MC_SCRATCH:-${TMPDIR:-/tmp}/mc-challenges}"; mkdir -p "$S"; ch=$1; shift
node cap.js --ch $ch --n 6 --out ${ch}6 "$@" > "$S/log_${ch}6.txt" 2>&1
node cap.js --ch $ch --n 2 --out ${ch}2 "$@" > "$S/log_${ch}2.txt" 2>&1
node cap.js --ch $ch --n 4 --vp 360x640 --dsf 2 --out ${ch}s "$@" > "$S/log_${ch}s.txt" 2>&1
node cap.js --ch $ch --n 4 --vp 915x412 --dsf 1.6 --h 300 --cols 4 --out ${ch}l "$@" > "$S/log_${ch}l.txt" 2>&1
tail -n 3 "$S"/log_${ch}*.txt
