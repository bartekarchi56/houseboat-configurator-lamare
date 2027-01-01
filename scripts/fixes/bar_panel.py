"""Modern 12, two bedrooms: the wall panel behind the kitchen bar stood in front of the end of the window.
It becomes three pieces round the window opening. usage: python3 scripts/fixes/bar_panel.py <unpacked modern-proline-12-layout-two-later.gltf.json>"""
import json, sys, base64, struct
WIN_X, WIN_Z = 87.760, (1.020, 1.460)           # where the opening starts (it runs on behind the kitchen), its sill and its top
g = json.load(open(sys.argv[1])); head, b = g['buffers'][0]['uri'].split(',', 1); buf = bytearray(base64.b64decode(b))
mesh = g['meshes'][next(n['mesh'] for n in g['nodes'] if n.get('name') == 'CFG_Bar__Bar_KWall')]; p, = mesh['primitives']; A = p['attributes']
def read(k, fmt): a = g['accessors'][k]; o = g['bufferViews'][a['bufferView']].get('byteOffset', 0) + a.get('byteOffset', 0); z = struct.calcsize(fmt); return [struct.unpack_from(fmt, buf, o + i * z) for i in range(a['count'])]
P, N, T, I = read(A['POSITION'], '<3f'), read(A['NORMAL'], '<3f'), read(A['TEXCOORD_0'], '<2f'), [i for i, in read(p['indices'], '<H')]
assert len(P) == 24, 'cut already'
lo, hi = [min(q[c] for q in P) for c in range(3)], [max(q[c] for q in P) for c in range(3)]
def uv(q, n):            # the picture on a face stays where it was: between the four corners of the same face
    face = [i for i in range(24) if sum(a * b for a, b in zip(N[i], n)) > .9]; out = [0, 0]
    w = [1.0] * len(face)
    for j, i in enumerate(face):
        for c in range(3):
            if abs(n[c]) < .5: s = (q[c] - lo[c]) / (hi[c] - lo[c]); w[j] *= s if abs(P[i][c] - hi[c]) < 1e-4 else 1 - s
    for j, i in enumerate(face): out = [out[c] + w[j] * T[i][c] for c in range(2)]
    return out
Q, M, U, J = [], [], [], []
for (x0, x1), (z0, z1) in (((lo[0], WIN_X), (lo[1], hi[1])), ((WIN_X, hi[0]), (lo[1], WIN_Z[0])), ((WIN_X, hi[0]), (WIN_Z[1], hi[1]))):
    J += [i + len(Q) for i in I]
    for q, n in zip(P, N):
        r = (x1 if abs(q[0] - hi[0]) < 1e-4 else x0, z1 if abs(q[1] - hi[1]) < 1e-4 else z0, q[2]); Q.append(r); M.append(n); U.append(uv(r, n))
def put(k, fmt, rows):
    while len(buf) % 4: buf.append(0)
    o = len(buf)
    for r in rows: buf.extend(struct.pack(fmt, *r))
    a = g['accessors'][k]; v = g['bufferViews'][a['bufferView']]; assert sum(c['bufferView'] == a['bufferView'] for c in g['accessors']) == 1
    v['byteOffset'], v['byteLength'] = o, len(buf) - o; a['count'] = len(rows); a.pop('byteOffset', None)
put(A['POSITION'], '<3f', Q); put(A['NORMAL'], '<3f', M); put(A['TEXCOORD_0'], '<2f', U); put(p['indices'], '<H', [(i,) for i in J])
a = g['accessors'][A['POSITION']]; a['min'], a['max'] = [min(q[c] for q in Q) for c in range(3)], [max(q[c] for q in Q) for c in range(3)]
g['buffers'][0].update(uri=head + ',' + base64.b64encode(bytes(buf)).decode(), byteLength=len(buf))
json.dump(g, open(sys.argv[1], 'w'), separators=(',', ':'), ensure_ascii=False); print('panel in', len(Q) // 24, 'pieces')
