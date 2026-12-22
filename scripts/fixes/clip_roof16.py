"""Modern 16: the roof is a few long triangles, so "inside the railings" could not follow the railing line and the
grass choice showed as torn stripes. Cut the roof surface at the railing line (CAD x = 154.50): towards the stern
MAT_Roof_Terrace, towards the bow MAT_Roof_Cover. usage: python3 clip_roof16.py ../../models/modern-proline-16.gltf.json"""
import json, sys, base64, struct
path, X = sys.argv[1], 154.50
g = json.load(open(path)); head, b64 = g['buffers'][0]['uri'].split(',', 1); buf = bytearray(base64.b64decode(b64))
def rd(i):
    a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    f = {5121: 'B', 5123: 'H', 5125: 'I', 5126: 'f'}[a['componentType']]; o = bv.get('byteOffset', 0) + a.get('byteOffset', 0); s = bv.get('byteStride', struct.calcsize(f) * n)
    return [struct.unpack_from('<' + f * n, buf, o + k * s) for k in range(a['count'])]
def add(rows, typ, comp, target):
    while len(buf) % 4: buf.append(0)
    o = len(buf); f = {5126: 'f', 5125: 'I'}[comp]
    for r in rows: buf.extend(struct.pack('<' + f * len(r), *r))
    g['bufferViews'].append({'buffer': 0, 'byteOffset': o, 'byteLength': len(buf) - o, 'target': target})
    acc = {'bufferView': len(g['bufferViews']) - 1, 'componentType': comp, 'count': len(rows), 'type': typ}
    if typ == 'VEC3': acc['min'] = [min(r[k] for r in rows) for k in range(3)]; acc['max'] = [max(r[k] for r in rows) for k in range(3)]
    g['accessors'].append(acc); return len(g['accessors']) - 1
prims = {g['materials'][p['material']]['name']: p for n in g['nodes'] if n.get('name') == '460-K Stropy' for p in g['meshes'][n['mesh']]['primitives']}
T, C = prims['MAT_Roof_Terrace'], prims['MAT_Roof_Cover']; keys = ['POSITION', 'NORMAL', 'TEXCOORD_0']; out = {'T': [], 'C': []}
def clip(poly, sign):
    r = []
    for i, a in enumerate(poly):
        b = poly[(i + 1) % len(poly)]; da, db = sign * (a[0] - X), sign * (b[0] - X)
        if da >= 0: r.append(a)
        if da * db < 0: t = da / (da - db); r.append(tuple(p + (q - p) * t for p, q in zip(a, b)))
    return r
for p in (T, C):
    cols = [rd(p['attributes'][k]) for k in keys]; I = [i[0] for i in rd(p['indices'])]; V = [sum(c, ()) for c in zip(*cols)]
    for t in range(0, len(I), 3):
        tri = [V[i] for i in I[t:t + 3]]
        for side, s in (('T', 1), ('C', -1)):
            q = clip(tri, s)
            out[side] += [v for k in range(1, len(q) - 1) for v in (q[0], q[k], q[k + 1])]
for p, side in ((T, 'T'), (C, 'C')):
    v = out[side]; print(side, len(v) // 3, 'triangles')
    p['attributes'] = {'POSITION': add([r[:3] for r in v], 'VEC3', 5126, 34962), 'NORMAL': add([r[3:6] for r in v], 'VEC3', 5126, 34962), 'TEXCOORD_0': add([r[6:8] for r in v], 'VEC2', 5126, 34962)}
    p['indices'] = add([(i,) for i in range(len(v))], 'SCALAR', 5125, 34963)
g['buffers'][0] = {**g['buffers'][0], 'byteLength': len(buf), 'uri': head + ',' + base64.b64encode(bytes(buf)).decode()}
json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
