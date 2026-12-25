#!/bin/sh
# Modern 11: rebuild the interior and the three layouts.  sh scripts/interior/make_m11.sh <pieces.json> <CAD model.gltf.json>
# (both from split_m11_cad.py; the CAD model before the split is in git history, commit a13d045)
set -e
cd "$(dirname "$0")"; PY=${PY:-/home/user/tools/bvenv/bin/python}; T=$(mktemp -d); mkdir $T/a $T/b $T/c
$PY build_m11_layouts.py -- "$1" "$2" $T/a/x.gltf >$T/a.log 2>&1 & A=$!
$PY build_m11_interior.py -- $T/b/x.gltf >$T/b.log 2>&1 & B=$!
$PY build_sills.py -- m11 $T/c/x.gltf >$T/c.log 2>&1
wait $B; wait $A || { grep -v INFO $T/a.log | tail -20; exit 1; }
python3 pack_gltf.py $T/b/x.gltf ../../models modern-proline-11-interior
python3 pack_gltf.py $T/c/x.gltf ../../models modern-proline-11-sills
python3 pack_layouts.py $T/a/x.gltf ../../models/modern-proline-11-layouts.gltf.json
python3 ../fixes/merge_buffers.py ../../models/modern-proline-11-layouts.gltf.json; python3 ../fixes/m11_hob.py ../../models/modern-proline-11-layouts.gltf.json     # hob plate
rmdir ../../models/modern-proline-11-*_tex 2>/dev/null || true
