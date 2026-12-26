"""Modern 11: thin light lines on the outer walls. Every wall piece has an end face hidden inside the wall; its edge lies in
the plane of the cladding and shines through as a fine line (white plaster most of all). This cuts away the part of those faces
that is behind closed cladding in every floor plan that shows it; window and door reveals stay. joint_faces.py does the same for
pieces of one node, here the neighbours are in two files. Heights come from rays shot at the cladding on both sides of each seam.
Run on unpacked files:  python3 scripts/fixes/m11_seams.py models/modern-proline-11.gltf.json models/modern-proline-11-layouts.gltf.json
(then compact.py, pack). On the stern it also lines up the wall sheets (one was 0.8 mm further in), puts a narrow strip of cladding
behind the joints so no gap shows the white inside, and makes WallPatch (stair recess, no roof terrace) one sheet without a rim. The outer 7 cm of the recess move to
CFG_Roof_Terrace (EXT_Stair_Recess_Edge): without a roof terrace nothing is left behind the patch to shine through.
Same for the cut ends of the stern beam; BeamPatch loses its end faces and reaches 1 cm into the beam. Coordinates below are viewer metres."""
import json, re, sys, base64, struct
TOP, LINTEL = 3.58, 3.172; ALL, OVER = (1.0, TOP), (LINTEL, TOP)
# seam: heights closed in plan one, two, three
SEAMS = {
  'x+': {-2.916: (OVER, ALL, OVER), -2.914: (OVER, ALL, OVER), -2.867: (OVER,) * 3, -2.464: (OVER,) * 3, -1.874: (ALL, OVER, ALL), -1.867: (ALL, OVER, ALL),
         -1.647: (ALL,) * 3, 3.383: (ALL,) * 3},                                                                   # side with the bathroom window
  'x-': {-3.867: (ALL,) * 3, -3.157: (OVER, OVER, ALL), -3.156: (OVER, OVER, ALL), -1.947: (OVER, OVER, ALL), 1.753: (ALL,) * 3, 3.383: (ALL,) * 3},
  'z': {-1.997: (ALL,) * 3, -1.459: (ALL,) * 3, -0.079: (ALL,) * 3, 1.422: ((1.0, 2.42),) * 3, 2.003: ((1.0, 2.42),) * 3},          # stern; above 2.42 m: stair recess
}
STERN = -4.1168                                                                  # plane of the stern cladding
BACK = {'420-K Ściany': [(-1.9975, 1.08, 3.36), (-.0636, 3.176, 3.36), (1.4208, 1.08, 2.42), (2.0025, 1.08, 2.42)], 'INT_Walls__MAT_Cabin_Cladding': [(-1.46, 1.08, 3.36), (-.08, 1.08, 3.36)]}
PATCH = (STERN - .003, 1.38, 2.043, 2.39, 3.482)                                 # x, z from/to, y from/to: 3 mm in front, 4 cm over the edges
SMALL = {0.053: ((1.0, 2.03), (2.57, TOP)), 1.253: ((1.0, 2.03), (2.57, TOP))}                                    # round the small window
CT = {5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def boxes(axis, at, z_mid, plans):
    """Regions to clear for a face at that place: [(x0, x1, y0, y1, z0, z1)]"""
    if axis == 'z':
        for c, h in SEAMS['z'].items():
            if abs(at - c) < .003: return [(-4.2, -3.87, max(h[p][0] for p in plans), min(h[p][1] for p in plans), -9, 9)] + ([(-4.2, -4.05, 2.42, TOP, -9, 9)] if c > 1 else [])
        if min(abs(at + .063), abs(at - .587)) < .003: return [(-4.2, -4.012, 1.0, TOP, -9, 9)]      # door reveal: behind the black frame
        return []
    z = (2.006, 2.4) if z_mid > 0 else (-2.4, -2.0)
    if z_mid < 0:
        for c, hs in SMALL.items():
            if abs(at - c) < .003: return [(-9, 9, *h, *z) for h in hs]
    for c, h in SEAMS['x+' if z_mid > 0 else 'x-'].items():
        if abs(at - c) < .003: return [(-9, 9, max(h[p][0] for p in plans), min(h[p][1] for p in plans), *z)]
    return []

def split(poly, j, v, sign):
    """Corners (viewer point, attributes) on the wanted side of the plane and on the other."""
    a, b = [], []
    for k, p in enumerate(poly):
        q = poly[(k + 1) % len(poly)]; dp, dq = (p[0][j] - v) * sign, (q[0][j] - v) * sign
        if dp >= 0: a.append(p)
        if dp <= 0: b.append(p)
        if dp * dq < 0:
            t = dp / (dp - dq); m = tuple(tuple(x + t * (y - x) for x, y in zip(s, r)) for s, r in zip(p, q)); a.append(m); b.append(m)
    return a, b

for path in sys.argv[1:]:
    g = json.load(open(path)); assert len(g['buffers']) == 1; buf = bytearray(base64.b64decode(g['buffers'][0]['uri'].split(',', 1)[1])); done = {}
    par = {c: i for i, n in enumerate(g['nodes']) for c in n.get('children', [])}
    def read(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; f, z = CT[a['componentType']]; n = NC[a['type']]
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', n * z)
        return [struct.unpack_from('<' + f * n, buf, o + k * s) for k in range(a['count'])]
    def add(vals, typ, ct=5126):
        while len(buf) % 4: buf.append(0)
        o = len(buf); f = CT[ct][0] * NC[typ]
        for v in vals: buf.extend(struct.pack('<' + f, *v))
        g['bufferViews'].append({'buffer': 0, 'byteOffset': o, 'byteLength': len(buf) - o, 'target': 34963 if typ == 'SCALAR' else 34962})
        a = {'bufferView': len(g['bufferViews']) - 1, 'componentType': ct, 'count': len(vals), 'type': typ}
        if typ == 'VEC3': a['min'] = [min(v[j] for v in vals) for j in range(3)]; a['max'] = [max(v[j] for v in vals) for j in range(3)]
        g['accessors'].append(a); return len(g['accessors']) - 1
    def sheets(n, p, back, quads):
        """Upright sheets of cladding at x, (z0, z1, y0, y1): attributes and texture run on from the largest face in the stern plane."""
        at = p['attributes']; keys = list(at); A = [read(at[k]) for k in keys]; I = [q[0] for q in read(p['indices'])]; W = [look(n)(v) for v in A[keys.index('POSITION')]]
        area = lambda q: (W[q[1]][2] - W[q[0]][2]) * (W[q[2]][1] - W[q[0]][1]) - (W[q[1]][1] - W[q[0]][1]) * (W[q[2]][2] - W[q[0]][2])
        T = max((q for q in (I[t:t + 3] for t in range(0, len(I), 3)) if all(W[k][0] < STERN + .002 for k in q)), key=lambda q: abs(area(q))); d = area(T); a, b, c = (W[k] for k in T)
        for x, z0, z1, y0, y1 in quads:
            k0 = len(A[0])
            for z, y in ((z0, y0), (z1, y0), (z1, y1), (z0, y1)):
                u = ((z - a[2]) * (c[1] - a[1]) - (y - a[1]) * (c[2] - a[2])) / d; v = ((b[2] - a[2]) * (y - a[1]) - (b[1] - a[1]) * (z - a[2])) / d
                for k, l in zip(keys, A): l.append(back((x, y, z)) if k == 'POSITION' else tuple(e + u * (f - e) + v * (h - e) for e, f, h in zip(*(l[j] for j in T))) if k.startswith('TEXCOORD') else l[T[0]])
            I += [k0 + j for j in ((0, 1, 2, 0, 2, 3) if d > 0 else (0, 2, 1, 0, 3, 2))]
        for k, l in zip(keys, A): at[k] = add(l, g['accessors'][at[k]]['type'])
        return I
    turned = lambda n: n.get('name') in ('420-K Ściany', '450-K Belki')                                # the main node is turned upright by its rotation
    look = lambda n: (lambda v: (87.754 - v[0], 1.072 - v[2], -16.86 - v[1])) if turned(n) else (lambda v: (87.754 - v[0], 1.072 + v[1], -16.86 - v[2]))
    unlook = lambda n: (lambda w: (87.754 - w[0], -16.86 - w[2], 1.072 - w[1])) if turned(n) else (lambda w: (87.754 - w[0], w[1] - 1.072, -16.86 - w[2]))
    for n in g['nodes']:                                                             # one plane for the stern, strips behind the joints, the patch
        if 'mesh' not in n or n.get('name') not in (*BACK, 'WallPatch'): continue
        for p in g['meshes'][n['mesh']]['primitives']:
            if g['materials'][p['material']]['name'] != 'MAT_Cabin_Cladding': continue
            P = read(p['attributes']['POSITION'])
            if n['name'] == 'WallPatch':                                              # the room side stays, the rim goes
                X = [look(n)(v)[0] for v in P]; old = [q[0] for q in read(p['indices'])]
                if min(X) > STERN - .001 or max(X) - min(X) < .01 or len(old) < 30: continue
                room = [k for t in range(0, len(old), 3) if min(X[k] for k in old[t:t + 3]) > -3.9 for k in old[t:t + 3]]
                p['indices'] = add([(k,) for k in room + sheets(n, p, unlook(n), [PATCH])[-6:]], 'SCALAR', 5125); g['meshes'][n['mesh']]['primitives'] = [p]; done['WallPatch'] = 1; break
            if turned(n) and any(abs(look(n)(v)[0] - STERN - .002) < 1e-4 for v in P): continue
            p['attributes']['POSITION'] = add([unlook(n)((STERN, *look(n)(v)[1:])) if abs(look(n)(v)[0] - STERN) < .0015 else v for v in P], 'VEC3')
            p['indices'] = add([(k,) for k in sheets(n, p, unlook(n), [(STERN + .002, z - .004, z + .004, a, b) for z, a, b in BACK[n['name']]])], 'SCALAR', 5125); done[n['name'] + ' strips behind joints'] = len(BACK[n['name']])
    moved = []
    for n in g['nodes']:
        if 'mesh' not in n or n.get('name') not in ('450-K Belki', 'BeamPatch'): continue
        for p in g['meshes'][n['mesh']]['primitives']:
            if g['materials'][p['material']]['name'] != 'MAT_Frame': continue
            W = [look(n)(v) for v in read(p['attributes']['POSITION'])]; I = [q[0] for q in read(p['indices'])]
            end = lambda q: all(-4.18 < W[k][0] < -3.99 and 3.3 < W[k][1] < 3.65 for k in q) and any(all(abs(W[k][2] - c) < .003 for k in q) for c in (1.4208, 2.0025))
            T = [I[t:t + 3] for t in range(0, len(I), 3)]; e = [k for q in T if end(q) for k in q]
            if not e: continue
            if n['name'] == '450-K Belki': moved.append({**p, 'attributes': dict(p['attributes']), 'indices': add([(k,) for k in e], 'SCALAR', 5125)})
            p['indices'] = add([(k,) for q in T if not end(q) for k in q], 'SCALAR', 5125); done[n['name'] + ' end faces'] = len(e) // 3
        if n['name'] == 'BeamPatch' and 'BeamPatch end faces' in done:                # 1 cm into the beam at both ends, no gap at the joint
            for p in g['meshes'][n['mesh']]['primitives']:
                p['attributes']['POSITION'] = add([unlook(n)((w[0], w[1], w[2] + (.01 if w[2] > 1.7 else -.01))) for w in map(look(n), read(p['attributes']['POSITION']))], 'VEC3')
    for i, n in enumerate(g['nodes']):
        if 'mesh' not in n: continue
        up = [i]
        while up[-1] in par: up.append(par[up[-1]])
        names = [g['nodes'][k].get('name', '') for k in up]
        main = n.get('name') == '420-K Ściany'
        if not main and not any(q.startswith('INT_Walls') for q in names): continue
        lay = next((m[1] for q in names if (m := re.match(r'CFG_Layout_(\d+)', q))), '123'); plans = [int(d) - 1 for d in lay]
        for k in up[1:] if main else up: assert not {'matrix', 'translation', 'rotation', 'scale'} & g['nodes'][k].keys(), names
        see = look(n)
        for p in g['meshes'][n['mesh']]['primitives']:
            m = g['materials'][p['material']]['name']
            if not re.match('MAT_Cabin_Cladding|Tynk|Beton', m): continue
            at = p['attributes']; keys = list(at); A = [read(at[k]) for k in keys]; I = [q[0] for q in read(p['indices'])]; W = [see(v) for v in A[keys.index('POSITION')]]; out = []; hit = 0; edge = []
            def lay_out(polys, to):
                for poly in polys:
                    k0 = len(W)
                    for c in poly:
                        W.append(c[0])
                        for a, v in zip(A, c[1:]): a.append(v)
                    for k in range(1, len(poly) - 1): to += [k0, k0 + k, k0 + k + 1]
            for t in range(0, len(I), 3):
                q = I[t:t + 3]; r = [(min(W[k][j] for k in q), max(W[k][j] for k in q)) for j in range(3)]; bx = []
                if r[2][1] - r[2][0] < 1e-3 and r[0][0] < -4.10: bx = boxes('z', r[2][0], 0, plans)
                elif r[0][1] - r[0][0] < 1e-3:
                    if r[2][1] > 2.235: bx += boxes('x', r[0][0], 1, plans)
                    if r[2][0] < -2.235: bx += boxes('x', r[0][0], -1, plans)
                if not bx: out += q; continue
                polys = [[(W[k], *(a[k] for a in A)) for k in q]]
                for b in bx:
                    rest = []
                    for poly in polys:
                        for j in range(3):
                            for v, s in ((b[2 * j], -1), (b[2 * j + 1], 1)):
                                if poly:
                                    keep, poly = split(poly, j, v, s)
                                    if len(keep) > 2 and max(max(c[0][d] for c in keep) - min(c[0][d] for c in keep) for d in range(3)) > 0: rest.append(keep)
                        if b[2] == 2.42 and len(poly) > 2: edge.append(poly)
                    polys = [r for r in rest if (lambda e: sum(1 for d in e if d > 1e-5) > 1)([max(c[0][d] for c in r) - min(c[0][d] for c in r) for d in range(3)])]
                hit += 1
                lay_out(polys, out)
            if not hit: continue
            rim = []; lay_out(edge, rim)
            for k, a in zip(keys, A): at[k] = add(a, g['accessors'][at[k]]['type'])
            if rim: moved.append({**p, 'attributes': dict(at), 'indices': add([(k,) for k in rim], 'SCALAR', 5125)})
            p['indices'] = add([(k,) for k in out], 'SCALAR', 5125); done[f'{n.get("name")} (plans {lay}) {m}'] = hit
    if moved:
        g['meshes'].append({'name': 'EXT_Stair_Recess_Edge', 'primitives': moved}); wall = next(n for n in g['nodes'] if n.get('name') == '420-K Ściany' and 'mesh' in n)
        g['nodes'].append({'name': 'EXT_Stair_Recess_Edge', 'mesh': len(g['meshes']) - 1, 'rotation': wall['rotation']})
        top = next(n for n in g['nodes'] if n.get('name') == 'CFG_Roof_Terrace'); assert not {'matrix', 'translation', 'rotation', 'scale'} & top.keys()
        top.setdefault('children', []).append(len(g['nodes']) - 1); done['recess edge with the roof terrace'] = len(moved)
    if not done: print(path, 'nothing to do'); continue
    g['buffers'][0] = {'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(buf)).decode(), 'byteLength': len(buf)}
    json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False); print(path, *(f'\n  {k}: {v}' for k, v in done.items()))
