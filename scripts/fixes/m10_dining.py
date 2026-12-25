"""Modern 10, plan 2: dining chairs clear of the large fridge (it stands at the end of the kitchen, x 86.95..87.52).
Set A (helm outside): both chairs pushed 15 cm further under the table. Set B (helm inside): the two chairs
turned round the table, 55 and 30 degrees towards the middle of the room; one stood right where the fridge goes.
build_m10_interior.py has the same positions. Run once on the unpacked file, then pack:
  python3 scripts/fixes/m10_dining.py models/modern-proline-10-interior.gltf.json"""
import json, sys, base64, struct, math
path = sys.argv[1]; g = json.load(open(path)); assert len(g['buffers']) == 1
head, b64 = g['buffers'][0]['uri'].split(',', 1); buf = bytearray(base64.b64decode(b64))
par = {c: i for i, n in enumerate(g['nodes']) for c in n.get('children', [])}
def inside(i, name):
    while i is not None:
        n = g['nodes'][i]; assert not {'matrix', 'translation', 'rotation', 'scale'} & n.keys()
        if n.get('name') == name: return True
        i = par.get(i)
    return False
def view(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]
    return a, v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride', 12)
def turn(q, deg, c=(0, 0)):              # CAD plan (x, y) = glTF (x, -z)
    x, y = q[0] - c[0], -q[2] - c[1]; s, k = math.sin(math.radians(deg)), math.cos(math.radians(deg))
    return (c[0] + x * k - y * s, q[1], -(c[1] + x * s + y * k))
T = (86.62, 15.50)                       # table of set B
JOBS = [('CFG_Dining_A', lambda x, y: x > 86.47, lambda q: (q[0] - .15, q[1], q[2]), 0),
        ('CFG_Dining_A', lambda x, y: x < 85.82, lambda q: (q[0] + .15, q[1], q[2]), 0),
        ('CFG_Dining_B', lambda x, y: x > 86.94, lambda q: turn(q, 55, T), 55),
        ('CFG_Dining_B', lambda x, y: y > 15.82, lambda q: turn(q, 30, T), 30)]
for ni, n in enumerate(g['nodes']):
    if 'mesh' not in n: continue
    for p in g['meshes'][n['mesh']]['primitives']:
        if 'Table_Top' in g['materials'][p['material']]['name']: continue
        (a, o, s), (_, no, ns) = view(p['attributes']['POSITION']), view(p['attributes']['NORMAL']); hits = []
        P = [struct.unpack_from('<3f', buf, o + k * s) for k in range(a['count'])]
        for name, test, move, deg in JOBS:
            if inside(ni, name): hits += [(k, move, deg) for k, q in enumerate(P) if test(q[0], -q[2])]
        assert len({k for k, *_ in hits}) == len(hits)
        for k, move, deg in hits:
            struct.pack_into('<3f', buf, o + k * s, *move(P[k]))
            if deg: struct.pack_into('<3f', buf, no + k * ns, *turn(struct.unpack_from('<3f', buf, no + k * ns), deg))
        if hits:
            Q = [struct.unpack_from('<3f', buf, o + k * s) for k in range(a['count'])]
            a['min'] = [min(q[c] for q in Q) for c in range(3)]; a['max'] = [max(q[c] for q in Q) for c in range(3)]
            print(n['name'], len(hits), 'of', len(P), 'points moved')
g['buffers'][0]['uri'] = head + ',' + base64.b64encode(bytes(buf)).decode()
json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
