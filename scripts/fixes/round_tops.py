"""Oval and coffee table tops with a truly round outline: the first ones had 6 steps per quarter, which showed close up.
Rebuilds the slab in the same place and size (32 steps per quarter, softly rounded edge). Unpacked files only, then compact.py and pack.
  python3 scripts/fixes/round_tops.py models/x.gltf.json ...        (needs numpy)"""
import json, sys, base64
import numpy as np
Q, R, SEG = 32, .006, 4
DT = {5126: '<f4', 5125: '<u4', 5123: '<u2'}
def read(g, i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; assert v.get('byteStride', 4 * k) == 4 * k or k == 1
    return np.frombuffer(base64.b64decode(g['buffers'][v['buffer']]['uri'].split(',', 1)[1]), DT[a['componentType']], a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
def loose(g, mesh, q):
    """The table top inside a bigger part: 780 connected triangles, 25 mm thick, taken out into a part of its own."""
    P = read(g, q['attributes']['POSITION']); F = read(g, q['indices']).reshape(-1, 3).astype(int); _, w = np.unique(P.round(4), axis=0, return_inverse=True); f = w.ravel()[F]; lab = np.arange(f.max() + 1)
    while True:
        m = lab[f].min(1); new = lab.copy(); np.minimum.at(new, f.ravel(), np.repeat(m, 3)); new = new[new]
        if (new == lab).all(): break
        lab = new
    t = lab[f[:, 0]]
    for k in np.unique(t):
        s = t == k; X = P[F[s]].reshape(-1, 3); e = np.ptp(X, axis=0)
        if s.sum() != 780 or abs(e[1] - .025) > .002: continue
        def ix(a, box=None):
            b = a.astype('<u4').tobytes(); g['bufferViews'].append({'buffer': len(g['buffers']), 'byteOffset': 0, 'byteLength': len(b)}); g['buffers'].append({'byteLength': len(b), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(b).decode()})
            g['accessors'].append({'bufferView': len(g['bufferViews']) - 1, 'componentType': 5125, 'count': a.size, 'type': 'SCALAR'}); return len(g['accessors']) - 1
        q['indices'] = ix(F[~s].ravel()); at = dict(q['attributes']); g['accessors'].append({**g['accessors'][at['POSITION']], 'min': X.min(0).tolist(), 'max': X.max(0).tolist()}); at['POSITION'] = len(g['accessors']) - 1
        out = {**q, 'attributes': at, 'indices': ix(F[s].ravel())}; mesh['primitives'].append(out); return out
for p in sys.argv[1:]:
    g = json.load(open(p)); done = []
    for n in g['nodes']:
        if 'mesh' not in n or not any(k in n.get('name', '') for k in ('OTable', 'Coffee_Top', 'INT_Oak_Legs')): continue
        for q in list(g['meshes'][n['mesh']]['primitives']):
            if g['accessors'][q['indices']]['count'] != 780 * 3:
                q = loose(g, g['meshes'][n['mesh']], q)                    # a top joined with other wooden parts
                if q is None: continue
            assert set(q['attributes']) == {'POSITION', 'NORMAL', 'TEXCOORD_0'}, (n['name'], q['attributes'])
            a = g['accessors'][q['attributes']['POSITION']]; lo, hi = np.array(a['min']), np.array(a['max']); c, h = (lo + hi) / 2, (hi - lo) / 2
            r = min(h[0], h[2]); L = np.array([h[0] - r, h[2] - r]); t = (np.arange(4 * Q) / (4 * Q) + .5 / (4 * Q)) * 2 * np.pi
            d = np.c_[np.cos(t), np.sin(t)]; core = np.sign(d) * L + c[[0, 2]]                                   # straight sides join the two half circles
            ring = [(s * h[1] + -s * R * (1 - np.cos(b)) * 1.0, R * (1 - np.sin(b)), s * np.cos(b), np.sin(b)) for s, bs in ((1, np.linspace(0, np.pi / 2, SEG + 1)), (-1, np.linspace(np.pi / 2, 0, SEG + 1))) for b in bs]
            V, N, T, F = [], [], [], []
            for y, inset, ny, nr in ring:
                xz = core + d * (r - inset); V.append(np.c_[xz[:, 0], np.full(4 * Q, c[1] + y), xz[:, 1]]); N.append(np.c_[d[:, 0] * nr, np.full(4 * Q, ny), d[:, 1] * nr])
            m = 4 * Q; j = np.arange(m); k = (j + 1) % m
            for i in range(len(ring) - 1): F += [np.c_[i * m + j, i * m + k, (i + 1) * m + k], np.c_[i * m + j, (i + 1) * m + k, (i + 1) * m + j]]
            V, N = np.concatenate(V), np.concatenate(N); b = (len(ring) - 1) * m
            F += [np.array([[0, i + 1, i] for i in range(1, m - 1)]), np.array([[b, b + i, b + i + 1] for i in range(1, m - 1)])]; F = np.concatenate(F)
            X = V[F]; bad = np.einsum('ij,ij->i', np.cross(X[:, 1] - X[:, 0], X[:, 2] - X[:, 0]), N[F].mean(1)) < 0; F[bad] = F[bad][:, ::-1]
            out = bytearray(); base = len(g['bufferViews'])
            for arr, typ in ((V.astype('<f4'), 'VEC3'), (N.astype('<f4'), 'VEC3'), (V[:, [0, 2]].astype('<f4'), 'VEC2'), (F.astype('<u4').ravel(), 'SCALAR')):
                g['bufferViews'].append({'buffer': len(g['buffers']), 'byteOffset': len(out), 'byteLength': arr.nbytes}); out += arr.tobytes()
                g['accessors'].append({'bufferView': len(g['bufferViews']) - 1, 'componentType': 5125 if typ == 'SCALAR' else 5126, 'count': len(arr), 'type': typ, **({'min': V.min(0).tolist(), 'max': V.max(0).tolist()} if len(g['bufferViews']) - 1 == base else {})})
            g['buffers'].append({'byteLength': len(out), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(out).decode()})
            e = len(g['accessors']); q['attributes'] = {'POSITION': e - 4, 'NORMAL': e - 3, 'TEXCOORD_0': e - 2}; q['indices'] = e - 1; done.append(n['name'])
    json.dump(g, open(p, 'w'), ensure_ascii=False, separators=(',', ':')); print(p.split('/')[-1], done)
