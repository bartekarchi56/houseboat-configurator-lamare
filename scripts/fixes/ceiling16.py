"""Modern 16, one and two bedroom plans: the ceiling sheet of the plan hung 4 mm under the ceiling and began 2.6 m behind the bow
wall, so its edge ran across the living room as a bright line. Pulls the sheet to the bow wall. Unpacked files only.
  python3 scripts/fixes/ceiling16.py models/modern-proline-16-layout-one.gltf.json models/modern-proline-16-layouts.gltf.json   (needs numpy)"""
import json, sys, base64
import numpy as np
OLD, NEW = 151.04, 148.448
for p in sys.argv[1:]:
    g = json.load(open(p)); n = 0
    for node in g['nodes']:
        if node.get('name') != 'INT_Floor__MAT_Ceiling': continue
        for q in g['meshes'][node['mesh']]['primitives']:
            def arr(k, w):
                a = g['accessors'][q['attributes'][k]]; v = g['bufferViews'][a['bufferView']]; b = g['buffers'][v['buffer']]
                raw = bytearray(base64.b64decode(b['uri'].split(',', 1)[1])); o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
                assert a['componentType'] == 5126 and v.get('byteStride', 4 * w) == 4 * w
                return a, b, raw, np.frombuffer(raw, '<f4', a['count'] * w, o).reshape(-1, w)
            a, b, raw, P = arr('POSITION', 3); m = abs(P[:, 0] - OLD) < .002; X = P.copy(); P[m, 0] = NEW; n += int(m.sum())
            b['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(raw).decode(); a['min'], a['max'] = P.min(0).tolist(), P.max(0).tolist()
            if 'TEXCOORD_0' in q['attributes']:                                  # keep the scale of the texture on the flat faces
                a, b, raw, T = arr('TEXCOORD_0', 2); k = np.linalg.lstsq(np.c_[X, np.ones(len(X))], T, rcond=None)[0]; T[m] += (NEW - OLD) * k[0]
                b['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(raw).decode()
    json.dump(g, open(p, 'w'), separators=(',', ':')); print(p, n, 'corners moved')
