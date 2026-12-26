"""Modern 11: the CAD sign LA MARE (0.75 m wide) is wider than the wall between the big stern window of plans 1 and 2 and
the corner post (0.69 m), so its L stood on the glass. Both signs become 0.56 m wide, in the middle of that wall.
Run on the unpacked file:  python3 scripts/fixes/m11_sign.py models/modern-proline-11.gltf.json   (then compact.py, pack)"""
import json, sys, base64, struct
path = sys.argv[1]; g = json.load(open(path)); buf = bytearray(base64.b64decode(g['buffers'][0]['uri'].split(',', 1)[1]))
n = next(n for n in g['nodes'] if n.get('name') == '320-W Umeblowanie')
p = next(p for p in g['meshes'][n['mesh']]['primitives'] if g['materials'][p['material']]['name'] == 'Metal - Stal')     # only the letters
a = g['accessors'][p['attributes']['POSITION']]; v = g['bufferViews'][a['bufferView']]; lo, hi = a['min'], a['max']
if hi[0] - lo[0] < .7: sys.exit('nothing to do')
WIDTH, MID = .56, 91.265; f = WIDTH / (hi[0] - lo[0]); cx, cz = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2
o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', 12); P = []
for k in range(a['count']):
    x, y, z = struct.unpack_from('<3f', buf, o + k * s); q = (MID + (x - cx) * f, y, cz + (z - cz) * f); struct.pack_into('<3f', buf, o + k * s, *q); P.append(q)
a['min'] = [min(q[i] for q in P) for i in range(3)]; a['max'] = [max(q[i] for q in P) for i in range(3)]
g['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(bytes(buf)).decode()
json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False); print('sign', a['min'], a['max'])
