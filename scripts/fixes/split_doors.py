"""Sliding bow doors as their own nodes, so the configurator can slide them open.

The two sliding leaves of the bow door (frame, glass, handles) are cut out of the walls node
('420-K Ściany') into ANIM_Door_L / ANIM_Door_R. The leaves are left CLOSED (Modern 11 and 15
were drawn half open: they are moved to the middle). Each node carries extras.slide = the
offset (glTF space, metres) of its fully open position; src/engine/stage.js animates it.

Run once per main model, then merge_buffers.py is not needed (data goes into buffer 0):
  python3 scripts/fixes/split_doors.py models/modern-proline-10.gltf.json
"""
import sys, json, base64, re
import numpy as np

PATH = sys.argv[1]
MODEL = re.search(r'modern-proline-(\d+)\.gltf', PATH).group(1)
# track: CAD x range of the sliding leaves; leaves: CAD y range of each leaf as drawn,
# shift: CAD y move to the closed position, open: CAD y move from closed to fully open
DOORS = {
    # Modern 9: one sliding leaf (north), it slides south over the fixed pane
    '9': dict(track=(162.722, 162.766), leaves={'R': ((16.278, 17.70), 0.0, -1.30)}),
    '10': dict(track=(85.136, 85.182), leaves={'L': ((15.62, 16.433), 0.0, -0.67), 'R': ((16.433, 17.245), 0.0, 0.67)}),
    '11': dict(track=(84.373, 84.418), leaves={'L': ((15.345, 16.367), 0.5, -0.86), 'R': ((17.345, 18.367), -0.5, 0.86)}),
    '15': dict(track=(148.45, 148.496), leaves={'L': ((15.64, 16.775), 0.5, -1.05), 'R': ((17.75, 18.885), -0.5, 1.05)}),
    '16': dict(track=(148.45, 148.496), leaves={'L': ((15.64, 16.775), 0.5, -1.05), 'R': ((17.75, 18.885), -0.5, 1.05)}),
}[MODEL]
HANDLE_MATS = ('Metal - Stal nierdzewna', 'Metal - Żeliwo')
DOOR_MATS = HANDLE_MATS + ('Farba - Czerń krucza', 'Farba - Antracyt', 'Szkło - Czyste Szybkie')

g = json.load(open(PATH))
assert len(g['buffers']) == 1, 'run merge_buffers.py first'
if any(n.get('name', '').startswith('ANIM_Door') for n in g['nodes']):
    sys.exit('doors already split')
buf = bytearray(base64.b64decode(g['buffers'][0]['uri'].split(',', 1)[1]))
CT = {5126: 'f4', 5125: 'u4', 5123: 'u2', 5121: 'u1'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def acc(i):
    a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]; n = NC[a['type']]
    dt = np.dtype('<' + CT[a['componentType']]); off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    st = bv.get('byteStride', dt.itemsize * n)
    if st == dt.itemsize * n: return np.frombuffer(bytes(buf), dt, a['count'] * n, off).reshape(-1, n).copy()
    return np.stack([np.frombuffer(bytes(buf), dt, n, off + k * st) for k in range(a['count'])])

def add_acc(arr, target=None, minmax=False):
    arr = np.ascontiguousarray(arr)
    while len(buf) % 4: buf.append(0)
    off = len(buf); buf.extend(arr.tobytes())
    bv = {'buffer': 0, 'byteOffset': off, 'byteLength': arr.nbytes}
    if target: bv['target'] = target
    g['bufferViews'].append(bv)
    ct = {np.dtype('float32'): 5126, np.dtype('uint32'): 5125, np.dtype('uint16'): 5123}[arr.dtype]
    n = 1 if arr.ndim == 1 else arr.shape[1]
    a = {'bufferView': len(g['bufferViews']) - 1, 'componentType': ct, 'count': len(arr),
         'type': {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[n]}
    if minmax: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    g['accessors'].append(a)
    return len(g['accessors']) - 1

def qrot(q, v):
    x, y, z, w = q; u = np.array([x, y, z]); return v + 2 * w * np.cross(u, v) + 2 * np.cross(u, np.cross(u, v))

WALLS = next(i for i, n in enumerate(g['nodes']) if n.get('name') == '420-K Ściany')
node = g['nodes'][WALLS]
assert WALLS in g['scenes'][0]['nodes'] and set(node) <= {'name', 'mesh', 'rotation', 'children'}, node
R = node.get('rotation', [0, 0, 0, 1])
def to_cad(P): P = qrot(R, P.astype(float)); return np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
# CAD y → node-local: invert the linear map numerically
M = np.stack([to_cad(np.eye(3)[k:k + 1])[0] for k in range(3)], 1)       # columns: local axes in CAD
def local_dy(dy): return np.linalg.solve(M, np.array([0, dy, 0]))

mesh = g['meshes'][node['mesh']]
mats = [m.get('name', '') for m in g['materials']]
out = {k: [] for k in DOORS['leaves']}
x0, x1 = DOORS['track']
for pr in mesh['primitives']:
    mat = mats[pr.get('material', 0)]
    if mat not in DOOR_MATS: continue
    P = acc(pr['attributes']['POSITION']); I = acc(pr['indices']).reshape(-1, 3)
    TC = to_cad(P)[I]; C = TC.mean(1); YL, YH = TC[:, :, 1].min(1), TC[:, :, 1].max(1)
    keep = np.ones(len(I), bool)
    for k, ((y0, y1), shift, _) in DOORS['leaves'].items():
        pad = 0.07 if mat in HANDLE_MATS else 0.002          # handles stick out of both faces
        s = (C[:, 0] > x0 - pad) & (C[:, 0] < x1 + pad) & (YL > y0 - 0.003) & (YH < y1 + 0.003) & (C[:, 2] > -0.05) & (C[:, 2] < 2.25)
        s &= keep
        if not s.any(): continue
        keep &= ~s
        sel = I[s]; used = np.unique(sel); remap = {v: i for i, v in enumerate(used)}
        attrs = {}
        for name, ai in pr['attributes'].items():
            arr = acc(ai)[used]
            if name == 'POSITION': arr = (arr + local_dy(shift)).astype('f4')
            attrs[name] = add_acc(arr, 34962, minmax=name == 'POSITION')
        idx = np.vectorize(remap.get)(sel).astype('u4').ravel()
        out[k].append({'attributes': attrs, 'indices': add_acc(idx, 34963), 'material': pr.get('material', 0)})
        T = to_cad(P)[sel]
        print(f'leaf {k}: {mat}: {s.sum()} triangles, y {T[:, :, 1].min():.3f}..{T[:, :, 1].max():.3f} z {T[:, :, 2].min():.2f}..{T[:, :, 2].max():.2f}')
    if not keep.all():
        rest = I[keep].astype('u4').ravel()
        pr['indices'] = add_acc(rest, 34963)

for k, prims in out.items():
    assert prims, f'leaf {k} not found'
    (_, _), _, op = DOORS['leaves'][k]
    g['meshes'].append({'name': f'ANIM_Door_{k}', 'primitives': prims})
    g['nodes'].append({'name': f'ANIM_Door_{k}', 'mesh': len(g['meshes']) - 1, 'rotation': R,
                       'extras': {'slide': [0, 0, -op]}})        # CAD +y = glTF -z
    g['scenes'][0]['nodes'].append(len(g['nodes']) - 1)

g['buffers'][0]['byteLength'] = len(buf)
g['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(bytes(buf)).decode()
json.dump(g, open(PATH, 'w'), separators=(',', ':'))
print('ok', PATH)
