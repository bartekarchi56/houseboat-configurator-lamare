"""Add a plain box (one material, metre UVs) as a new top-level node of a packed model.
Used for the stern deck infill (CFG_Deck_Infill): the outboard notch is closed on a static houseboat.

Run:  python3 add_box.py <model.gltf.json> <node name> <material name> x0 y0 z0 x1 y1 z1
Coordinates are glTF scene metres (Y up). Replaces an existing node of that name.
The file must have one embedded buffer (merge_buffers.py).
"""
import json, sys, base64, struct

DST, NAME, MAT = sys.argv[1:4]
x0, y0, z0, x1, y1, z1 = map(float, sys.argv[4:10])
d = json.load(open(DST))
assert len(d['buffers']) == 1
head, b64 = d['buffers'][0]['uri'].split(',', 1)
buf = bytearray(base64.b64decode(b64))
mat = next(i for i, m in enumerate(d['materials']) if m.get('name') == MAT)

# drop an earlier copy (its data stays in the buffer: harmless, merge_buffers compacts nothing here)
old = [i for i, n in enumerate(d['nodes']) if n.get('name') == NAME]
for i in old:
    for s in d['scenes']: s['nodes'] = [k for k in s['nodes'] if k != i]

P, N, UV, IDX = [], [], [], []
def quad(corners, n, uv):
    base = len(P)
    for c in corners: P.append(c); N.append(n); UV.append(uv(c))
    IDX.extend([base, base + 1, base + 2, base, base + 2, base + 3])
# faces wound counter-clockwise seen from outside; UVs: 1 unit per metre, axis by the face normal
# top and bottom: boards along the boat (glTF x), as on the deck around it
quad([(x0, y1, z0), (x0, y1, z1), (x1, y1, z1), (x1, y1, z0)], (0, 1, 0), lambda c: (c[0], c[2]))
quad([(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)], (0, -1, 0), lambda c: (c[0], c[2]))
quad([(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)], (0, 0, 1), lambda c: (c[0], -c[1]))
quad([(x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)], (0, 0, -1), lambda c: (c[0], -c[1]))
quad([(x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)], (1, 0, 0), lambda c: (-c[1], c[2]))
quad([(x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)], (-1, 0, 0), lambda c: (-c[1], c[2]))

def add(data, count, typ, ctype, target=None, mm=False):
    while len(buf) % 4: buf.append(0)
    off = len(buf); buf.extend(data)
    bv = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
    if target: bv['target'] = target
    d['bufferViews'].append(bv)
    a = {'bufferView': len(d['bufferViews']) - 1, 'componentType': ctype, 'count': count, 'type': typ}
    if mm:
        k = len(mm[0]); a['min'] = [min(v[i] for v in mm) for i in range(k)]; a['max'] = [max(v[i] for v in mm) for i in range(k)]
    d['accessors'].append(a); return len(d['accessors']) - 1

pa = add(b''.join(struct.pack('<3f', *p) for p in P), len(P), 'VEC3', 5126, 34962, P)
na = add(b''.join(struct.pack('<3f', *n) for n in N), len(N), 'VEC3', 5126, 34962)
ua = add(b''.join(struct.pack('<2f', *u) for u in UV), len(UV), 'VEC2', 5126, 34962)
ia = add(b''.join(struct.pack('<H', i) for i in IDX), len(IDX), 'SCALAR', 5123, 34963)
d['meshes'].append({'name': NAME, 'primitives': [{'attributes': {'POSITION': pa, 'NORMAL': na, 'TEXCOORD_0': ua}, 'indices': ia, 'material': mat}]})
d['nodes'].append({'name': NAME, 'mesh': len(d['meshes']) - 1})
d['scenes'][d.get('scene', 0)]['nodes'].append(len(d['nodes']) - 1)
d['buffers'][0]['uri'] = head + ',' + base64.b64encode(bytes(buf)).decode()
d['buffers'][0]['byteLength'] = len(buf)
json.dump(d, open(DST, 'w'), separators=(',', ':'))
print(f'{NAME}: box {x1 - x0:.3f} × {y1 - y0:.3f} × {z1 - z0:.3f} m in {DST}')
