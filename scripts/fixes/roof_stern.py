"""Modern 11, 15, 16: the stern roof around the roof terrace stairs.

  • Modern 16: the stern roof stayed closed over the stairs. As on Modern 11 and 15 the bay above the stairs
    is now open with a terrace and closed without one: its steel sheet becomes CFG_Roof_Sheet_Hatch, the
    piece of the beam above the stairs becomes BeamPatch, the roof plate RoofPatch reaches the beam (two filler
    sheets go) and WallPatch closes the stair recess in the stern wall, all inside CFG_Roof_Closed.
    A 15 cm beam stub that stuck out into the light roof goes too.
  • Modern 15: the last 25 cm of the stern beam sat 11.5 cm too far forward (a notch in the roof edge);
    WallPatch now covers the whole recess (the tip of the stair casing showed through).
  • Modern 11: the last 29 cm of the stern beam had another paint than the frame.

Run once per model from the repo root on an unpacked file, then merge_buffers.py and pack:
  python3 scripts/fixes/roof_stern.py models/modern-proline-16.gltf.json
"""
import json, sys, base64, struct
from collections import defaultdict

CT = {5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
path = sys.argv[1]; g = json.load(open(path)); model = next(m for m in ('11', '15', '16') if f'-{m}.' in path)
buf = bytearray(base64.b64decode(g['buffers'][0]['uri'].split(',', 1)[1])); assert len(g['buffers']) == 1
node = lambda name: next(n for n in g['nodes'] if n.get('name') == name)
mat = lambda name: next(i for i, m in enumerate(g['materials']) if m.get('name') == name)

def loc(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; f, s = CT[a['componentType']]; n = NC[a['type']]
    return a, v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride', n * s), f * n
def read(i):
    a, o, st, f = loc(i); return [struct.unpack_from('<' + f, buf, o + k * st) for k in range(a['count'])]
def add(vals, typ, ctype=5126):
    while len(buf) % 4: buf.append(0)
    o = len(buf); f = CT[ctype][0] * NC[typ]
    for v in vals: buf.extend(struct.pack('<' + f, *v))
    g['bufferViews'].append({'buffer': 0, 'byteOffset': o, 'byteLength': len(buf) - o, 'target': 34963 if typ == 'SCALAR' else 34962})
    a = {'bufferView': len(g['bufferViews']) - 1, 'componentType': ctype, 'count': len(vals), 'type': typ}
    if typ == 'VEC3': a['min'] = [min(v[j] for v in vals) for j in range(3)]; a['max'] = [max(v[j] for v in vals) for j in range(3)]
    g['accessors'].append(a); return len(g['accessors']) - 1

def boxes(name, bs, side, bottom=None):
    """New mesh of CAD boxes (x0, x1, y0, y1, z0, z1), glTF space (x, z, -y), UV in metres as the CAD walls."""
    faces = [((-1, 0, 0), (0, 2, 3, 1)), ((1, 0, 0), (4, 5, 7, 6)), ((0, -1, 0), (0, 1, 5, 4)), ((0, 1, 0), (2, 6, 7, 3)),
             ((0, 0, -1), (0, 4, 6, 2)), ((0, 0, 1), (1, 3, 7, 5))]
    parts = defaultdict(lambda: ([], [], [], []))
    for x0, x1, y0, y1, z0, z1 in bs:
        c = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
        for n, q in faces:
            P, N, U, I = parts[bottom if bottom and n[2] < 0 else side]; b = len(P)
            for k in q:
                x, y, z = c[k]; P.append((x, z, -y)); N.append((n[0], n[2], -n[1]))
                U.append((y, 1 - z) if n[0] else (x, 1 - z) if n[1] else (x, 1 - y))
            a, e, d = (c[q[i]] for i in range(3)); u = [e[i] - a[i] for i in range(3)]; w = [d[i] - a[i] for i in range(3)]
            cr = (u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0])
            I += [b, b + 1, b + 2, b, b + 2, b + 3] if sum(p * r for p, r in zip(cr, n)) > 0 else [b, b + 2, b + 1, b, b + 3, b + 2]
    g['meshes'].append({'name': name, 'primitives': [
        {'attributes': {'POSITION': add(P, 'VEC3'), 'NORMAL': add(N, 'VEC3'), 'TEXCOORD_0': add(U, 'VEC2')},
         'indices': add([(i,) for i in I], 'SCALAR', 5125), 'material': mat(m)} for m, (P, N, U, I) in parts.items()]})
    return len(g['meshes']) - 1
def new_node(name, mesh, parent=None):
    g['nodes'].append({'name': name, 'mesh': mesh}); i = len(g['nodes']) - 1
    node(parent).setdefault('children', []).append(i) if parent else g['scenes'][0]['nodes'].append(i)

def pieces(name, lo, hi):
    """Connected pieces of the CAD layer 'name' that lie inside the CAD box: (primitive, index accessor, triangles, vertices)."""
    for n in g['nodes']:
        if n.get('name') != name or 'mesh' not in n: continue
        assert n['rotation'][0] > .7                                    # node-local (x, -y, -z)
        for p in g['meshes'][n['mesh']]['primitives']:
            P = [(x, -y, -z) for x, y, z in read(p['attributes']['POSITION'])]; I = [i[0] for i in read(p['indices'])]
            par = list(range(len(P))); seen = {}
            def f(a):
                while par[a] != a: par[a] = par[par[a]]; a = par[a]
                return a
            for i, q in enumerate(P):
                k = tuple(round(c, 3) for c in q)
                if k in seen: par[f(i)] = f(seen[k])
                else: seen[k] = i
            for t in range(0, len(I), 3): par[f(I[t])] = f(I[t + 1]); par[f(I[t + 2])] = f(I[t + 1])
            tri = defaultdict(list); vs = defaultdict(list)
            for t in range(0, len(I), 3): tri[f(I[t])].append(t)
            for i in range(len(P)): vs[f(i)].append(i)
            for r, ts in tri.items():
                if all(lo[c] <= P[i][c] <= hi[c] for i in vs[r] for c in range(3)): yield p, ts, vs[r]
def drop(p, ts):
    _, o, st, f = loc(p['indices']); k = read(p['indices'])
    for t in ts:
        for j in range(3): struct.pack_into('<' + f, buf, o + (t + j) * st, k[t][0])      # empty triangle
def edit(p, vs, fn):
    a, o, st, f = loc(p['attributes']['POSITION'])
    for i in vs: struct.pack_into('<' + f, buf, o + i * st, *fn(*struct.unpack_from('<' + f, buf, o + i * st)))
    P = read(p['attributes']['POSITION']); a['min'] = [min(q[c] for q in P) for c in range(3)]; a['max'] = [max(q[c] for q in P) for c in range(3)]

# WallPatch: 3 mm in front of the wall and 1 cm over its edges, so no light line shows around it
patch = lambda x, y, z, face: (face if x > face - .1 else x, y, z + (.01 if z > (-19.3 if model == '15' else -18.6) else -.01))

# Modern 16: the opening differs per plan (open: CAD y 18.21 to 18.78, one and two: 18.065 to 18.896; the door frame of the open
# plan starts at 18.91). Thin: the stair casing starts at x 160.43, a deeper box comes through the wall of the wardrobe room.
# 11 mm in front of the wall: closer, the edges of the opening behind it flicker through.
# A loose strip of cladding under the casing (CAD z 1.194) reached 20 cm into the wardrobe room: it goes.
def loose_strip():
    for n in g['nodes']:
        if n.get('name') != '420-K Ściany' or 'mesh' not in n: continue
        for p in g['meshes'][n['mesh']]['primitives']:
            if g['materials'][p['material']]['name'] != 'MAT_Cabin_Cladding': continue
            P = [(x, -y, -z) for x, y, z in read(p['attributes']['POSITION'])]; I = [i[0] for i in read(p['indices'])]
            ts = [t for t in range(0, len(I), 3) if all(159.99 < P[i][0] < 160.27 and 18.18 < P[i][1] < 18.81 and abs(P[i][2] - 1.194) < .003 for i in I[t:t + 3])]
            if ts: drop(p, ts); print('loose strip', len(ts), 'triangles')
M16_PATCH = (160.440, 160.471, 18.055, 18.903, 1.08, 2.32)
if model == '16' and any(n.get('name') == 'WallPatch' for n in g['nodes']):          # done before: only the wall patch again
    node('WallPatch')['mesh'] = boxes('WallPatch', [M16_PATCH], 'MAT_Cabin_Cladding'); loose_strip(); print('wall patch renewed')
elif model == '16':
    loose_strip()
    X0, X1, Z0, Z1, Y0, Y1 = 160.448, 160.608, 2.293, 2.533, 18.20, 18.80      # stern beam; Y: the stair opening
    out = list(pieces('450-K Belki', (160.29, 14.5, 2.28), (160.62, 19.95, 2.54)))
    print('beam pieces', [len(t) for _, t, _ in out])
    for p, ts, _ in out: drop(p, ts)
    new_node('EXT_Roof_Beam_Stern', boxes('Roof beam stern', [(X0, X1, 14.583, Y0, Z0, Z1), (X0, X1, Y1, 19.886, Z0, Z1)], 'MAT_Frame'))
    new_node('EXT_Roof_Fill', boxes('Roof fill', [(160.298, X0, 17.14, 17.34, Z0, 2.507)], 'MAT_Roof_Terrace'))      # where the stub was
    closed = node('CFG_Roof_Closed'); roots = g['scenes'][0]['nodes']; idx = {n.get('name'): i for i, n in enumerate(g['nodes'])}
    for s in ('EXT_Roof_Sheet_6', 'EXT_Roof_Sheet_7', 'EXT_Roof_Sheet_8'): roots.remove(idx[s])
    for s in ('EXT_Roof_Sheet_7', 'EXT_Roof_Sheet_8'): node(s).pop('mesh'); node(s)['name'] = 'unused'
    node('EXT_Roof_Sheet_6')['name'] = 'CFG_Roof_Sheet_Hatch'; closed['children'].append(idx['EXT_Roof_Sheet_6'])
    node('RoofPatch')['mesh'] = boxes('RoofPatch', [(159.56, X0, Y0, Y1, 2.41, 2.51)], 'MAT_Roof_Cover', 'MAT_Ceiling')
    new_node('BeamPatch', boxes('BeamPatch', [(X0, X1, Y0, Y1, Z0, Z1)], 'MAT_Frame'), 'CFG_Roof_Closed')
    new_node('WallPatch', boxes('WallPatch', [M16_PATCH], 'MAT_Cabin_Cladding'), 'CFG_Roof_Closed')
elif model == '15':
    out = list(pieces('450-K Belki', (159.20, 19.60, 2.28), (159.38, 19.90, 2.54)))
    print('beam pieces', [len(t) for _, t, _ in out])
    for p, _, vs in out: edit(p, vs, lambda x, y, z: (x + .115, y, z))
    new_node('EXT_Roof_Fill', boxes('Roof fill', [(159.208, 159.323, 19.636, 19.89, 2.293, 2.512)], 'MAT_Roof_Cover'))
    out = list(pieces('420-K Ściany', (158.2, 19.0, 1.14), (159.36, 19.64, 2.48)))
    print('casing pieces', [len(t) for _, t, _ in out])
    for p, _, vs in out: edit(p, vs, lambda x, y, z: (min(x, 159.323), y, z))
    for p in g['meshes'][node('WallPatch')['mesh']]['primitives']:
        edit(p, range(g['accessors'][p['attributes']['POSITION']]['count']), lambda x, y, z: patch(x, y, z, 159.326))
elif model == '11':
    for p in g['meshes'][node('WallPatch')['mesh']]['primitives']:
        edit(p, range(g['accessors'][p['attributes']['POSITION']]['count']), lambda x, y, z: patch(x, y, z, 91.874))
    dark = mat('Farba - Ciemnoszary')
    for n in g['nodes']:
        if n.get('name') == '450-K Belki':
            for p in g['meshes'][n['mesh']]['primitives']:
                if p['material'] == dark: p['material'] = mat('MAT_Frame'); print('beam end repainted')

g['buffers'][0] = {'byteLength': len(buf), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(buf)).decode()}
json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
