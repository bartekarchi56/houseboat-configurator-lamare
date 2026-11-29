# Interior builder

The interior furniture and details are modelled in code with Blender, so every piece can be
moved, resized or restyled and rebuilt in a minute. The Archicad model (`models/<model>.gltf.json`)
is never edited: the furniture goes into its own file, `models/<model>-interior.gltf.json`,
listed under `parts` in the model config and merged in when the page loads.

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
| CFG_Handle_Gola / _Bar / _Knob | kitchen handle styles |
| CFG_Curtains_Bow / _Side, CFG_Plisse, CFG_TV, CFG_Microwave | options |
| CFG_Porthole, CFG_Night_Lights, CFG_Design_Wall, CFG_Oil_Heaters | options |

## Preview

`preview-harness.js` opens the configurator in headless Chromium and runs a script such as
`preview-rooms.js` (screenshots of every room preset). It expects three.js in a local
`node_modules` (see the file header).
