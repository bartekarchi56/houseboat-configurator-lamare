"""Take out hidden joint faces between the CAD wall pieces. Where two pieces touch, each has a face there, looking at
each other; nobody can see them, but their edge ends in the plane of the cladding and shows as a fine dashed
light line on it. A face goes only when the opposite faces it touches cover it completely, in the same
node and both are wall layers. Needs shapely.  usage: python3 joint_faces.py models/x.gltf.json <node name> [--dry]   (unpacked file, then compact.py, pack)"""
import json, re, sys, base64, struct
from collections import defaultdict
from shapely.geometry import Polygon
from shapely.ops import unary_union
path, name = sys.argv[1:3]; dry = '--dry' in sys.argv
g = json.load(open(path)); assert len(g['buffers']) == 1
head, b64 = g['buffers'][0]['uri'].split(',', 1); buf = bytearray(base64.b64decode(b64))
CT = {5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}
def read(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; f, z = CT[a['componentType']]; n = {'SCALAR': 1, 'VEC3': 3}[a['type']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', n * z)
    return [struct.unpack_from('<' + f * n, buf, o + k * s) for k in range(a['count'])]
WALL = re.compile('^(MAT_Cabin_Cladding|Farba - Biel tytanowa|Beton|Tynk)')       # not doors and frames: those can be swapped
total = [0, 0]
for n in g['nodes']:
    if n.get('name') != name or 'mesh' not in n: continue
    prims = [p for p in g['meshes'][n['mesh']]['primitives'] if WALL.match(g['materials'][p['material']]['name'])]
    faces = []; keep = []                                      # (primitive, normal, distance, triangles, their corners)
    for pi, p in enumerate(prims):
        P = read(p['attributes']['POSITION']); I = [i[0] for i in read(p['indices'])]; tris = [I[t:t + 3] for t in range(0, len(I), 3)]; keep.append(set(range(len(tris)))); p['_t'] = tris
        up = {k: k for t in tris for k in t}
        def f(a):
            while up[a] != a: up[a] = up[up[a]]; a = up[a]
            return a
        for t in tris: up[f(t[1])] = f(t[0]); up[f(t[2])] = f(t[0])        # flat shaded: one index group is one flat face
        groups = defaultdict(list)
        for k, t in enumerate(tris): groups[f(t[0])].append(k)
        for ks in groups.values():
            N = [0, 0, 0]
            for k in ks:
                a, b, c = (P[i] for i in tris[k]); u = [b[j] - a[j] for j in range(3)]; v = [c[j] - a[j] for j in range(3)]
                N = [N[0] + u[1] * v[2] - u[2] * v[1], N[1] + u[2] * v[0] - u[0] * v[2], N[2] + u[0] * v[1] - u[1] * v[0]]
            l = sum(q * q for q in N) ** .5
            if l < 1e-7: continue
            N = [q / l for q in N]; T3 = [[P[i] for i in tris[k]] for k in ks]; D = [sum(x * y for x, y in zip(N, v)) for t in T3 for v in t]
            if max(D) - min(D) < 2e-4: faces.append((pi, N, sum(D) / len(D), ks, T3))      # flat ones only
    gone = 0
    def flat(T3, N):                                           # the face seen along N, as a polygon
        ax = max(range(3), key=lambda j: abs(N[j])); u, w = (ax + 1) % 3, (ax + 2) % 3
        return unary_union([q for q in (Polygon([(v[u], v[w]) for v in t]) for t in T3) if q.area > 1e-10])
    for pi, N, D, ks, T3 in faces:
        other = [flat(q[4], N) for q in faces if sum(x * y for x, y in zip(N, q[1])) < -.99999 and abs(D + q[2]) < 1e-3]
        if other and flat(T3, N).difference(unary_union(other).buffer(.0006, join_style=2)).area < 1e-7: keep[pi] -= set(ks); gone += len(ks)
    total[0] += gone; total[1] += sum(len(p['_t']) for p in prims)
    for p, ok in zip(prims, keep):
        T = p.pop('_t')
        if dry or len(ok) == len(T): continue
        while len(buf) % 4: buf.append(0)
        d = struct.pack('<%dI' % (3 * len(ok)), *(i for k in sorted(ok) for i in T[k]))
        g['bufferViews'].append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(d), 'target': 34963}); buf.extend(d)
        g['accessors'].append({'bufferView': len(g['bufferViews']) - 1, 'componentType': 5125, 'count': 3 * len(ok), 'type': 'SCALAR'}); p['indices'] = len(g['accessors']) - 1
    for m in g['meshes']: m['primitives'] = [p for p in m['primitives'] if g['accessors'][p['indices']]['count']] or m['primitives']
print(f'{path.split("/")[-1]} {name}: {total[0]} of {total[1]} triangles were hidden joint faces')
if not dry:
    g['buffers'][0] = {'uri': head + ',' + base64.b64encode(bytes(buf)).decode(), 'byteLength': len(buf)}
    json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
