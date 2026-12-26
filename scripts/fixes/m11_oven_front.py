"""Modern 11 kitchens: the cabinet that can hold the oven has one flat panel over its door and drawer (never seen
while an oven always stood there). Splits it at the grip gap (0.654 to 0.682 m) like the cabinets beside it.
Run on the unpacked file:  python3 scripts/fixes/m11_oven_front.py models/modern-proline-11-layouts.gltf.json"""
import json, sys, base64, struct
path = sys.argv[1]; g = json.load(open(path)); buf = bytearray(base64.b64decode(g['buffers'][0]['uri'].split(',', 1)[1])); done = 0
CT = {5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
def read(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; f, s = CT[a['componentType']]; n = NC[a['type']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', n * s)
    return [struct.unpack_from('<' + f * n, buf, o + k * st) for k in range(a['count'])]
def add(vals, typ, ct=5126):
    while len(buf) % 4: buf.append(0)
    o = len(buf); f = CT[ct][0] * NC[typ]
    for v in vals: buf.extend(struct.pack('<' + f, *v))
    g['bufferViews'].append({'buffer': 0, 'byteOffset': o, 'byteLength': len(buf) - o, 'target': 34963 if typ == 'SCALAR' else 34962})
    a = {'bufferView': len(g['bufferViews']) - 1, 'componentType': ct, 'count': len(vals), 'type': typ}
    if typ == 'VEC3': a['min'] = [min(v[j] for v in vals) for j in range(3)]; a['max'] = [max(v[j] for v in vals) for j in range(3)]
    g['accessors'].append(a); return len(g['accessors']) - 1
for n in g['nodes']:
    if 'mesh' not in n or not n.get('name', '').startswith('INT_Kitchen'): continue
    for p in g['meshes'][n['mesh']]['primitives']:
        if g['materials'][p['material']]['name'] != 'MAT_Kitchen_Front': continue
        A = {k: read(v) for k, v in p['attributes'].items()}; P = A['POSITION']; I = [i[0] for i in read(p['indices'])]; out = []; hit = 0
        for t in range(0, len(I), 3):
            q = I[t:t + 3]; ys = [P[k][1] for k in q]; xs = [P[k][0] for k in q]
            if not (abs(min(ys) - .101) < .002 and abs(max(ys) - .854) < .002 and abs(max(xs) - min(xs) - .598) < .004 and max(P[k][2] for k in q) - min(P[k][2] for k in q) < .001 and abs(A['NORMAL'][q[0]][2]) > .9): out += q; continue
            hit += 1
            for lo, hi in ((.101, .654), (.682, .854)):                    # the same triangle squeezed into each half
                for k in q:
                    y = lo if P[k][1] < .4 else hi; dy = y - P[k][1]; out.append(len(P)); P.append((P[k][0], y, P[k][2])); A['NORMAL'].append(A['NORMAL'][k])
                    u, v = A['TEXCOORD_0'][k]; A['TEXCOORD_0'].append((u, v - dy))
        if hit:
            assert hit == 2 and set(A) == {'POSITION', 'NORMAL', 'TEXCOORD_0'}, (hit, set(A)); done += 1
            p['attributes'] = {k: add(v, 'VEC2' if k == 'TEXCOORD_0' else 'VEC3') for k, v in A.items()}; p['indices'] = add([(i,) for i in out], 'SCALAR', 5125)
print(done, 'fronts split'); assert done == 2
g['buffers'] = [{'byteLength': len(buf), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(buf)).decode()}]
json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
