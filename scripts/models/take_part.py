"""Take named root nodes (with meshes and materials) out of an unpacked model file into a file of their own, moved and
scaled. For parts that are the same on several boats: the Apart L has the floats of the Modern 10 and the outboards of the
Modern 11 and 12.

Run:  python3 take_part.py <src.gltf.json> <out.gltf.json> <node,node> <dx,dy,dz> [sx,sy,sz] [centre,spread]      (CAD metres, z up)
centre,spread: everything on either side of the line y = centre goes `spread` further out (the two rows of floats)
"""
import sys, json, base64, struct
SRC, OUT, NAMES, D = sys.argv[1:5]; S = [float(v) for v in (sys.argv[5] if len(sys.argv) > 5 else '1,1,1').split(',')]; C, SP = map(float, sys.argv[6].split(',')) if len(sys.argv) > 6 else (0, 0); dx, dy, dz = map(float, D.split(','))
g = json.load(open(SRC)); assert 'EXT_meshopt_compression' not in g.get('extensionsUsed', []), 'unpack first'
B = [base64.b64decode(b['uri'].split(',', 1)[1]) for b in g['buffers']]; N = g['nodes']; keep = [next(i for i, n in enumerate(N) if n.get('name') == w) for w in NAMES.split(',')]
out = {'asset': g['asset'], 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'materials': [], 'accessors': [], 'bufferViews': [], 'buffers': []}; buf = bytearray(); mats, accs, meshes = {}, {}, {}
def acc(i):
    if i not in accs:
        a = dict(g['accessors'][i]); v = dict(g['bufferViews'][a['bufferView']])
        while len(buf) % 4: buf.append(0)
        o = v.get('byteOffset', 0); d = B[v['buffer']][o:o + v['byteLength']]; v.update(buffer=0, byteOffset=len(buf)); buf.extend(d); out['bufferViews'].append(v); a['bufferView'] = len(out['bufferViews']) - 1; out['accessors'].append(a); accs[i] = len(out['accessors']) - 1
    return accs[i]
def mat(i):
    if i not in mats: assert 'Texture"' not in json.dumps(g['materials'][i]), 'material with a picture'; out['materials'].append(g['materials'][i]); mats[i] = len(out['materials']) - 1
    return mats[i]
def spread(i):
    if not SP: return acc(i)
    k = acc(i); a = out['accessors'][k]; v = out['bufferViews'][a['bufferView']]
    if a.pop('min', None) is None: return k
    a.pop('max'); o = v['byteOffset'] + a.get('byteOffset', 0); st = v.get('byteStride', 12); P = []
    for n in range(a['count']):
        x, y, z = struct.unpack_from('<3f', buf, o + n * st); z -= SP if -z > C else -SP; struct.pack_into('<3f', buf, o + n * st, x, y, z); P.append(struct.unpack_from('<3f', buf, o + n * st))
    a['min'], a['max'] = [min(c) for c in zip(*P)], [max(c) for c in zip(*P)]; return k
def mesh(i):
    if i not in meshes: out['meshes'].append({'name': g['meshes'][i].get('name', ''), 'primitives': [{'attributes': {k: (spread if k == 'POSITION' else acc)(v) for k, v in p['attributes'].items() if k != 'TEXCOORD_1'}, 'indices': acc(p['indices']), 'material': mat(p['material'])} for p in g['meshes'][i]['primitives']]}); meshes[i] = len(out['meshes']) - 1
    return meshes[i]
def node(i):
    n = dict(N[i]); k = len(out['nodes']); out['nodes'].append(n)
    if 'mesh' in n: n['mesh'] = mesh(n['mesh'])
    if 'children' in n: n['children'] = [node(c) for c in n['children']]
    return k
for i in keep:
    assert not {'translation', 'rotation', 'scale', 'matrix'} & set(N[i]); k = node(i); out['scenes'][0]['nodes'].append(k)
    out['nodes'][k].update(translation=[dx, dz, -dy]); S != [1, 1, 1] and out['nodes'][k].update(scale=[S[0], S[2], S[1]])
used = {e for m in out['materials'] for e in m.get('extensions', {})}
if used: out['extensionsUsed'] = sorted(used)
out['buffers'] = [{'byteLength': len(buf), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(buf)).decode()}]
json.dump(out, open(OUT, 'w'), separators=(',', ':'), ensure_ascii=False); print(OUT, len(buf) // 1024, 'kB', [N[i]['name'] for i in keep])
