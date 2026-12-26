"""Move the connected pieces of a part that lie wholly inside a CAD box (e.g. one wall socket).
usage: python3 move_piece.py models/x.gltf.json <node name, its meshes and children> x0 x1 y0 y1 z0 z1 dx dy dz [px py]
Box and shift in CAD metres (x, y, z up) = glTF (x, z, -y); the part must not be turned or scaled.
px py: first turned half round about this point (a switch that moves to a wall facing the other way).
The file must be unpacked (meshopt.mjs unpack) and have one embedded buffer; pack it again afterwards."""
import json, sys, base64, struct

path, name = sys.argv[1:3]
X0, X1, Y0, Y1, Z0, Z1, DX, DY, DZ = map(float, sys.argv[3:12]); TURN = [float(a) for a in sys.argv[12:14]]
g = json.load(open(path)); head, b64 = g['buffers'][0]['uri'].split(',', 1); buf = bytearray(base64.b64decode(b64))
par = {c: i for i, n in enumerate(g['nodes']) for c in n.get('children', [])}
def at(i):
    t = [0, 0, 0]
    while i is not None:
        n = g['nodes'][i]; assert 'matrix' not in n and n.get('rotation', [0, 0, 0, 1])[3] == 1 and set(n.get('scale', [1])) == {1}, n['name']
        t = [a + b for a, b in zip(t, n.get('translation', [0, 0, 0]))]; i = par.get(i)
    return t
def under(i):
    while i is not None:
        if g['nodes'][i].get('name') == name: return True
        i = par.get(i)
    return False
moved = 0
for ni, n in enumerate(g['nodes']):
    if 'mesh' not in n or not under(ni): continue
    t = at(ni)
    for p in g['meshes'][n['mesh']]['primitives']:
        a = g['accessors'][p['attributes']['POSITION']]; v = g['bufferViews'][a['bufferView']]
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', 12)
        P = [struct.unpack_from('<3f', buf, o + k * s) for k in range(a['count'])]
        hit = [k for k, q in enumerate(P) if X0 <= q[0] + t[0] <= X1 and Y0 <= -(q[2] + t[2]) <= Y1 and Z0 <= q[1] + t[1] <= Z1]
        if TURN and hit:
            an = g['accessors'][p['attributes']['NORMAL']]; vn = g['bufferViews'][an['bufferView']]
            on = vn.get('byteOffset', 0) + an.get('byteOffset', 0); sn = vn.get('byteStride', 12); cx, cz = TURN[0] - t[0], -TURN[1] - t[2]
            for k in hit:
                P[k] = (2 * cx - P[k][0], P[k][1], 2 * cz - P[k][2]); nx, ny, nz = struct.unpack_from('<3f', buf, on + k * sn); struct.pack_into('<3f', buf, on + k * sn, -nx, ny, -nz)
        for k in hit: struct.pack_into('<3f', buf, o + k * s, P[k][0] + DX, P[k][1] + DZ, P[k][2] - DY)
        if hit:
            Q = [struct.unpack_from('<3f', buf, o + k * s) for k in range(a['count'])]
            a['min'] = [min(q[c] for q in Q) for c in range(3)]; a['max'] = [max(q[c] for q in Q) for c in range(3)]
            moved += len(hit); print(g['materials'][p['material']]['name'], len(hit), 'of', len(P), 'points moved')
assert moved, 'nothing in the box'
g['buffers'][0]['uri'] = head + ',' + base64.b64encode(bytes(buf)).decode()
json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
