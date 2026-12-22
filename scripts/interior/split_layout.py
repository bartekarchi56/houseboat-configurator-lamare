"""Take one root part (one floor plan) out of a packed layouts file into a file of its own, so it is only
downloaded when chosen.  python3 split_layout.py in.gltf.json CFG_Layout_1 out.gltf.json"""
import json, sys, base64
src, name, out = sys.argv[1:4]; g = json.load(open(src))
bufs = [base64.b64decode(b['uri'].split(',', 1)[1]) for b in g['buffers']]
roots = g['scenes'][0]['nodes']; keep = [i for i in roots if g['nodes'][i].get('name') == name]; assert keep, name
new = {k: [] for k in ('nodes', 'meshes', 'materials', 'accessors', 'bufferViews', 'textures', 'images', 'samplers')}
seen = {k: {} for k in new}; blob = bytearray()
def take(k, i, fix):
    if i not in seen[k]:
        seen[k][i] = len(new[k]); new[k].append(None); o = json.loads(json.dumps(g[k][i])); fix(o); new[k][seen[k][i]] = o
    return seen[k][i]
def view(o):
    a = o.get('byteOffset', 0); d = bufs[o['buffer']][a:a + o['byteLength']]
    while len(blob) % 4: blob.append(0)
    o.update(buffer=0, byteOffset=len(blob)); blob.extend(d)
def acc(o): assert 'sparse' not in o; o['bufferView'] = take('bufferViews', o['bufferView'], view)
def img(o):
    if 'bufferView' in o: o['bufferView'] = take('bufferViews', o['bufferView'], view)
def tex(o):
    o['source'] = take('images', o['source'], img)
    if 'sampler' in o: o['sampler'] = take('samplers', o['sampler'], lambda s: None)
def mat(o):
    for k, v in o.items():
        if isinstance(v, dict):
            if k.endswith('Texture') and 'index' in v: v['index'] = take('textures', v['index'], tex)
            mat(v)
def mesh(o):
    for p in o['primitives']:
        assert 'extensions' not in p and 'targets' not in p
        p['attributes'] = {k: take('accessors', v, acc) for k, v in p['attributes'].items()}
        if 'indices' in p: p['indices'] = take('accessors', p['indices'], acc)
        if 'material' in p: p['material'] = take('materials', p['material'], mat)
def node(o):
    if 'mesh' in o: o['mesh'] = take('meshes', o['mesh'], mesh)
    if 'children' in o: o['children'] = [take('nodes', c, node) for c in o['children']]
top = [take('nodes', i, node) for i in keep]
r = {k: v for k, v in g.items() if k not in new and k not in ('buffers', 'scenes', 'scene')}
r.update({k: v for k, v in new.items() if v}, scene=0, scenes=[{'nodes': top}],
         buffers=[{'byteLength': len(blob), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(blob).decode()}])
json.dump(r, open(out, 'w'), separators=(',', ':')); print(out, round(len(open(out).read()) / 1e6, 2), 'MB', len(new['meshes']), 'meshes')
