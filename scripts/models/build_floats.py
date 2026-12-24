"""Detailed polyethylene floats in place of the simple float boxes of the CAD export.

Source: the Archicad FBX with the float library object (Pływaki_.fbx, layer '320-W Umeblowanie',
material GDLM18_model_material_1). One row of it is cut into its three kinds of piece:
the domed bow nose, a middle segment (repeated every 0.745 m) and the stern end. For each model
the pieces are lined up again over the whole length of the hull, a little larger, top under
the deck frame. Material MAT_Hull_Paint, so the Floats option (polyethylene / aluminium)
colours them as before; the old boxes are removed from the main model by strip_old_floats.py.

Run:  bvenv/bin/python build_floats.py -- <Pływaki.fbx> <m9|m10|m11|m15|m16> <out.gltf>
"""
import sys, os, math
import bpy, bmesh
from mathutils import Vector, Matrix

FBX, MODEL, OUT = sys.argv[-3:]

# Float rows (CAD metres): x from..to, y centre. They run the whole length of the hull, nose tip just
# under the bow edge of the deck, end piece just under the stern edge; the outer side is 0.25 m in from
# the side of the deck (the corners are cut off, so further out they would stick out there).
SEC = 1.15                                     # section: 15 % over the library object (0.88 x 0.90 m)
ROWS = {
    'm9':  [(160.69, 169.44, 16.291 + s * 1.18) for s in (-1, 1)],
    'm10': [(83.10, 93.12, 16.433 + s * 1.32) for s in (-1, 1)],
    'm11': [(82.00, 93.12, 16.859 + s * 1.745) for s in (-1, 1)],
    'm15': [(145.68, 160.84, 17.236 + s * 2.10) for s in (-1, 1)],
    # trimaran: the middle row on the centre line stops in front of the outboards
    'm16': [(145.68, 161.79, 17.236 + s * 2.10) for s in (-1, 1)] + [(145.68, 160.72, 17.25)],
}[MODEL]
TOP = {'m16': -0.497}.get(MODEL, -0.172)   # Modern 16: under the steel frame, the whole height shows (as the CAD floats)
NOSE_FACES = 4000          # the nose is a 21 500-face dome: decimated, it looks the same

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=FBX)
src = bpy.data.objects['320-W Umeblowanie']
mi = next(i for i, m in enumerate(src.data.materials) if m.name.startswith('GDLM18_model_material'))

# --- cut one row (x 138.6..148.8, y 14.8..15.8) into connected pieces ---------------------------
bm = bmesh.new(); bm.from_mesh(src.data); bm.transform(src.matrix_world)
keep = {f for f in bm.faces if f.material_index == mi and 138.5 < f.calc_center_median().x < 148.8 and 14.8 < f.calc_center_median().y < 15.8}
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in keep], context='FACES')
for f in bm.faces: f.tag = False
pieces = []
for f in bm.faces:
    if f.tag: continue
    stack, comp = [f], []; f.tag = True
    while stack:
        g = stack.pop(); comp.append(g)
        for e in g.edges:
            for h in e.link_faces:
                if not h.tag: h.tag = True; stack.append(h)
    xs = [v.co.x for g in comp for v in g.verts]
    pieces.append((min(xs), max(xs), comp))
pieces.sort(key=lambda p: p[0])
nose, middles, end = pieces[0], pieces[1:-1], pieces[-1]
assert len(middles) >= 3, len(pieces)
row_verts = {v for p in pieces for f in p[2] for v in f.verts}       # only the kept row
y_c = (min(v.co.y for v in row_verts) + max(v.co.y for v in row_verts)) / 2
z_top = max(v.co.z for v in row_verts)
print(f'row centre y {y_c:.3f}, top z {z_top:.3f}')
pitch = (middles[-1][0] - middles[1][0]) / (len(middles) - 2)
first_mid = middles[0][0] - nose[0]                 # nose start → first middle start
end_off = end[0] - middles[-1][0]                    # last middle start → end start
end_len = end[1] - end[0]
print(f'pieces: nose {nose[1]-nose[0]:.3f}  {len(middles)} middles, pitch {pitch:.4f}  end {end_len:.3f}')

def template(name, piece, x0):
    """Mesh of one piece, local origin at its start x, row centre y, top z."""
    b2 = bmesh.new(); vmap = {}
    for f in piece[2]:
        vs = []
        for v in f.verts:
            if v not in vmap: vmap[v] = b2.verts.new((v.co.x - x0, v.co.y - y_c, v.co.z - z_top))
            vs.append(vmap[v])
        try: b2.faces.new(vs)
        except ValueError: pass
    bmesh.ops.remove_doubles(b2, verts=b2.verts, dist=1e-5)
    me = bpy.data.meshes.new(name); b2.to_mesh(me); b2.free()
    return me

T_NOSE = template('nose', nose, nose[0])
T_MID = template('mid', middles[1], middles[1][0])     # an inner one: both joints are lugs
T_END = template('end', end, end[0])
bm.free()

# Decimate the nose dome
o = bpy.data.objects.new('tmp', T_NOSE); bpy.context.scene.collection.objects.link(o)
d = o.modifiers.new('dec', 'DECIMATE'); d.ratio = min(1.0, NOSE_FACES / max(1, len(T_NOSE.polygons)))
T_NOSE = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
bpy.data.objects.remove(o)

# --- assemble the rows for this model -------------------------------------------------------------
HULL = bpy.data.materials.new('MAT_Hull_Paint'); HULL.use_nodes = True
b = HULL.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (0.016, 0.017, 0.019, 1); b.inputs['Roughness'].default_value = 0.72

out = bmesh.new()
def place(me, x, y, kx):
    tmp = bmesh.new(); tmp.from_mesh(me)
    bmesh.ops.transform(tmp, matrix=Matrix.Diagonal((kx, SEC, SEC, 1)), verts=tmp.verts)
    bmesh.ops.translate(tmp, vec=Vector((x, y, TOP)), verts=tmp.verts)
    tmp2 = bpy.data.meshes.new('t'); tmp.to_mesh(tmp2); tmp.free()
    out.from_mesh(tmp2); bpy.data.meshes.remove(tmp2)

# Joint sleeves: where two pieces meet, their rounded ends leave V-shaped gaps at the bottom, and the
# light ground shows through them as white triangles. A dark elliptic sleeve inside each joint closes them.
xs_ = [v.co.x for v in T_MID.vertices]; xm0, xm1 = min(xs_), max(xs_)
mv = [v.co for v in T_MID.vertices if xm0 + 0.25 * (xm1 - xm0) < v.co.x < xm0 + 0.75 * (xm1 - xm0)] or [v.co for v in T_MID.vertices]
SY = SEC * (max(c.y for c in mv) - min(c.y for c in mv)) / 2 * 0.985     # half width, just inside the skin
SZ0, SZ1 = SEC * min(c.z for c in mv), SEC * max(c.z for c in mv)
SZ = (SZ1 - SZ0) / 2 * 0.985; SZC = (SZ0 + SZ1) / 2
print(f'section: half width {SY:.3f}, height {SZ1 - SZ0:.3f}')
def sleeve(x, y, half=0.10, seg=32):
    tmp = bmesh.new()
    ring = lambda xx: [tmp.verts.new((xx, y + SY * math.cos(2 * math.pi * i / seg), TOP + SZC + SZ * math.sin(2 * math.pi * i / seg))) for i in range(seg)]
    a_, b_ = ring(x - half), ring(x + half)
    for i in range(seg):
        j = (i + 1) % seg
        tmp.faces.new((a_[i], a_[j], b_[j], b_[i]))
    tmp.faces.new(list(reversed(a_))); tmp.faces.new(b_)
    tmp2 = bpy.data.meshes.new('s'); tmp.to_mesh(tmp2); tmp.free()
    out.from_mesh(tmp2); bpy.data.meshes.remove(tmp2)

def length(k): return first_mid + (k - 1) * pitch + end_off + end_len
for x0, x1, yc in ROWS:
    L = x1 - x0
    k = min(range(1, 40), key=lambda n: abs(L / length(n) - SEC))       # segments, then stretched to the exact length
    kx = L / length(k); X = lambda d: x0 + kx * d
    place(T_NOSE, x0, yc, kx)
    for i in range(k): place(T_MID, X(first_mid + i * pitch), yc, kx)
    place(T_END, X(first_mid + (k - 1) * pitch + end_off), yc, kx)
    for i in range(k): sleeve(X(first_mid + i * pitch), yc)                          # nose / middle joints
    sleeve(X(first_mid + (k - 1) * pitch + end_off), yc)                             # last middle / end
    print(f'row y {yc:.3f}: {x0:.2f}..{x1:.2f} ({L:.2f} m), {k} segments, stretched {kx:.3f}')

# Box-projected UVs in metres (the aluminium option uses a plate texture)
uv = out.loops.layers.uv.verify()
for f in out.faces:
    n = f.normal; ax = max(range(3), key=lambda i: abs(n[i]))
    for l in f.loops:
        c = l.vert.co
        l[uv].uv = (c.y, c.z) if ax == 0 else (c.x, c.z) if ax == 1 else (c.x, c.y)

me = bpy.data.meshes.new('EXT_Floats'); out.to_mesh(me); out.free()
me.materials.append(HULL)
me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(35))   # round tube, crisp joints
root = bpy.data.objects.new('EXT_Floats', None); bpy.context.scene.collection.objects.link(root)
ob = bpy.data.objects.new('EXT_Floats_PE', me); bpy.context.scene.collection.objects.link(ob); ob.parent = root
for o in list(bpy.context.scene.objects):
    if o not in (root, ob): bpy.data.objects.remove(o)
print('faces', len(me.polygons))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLTF_SEPARATE', export_yup=True, export_apply=True, export_materials='EXPORT')
