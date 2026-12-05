"""Remove the six solar collectors the Modern 15 CAD export has on the roof.

They live in the '320-W Umeblowanie' mesh (glass, absorber, black plastic and
anthracite frames at roof height, x 148.4-153.4). Solar panels are an option
(CFG_Solar_* in the interior file), so the fixed ones must go.
Usage: python3 scripts/fixes/strip_m15_collectors.py models/modern-proline-15.gltf.json
"""
import base64, json, sys
import numpy as np

path = sys.argv[1]
g = json.load(open(path))
buf = bytearray(base64.b64decode(g['buffers'][0]['uri'].split(',', 1)[1]))
names = [m['name'] for m in g['materials']]
DT = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}
N = {'VEC3': 3, 'SCALAR': 1}

def view(i):
    a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]
    n = N[a['type']]; dt = DT[a['componentType']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    return np.frombuffer(buf, dtype=dt, count=a['count'] * n, offset=off).reshape(-1, n), off, dt

node = next(n for n in g['nodes'] if n.get('name') == '320-W Umeblowanie')
mesh = g['meshes'][node['mesh']]
keep, removed = [], 0
for p in mesh['primitives']:
    name = names[p['material']]
    if name in ('Szkło - Czyste Szybkie', 'GDLM36_builtInMatBlackPlasti', 'GDLM37_absorber'):
        v, _, _ = view(p['attributes']['POSITION'])
        if v[:, 2].max() < -2.4: removed += 1; continue
    if name == 'Farba - Antracyt':
        v, _, _ = view(p['attributes']['POSITION'])
        idx, off, dt = view(p['indices'])
        t = idx.reshape(-1, 3).copy()
        roof = (v[t][:, :, 2].max(1) < -2.4) & (v[t][:, :, 0].max(1) < 153.5)
        t[roof] = t[roof][:, :1]          # collapse to degenerate triangles
        buf[off:off + t.nbytes] = t.astype(dt).tobytes()
        removed += int(roof.sum())
    keep.append(p)
mesh['primitives'] = keep
g['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(bytes(buf)).decode()
json.dump(g, open(path, 'w'), separators=(',', ':'))
print('removed', removed)
