#!/bin/bash
# Modern 16 ProLine main model, from the Archicad FBX to models/modern-proline-16.gltf.json.
# usage: scripts/models/build_m16.sh MODERN_ProLine_16.fbx   (Blender python in $BPY, default /home/user/tools/bvenv/bin/python)
set -e
cd "$(dirname "$0")/../.."
FBX="$1"; BPY="${BPY:-/home/user/tools/bvenv/bin/python}"; W=$(mktemp -d)
"$BPY" scripts/models/prepare_m16.py -- "$FBX" $W/m16.gltf | grep -E "remapped|faces|written|collectors"
rm -rf models/modern-proline-16_tex
python3 scripts/interior/pack_gltf.py $W/m16.gltf models modern-proline-16
F=models/modern-proline-16.gltf.json
python3 scripts/fixes/roof_sheet.py $F | tail -1
python3 scripts/fixes/merge_buffers.py $F
python3 scripts/fixes/roof_slats_even.py $F
python3 scripts/fixes/merge_buffers.py $F
python3 scripts/fixes/split_doors.py $F | tail -1
python3 scripts/models/cut_sink.py $F 18.119 18.719 y          # CAD sink (kitchen along y): catalogue sinks replace it
python3 scripts/fixes/strip_cad_basin_taps.py $F               # CAD basin tap: the Lugano Slim mixer replaces it
python3 scripts/fixes/merge_buffers.py $F
rm -rf $W
# stern deck infill: closes the outboard notch on a static houseboat (shown by package:static)
python3 scripts/fixes/add_box.py $F CFG_Deck_Infill MAT_Deck 161.461 -0.197 -17.994 161.80 -0.001 -16.476
# stern roof: open over the terrace stairs with a terrace, closed without one
python3 scripts/fixes/roof_stern.py $F
