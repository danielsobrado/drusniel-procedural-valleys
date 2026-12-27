#!/bin/bash
# round.sh PIECE ROUND OURS REF : three pairs, each lettered at random on its own, for three critics.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
for n in 1 2 3; do python3 "$here/pair.py" "$1-$2-$n" "$3" "$4"; done
