"""Remove the simple float boxes of the CAD export (MAT_Hull_Paint below the deck frame,
CAD z < -0.15) so the detailed floats (models/modern-proline-XX-floats.gltf.json, built by
scripts/models/build_floats.py) take their place. The triangles are made degenerate in place.

Run once per model:  python3 strip_old_floats.py models/modern-proline-10.gltf.json
"""
import json, sys, base64, struct
CT = {5125: 'I', 5123: 'H', 5121: 'B'}
path = sys.argv[1]
g = json.load(open(path))
bufs = [bytearray(base64.b64decode(b['uri'].split(',', 1)[1])) for b in g['buffers']]
hull = next(i for i, m in enumerate(g['materials']) if m.get('name') == 'MAT_Hull_Paint')

def view(acc_i):
    a = g['accessors'][acc_i]; bv = g['bufferViews'][a['bufferView']]
    return a, bufs[bv['buffer']], bv.get('byteOffset', 0) + a.get('byteOffset', 0), bv.get('byteStride')

removed = 0
for me in g['meshes']:
    for pr in me['primitives']:
        if pr.get('material') != hull: continue
        a, b, off, st = view(pr['attributes']['POSITION'])
        st = st or 12
        z = [struct.unpack_from('<f', b, off + k * st + 8)[0] for k in range(a['count'])]   # local z = -CAD z
        ia, ib, ioff, _ = view(pr['indices']); f = CT[ia['componentType']]; sz = struct.calcsize(f)
        idx = list(struct.unpack_from('<%d%s' % (ia['count'], f), ib, ioff))
        for t in range(0, len(idx), 3):
            if all(z[i] > 0.15 for i in idx[t:t + 3]) and not (idx[t] == idx[t + 1] == idx[t + 2]):
                idx[t + 1] = idx[t + 2] = idx[t]; removed += 1
        struct.pack_into('<%d%s' % (len(idx), f), ib, ioff, *idx)
for b, buf in zip(g['buffers'], bufs):
    b['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(bytes(buf)).decode()
json.dump(g, open(path, 'w'), separators=(',', ':'))
print(path, 'old float triangles removed', removed)
