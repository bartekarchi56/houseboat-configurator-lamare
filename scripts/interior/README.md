# Interior builder

The interior furniture and details are modelled in code with Blender, so every piece can be
moved, resized or restyled and rebuilt in a minute. The Archicad model (`models/<model>.gltf.json`)
is never edited: the furniture goes into its own file, `models/<model>-interior.gltf.json`,
listed under `parts` in the model config and merged in when the page loads.

## Models

- `build_m10_interior.py`: Modern 10, full furniture (its Archicad interior was nearly empty)
- `build_m11_interior.py`, `build_m15_interior.py`: Modern 11 and 15 already have Archicad/IFC
  furniture; these add the catalogue details (kitchen handles, hobs, oven, kitchen wall panel,
  bar lamps, curtains, blinds, sockets, and for Modern 11 also bathroom wall panels, porthole,
  radiators, TV, night lights, design wall, oil heaters, skirting)
- Modern 15 and 16 have the size of the order form (14.80 x 4.85 m and 16.00 x 4.85 m), their Archicad drawings are 5.62 m wide.
  `build_m15_interior.py`, `build_m16_interior.py`, `build_facade.py` and `build_sills.py` still work in the coordinates of the drawing:
  after a rebuild with one of them run `../models/narrow.py` on the unpacked result. The other floor plans (`build_layouts.py`,
  `build_club.py`, `layout_windows.py`) are written in the new size.
- `interior_lib.py`: shared helpers and kits (kitchen kit, bar lamps, porthole, radiators …)

## Modern 12 and Modern 14

There is no Archicad file for them: they are the Modern 11, longer, with the rooms of the order form plans (`build_layouts.py`, `plan_c`).
Put the unpacked `modern-proline-11*.gltf.json` in one folder (`src`), then for each boat (12, 14), with `<w>` a work folder that also holds the unpacked
`modern-proline-11.gltf.json`:

```bash
python3 scripts/models/lengthen_m11.py src 12 <w>
D=<w> sh scripts/interior/make_layouts.sh m12 <pieces.json>
python3 scripts/look/soften.py <w>/modern-proline-12-layout-one.gltf.json          # and -two, each followed by scripts/fixes/compact.py
python scripts/interior/build_long_interior.py -- <a>/x.gltf                       # then pack_gltf.py <a>/x.gltf <w> modern-proline-12-interior
python scripts/interior/build_sills.py -- m12 <b>/x.gltf                           # then pack_gltf.py <b>/x.gltf <w> modern-proline-12-sills
```

Copy the six files to `models/`, `scripts/meshopt.mjs pack`, new light (`scripts/look/bake.js`), plan pictures and side views.
A change to the Modern 11 hull, roof or floats reaches these two only when they are built again.

## Baked ambient occlusion

```bash
python add_uv2.py models/<m>.gltf.json build/<m>_uv2.gltf.json --size 2048      # each file of a model
python bake_ao.py -- build build/<m>_uv2.gltf.json:main build/<m>-interior_uv2.gltf.json:int
```

then copy the `_uv2` files over the models, save the baked images as `models/<file>_ao.jpg`
and list them under `ao` in the model config. Optional parts (CFG_*) are baked one group at
a time over the fixed geometry, so a hidden part never leaves a shadow.
After a new bake of Modern 10 run `scripts/fixes/drop_ao.py` (roof sheets): they have no patch in the map and turn black.

## Small corrections to finished models

`scripts/fixes/` holds the scripts for corrections on the packed files: unpack with `scripts/meshopt.mjs`, run the script,
`compact.py` if data was added, pack. Each script says at the top what it does. The builders here carry the same
numbers, so a rebuild does not bring the old state back. After a rebuild of a main model run `joint_faces.py` (light lines on the cladding, needs shapely) and
`roof_stern.py` (roof edge at the stern, opening over the stairs of Modern 16) again. The floor plan pictures in
`assets/layouts/` are screenshots from above: renew them when furniture moves (`plan-picture.js`, with the deck PCV Vintage Oak).
Modern 11, last of all, on the main file and the plans together: `m11_seams.py` (light lines on the stern and long walls).
Modern 11 CAD file: `m11_sign.py` (LA MARE clear of the stern window) and `m11_stair_panel.py` (sloped panel ends at the
inner wall face). Bathroom windows of the order-form plans reach the floor (`layout_windows.py`).
The stern wall of Modern 16 differs per floor plan: after a change there look at it from outside and from the wardrobe
room in every plan, with and without a roof terrace.

The oven is an extra (`CFG_Oven`; Modern 9 and 10 have none on the order form); without it the cabinet door behind it shows (`CFG_Oven_Door`). `make_layouts.sh` does this
for its plans. After a rebuild of an interior file or of the Modern 11 plans run `scripts/fixes/oven_extra.py` on it, for the
Modern 11 plans also `m11_oven_front.py`, and after a new bake of Modern 10 `m10_oven_door_ao.py`.

## Rebuild Modern 10

Needs Blender 4.2+ (the app, or the `bpy` Python module with Python 3.11) and Pillow.

```bash
blender -b -P scripts/interior/build_m10_interior.py -- build/interior.gltf
python3 scripts/interior/pack_gltf.py build/interior.gltf models modern-proline-10-interior
```

Coordinates are the Archicad frame as Blender imports it (metres, floor z = 0, ceiling z = 2.41).

## Naming (what the configurator can change)

- `MAT_*` materials are recoloured by `type: 'material'` groups (`target`).
- `CFG_*` empties are shown or hidden by `variant` / `extras` options (`show`).
- `INT_*` are fixed parts and finishes.

Archicad surfaces get configurable names through `materialAliases` in the model config
(for example the kitchen walnut becomes `MAT_Kitchen_Front`), so the CAD export can be
replaced without redoing the names.

| Name | What |
|---|---|
| MAT_Kitchen_Front, MAT_Worktop, MAT_Floor | Archicad surfaces (aliases) |
| MAT_Handle | kitchen handles / profile, fridge handles |
| MAT_Door_Handle | interior door handles (alias) |
| MAT_Sofa, MAT_Chair, MAT_Bunk | living room and bunk beds |
| MAT_Bath_Fitting, MAT_Bath_Tiles | bathroom set and wall tiles |
| MAT_Curtain, MAT_Plisse, MAT_Design_Wall | textiles and design walls |
| MAT_Venetian, MAT_Venetian_Tape | wooden venetian blinds: slats and cornice; ladder tapes and cords |
| CFG_Handle_Gola / _Bar / _Knob | kitchen handle styles |
| CFG_Curtains_Bow / _Side, CFG_Plisse, CFG_Venetian, CFG_TV, CFG_Microwave | options |
| CFG_Porthole, CFG_Night_Lights, CFG_Design_Wall, CFG_Oil_Heaters | options |

## Preview

`preview-harness.js` opens the configurator in headless Chromium and runs a script such as
`preview-rooms.js` (screenshots of every room preset). It expects three.js in a local
`node_modules` (see the file header).
