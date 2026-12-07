"""Bow roof slats (CFG_Roof_Slats_Bow) evenly spaced across their opening.

The CAD slats were placed by hand: Modern 10 has one slat doubled over its neighbours and a
gap at one end, Modern 11 and 15 stop a few cm short. This keeps the slat shape (one bar of
the CAD mesh, the middle one) and lays n copies at an even pitch from one edge of the opening
to the other, each end tucked 2 cm under the beams. The opening is the one CFG_Roof_Sheet_Bow
fills (roof_sheet.py: the hole grown by 5 cm). n keeps the CAD pitch or a little less.

Run once per model:  python3 roof_slats_even.py models/modern-proline-10.gltf.json
then merge_buffers.py on the same file.
"""
import json, sys, base64, struct, collections, math

CT = {5126: ('f', 4), 5125: ('I', 4), 5123: ('H', 2), 5121: ('B', 1)}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
path = sys.argv[1]
g = json.load(open(path))
bufs = [base64.b64decode(b['uri'].split(',', 1)[1]) for b in g['buffers']]

def acc(i):
    a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]
    f, sz = CT[a['componentType']]; n = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); st = bv.get('byteStride', sz * n)
    return [struct.unpack_from('<' + f * n, bufs[bv['buffer']], off + k * st) for k in range(a['count'])]

new = bytearray()
def add_acc(vals, typ, ctype=5126, target=34962):
    n = NC[typ]; f = CT[ctype][0]
    while len(new) % 4: new.append(0)
    off = len(new); new.extend(b''.join(struct.pack('<' + f * n, *v) for v in vals))
    g['bufferViews'].append({'buffer': len(g['buffers']), 'byteOffset': off, 'byteLength': len(new) - off, 'target': target})
    a = {'bufferView': len(g['bufferViews']) - 1, 'componentType': ctype, 'count': len(vals), 'type': typ}
    if typ == 'VEC3': a['min'] = [min(v[j] for v in vals) for j in range(3)]; a['max'] = [max(v[j] for v in vals) for j in range(3)]
    g['accessors'].append(a); return len(g['accessors']) - 1

node = next(n for n in g['nodes'] if n.get('name') == 'CFG_Roof_Slats_Bow')
sheet = next(n for n in g['nodes'] if n.get('name') == 'CFG_Roof_Sheet_Bow')
pr = g['meshes'][node['mesh']]['primitives'][0]
attrs = {k: acc(v) for k, v in pr['attributes'].items()}
P = attrs['POSITION']
I = [i[0] for i in acc(pr['indices'])]
T = [I[k:k + 3] for k in range(0, len(I), 3)]

# bars = connected pieces (shared positions)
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
bars = collections.defaultdict(list)
for t in range(len(T)): bars[f(t)].append(t)
bars = sorted(bars.values(), key=lambda c: min(P[i][0] for t in c for i in T[t]))
tpl = bars[len(bars) // 2]
tv = sorted({i for t in tpl for i in T[t]})
x0t = min(P[i][0] for i in tv); w = max(P[i][0] for i in tv) - x0t
starts = sorted(min(P[i][0] for t in c for i in T[t]) for c in bars)
pitch0 = sorted(b - a for a, b in zip(starts, starts[1:]))[len(starts) // 2]   # the CAD pitch (median)

sp = acc(g['meshes'][sheet['mesh']]['primitives'][0]['attributes']['POSITION'])
assert sheet.get('rotation') == node.get('rotation')
lo = min(p[0] for p in sp) + 0.05 - 0.02; hi = max(p[0] for p in sp) - 0.05 + 0.02
n = math.ceil((hi - lo - w) / pitch0) + 1
pitch = (hi - lo - w) / (n - 1)
print(f'{path}: {len(bars)} bars → {n}, pitch {pitch0:.4f} → {pitch:.4f}, x {lo:.3f}..{hi:.3f}')

remap = {i: k for k, i in enumerate(tv)}
out = {k: [] for k in attrs}; idx = []
for s in range(n):
    dx = lo + s * pitch - x0t
    base = len(out['POSITION'])
    for i in tv:
        for k, vals in attrs.items():
            v = vals[i]
            out[k].append((v[0] + dx, v[1], v[2]) if k == 'POSITION' else v)
    idx += [(base + remap[i],) for t in tpl for i in T[t]]
prim = dict(pr)
prim['attributes'] = {k: add_acc(v, 'VEC3' if len(v[0]) == 3 else 'VEC2') for k, v in out.items()}
prim['indices'] = add_acc(idx, 'SCALAR', 5125, 34963)
g['meshes'][node['mesh']]['primitives'] = [prim]

while len(new) % 4: new.append(0)
g['buffers'].append({'byteLength': len(new), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(new)).decode()})
json.dump(g, open(path, 'w'), separators=(',', ':'))
