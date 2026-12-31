"""Modern 15 and Modern 16 ProLine from their Archicad drawings (5.62 m wide) to the size of the order form: 14.80 x 4.85 m and
16.00 x 4.85 m, house 4.02 m wide inside. Both side walls move in by 0.37 m, the rooms give way between their fixtures; the bow
terrace gets shorter, on Modern 15 also the stern terrace, and its house 0.24 m longer beside the living-room windows.
Small pieces are moved whole, long ones (walls, floor, roof, beams, rails) corner by corner with the texture running on: nothing is
squeezed but the glass beside the front doors, the bench and the table of the Modern 15 open plan.
Run on unpacked files (scripts/meshopt.mjs unpack), then pack the results:
  python3 scripts/models/narrow.py <15|16> <in folder> <out folder> <part> ...     part: '' main file, -floats, -interior, -facade, -sills   (needs numpy)
  python3 scripts/models/narrow.py <15|16> point x y [x y ...]                      where a point of the open plan (viewer metres) goes
"""
import base64, copy, json, os, re, sys
import numpy as np
CT = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
N = sys.argv[1]; D = .37; INF = 1e3
m15 = N == '15'

def pl(*k):
    """map from (old, new) pairs; beyond the ends the shift stays"""
    a = np.array(sorted(k), float); return lambda v: v + np.interp(v, a[:, 0], a[:, 1] - a[:, 0])
S0, S1 = 14.883, 15.253
X = {'15': pl((147.25, 147.41), (147.95, 147.71), (150.87, 150.63), (150.95, 150.95), (159.50, 159.50), (160.45, 160.17)),
     '16': pl((147.25, 147.42), (148.0, 148.0))}[N]
BOW = pl((15.2, 15.57), (16.05, 16.05), (18.45, 18.45), (19.3, 18.93))                       # beside the front doors
DECK = {'15': pl((15.6, 15.97), (16.45, 16.45), (18.0, 18.0), (18.4, 18.03)), '16': pl((15.7, 16.05), (16.45, 16.45), (18.02, 18.02), (18.9, 18.53))}[N]      # deck, frame, rails: the outboards stay
UP = {'15': DECK, '16': pl((14.88, S1), (14.995, 15.36), (15.70, 16.05), (16.0, 16.3), (17.15, 16.78))}[N]          # roof and stern wall
ROOMS = {'15': [(150.8, BOW), (153.52, pl((16.75, 17.12), (19.05, 18.68))), (155.99, pl((17.25, 17.62), (18.2, 17.83))),
                (157.35, pl((16.9, 17.27), (17.35, 17.09), (18.17, 17.91), (18.28, 18.02), (18.32, 18.02), (18.92, 18.62), (18.95, 18.58))),
                (INF, pl((17.45, 17.82), (18.85, 18.48)))],
         '16': [(151.0, BOW), (157.5, pl((15.7, 16.07), (16.4, 16.21), (18.95, 18.76), (19.3, 18.93))),
                (158.33, pl((15.2, 15.57), (15.90, 16.07), (16.27, 16.08), (16.37, 16.18), (18.72, 18.53), (18.82, 18.54), (18.90, 18.53))),
                (INF, pl((14.88, S1), (14.995, 15.36), (15.70, 16.05), (15.87, 16.06), (15.97, 16.16), (16.27, 16.08), (16.37, 16.18), (16.7, 16.72), (17.1, 17.2), (17.39, 17.50), (17.49, 17.60), (18.06, 17.69)))]}[N]
def rooms(x, y):
    r = np.array(y, float); lo = -INF
    for hi, f in ROOMS: k = (x >= lo) & (x < hi); r = np.where(k, f(y), r); lo = hi
    return r
TABLE = pl((17.02, 17.02), (18.94, 18.62))

WHOLE = re.compile(r'CFG_Console_(In|Out)|CFG_Lamp_(?!Track)|CFG_Sink|CFG_Hob|CFG_Tap|CFG_Oven|CFG_Drive|CFG_Deck_Infill|CFG_Solar|Schody|RoofStairs|StairRails')
STILL = re.compile(r'CFG_Drive|CFG_Deck_Infill|CFG_Solar')                    # not sideways
LONG = re.compile(r'Ściany|Stropy|Belki|Słupy|Kształty|Skirting|Roof_|Patch|Beam|Sill|Panel|Cut_|Grass')

def load(f): g = json.load(open(f)); return g, [base64.b64decode(b['uri'].split(',', 1)[1]) for b in g['buffers']]
def acc(g, B, i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = NC[a['type']]; d = np.dtype(CT[a['componentType']])
    return np.ndarray((a['count'], n), d, B[v['buffer']], v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride') or n * d.itemsize, d.itemsize)).copy()
def local(n):
    if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1]); t = np.eye(4)
    t[:3, :3] = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]) * np.array(n.get('scale', [1, 1, 1]))
    t[:3, 3] = n.get('translation', [0, 0, 0]); return t
TO_CAD = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)
def bits(P, I):
    q = np.unique(np.round(P, 3), axis=0, return_inverse=True)[1].ravel(); lab = np.arange(q.max() + 1); T = q[I]
    while True:
        m = lab[T].min(1); new = lab.copy(); np.minimum.at(new, T.ravel(), np.repeat(m, 3)); new = new[new]
        if (new == lab).all(): break
        lab = new
    return np.unique(lab[T[:, 0]], return_inverse=True)[1]

def target(path, mat, p):
    """new y of the points p (n, 3) of one node"""
    if STILL.search(path): return p[:, 1].copy()
    if 'CFG_Layout_Rooms' in path or 'INT_Sill' in path or 'CFG_Curtains_Bow' in path or 'ANIM_Door' in path:
        if m15 and 'IFC' in path and re.search('Bamboo \\(natural|Black powder', mat): return TABLE(p[:, 1])
        return rooms(p[:, 0], p[:, 1])
    x, y, z = p.T
    if re.search('Balustrady|CFG_Console_Out|EXT_Floats', path): return DECK(y)
    up = np.where(x < 150.8, BOW(y), UP(y)); r = np.where(z < .06, DECK(y), up) if re.search('Belki|Stropy|Słupy', path) else up
    if 'Stropy' in path: r = np.where((z > 2.2) & (z < 2.45), rooms(x, y), r)      # the ceiling is open where the walls of the open plan stand
    return r

def move(path, mat, P, U, NN, I):
    p, u, n = P[I].astype(float), None if U is None else U[I].astype(float), NN[I].astype(float); flat = p.reshape(-1, 3)
    if path.endswith('EXT_Floats_PE'):
        e0, e1, f0, f1 = (145.68, 160.84, 145.84, 160.56) if m15 else (145.68, 161.79, 145.85, 161.79)
        # the middle row of the trimaran keeps its end in front of the outboards
        q = flat.copy(); q[:, 0] = f0 + (flat[:, 0] - e0) * (f1 - f0) / (e1 - e0); c = np.sign(np.round((flat[:, 1] - 17.236) / 1.5)); q[:, 1] -= c * D; return q.reshape(p.shape), u, n
    if 'CFG_Roof_Slats' in path: return slats(p, u, n, bits(P, I))
    t = lambda a: np.c_[X(a[:, 0]), target(path, mat, a), a[:, 2]]; new = t(flat).reshape(p.shape)
    if WHOLE.search(path):
        lo, hi = SPAN[WHOLE.search(path)[0] if not re.search('Schody|RoofStairs|StairRails', path) else 'stairs']; c = ((lo + hi) / 2)[None]
        if 'stairs' in path.lower() or 'Schody' in path: s = np.array([0, -D, 0])
        elif re.search('CFG_Drive|Infill', path): s = np.array([-.28 if m15 else 0, 0, 0])
        elif 'CFG_Solar' in path: s = np.zeros(3)
        else: s = t(c)[0] - c[0]
        return p + s, u, n
    lab = bits(P, I); k = lab.max() + 1; tri_lo, tri_hi = p.min(1), p.max(1); lo = np.full((k, 3), 9e9); hi = -lo
    np.minimum.at(lo, lab, tri_lo); np.maximum.at(hi, lab, tri_hi)
    small = ((hi - lo)[:, :2].max(1) < (.12 if LONG.search(path) and not re.search('Antracyt|Szk|Żeliwo|nierdzewna', mat) else .75)); c = (lo + hi) / 2; s = t(c) - c
    # doors and window sashes move whole even when they are wider
    if re.search('ANIM_Door', path): small[:] = True; s[:] = [X(np.array([148.45]))[0] - 148.45, 0, 0]
    leaf = ((hi - lo)[:, 1] > .4) & ((hi - lo)[:, 1] < .75) if re.search('Szk|Antracyt|nierdzewna|Drewno|błyszcząca', mat) else np.zeros(k, bool); small |= leaf & ((hi - lo)[:, 0] < .75)
    rig = small[lab]; new[rig] = p[rig] + s[lab][rig][:, None]
    # texture runs on, normals of slanted faces turn
    w = ~rig
    if w.any():
        a, b = p[w], new[w]; e1, e2 = a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]; g11, g12, g22 = (e1 * e1).sum(1), (e1 * e2).sum(1), (e2 * e2).sum(1); det = g11 * g22 - g12 ** 2; ok = det > 1e-13; det = np.where(ok, det, 1)
        if u is not None:
            uu = u[w]; du1, du2 = uu[:, 1] - uu[:, 0], uu[:, 2] - uu[:, 0]; d = b - a
            for j in range(3):
                q1, q2 = (d[:, j] * e1).sum(1), (d[:, j] * e2).sum(1); A, C = (q1 * g22 - q2 * g12) / det, (q2 * g11 - q1 * g12) / det
                uu[:, j] += (A[:, None] * du1 + C[:, None] * du2) * ok[:, None]
            u[w] = uu
        f0, f1 = np.cross(e1, e2), np.cross(b[:, 1] - b[:, 0], b[:, 2] - b[:, 0]); l0, l1 = np.linalg.norm(f0, axis=1), np.linalg.norm(f1, axis=1); good = (l0 > 1e-9) & (l1 > 1e-9)
        f0, f1 = f0 / np.where(good, l0, 1)[:, None], f1 / np.where(good, l1, 1)[:, None]; nn = n[w]
        turn = good[:, None] & ((nn * f0[:, None]).sum(2) > .98) & ((f0 * f1).sum(1) < .99999)[:, None]
        nn[turn] = np.broadcast_to(f1[:, None], nn.shape)[turn]; n[w] = nn
    return new, u, n

def slats(p, u, n, lab):
    """fewer slats at the same distance, each a little shorter (the bow terrace is shorter)"""
    k = lab.max() + 1; c = np.array([(p[lab == i][..., 0].min() + p[lab == i][..., 0].max()) / 2 for i in range(k)]); at = np.unique(np.round(c, 2)); a0, a1 = X(at[0]), X(at[-1]); m = int(round((a1 - a0) / (at[-1] - at[0]) * (len(at) - 1))) + 1; out = []
    for j in range(m):
        for i in np.flatnonzero(np.abs(np.round(c, 2) - at[min(j, len(at) - 1)]) < .004):
            q = p[lab == i].copy(); q[..., 0] += a0 + (a1 - a0) * j / (m - 1) - at[min(j, len(at) - 1)]; q[..., 1] = BOW(q[..., 1]); out.append((q, None if u is None else u[lab == i], n[lab == i]))
    return np.concatenate([o[0] for o in out]), None if u is None else np.concatenate([o[1] for o in out]), np.concatenate([o[2] for o in out])

class Out:
    def __init__(s): s.b = bytearray(); s.v = []; s.a = []
    def add(s, x, typ, ct):
        while len(s.b) % 4: s.b.append(0)
        d = np.ascontiguousarray(x, CT[ct]); s.v.append({'buffer': 0, 'byteOffset': len(s.b), 'byteLength': d.nbytes, 'target': 34963 if typ == 'SCALAR' else 34962}); s.b += d.tobytes()
        a = {'bufferView': len(s.v) - 1, 'componentType': ct, 'count': len(d), 'type': typ}
        if typ == 'VEC3': a['min'], a['max'] = d.min(0).tolist(), d.max(0).tolist()
        s.a.append(a); return len(s.a) - 1

SPAN = {}
def convert(src, out, name):
    g, B = load(os.path.join(src, f'modern-proline-{N}{name}.gltf.json')); o = Out(); imgs = {}; SPAN.clear(); todo = []; seen = set()
    def walk(i, M, path):
        n = g['nodes'][i]; M = M @ local(n); path += '/' + n.get('name', '')
        if 'mesh' in n:
            assert n['mesh'] not in seen, 'shared mesh'; seen.add(n['mesh']); todo.append((n, M, path)); m = WHOLE.search(path)
            if m:
                key = m[0] if not re.search('Schody|RoofStairs|StairRails', path) else 'stairs'
                for q in g['meshes'][n['mesh']]['primitives']:
                    P = (acc(g, B, q['attributes']['POSITION']) @ M[:3, :3].T + M[:3, 3]) @ TO_CAD.T; a, b = SPAN.get(key, (P.min(0), P.max(0))); SPAN[key] = (np.minimum(a, P.min(0)), np.maximum(b, P.max(0)))
        for c in n.get('children', []): walk(c, M, path)
    for r in g['scenes'][g.get('scene', 0)]['nodes']: walk(r, np.eye(4), '')
    LO, HI = np.full(3, 9e9), np.full(3, -9e9)
    for n, M, path in todo:
        R = TO_CAD @ M[:3, :3]; T = TO_CAD @ M[:3, 3]; Rn = np.linalg.inv(R).T; Rn /= np.linalg.norm(Rn, axis=0)
        for q in g['meshes'][n['mesh']]['primitives']:
            at = q['attributes']; mat = g['materials'][q['material']]['name']; assert set(at) <= {'POSITION', 'NORMAL', 'TEXCOORD_0', 'TEXCOORD_1'}, (path, at)
            P = acc(g, B, at['POSITION']).astype(float) @ R.T + T; NN = acc(g, B, at['NORMAL']).astype(float) @ Rn.T; U = acc(g, B, at['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in at else None
            I = acc(g, B, q['indices']).reshape(-1, 3).astype(int); U2 = acc(g, B, at['TEXCOORD_1'])[I].reshape(-1, 2) if 'TEXCOORD_1' in at else None; p, u, nn = move(path, mat, P, U, NN, I); p = p.reshape(-1, 3); LO, HI = np.minimum(LO, p.min(0)), np.maximum(HI, p.max(0))
            V = np.hstack([(p - T) @ np.linalg.inv(R).T, nn.reshape(-1, 3) @ np.linalg.inv(Rn).T, *([] if u is None else [u.reshape(-1, 2)]), *([] if U2 is None else [U2])]).astype('<f4'); V, ix = np.unique(V, axis=0, return_inverse=True); ix = ix.ravel()
            q['attributes'] = {'POSITION': o.add(V[:, :3], 'VEC3', 5126), 'NORMAL': o.add(V[:, 3:6], 'VEC3', 5126), **({} if u is None else {'TEXCOORD_0': o.add(V[:, 6:8], 'VEC2', 5126)}), **({} if U2 is None else {'TEXCOORD_1': o.add(V[:, 8:10], 'VEC2', 5126)})}
            q['indices'] = o.add(ix[:, None], 'SCALAR', 5123 if len(V) < 65536 else 5125)
    kept = sorted(seen); g['meshes'] = [g['meshes'][i] for i in kept]
    for n in g['nodes']:
        if 'mesh' in n and n['mesh'] not in seen: del n['mesh']      # a node outside the scene
        if 'mesh' in n: n['mesh'] = kept.index(n['mesh'])
    for im in g.get('images', []):      # pictures inside the file
        if 'bufferView' in im:
            v = g['bufferViews'][im['bufferView']]; d = np.frombuffer(B[v['buffer']], 'u1', v['byteLength'], v.get('byteOffset', 0)); 
            while len(o.b) % 4: o.b.append(0)
            o.v.append({'buffer': 0, 'byteOffset': len(o.b), 'byteLength': len(d)}); o.b += d.tobytes(); im['bufferView'] = len(o.v) - 1
    g['accessors'], g['bufferViews'] = o.a, o.v; g['buffers'] = [{'byteLength': len(o.b), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(o.b)).decode()}]
    f = os.path.join(out, f'modern-proline-{N}{name}.gltf.json'); json.dump(g, open(f, 'w'), separators=(',', ':')); print(os.path.basename(f), 'x %.2f %.2f  y %.2f %.2f' % (LO[0], HI[0], LO[1], HI[1]))

if __name__ == '__main__':
    if sys.argv[2] == 'point':
        CX = {'15': 153.47, '16': 153.99}[N]; v = list(map(float, sys.argv[3:]))
        for a, b in zip(v[::2], v[1::2]): x, y = np.array([CX - a]), np.array([b + 17.24]); print(a, b, '->', round(CX - X(x)[0], 3), round(rooms(x, y)[0] - 17.24, 3))
    else:
        os.makedirs(sys.argv[3], exist_ok=True)
        for part in sys.argv[4:]: convert(sys.argv[2], sys.argv[3], '' if part in ('main', '-main') else part)
