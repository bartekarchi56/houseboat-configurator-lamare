"""Furniture taken over from another plan (no Blender needed): a small extra file for the model's `parts`.
  modern-proline-16-furniture   the open plan gets the sofa, coffee table, dining table and chairs of the one-bedroom plan
  modern-proline-10-wardrobe    the technical room gets the wardrobe drawn on the order form (the Modern 15 one)
Run:  python3 borrow_furniture.py <folder with unpacked models> <out folder>     then scripts/meshopt.mjs pack
"""
import json, sys, base64, struct
from array import array
SRC, OUT = sys.argv[1:3]
COUNT = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}; CODE = {5121: 'B', 5123: 'H', 5125: 'I', 5126: 'f'}

def borrow(src, plan, groups, out, root, keep=None, move=None):
    """keep(x, y, z) picks triangles by their centre, move((x, y, z), direction) places points; CAD metres, z up."""
    g = json.load(open(f'{SRC}/{src}')); bufs = [base64.b64decode(b['uri'].split(',', 1)[1]) for b in g['buffers']]; N = g['nodes']
    def read(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = COUNT[a['type']]; t = array(CODE[a['componentType']])
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); assert v.get('byteStride') in (None, n * t.itemsize)
        t.frombytes(bufs[v['buffer']][o:o + a['count'] * n * t.itemsize]); return t, n
    r = {'asset': g['asset'], 'nodes': [], 'meshes': [], 'materials': [], 'accessors': [], 'bufferViews': []}; blob = bytearray(); mats = {}
    def write(data, typ, comp, target, box=False):
        d = data.tobytes(); r['bufferViews'].append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(d), 'target': target}); blob.extend(d); blob.extend(b'\0' * (-len(blob) % 4))
        n = COUNT[typ]; a = {'bufferView': len(r['bufferViews']) - 1, 'componentType': comp, 'count': len(data) // n, 'type': typ}
        if box: a['min'] = [min(data[k::n]) for k in range(n)]; a['max'] = [max(data[k::n]) for k in range(n)]
        r['accessors'].append(a); return len(r['accessors']) - 1
    def material(i):
        if i not in mats:
            m = json.loads(json.dumps(g['materials'][i])); p = m.get('pbrMetallicRoughness', {}); mats[i] = len(r['materials'])
            for k in ('baseColorTexture', 'metallicRoughnessTexture'): p.pop(k, None)
            for k in ('normalTexture', 'occlusionTexture', 'emissiveTexture', 'extensions'): m.pop(k, None)      # looks come from the configurator
            r['materials'].append(m)
        return mats[i]
    lo, hi = [9e9] * 3, [-9e9] * 3
    def node(i):
        n = N[i]; assert not any(k in n for k in ('matrix', 'rotation', 'translation', 'scale')), n
        o = {'name': n['name']}; kids = [k for k in map(node, n.get('children', [])) if k is not None]
        if 'mesh' in n:
            prims = []
            for p in g['meshes'][n['mesh']]['primitives']:
                pos, _ = read(p['attributes']['POSITION']); idx = read(p['indices'])[0]; tri = []
                for k in range(0, len(idx), 3):
                    c = [sum(pos[3 * v + q] for v in idx[k:k + 3]) / 3 for q in range(3)]
                    if not keep or keep(c[0], -c[2], c[1]): tri.extend(idx[k:k + 3])
                if not tri: continue
                used = sorted(set(tri)); new = {v: k for k, v in enumerate(used)}; at = {}
                for name, ai in p['attributes'].items():
                    if name == 'TANGENT': continue
                    d, n_ = read(ai); d = array(d.typecode, (d[v * n_ + q] for v in used for q in range(n_)))
                    if move and name in ('POSITION', 'NORMAL'):
                        for k in range(0, len(d), 3): x, y, z = move((d[k], -d[k + 2], d[k + 1]), name == 'NORMAL'); d[k:k + 3] = array('f', (x, z, -y))
                    if name == 'POSITION':
                        for q in range(3): lo[q] = min(lo[q], *d[q::3]); hi[q] = max(hi[q], *d[q::3])
                    a = g['accessors'][ai]; at[name] = write(d, a['type'], a['componentType'], 34962, name == 'POSITION')
                prims.append({'attributes': at, 'indices': write(array('I', (new[v] for v in tri)), 'SCALAR', 5125, 34963), 'material': material(p['material'])})
            if prims: r['meshes'].append({'name': n['name'], 'primitives': prims}); o['mesh'] = len(r['meshes']) - 1
        if not kids and 'mesh' not in o: return None
        if kids: o['children'] = kids
        r['nodes'].append(o); return len(r['nodes']) - 1
    top = next(i for i in g['scenes'][0]['nodes'] if N[i]['name'] == plan)
    kids = [node(c) for c in N[top]['children'] if N[c]['name'] in groups]; assert len(kids) == len(groups) and None not in kids
    r['nodes'].append({'name': root, 'children': kids}); r['scenes'] = [{'nodes': [len(r['nodes']) - 1]}]; r['scene'] = 0
    r['buffers'] = [{'byteLength': len(blob), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(blob).decode()}]
    json.dump(r, open(f'{OUT}/{out}', 'w'), separators=(',', ':'))
    print(out, 'x %.2f..%.2f  y %.2f..%.2f  z %.2f..%.2f' % (lo[0], hi[0], -hi[2], -lo[2], lo[1], hi[1]))

borrow('modern-proline-16-layout-one.gltf.json', 'CFG_Layout_2', ('INT_Sofa', 'CFG_Dining', 'INT_Living'), 'modern-proline-16-furniture.gltf.json', 'CFG_Layout_Rooms',
       keep=lambda x, y, z: x < 154.6)                      # not the TV sideboard: there is no wall behind it in the open plan
BX, BY = 156.86, 18.651          # back and middle of the Modern 15 wardrobe, facing the stern
W10, W15 = .90, 1.14
def place(p, direction):       # turned round, back on the stern wall of the Modern 10
    x, y, z = p
    if direction: return -x, -y, z
    return 91.605 - (x - BX), 17.51 - (y - BY) * W10 / W15, z
borrow('modern-proline-15-layout-one.gltf.json', 'CFG_Layout_3', ('INT_Wardrobe',), 'modern-proline-10-wardrobe.gltf.json', 'CFG_Layout_1', move=place)
