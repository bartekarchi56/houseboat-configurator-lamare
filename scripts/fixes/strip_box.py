"""Remove the triangles of one material of a main-model layer whose centre lies in a CAD box.
usage: python3 strip_box.py models/x.gltf.json '320-W Umeblowanie' 'Szkło - Niebieskie' x0 x1 y0 y1 z0 z1
(Archicad layer nodes: node-local = CAD (x, -y, -z)). Run merge_buffers.py afterwards."""
import json, sys, base64, struct

path, layer, material = sys.argv[1:4]
X0, X1, Y0, Y1, Z0, Z1 = map(float, sys.argv[4:10])
g = json.load(open(path))
uri = g['buffers'][0]['uri']; head, b64 = uri.split(',', 1); buf = bytearray(base64.b64decode(b64))
CT = {5121: ('B', 1), 5123: ('H', 2), 5125: ('I', 4)}
def read(i):
    a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; f, s = CT.get(a['componentType'], ('f', 4))
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); st = bv.get('byteStride', n * s)
    return [struct.unpack_from('<' + f * n, buf, off + k * st) for k in range(a['count'])]
node = next(n for n in g['nodes'] if n.get('name') == layer and 'mesh' in n)
mesh = g['meshes'][node['mesh']]; keep = []; gone_total = 0
for p in mesh['primitives']:
    if g['materials'][p['material']]['name'] != material: keep.append(p); continue
    pos = read(p['attributes']['POSITION']); idx = [i[0] for i in read(p['indices'])]
    cad = lambda i: (pos[i][0], -pos[i][1], -pos[i][2])
    tris = [idx[i:i + 3] for i in range(0, len(idx), 3)]
    inside = lambda t: (lambda c: X0 <= c[0] <= X1 and Y0 <= c[1] <= Y1 and Z0 <= c[2] <= Z1)([sum(cad(i)[k] for i in t) / 3 for k in range(3)])
    out = [t for t in tris if not inside(t)]; gone_total += len(tris) - len(out)
    if not out: continue
    if len(out) < len(tris):
        while len(buf) % 4: buf.append(0)
        flat = [i for t in out for i in t]; data = struct.pack('<%dI' % len(flat), *flat)
        g['bufferViews'].append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(data), 'target': 34963}); buf += data
        g['accessors'].append({'bufferView': len(g['bufferViews']) - 1, 'componentType': 5125, 'count': len(flat), 'type': 'SCALAR'})
        p['indices'] = len(g['accessors']) - 1
    keep.append(p)
mesh['primitives'] = keep
g['buffers'][0]['byteLength'] = len(buf); g['buffers'][0]['uri'] = head + ',' + base64.b64encode(bytes(buf)).decode()
json.dump(g, open(path, 'w'), separators=(',', ':'))
print(f'{layer} / {material}: {gone_total} triangles removed')
