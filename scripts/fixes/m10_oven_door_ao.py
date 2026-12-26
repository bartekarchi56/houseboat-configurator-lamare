"""Modern 10: the baked shade of the cabinet door behind the oven is black (baked with the oven in front of it).
Points its shade coordinates at the same door of the next cabinet. Run on the unpacked file:
  python3 scripts/fixes/m10_oven_door_ao.py models/modern-proline-10.gltf.json"""
import json, sys, base64, struct
path = sys.argv[1]; g = json.load(open(path)); buf = bytearray(base64.b64decode(g['buffers'][0]['uri'].split(',', 1)[1])); done = 0
def at(p, k):
    a = g['accessors'][p['attributes'][k]]; v = g['bufferViews'][a['bufferView']]; n, s = {'VEC2': 2, 'VEC3': 3}[a['type']], {5126: 4, 5123: 2}[a['componentType']]
    return a['count'], v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride', n * s), n * s
for m in g['meshes']:
    for p in m['primitives']:
        if 'TEXCOORD_1' not in p['attributes']: continue
        n, o, st, _ = at(p, 'POSITION'); P = [struct.unpack_from('<3f', buf, o + i * st) for i in range(n)]
        # front corners of a 60 cm door: x of its sides, 0.101 to 0.654 m high; this mesh is turned: (x, -y, -height)
        near = lambda q, x, y: abs(q[0] - x) < .0008 and abs(q[2] + y) < .002 and abs(q[1] + 15.4605) < .002
        find = lambda x0, x1: [[i for i, q in enumerate(P) if near(q, x, y)] for x, y in ((x0, .654), (x1, .654), (x1, .101), (x0, .101))]
        a, b = find(88.508, 89.106), find(87.908, 88.506)
        if not all(a) or not all(b): continue
        # the corner of the front face itself: the one whose normal looks out
        _, no, ns, _ = at(p, 'NORMAL'); face = lambda c: next(i for i in c if abs(struct.unpack_from('<3f', buf, no + i * ns)[1]) > .9)
        _, uo, us, size = at(p, 'TEXCOORD_1')
        for s, t in zip(b, a): s, t = face(s), face(t); buf[uo + t * us:uo + t * us + size] = buf[uo + s * us:uo + s * us + size]
        done += 1
assert done == 1, done; print('door shade moved')
g['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(bytes(buf)).decode()
json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
