"""Modern 15: on the port side the white ceiling slab stood 5 cm out of the wall and showed as a long white line between the facade and the
roof beam. Draws it back to just behind the cladding and puts a board in the colour of the frame in its place. Unpacked file only, run once.
  python3 scripts/fixes/m15_slab_edge.py models/modern-proline-15.gltf.json   (needs numpy)"""
import json, sys, base64
import numpy as np
EDGE = -15.012                                     # y of the file; the cladding stands at -15.003
for path in sys.argv[1:]:
    g = json.load(open(path)); b = g['buffers'][0]; buf = bytearray(base64.b64decode(b['uri'].split(',', 1)[1])); done = 0
    for n in g['nodes']:
        if 'Stropy' not in n.get('name', ''): continue
        for p in g['meshes'][n['mesh']]['primitives']:
            if g['materials'][p['material']]['name'] not in ('Farba - Biel tytanowa', 'MAT_Ceiling'): continue
            a = g['accessors'][p['attributes']['POSITION']]; v = g['bufferViews'][a['bufferView']]
            P = np.ndarray((a['count'], 3), '<f4', buf, v.get('byteOffset', 0) + a.get('byteOffset', 0), (v.get('byteStride') or 12, 4))
            k = P[:, 1] > EDGE; done += int(k.sum()); P[k, 1] = EDGE; a['max'] = P.max(0).tolist(); del P                       # lets the buffer grow again
        X0, X1, Y0, Y1, Z0, Z1 = 147.9581, 159.3195, -15.003, -14.9534, -2.51, -2.22          # up is -z in this file; 2 cm over the top of the cladding
        faces = [((0, 1, 0), [(X0, Y1, Z0), (X1, Y1, Z0), (X1, Y1, Z1), (X0, Y1, Z1)]), ((0, 0, 1), [(X0, Y0, Z1), (X0, Y1, Z1), (X1, Y1, Z1), (X1, Y0, Z1)]),
                 ((-1, 0, 0), [(X0, Y0, Z0), (X0, Y1, Z0), (X0, Y1, Z1), (X0, Y0, Z1)]), ((1, 0, 0), [(X1, Y0, Z0), (X1, Y1, Z0), (X1, Y1, Z1), (X1, Y0, Z1)])]
        pos, nor, idx = [], [], []
        for m, q in faces:
            o = len(pos); pos += q; nor += [m] * 4; t = (0, 1, 2, 0, 2, 3)
            if np.dot(np.cross(np.subtract(q[1], q[0]), np.subtract(q[2], q[0])), m) < 0: t = (0, 2, 1, 0, 3, 2)
            idx += [o + i for i in t]
        def add(A, typ, ct):
            while len(buf) % 4: buf.append(0)
            o = len(buf); A = np.asarray(A, '<f4' if ct == 5126 else '<u2'); buf.extend(A.tobytes())
            g['bufferViews'].append({'buffer': 0, 'byteOffset': o, 'byteLength': len(buf) - o, 'target': 34963 if typ == 'SCALAR' else 34962})
            a = {'bufferView': len(g['bufferViews']) - 1, 'componentType': ct, 'count': len(A), 'type': typ}
            if typ == 'VEC3': a['min'], a['max'] = A.min(0).tolist(), A.max(0).tolist()
            g['accessors'].append(a); return len(g['accessors']) - 1
        frame = next(i for i, m in enumerate(g['materials']) if m['name'] == 'MAT_Frame')
        g['meshes'][n['mesh']]['primitives'].append({'attributes': {'POSITION': add(pos, 'VEC3', 5126), 'NORMAL': add(nor, 'VEC3', 5126)}, 'indices': add(idx, 'SCALAR', 5123), 'material': frame})
    b['byteLength'] = len(buf); print(path, 'points moved', done); b['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(buf).decode(); json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
