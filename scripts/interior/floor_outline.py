# Plan at floor level: floor slab top outline (Stropy, walnut faces at top) + objects that reach down to the floor near its edge
import bpy, bmesh, sys, json
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-2]); out = sys.argv[-1]
res = {'floor': [], 'objs': {}}
for o in bpy.context.scene.objects:
    if o.type != 'MESH': continue
    bm = bmesh.new(); bm.from_mesh(o.data); bm.transform(o.matrix_world); bm.normal_update()
    mats = [m.name if m else '' for m in o.data.materials]
    for f in bm.faces:
        mn = mats[f.material_index] if f.material_index < len(mats) else ''
        if 'Stropy' in o.name and mn.startswith('Drewno - Orzech') and f.normal.z > 0.9:
            res['floor'].append([[v.co.x, v.co.y, v.co.z] for v in f.verts])
    zs = [v.co.z for v in bm.verts]
    if zs and min(zs) < 0.15 and max(zs) > 0.5:
        xs = [v.co.x for v in bm.verts]; ys = [v.co.y for v in bm.verts]
        res['objs'][o.name] = [min(xs), max(xs), min(ys), max(ys), min(zs), max(zs), sorted(set(mats))[:6]]
    bm.free()
json.dump(res, open(out, 'w'))
