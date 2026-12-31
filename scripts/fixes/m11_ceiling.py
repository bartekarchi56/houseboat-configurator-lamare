"""Modern 11: the ceiling was left open where the walls of the first plan stood (10 cm wide, 9 cm deep grooves, seen in plan one and two
as a trench over the hall and the kitchen). Draws the ceiling as one closed sheet; the opening of the roof stairs stays. Unpacked file only.
  python3 scripts/fixes/m11_ceiling.py models/modern-proline-11.gltf.json   (needs numpy)"""
import json, sys, base64
import numpy as np
Y = 3.4819
SHEET = [(-3.867, -1.997), (3.383, -1.997), (3.383, 2.003), (-2.984, 2.003), (-2.984, 1.412), (-3.168, 1.412), (-3.168, 1.422), (-3.189, 1.422),
         (-3.189, 2.003), (-3.261, 2.003), (-3.261, 1.422), (-3.867, 1.422)]            # x, z in viewer metres, once round

def ears(P):
    """Triangles of a simple polygon."""
    cr = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    I = list(range(len(P))); out = []; s = 1 if sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in I) > 0 else -1
    while len(I) > 3:
        best = None
        for k in range(len(I)):
            t = I[k - 1], I[k], I[(k + 1) % len(I)]; a, b, c = (P[i] for i in t)
            if cr(a, b, c) * s <= 1e-9: continue
            if any(min(cr(a, b, P[j]) * s, cr(b, c, P[j]) * s, cr(c, a, P[j]) * s) >= -1e-9 for j in I if j not in t): continue
            best = k; out.append(t); break
        assert best is not None; I.pop(best)
    return out + [tuple(I)]

for path in sys.argv[1:]:
    g = json.load(open(path)); b = g['buffers'][0]; buf = bytearray(base64.b64decode(b['uri'].split(',', 1)[1])); done = 0
    def read(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        d = np.dtype({5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]); o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', n * d.itemsize)
        return np.array([np.frombuffer(buf, d, n, o + k * s) for k in range(a['count'])])
    def add(A, typ, ct):
        while len(buf) % 4: buf.append(0)
        o = len(buf); buf.extend(np.asarray(A, '<f4' if ct == 5126 else '<u4').tobytes())
        g['bufferViews'].append({'buffer': 0, 'byteOffset': o, 'byteLength': len(buf) - o, 'target': 34963 if typ == 'SCALAR' else 34962})
        a = {'bufferView': len(g['bufferViews']) - 1, 'componentType': ct, 'count': len(A), 'type': typ}
        if typ == 'VEC3': a['min'], a['max'] = np.min(A, 0).tolist(), np.max(A, 0).tolist()
        g['accessors'].append(a); return len(g['accessors']) - 1
    for n in g['nodes']:
        if 'mesh' not in n or 'Stropy' not in n.get('name', ''): continue
        for p in g['meshes'][n['mesh']]['primitives']:
            if g['materials'][p['material']]['name'] != 'MAT_Ceiling': continue
            at = p['attributes']; P = read(at['POSITION']).astype(float)
            for up, back in ((lambda v: np.c_[87.754 - v[:, 0], 1.072 - v[:, 2], -16.86 - v[:, 1]], lambda w: np.c_[87.754 - w[:, 0], -16.86 - w[:, 2], 1.072 - w[:, 1]]),
                             (lambda v: np.c_[87.754 - v[:, 0], 1.072 + v[:, 1], -16.86 - v[:, 2]], lambda w: np.c_[87.754 - w[:, 0], w[:, 1] - 1.072, -16.86 - w[:, 2]])):
                W = up(P)
                if abs(W[:, 1] - Y).max() < .002: break
            else: continue
            assert abs(W[:, [0, 2]].min(0) - [-3.867, -1.997]).max() < .003 and abs(W[:, [0, 2]].max(0) - [3.383, 2.003]).max() < .003, (W.min(0), W.max(0))
            N = np.array([(x, W[0, 1], z) for x, z in SHEET]); T = ears(SHEET); X = np.c_[W[:, [0, 2]], np.ones(len(W))]; Z = np.c_[N[:, [0, 2]], np.ones(len(N))]
            old = read(p['indices']).ravel()[:3]; face = lambda Q, t: np.cross(Q[t[1]] - Q[t[0]], Q[t[2]] - Q[t[0]])[1]          # keep looking down
            if face(W, old) * face(N, T[0]) < 0: T = [t[::-1] for t in T]
            for k in list(at):
                if k == 'POSITION': at[k] = add(back(N), 'VEC3', 5126); continue
                A = read(at[k]); typ = g['accessors'][at[k]]['type']
                at[k] = add(Z @ np.linalg.lstsq(X, A, rcond=None)[0] if k.startswith('TEXCOORD') else np.repeat(A[:1], len(N), 0), typ, 5126)
            p['indices'] = add(np.array(T).reshape(-1, 1), 'SCALAR', 5125); done += 1; print(path, len(T), 'triangles, area', round(sum(abs(face(N, t)) for t in T) / 2, 2), list(at))
    assert done == 1, done
    b['byteLength'] = len(buf); b['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(buf).decode(); json.dump(g, open(path, 'w'), separators=(',', ':'))
