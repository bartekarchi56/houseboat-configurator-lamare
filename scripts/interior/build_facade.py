"""Elevation design element for Modern 10 / 12 / 14 / 15 / 16: white cut panel (pattern taken from the Modern 11 model), one piece per
side from the stern to the front windows, over the smaller windows; and grass wall, fitted to the solid parts of the side walls.
To put a new cut panel into packed models: scripts/fixes/one_panel.py

Run:  bvenv/bin/python build_facade.py -- <m10|m15|m16|m10_1|m15_1|m15_2|m16_1> <modern-proline-11.gltf.json> <out.gltf>
"""
import sys, os, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from interior_lib import *

MODEL, SRC, OUT = sys.argv[-3:]
L = {
  # side: (wall y, outward sign), cut-panel runs [(x0, x1, holes)], grass runs [(x0, x1)]
  'm10': {'S': (14.61, -1, [(86.76, 89.93, [(87.65, 88.85, 0.90, 1.35)])], [(86.76, 87.62), (88.88, 89.93)]),
          'N': (18.26, +1, [(86.76, 89.93, [])], [(86.76, 89.93), (90.44, 91.59)])},
  # Modern 15 in the size of the order form (after narrow.py): side walls at 15.00 and 19.52, the solid runs of the open plan
  'm15': {'S': (15.00, -1, [(152.42, 159.29, [(153.39, 154.58, 0.92, 1.38), (156.95, 158.14, 0.92, 1.38)])],
                [(152.42, 153.36), (154.61, 156.92), (158.17, 159.29)]),
          'N': (19.52, +1, [(152.42, 153.54, []), (155.15, 156.41, []), (157.86, 159.29, [])],
                [(152.42, 153.54), (155.15, 156.41), (156.83, 157.40), (157.86, 159.29)])},
  # Modern 16: the solid wall between the living-room windows and the small kitchen window, and aft of it
  'm16': {'S': (15.00, -1, [(153.70, 156.86, []), (157.26, 160.18, [])], [(153.70, 156.86), (157.26, 160.18)]),
          'N': (19.52, +1, [(153.70, 157.08, []), (157.48, 160.18, [])], [(153.70, 157.08), (157.48, 160.18)])},
}
Z0, Z1 = 0.04, 2.29
if '_' in MODEL:      # an order-form plan, e.g. m15_2: windows from layout_windows.py
    from layout_windows import solid_runs, SHELL
    q = SHELL[MODEL[:3]]; r = solid_runs(MODEL)
    L = {k: ({'S': q['OS'] - .003, 'N': q['ON'] + .003}[k], {'S': -1, 'N': 1}[k], [(a, b, h) for a, b, h in r[k] if b - a > .6], r[k]) for k in 'SN'}
else: L = {k: (*v[:3], [(a, b, []) for a, b in v[3]]) for k, v in L[MODEL].items()}

# The cut panel is one piece (as on Modern 9 and 11): from where the front windows end to the stern, across the other windows
FRONT = {'m10': 86.76, 'm15': 150.65, 'm16': 153.70}
L = {k: (wy, out, [(FRONT[MODEL] if MODEL in FRONT else min(c[0] for c in grass), {'m10': 91.59}.get(MODEL, max(c[1] for c in grass)), [])], grass)
     for k, (wy, out, cuts, grass) in L.items()}

# ---- source pattern: DesignPanelA of Modern 11 (south wall, outer face at y≈14.59, x 86.00–91.59)
tmp = os.path.join(os.path.dirname(os.path.abspath(SRC)), f'.__src{os.getpid()}.gltf'); shutil.copy(SRC, tmp)
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=tmp); os.remove(tmp)
new = [o for o in bpy.data.objects if o not in before]
src = next(o for o in new if o.name.startswith('DesignPanelA'))
bm_src = bmesh.new(); bm_src.from_mesh(src.data); bm_src.transform(src.matrix_world)
# keep only the white faces (the oak faces sit inside the wall)
white_idx = [i for i, m in enumerate(src.data.materials) if 'Biel' in m.name]
bmesh.ops.delete(bm_src, geom=[f for f in bm_src.faces if f.material_index not in white_idx], context='FACES')
xs = [v.co.x for v in bm_src.verts]; SX0, SX1 = min(xs), max(xs); SL = SX1 - SX0
ys = [v.co.y for v in bm_src.verts]; SYOUT = min(ys)
# the two ends made exactly upright and open, so that copies side by side join into one sheet without a line
for v in bm_src.verts:
    for X in (SX0, SX1):
        if abs(v.co.x - X) < .004: v.co.x = X
bmesh.ops.delete(bm_src, geom=[f for f in bm_src.faces if any(all(abs(v.co.x - X) < 1e-5 for v in f.verts) for X in (SX0, SX1))], context='FACES')
print('source', round(SX0, 3), round(SX1, 3), 'outer y', round(SYOUT, 3))
for o in new: bpy.data.objects.remove(o, do_unlink=True)

WHITE = mat('INT_Design_Panel', '#f1f0ec', 0.45)
GRASS = mat('MAT_Grass_Panel', '#5f8f2f', 1.0)

def cut_panel(name, wall_y, out, x0, x1, holes):
    bm = bmesh.new()
    k, x = 0, x0
    while x < x1:
        part = bm_src.copy()
        M_ = Matrix.Translation((x - SX0, 0, 0))
        if k % 2:      # mirror every other copy so the pattern runs on across the joint
            M_ = Matrix.Translation((x + SL, 0, 0)) @ Matrix.Scale(-1, 4, (1, 0, 0)) @ Matrix.Translation((-SX0, 0, 0))
        part.transform(M_)
        if k % 2: bmesh.ops.reverse_faces(part, faces=part.faces)
        me = bpy.data.meshes.new('tmp'); part.to_mesh(me); part.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
        x += SL; k += 1
    bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if any(abs(v.co.x - x0 - SL * i) < 1e-3 for i in range(1, k))], dist=5e-4)
    # trim to [x0, x1]
    g = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=g, plane_co=(x0, 0, 0), plane_no=(1, 0, 0), clear_inner=True)
    g = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=g, plane_co=(x1, 0, 0), plane_no=(1, 0, 0), clear_outer=True)
    # move from the Modern 11 south wall to this wall (mirror for the north side)
    if out < 0: bm.transform(Matrix.Translation((0, wall_y - 0.02 - SYOUT, 0)))
    else:
        bm.transform(Matrix.Translation((0, wall_y + 0.02, 0)) @ Matrix.Scale(-1, 4, (0, 1, 0)) @ Matrix.Translation((0, -SYOUT, 0)))
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    o = finish(bm, name, WHITE, 'CFG_Panel_White', smooth=False)
    yo, yi = (wall_y - 0.025, wall_y + 0.02) if out < 0 else (wall_y - 0.02, wall_y + 0.025)
    ya, yb = (wall_y - 0.024, wall_y) if out < 0 else (wall_y, wall_y + 0.024)   # outside the wall face
    for i, (hx0, hx1, hz0, hz1) in enumerate(holes):
        # plane cuts, then drop what lies in the opening (a boolean sometimes fills the hole: the pattern is an open mesh)
        a, b, c, d = hx0 - .03, hx1 + .03, hz0 - .03, hz1 + .03; bm = bmesh.new(); bm.from_mesh(o.data)
        for co, no in (((a, 0, 0), (1, 0, 0)), ((b, 0, 0), (1, 0, 0)), ((0, 0, c), (0, 0, 1)), ((0, 0, d), (0, 0, 1))):
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no)
        inside = lambda f: (lambda m: a < m.x < b and c < m.z < d)(f.calc_center_median())
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if inside(f)], context='FACES'); bm.to_mesh(o.data); bm.free()
        # thin frame round the window opening
        F = 0.03
        box(f'{name}_HoleT{i}', (hx0 - F, ya, hz1), (hx1 + F, yb, hz1 + F), WHITE, 'CFG_Panel_White', bevel=0.004)
        box(f'{name}_HoleB{i}', (hx0 - F, ya, hz0 - F), (hx1 + F, yb, hz0), WHITE, 'CFG_Panel_White', bevel=0.004)
        box(f'{name}_HoleL{i}', (hx0 - F, ya, hz0), (hx0, yb, hz1), WHITE, 'CFG_Panel_White', bevel=0.004)
        box(f'{name}_HoleR{i}', (hx1, ya, hz0), (hx1 + F, yb, hz1), WHITE, 'CFG_Panel_White', bevel=0.004)
    # end posts close the trimmed pattern
    for j, xe in enumerate((x0, x1 - 0.04)):
        box(f'{name}_End{j}', (xe, ya, Z0), (xe + 0.04, yb, Z1), WHITE, 'CFG_Panel_White', bevel=0.004)

for side, (wy, out, cuts, grass) in L.items():
    for i, (x0, x1, holes) in enumerate(cuts):
        cut_panel(f'Cut_{side}{i}', wy, out, x0, x1, holes)
    for i, (x0, x1, holes) in enumerate(grass):
        y0, y1 = (wy - 0.025, wy) if out < 0 else (wy, wy + 0.025); x = x0
        for j, (a, b, za, zb) in enumerate(holes):
            box(f'Grass_{side}{i}l{j}', (x, y0, Z0), (a - .02, y1, Z1), GRASS, 'CFG_Panel_Grass', bevel=0.006); x = b + .02
            box(f'Grass_{side}{i}u{j}', (a - .02, y0, Z0), (b + .02, y1, za - .03), GRASS, 'CFG_Panel_Grass', bevel=0.006)
            box(f'Grass_{side}{i}o{j}', (a - .02, y0, zb + .02), (b + .02, y1, Z1), GRASS, 'CFG_Panel_Grass', bevel=0.006)
        box(f'Grass_{side}{i}', (x, y0, Z0), (x1, y1, Z1), GRASS, 'CFG_Panel_Grass', bevel=0.006)

if 'TMP' in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects['TMP'], do_unlink=True)
export(OUT)
