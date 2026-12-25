"""Bathroom windows of the order-form plans (Modern 15 and 16): the wall panels ran across the small window,
only its sill and edges showed on them. Cuts the window out of the panels and lines the edge of the cut.
Windows come from scripts/interior/layout_windows.py. Run from the repo root on unpacked files, then compact.py and pack:

  python3 scripts/fixes/window_in_tiles.py models/modern-proline-15-layout-one.gltf.json CFG_Layout_3 m15_3 [CFG_Layout_x key ...]

scripts/interior/make_layouts.sh does this for new builds. Nothing happens when the panels are open already.
"""
import json, sys, os, base64, struct
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'interior'))
from layout_windows import WIN, SHELL

path, jobs = sys.argv[1], list(zip(sys.argv[2::2], sys.argv[3::2]))
g = json.load(open(path)); assert len(g['buffers']) == 1
buf = bytearray(base64.b64decode(g['buffers'][0]['uri'].split(',', 1)[1]))
CT = {5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
def read(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; f, s = CT[a['componentType']]; n = NC[a['type']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', n * s)
    return [struct.unpack_from('<' + f * n, buf, o + k * st) for k in range(a['count'])]
def add(vals, typ, ctype=5126):
    while len(buf) % 4: buf.append(0)
    o = len(buf); f = CT[ctype][0] * NC[typ]
    for v in vals: buf.extend(struct.pack('<' + f, *v))
    g['bufferViews'].append({'buffer': 0, 'byteOffset': o, 'byteLength': len(buf) - o, 'target': 34963 if typ == 'SCALAR' else 34962})
    a = {'bufferView': len(g['bufferViews']) - 1, 'componentType': ctype, 'count': len(vals), 'type': typ}
    if typ == 'VEC3': a['min'] = [min(v[j] for v in vals) for j in range(3)]; a['max'] = [max(v[j] for v in vals) for j in range(3)]
    g['accessors'].append(a); return len(g['accessors']) - 1

def tiles(top):
    todo = [next(i for i, n in enumerate(g['nodes']) if n.get('name') == top)]
    while todo:
        n = g['nodes'][todo.pop()]; todo += n.get('children', [])
        assert not {'matrix', 'translation', 'rotation', 'scale'} & n.keys()        # these files keep CAD metres: (x, z, -y)
        if 'mesh' in n:
            yield from (p for p in g['meshes'][n['mesh']]['primitives'] if g['materials'][p['material']]['name'] == 'MAT_Bath_Wall')

T = 0.008; done = 0
for part, key in jobs:
    s = SHELL[key[:3]]
    holes = [(side, *w[:4]) for side in 'NS' for w in WIN[key][side] if w[2] > .5]      # panels stand on the long walls only
    for p in tiles(part):
        at = p['attributes']; P, N, U = (read(at[k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')); I = [i[0] for i in read(p['indices'])]
        for side, x0, x1, z0, z1 in holes:
            sg = 1 if side == 'N' else -1; wall = -s[side]; rim = None                  # the room lies at larger z on the N side
            faces = {}; keep = []
            for t in range(0, len(I), 3):
                q = I[t:t + 3]; z = P[q[0]][2]
                flat = all(abs(P[k][2] - z) < 1e-4 for k in q) and min(abs(z - wall), abs(z - wall - sg * T)) < 1e-3
                (faces.setdefault((round(z, 4), N[q[0]][2] > 0, round(min(P[k][0] for k in q), 3), round(max(P[k][0] for k in q), 3), round(min(P[k][1] for k in q), 3), round(max(P[k][1] for k in q), 3)), []) if flat else keep).append(q)
            I = [k for q in keep for k in q]
            for (z, up, a, b, lo, hi), tri in faces.items():
                h0, h1, v0, v1 = max(a, x0), min(b, x1), max(lo, z0), min(hi, z1)
                if h1 - h0 < .005 or v1 - v0 < .005: I += [k for q in tri for k in q]; continue
                q = tri[0]; (ax, ay, _), (bx, by, _), (cx, cy, _) = (P[k] for k in q); D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
                def uv(x, y):
                    r = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / D; w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / D
                    return tuple(U[q[0]][i] + r * (U[q[1]][i] - U[q[0]][i]) + w * (U[q[2]][i] - U[q[0]][i]) for i in (0, 1))
                z = P[q[0]][2]; front = N[q[0]]
                for l, r, o, t in ((a, h0, lo, hi), (h1, b, lo, hi), (h0, h1, lo, v0), (h0, h1, v1, hi)):
                    if r - l < 1e-4 or t - o < 1e-4: continue
                    k = len(P); c = [(l, o), (r, o), (r, t), (l, t)]
                    P += [(x, y, z) for x, y in c]; N += [front] * 4; U += [uv(x, y) for x, y in c]
                    I += [k, k + 1, k + 2, k, k + 2, k + 3] if front[2] > 0 else [k, k + 2, k + 1, k, k + 3, k + 2]
                rim = (h0, h1, v0, v1)
            if not rim: continue
            h0, h1, v0, v1 = rim; a, b = sorted((wall, wall + sg * T)); done += 1
            for n, c in (((1, 0, 0), [(h0, v0, b), (h0, v0, a), (h0, v1, a), (h0, v1, b)]), ((-1, 0, 0), [(h1, v0, a), (h1, v0, b), (h1, v1, b), (h1, v1, a)]),
                         ((0, 1, 0), [(h0, v0, b), (h1, v0, b), (h1, v0, a), (h0, v0, a)]), ((0, -1, 0), [(h0, v1, a), (h1, v1, a), (h1, v1, b), (h0, v1, b)])):
                k = len(P); P += c; N += [n] * 4; U += [(x + z, 1 - y) for x, y, z in c]; I += [k, k + 1, k + 2, k, k + 2, k + 3]
            print(f'{part}: window {side} {h0:.2f}..{h1:.2f} x {v0:.2f}..{v1:.2f} m cut out of the bathroom panels')
        p['attributes'] = {'POSITION': add(P, 'VEC3'), 'NORMAL': add(N, 'VEC3'), 'TEXCOORD_0': add(U, 'VEC2')}; p['indices'] = add([(i,) for i in I], 'SCALAR', 5125)
if done:
    g['buffers'][0] = {'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(buf)).decode(), 'byteLength': len(buf)}
    json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
else: print('nothing to do')
