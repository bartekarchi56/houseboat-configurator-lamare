"""Move all hobs (CFG_Hob_*) of a model: Modern 9 and 15 had them 2 and 3 cm above the worktop.
usage: python3 move_hobs.py models/x.gltf.json <down> <along CAD y>, in metres, on an unpacked file, once."""
import json, sys, base64, struct
path, down, dy = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
g = json.load(open(path)); assert len(g['buffers']) == 1
head, b64 = g['buffers'][0]['uri'].split(',', 1); buf = bytearray(base64.b64decode(b64)); todo = set()
def walk(i, on=False):
    n = g['nodes'][i]; on = on or n.get('name', '').startswith('CFG_Hob_')
    assert not {'translation', 'rotation', 'scale', 'matrix'} & n.keys() or not on
    if on and 'mesh' in n: todo.update(p['attributes']['POSITION'] for p in g['meshes'][n['mesh']]['primitives'])
    for c in n.get('children', []): walk(c, on)
for i in g['scenes'][0]['nodes']: walk(i)
for i in todo:
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', 12)
    P = [(x, y - down, z - dy) for x, y, z in (struct.unpack_from('<3f', buf, o + k * s) for k in range(a['count']))]
    for k, q in enumerate(P): struct.pack_into('<3f', buf, o + k * s, *q)
    a['min'], a['max'] = ([f(q[c] for q in P) for c in range(3)] for f in (min, max))
print(len(todo), 'parts moved'); assert todo
g['buffers'][0]['uri'] = head + ',' + base64.b64encode(bytes(buf)).decode()
json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
