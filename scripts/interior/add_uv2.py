"""Give every mesh of a packed glTF (.gltf.json) a second UV set (TEXCOORD_1) laid out by
xatlas as one non-overlapping atlas, for baked ambient occlusion.

Names, materials, node transforms and textures stay as they are; only the geometry
buffers are rewritten (vertices split where the atlas needs seams).

Usage: python add_uv2.py in.gltf.json out.gltf.json --size 4096 [--skip REGEX]
Writes out.gltf.json and prints the atlas size. Needs numpy and xatlas (pip install xatlas).
"""
import argparse, base64, json, re, struct
import numpy as np
import xatlas

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('dst')
ap.add_argument('--size', type=int, default=4096, help='target atlas size in pixels')
ap.add_argument('--skip', default='', help='regex on mesh names left without UV2 (e.g. the outboard)')
args = ap.parse_args()

g = json.load(open(args.src, encoding='utf-8'))
uri = g['buffers'][0]['uri']; buf = base64.b64decode(uri[uri.index(',') + 1:])
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def read(ai):
    a = g['accessors'][ai]; bv = g['bufferViews'][a['bufferView']]
    dt = np.dtype(CT[a['componentType']]); n = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', dt.itemsize * n)
    if stride == dt.itemsize * n:
        arr = np.frombuffer(buf, dt, a['count'] * n, off).reshape(a['count'], n)
    else:
        arr = np.stack([np.frombuffer(buf, dt, n, off + i * stride) for i in range(a['count'])])
    if a.get('normalized'): arr = arr.astype(np.float32) / np.iinfo(dt).max
    return arr.copy()

skip = re.compile(args.skip) if args.skip else None
prims = []
for mi, m in enumerate(g['meshes']):
    for pi, p in enumerate(m['primitives']):
        if p.get('mode', 4) != 4 or 'indices' not in p: continue
        if skip and skip.search(m.get('name', '')): continue
        pos = read(p['attributes']['POSITION']).astype(np.float32)
        idx = read(p['indices']).reshape(-1, 3).astype(np.uint32)
        if len(idx) == 0: continue
        prims.append((mi, pi, pos, idx))

# Texel density so the whole surface fills about one atlas of the target size
area = 0.0
for _, _, pos, idx in prims:
    a, b, c = pos[idx[:, 0]], pos[idx[:, 1]], pos[idx[:, 2]]
    area += 0.5 * np.linalg.norm(np.cross(b - a, c - a), axis=1).sum()
tpu = args.size / np.sqrt(area) * 0.72          # leave room for padding and packing gaps

atlas = xatlas.Atlas()
for _, _, pos, idx in prims: atlas.add_mesh(pos, idx)
co = xatlas.ChartOptions(); co.max_iterations = 2
po = xatlas.PackOptions(); po.padding = 3; po.texels_per_unit = float(tpu); po.resolution = 0; po.bilinear = True
atlas.generate(co, po)
W, H = atlas.width, atlas.height
print(f'surface {area:.1f} m², {tpu:.0f} px/m, atlas {W}×{H}, pages {atlas.atlas_count}')

# Rebuild the buffer: keep images/other views, rewrite every primitive we atlased
out = bytearray(); views = []; accs = []
def add(arr, target=None, kind=None):
    arr = np.ascontiguousarray(arr)
    while len(out) % 4: out.append(0)
    views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': arr.nbytes, **({'target': target} if target else {})})
    out.extend(arr.tobytes())
    ct = {np.dtype(np.float32): 5126, np.dtype(np.uint32): 5125, np.dtype(np.uint16): 5123}[arr.dtype]
    a = {'bufferView': len(views) - 1, 'componentType': ct, 'count': arr.shape[0], 'type': kind}
    if kind == 'VEC3' and arr.dtype == np.float32: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    accs.append(a); return len(accs) - 1

old_accs = g['accessors']
done = {(mi, pi) for mi, pi, _, _ in prims}
for k, (mi, pi, pos, idx) in enumerate(prims):
    vmap, nidx, uvs = atlas[k]
    p = g['meshes'][mi]['primitives'][pi]
    attrs = {}
    for name, ai in p['attributes'].items():
        if name == 'TEXCOORD_1': continue
        data = read(ai)[vmap].astype(np.float32 if old_accs[ai]['componentType'] == 5126 else read(ai).dtype)
        attrs[name] = add(data.astype(np.float32), 34962, {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[data.shape[1]])
    attrs['TEXCOORD_1'] = add(uvs.astype(np.float32), 34962, 'VEC2')
    p['attributes'] = attrs
    flat = nidx.reshape(-1, 1).astype(np.uint32)
    p['indices'] = add(flat.astype(np.uint16) if flat.max() < 65535 else flat, 34963, 'SCALAR')
# primitives we did not touch: copy their accessors over
for mi, m in enumerate(g['meshes']):
    for pi, p in enumerate(m['primitives']):
        if (mi, pi) in done: continue
        for name, ai in list(p['attributes'].items()):
            d = read(ai); p['attributes'][name] = add(d.astype(np.float32) if d.dtype != np.float32 else d, 34962, old_accs[ai]['type'])
        if 'indices' in p:
            d = read(p['indices']).reshape(-1, 1); p['indices'] = add(d.astype(np.uint32), 34963, 'SCALAR')

g['accessors'] = accs; g['bufferViews'] = views
g['buffers'] = [{'byteLength': len(out), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(out)).decode()}]
g.setdefault('extras', {})['uv2Atlas'] = {'width': W, 'height': H}
json.dump(g, open(args.dst, 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)
print('written', args.dst)
