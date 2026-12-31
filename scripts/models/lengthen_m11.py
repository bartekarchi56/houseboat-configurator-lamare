"""Modern 12 and Modern 14 ProLine from the Modern 11 drawing: the same boat, 1.20 m and 2.40 m longer (order form:
11.20 / 12.40 / 13.60 m, house 7.26 / 8.46 / 9.66 m, same width and height). Everything behind the cut moves astern;
what crosses the cut gets longer with its texture running on, nothing is stretched. The floats get more segments, the
railing of the roof terrace more posts. Side walls, stern wall and elevation panels are left out here: the windows
differ per floor plan, so they come with the plan (scripts/interior/build_layouts.py, build_facade.py).
Run on unpacked files (scripts/meshopt.mjs unpack), then pack the results:
  python3 scripts/models/lengthen_m11.py <folder with the unpacked modern-proline-11*.gltf.json> <12|14> <out folder>     (needs numpy)
"""
import base64, copy, json, os, re, sys
import numpy as np
SRC, N, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
D = {'12': 1.20, '14': 2.40}[N]
DECK = {'12': 1.50, '14': 2.50}[N]          # the roof terrace grows from 4.5 m to 6 m / 7 m (nominal, order form)
MID = {'12': 12, '14': 14}[N]               # middle float segments per side (11 on the Modern 11)
CUT = 87.0
CT = {5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}

def load(f):
    g = json.load(open(f)); return g, [base64.b64decode(b['uri'].split(',', 1)[1]) for b in g['buffers']]
def acc(g, B, i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = NC[a['type']]; d = np.dtype(CT[a['componentType']])
    return np.ndarray((a['count'], n), d, B[v['buffer']], v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride') or n * d.itemsize, d.itemsize)).copy()
def local(n):
    x, y, z, w = n.get('rotation', [0, 0, 0, 1]); t = np.eye(4)
    t[:3, :3] = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]) * np.array(n.get('scale', [1, 1, 1]))
    t[:3, 3] = n.get('translation', [0, 0, 0]); return t
TO_CAD = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)        # glTF (x, z up, -y) -> CAD (x, y, z)

def bits(P, I):
    """connected pieces: one number per triangle"""
    q = np.unique(np.round(P, 3), axis=0, return_inverse=True)[1].ravel(); lab = np.arange(q.max() + 1); T = q[I]
    while True:
        m = lab[T].min(1); new = lab.copy(); np.minimum.at(new, T.ravel(), np.repeat(m, 3)); new = new[new]
        if (new == lab).all(): break
        lab = new
    return lab[T[:, 0]]

def stretch(P, U, I, shift):
    """Triangles as a soup (P, U per corner): corners behind the cut move by shift(x), and the texture runs on at its own
    scale over the longer part and behind it (moved with the corners it would jump there, a line on the floor)."""
    p, u = P[I].astype(float), U[I].astype(float); s = shift(p[..., 0]); moved = np.abs(s).max(1) > 1e-9
    for k in np.flatnonzero(moved):
        e1, e2 = p[k, 1] - p[k, 0], p[k, 2] - p[k, 0]; G = np.array([[e1 @ e1, e1 @ e2], [e1 @ e2, e2 @ e2]])
        if abs(np.linalg.det(G)) < 1e-14: continue
        ab = np.linalg.solve(G, np.array([e1[0], e2[0]])); du = ab[0] * (u[k, 1] - u[k, 0]) + ab[1] * (u[k, 2] - u[k, 0])
        u[k] += s[k][:, None] * du
    p[..., 0] += s; return p, u

def rails(P, U, NN, I):
    """Railing of the roof terrace: bars get longer, the posts of the two long sides stand evenly again."""
    lab = bits(P, I); c = P[I]; lo = {}; hi = {}
    for l in np.unique(lab): v = c[lab == l].reshape(-1, 3); lo[l], hi[l] = v.min(0), v.max(0)
    W0, E0 = 88.47, 91.83; W1, E1 = W0 + D - DECK, E0 + D; soup = []
    side = lambda l: 'N' if lo[l][1] > 18.95 else 'S' if hi[l][1] < 14.72 else ''
    small = lambda l: (hi[l] - lo[l])[0] < .12
    move = lambda x: np.where(x > 90.0, D, D - DECK)
    for l in np.unique(lab):
        t = I[lab == l]
        if small(l) and side(l) and W0 + .2 < (lo[l][0] + hi[l][0]) / 2 < E0 - .2: continue        # posts in between: below
        p, u = stretch(P, U, t, move); soup.append((p, u, NN[t]))
    for sd in 'NS':
        cx = sorted({round(float((lo[l][0] + hi[l][0]) / 2), 1) for l in np.unique(lab) if small(l) and side(l) == sd and W0 + .2 < (lo[l][0] + hi[l][0]) / 2 < E0 - .2})
        src = [cx[0]] + [b for a, b in zip(cx, cx[1:]) if b - a > .25]; src = src[len(src) // 2]
        post = [l for l in np.unique(lab) if small(l) and side(l) == sd and abs((lo[l][0] + hi[l][0]) / 2 - src) < .12]; x0 = np.mean([(lo[l][0] + hi[l][0]) / 2 for l in post])
        t = np.concatenate([I[lab == l] for l in post]); n = int(np.ceil((E1 - W1) / .86)); slope = {'N': .060 / 3.36, 'S': 0}[sd]      # the north rail runs 6 cm outwards towards the stern
        for k in range(1, n):
            x = W1 + (E1 - W1) * k / n; old = W0 + (x - W1) * (E0 - W0) / (E1 - W1); p = P[t].astype(float); p[..., 0] += x - x0; p[..., 1] += slope * (old - x0); soup.append((p, U[t], NN[t]))
    return tuple(np.concatenate([s[k] for s in soup]) for k in range(3))

def floats(P, U, NN, I):
    """Nose, middle segments (each with the joint in front of it), joint and end piece."""
    lab = bits(P, I); c = P[I]; soup = []
    for sd in (-1, 1):
        ls = sorted((l for l in np.unique(lab) if np.sign(c[lab == l][..., 1].mean() - 16.86) == sd), key=lambda l: c[lab == l][..., 0].min())
        x = [c[lab == l][..., 0].min() for l in ls]; assert len(ls) == 25, len(ls); pitch = (x[24] + D - x[2]) / MID
        def put(l, dx, x0=0, f=1): t = I[lab == l]; soup.append(((P[t] - np.array([x0, 0, 0])) * np.array([f, 1, 1]) + np.array([x0 + dx, 0, 0]), U[t], NN[t]))
        put(ls[0], 0); put(ls[23], D); put(ls[24], D)
        for k in range(MID): m = min(k, 10); [put(ls[2 * m + j], x[2] + k * pitch - x[2 + 2 * m], x[2 + 2 * m], pitch / (x[4] - x[2])) for j in (1, 2)]        # a few % longer or shorter, so that they meet
    return tuple(np.concatenate([s[k] for s in soup]) for k in range(3))

def walls(P, I, mat):
    """Modern 11 walls: which triangles stay (front wall, roof-stair recess); the rest comes with the plan."""
    lab = bits(P, I); keep = np.zeros(len(I), bool); c = P[I]
    for l in np.unique(lab):
        t = lab == l; lo, hi = c[t].reshape(-1, 3).min(0), c[t].reshape(-1, 3).max(0)
        if re.search('Beton|tytanowa|Ciemnoszary', mat) and lo[0] > 90.6 and lo[1] > 18.2: keep[t] = not (hi[0] - lo[0] < .01)      # lining of the recess
    front = (c[..., 0].max(1) < 84.386) & ~((np.abs(c[..., 1] - 14.6125) < 2e-3).all(1) | (np.abs(c[..., 1] - 19.1125) < 2e-3).all(1))
    plaster = (np.abs(c[..., 1] - 14.8625) < 2e-3).all(1) | (np.abs(c[..., 1] - 18.8625) < 2e-3).all(1)
    return keep | (front & ~plaster) | ((c[..., 0].max(1) < 84.386) & bool(re.search('krucza|Szk', mat)))

class Out:
    def __init__(s): s.b = bytearray(); s.v = []; s.a = []
    def add(s, x, typ, ct):
        while len(s.b) % 4: s.b.append(0)
        d = np.ascontiguousarray(x, CT[ct]); s.v.append({'buffer': 0, 'byteOffset': len(s.b), 'byteLength': d.nbytes, 'target': 34963 if typ == 'SCALAR' else 34962}); s.b += d.tobytes()
        a = {'bufferView': len(s.v) - 1, 'componentType': ct, 'count': len(d), 'type': typ}
        if typ == 'VEC3': a['min'], a['max'] = d.min(0).tolist(), d.max(0).tolist()
        s.a.append(a); return len(s.a) - 1

def convert(name, drop=()):
    g, B = load(os.path.join(SRC, f'modern-proline-11{name}.gltf.json')); g = copy.deepcopy(g); o = Out(); names = [n.get('name', '') for n in g['nodes']]; par = {c: i for i, n in enumerate(g['nodes']) for c in n.get('children', [])}
    assert not any({'matrix', 'translation', 'rotation', 'scale'} & g['nodes'][p].keys() for p in set(par.values()))
    plain = lambda x: np.where(x > CUT, D, 0.0); rep = []
    for i, n in enumerate(g['nodes']):
        if 'mesh' not in n: continue
        nm = names[i]; up = names[par[i]] if i in par else ''
        if nm in drop or up in drop: del n['mesh']; continue
        M = local(n); R = TO_CAD @ M[:3, :3]; T = TO_CAD @ M[:3, 3]; prims = []
        for q in g['meshes'][n['mesh']]['primitives']:
            P = acc(g, B, q['attributes']['POSITION']).astype(float) @ R.T + T; NN = acc(g, B, q['attributes']['NORMAL']); U = acc(g, B, q['attributes']['TEXCOORD_0']) if 'TEXCOORD_0' in q['attributes'] else np.zeros((len(P), 2)); I = acc(g, B, q['indices']).astype(int).reshape(-1, 3); m = g['materials'][q['material']]['name']
            if nm.startswith('420-K'): I = I[walls(P, I, m)]
            if not len(I): continue
            if nm == 'RoofRails': p, u, nn = rails(P, U, NN, I)
            elif nm.startswith('EXT_Floats'): p, u, nn = floats(P, U, NN, I)
            elif m == 'MAT_Roof_Terrace': (p, u), nn = stretch(P, U, I, lambda x: np.where(x > 90, D, D - DECK)), NN[I]
            else: (p, u), nn = stretch(P, U, I, plain), NN[I]
            p = (p.reshape(-1, 3) - T) @ np.linalg.inv(R).T; V = np.hstack([p, nn.reshape(-1, 3), u.reshape(-1, 2)]).astype('<f4')
            V, idx = np.unique(V, axis=0, return_inverse=True); idx = idx.ravel()
            prims.append({**{k: v for k, v in q.items() if k not in ('attributes', 'indices')}, 'attributes': {'POSITION': o.add(V[:, :3], 'VEC3', 5126), 'NORMAL': o.add(V[:, 3:6], 'VEC3', 5126), **({'TEXCOORD_0': o.add(V[:, 6:], 'VEC2', 5126)} if 'TEXCOORD_0' in q['attributes'] else {})},
                          'indices': o.add(idx[:, None], 'SCALAR', 5123 if len(V) < 65536 else 5125)})
        g['meshes'].append({**g['meshes'][n['mesh']], 'primitives': prims}); n['mesh'] = len(g['meshes']) - 1; rep.append(n['mesh'])
    g['meshes'] = [g['meshes'][k] for k in rep]; at = {k: j for j, k in enumerate(rep)}
    for n in g['nodes']:
        if 'mesh' in n: n['mesh'] = at[n['mesh']]
    # nodes that went away
    keep = [i for i, n in enumerate(g['nodes']) if 'mesh' in n or (n.get('children') and names[i] not in drop)]; new = {i: j for j, i in enumerate(keep)}
    g['nodes'] = [{**g['nodes'][i], **({'children': [new[c] for c in g['nodes'][i]['children'] if c in new]} if 'children' in g['nodes'][i] else {})} for i in keep]
    for s in g['scenes']: s['nodes'] = [new[i] for i in s['nodes'] if i in new]
    g['accessors'], g['bufferViews'] = o.a, o.v; g['buffers'] = [{'byteLength': len(o.b), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(o.b)).decode()}]
    f = os.path.join(OUT, f'modern-proline-{N}{name}.gltf.json'); json.dump(g, open(f, 'w'), separators=(',', ':')); print(f, round(os.path.getsize(f) / 1e6, 2), 'MB')

os.makedirs(OUT, exist_ok=True)
convert('', drop=('CFG_Panel_Grass', 'CFG_Panel_White'))
convert('-floats')
