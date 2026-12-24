#!/bin/zsh
# get.sh name 'overpass body' : one polite request, answer kept in ref/usask/raw/
cd "$(dirname "$0")/../raw"
[ -s "$1.json" -o -s "$1.json.gz" ] && { echo "have $1"; exit 0; }
w=6; for h in https://overpass-api.de/api/interpreter https://overpass.private.coffee/api/interpreter https://overpass-api.de/api/interpreter https://overpass.kumi.systems/api/interpreter; do
  curl -s -m 100 -A "asset-fetch/1.0" --data-urlencode "data=[out:json][timeout:80];$2" $h -o "$1.tmp"
  if head -c 400 "$1.tmp" | grep -q '"version"' && ! tail -c 400 "$1.tmp" | grep -q '"remark"'; then mv "$1.tmp" "$1.json"; echo "ok $1 $(stat -f%z "$1.json") ${h#https://}"; sleep 4; exit 0; fi
  echo "retry $1 ${h#https://} $(head -c 80 "$1.tmp" | tr '\n' ' ')"; sleep $w; w=$((w*2)); done; echo "FAILED $1"; exit 1
