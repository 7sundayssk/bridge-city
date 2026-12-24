#!/bin/zsh
# Whole job: four boxes by five layers. Boxes are s,w,n,e.
cd "$(dirname "$0")"
typeset -A B
B[campus]=52.1235,-106.6480,52.1400,-106.6130
B[east]=52.1235,-106.6130,52.1420,-106.5950
B[south]=52.1130,-106.6480,52.1235,-106.6130
B[broadway]=52.1130,-106.6640,52.1270,-106.6480
for n in campus east south broadway; do b=$B[$n]
./get.sh bld_$n "(way[\"building\"]($b);relation[\"building\"]($b);way[\"building:part\"]($b););out body geom;"
./get.sh roads_$n "(way[\"highway\"]($b);way[\"railway\"]($b););out body geom;"
./get.sh land_$n "(way[\"landuse\"]($b);way[\"leisure\"]($b);way[\"natural\"]($b);way[\"amenity\"=\"parking\"]($b);relation[\"leisure\"]($b);relation[\"amenity\"=\"parking\"]($b);relation[\"landuse\"]($b);way[\"barrier\"]($b);way[\"area:highway\"]($b);way[\"man_made\"]($b););out body geom;"
./get.sh nodes_$n "(node[\"highway\"]($b);node[\"natural\"=\"tree\"]($b);node[\"entrance\"]($b);node[\"barrier\"]($b);node[\"amenity\"]($b);node[\"shop\"]($b);node[\"tourism\"]($b);node[\"historic\"]($b);node[\"public_transport\"]($b);node[\"man_made\"]($b);node[\"indoor\"]($b);node[\"kerb\"]($b););out body;"
done
