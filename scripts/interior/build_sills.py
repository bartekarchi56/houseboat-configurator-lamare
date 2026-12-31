"""Black sill planks under the doors and full-height windows: the floor slab runs out to the
outer wall line, so in front of a frame set back in the wall the floor boards showed outside.
Spans come from find_sills.py (data/m<N>_sills.json: edge line, run lo..hi, inward normal n,
depth from the slab edge to just under the frame).

Two small parts of single boats come along here, so the big files stay as they are:
  m11  CFG_Sauna_Soffit  sauna boards on the slanted underside of the roof stairs (plan 3)
  m16  CFG_Solar_X       the two extra solar panels

Run:  bvenv/bin/python build_sills.py -- <m10|m11|m12|m15|m16> <out.gltf>
"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from interior_lib import *

MODEL, OUT = sys.argv[-2:]
spans = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', f'{MODEL}_sills.json')))
BLACK = mat('INT_Sill_Black', '#18191b', 0.55)
root = 'INT_Sills'
Z0, Z1, OUTSIDE = -0.03, 0.012, 0.012     # 12 mm proud of the floor, a little past the slab edge
for i, s in enumerate(spans):
    nx, ny = s['n']; a, b = s['lo'], s['hi']
    e0, e1 = s['line'] - OUTSIDE * (nx or ny), s['line'] + s['depth'] * (nx or ny)
    lo, hi = min(e0, e1), max(e0, e1)
    if nx == 0: box(f'Sill_{i}', (a, lo, Z0), (b, hi, Z1), BLACK, root, bevel=0.002)
    else:       box(f'Sill_{i}', (lo, a, Z0), (hi, b, Z1), BLACK, root, bevel=0.002)
if MODEL == 'm11':
    WOOD = mat('INT_Sauna_Wood', '#c99e6b', 0.6); G = 'CFG_Sauna_Soffit'
    X0, Z0S, X1, Z1S, YS, YN = 91.593, 1.203, 90.74, 2.389, 18.122, 18.846     # the slope low (stern wall) and high (ceiling), its open side, the window wall
    d = Vector((X1 - X0, 0, Z1S - Z0S)); LEN = d.length; d.normalize(); n = Vector((-d.z, 0, d.x)); n = n if n.z < 0 else -n
    P = 0.095; T = 0.014
    def solid(name, quad, off):
        bm = bmesh.new(); a = [bm.verts.new(p) for p in quad]; b = [bm.verts.new(p + off) for p in quad]
        bm.faces.new(a); bm.faces.new(b)
        for i in range(len(quad)): bm.faces.new((a[i], a[(i + 1) % len(quad)], b[(i + 1) % len(quad)], b[i]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, name, WOOD, G, smooth=False)
    k, t = 0, 0.0
    while t < LEN - 0.01:                                  # boards across the slope, 14 mm below it
        a, b = Vector((X0, YS - T, Z0S)) + d * (t + 0.001), Vector((X0, YS - T, Z0S)) + d * min(t + P - 0.001, LEN)
        w = Vector((0, YN - YS + T, 0)); solid(f'Slope{k}', [a, b, b + w, a + w], n * T); t += P; k += 1
    k, z = 0, Z0S + 0.004
    at = lambda z: X0 + (X1 - X0) * (z - Z0S) / (Z1S - Z0S)
    while z < Z1S - 0.02:                                  # and level boards on the open side, cut along the slope
        z1 = min(z + P - 0.002, Z1S); q = [(X0, z), (at(z), z), (at(z1), z1), (X0, z1)]
        solid(f'Side{k}', [Vector((x, YS, zz)) for x, zz in q], Vector((0, -T, 0))); z += P; k += 1
if MODEL == 'm16': solar_panels(148.32 + 4 * 1.15, 15.48, 19.00, 2.51, 1, [('CFG_Solar_X', 0, 0)])
export(OUT)
