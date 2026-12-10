"""Electric outboard (40 hp class) for the Electric Floating package.

Modelled after the supplier photo: graphite domed cowling with a dark lower cowl, an air slot at
the back, a green swoosh on both sides and a "40" badge, long shaft leg with a splash plate and
an anti-cavitation plate, torpedo gearcase with skeg and a three-blade propeller, transom
clamp bracket with tilt tube.

Built in CAD coordinates (metres, z up) at each outboard position of the model, so it takes
the place of the petrol outboard (CFG_Drive_Outboard) exactly. One root CFG_Drive_Electric;
with two motors each is its own node, CFG_Drive_Electric_A / _B.

Run:  bvenv/bin/python build_emotor.py -- <m9|m10|m11> <out.gltf>
then: python3 tools/pack_gltf.py <out.gltf> models modern-proline-XX-emotor
"""
import sys, math
import bpy, bmesh
from mathutils import Vector, Matrix

MODEL, OUT = sys.argv[-2:]
# Transom clamp point of each petrol outboard (CAD x of the bracket face, y centre, z of its top)
MOUNTS = {
    'm9':  [(168.898, 16.297, -0.03)],
    'm10': [(92.585, 16.495, -0.03)],
    'm11': [(92.585, 16.374, -0.03), (92.585, 17.374, -0.03)],   # in place of the two petrol outboards
}[MODEL]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def mat(name, rgb, rough, metal=0.0, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if coat and 'Coat Weight' in b.inputs: b.inputs['Coat Weight'].default_value = coat
    return m

def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

M_COWL = mat('EMotor cowl graphite', srgb('#6b7077'), 0.38, 0.15, coat=0.5)
M_LOWER = mat('EMotor lower cowl', srgb('#232528'), 0.45, 0.2)
M_LEG = mat('EMotor leg graphite', srgb('#3a3d42'), 0.4, 0.25)
M_PROP = mat('EMotor propeller', srgb('#16171a'), 0.32, 0.5)
M_GREEN = mat('EMotor green', srgb('#35b54a'), 0.35)
M_GREEN2 = mat('EMotor green dark', srgb('#1c7a35'), 0.4)
M_YELLOW = mat('EMotor yellow', srgb('#f2b705'), 0.35)          # hybrid pair: the petrol engine's stripe
M_YELLOW2 = mat('EMotor yellow dark', srgb('#b07c00'), 0.4)
M_WHITE = mat('EMotor badge', srgb('#f2f2f0'), 0.4)
M_STEEL = mat('EMotor bracket steel', srgb('#b9bdc1'), 0.3, 1.0)

def obj(name, me, m):
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    if m: me.materials.append(m)
    return o

def apply_mods(o):
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)

def rbox(name, x0, x1, y0, y1, z0, z1, m, bevel=0.0, seg=3, top_scale=None):
    """Box with rounded edges; top_scale=(sx, sy, dx) narrows/moves the top face."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector(((v.co.x + .5) * (x1 - x0) + x0, (v.co.y + .5) * (y1 - y0) + y0, (v.co.z + .5) * (z1 - z0) + z0))
    if top_scale:
        sx, sy, dx = top_scale; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        for v in bm.verts:
            if v.co.z > (z0 + z1) / 2: v.co.x = cx + (v.co.x - cx) * sx + dx; v.co.y = cy + (v.co.y - cy) * sy
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = obj(name, me, m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'NONE'
        apply_mods(o)
    return o

def cyl(name, p, axis, r, length, m, verts=32, r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r if r2 is None else r2, depth=length)
    rot = {'x': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'y': Matrix.Rotation(math.pi / 2, 4, 'X'), 'z': Matrix()}[axis]
    bmesh.ops.transform(bm, matrix=Matrix.Translation(p) @ rot, verts=bm.verts)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return obj(name, me, m)

def blob(name, c, s, m, cut_below=None, seg=48):
    """Ellipsoid (centre c, semi-axes s), optionally cut flat below z = cut_below."""
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1)
    for v in bm.verts: v.co = Vector((c[0] + v.co.x * s[0], c[1] + v.co.y * s[1], c[2] + v.co.z * s[2]))
    if cut_below is not None:
        r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, cut_below), plane_no=(0, 0, 1), clear_inner=True)
        edges = [e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        bmesh.ops.edgeloop_fill(bm, edges=edges)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return obj(name, me, m)

def superbox(name, c, s, m, p=4.0, cut_below=None, seg=64, taper=None):
    """Rounded 'superellipsoid' cowling shape: |x|^p + |y|^p + |z|^p = 1 scaled by s.
    taper(z01) → (sx, sy) narrows it towards the bottom."""
    o = blob(name, (0, 0, 0), (1, 1, 1), m, None, seg)
    me = o.data
    for v in me.vertices:
        x, y, z = v.co; n = (abs(x) ** p + abs(y) ** p + abs(z) ** p) ** (1 / p) or 1
        x, y, z = x / n, y / n, z / n
        sx, sy = taper((z + 1) / 2) if taper else (1, 1)
        v.co = Vector((c[0] + x * s[0] * sx, c[1] + y * s[1] * sy, c[2] + z * s[2]))
    if cut_below is not None:
        bm = bmesh.new(); bm.from_mesh(me)
        r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, cut_below), plane_no=(0, 0, 1), clear_inner=True)
        bmesh.ops.edgeloop_fill(bm, edges=[e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)])
        bm.to_mesh(me); bm.free()
    return o

def ribbon(name, pts, widths, side, target, m, off=0.0025):
    """Swoosh decal: strip along pts (x, z) on the cowling side (side = ±1), projected onto it."""
    bm = bmesh.new(); rows = []
    for i, ((x, z), w) in enumerate(zip(pts, widths)):
        a = pts[max(i - 1, 0)]; b = pts[min(i + 1, len(pts) - 1)]
        tx, tz = b[0] - a[0], b[1] - a[1]; L = math.hypot(tx, tz) or 1
        nx, nz = -tz / L, tx / L
        rows.append((bm.verts.new((x + nx * w / 2, side * 0.5, z + nz * w / 2)), bm.verts.new((x - nx * w / 2, side * 0.5, z - nz * w / 2))))
    for (a1, a2), (b1, b2) in zip(rows, rows[1:]):
        f = bm.faces.new((a1, b1, b2, a2) if side > 0 else (a2, b2, b1, a1))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = obj(name, me, m)
    sub = o.modifiers.new('s', 'SUBSURF'); sub.levels = 2; sub.subdivision_type = 'SIMPLE'
    sw = o.modifiers.new('w', 'SHRINKWRAP'); sw.target = target; sw.wrap_method = 'PROJECT'
    sw.use_project_y = True; sw.use_negative_direction = True; sw.use_positive_direction = True; sw.offset = off
    apply_mods(o)
    return o

def foil(name, stations, m, n=40):
    """Streamlined leg: NACA 00xx sections lofted through stations (z, x_lead, chord, thickness ratio);
    leading edge towards the boat (low x), as the water meets it."""
    bm = bmesh.new(); rings = []
    for z, xl, c, t in stations:
        ring = []
        for k in range(n):
            a = 2 * math.pi * k / n; u = (1 - math.cos(a)) / 2       # 0 → 1 → 0 around the section
            yt = 5 * t * c * (0.2969 * math.sqrt(u) - 0.126 * u - 0.3516 * u ** 2 + 0.2843 * u ** 3 - 0.1036 * u ** 4)
            ring.append(bm.verts.new((xl + u * c, yt if k < n / 2 else -yt, z)))
        rings.append(ring)
    for r1, r2 in zip(rings, rings[1:]):
        for k in range(n):
            bm.faces.new((r1[k], r1[(k + 1) % n], r2[(k + 1) % n], r2[k]))
    for r in (rings[0], rings[-1]): bm.faces.new(r)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return obj(name, me, m)

def decal_top(name, x0, x1, y0, y1, target, m, n=8):
    """Flat dark patch (the air slot) laid onto the top of the cowling."""
    bm = bmesh.new()
    vs = [[bm.verts.new((x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * j / n, 1.0)) for j in range(n + 1)] for i in range(n + 1)]
    for i in range(n):
        for j in range(n): bm.faces.new((vs[i][j], vs[i + 1][j], vs[i + 1][j + 1], vs[i][j + 1]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = obj(name, me, m)
    sw = o.modifiers.new('w', 'SHRINKWRAP'); sw.target = target; sw.wrap_method = 'PROJECT'
    sw.use_project_z = True; sw.use_negative_direction = True; sw.offset = 0.002
    apply_mods(o)
    return o

def badge(text, target, at, normal, size, m):
    """Raised text projected onto the cowling."""
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = text; cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'
    cu.extrude = 0.0008
    t = bpy.data.objects.new('t', cu); scene.collection.objects.link(t)
    # text lies in its XY plane facing +Z: turn it to face `normal` (here +x, the back of the cowl)
    t.matrix_world = Matrix.Translation(at) @ Matrix.Rotation(math.pi / 2, 4, 'Y') @ Matrix.Rotation(math.pi / 2, 4, 'Z')
    bpy.context.view_layer.objects.active = t; t.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.view_layer.objects.active; o.name = 'EMotor badge'; o.data.materials.clear(); o.data.materials.append(m)
    sw = o.modifiers.new('w', 'SHRINKWRAP'); sw.target = target; sw.wrap_method = 'PROJECT'
    sw.use_project_x = True; sw.use_negative_direction = True; sw.use_positive_direction = True; sw.offset = 0.002
    apply_mods(o)
    return o

def motor(accent=None, accent2=None):
    accent, accent2 = accent or M_GREEN, accent2 or M_GREEN2
    """One motor, origin at the transom clamp point (top of the bracket), +x = aft."""
    parts = []
    # --- cowling: domed top over a dark lower cowl, wider at the back
    top = superbox('EMotor cowl', (0.62, 0, 0.25), (0.355, 0.222, 0.235), M_COWL, p=3.0, cut_below=0.13,
                   taper=lambda t: (1.0, 0.86 + 0.14 * min(1, t * 2.2)))
    parts.append(top)
    lower = superbox('EMotor lower cowl', (0.61, 0, 0.11), (0.345, 0.214, 0.12), M_LOWER, p=2.6, cut_below=0.0,
                     taper=lambda t: (0.62 + 0.38 * t ** 0.7, 0.45 + 0.55 * t ** 0.7))
    parts.append(lower)
    parts.append(superbox('EMotor cowl seam', (0.62, 0, 0.133), (0.358, 0.225, 0.007), M_LOWER, p=4))
    # air slot at the top back
    parts.append(decal_top('EMotor slot', 0.80, 0.92, -0.08, 0.08, top, M_LOWER))
    # swoosh on both sides (light over dark green), "40" on the back
    for side in (1, -1):
        pts = [(0.36 + 0.06 * i, 0.20 + 0.06 * math.sin(i / 8 * math.pi * 0.9) + 0.014 * i) for i in range(9)]
        parts.append(ribbon('EMotor swoosh', pts, [0.004, 0.02, 0.034, 0.04, 0.04, 0.034, 0.026, 0.014, 0.003], side, top, accent, 0.003))
        pts2 = [(x + 0.02, z - 0.022) for x, z in pts[1:-1]]
        parts.append(ribbon('EMotor swoosh dark', pts2, [0.003, 0.01, 0.014, 0.016, 0.014, 0.01, 0.003], side, top, accent2, 0.0025))
    parts.append(badge('40', top, Vector((0.97, 0.0, 0.30)), 'x', 0.085, M_WHITE))
    # --- leg: tapering hydrofoil section, splash plate, anti-cavitation plate
    parts.append(foil('EMotor leg', [(0.03, 0.40, 0.34, 0.30), (-0.30, 0.43, 0.29, 0.30), (-0.80, 0.45, 0.26, 0.28)], M_LEG))
    parts.append(rbox('EMotor splash plate', 0.40, 0.80, -0.10, 0.10, -0.47, -0.455, M_LEG, bevel=0.006, seg=2))
    plate = rbox('EMotor cav plate', 0.40, 0.92, -0.135, 0.135, -0.80, -0.785, M_LEG, bevel=0.006, seg=2)
    parts.append(plate)
    parts.append(rbox('EMotor trim tab', 0.80, 0.90, -0.012, 0.012, -0.86, -0.80, M_LEG, bevel=0.004, seg=2))
    # --- gearcase torpedo with skeg
    tor = blob('EMotor gearcase', (0.62, 0, -0.93), (0.20, 0.062, 0.062), M_LEG)
    parts.append(tor)
    parts.append(foil('EMotor gear neck', [(-0.79, 0.47, 0.24, 0.32), (-0.93, 0.50, 0.20, 0.34)], M_LEG))
    parts.append(rbox('EMotor skeg', 0.56, 0.72, -0.011, 0.011, -1.10, -0.93, M_LEG, bevel=0.006, seg=2, top_scale=(1.0, 1.0, 0.0)))
    # --- propeller: hub, cone and three blades
    parts.append(cyl('EMotor hub', Vector((0.84, 0, -0.93)), 'x', 0.040, 0.09, M_PROP))
    parts.append(cyl('EMotor hub cone', Vector((0.905, 0, -0.93)), 'x', 0.036, 0.04, M_PROP, r2=0.012))
    for k in range(3):
        a = k * 2 * math.pi / 3
        bl = blob('EMotor blade', (0, 0, 0), (0.022, 0.075, 0.009), M_PROP, seg=24)
        me = bl.data
        for v in me.vertices:   # sweep and twist the blade along its length
            r = v.co.y + 0.075; tw = 0.55 - 0.9 * (r / 0.15)
            v.co = Vector((v.co.x * math.cos(tw) - v.co.z * math.sin(tw), r + 0.03, v.co.x * math.sin(tw) + v.co.z * math.cos(tw)))
            v.co.x += 0.03 * (r / 0.15) ** 2
        me.transform(Matrix.Translation((0.835, 0, -0.93)) @ Matrix.Rotation(a, 4, 'X'))
        parts.append(bl)
    # --- transom bracket: clamp plates, clamp screws, tilt tube, swivel tube
    for side in (1, -1):
        parts.append(rbox('EMotor bracket', 0.00, 0.30, side * 0.075 - 0.012, side * 0.075 + 0.012, -0.36, 0.02, M_LOWER, bevel=0.008, seg=2, top_scale=(1.15, 1.0, 0.02)))
        parts.append(cyl('EMotor clamp screw', Vector((-0.03, side * 0.075, -0.24)), 'x', 0.012, 0.10, M_STEEL, verts=16))
        parts.append(cyl('EMotor clamp pad', Vector((-0.07, side * 0.075, -0.24)), 'x', 0.03, 0.012, M_LOWER, verts=20))
    parts.append(cyl('EMotor tilt tube', Vector((0.24, 0, -0.02)), 'y', 0.026, 0.20, M_STEEL, verts=24))
    parts.append(rbox('EMotor swivel', 0.30, 0.45, -0.06, 0.06, -0.50, -0.02, M_LOWER, bevel=0.025, seg=3))
    parts.append(cyl('EMotor cable', Vector((0.30, 0, 0.06)), 'x', 0.016, 0.12, M_LOWER, verts=16))
    return parts

# Hybrid package (twin mounts only): the same engine body at the first mount with a yellow stripe,
# beside the green electric one at the second mount, so the pair reads as one matched set
JOBS = [('CFG_Drive_Electric', i, m, None) for i, m in enumerate(MOUNTS)]
if len(MOUNTS) > 1: JOBS.append(('CFG_Drive_Hybrid', 0, MOUNTS[0], (M_YELLOW, M_YELLOW2)))
roots = {}
for rname, i, (x, y, z), acc in JOBS:
    if rname not in roots:
        roots[rname] = bpy.data.objects.new(rname, None); scene.collection.objects.link(roots[rname])
    root = roots[rname]
    parts = motor(*(acc or ()))
    for p in parts:
        bpy.ops.object.select_all(action='DESELECT')
    for p in parts: p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = (f'CFG_Drive_Electric_{"AB"[i]}' if rname == 'CFG_Drive_Electric' else 'CFG_Drive_Hybrid_Petrol') if len(MOUNTS) > 1 else 'EMotor 1'
    o.data.transform(Matrix.Translation((x, y, z)))
    for p in o.data.polygons: p.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(40)) if hasattr(o.data, 'set_sharp_from_angle') else None
    o.parent = root
print('faces', sum(len(o.data.polygons) for r in roots.values() for o in r.children))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLTF_SEPARATE', export_yup=True, export_apply=True, export_materials='EXPORT')
