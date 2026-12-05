"""Roof openings: flat steel sheet in the frame colour as standard, slats as the option.

The CAD export has roof slats above the bow and aft terraces in the shared node '020-M Kształty'.
The order form sells "Lamele dachowe nad tarasem dziobowym" (electric watertight slats above the
bow terrace), so:
  • bow: the slats move to their own node CFG_Roof_Slats_Bow (shown by that option) and
    CFG_Roof_Sheet_Bow takes their place as standard (the option hides it);
  • aft: the slats are dropped and EXT_Roof_Sheet_Aft closes the opening for good;
  • Modern 15's slat patch in CFG_Roof_Closed (aft) is replaced by EXT_Roof_SheetPatch.
The sheet is one 3 cm plate per slat footprint, top flush with the slats, material MAT_Frame,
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

def sheet_mesh(name, fps, uv1):
    """Boxes in node-local coordinates (x, -y, -z of CAD): local z = -ztop is the top."""
    P, N, UV, I = [], [], [], []
    for x0, x1, y0, y1, zt, *_ in fps:
        lo, hi = zt, zt + 0.03            # local z grows downwards: zt is the top face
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

# 1. slats of the shared roof node → CFG_Roof_Slats_Bow / _Aft, each with its sheet
host = next(i for i, n in enumerate(g['nodes']) if n.get('name') == '020-M Kształty')
mesh = g['meshes'][g['nodes'][host]['mesh']]
slats = [p for p in mesh['primitives'] if is_slat(p)]
assert len(slats) == 1, len(slats)
mesh['primitives'] = [p for p in mesh['primitives'] if not is_slat(p)]
fps, uv1 = footprints(slats[0])
rot = g['nodes'][host]['rotation']
mid = (fps[0][0] + fps[-1][1]) / 2           # bow opening at low x, aft opening at high x
for end, part in (('Bow', [f for f in fps if f[0] < mid]), ('Aft', [f for f in fps if f[0] >= mid])):
    if end == 'Bow':
        pr = dict(slats[0]); pr['indices'] = add_acc([(i,) for f in part for i in f[5]], 'SCALAR', 5125, 34963)
        g['meshes'].append({'name': 'Roof slats Bow', 'primitives': [pr]})
        g['nodes'].append({'name': 'CFG_Roof_Slats_Bow', 'mesh': len(g['meshes']) - 1, 'rotation': rot})
        g['scenes'][0]['nodes'].append(len(g['nodes']) - 1)
    name = 'CFG_Roof_Sheet_Bow' if end == 'Bow' else 'EXT_Roof_Sheet_Aft'
    g['nodes'].append({'name': name, 'mesh': sheet_mesh(f'Roof sheet {end}', part, uv1), 'rotation': rot})
    g['scenes'][0]['nodes'].append(len(g['nodes']) - 1)
    print(end, 'plates', len(part), f'x {part[0][0]:.2f}..{part[-1][1]:.2f}')

# 2. Modern 15: the slat patch of the closed roof
for i, n in enumerate(g['nodes']):
    if n.get('name') == 'SlatPatch':
        assert 'rotation' not in n
        pfps, _ = footprints(g['meshes'][n['mesh']]['primitives'][0], yup=True)
        parent = next(p for p in g['nodes'] if i in p.get('children', []))
        parent['children'].remove(i)
        g['nodes'].append({'name': 'EXT_Roof_SheetPatch', 'mesh': sheet_mesh('Roof sheet patch', pfps, None), 'rotation': rot})
        parent['children'].append(len(g['nodes']) - 1)
        print('patch plates', len(pfps))

while len(new) % 4: new.append(0)
g['buffers'].append({'byteLength': len(new), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(new)).decode()})
json.dump(g, open(path, 'w'), separators=(',', ':'))
