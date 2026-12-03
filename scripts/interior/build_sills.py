"""Black sill planks under the doors and full-height windows: the floor slab runs out to the
outer wall line, so in front of a frame set back in the wall the floor boards showed outside.
Spans come from find_sills.py (data/m<N>_sills.json: edge line, run lo..hi, inward normal n,
depth from the slab edge to just under the frame).

Run:  bvenv/bin/python build_sills.py -- <m10|m11|m15> <out.gltf>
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
export(OUT)
