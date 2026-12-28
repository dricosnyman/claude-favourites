#!/bin/bash
# assembles 41_table.js + css, then builds
set -e
S=/tmp/claude-0/s/935337507796/scratchpad/screens; M=/home/user/claude-favourites/mistlecroft
cd $M
cat $S/parts/1.js $S/parts/2.js $S/parts/3.js $S/parts/4.js $S/parts/5.js $S/parts/6.js $S/parts/7.js > src/41_table.js
node -e "new (require('vm').Script)(require('fs').readFileSync('src/41_table.js','utf8'),{filename:'41_table.js'})"
python3 - <<'PY'
import re
p='/home/user/claude-favourites/mistlecroft/src/shell.html';s=open(p).read()
css=open('/tmp/claude-0/s/935337507796/scratchpad/screens/parts/table.css').read()
a='/* TABLE:BEGIN */\n';b='/* TABLE:END */\n'
if a in s: s=s[:s.index(a)]+a+css+s[s.index(b):]
else:
    m='/* ---------- larger screens ---------- */'; assert m in s; s=s.replace(m,a+css+b+'\n'+m,1)
open(p,'w').write(s)
PY
node tools/build.js --out $S/dist --art /tmp/claude-0/s/935337507796/scratchpad/hf/out
