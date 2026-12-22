"""Modern 11: split the Archicad model into what every layout shares and what belongs to one plan.
The CAD house is plan 3 of the order form (without the sauna, bathtub and moved kitchen). Its
partitions, doors, furniture and the windows that differ go to a pieces file for
build_m11_layouts.py; the shared shell stays in the model.

Run once:  python3 split_m11_cad.py <in.gltf.json> <out.gltf.json> <pieces.json>
"""
import json, sys, os, base64, collections, re
import numpy as np
SRC, OUT, PIECES = sys.argv[1:4]
g = json.load(open(SRC)); d = os.path.dirname(SRC)
B = [base64.b64decode(b['uri'].split(',', 1)[1]) if b['uri'].startswith('data:') else open(os.path.join(d, b['uri']), 'rb').read() for b in g['buffers']]
def acc(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    dt = np.dtype({5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']])
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or dt.itemsize * n
    return np.stack([np.frombuffer(B[v['buffer']], dt, n, o + k * st) for k in range(a['count'])]) if st != dt.itemsize * n else np.frombuffer(B[v['buffer']], dt, a['count'] * n, o).reshape(-1, n)
out = collections.defaultdict(lambda: collections.defaultdict(list))     # piece -> material -> triangles (3 × 8)

def comps(T):
    key = {}; par = []
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    ids = []
    for t in T:
        r = []
        for v in t:
            k = tuple(np.round(v[:3], 3))
            if k not in key: key[k] = len(par); par.append(len(par))
            r.append(key[k])
        ids.append(r)
    for a, b, c in ids: par[f(a)] = f(b); par[f(b)] = f(c)
    c = collections.defaultdict(list)
    for i, r in enumerate(ids): c[f(r[0])].append(i)
    return list(c.values())

def clip(poly, ax, val, keep_low):
    r = []
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]
        da, db = a[ax] - val, b[ax] - val
        if not keep_low: da, db = -da, -db
        if da <= 1e-6: r.append(a)
        if (da < -1e-6 and db > 1e-6) or (da > 1e-6 and db < -1e-6): r.append(a + (b - a) * (da / (da - db)))
    return r
def fan(p): return [np.array([p[0], p[i], p[i + 1]]) for i in range(1, len(p) - 1)]
def slab(t, ax, lo, hi):
    """(outside, inside) of the slab lo..hi along ax"""
    p = list(t); inside = clip(clip(p, ax, hi, True), ax, lo, False)
    return fan(clip(p, ax, lo, True)) + fan(clip(p, ax, hi, False)), fan(inside)

def furniture(lo, hi, mat):
    c = (lo + hi) / 2; x, y, z = c
    if lo[0] > 91.8 or hi[1] < 14.63 or lo[1] > 19.09: return None
    if re.search('Mahoń|Kamień', mat) or (86.7 < lo[0] and hi[0] < 87.15 and hi[1] < 15.4): return 'kitchen'
    if 87.42 < lo[0] and hi[0] < 88.04 and hi[1] < 15.27: return 'boiler'
    if 88.30 < lo[0] and hi[0] < 88.70 and lo[1] > 17.2 and hi[1] < 17.95: return 'toilet'
    if 87.40 < lo[0] and hi[0] < 88.12 and lo[1] > 18.4: return 'basin'
    if 88.72 < lo[0] and hi[0] < 89.67 and lo[1] > 17.66: return 'shower'
    if 88.87 < lo[0] and hi[0] < 90.4 and 17.1 < lo[1] and hi[1] < 17.6: return 'wardrobe'
    if 84.8 < lo[0] and hi[0] < 87.3 and lo[1] > 17.4: return 'sofa'
    if 88.1 < lo[0] and hi[0] < 90.3 and hi[1] < 16.4: return 'bed'
    raise SystemExit(f'unclassified furniture {mat} {lo} {hi}')
def fitting(lo, hi):
    x, y, z = (lo + hi) / 2
    if x < 84.6: return None
    if x > 91.55: return 'c_wall' if 15.4 < lo[1] and hi[1] < 16.78 else None
    if y < 14.87: return None if x < 86 else 'c_wall'
    if y > 18.86: return None if x < 89 else 'nac_wall'
    return 'c_doors'

def wall(t):
    """[(piece or None, triangle)] for a plaster, paint or cladding triangle"""
    lo, hi = t[:, :3].min(0), t[:, :3].max(0)
    if lo[0] >= 90.66 and lo[1] >= 18.262 and hi[0] < 91.83 and lo[2] >= 1.18: return [(None, t)]        # recess under the roof stairs
    if hi[1] <= 14.875: o, i = slab(t, 0, 86.0, 91.62); return [(None, q) for q in o] + [('c_wall', q) for q in i]
    if lo[1] >= 18.85: o, i = slab(t, 0, 89.40, 90.6695); return [(None, q) for q in o] + [('nac_wall', q) for q in i]
    if lo[0] >= 91.61: o, i = slab(t, 1, 15.40, 16.78); return [(None, q) for q in o] + [('c_wall', q) for q in i]
    if hi[0] <= 84.40: return [(None, t)]
    if lo[0] >= 84.36 and hi[0] <= 91.63 and lo[1] >= 14.85 and hi[1] <= 18.87: return [('c_walls', t)]
    # triangles across a corner of the shell (top or bottom rims): shared
    return [(None, t)]

stat = collections.Counter()
newbin = bytearray(); nb = len(g['buffers'])
def push(arr, comp, typ, target):
    data = arr.tobytes(); off = len(newbin); newbin.extend(data)
    while len(newbin) % 4: newbin.append(0)
    g['bufferViews'].append({'buffer': nb, 'byteOffset': off, 'byteLength': len(data), 'target': target})
    a = {'bufferView': len(g['bufferViews']) - 1, 'componentType': comp, 'count': len(arr), 'type': typ}
    if typ == 'VEC3': a['min'], a['max'] = arr.min(0).tolist(), arr.max(0).tolist()
    g['accessors'].append(a); return len(g['accessors']) - 1

for n in g['nodes']:
    if n.get('name') not in ('420-K Ściany', '320-W Umeblowanie', 'GrassPanel') or 'mesh' not in n: continue
    keepprims = []
    for p in g['meshes'][n['mesh']]['primitives']:
        mat = g['materials'][p['material']]['name']; at = p['attributes']
        P, N, U = acc(at['POSITION']), acc(at['NORMAL']), acc(at['TEXCOORD_0'])
        V = np.hstack([P * [1, -1, -1], N * [1, -1, -1], U]).astype(float); T = V[acc(p['indices']).reshape(-1, 3).astype(int)]
        res = []
        if n['name'] == '320-W Umeblowanie' or n['name'] == 'GrassPanel' or re.search('krucza|Szkło|nierdzewna|błyszcząca', mat):
            for c in comps(T):
                vs = np.concatenate([T[i][:, :3] for i in c]); lo, hi = vs.min(0), vs.max(0)
                if n['name'] == 'GrassPanel': k = 'c_grass' if hi[1] < 15 else 'nac_grass' if lo[0] > 88.4 else None
                elif n['name'] == '320-W Umeblowanie': k = furniture(lo, hi, mat)
                else: k = fitting(lo, hi)
                res += [(k, T[i]) for i in c]
        else:
            for t in T: res += wall(t)
        shared = [t for k, t in res if k is None]
        for k, t in res:
            stat[k] += 1
            if k: out[k][mat].append(np.round(t, 5).tolist())
        if len(shared) == len(T): keepprims.append(p); continue
        if not shared: continue
        S = np.concatenate(shared)
        uq, inv = np.unique(np.round(S, 5), axis=0, return_inverse=True)
        p['attributes'] = {'POSITION': push((uq[:, :3] * [1, -1, -1]).astype('<f4'), 5126, 'VEC3', 34962),
                           'NORMAL': push((uq[:, 3:6] * [1, -1, -1]).astype('<f4'), 5126, 'VEC3', 34962),
                           'TEXCOORD_0': push(uq[:, 6:8].astype('<f4'), 5126, 'VEC2', 34962)}
        p['indices'] = push(inv.reshape(-1).astype('<u4'), 5125, 'SCALAR', 34963); keepprims.append(p)
    g['meshes'][n['mesh']]['primitives'] = keepprims
g['buffers'].append({'byteLength': len(newbin), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(newbin)).decode()})
json.dump(g, open(OUT, 'w'), separators=(',', ':'))
json.dump({k: v for k, v in out.items()}, open(PIECES, 'w'), separators=(',', ':'))
print(dict(stat)); print({k: {m: len(t) for m, t in v.items()} for k, v in out.items()})
# how the CAD lays the cladding texture: position against UV on the south face
for m, ts in out['c_wall'].items():
    if 'Cladding' in m:
        for t in ts:
            t = np.array(t)
            if abs(t[:, 4]).min() > 0.9: print(np.round(t[:, [0, 2, 6, 7]], 3).tolist()); break
