"""Roof openings: flat steel sheet in the frame colour as standard, slats as the option.

The CAD export has roof slats above the bow and aft terraces in the shared node '020-M Kształty'.
The order form sells "Lamele dachowe nad tarasem dziobowym" (electric watertight slats above the
bow terrace), so:
  • bow: the slats move to their own node CFG_Roof_Slats_Bow (shown by that option) and
    CFG_Roof_Sheet_Bow takes their place as standard (the option hides it);
  • aft: the slats are dropped and EXT_Roof_Sheet_Aft closes the opening for good;
  • Modern 15's slat patch in CFG_Roof_Closed (aft) is replaced by EXT_Roof_SheetPatch.
The sheet is one 6 cm plate per opening, tucked under the beams, material MAT_Frame,
so it follows the frame colour.

Run once per model:  python3 roof_sheet.py models/modern-proline-10.gltf.json
then merge_buffers.py on the same file (the page loads a single embedded buffer).
"""
import json, sys, base64, struct, collections

CT = {5126: ('f', 4), 5125: ('I', 4), 5123: ('H', 2), 5121: ('B', 1)}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
path = sys.argv[1]
g = json.load(open(path))
bufs = [base64.b64decode(b['uri'].split(',', 1)[1]) for b in g['buffers']]
assert not any(n.get('name', '').startswith('CFG_Roof_Slats') for n in g['nodes']), 'already done'

def acc(i):
    a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]
    f, sz = CT[a['componentType']]; n = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); st = bv.get('byteStride', sz * n)
    return [struct.unpack_from('<' + f * n, bufs[bv['buffer']], off + k * st) for k in range(a['count'])]

FRAME = next(i for i, m in enumerate(g['materials']) if m.get('name') == 'MAT_Frame')
is_slat = lambda pr: 'Perforowany' in g['materials'][pr.get('material', 0)].get('name', '')

def footprints(pr, yup=False):
    """Slat bars (connected pieces): (x0, x1, y0, y1, ztop) in the roof node's local coordinates
    (x, -y, -z of CAD). yup: the mesh is already in glTF space (x, z, -y), as the M15 patch."""
    P = acc(pr['attributes']['POSITION'])
    if yup: P = [(x, z, -y) for x, y, z in P]
    I = [i[0] for i in acc(pr['indices'])]
    T = [I[k:k + 3] for k in range(0, len(I), 3)]
    par = list(range(len(T)))
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    seen = {}
    for t, tri in enumerate(T):
        for i in tri:
            k = tuple(round(c, 4) for c in P[i])
            if k in seen: par[f(t)] = f(seen[k])
            else: seen[k] = t
    comps = collections.defaultdict(list)
    for t in range(len(T)): comps[f(t)].append(t)
    out = []
    for c in comps.values():
        vs = [P[i] for t in c for i in T[t]]
        out.append([min(v[0] for v in vs), max(v[0] for v in vs), min(v[1] for v in vs), max(v[1] for v in vs), min(v[2] for v in vs),
                    [i for t in c for i in T[t]]])
    out.sort()
    # Bars overlap (they are tilted): each plate runs from its bar to the next bar of the same opening
    for a, b in zip(out, out[1:]):
        if b[0] - a[0] < 0.3: a[1] = b[0]
    return out, bright_uv1(pr)

def bright_uv1(pr):
    """The model's baked AO (uv1, <model>_ao.jpg): the plates take one unshaded texel, the
    brightest the slats use (the slat texels under the frame are dark)."""
    if 'TEXCOORD_1' not in pr['attributes']: return None
    from PIL import Image
    ao = Image.open(path.replace('.gltf.json', '_ao.jpg')).convert('L'); w, h = ao.size
    uvs = acc(pr['attributes']['TEXCOORD_1'])
    return max(uvs, key=lambda u: ao.getpixel((min(w - 1, int(u[0] * w)), min(h - 1, int(u[1] * h)))))

new = bytearray()
def add_view(data, target):
    while len(new) % 4: new.append(0)
    off = len(new); new.extend(data)
    g['bufferViews'].append({'buffer': len(g['buffers']), 'byteOffset': off, 'byteLength': len(data), 'target': target})
    return len(g['bufferViews']) - 1
def add_acc(vals, typ, ctype=5126, target=34962):
    n = NC[typ]; f = CT[ctype][0]
    view = add_view(b''.join(struct.pack('<' + f * n, *v) for v in vals), target)
    a = {'bufferView': view, 'componentType': ctype, 'count': len(vals), 'type': typ}
    if typ == 'VEC3': a['min'] = [min(v[j] for v in vals) for j in range(3)]; a['max'] = [max(v[j] for v in vals) for j in range(3)]
    g['accessors'].append(a); return len(g['accessors']) - 1

SHEET_TOP, SHEET_T, TUCK = 2.515, 0.06, 0.05    # CAD z of the top (beams end at 2.533), thickness, overlap under the beams

def sheet_mesh(name, fps, uv1):
    """Solid plates (x0, x1, y0, y1) filling a roof opening. Node-local coordinates
    (x, -y, -z of CAD): local z = -SHEET_TOP is the top face."""
    P, N, UV, I = [], [], [], []
    for x0, x1, y0, y1, *_ in fps:
        lo, hi = -SHEET_TOP, -SHEET_TOP + SHEET_T   # local z grows downwards
        c = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (lo, hi)]
        faces = [((0, 2, 6, 4), (0, 0, -1)), ((1, 5, 7, 3), (0, 0, 1)), ((0, 1, 3, 2), (-1, 0, 0)),
                 ((4, 6, 7, 5), (1, 0, 0)), ((0, 4, 5, 1), (0, -1, 0)), ((2, 3, 7, 6), (0, 1, 0))]
        for q, n in faces:
            b = len(P)
            for k in q: P.append(c[k]); N.append(n); UV.append((c[k][0], c[k][1]))
            I += [b, b + 1, b + 2, b, b + 2, b + 3]
    attrs = {'POSITION': add_acc(P, 'VEC3'), 'NORMAL': add_acc(N, 'VEC3'), 'TEXCOORD_0': add_acc(UV, 'VEC2')}
    if uv1: attrs['TEXCOORD_1'] = add_acc([uv1] * len(P), 'VEC2')
    ind = add_acc([(i,) for i in I], 'SCALAR', 5125, 34963)
    g['meshes'].append({'name': name, 'primitives': [{'attributes': attrs, 'indices': ind, 'material': FRAME}]})
    return len(g['meshes']) - 1

# 1. slats of the shared roof node → CFG_Roof_Slats_Bow (the option); bow slats of the aft are dropped
host = next(i for i, n in enumerate(g['nodes']) if n.get('name') == '020-M Kształty')
mesh = g['meshes'][g['nodes'][host]['mesh']]
slats = [p for p in mesh['primitives'] if is_slat(p)]
assert len(slats) == 1, len(slats)
mesh['primitives'] = [p for p in mesh['primitives'] if not is_slat(p)]
fps, uv1 = footprints(slats[0])
rot = g['nodes'][host]['rotation']
mid = (fps[0][0] + fps[-1][1]) / 2           # bow opening at low x, aft opening at high x
bow = [f for f in fps if f[0] < mid]
pr = dict(slats[0]); pr['indices'] = add_acc([(i,) for f in bow for i in f[5]], 'SCALAR', 5125, 34963)
g['meshes'].append({'name': 'Roof slats Bow', 'primitives': [pr]})
g['nodes'].append({'name': 'CFG_Roof_Slats_Bow', 'mesh': len(g['meshes']) - 1, 'rotation': rot})
g['scenes'][0]['nodes'].append(len(g['nodes']) - 1)

# 2. every hole left in the roof frame gets a sheet: rasterise the roof seen from above
#    (all geometry with its top at roof level, slats excluded), flood the outside in, and what
#    stays open is enclosed by the frame. Each hole: one plate per run of cells, grown by TUCK
#    under the beams. The bow slat opening's plate is CFG_Roof_Sheet_Bow (the option hides it).
CELL = 0.02
par = {c: i for i, n in enumerate(g['nodes']) for c in n.get('children', [])}
def qrot(q, v):
    x, y, z, w = q; vx, vy, vz = v
    tx, ty, tz = 2 * (y * vz - z * vy), 2 * (z * vx - x * vz), 2 * (x * vy - y * vx)
    return (vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx))
def cad_points(ni, P):
    """Node points → glTF space (rotation, translation, then the parents') → CAD (x, y, z)."""
    chain, k = [], ni
    while k is not None: chain.append(g['nodes'][k]); k = par.get(k)
    out = []
    for p in P:
        for n in chain:
            assert 'matrix' not in n and 'scale' not in n
            if 'rotation' in n: p = qrot(n['rotation'], p)
            if 'translation' in n: p = tuple(a + b for a, b in zip(p, n['translation']))
        out.append((p[0], -p[2], p[1]))
    return out
tris = []
for ni, n in enumerate(g['nodes']):
    if 'mesh' not in n: continue
    for pr in g['meshes'][n['mesh']]['primitives']:
        if is_slat(pr) and n.get('name') != 'SlatPatch': continue
        P = cad_points(ni, acc(pr['attributes']['POSITION']))
        if max(p[2] for p in P) < 2.38: continue
        I = [i[0] for i in acc(pr['indices'])]
        for k in range(0, len(I), 3):
            t = [P[i] for i in I[k:k + 3]]
            if min(q[2] for q in t) > 2.38: tris.append(t)
X0 = min(f[0] for f in fps) - 3; X1 = max(f[1] for f in fps) + 3
# footprints are node-local (y = -CAD y)
Y0, Y1 = -max(f[3] for f in fps) - 1, -min(f[2] for f in fps) + 1
W, H = int((X1 - X0) / CELL) + 1, int((Y1 - Y0) / CELL) + 1
cover = bytearray(W * H)
def edge(a, b, px, py): return (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])
for t in tris:
    xs = [q[0] for q in t]; ys = [q[1] for q in t]
    i0, i1 = max(0, int((min(xs) - X0) / CELL)), min(W - 1, int((max(xs) - X0) / CELL) + 1)
    j0, j1 = max(0, int((min(ys) - Y0) / CELL)), min(H - 1, int((max(ys) - Y0) / CELL) + 1)
    area = edge(t[0], t[1], t[2][0], t[2][1])
    if abs(area) < 1e-9: continue                       # vertical faces cover nothing seen from above
    for i in range(i0, i1 + 1):
        px = X0 + (i + 0.5) * CELL
        for j in range(j0, j1 + 1):
            py = Y0 + (j + 0.5) * CELL
            e = [edge(t[k], t[(k + 1) % 3], px, py) for k in range(3)]
            if all(v >= 0 for v in e) or all(v <= 0 for v in e): cover[j * W + i] = 1
# flood the outside
seen = bytearray(W * H); stack = [0]; seen[0] = 1
while stack:
    c = stack.pop(); i, j = c % W, c // W
    for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        a, b = i + di, j + dj
        if 0 <= a < W and 0 <= b < H and not seen[b * W + a] and not cover[b * W + a]:
            seen[b * W + a] = 1; stack.append(b * W + a)
holes = []
for c in range(W * H):
    if cover[c] or seen[c]: continue
    comp, stack = [], [c]; seen[c] = 1
    while stack:
        d = stack.pop(); comp.append(d); i, j = d % W, d // W
        for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            a, b = i + di, j + dj
            if 0 <= a < W and 0 <= b < H and not seen[b * W + a] and not cover[b * W + a]:
                seen[b * W + a] = 1; stack.append(b * W + a)
    if len(comp) * CELL * CELL > 0.004: holes.append(comp)
patch = next((cad_points(i, acc(g['meshes'][n['mesh']]['primitives'][0]['attributes']['POSITION']))
              for i, n in enumerate(g['nodes']) if n.get('name') == 'SlatPatch'), None)
in_patch = (lambda x, y: min(q[0] for q in patch) - .05 < x < max(q[0] for q in patch) + .05
            and min(q[1] for q in patch) - .05 < y < max(q[1] for q in patch) + .05) if patch else (lambda x, y: False)
holes = [c for c in holes if not in_patch(X0 + (c[0] % W + .5) * CELL, Y0 + (c[0] // W + .5) * CELL)]
bow_c = ((min(f[0] for f in bow) + max(f[1] for f in bow)) / 2, -(min(f[2] for f in bow) + max(f[3] for f in bow)) / 2)
T = int(round(TUCK / CELL))
for k, comp in enumerate(holes):
    cells = set(comp); grown = set()
    for d in comp:                                       # grow under the beams
        i, j = d % W, d // W
        for a in range(i - T, i + T + 1):
            for b in range(j - T, j + T + 1): grown.add((a, b))
    cols = {}
    for a, b in grown: cols.setdefault(a, []).append(b)
    boxes = []                                           # runs per column, merged across equal columns
    for a in sorted(cols):
        bs = sorted(cols[a]); runs = []; s0 = bs[0]
        for p_, q_ in zip(bs, bs[1:] + [None]):
            if q_ != p_ + 1: runs.append((s0, p_)); s0 = q_
        for r in runs:
            if boxes and boxes[-1][1] == a - 1 and (boxes[-1][2], boxes[-1][3]) == r: boxes[-1][1] = a
            else: boxes.append([a, a, r[0], r[1]])
    # node-local plates: x, y_local = -CAD y
    rects = [(X0 + a0 * CELL, X0 + (a1 + 1) * CELL, -(Y0 + (b1 + 1) * CELL), -(Y0 + b0 * CELL)) for a0, a1, b0, b1 in boxes]
    ci = (X0 + (comp[0] % W + 0.5) * CELL); isbow = any(d for d in comp if abs(X0 + (d % W + .5) * CELL - bow_c[0]) < CELL and abs(Y0 + (d // W + .5) * CELL - bow_c[1]) < CELL)
    # aft opening next to the slats, not under them: the roof-terrace stair hatch, closed only
    # without a terrace (the config shows CFG_Roof_Sheet_Hatch with "No roof terrace")
    hx = sum(X0 + (d % W + .5) * CELL for d in comp) / len(comp); hy = -sum(Y0 + (d // W + .5) * CELL for d in comp) / len(comp)
    aft = [f for f in fps if f[0] >= mid]
    hsize = min(max(X0 + (d % W) * CELL for d in comp) - min(X0 + (d % W) * CELL for d in comp),
                max(Y0 + (d // W) * CELL for d in comp) - min(Y0 + (d // W) * CELL for d in comp))
    hatch = hx > mid and hsize > 0.2 and not (min(f[2] for f in aft) < hy < max(f[3] for f in aft))
    name = 'CFG_Roof_Sheet_Bow' if isbow else 'CFG_Roof_Sheet_Hatch' if hatch else f'EXT_Roof_Sheet_{k + 1}'
    g['nodes'].append({'name': name, 'mesh': sheet_mesh(f'Roof sheet {k + 1}', rects, uv1), 'rotation': rot})
    g['scenes'][0]['nodes'].append(len(g['nodes']) - 1)
    xs = [X0 + (d % W) * CELL for d in comp]; ys = [Y0 + (d // W) * CELL for d in comp]
    print(f'{name}: hole {len(comp) * CELL * CELL:.2f} m², x {min(xs):.2f}..{max(xs):.2f} y {min(ys):.2f}..{max(ys):.2f}, {len(rects)} plates')
assert any(n.get('name') == 'CFG_Roof_Sheet_Bow' for n in g['nodes']), 'bow opening not found'

# 2. Modern 15: the slat patch of the closed roof
for i, n in enumerate(g['nodes']):
    if n.get('name') == 'SlatPatch':
        assert 'rotation' not in n
        pfps, _ = footprints(g['meshes'][n['mesh']]['primitives'][0], yup=True)
        parent = next(p for p in g['nodes'] if i in p.get('children', []))
        parent['children'].remove(i)
        r = [(min(f[0] for f in pfps) - TUCK, max(f[1] for f in pfps) + TUCK, min(f[2] for f in pfps) - TUCK, max(f[3] for f in pfps) + TUCK)]
        g['nodes'].append({'name': 'EXT_Roof_SheetPatch', 'mesh': sheet_mesh('Roof sheet patch', r, None), 'rotation': rot})
        parent['children'].append(len(g['nodes']) - 1)
        print('patch plates', len(pfps))

while len(new) % 4: new.append(0)
g['buffers'].append({'byteLength': len(new), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(new)).decode()})
json.dump(g, open(path, 'w'), separators=(',', ':'))
