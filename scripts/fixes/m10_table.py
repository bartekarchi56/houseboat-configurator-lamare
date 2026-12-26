"""Modern 10, plan 2, helm inside: the round table (with its chairs and the lamps over it) 12 cm towards the bow.
Its edge stood 5 cm in the corner of the large fridge (fridge up to CAD x 86.95, table 0.40 m round x 86.62);
now 5 cm are free there and 32 cm to the wheel. build_m10_interior.py has the same positions.
Run once on the unpacked file, after m10_dining.py, then pack:
  python3 scripts/fixes/m10_table.py models/modern-proline-10-interior.gltf.json"""
import json, sys, base64, struct
path = sys.argv[1]; g = json.load(open(path)); assert len(g['buffers']) == 1
head, b64 = g['buffers'][0]['uri'].split(',', 1); buf = bytearray(base64.b64decode(b64))
par = {c: i for i, n in enumerate(g['nodes']) for c in n.get('children', [])}
def of_set(i):
    while i is not None:
        n = g['nodes'][i]; assert not {'matrix', 'translation', 'rotation', 'scale'} & n.keys()
        if n.get('name') == 'CFG_Dining_B' or n.get('name', '').startswith('CFG_DinB_'): return True
        i = par.get(i)
    return False
mine = {p['attributes']['POSITION'] for i, n in enumerate(g['nodes']) if 'mesh' in n and of_set(i) for p in g['meshes'][n['mesh']]['primitives']}
rest = {p['attributes']['POSITION'] for i, n in enumerate(g['nodes']) if 'mesh' in n and not of_set(i) for p in g['meshes'][n['mesh']]['primitives']}
assert mine and not mine & rest
top = next(n for n in g['nodes'] if n.get('name') == 'CFG_Dining_B__DiningB_Top'); a = g['accessors'][g['meshes'][top['mesh']]['primitives'][0]['attributes']['POSITION']]
assert abs((a['min'][0] + a['max'][0]) / 2 - 86.62) < .02, 'already moved'
for i in mine:
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', 12)
    for k in range(a['count']): struct.pack_into('<f', buf, o + k * s, struct.unpack_from('<f', buf, o + k * s)[0] - .12)
    x = [struct.unpack_from('<f', buf, o + k * s)[0] for k in range(a['count'])]; a['min'][0], a['max'][0] = min(x), max(x)
print(len(mine), 'pieces moved')
g['buffers'][0]['uri'] = head + ',' + base64.b64encode(bytes(buf)).decode()
json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
