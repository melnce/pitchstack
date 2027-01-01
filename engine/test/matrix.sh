#!/bin/sh
# every matchup, N games each, 4 at a time: test/matrix.sh N level
N=${1:-40}; L=${2:-random}; D="rhinar_cb dorinthea_cb dorinthea_sa bravo_sa kayo_sa azalea_sa boltyn_sa briar_sa dash_sa fai_sa blaze_sa"
for a in $D; do for b in $D; do [ "$a" \> "$b" ] || echo "$a $b"; done; done | xargs -P 4 -L 1 sh -c 'node test/sim.mjs '"$N"' $0 $1 '"$L $L"' 2>&1 | head -5 | cut -c1-260'
