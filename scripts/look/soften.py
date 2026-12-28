"""Soft furniture for the rich look: the sofas and beds of the CAD drawing are plain boxes. This puts upholstered ones in the same
place and size: rounded cushions with piping and stitches, quilted backs and headboards, bedding with folds. Each soft piece is found
by its material and corner count, so it runs on any boat and floor plan; run once on unpacked files, then compact.py and pack.
  python3 scripts/look/soften.py models/x.gltf.json ...          (needs numpy)
Everything is built in CAD metres (x, y, z up); `front` faces -y, turned to where the piece looks."""
import json, re, sys, base64
import numpy as np
rng = np.random.default_rng(11)
FABRIC, STITCH, BED, ACCENT = 'Tkanina - 01', 'INT_Stitch', 'INT_Bedding', 'INT_Accent'
NEW = {STITCH: ('#d9d2c6', .8), BED: ('#e3dfd7', .95), ACCENT: ('#3d4a50', .95), FABRIC: ('#8f8a83', .95)}

class Soft:
    """Collects parts: {material: [(points, triangles)]}, all in one local frame."""
    def __init__(s): s.p = {}
    def add(s, m, V, F): s.p.setdefault(m, []).append((np.asarray(V, float), np.asarray(F, int)))
    def place(s, f, flip=False):
        for l in s.p.values():
            for k, (V, F) in enumerate(l): l[k] = (f(V), F[:, ::-1] if flip else F)
        return s
    def join(s, o):
        for m, l in o.p.items(): s.p.setdefault(m, []).extend(l)
        return s

def quads(n, m, off=0):                                       # grid of n x m points
    i = (np.arange(n - 1)[:, None] * m + np.arange(m - 1)).ravel() + off
    return np.concatenate([np.c_[i, i + m, i + m + 1], np.c_[i, i + m + 1, i + 1]])

def ticks(lo, hi, r, n, seg=3):
    a = r * (1 - np.cos(np.linspace(0, np.pi / 2, seg + 1))) if r else np.zeros(1)
    return np.unique(np.r_[lo + a, np.linspace(lo + r, hi - r, n + 1), hi - a].round(6))

def cushion(S, m, lo, hi, r=.04, face=None, crown=0, quilt=None, piping=None, stitch=None, res=.09, shear=None):
    """Rounded box. face = 'z+', 'y-' …: that side is domed by crown and quilted in upright channels (pitch, depth); piping: sides with a
    cord along their edge; stitch: rows of stitches at these distances from the edge of the face."""
    lo, hi = np.array(lo, float), np.array(hi, float); r = min(r, (hi - lo).min() / 2 * .98); ax = 'xyz'.index(face[0]) if face else None; sg = 1 if face and face[1] == '+' else -1
    c, h = (lo + hi) / 2, (hi - lo) / 2; across = [k for k in range(3) if k != ax]
    def dome(P):                                               # how far the face stands out there
        u = [np.clip(np.abs(P[:, k] - c[k]) / h[k], 0, 1) for k in across]; e = (1 - u[0] ** 4) * (1 - u[1] ** 4); d = crown * (1 - u[0] ** 2.5) * (1 - u[1] ** 2.5)
        if quilt: n = max(1, round(2 * h[across[0]] / quilt[0])); s = (P[:, across[0]] - lo[across[0]]) / (2 * h[across[0]]) * n; d = d - quilt[1] * (1 - np.abs(np.sin(np.pi * s)) ** .55) * np.minimum(1, e * 3)
        return d
    for a in range(3):
        for s in (-1, 1):
            j, k = [q for q in range(3) if q != a]
            def lines(q):
                n = max(2, int(2 * h[q] / res))
                if quilt and a == ax and q == across[0]: n = max(1, round(2 * h[q] / quilt[0])) * 6
                return ticks(lo[q], hi[q], r, n)
            U, V = lines(j), lines(k); P = np.zeros((len(U) * len(V), 3)); P[:, j] = np.repeat(U, len(V)); P[:, k] = np.tile(V, len(U)); P[:, a] = c[a] + s * h[a]
            q = np.clip(P, lo + r, hi - r); d = P - q; d /= np.linalg.norm(d, axis=1)[:, None] + 1e-12; P = q + d * r
            if ax is not None: P[:, ax] += sg * dome(P) * np.clip(d[:, ax] * sg, 0, 1)
            F = quads(len(U), len(V)); n = np.zeros(3); n[a] = s
            if np.dot(np.cross(P[F[0, 1]] - P[F[0, 0]], P[F[0, 2]] - P[F[0, 0]]), n) < 0 if len(F) and False else (s > 0) == (a == 1): F = F[:, ::-1]
            S.add(m, shear(P) if shear else P, F)
    def loop(sd, inset, along):                                # rounded rectangle on a side: points, outward directions
        a = 'xyz'.index(sd[0]); s = 1 if sd[1] == '+' else -1; j, k = [q for q in range(3) if q != a]; w, v = h[j] - r, h[k] - r; pts, out = [], []
        for cx, cy, t0 in ((w, v, 0), (-w, v, 90), (-w, -v, 180), (w, -v, 270)):
            for t in np.radians(np.linspace(t0, t0 + 90, along)): pts.append((cx, cy)); out.append((np.cos(t), np.sin(t)))
        return a, s, j, k, np.array(pts), np.array(out)
    for sd in piping or []:
        a, s, j, k, p, o = loop(sd, 0, 5); q = np.zeros((len(p), 3)); q[:, j] = c[j] + p[:, 0]; q[:, k] = c[k] + p[:, 1]; q[:, a] = c[a] + s * (h[a] - r)
        n = np.zeros_like(q); n[:, j] = o[:, 0]; n[:, k] = o[:, 1]; n[:, a] = s * .8; n /= np.linalg.norm(n, axis=1)[:, None]; tube(S, m, (shear or (lambda x: x))(q + n * (r + .001)), .0042, closed=True)
    for ins in stitch or []:
        a, s, j, k, p, o = loop(face, 0, 4); w = np.maximum(np.abs(p + o * r) - ins, 0) * np.sign(p + o * .001); q = np.zeros((len(w), 3)); q[:, j] = c[j] + w[:, 0]; q[:, k] = c[k] + w[:, 1]
        q = resample(np.r_[q, q[:1]], .0135); q[:, ax] = c[ax] + sg * (h[ax] + dome(q)); dashes(S, (shear or (lambda x: x))(q), ax, sg)

def resample(P, step):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.linspace(0, d[-1], max(2, int(d[-1] / step)))
    return np.c_[tuple(np.interp(t, d, P[:, k]) for k in range(3))]

def dashes(S, P, ax, sg, l=.62, w=.0011, up=.0013):
    a, b = P[:-1], P[:-1] + (P[1:] - P[:-1]) * l; t = b - a; ok = np.linalg.norm(t, axis=1) > 1e-4; a, b, t = a[ok], b[ok], t[ok]; n = np.zeros(3); n[ax] = sg
    side = np.cross(t, n); side = side / np.linalg.norm(side, axis=1)[:, None] * w
    V = np.stack([a - side * 1.6 - n * .001, a - side * .7 + n * up, a + side * .7 + n * up, a + side * 1.6 - n * .001, b - side * 1.6 - n * .001, b - side * .7 + n * up, b + side * .7 + n * up, b + side * 1.6 - n * .001], 1)
    F = np.array([q for i in range(3) for q in ((i, i + 1, i + 5), (i, i + 5, i + 4))]); S.add(STITCH, V.reshape(-1, 3), (F[None] + 8 * np.arange(len(V))[:, None, None]).reshape(-1, 3)[:, ::-1])

def tube(S, m, P, r, closed=False, seg=5):
    T = np.roll(P, -1, 0) - np.roll(P, 1, 0) if closed else np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12
    ref = np.linalg.svd(P - P.mean(0))[2][2]; A = np.cross(T, ref); A /= np.linalg.norm(A, axis=1)[:, None] + 1e-12; B = np.cross(T, A)
    t = np.linspace(0, 2 * np.pi, seg + 1); V = P[:, None] + r * (np.cos(t)[None, :, None] * A[:, None] + np.sin(t)[None, :, None] * B[:, None])
    if closed: V = np.r_[V, V[:1]]
    S.add(m, V.reshape(-1, 3), quads(len(V), seg + 1)[:, ::-1])

def pillow(S, m, at, w, h, t, tilt=0, turn=0, n=17, seed=0):
    """Filled cushion with a pinched edge: lies flat on the ground at `at` when tilt is 0, leans back towards +y when it is 90."""
    u = np.sin(np.linspace(-1, 1, n) * np.pi / 2); U, V = (q.ravel() for q in np.meshgrid(u, u, indexing='ij')); q = np.random.default_rng(seed); wr = sum(np.sin(U * a + V * b + c) for a, b, c in q.uniform(-7, 7, (6, 3))) / 6
    z = t / 2 * ((1 - U ** 2) * (1 - V ** 2)) ** .46 * (1 + .22 * wr); X = U * w / 2 * (1 - .07 * (1 - V ** 2) * U ** 2); Y = V * h / 2 * (1 - .07 * (1 - U ** 2) * V ** 2)
    a, b = np.radians(tilt), np.radians(turn); R = np.array([[np.cos(b), -np.sin(b), 0], [np.sin(b), np.cos(b), 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
    place = lambda P: P @ R.T + np.array(at)
    for s in (1, -1): S.add(m, place(np.c_[X, Y, s * z]), quads(n, n) if s > 0 else quads(n, n)[:, ::-1])
    k = np.r_[np.arange(n) * n, (n - 1) * n + np.arange(1, n), (np.arange(n - 1)[::-1]) * n + n - 1, np.arange(1, n - 1)[::-1]]; tube(S, m, place(np.c_[X, Y, 0 * z][k]), .0035, closed=True)

def blanket(S, m, lo, hi, z, drop, foot=True, seed=3, r=.05, wrinkle=.004, fold=.018, lift=None, res=.042):
    """Duvet or throw over a mattress top (x lo..hi, y lo..hi, height z), hanging down both sides and, with foot, over the end at y lo."""
    q = np.random.default_rng(seed); L = r * np.pi / 2 + max(0, drop - r); x = np.linspace(lo[0] + r - L, hi[0] - r + L, int((hi[0] - lo[0] + 2 * L) / res)); y = np.linspace(lo[1] + r - L if foot else lo[1], hi[1], int((hi[1] - lo[1] + L) / res))
    X, Y = (g.ravel() for g in np.meshgrid(x, y, indexing='ij')); ix = np.clip(X, lo[0] + r, hi[0] - r); iy = np.maximum(Y, lo[1] + r) if foot else Y; d = np.c_[X - ix, Y - iy]; l = np.linalg.norm(d, axis=1); o = d / (l[:, None] + 1e-9)
    over = l > L; l = np.minimum(l, L); arc = np.minimum(l / r, np.pi / 2); out = r * np.sin(arc); down = r * (1 - np.cos(arc)) + np.maximum(0, l - r * np.pi / 2); s = X + Y * 1.3
    hang = np.clip((l - r) / max(L - r, 1e-3), 0, 1); out = out + fold * hang * (np.sin(s * 23 + 1) * .6 + np.sin(s * 11 + 2.3) * .7 + .5); W = 0
    for _ in range(9): a = q.uniform(0, np.pi); k = 2 * np.pi / q.uniform(.16, .6); W = W + (1 - np.abs(np.sin((X * np.cos(a) + Y * np.sin(a)) * k / 2 + q.uniform(0, 6) + .5 * np.sin(X * 5 + Y * 4))) * 2) / 9
    P = np.c_[ix + o[:, 0] * out, iy + o[:, 1] * out, z - down + wrinkle * 3 * W * (1 - .6 * hang)]
    if lift: t = np.clip((Y - lo[1]) / (hi[1] - lo[1]) * 2 - 1, -1, 1); P[:, 2] += lift * (1 - np.abs(t) ** 6) ** .5 * (1 - hang); P[:, :2] += o * (lift * hang)[:, None]
    S.add(m, P, quads(len(x), len(y)))

def sofa(W, D, H, seats, arm, chaise=0, fabric=FABRIC, feet=.06, seat_z=.43, deep=None, scatter=True):
    """Back at y = D, looks to -y, x from 0 to W. The last seat is `chaise` wide and reaches y = 0; the others start at y = D - deep."""
    S = Soft(); deep = deep or D; y0 = D - deep; f = fabric; back = .13; w = (W - 2 * arm - chaise) / (seats - (1 if chaise else 0)); xs = [(arm + i * w, arm + (i + 1) * w, y0) for i in range(seats - (1 if chaise else 0))] + ([(W - arm - chaise, W - arm, 0)] if chaise else [])
    for x in (0, W - arm): cushion(S, f, (x, y0 + .035, feet), (x + arm, D, seat_z + .14), .045, 'z+', .008, piping=('x+', 'x-'))
    cushion(S, f, (arm - .01, D - back, feet), (W - arm + .01, D, H - .03), .045, piping=('y-',))
    base = seat_z - .19
    cushion(S, f, (arm - .01, y0 + .05, feet), (W - arm + .01, D - .02, base), .02)
    if chaise: cushion(S, f, (W - arm - chaise + .005, .03, feet), (W - arm - .005, D - .02, base), .02)
    lean = lambda P: P + np.c_[0 * P[:, 0], (P[:, 2] - seat_z) * .16, 0 * P[:, 0]]
    for x0, x1, y in xs:
        cushion(S, f, (x0 + .002, y + .01, base - .003), (x1 - .002, D - back - .02, seat_z), .05, 'z+', .022, piping=('z+', 'z-'), stitch=(.055, .062))
        cushion(S, f, (x0 + .006, D - back - .17, seat_z + .002), (x1 - .006, D - back - .01, H + .02), .055, 'y-', .03, quilt=(.115, .03), piping=('y-',), shear=lean)
    if scatter:
        pillow(S, ACCENT, (arm + .23, D - back - .27, seat_z + .21), .42, .42, .17, 64, -8, seed=5); pillow(S, BED, (xs[-1][1] - .25, D - back - .27, seat_z + .19), .38, .38, .16, 62, 9, seed=6)
    return S

def headboard(S, lo, hi, f=FABRIC): cushion(S, f, lo, hi, .04, 'y-', .022, quilt=(.14, .03), piping=('y-',), res=.08)

def bed(W, L, H=.98, top=.54, board=True, base=True):
    """Head at y = L, x from 0 to W."""
    S = Soft(); e = .04
    if base: cushion(S, FABRIC, (e, e, .05), (W - e, L - .1, .31), .035, piping=('z+',))
    if board: headboard(S, (.02, L - .14, .05), (W - .02, L - .015, H))
    m0, m1 = e + .03, L - .15; cushion(S, BED, (m0, m0, .28), (W - m0, m1, top - .02), .05, 'z+', .004, piping=('z+', 'z-'))
    blanket(S, BED, (m0 - .012, m0 - .012), (W - m0 + .012, m1 - .52), top + .004, .20)
    blanket(S, BED, (m0 - .012, m1 - .82), (W - m0 + .012, m1 - .50), top + .008, .19, foot=False, lift=.03, seed=8, wrinkle=.003)
    blanket(S, ACCENT, (m0 - .02, m0 + .16), (W - m0 + .02, m0 + .62), top + .012, .23, foot=False, lift=.006, seed=9, fold=.022)
    pw = min(.68, (W - 2 * m0) / 2 - .01)
    for k, s in enumerate((-1, 1) if W > 1.2 else (0,)): pillow(S, BED, (W / 2 + s * pw * .51, m1 - .25, top + .12), pw, .46, .17, 28, s * 3, seed=20 + k)
    if W > 1.2: pillow(S, FABRIC, (W / 2 - .02, m1 - .47, top + .16), .44, .40, .14, 42, 5, seed=31)
    return S

def bunk_piece(S, lo, hi, b):
    """Bedding boxes of bunks and single beds: mattress, duvet or pillow by size."""
    d = hi - lo
    if min(d[0], d[1]) < .5: pillow(S, BED, ((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2] + .075), d[0], d[1], .15, 6 if d[1] < d[0] else 0, 0, seed=int(lo[2] * 100))
    elif d[2] < .148 and hi[2] - b > .10: blanket(S, BED, (lo[0] + .02, lo[1] + .02), (hi[0] - .02, hi[1]), hi[2], min(.10, d[2] + .03), foot=False, r=.03, fold=.004, seed=int(lo[0] * 10))
    else: cushion(S, BED, lo, hi, .045, 'z+', .006, piping=('z+', 'z-'))

CT = {5121: '<u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def run(path):
    g = json.load(open(path)); assert len(g['buffers']) == 1; buf = bytearray(base64.b64decode(g['buffers'][0]['uri'].split(',', 1)[1])); done = []
    def rd(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = NC[a['type']]; return np.frombuffer(bytes(buf), CT[a['componentType']], a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
    def put(x, typ, ct):
        while len(buf) % 4: buf.append(0)
        x = np.asarray(x, CT[ct]); o = len(buf); buf.extend(x.tobytes()); g['bufferViews'].append({'buffer': 0, 'byteOffset': o, 'byteLength': len(buf) - o, 'target': 34963 if typ == 'SCALAR' else 34962})
        a = {'bufferView': len(g['bufferViews']) - 1, 'componentType': ct, 'count': len(x), 'type': typ}
        if typ == 'VEC3': a['min'], a['max'] = x.min(0).tolist(), x.max(0).tolist()
        g['accessors'].append(a); return len(g['accessors']) - 1
    def material(name):
        for i, m in enumerate(g['materials']):
            if m['name'] == name: return i
        c = [((int(NEW[name][0][k:k + 2], 16) / 255 + .055) / 1.055) ** 2.4 for k in (1, 3, 5)]
        g['materials'].append({'name': name, 'pbrMetallicRoughness': {'baseColorFactor': [*c, 1], 'metallicFactor': 0, 'roughnessFactor': NEW[name][1]}}); return len(g['materials']) - 1
    for n in list(g['nodes']):
        if 'mesh' not in n: continue
        turned = abs(n.get('rotation', [0])[0]) > .5; mesh = g['meshes'][n['mesh']]; keep, S = [], Soft(); cad = lambda P: np.c_[P[:, 0], -P[:, 1], -P[:, 2]] if turned else np.c_[P[:, 0], -P[:, 2], P[:, 1]]
        soft = [p for p in mesh['primitives'] if re.match(r'Tkanina|MAT_Sofa|INT_Bedding$', g['materials'][p['material']]['name'])]
        if not soft or mesh.get('extras', {}).get('soft'): continue
        for p in mesh['primitives']:
            name = g['materials'][p['material']]['name']; mixed = turned and re.match('Farba - (Ciemnoszary|Biel tytanowa)$', name)      # Modern 9: sofa and mattress in painted materials
            if p not in soft and not mixed: keep.append(p); continue
            P = cad(rd(p['attributes']['POSITION']).astype(float)); I = rd(p['indices']).ravel().astype(int); k, inv = np.unique(P.round(3), axis=0, return_inverse=True); inv = inv.ravel(); up = np.arange(len(k))
            def top(i):
                while up[i] != i: up[i] = up[up[i]]; i = up[i]
                return i
            for a, b, c in inv[I].reshape(-1, 3): r = top(a); up[top(b)] = r; up[top(c)] = r
            root = np.array([top(i) for i in range(len(k))]); bits = [k[root == q] for q in np.unique(root)]; bits = [b for b in bits if np.ptp(b, axis=0).max() > .2]; box = lambda b: (b.min(0), b.max(0))
            if mixed:
                seat = [b for b in bits if len(b) > 1300]; gone = seat + [b for b in bits if len(b) == 278 and abs(np.ptp(b[:, 2]) - .2) < .02]
                if gone:
                    out = {tuple(v) for b in gone for v in b}; T = I.reshape(-1, 3); T = T[[tuple(k[inv[t[0]]]) not in out for t in T]]; p['indices'] = put(T.reshape(-1, 1), 'SCALAR', 5125); done.append(f'{len(gone)} pieces out of {name}')
                if seat: lo, hi = box(np.concatenate(seat)); S.join(sofa(hi[0] - lo[0], hi[1] - lo[1] + .07, .68, 2, .14, seat_z=.40).place(lambda V: V + [lo[0], lo[1] - .07, 0])); done.append('sofa')
                keep.append(p); continue
            lo, hi = box(np.concatenate(bits))
            if name == 'Tkanina - 02': done.append('mattress'); continue                                              # comes with the bed
            if name == 'MAT_Sofa': seats = (len(bits) - 2) // 2; S.join(sofa(hi[0] - lo[0], hi[1] - lo[1], .80, seats, .15, fabric='MAT_Sofa').place(lambda V: V + [lo[0], lo[1], 0])); done.append(f'sofa {seats} seats'); continue
            if name == BED:
                b0 = min(b[:, 2].min() for b in bits)
                for b in bits: q0, q1 = box(b); under = min((c[:, 2].min() for c in bits if abs(c[:, 0].mean() - q0[0]) < 2.2 and 0 <= q0[2] - c[:, 2].min() < .25), default=q0[2]); bunk_piece(S, q0, q1, under)
                done.append(f'{len(bits)} pieces of bedding'); continue
            for b in bits:
                q0, q1 = box(b); d = q1 - q0; hz = b[b[:, 2] > q1[2] - .02].mean(0); c = (q0 + q1) / 2
                if len(b) > 3000:                                                                                   # corner sofa
                    f = d[0] / 2.30; T = sofa(d[0], d[1], .74, 3, .15 * f, chaise=.70 * f, deep=.90 * f * (1 if f < 1.02 else .99)); back = hz[1] > c[1]
                    S.join(T.place((lambda V: V + [q0[0], q0[1], 0]) if back else (lambda V: np.c_[V[:, 0] + q0[0], q1[1] - V[:, 1], V[:, 2]]), flip=not back)); done.append('corner sofa')
                elif len(b) > 1300 or len(b) < 240 and len(b) != 96: done.append(f'left out: {len(b)} corners')      # frame under the corner sofa
                elif len(b) == 96:
                    if d[2] > .7: headboard(S, q0 - [0, .03, 0], q1)
                    else: cushion(S, FABRIC, q0, q1, .035, piping=('z+',))
                    done.append('single bed')
                elif len(b) > 1000:                                                                                 # double bed: the headboard side
                    v = (hz - c)[:2]; a = int(abs(v[1]) > abs(v[0])); s = np.sign(v[a]); w, l = d[1 - a], d[a]; T = bed(w, l)
                    if a: S.join(T.place((lambda V: V + [q0[0], q0[1], 0]) if s > 0 else (lambda V: np.c_[q1[0] - V[:, 0], q1[1] - V[:, 1], V[:, 2]])))
                    else: S.join(T.place((lambda V: np.c_[q0[0] + V[:, 1], q1[1] - V[:, 0], V[:, 2]]) if s > 0 else (lambda V: np.c_[q1[0] - V[:, 1], q0[1] + V[:, 0], V[:, 2]])))
                    done.append(f'bed {w:.2f}')
        prims = keep
        for m, l in S.p.items():
            off = 0; Vs, Fs = [], []
            for V, F in l: Vs.append(V); Fs.append(F + off); off += len(V)
            V, F = np.concatenate(Vs), np.concatenate(Fs); w, inv = np.unique(V.round(5), axis=0, return_inverse=True); inv = inv.ravel(); F = inv[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
            fn = np.cross(w[F[:, 1]] - w[F[:, 0]], w[F[:, 2]] - w[F[:, 0]]); N = np.zeros_like(w)
            for k in range(3): np.add.at(N, F[:, k], fn)
            N /= np.linalg.norm(N, axis=1)[:, None] + 1e-15; back = (lambda P: np.c_[P[:, 0], -P[:, 1], -P[:, 2]]) if turned else (lambda P: np.c_[P[:, 0], P[:, 2], -P[:, 1]])
            uv = np.c_[w[:, 0] + w[:, 1] * .3, w[:, 2] + w[:, 1]]
            prims = prims + [{'attributes': {'POSITION': put(back(w), 'VEC3', 5126), 'NORMAL': put(back(N), 'VEC3', 5126), 'TEXCOORD_0': put(uv, 'VEC2', 5126)}, 'indices': put(F.reshape(-1, 1), 'SCALAR', 5125), 'material': material(m)}]; done.append(f'{m}: {len(F)} triangles')
        if prims: mesh['primitives'] = prims; mesh.setdefault('extras', {})['soft'] = 1
        else: mesh['extras'] = {'soft': 1}; n.pop('mesh')
    g['buffers'][0] = {'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(buf)).decode(), 'byteLength': len(buf)}
    json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False); print(path, *done, sep='\n   ')
if __name__ == '__main__':
    for f in sys.argv[1:]: run(f)
