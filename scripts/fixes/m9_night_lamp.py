"""Modern 9: the second reading light hung in the cabinet wall beside the bedroom; 0.50 m over, it is above the other pillow.
Run on the unpacked file (scripts/meshopt.mjs unpack), then pack it again:  python3 scripts/fixes/m9_night_lamp.py file.gltf.json   (needs numpy)"""
import base64, json, sys
import numpy as np
f = sys.argv[1]; g = json.load(open(f)); B = [bytearray(base64.b64decode(b['uri'].split(',', 1)[1])) for b in g['buffers']]
for n in g['nodes']:
    if not n.get('name', '').startswith('CFG_Night_Lights') or 'mesh' not in n: continue
    for pr in g['meshes'][n['mesh']]['primitives']:
        a = g['accessors'][pr['attributes']['POSITION']]; v = g['bufferViews'][a['bufferView']]
        P = np.ndarray((a['count'], 3), '<f4', B[v['buffer']], v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride') or 12, 4))
        lo, hi = P[:, 0].min(), P[:, 0].max(); assert 1.2 < hi - lo < 1.4, (lo, hi)
        a_side = P[:, 0] < (lo + hi) / 2; print(n['name'], P[a_side].min(0), P[a_side].max(0), P[~a_side].min(0), P[~a_side].max(0))
        P[a_side, 0] += .5      # the drawing is mirrored: its low end is the cabinet wall
        a['min'], a['max'] = P.min(0).tolist(), P.max(0).tolist()
for b, raw in zip(g['buffers'], B): b['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(raw).decode()
json.dump(g, open(f, 'w'), separators=(',', ':'), ensure_ascii=False)
