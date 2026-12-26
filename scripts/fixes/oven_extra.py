"""The oven is an extra: puts its parts in a group of their own (CFG_Oven) and gives the cabinet door behind it
what the other doors have, the Hackås grip and the frame of the Enköping front (CFG_Oven_Door, shown without oven).
Run on unpacked files with the bpy module, then pack:
  python scripts/fixes/oven_extra.py models/modern-proline-10-interior.gltf.json ..."""
import bpy, sys, os, json, base64, struct
from mathutils import Matrix, Vector
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'interior'))
import interior_lib as L

def part(build):
    """Triangles of the objects build() makes, in its own frame: positions, normals, uv (three per triangle)"""
    old = set(bpy.data.objects); build(); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); out = []
    for o in set(bpy.data.objects) - old:
        if o.type != 'MESH': continue
        me = o.evaluated_get(dg).to_mesh(); me.calc_loop_triangles(); uv = me.uv_layers.active.data; nn = me.corner_normals
        for t in me.loop_triangles:
            for k in t.loops: out.append((me.vertices[me.loops[k].vertex_index].co.copy(), nn[k].vector.copy(), tuple(uv[k].uv)))
    for o in set(bpy.data.objects) - old: bpy.data.objects.remove(o)
    L.ROOT.clear(); return out

for path in [a for a in sys.argv[1:] if a.endswith('.json')]:
    g = json.load(open(path)); N = g['nodes']; buf = bytearray(base64.b64decode(g['buffers'][0]['uri'].split(',', 1)[1])); assert len(g['buffers']) == 1
    if any(n.get('name') == 'CFG_Oven' for n in N): print(path, 'done already'); continue
    par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}
    mat = lambda name: next(i for i, m in enumerate(g['materials']) if m['name'] == name)
    def add(vals, typ):
        while len(buf) % 4: buf.append(0)
        o = len(buf); n = {'VEC3': 3, 'VEC2': 2, 'SCALAR': 1}[typ]
        for v in vals: buf.extend(struct.pack('<%d%s' % (n, 'I' if typ == 'SCALAR' else 'f'), *v))
        g['bufferViews'].append({'buffer': 0, 'byteOffset': o, 'byteLength': len(buf) - o, 'target': 34963 if typ == 'SCALAR' else 34962})
        a = {'bufferView': len(g['bufferViews']) - 1, 'componentType': 5125 if typ == 'SCALAR' else 5126, 'count': len(vals), 'type': typ}
        if typ == 'VEC3': a['min'] = [min(v[j] for v in vals) for j in range(3)]; a['max'] = [max(v[j] for v in vals) for j in range(3)]
        g['accessors'].append(a); return len(g['accessors']) - 1
    def bounds(i):
        a = [g['accessors'][p['attributes']['POSITION']] for p in g['meshes'][N[i]['mesh']]['primitives']]
        lo = [min(x['min'][c] for x in a) for c in range(3)]; hi = [max(x['max'][c] for x in a) for c in range(3)]
        return Vector((lo[0], -hi[2], lo[1])), Vector((hi[0], -lo[2], hi[1]))              # CAD: (x, y, z up)
    for i in [i for i, n in enumerate(N) if n.get('name', '').endswith('__Oven_Front')]:
        k = par[i]; stem = N[i]['name'][:-len('Oven_Front')]; kids = [c for c in N[k]['children'] if N[c]['name'].startswith(stem + 'Oven_')]; assert len(kids) == 3
        q = i
        while q is not None: assert not {'matrix', 'translation', 'rotation', 'scale'} & N[q].keys(); q = par.get(q)
        lo, hi = bounds(i); wl, wh = bounds(next(c for c in kids if N[c]['name'].endswith('Oven_Window')))
        out = ((wl + wh) - (lo + hi)) / 2; ax = 0 if abs(out.x) > abs(out.y) else 1; s = 1 if out[ax] > 0 else -1; w = hi[1 - ax] - lo[1 - ax] + .01
        # own frame of the front: x to the side, +y out of the front, z up from the floor
        c = (lo + hi) / 2; f = lo[ax] if s > 0 else hi[ax]; y = Vector((0, 0, 0)); y[ax] = s; x = y.cross(Vector((0, 0, 1))); o = Vector((0, 0, lo.z - .105)); o[ax] = f; o[1 - ax] = c[1 - ax]
        M = Matrix((x, y, (0, 0, 1))).transposed(); n0 = len(N)
        def mesh(name, tris, m):
            P = [M @ p + o for p, _, _ in tris]; Q = [M @ n for _, n, _ in tris]; f3 = lambda v: (v.x, v.z, -v.y)
            g['meshes'].append({'name': name, 'primitives': [{'attributes': {'POSITION': add([f3(p) for p in P], 'VEC3'), 'NORMAL': add([f3(n) for n in Q], 'VEC3'),
                'TEXCOORD_0': add([(u, 1 - v) for _, _, (u, v) in tris], 'VEC2')}, 'indices': add([(j,) for j in range(len(P))], 'SCALAR'), 'material': mat(m)}]})
            N.append({'name': name, 'mesh': len(g['meshes']) - 1}); return len(N) - 1
        grip = mesh('CFG_Oven_Door__Grip', part(lambda: L.hackas('g', 0, .216 if w < .5 else .316, .654, 0, 'G')), 'MAT_Handle')
        rim = mesh('CFG_Oven_Door__Frame', part(lambda: L.shaker('f', -w / 2 + .002, w / 2 - .002, .102, .653, 0, 'G')), 'MAT_Kitchen_Front')
        N += [{'name': 'CFG_Handle_Hackas', 'children': [grip]}, {'name': 'CFG_Front_Frame', 'children': [rim]}]
        N += [{'name': 'CFG_Oven_Door', 'children': [len(N) - 2, len(N) - 1]}, {'name': 'CFG_Oven', 'children': kids}]
        N[k]['children'] = [c for c in N[k]['children'] if c not in kids] + [len(N) - 2, len(N) - 1]
        print(os.path.basename(path), 'oven', [round(v, 2) for v in (*lo, *hi)], 'faces', 'xy'[ax], s, 'cabinet %.2f m' % w)
    g['buffers'] = [{'byteLength': len(buf), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(buf)).decode()}]
    json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False)
