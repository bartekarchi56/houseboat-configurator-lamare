"""Remove the Archicad sink + tap and the worktop module around it from a main model, so the
interior's sink options (CFG_Sink_*, each with its own worktop piece) can replace them.
usage: python3 cut_sink.py models/modern-proline-10.gltf.json 87.907 88.507   (CAD x range of the module)
       python3 cut_sink.py models/modern-proline-16.gltf.json 18.119 18.719 y (a kitchen along y: CAD y range)
Prints the bounding boxes of what was removed. Safe to run twice (nothing left to remove)."""
import json, sys, base64, struct

path, X0, X1 = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
AX = 1 if sys.argv[4:5] == ['y'] else 0
g = json.load(open(path))
uri = g['buffers'][0]['uri']; head, b64 = uri.split(',', 1); buf = bytearray(base64.b64decode(b64))
CT = {5121: ('B', 1), 5123: ('H', 2), 5125: ('I', 4)}

def read(acc_i):
    a = g['accessors'][acc_i]; bv = g['bufferViews'][a['bufferView']]
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; f, s = CT.get(a['componentType'], ('f', 4))
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', n * s)
    return [struct.unpack_from('<' + f * n, buf, off + i * stride) for i in range(a['count'])]

node = next(n for n in g['nodes'] if 'Umeblowanie' in n.get('name', ''))
mesh = g['meshes'][node['mesh']]
keep_prims = []
for p in mesh['primitives']:
    name = g['materials'][p['material']]['name']
    pos = read(p['attributes']['POSITION'])            # local: (X, -Y, -Z) of the CAD model
    cad = lambda i: (pos[i][0], -pos[i][1], -pos[i][2])
    if name.startswith('Metal - Żeliwo'):
        print('removed sink/tap primitive', len(pos), 'verts'); continue
    if name.startswith('Kamień'):
        idx = [i[0] for i in read(p['indices'])]
        tris = [idx[i:i + 3] for i in range(0, len(idx), 3)]
        out, gone = [], []
        for t in tris:
            c = [sum(cad(i)[k] for i in t) / 3 for k in range(3)]
            (gone if X0 - 1e-3 <= c[AX] <= X1 + 1e-3 else out).append(t)
        if gone:
            vs = [cad(i) for t in gone for i in t]
            print('removed worktop tris', len(gone), 'bbox', [round(min(v[k] for v in vs), 4) for k in range(3)], [round(max(v[k] for v in vs), 4) for k in range(3)])
            lip = [cad(i) for t in gone for i in t if cad(i)[2] > 0.9155]
            if lip: print('  lip bbox', [round(min(v[k] for v in lip), 4) for k in range(3)], [round(max(v[k] for v in lip), 4) for k in range(3)])
            while len(buf) % 4: buf.append(0)
            flat = [i for t in out for i in t]
            data = struct.pack('<%dI' % len(flat), *flat)
            g['bufferViews'].append({'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(data), 'target': 34963})
            buf += data
            g['accessors'].append({'bufferView': len(g['bufferViews']) - 1, 'componentType': 5125, 'count': len(flat), 'type': 'SCALAR'})
            p['indices'] = len(g['accessors']) - 1
    keep_prims.append(p)
mesh['primitives'] = keep_prims
g['buffers'][0]['byteLength'] = len(buf)
g['buffers'][0]['uri'] = head + ',' + base64.b64encode(bytes(buf)).decode()
json.dump(g, open(path, 'w'), separators=(',', ':'))
