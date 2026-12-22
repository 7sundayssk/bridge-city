#!/bin/zsh
# osm.sh query.txt out.json : one polite Overpass request with growing waits, public mirrors as fallback.
H=(https://overpass-api.de/api/interpreter https://overpass.private.coffee/api/interpreter https://overpass-api.de/api/interpreter https://overpass.kumi.systems/api/interpreter https://overpass-api.de/api/interpreter https://overpass.private.coffee/api/interpreter)
w=3; for h in $H; do
  curl -s -m 85 -A "map-bake/1.0" --data-urlencode "data@$1" $h -o $2.tmp
  if head -c 400 $2.tmp | grep -q '"version"' && tail -c 200 $2.tmp | grep -q '^}' && ! tail -c 400 $2.tmp | grep -q '"remark"'; then mv $2.tmp $2; echo "ok $2 $(stat -f%z $2) ${h#https://}"; exit 0; fi
  echo "retry $2 ${h#https://} $(head -c 60 $2.tmp | tr '\n' ' ')"; sleep $w; w=$((w*2)); done; echo "FAILED $2"; exit 1
