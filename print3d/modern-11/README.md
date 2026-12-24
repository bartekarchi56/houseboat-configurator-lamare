# Modern 11 ProLine, 1:16 print kit (few parts)

`La-Mare-Modern-11-1-16.zip` is the finished kit in Polish (STL parts, 3MF plates, PDF guide, parts list): 39 different parts, 49 pieces. The house (floor, outer walls, room walls, built-in furniture) is one print, `Dom`, printed floor down in white; its outside is painted anthracite afterwards. The lintels of the four wide openings are part of the roof. The earlier two-colour version (separate wall ring and interior) is commit a9dae13. Without window panes, LA MARE logo and pendant lamps (at the client's request). Both kits are set for one 0.6 mm nozzle; `noz.py` in the parent folder lists walls and slots too narrow for it.

To rebuild: put these files (with their own `pos.bin`, `idx.bin`, `items.json`, the Modern 11 meshes, and `floats.npz`, the longer floats from `scripts/models/build_floats.py`, which `src.py` uses in place of the old ones) next to `lib.py`, `src.py`, `comps.py` from the parent folder, then
1. `dumpk.py` (builds the parts from `kit11.py` and `kit11b.py`), `export.py` (plates, STL, viewer data), `mkview.py` (viewer page, made from the Modern 15 viewer).
2. Checks: `check.py` (overhangs, thin walls), `inter.py` (clashes), `asm.py` (every group moved along its way in), `wt.py` and `tight.py` (written files), `ui.js` (viewer on phone and desktop).
3. `render.js` with `pl.py` for pictures, `guide.py` and `pdf.js` for the guide.

Paths in the scripts point to `/home/user/tools`.

## Print simulation

`sim/` slices every plate with PrusaSlicer 2.7 (`base.ini`: 0.6 mm nozzle, 0.2 mm layers, no supports; `one.sh` per plate) and reads the G-code: `air2.py` lists extrusions with nothing under them, `wyspy.py` looks for pieces that start in mid-air (none on the 14 plates), `film.py` draws the layer video. `czasy.json` holds hours and grams per plate for the guide. The scripts expect the kit in `../p11`. Nothing has been printed yet.
