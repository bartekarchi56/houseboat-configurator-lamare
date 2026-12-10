"""Copy a node tree (meshes, materials, geometry) from one packed model to another, moved by a
CAD offset. Used for parts drawn once, e.g. the petrol outboard of Modern 10 for Modern 9.

Run:  python3 copy_node.py <src.gltf.json> <dst.gltf.json> <node name> <dx> <dy> <dz>
dx, dy, dz: CAD metres (x along the boat, y across, z up); glTF moves (dx, dz, -dy).
Both files must have one embedded buffer (merge_buffers.py). Materials with textures are not
supported (the outboard has none); a material whose name exists in the target is reused.
"""
import json, sys, base64

SRC, DST, NAME = sys.argv[1:4]
dx, dy, dz = map(float, sys.argv[4:7])
s = json.load(open(SRC)); d = json.load(open(DST))
assert len(s['buffers']) == 1 and len(d['buffers']) == 1
sb = base64.b64decode(s['buffers'][0]['uri'].split(',', 1)[1])
db = bytearray(base64.b64decode(d['buffers'][0]['uri'].split(',', 1)[1]))
assert not any(n.get('name') == NAME for n in d['nodes']), 'already there'

acc_map, mat_map, mesh_map = {}, {}, {}
def copy_acc(i):
    if i in acc_map: return acc_map[i]
    a = dict(s['accessors'][i]); bv = s['bufferViews'][a['bufferView']]
    data = sb[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
    while len(db) % 4: db.append(0)
    nv = {k: v for k, v in bv.items() if k != 'byteOffset'}; nv['byteOffset'] = len(db); nv['buffer'] = 0
    db.extend(data); d['bufferViews'].append(nv)
    a['bufferView'] = len(d['bufferViews']) - 1; d['accessors'].append(a)
    acc_map[i] = len(d['accessors']) - 1; return acc_map[i]
def copy_mat(i):
    if i in mat_map: return mat_map[i]
    m = s['materials'][i]
    pb = m.get('pbrMetallicRoughness', {})
    assert not any(k.endswith('Texture') for k in list(m) + list(pb)), f'textured material {m["name"]}'
    names = [x.get('name') for x in d['materials']]
    if m.get('name') in names: mat_map[i] = names.index(m['name'])
    else: d['materials'].append(m); mat_map[i] = len(d['materials']) - 1
    return mat_map[i]
def copy_mesh(i):
    if i in mesh_map: return mesh_map[i]
    me = json.loads(json.dumps(s['meshes'][i]))
    for p in me['primitives']:
        p['attributes'] = {k: copy_acc(v) for k, v in p['attributes'].items()}
        if 'indices' in p: p['indices'] = copy_acc(p['indices'])
        if 'material' in p: p['material'] = copy_mat(p['material'])
    d['meshes'].append(me); mesh_map[i] = len(d['meshes']) - 1; return mesh_map[i]
def copy_node(i):
    n = {k: v for k, v in s['nodes'][i].items() if k not in ('children', 'mesh')}
    if 'mesh' in s['nodes'][i]: n['mesh'] = copy_mesh(s['nodes'][i]['mesh'])
    kids = [copy_node(c) for c in s['nodes'][i].get('children', [])]
    if kids: n['children'] = kids
    d['nodes'].append(n); return len(d['nodes']) - 1

src_i = next(i for i, n in enumerate(s['nodes']) if n.get('name') == NAME)
root = copy_node(src_i)
t = d['nodes'][root].get('translation', [0, 0, 0])
d['nodes'][root]['translation'] = [t[0] + dx, t[1] + dz, t[2] - dy]
d['scenes'][0]['nodes'].append(root)
d['buffers'][0]['byteLength'] = len(db)
d['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(bytes(db)).decode()
json.dump(d, open(DST, 'w'), separators=(',', ':'))
print(f'{NAME}: {len(mesh_map)} meshes, {len(mat_map)} materials copied to {DST}')
