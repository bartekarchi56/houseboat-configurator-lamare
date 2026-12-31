#!/bin/sh
# Modern 10 / 12 / 14 / 15 / 16: build the order-form plans and their facades.  sh make_layouts.sh <m10|m12|m14|m15|m16|m15one|m16one> <M11 pieces.json>
# D=<folder>: where the unpacked model files are and the results go (default models/).
# (pieces.json from split_m11_cad.py; the models must have been through split_rooms.py once)
set -e
cd "$(dirname "$0")"; PY=${PY:-/home/user/tools/bvenv/bin/python}; T=$(mktemp -d); D=${D:-../../models}; M=${1%one}; N=${M#m}; F=layouts
case $1 in m12|m14|m15) P="1 2";; m15one) P=3; F=layout-one;; m16one) P=2; F=layout-one;; *) P=1;; esac
job() { "$PY" "$@" >"$OUT.log" 2>&1 || { grep -v INFO "$OUT.log" | tail -20; exit 1; }; }
for p in $P; do
  mkdir $T/f$p $T/p$p
  (OUT=$T/f$p; job build_facade.py -- ${M}_$p $D/modern-proline-11.gltf.json $T/f$p/x.gltf
   OUT=$T/p$p; job build_layouts.py -- ${M}_$p "$2" $D $T/p$p/x.gltf) &
done; wait
python3 pack_layouts.py $T/p${P%% *}/x.gltf $D/modern-proline-$N-$F.gltf.json $([ "$P" = "1 2" ] && echo +$T/p2/x.gltf) $(for p in $P; do echo CFG_Layout_$p=$T/f$p/x.gltf; done)
# bathroom windows that do not reach the floor (none at the moment): open them in the wall panels
python3 ../fixes/merge_buffers.py $D/modern-proline-$N-$F.gltf.json
python3 ../fixes/window_in_tiles.py $D/modern-proline-$N-$F.gltf.json $(for p in $P; do echo CFG_Layout_$p ${M}_$p; done)
# the oven is an extra: its parts in a group of their own, a full cabinet door behind it
"$PY" ../fixes/oven_extra.py $D/modern-proline-$N-$F.gltf.json
# Modern 15: one file per plan, downloaded when chosen
if [ $1 = m15 ]; then
  python3 split_layout.py $D/modern-proline-15-layouts.gltf.json CFG_Layout_1 $D/modern-proline-15-layout-two.gltf.json
  python3 split_layout.py $D/modern-proline-15-layouts.gltf.json CFG_Layout_2 $D/modern-proline-15-layout-three.gltf.json
  rm $D/modern-proline-15-layouts.gltf.json
fi
# Modern 12 and 14 likewise: layout-one and layout-two
case $1 in m12|m14)
  for q in 1:one 2:two; do python3 split_layout.py $D/modern-proline-$N-layouts.gltf.json CFG_Layout_${q%:*} $D/modern-proline-$N-layout-${q#*:}.gltf.json; done
  rm $D/modern-proline-$N-layouts.gltf.json;;
esac
rm -r $T
