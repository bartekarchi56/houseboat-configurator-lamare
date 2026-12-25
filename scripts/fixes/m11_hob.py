"""Modern 11: the hob and the plate under it.
  • The hobs hovered 2 cm above the worktop (their height was taken from the raised strip at the wall, 0.935)
    and their back edge stood in the wall: 2 cm down and 4.5 cm forward (build_m11_layouts.py has the same numbers).
  • The CAD steel plate that filled the hob cut-out was wider than the hob and showed as a light strip beside it:
    it now fills the whole cut-out and has the worktop's material.
Run on the unpacked file (make_m11.sh does it for a new build), then pack:  python3 scripts/fixes/m11_hob.py models/modern-proline-11-layouts.gltf.json"""
import json, sys, base64, struct
path = sys.argv[1]; g = json.load(open(path)); assert len(g['buffers']) == 1
head, b64 = g['buffers'][0]['uri'].split(',', 1); buf = bytearray(base64.b64decode(b64))
mat = lambda p: g['materials'][p['material']]['name']; WT = next(i for i, m in enumerate(g['materials']) if m['name'] == 'MAT_Worktop')
def loc(i):
    a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    f, z = {5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}[a['componentType']]
    return a, v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride', n * z), '<' + f * n
def read(i): a, o, s, f = loc(i); return [struct.unpack_from(f, buf, o + k * s) for k in range(a['count'])]
def write(i, vals):
    a, o, s, f = loc(i)
    for k, v in enumerate(vals): struct.pack_into(f, buf, o + k * s, *v)
    if a['type'] == 'VEC3': Q = read(i); a['min'], a['max'] = ([fn(q[c] for q in Q) for c in range(3)] for fn in (min, max))
name = {n['mesh']: n['name'] for n in g['nodes'] if 'mesh' in n}
hobs = {p['attributes']['POSITION'] for i, m in enumerate(g['meshes']) if name.get(i, '').startswith('CFG_Hob_') for p in m['primitives']}
if min(q[1] for i in hobs for q in read(i)) < .92: hobs = set()                     # already on the worktop
for i in hobs: write(i, [(x, y - .020, z - .045) for x, y, z in read(i)])       # glTF (x, z, -y); plan 3 mirrors the same meshes
print(len(hobs), 'hob parts moved')
def parts(n):
    for c in n.get('children', []):
        c = g['nodes'][c]
        if 'mesh' in c: assert not {'translation', 'rotation', 'scale', 'matrix'} & c.keys(); yield from g['meshes'][c['mesh']]['primitives']
        yield from parts(c)
for n in g['nodes']:
    if not n.get('name', '').startswith('INT_Kitchen') or not n.get('children'): continue
    ps = list(parts(n)); plate = [p for p in ps if mat(p) == 'Metal - Stal']
    if not plate: continue
    assert len(plate) == 1, (n['name'], len(plate))
    top = next(p for p in ps if mat(p) == 'MAT_Worktop'); at = plate[0]['attributes']; P = read(at['POSITION']); assert len(P) == 24
    lo, hi = ([f(q[c] for q in P) for c in range(3)] for f in (min, max)); mid = lambda c: (lo[c] + hi[c]) / 2
    Q = [(x + (.005 if x > mid(0) else -.005), y, z + (.005 if z > mid(2) else -.005)) for x, y, z in P]
    TP, TU, TN = (read(top['attributes'][k]) for k in ('POSITION', 'TEXCOORD_0', 'NORMAL'))
    near = min((k for k in range(len(TP)) if TN[k][1] > .9 and abs(TP[k][1] - hi[1]) < .002), key=lambda k: abs(TP[k][0] - hi[0]) + abs(TP[k][2] - hi[2]))
    du, dv = TU[near][0] - TP[near][0], TU[near][1] - TP[near][2]              # the worktop's grain runs on
    write(at['POSITION'], Q); write(at['TEXCOORD_0'], [(x + du, z + dv) for x, y, z in Q]); plate[0]['material'] = WT
    print(n['name'], 'plate', [round(v, 3) for v in lo + hi], 'uv shift', round(du, 2), round(dv, 2))
g['buffers'][0]['uri'] = head + ',' + base64.b64encode(bytes(buf)).decode()
json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
