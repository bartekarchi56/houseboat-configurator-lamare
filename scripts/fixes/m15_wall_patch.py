"""Modern 15: the patch that closes the stair opening without a roof terrace (WallPatch) reached 2 cm into
the room; its inner face now stays inside the wall. Run once from the repo root."""
import json, base64, numpy as np
f = 'models/modern-proline-15.gltf.json'; g = json.load(open(f)); n = next(n for n in g['nodes'] if n.get('name') == 'WallPatch')
for i in {p['attributes']['POSITION'] for p in g['meshes'][n['mesh']]['primitives']}:
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; b = g['buffers'][v['buffer']]; h, d = b['uri'].split(',', 1); d = bytearray(base64.b64decode(d))
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); assert v.get('byteStride', 12) == 12
    p = np.frombuffer(d, '<f4', a['count'] * 3, o).reshape(-1, 3); p[p[:, 0] < 159.06, 0] = 159.075
    a['min'], a['max'] = p.min(0).tolist(), p.max(0).tolist(); b['uri'] = h + ',' + base64.b64encode(bytes(d)).decode()
json.dump(g, open(f, 'w'), separators=(',', ':'))
