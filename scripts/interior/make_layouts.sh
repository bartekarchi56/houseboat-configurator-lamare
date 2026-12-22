#!/bin/sh
# Modern 10 / 15 / 16: build the order-form plans and their facades.  sh make_layouts.sh <m10|m15|m16> <M11 pieces.json>
# (pieces.json from split_m11_cad.py; the models must have been through split_rooms.py once)
set -e
cd "$(dirname "$0")"; PY=${PY:-/home/user/tools/bvenv/bin/python}; T=$(mktemp -d); D=../../models; N=${1#m}
case $1 in m15) P="1 2";; *) P=1;; esac
job() { "$PY" "$@" >"$OUT.log" 2>&1 || { grep -v INFO "$OUT.log" | tail -20; exit 1; }; }
for p in $P; do
  mkdir $T/f$p $T/p$p
  (OUT=$T/f$p; job build_facade.py -- $1_$p $D/modern-proline-11.gltf.json $T/f$p/x.gltf
   OUT=$T/p$p; job build_layouts.py -- $1_$p "$2" $D $T/p$p/x.gltf) &
done; wait
python3 pack_layouts.py $T/p1/x.gltf $D/modern-proline-$N-layouts.gltf.json $([ -d $T/p2 ] && echo +$T/p2/x.gltf) $(for p in $P; do echo CFG_Layout_$p=$T/f$p/x.gltf; done)
rm -r $T
