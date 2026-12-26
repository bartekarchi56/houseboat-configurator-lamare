"""Modern 11: the sloped panel under the roof stairs ran through the outer wall and ended 1 cm behind the cladding; its edge
showed as dotted diagonal lines across the wall and the beam beside the sign. It now ends at the inner wall face.
Run on the unpacked file:  python3 scripts/fixes/m11_stair_panel.py models/modern-proline-11.gltf.json   (then compact.py, pack)"""
import json, sys, base64, struct
path = sys.argv[1]; g = json.load(open(path)); buf = bytearray(base64.b64decode(g['buffers'][0]['uri'].split(',', 1)[1])); INNER, done = -18.863, 0
n = next(n for n in g['nodes'] if n.get('name') == '420-K Ściany')
for p in g['meshes'][n['mesh']]['primitives']:
    if g['materials'][p['material']]['name'] not in ('Farba - Ciemnoszary', 'Farba - Biel tytanowa'): continue
    a = g['accessors'][p['attributes']['POSITION']]; v = g['bufferViews'][a['bufferView']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', 12); P = []
    for k in range(a['count']):
        q = list(struct.unpack_from('<3f', buf, o + k * s))
        if abs(q[1] + 19.103) < .002 and q[0] > 90.6: q[1] = INNER; struct.pack_into('<3f', buf, o + k * s, *q); done += 1
        P.append(q)
    a['min'] = [min(q[i] for q in P) for i in range(3)]; a['max'] = [max(q[i] for q in P) for i in range(3)]
if not done: sys.exit('nothing to do')
g['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(bytes(buf)).decode()
json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False); print(done, 'corners moved')
