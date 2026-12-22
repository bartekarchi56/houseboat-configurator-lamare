"""Drop accessors and buffer data nothing uses any more and fold the rest into one buffer.
Run: python3 compact.py models/<file>.gltf.json"""
import json, sys, base64
p = sys.argv[1]; g = json.load(open(p))
B = [base64.b64decode(b['uri'].split(',', 1)[1]) for b in g['buffers']]
used = set()
for m in g['meshes']:
    for q in m['primitives']: used |= {*q['attributes'].values(), *([q['indices']] if 'indices' in q else [])}
SZ = {5126: 4, 5125: 4, 5123: 2, 5121: 1}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
data, views, accs, new = bytearray(), [], [], {}
for i in sorted(used):
    a = dict(g['accessors'][i]); v = g['bufferViews'][a['bufferView']]; n = SZ[a['componentType']] * NC[a['type']]
    st = v.get('byteStride') or n; o = v.get('byteOffset', 0) + a.pop('byteOffset', 0); src = B[v['buffer']]
    raw = src[o:o + n * a['count']] if st == n else b''.join(src[o + k * st:o + k * st + n] for k in range(a['count']))
    while len(data) % 4: data.append(0)
    views.append({'buffer': 0, 'byteOffset': len(data), 'byteLength': len(raw), **({'target': v['target']} if 'target' in v else {})}); data += raw
    a['bufferView'] = len(views) - 1; new[i] = len(accs); accs.append(a)
for m in g['meshes']:
    for q in m['primitives']:
        q['attributes'] = {k: new[v] for k, v in q['attributes'].items()}
        if 'indices' in q: q['indices'] = new[q['indices']]
g['bufferViews'], g['accessors'] = views, accs
g['buffers'] = [{'byteLength': len(data), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(data)).decode()}]
json.dump(g, open(p, 'w'), separators=(',', ':')); print(p, 'accessors', len(accs), round(len(data) / 1e6, 2), 'MB')
