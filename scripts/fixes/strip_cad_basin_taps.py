"""Modern 11, 15 and 16: drop the CAD chrome basin taps (the interior model now has the Lugano Slim
mixer in the bathroom-set finish, black or gold, on a black steel vanity: build_m11/15_interior.py).
A tap is a connected piece of 'Metal - Chrom' in '320-W Umeblowanie' standing on a basin deck
(z 1.00 to 1.16 m); only those triangles go, the rest of the chrome stays.
Run once:  python3 strip_cad_basin_taps.py models/modern-proline-11.gltf.json  (then merge_buffers.py)
"""
import json, sys, base64, struct, collections

CT = {5126: ('f', 4), 5125: ('I', 4), 5123: ('H', 2), 5121: ('B', 1)}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
path = sys.argv[1]
TAPS = {   # CAD boxes (x0, x1, y0, y1) round each basin tap
    'modern-proline-11': [(87.70, 87.80, 18.62, 18.86)],
    'modern-proline-15': [(156.81, 156.91, 17.94, 18.17), (156.04, 156.28, 18.68, 18.79)],
    'modern-proline-16': [(159.55, 159.76, 17.15, 17.40)],
}[next(k for k in ('modern-proline-11', 'modern-proline-15', 'modern-proline-16') if k in path)]
g = json.load(open(path))
bufs = [base64.b64decode(b['uri'].split(',', 1)[1]) for b in g['buffers']]
def acc(i):
    a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]
    f, sz = CT[a['componentType']]; n = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); st = bv.get('byteStride', sz * n)
    return [struct.unpack_from('<' + f * n, bufs[bv['buffer']], off + k * st) for k in range(a['count'])]
ni = next(i for i, n in enumerate(g['nodes']) if n.get('name') == '320-W Umeblowanie' and 'mesh' in n)
node = g['nodes'][ni]
assert node.get('rotation') == [0.7071068286895752, 0, 0, 0.7071068286895752] and not any(k in node for k in ('translation', 'matrix', 'scale'))
assert not any(ni in n.get('children', []) for n in g['nodes'])
mesh = g['meshes'][node['mesh']]
pr = next(p for p in mesh['primitives'] if g['materials'][p['material']]['name'] == 'Metal - Chrom')
P = [(x, -y, -z) for x, y, z in acc(pr['attributes']['POSITION'])]   # node-local (x, -y, -z of CAD) → CAD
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
drop = set()
for c in comps.values():
    vs = [P[i] for t in c for i in T[t]]
    x0, x1 = min(v[0] for v in vs), max(v[0] for v in vs); y0, y1 = min(v[1] for v in vs), max(v[1] for v in vs)
    z0, z1 = min(v[2] for v in vs), max(v[2] for v in vs)
    if z0 > 0.99 and z1 < 1.17 and any(bx0 <= x0 and x1 <= bx1 and by0 <= y0 and y1 <= by1 for bx0, bx1, by0, by1 in TAPS):
        drop.update(c)
assert len(drop) >= 100 * len(TAPS), len(drop)
keep = [i for t, tri in enumerate(T) if t not in drop for i in tri]
data = b''.join(struct.pack('<I', i) for i in keep)
g['bufferViews'].append({'buffer': len(g['buffers']), 'byteOffset': 0, 'byteLength': len(data), 'target': 34963})
g['accessors'].append({'bufferView': len(g['bufferViews']) - 1, 'componentType': 5125, 'count': len(keep), 'type': 'SCALAR'})
pr['indices'] = len(g['accessors']) - 1
g['buffers'].append({'byteLength': len(data), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(data).decode()})
json.dump(g, open(path, 'w'), separators=(',', ':'))
print(path, 'tap triangles removed', len(drop))
