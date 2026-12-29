#!/bin/bash
# builds the game into the working folder that lib.js serves from
S="${MC_SCRATCH:-${TMPDIR:-/tmp}/mc-challenges}"; mkdir -p "$S"
cd "$(dirname "$0")/../.." && node tools/build.js --out "$S/dist" --art art
