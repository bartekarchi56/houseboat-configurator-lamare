# Modern 15 ProLine, 1:16 print kit

`La-Mare-Modern-15-print-kit.zip` is the finished kit (STL parts, 3MF plates, guide, parts list, DXF of the panes).

To rebuild it (Python with manifold3d, trimesh, shapely, numpy, pillow; Node with Playwright and three):
1. `dumpk.py` builds all parts from `kit.py`, `kit2.py`, `kit3.py` (sizes come from `pos.bin`, `idx.bin`, `items.json`, the meshes of the configurator model; the longer floats come from `floats.npz`, made by `scripts/models/build_floats.py`).
2. `check.py` (size, overhangs, thin walls) and `inter.py` (clashes and loose parts in the assembled model).
3. `export.py` writes STL, 3MF and DXF into `kit_out/` and the data of the viewer into `view/`. `wt.py` and `tight.py` check the written files.
4. `render.js` makes the pictures, `guide.py` and `pdf.js` the guide.

The viewer also needs `three.module.min.js` and `OrbitControls.js` (three 0.160) in `view/lib/`. Paths in the scripts point to `/home/user/tools`.
