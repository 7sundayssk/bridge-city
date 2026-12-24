#!/bin/sh
# all twig tiles, one small Blender after another: tools/blend/flora/all.sh summer|winter [pair ...]
cd "$(dirname "$0")/../../.." || exit 1; S=$1; shift; [ $# -eq 0 ] && set -- elm,elm2 ash,poplar willow,crab lilac,hedge spruce,pine cedar,tuft seed elmC,ashC,poplarC,willowC,crabC,lilacC,spruceC,pineC
for p in "$@"; do DOT_LOCAL=1 ~/renders/bc-night/blender -P tools/blend/flora/sprays.py -- "shots/tiles/$S" "$S" "$p" 2>&1 | grep -E "TILE|Error|STOPPED|KeyError|line [0-9]+, in" ; done
