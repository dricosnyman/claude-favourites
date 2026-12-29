#!/bin/bash
# q.sh <outfile> < lines : runs one simulation per input line (sim.js arguments) on a private copy of the engine, 2 workers.
# Short summary in <outfile>, full reports in <outfile>.1, .2, ... Example: echo "--games 1500 --mix all8 --length long" | dev/balance/q.sh /tmp/run1
M="$(cd "$(dirname "$0")/../.." && pwd)"; O="$(realpath -m "$1")"; D=$(mktemp -d); mkdir -p $D/src $D/tools
cp $M/src/10_engine.js $D/src/; cp $M/tools/sim.js $M/tools/test.js $D/tools/; cd $D; : > "$O"; i=0
while IFS= read -r L; do [ -z "$L" ] && continue; i=$((i+1)); node tools/sim.js --workers 2 $L > "$O.$i" 2>&1
{ echo "## $L"; grep "Completed" "$O.$i"; grep "^| H\(10\|12\) " "$O.$i" | awk -F'|' '{print $2 $4}'; } >> "$O"; done; echo DONE >> "$O"
