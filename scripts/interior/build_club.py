"""The La Mare Club interior of Modern 16 ProLine, from photos of the boat in Bydgoszcz: dark striped wood panels with narrow smoked
mirrors and gold edges on the walls between the windows, a warm light line under the ceiling, light under the wall cupboards, a black
light track, and a wooden bar with a flat worktop. One set per floor plan, inside the plan's own CFG_Layout_ group.
  CFG_Club        wall panels and light lines (choice "Interior style")
  CFG_Bar_Wood    the bar of the open plan (choice "Bar counter"); the drawn one is CFG_Bar_White (scripts/fixes/split_bar16.py)
  CFG_Lamp_Track  light track (choice "Bar lamp")
CAD metres (x to the stern, y north, z up). Run: python3 scripts/interior/build_club.py models/modern-proline-16-club.gltf.json"""
import sys, json, base64
import numpy as np
C, S, N = 2.408, 14.883, 19.636                       # just under the ceiling; inner faces of the side walls
WOOD, MIRROR, GOLD, LED, GLOW, BLACK, BAR, TOP = 'MAT_Club_Panel', 'MAT_Club_Mirror', 'INT_Gold', 'INT_Club_LED', 'INT_Club_Glow', 'INT_Black_Metal', 'MAT_Island', 'MAT_Worktop'
warm = [1, .43, .17]
MATS = {WOOD: ('#3d302a', .5, 0), MIRROR: ('#3a332d', .06, 1), GOLD: ('#b98d4c', .3, 1), BLACK: ('#17171a', .5, .4), BAR: ('#3d302a', .5, 0), TOP: ('#e6e3dc', .35, 0)}
parts, seed = {}, [0]
def add(node, m, P, F, uv, col=None):
    P, F = np.asarray(P, float), np.asarray(F, int); T = P[F]; n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.linalg.norm(n, axis=1)[:, None]
    parts.setdefault((node, m), []).append((T.reshape(-1, 3), np.repeat(n, 3, 0), np.asarray(uv, float)[F].reshape(-1, 2), None if col is None else np.asarray(col, float)[F].reshape(-1)))
def quad(node, m, a, b, c, d, uv): add(node, m, [a, b, c, d], [[0, 1, 2], [0, 2, 3]], uv)
def box(node, m, lo, hi, r=0.0, shift=0.0):
    """Box with bevelled edges; texture in metres, upright on the sides."""
    lo, hi = np.array(lo, float), np.array(hi, float); r = min(r, *(hi - lo) / 2.01)
    sg = np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]]); K = {}
    c, h = (lo + hi) / 2, (hi - lo) / 2
    def face(ax, s):
        a, b = [(1, 2), (2, 0), (0, 1)][ax]; P = np.zeros((4, 3)); P[:, ax] = c[ax] + s * h[ax]
        P[:, a] = c[a] + sg[:, 0] * (h[a] - r); P[:, b] = c[b] + sg[:, 1] * (h[b] - r); return P if s > 0 else P[::-1]
    def uvs(P, ax): u = P[:, [(1, 2), (0, 2), (0, 1)][ax]].copy(); u[:, 0] += shift; return u
    for ax in range(3):
        for s in (1, -1): P = face(ax, s); add(node, m, P, [[0, 1, 2], [0, 2, 3]], uvs(P, ax))
    if r <= 0: return
    for ax in range(3):                                                                              # edges along ax, then corners
        a, b = (ax + 1) % 3, (ax + 2) % 3
        for sa in (1, -1):
            for sb in (1, -1):
                P = np.zeros((4, 3)); P[:, ax] = c[ax] + np.array([-1, 1, 1, -1]) * (h[ax] - r)
                P[:, a] = c[a] + sa * (h[a] - np.array([0, 0, r, r])); P[:, b] = c[b] + sb * (h[b] - np.array([r, r, 0, 0]))
                if np.dot(np.cross(P[1] - P[0], P[2] - P[0]), P.mean(0) - c) < 0: P = P[::-1]
                add(node, m, P, [[0, 1, 2], [0, 2, 3]], uvs(P, a))
    for sx in (1, -1):
        for sy in (1, -1):
            for sz in (1, -1):
                s = np.array([sx, sy, sz]); P = c + s * (h - r * (1 - np.eye(3)))
                if np.dot(np.cross(P[1] - P[0], P[2] - P[0]), s) < 0: P = P[::-1]
                add(node, m, P, [[0, 1, 2]], uvs(P, 0))

class Wall:
    """A wall face: along(t, d, z) = point at t along the wall, d in front of it."""
    def __init__(s, side, at=None): s.side = side; s.at = {'S': S, 'N': N}.get(side, at); s.i = 1 if side == 'S' else -1
    def pt(s, t, d, z): return (t, s.at + s.i * d, z) if s.side in 'SN' else (s.at - d, t, z)
    def box(s, node, m, t0, t1, d0, d1, z0, z1, r=0.0, shift=0.0):
        a, b = np.array(s.pt(t0, d0, z0)), np.array(s.pt(t1, d1, z1)); box(node, m, np.minimum(a, b), np.maximum(a, b), r, shift)
    def glow(s, node, t0, t1, z0, z1, k, d=.0095, n=10):
        f = np.linspace(0, 1, n + 1); P = [s.pt(t, d, z1 - (z1 - z0) * q) for q in f for t in (t0, t1)]; al = np.repeat(k * (1 - f) ** 2.2, 2)
        F = np.array([[2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1] for i in range(n)]); F = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
        T = np.array(P)[F[0]]; want = np.array(s.pt(0, 1, 0)) - np.array(s.pt(0, 0, 0))
        if np.dot(np.cross(T[1] - T[0], T[2] - T[0]), want) < 0: F = F[:, ::-1]
        add(node, GLOW, P, F, np.zeros((len(P), 2)), al)
    def panels(s, node, t0, t1, mirrors=True):
        """Boards about 90 cm wide with 22 cm mirrors between them, a gold edge on both sides of each."""
        L = t1 - t0; k = max(0, round((L - .9) / 1.12)) if mirrors else 0; w = (L - .22 * k) / (k + 1); t = t0
        for i in range(k + 1):
            seed[0] += 1; s.box(node, WOOD, t, t + w, .0005, .005, 0, C, 0, seed[0] * .437)
            s.box(node, BLACK, t + .004, t + w - .004, .005, .0085, 2.17, 2.182)                       # rail for pictures
            for e in (t + .002, t + w - .002): s.box(node, GOLD, e - .002, e + .002, .004, .0075, 0, C)
            if i < k: s.box(node, MIRROR, t + w, t + w + .22, .0005, .004, 0, C)
            t += w + .22
    def light(s, node, t0, t1): s.box(node, LED, t0, t1, 0, .009, C - .011, C)

def plan(tag, group, led, runs, track):
    node = f'{group}/CFG_Club__{tag}'
    for w, a, b in led:
        w.light(node, a, b); x = a                                                                    # low glow over the windows, a long one on the boards
        for _, p, q in sorted([r[:3] for r in runs if r[0] is w], key=lambda r: r[1]):
            if p > x: w.glow(node, x, p, 2.115, C - .004, .34)
            w.glow(node, p, q, 1.95, C - .004, .42); x = q
        if x < b - .01: w.glow(node, x, b, 2.115, C - .004, .34)
    for r in runs: r[0].panels(node, r[1], r[2], *r[3:])
    x0, x1, heads = track; n = f'{group}/CFG_Lamp_Track__{tag}'; y = 18.62
    box(n, BLACK, (x0, y - .011, 2.372), (x1, y + .011, 2.390), .002)
    for x in np.linspace(x0 + .15, x1 - .15, max(2, round((x1 - x0) / 1.6) + 1)): box(n, BLACK, (x - .015, y - .008, 2.389), (x + .015, y + .008, C))   # brackets
    for x in heads:
        box(n, BLACK, (x - .13, y - .021, 2.292), (x + .13, y + .021, 2.374), .003); box(n, LED + '_Soft', (x - .12, y - .015, 2.2885), (x + .12, y + .015, 2.2925))
def under_cupboard(tag, group, x, front, y0, y1, z=1.50):
    n = f'{group}/CFG_Club__{tag}'; w = Wall('X', x); box(n, LED + '_Soft', (front, y0 + .03, z - .007), (front + .014, y1 - .03, z)); w.glow(n, y0, y1, z - .42, z - .002, .5, d=.004)

SW, NW = Wall('S'), Wall('N'); K = Wall('X', 157.65); X1, X2 = Wall('X', 155.39), Wall('X', 153.25)
plan('Rooms', 'CFG_Layout_Rooms', [(SW, 148.50, 156.82), (NW, 148.50, 157.04)], [(SW, 153.725, 156.82), (NW, 153.725, 157.04), (K, 15.902, 16.368, False), (Wall('X', 157.625), 18.725, 18.825, False)], (148.95, 156.0, (149.7, 151.3, 152.9, 154.5)))
plan('One', 'CFG_Layout_2', [(SW, 148.50, 154.08), (NW, 148.50, 151.89), (X1, 15.81, 17.815)], [(SW, 151.05, 154.08), (NW, 151.05, 151.89), (X1, 15.81, 17.815)], (148.95, 153.9, (149.7, 151.3, 152.9)))
plan('Two', 'CFG_Layout_1', [(SW, 148.50, 151.95), (NW, 148.50, 151.90), (X2, 15.81, 17.815)], [(SW, 151.05, 151.95), (NW, 151.05, 151.90), (X2, 15.81, 17.815)], (148.95, 151.75, (149.7, 151.1)))
under_cupboard('Rooms', 'CFG_Layout_Rooms', 158.25, 157.90, 16.92, 18.72); under_cupboard('One', 'CFG_Layout_2', 155.387, 155.05, 17.83, 19.62); under_cupboard('Two', 'CFG_Layout_1', 153.247, 152.91, 17.83, 19.62)
b = 'CFG_Layout_Rooms/CFG_Bar_Wood__Rooms'
box(b, BAR, (156.47, 16.67, .07), (156.99, 18.73, .90), .002); box(b, BLACK, (156.51, 16.71, 0), (156.95, 18.69, .07)); box(b, TOP, (156.42, 16.61, .90), (157.04, 18.79, .94), .004)

# ---------------------------------------------------------------- glTF (y up)
def lin(h): c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255; return [round(float(v), 5) for v in np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)]
g = {'asset': {'version': '2.0', 'generator': 'build_club.py'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'materials': [], 'accessors': [], 'bufferViews': [], 'extensionsUsed': ['KHR_materials_emissive_strength']}
data, mats, groups = bytearray(), {}, {}
def acc(a, t, target=34962):
    a = np.ascontiguousarray(a); g['bufferViews'].append({'buffer': 0, 'byteOffset': len(data), 'byteLength': a.nbytes, 'target': target}); data.extend(a.tobytes()); data.extend(b'\0' * (-len(data) % 4))
    g['accessors'].append({'bufferView': len(g['bufferViews']) - 1, 'componentType': 5126 if a.dtype == np.float32 else 5125, 'count': len(a), 'type': t, **({'min': a.min(0).tolist(), 'max': a.max(0).tolist()} if t == 'VEC3' else {})}); return len(g['accessors']) - 1
def material(m):
    if m not in mats:
        mats[m] = len(mats)
        if m.startswith(LED): d = {'name': m, 'pbrMetallicRoughness': {'baseColorFactor': [0, 0, 0, 1], 'metallicFactor': 0, 'roughnessFactor': 1}, 'emissiveFactor': [1, .84, .62] if 'Soft' in m else [1, .60, .34], 'extensions': {'KHR_materials_emissive_strength': {'emissiveStrength': 3.2}}}
        elif m == GLOW: d = {'name': m, 'alphaMode': 'BLEND', 'pbrMetallicRoughness': {'baseColorFactor': [0, 0, 0, 1], 'metallicFactor': 0, 'roughnessFactor': 1}, 'emissiveFactor': warm}
        else: h, r, k = MATS[m]; d = {'name': m, 'pbrMetallicRoughness': {'baseColorFactor': [*lin(h), 1], 'metallicFactor': k, 'roughnessFactor': r}}
        g['materials'].append(d)
    return mats[m]
for (path, m), L in parts.items():
    P, n, uv = (np.concatenate([l[i] for l in L]) for i in range(3)); V = np.c_[P, n, uv]; col = np.concatenate([l[3] for l in L]) if L[0][3] is not None else None
    if col is not None: V = np.c_[V, col]
    V, ix = np.unique(V.round(5), axis=0, return_inverse=True); up = lambda a: np.c_[a[:, 0], a[:, 2], -a[:, 1]].astype(np.float32)
    at = {'POSITION': acc(up(V[:, :3]), 'VEC3'), 'NORMAL': acc(up(V[:, 3:6]), 'VEC3'), 'TEXCOORD_0': acc((V[:, 6:8] * [1, -1]).astype(np.float32), 'VEC2')}
    if col is not None: at['COLOR_0'] = acc(np.c_[np.ones((len(V), 3)), V[:, 8]].astype(np.float32), 'VEC4')
    g['meshes'].append({'name': m, 'primitives': [{'attributes': at, 'indices': acc(ix.ravel().astype(np.uint32), 'SCALAR', 34963), 'material': material(m)}]})
    top, name = path.split('/'); name = name.split('__')[0]
    if top not in groups: g['nodes'].append({'name': top, 'children': []}); groups[top] = len(g['nodes']) - 1; g['scenes'][0]['nodes'].append(groups[top])
    if path not in groups: g['nodes'].append({'name': name, 'children': []}); groups[path] = len(g['nodes']) - 1; g['nodes'][groups[top]]['children'].append(groups[path])
    g['nodes'].append({'name': f'{name}_{m}', 'mesh': len(g['meshes']) - 1}); g['nodes'][groups[path]]['children'].append(len(g['nodes']) - 1)
g['buffers'] = [{'byteLength': len(data), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(data).decode()}]
json.dump(g, open(sys.argv[1], 'w'), separators=(',', ':')); print(len(g['nodes']), 'nodes', sum(a['count'] for a in g['accessors'] if a['type'] == 'SCALAR') // 3, 'triangles')
