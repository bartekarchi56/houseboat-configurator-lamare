"""Make a roof sheet of roof_sheet.py one whole plate over its full extent. Modern 10's stern sheet had a 10 x 40 cm
hole: a part of the CAD stood there when the opening was measured.   Run on an unpacked file:
  python3 one_plate.py models/modern-proline-10.gltf.json CFG_Roof_Sheet_Hatch"""
import json, sys, base64, struct
path, name = sys.argv[1:]; g = json.load(open(path)); buf = bytearray(base64.b64decode(g['buffers'][0]['uri'].split(',', 1)[1]))
p = g['meshes'][next(n for n in g['nodes'] if n.get('name') == name)['mesh']]['primitives'][0]
def at(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]
    return a, v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride', {'VEC3': 12, 'VEC2': 8, 'SCALAR': 4}[a['type']])
a, o, st = at(p['attributes']['POSITION']); u, uo, us = at(p['attributes']['TEXCOORD_0'])
P = [struct.unpack_from('<3f', buf, o + i * st) for i in range(a['count'])]
lo, hi = ([f(q[c] for q in P) for c in range(3)] for f in (min, max)); first = P[:24]; print(name, a['count'] // 24, 'plates -> 1')
mid = [(min(q[c] for q in first) + max(q[c] for q in first)) / 2 for c in range(3)]
for i, q in enumerate(first):
    n = [hi[c] if q[c] > mid[c] else lo[c] for c in range(3)]
    struct.pack_into('<3f', buf, o + i * st, *n); struct.pack_into('<2f', buf, uo + i * us, *n[:2])
for i in p['attributes'].values(): g['accessors'][i]['count'] = 24
g['accessors'][p['indices']]['count'] = 36                      # plates are written one after the other
g['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(bytes(buf)).decode()
json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
