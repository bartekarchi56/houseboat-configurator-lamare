#!/bin/sh
# Apart L: hull and rooms.  sh make_apart_l.sh <M11 pieces.json> <folder with the unpacked modern-proline-11.gltf.json>
# The floats and engines come from other boats: scripts/models/take_part.py (commands in the README).
set -e
cd "$(dirname "$0")"; PY=${PY:-/home/user/tools/bvenv/bin/python}; OUT=${OUT:-../../models}; T=$(mktemp -d)
mkdir $T/h $T/r
"$PY" ../models/build_apart_l.py -- $T/h/x.gltf >$T/h.log 2>&1 & "$PY" build_apart_l_interior.py -- "$1" "$2/modern-proline-11.gltf.json" $T/r/x.gltf >$T/r.log 2>&1 || { tail -20 $T/r.log; exit 1; }; wait
python3 pack_gltf.py $T/h/x.gltf $OUT apart-l; python3 pack_gltf.py $T/r/x.gltf $OUT apart-l-interior
for f in apart-l apart-l-interior; do python3 ../fixes/merge_buffers.py $OUT/$f.gltf.json; done
"$PY" ../fixes/oven_extra.py $OUT/apart-l-interior.gltf.json
python3 ../look/soften.py $OUT/apart-l-interior.gltf.json
for f in apart-l apart-l-interior; do python3 ../fixes/compact.py $OUT/$f.gltf.json; done
rm -r $T
