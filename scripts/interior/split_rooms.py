"""Modern 10 / 15 / 16: put today's rooms under one switchable part, CFG_Layout_Rooms, so the plans of
the order form (build_layouts.py) can take their place. Nothing is remodelled: triangles of the walls
and furniture keep their texture and baked-shadow coordinates, they only move to another node.

Shared by every layout: hull, deck, bow sills (15, 16), roof, posts, bow wall with its doors, the living-room side windows
next to it (up to `win`), the lettering, the recess under the roof stairs, bow curtains, solar, console.

Run once per model, in the models folder's own files:
  python3 split_rooms.py <10|15|16> <models dir>
"""
import json, sys, os, base64, collections, re, subprocess
import numpy as np
NUM, DIR = sys.argv[1:3]
# front: inside face of the bow wall, win: end of the living side windows, out: faces of the shell
# (south, north), stern: outer face, recess: (x0, y0, y1, z0) box under the roof stairs
P = {'10': dict(front=85.13, win=86.745, out=(14.63, 18.24), stern=91.88, recess=None, stropy=True),
     '15': dict(front=148.45, win=150.86, out=(14.64, 19.88), stern=159.315, recess=(158.2, 18.88, 19.66, 1.14), stropy=False),
     '16': dict(front=148.45, win=151.04, out=(14.64, 19.88), stern=160.455, recess=(159.08, 18.03, 18.94, 1.14), stropy=False)}[NUM]
ROOMS = 'CFG_Layout_Rooms'

def comps(T):
    key, par = {}, []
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
def clip(poly, val, low):
    r = []
    for i in range(len(poly)):
        a, b = poly[i], poly[(i + 1) % len(poly)]; da, db = a[0] - val, b[0] - val
        if not low: da, db = -da, -db
        if da <= 1e-6: r.append(a)
        if (da < -1e-6 and db > 1e-6) or (da > 1e-6 and db < -1e-6): r.append(a + (b - a) * (da / (da - db)))
    return r
fan = lambda p: [np.array([p[0], p[i], p[i + 1]]) for i in range(1, len(p) - 1)]
def cut(t, x):
    lo, hi = t[:, 0].min(), t[:, 0].max()
    if hi <= x + 1e-4: return [(False, t)]
    if lo >= x - 1e-4: return [(True, t)]
    return [(False, q) for q in fan(clip(list(t), x, True))] + [(True, q) for q in fan(clip(list(t), x, False))]

def in_recess(lo, hi):
    r = P['recess']
    return r and lo[0] >= r[0] - .01 and lo[1] >= r[1] - .01 and hi[1] <= r[2] + .01 and lo[2] >= r[3]
def side(lo, hi): return hi[1] <= P['out'][0] + .27 or lo[1] >= P['out'][1] - .27      # in the side walls

def split_wall(T, mat):
    if re.search('krucza|Antracyt|Szkło|nierdzewna|błyszcząca|Żeliwo|poziomo|pionowo', mat):
        for c in comps(T):
            v = np.concatenate([T[i][:, :3] for i in c]); lo, hi = v.min(0), v.max(0)
            keep = hi[0] <= P['front'] + .12 or (side(lo, hi) and hi[0] <= P['win'] + .02)
            for i in c: yield (not keep, T[i])
        return
    for t in T:
        lo, hi = t[:, :3].min(0), t[:, :3].max(0)
        if in_recess(lo, hi): yield (False, t)
        else: yield from cut(t, P['win'] if side(lo, hi) else P['front'])
def split_goods(T, mat):
    for c in comps(T):
        v = np.concatenate([T[i][:, :3] for i in c]); lo, hi = v.min(0), v.max(0)
        keep = lo[0] >= P['stern'] - .01 or hi[1] < P['out'][0] + .03 or lo[1] > P['out'][1] - .03
        for i in c: yield (not keep, T[i])
def split_forms(T, mat):
    for c in comps(T):
        v = np.concatenate([T[i][:, :3] for i in c]); lo, hi = v.min(0), v.max(0)
        if hi[0] <= P['front'] + .01: k = [(False, T[i]) for i in c]
        elif side(lo, hi) and (hi - lo)[2] < .02 and hi[0] > P['win']: k = [q for i in c for q in cut(T[i], P['win'])]     # long sill strips
        elif side(lo, hi) and hi[0] <= P['win'] + .02: k = [(False, T[i]) for i in c]
        else: k = [(not in_recess(lo, hi), T[i]) for i in c]
        yield from k
RULES = {'420-K Ściany': split_wall, '320-W Umeblowanie': split_goods, '020-M Kształty': split_forms}
LAYOUT = {'POSITION': 'VEC3', 'NORMAL': 'VEC3', 'TANGENT': 'VEC4', 'TEXCOORD_0': 'VEC2', 'TEXCOORD_1': 'VEC2'}
N = {'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def work(path):
    g = json.load(open(path)); d = os.path.dirname(path)
    assert not any(n.get('name') == ROOMS for n in g['nodes']), 'already split: ' + path
    B = [base64.b64decode(b['uri'].split(',', 1)[1]) if b['uri'].startswith('data:') else open(os.path.join(d, b['uri']), 'rb').read() for b in g['buffers']]
    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = N.get(a['type'], 1)
        dt = np.dtype({5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']])
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or dt.itemsize * n
        return np.stack([np.frombuffer(B[v['buffer']], dt, n, o + k * st) for k in range(a['count'])]) if st != dt.itemsize * n else np.frombuffer(B[v['buffer']], dt, a['count'] * n, o).reshape(-1, n)
    new = bytearray(); nb = len(g['buffers'])
    def push(arr, comp, typ, target):
        data = arr.tobytes(); off = len(new); new.extend(data)
        while len(new) % 4: new.append(0)
        g['bufferViews'].append({'buffer': nb, 'byteOffset': off, 'byteLength': len(data), 'target': target})
        a = {'bufferView': len(g['bufferViews']) - 1, 'componentType': comp, 'count': len(arr), 'type': typ}
        if typ == 'VEC3': a['min'], a['max'] = arr.min(0).tolist(), arr.max(0).tolist()
        g['accessors'].append(a); return len(g['accessors']) - 1
    top = {'name': ROOMS, 'children': []}; roots = g['scenes'][g.get('scene', 0)]['nodes']; stat = {}
    for k in list(roots):
        n = g['nodes'][k]; name = n.get('name', '')
        if name == '460-K Stropy' and P['stropy']:        # baked shadows of today's walls lie on floor and ceiling
            pr = g['meshes'][n['mesh']]['primitives']; mine = [p for p in pr if re.search('^Drewno - Orzech|^MAT_Ceiling', g['materials'][p['material']]['name'])]
            g['meshes'][n['mesh']]['primitives'] = [p for p in pr if p not in mine]
            g['meshes'].append({'primitives': mine}); g['nodes'].append({**n, 'mesh': len(g['meshes']) - 1}); top['children'].append(len(g['nodes']) - 1); continue
        if name not in RULES or 'mesh' not in n:
            if name.startswith('Warstwa IFC'): roots.remove(k); top['children'].append(k)      # Modern 15: imported study furniture
            elif 'interior' in path and not re.match('CFG_Curtains_Bow|CFG_Solar|CFG_Console', name) or 'facade' in path or ('sills' in path and P['stropy']): roots.remove(k); top['children'].append(k)
            continue
        assert abs(n['rotation'][0] - .70710677) < 1e-4, n
        own, rooms = [], []
        for p in g['meshes'][n['mesh']]['primitives']:
            mat = g['materials'][p['material']]['name']; at = {k_: v for k_, v in p['attributes'].items()}; order = ['POSITION'] + [k_ for k_ in at if k_ != 'POSITION']
            V = np.hstack([acc(at[k_]).astype(float) for k_ in order])
            V[:, 1:3] *= -1
            T = V[acc(p['indices']).reshape(-1).astype(int)].reshape(-1, 3, V.shape[1])
            res = {False: [], True: []}
            for r, t in RULES[name](T, mat): res[bool(r)].append(t)
            stat[f'{name}|{mat}'] = (len(res[False]), len(res[True]))
            for r, box in ((False, own), (True, rooms)):
                if not res[r]: continue
                if not res[not r]: box.append(p); continue
                S = np.concatenate(res[r]); W = S.copy()
                W[:, 1:3] *= -1
                uq, inv = np.unique(np.round(W, 5), axis=0, return_inverse=True); q = {k_: v for k_, v in p.items() if k_ not in ('attributes', 'indices')}; q['attributes'] = {}; c = 0
                for k_ in order: w = N[LAYOUT[k_]]; q['attributes'][k_] = push(uq[:, c:c + w].astype('<f4'), 5126, LAYOUT[k_], 34962); c += w
                q['indices'] = push(inv.reshape(-1).astype('<u4'), 5125, 'SCALAR', 34963); box.append(q)
        if rooms:
            g['meshes'].append({'primitives': rooms}); g['nodes'].append({**n, 'mesh': len(g['meshes']) - 1}); top['children'].append(len(g['nodes']) - 1)
        if own: g['meshes'][n['mesh']]['primitives'] = own
        else: roots.remove(k)
    if 'interior' in path and NUM != '10':       # the sofa of the order-form plans stands where today's inside helm is
        c = next(n for n in g['nodes'] if n.get('name') == 'CFG_Console'); i = next(k for k in c['children'] if g['nodes'][k]['name'] == 'CFG_Console_In')
        c['children'].remove(i); g['nodes'].append({'name': 'CFG_Console', 'children': [i]}); top['children'].append(len(g['nodes']) - 1)
    g['nodes'].append(top); roots.append(len(g['nodes']) - 1)
    if new: g['buffers'].append({'byteLength': len(new), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(new)).decode()})
    json.dump(g, open(path, 'w'), separators=(',', ':'))
    print(os.path.basename(path), 'children', len(top['children'])); [print('  ', k_, v) for k_, v in stat.items()]

for part in ('', '-interior', '-facade') + (('-sills',) if NUM == '10' else ()):
    f = os.path.join(DIR, f'modern-proline-{NUM}{part}.gltf.json')
    work(f)
