import bpy, bmesh, sys, json
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-3])
Z = float(sys.argv[-2]); out = sys.argv[-1]
segs = []
dg = bpy.context.evaluated_depsgraph_get()
for o in bpy.context.scene.objects:
    if o.type != 'MESH': continue
    bm = bmesh.new(); bm.from_mesh(o.data); bm.transform(o.matrix_world)
    mats = [m.name if m else '' for m in o.data.materials]
    for f in bm.faces:
        zs = [v.co.z for v in f.verts]
        if min(zs) > Z or max(zs) < Z: continue
        pts = []
        vs = list(f.verts)
        for i in range(len(vs)):
            a, b = vs[i].co, vs[(i + 1) % len(vs)].co
            if (a.z - Z) * (b.z - Z) < 0 or a.z == Z:
                t = 0 if a.z == Z else (Z - a.z) / (b.z - a.z)
                pts.append((a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t))
        if len(pts) >= 2: segs.append([pts[0], pts[1], mats[f.material_index] if f.material_index < len(mats) else '', o.name])
    bm.free()
json.dump(segs, open(out, 'w'))
print('segments', len(segs))
