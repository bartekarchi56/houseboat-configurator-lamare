#!/bin/bash
# Modern 9 ProLine main model, from the Archicad FBX to models/modern-proline-9.gltf.json.
# usage: scripts/models/build_m9.sh MODERN_9.2.fbx   (Blender python in $BPY, default /home/user/tools/bvenv/bin/python)
set -e
cd "$(dirname "$0")/../.."
FBX="$1"; BPY="${BPY:-/home/user/tools/bvenv/bin/python}"; W=$(mktemp -d)
"$BPY" scripts/models/prepare_m9.py -- "$FBX" $W/m9.gltf | grep -E "remapped|faces|written"
rm -rf models/modern-proline-9_tex
python3 scripts/interior/pack_gltf.py $W/m9.gltf models modern-proline-9
F=models/modern-proline-9.gltf.json
python3 scripts/fixes/roof_sheet.py $F | tail -1
python3 scripts/fixes/merge_buffers.py $F
python3 scripts/fixes/roof_slats_even.py $F
python3 scripts/fixes/merge_buffers.py $F
python3 scripts/fixes/split_doors.py $F | tail -1
python3 scripts/fixes/strip_old_floats.py $F
python3 scripts/models/copy_node.py models/modern-proline-10.gltf.json $F CFG_Drive_Outboard 76.313 -0.198 0   # outboard from Modern 10
python3 scripts/models/cut_sink.py $F 164.664 165.264                                                         # CAD sink: catalogue sinks replace it
python3 scripts/fixes/strip_box.py $F '320-W Umeblowanie' 'Szkło - Niebieskie' 164.70 164.86 16.5 17.55 1.0 1.65    # CAD TV (Smart TV is an option)
python3 scripts/fixes/strip_box.py $F '320-W Umeblowanie' 'Metal - Stal nierdzewna' 164.77 164.915 16.5 17.55 1.0 1.65
python3 scripts/fixes/merge_buffers.py $F
rm -rf $W
# stern deck infill: closes the outboard notch on a static houseboat (shown by package:static)
python3 scripts/fixes/add_box.py $F CFG_Deck_Infill MAT_Deck 169.113 -0.24 -16.694 169.481 -0.001 -15.903
