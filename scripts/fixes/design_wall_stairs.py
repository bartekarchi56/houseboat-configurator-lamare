"""Design wall (white lamels) up to the casing of the roof stairs, no bare patch beside it.
  Modern 16, one and two bedrooms: the short lamels under the casing follow its slope.
  Modern 15, two bedrooms: the panel goes on behind the whole second bed.
Run on unpacked files (scripts/meshopt.mjs unpack), then pack them again:
  python3 scripts/fixes/design_wall_stairs.py <15|16> layout.gltf.json ...     (needs numpy)
"""
import base64, json, sys
import numpy as np
CT = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}

def box(a, b):
    """24 corners with flat normals, texture as metres, and 12 triangles"""
    P, N, I = [], [], []
    for ax in range(3):
        for s in (0, 1):
            u, v = (ax + 1) % 3, (ax + 2) % 3; k = len(P)
            for du, dv in ((0, 0), (1, 0), (1, 1), (0, 1)):
                p = [0, 0, 0]; p[ax] = (a, b)[s][ax]; p[u] = (a, b)[du][u]; p[v] = (a, b)[dv][v]
                n = [0, 0, 0]; n[ax] = 1 if s else -1; P.append(p); N.append(n)
            I += [[k, k + 1, k + 2], [k, k + 2, k + 3]] if s else [[k, k + 2, k + 1], [k, k + 3, k + 2]]
    P = np.array(P, float); return P, np.array(N, float), np.stack([P[:, 0] + P[:, 2], 1 - P[:, 1]], 1), np.array(I)

for f in sys.argv[2:]:
    g = json.load(open(f)); B = [bytearray(base64.b64decode(b['uri'].split(',', 1)[1])) for b in g['buffers']]
    pr = g['meshes'][next(n for n in g['nodes'] if n.get('name', '').startswith('CFG_Design_Wall__'))['mesh']]['primitives'][0]
    ids = {**pr['attributes'], 'I': pr['indices']}
    def read(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = NC[a['type']]; d = np.dtype(CT[a['componentType']])
        return np.ndarray((a['count'], n), d, bytes(B[v['buffer']]), v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride') or n * d.itemsize, d.itemsize)).copy()
    D = {k: read(i) for k, i in ids.items()}; P, N = D['POSITION'], D['NORMAL']
    if sys.argv[1] == '16':
        top = abs(P[:, 1] - 1.22) < .003; assert top.sum() == 15 * 12, top.sum()
        P[top, 1] = np.clip(1.23 + (160.01 - P[top, 0]) * 1.42, 1.34, 2.396)          # 1 cm into the casing
        up = top & (N[:, 1] > .9) & (P[:, 0] < 159.93); N[up] = np.array([1.42, 1, 0]) / np.hypot(1.42, 1)
    else:
        X = [box((159.067, 0, -19.24), (159.07, 1.15, -18.61))] + [box((159.046, 0, z), (159.068, 1.15, z + .04)) for z in np.arange(-18.66, -19.21, -.06)]
        for p, n, t, i in X:
            D['I'] = np.concatenate([D['I'], (i.reshape(-1, 1) + len(D['POSITION'])).astype(D['I'].dtype)])
            for k, v in (('POSITION', p), ('NORMAL', n), ('TEXCOORD_0', t)): D[k] = np.concatenate([D[k], v.astype('f4')])
    for k, i in ids.items():
        a = g['accessors'][i]; old = a['bufferView']; b = B[0]; b += bytes(-len(b) % 4); raw = D[k].tobytes()
        assert sum(x.get('bufferView') == old for x in g['accessors']) == 1
        a['count'] = len(D[k]); a['byteOffset'] = 0; v = g['bufferViews'][old]; v.pop('byteStride', None); v.update(buffer=0, byteOffset=len(b), byteLength=len(raw)); b += raw
        if 'min' in a: a['min'], a['max'] = D[k].min(0).tolist(), D[k].max(0).tolist()
    # the old bytes go: every view is written again, one after the other
    out = bytearray()
    for v in g['bufferViews']:
        raw = B[v['buffer']][v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]; out += bytes(-len(out) % 4); v.update(buffer=0, byteOffset=len(out)); out += raw
    g['buffers'] = [{'byteLength': len(out), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(out).decode()}]
    json.dump(g, open(f, 'w'), separators=(',', ':'), ensure_ascii=False); print(f, len(D['POSITION']), 'corners')
