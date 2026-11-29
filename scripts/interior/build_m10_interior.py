"""Modern 10 ProLine: interior furniture and details, built as separate named objects.

Run:  bvenv/bin/python build_m10_interior.py -- <out.gltf>
Coordinates are the Archicad/Blender model frame (metres, floor z = 0, ceiling z = 2.41).
Every configurable surface uses a MAT_* material, every optional object sits under a CFG_* empty,
so the configurator can recolour and show/hide them by name.
"""
import bpy, bmesh, sys, math, random
from mathutils import Vector, Matrix

bpy.ops.wm.read_factory_settings(use_empty=True)
OUT = sys.argv[-1]
scene = bpy.context.scene
CEIL = 2.41

# ---------------------------------------------------------------- materials
MATS = {}
def mat(name, color, rough=0.6, metal=0.0, emit=None, alpha=None, tex=None):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*srgb(color), 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*srgb(emit), 1); b.inputs['Emission Strength'].default_value = 1.0
    if alpha is not None:
        b.inputs['Alpha'].default_value = alpha; m.blend_method = 'BLEND'
    if tex:
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(tex)
        m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    MATS[name] = m; return m

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

# Configurable (MAT_*) and fixed (INT_*) materials. Colours are the standard choice.
M = {
    'front':   mat('MAT_Kitchen_Front', '#8a5a3c', 0.6),     # recoloured by the configurator
    'handle':  mat('MAT_Handle', '#1c1c1e', 0.4, 0.6),
    'top':     mat('MAT_Worktop', '#f2f0ec', 0.3),
    'sofa':    mat('MAT_Sofa', '#8f8a83', 0.95),
    'chair':   mat('MAT_Chair', '#a39584', 0.9),
    'bunk':    mat('MAT_Bunk', '#5a3d2b', 0.6),
    'bathfit': mat('MAT_Bath_Fitting', '#161618', 0.35, 0.7),
    'curtain': mat('MAT_Curtain', '#9a9894', 0.95),
    'plisse':  mat('MAT_Plisse', '#e9e6df', 0.9),
    'dwall':   mat('MAT_Design_Wall', '#f2f1ee', 0.7),
    'tiles':   mat('MAT_Bath_Wall', '#f4f4f2', 0.3),
    'oven':    mat('MAT_Oven', '#1b1b1d', 0.35, 0.3),
    'kwall':   mat('MAT_Kitchen_Wall', '#f2f2f0', 0.4),
    'lampA':   mat('MAT_Lamp', '#1a1a1c', 0.45, 0.4),
    'leather': mat('INT_Leather', '#b8774f', 0.6),
    'socket':  mat('MAT_Socket', '#3a3b3e', 0.4),
    'skirt':   mat('MAT_Skirting', '#9a9a98', 0.5),
    'rad':     mat('MAT_Radiator', '#3a3b3e', 0.4, 0.3),
    'gold':    mat('INT_Gold', '#c9a15a', 0.25, 1.0),
    'white':   mat('INT_White_Gloss', '#f4f4f2', 0.25),
    'whitem':  mat('INT_White_Matt', '#efeeea', 0.7),
    'black':   mat('INT_Black_Metal', '#18181a', 0.45, 0.5),
    'ceramic': mat('INT_Ceramic', '#f7f7f5', 0.12),
    'glass':   mat('INT_Shower_Glass', '#dfe8e8', 0.03, 0, alpha=0.18),
    'frost':   mat('INT_Frosted_Pane', '#eef2f2', 0.35, 0, alpha=0.55),
    'mirror':  mat('INT_Mirror', '#e8eaec', 0.03, 1.0),
    'steel':   mat('INT_Steel', '#c9ccce', 0.3, 1.0),
    'bed':     mat('INT_Bedding', '#f5f4f0', 0.95),
    'hob':     mat('INT_Hob_Glass', '#0d0d0f', 0.08),
    'hobring': mat('INT_Hob_Ring', '#3a3a3e', 0.3),
    'screen':  mat('INT_Screen', '#050506', 0.08),
    'led':     mat('INT_LED', '#ffffff', 0.5, 0, emit='#fff4e0'),
    'tray':    mat('INT_Shower_Tray', '#f2f2f0', 0.4),
    'tabletop':mat('INT_Table_Top', '#efe9e0', 0.4),
    'rubber':  mat('INT_Dark_Plastic', '#2a2a2c', 0.7),
}

# ---------------------------------------------------------------- helpers
ROOT = {}
def group(name, parent=None):
    """Empty used as a named group (CFG_* for optional parts, INT_* for fixed ones)."""
    if name in ROOT: return ROOT[name]
    e = bpy.data.objects.new(name, None); scene.collection.objects.link(e)
    if parent: e.parent = group(parent)
    ROOT[name] = e; return e

def link(obj, parent):
    scene.collection.objects.link(obj); obj.parent = group(parent); return obj

def finish(bm, name, material, parent, bevel=0.0, segs=2, smooth=True):
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=segs, profile=0.5, affect='EDGES', clamp_overlap=True)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    me.materials.append(material)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    link(o, parent)
    world_uv(o)
    if smooth:
        mod = o.modifiers.new('ws', 'WEIGHTED_NORMAL'); mod.keep_sharp = True
    return o

def world_uv(o):
    """Box projection in metres (1 UV unit = 1 m), as the configurator's texture sizes expect."""
    me = o.data
    uv = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        n = p.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            u = {0: (v.y, v.z), 1: (v.x, v.z), 2: (v.x, v.y)}[ax]
            uv.data[li].uv = u

def box(name, mn, mx, material, parent, bevel=0.003, segs=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    sx, sy, sz = (mx[i] - mn[i] for i in range(3))
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    bmesh.ops.translate(bm, vec=[(mn[i] + mx[i]) / 2 for i in range(3)], verts=bm.verts)
    return finish(bm, name, material, parent, bevel=min(bevel, sx / 2.2, sy / 2.2, sz / 2.2), segs=segs)

def cyl(name, c, r, h, material, parent, axis='Z', segs=32, r2=None, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r if r2 is None else r2, depth=h)
    rot = {'Z': Matrix(), 'X': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'Y': Matrix.Rotation(math.pi / 2, 4, 'X')}[axis]
    bmesh.ops.transform(bm, matrix=rot, verts=bm.verts)
    bmesh.ops.translate(bm, vec=c, verts=bm.verts)
    o = finish(bm, name, material, parent, bevel=bevel, segs=2)
    return o

def tube(name, pts, r, material, parent, segs=12):
    """Bent tube through points (towel rails, chair legs, handles)."""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth = r; cu.bevel_resolution = 3; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    o = bpy.data.objects.new(name + '_c', cu); scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bpy.data.objects.remove(o)
    me.materials.clear(); me.materials.append(material)
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me); link(ob, parent); world_uv(ob)
    return ob

def rounded_rect_slab(name, cx, cy, z0, w, d, h, r, material, parent):
    """Slab with rounded corners in plan (table tops, rugs, trays)."""
    bm = bmesh.new()
    pts = []
    for qx, qy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(7):
            a = math.radians(a0 + k * 15)
            pts.append((cx + qx * (w / 2 - r) + r * math.cos(a), cy + qy * (d / 2 - r) + r * math.sin(a), z0))
    vs = [bm.verts.new(p) for p in pts]; f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, 0, h), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finish(bm, name, material, parent, bevel=min(0.004, h / 3), segs=2)

def bar_handle(name, c, length, axis, out, parent):
    """Bar handle: rod + two standoffs. c = centre on the front face, out = outward normal (+/-x, +/-y)."""
    ox, oy = out; d = 0.032
    a = Vector((1, 0, 0)) if axis == 'X' else Vector((0, 1, 0)) if axis == 'Y' else Vector((0, 0, 1))
    c = Vector(c); o = Vector((ox, oy, 0))
    p1, p2 = c - a * (length / 2 - 0.012), c + a * (length / 2 - 0.012)
    parts = [
        tube(name + '_bar', [c - a * length / 2 + o * d, c + a * length / 2 + o * d], 0.006, M['handle'], parent),
        tube(name + '_l', [p1, p1 + o * d], 0.0045, M['handle'], parent),
        tube(name + '_r', [p2, p2 + o * d], 0.0045, M['handle'], parent),
    ]
    return parts

def knob(name, c, out, parent):
    c = Vector(c); o = Vector((*out, 0))
    tube(name + '_stem', [c, c + o * 0.02], 0.006, M['handle'], parent)
    ax = 'X' if out[0] else 'Y'
    cyl(name + '_cap', c + o * 0.026, 0.014, 0.014, M['handle'], parent, axis=ax, segs=24, bevel=0.003)

# ================================================================ LIVING (bow)
P = 'INT_Living'
# Sofa: 3-seat, back against the north wall, in front of the side window
sx0, sx1, sy0, sy1 = 85.32, 87.00, 17.16, 17.99
box('Sofa_Base', (sx0 + .02, sy0 + .04, 0.06), (sx1 - .02, sy1, 0.40), M['sofa'], P, bevel=0.02, segs=3)
box('Sofa_ArmW', (sx0, sy0 + .02, 0.06), (sx0 + .16, sy1, 0.62), M['sofa'], P, bevel=0.04, segs=4)
box('Sofa_ArmE', (sx1 - .16, sy0 + .02, 0.06), (sx1, sy1, 0.62), M['sofa'], P, bevel=0.04, segs=4)
box('Sofa_Back', (sx0 + .14, sy1 - .22, 0.38), (sx1 - .14, sy1 - .02, 0.84), M['sofa'], P, bevel=0.05, segs=4)
seat_w = (sx1 - sx0 - .32) / 3
for i in range(3):
    x0 = sx0 + .16 + i * seat_w
    box(f'Sofa_Seat{i}', (x0 + .005, sy0 + .02, 0.40), (x0 + seat_w - .005, sy1 - .2, 0.50), M['sofa'], P, bevel=0.035, segs=4)
    box(f'Sofa_Cush{i}', (x0 + .01, sy1 - .36, 0.48), (x0 + seat_w - .01, sy1 - .2, 0.80), M['sofa'], P, bevel=0.05, segs=4)
for i, x in enumerate((sx0 + .08, sx1 - .08)):
    for j, y in enumerate((sy0 + .1, sy1 - .08)):
        cyl(f'Sofa_Foot{i}{j}', (x, y, 0.03), 0.018, 0.06, M['black'], P, segs=16)

# Coffee table: round black tray on a wire base
ct = Vector((86.18, 16.72))
cyl('Coffee_Top', (ct.x, ct.y, 0.42), 0.29, 0.018, M['black'], P, segs=64, bevel=0.004)
cyl('Coffee_Rim', (ct.x, ct.y, 0.445), 0.29, 0.035, M['black'], P, segs=64)
cyl('Coffee_RimIn', (ct.x, ct.y, 0.447), 0.275, 0.037, M['black'], P, segs=64)
for k in range(3):
    a = math.radians(30 + k * 120)
    tube(f'Coffee_Leg{k}', [(ct.x + .24 * math.cos(a), ct.y + .24 * math.sin(a), 0.41), (ct.x + .2 * math.cos(a + 1.0), ct.y + .2 * math.sin(a + 1.0), 0.0)], 0.006, M['black'], P)

# Rug with the black line drawing from the reference render
import os
rug_png = os.path.join(os.path.dirname(OUT), 'rug.png')
try:
    from PIL import Image, ImageDraw
except ImportError:
    Image = None
if Image:
    W, H = 1400, 1000; im = Image.new('RGB', (W, H), (238, 235, 228)); d = ImageDraw.Draw(im)
    d.rectangle([18, 18, W - 18, H - 18], outline=(30, 30, 30), width=14)
    random.seed(7)
    for k in range(3):
        pts = [(random.randint(150, W - 150), random.randint(150, H - 150)) for _ in range(7)]
        sm = []
        for i in range(len(pts) - 1):
            (x0, y0), (x1, y1) = pts[i], pts[i + 1]
            for t in range(20): tt = t / 20; sm.append((x0 + (x1 - x0) * tt + 40 * math.sin(tt * 6), y0 + (y1 - y0) * tt + 40 * math.cos(tt * 5)))
        d.line(sm, fill=(25, 25, 25), width=9, joint='curve')
    d.ellipse([W * .62, H * .7, W * .62 + 70, H * .7 + 70], fill=(25, 25, 25))
    im.save(rug_png)
rug = mat('INT_Rug', '#ffffff', 0.98, tex=rug_png if Image else None)
rug_o = box('Rug', (85.45, 16.18), (0, 0), rug, P) if False else None
bm = bmesh.new()
for v in ((85.42, 16.15, 0.002), (86.98, 16.15, 0.002), (86.98, 17.30, 0.002), (85.42, 17.30, 0.002)): bm.verts.new(v)
bm.faces.new(bm.verts); ext = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces))
bmesh.ops.translate(bm, vec=(0, 0, 0.008), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
ro = finish(bm, 'Rug', rug, P, smooth=False)
uvl = ro.data.uv_layers['UVMap']
for p in ro.data.polygons:
    for li in p.loop_indices:
        v = ro.data.vertices[ro.data.loops[li].vertex_index].co
        uvl.data[li].uv = ((v.x - 85.42) / 1.56, (v.y - 16.15) / 1.15)

# Dining: round table + two upholstered chairs (near the south window)
dt = Vector((86.02, 15.50))
cyl('Dining_Top', (dt.x, dt.y, 0.735), 0.40, 0.03, M['tabletop'], P, segs=72, bevel=0.006)
cyl('Dining_Column', (dt.x, dt.y, 0.37), 0.035, 0.70, M['black'], P, segs=24)
cyl('Dining_Foot', (dt.x, dt.y, 0.012), 0.22, 0.024, M['black'], P, segs=48, r2=0.20, bevel=0.004)

def chair(name, c, facing):
    """Upholstered shell chair on four black legs. facing = direction it looks (radians)."""
    g = 'INT_Living'
    cx, cy = c; R = Matrix.Rotation(facing, 4, 'Z')
    def T(x, y, z): v = R @ Vector((x, y, z)); return (cx + v.x, cy + v.y, v.z)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(0.46, 0.44, 0.07), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0, 0.465), verts=bm.verts)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.03, segments=4, affect='EDGES', clamp_overlap=True)
    bmesh.ops.transform(bm, matrix=R, verts=bm.verts); bmesh.ops.translate(bm, vec=(cx, cy, 0), verts=bm.verts)
    finish(bm, name + '_Seat', M['chair'], g)
    # curved back shell
    bm = bmesh.new(); segs = 14; prof = []
    for i in range(segs + 1):
        a = math.radians(-70 + 140 * i / segs)
        prof.append((0.25 * math.sin(a), -0.20 + 0.10 * (1 - math.cos(a)) * 1.0))
    top, bot = [], []
    for (x, y) in prof:
        bot.append(bm.verts.new(T(x * 0.95, y - 0.0, 0.48)))
        top.append(bm.verts.new(T(x, y - 0.05, 0.80)))
    for i in range(segs): bm.faces.new((bot[i], bot[i + 1], top[i + 1], top[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me_o = finish(bm, name + '_Back', M['chair'], g)
    sol = me_o.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = 0.05; sol.offset = 0
    sub = me_o.modifiers.new('sub', 'SUBSURF'); sub.levels = 1; sub.render_levels = 1
    for sxy in ((-0.18, -0.16), (0.18, -0.16), (-0.18, 0.16), (0.18, 0.16)):
        a = T(sxy[0] * 0.9, sxy[1] * 0.9, 0.44); b = T(sxy[0] * 1.15, sxy[1] * 1.15, 0.0)
        tube(f'{name}_Leg{sxy}', [a, b], 0.011, M['black'], g)

chair('Chair_W', (85.43, 15.50), math.radians(-90))   # west of the table, facing east
chair('Chair_N', (86.02, 16.10), math.radians(180))   # north of the table, facing south

# Wall radiator (Thermeco style) on the north wall next to the sofa
def radiator(name, x0, x1, y_wall, z0, z1, out, parent, fins=None):
    n = fins or max(4, int((x1 - x0) / 0.045))
    for i in range(n):
        xa = x0 + (x1 - x0) * i / n
        if out[1]:
            box(f'{name}_F{i}', (xa + .004, y_wall + out[1] * .02 if out[1] < 0 else y_wall + .02, z0), (xa + (x1 - x0) / n - .004, y_wall + out[1] * .095 if out[1] > 0 else y_wall - .02, z1), M['white'], parent, bevel=0.006)
        else:
            box(f'{name}_F{i}', (min(y_wall + out[0] * .02, y_wall + out[0] * .095), xa + .004, z0), (max(y_wall + out[0] * .02, y_wall + out[0] * .095), xa + (x1 - x0) / n - .004, z1), M['white'], parent, bevel=0.006)

def radiator_y(name, x0, x1, ywall, z0, z1, side, parent):
    """Radiator on a wall that runs along x. side = -1 (sits south of the wall) or +1 (north)."""
    n = max(4, int((x1 - x0) / 0.045))
    ya, yb = sorted((ywall + side * .02, ywall + side * .10))
    for i in range(n):
        xa = x0 + (x1 - x0) * i / n
        box(f'{name}_F{i}', (xa + .005, ya, z0), (xa + (x1 - x0) / n - .005, yb, z1), M['white'], parent, bevel=0.007)
    box(f'{name}_Top', (x0, ya + .01, z1 - .02), (x1, yb - .01, z1), M['white'], parent, bevel=0.004)

def radiator_x(name, y0, y1, xwall, z0, z1, side, parent):
    n = max(4, int((y1 - y0) / 0.045))
    xa, xb = sorted((xwall + side * .02, xwall + side * .10))
    for i in range(n):
        ya = y0 + (y1 - y0) * i / n
        box(f'{name}_F{i}', (xa, ya + .005, z0), (xb, ya + (y1 - y0) / n - .005, z1), M['white'], parent, bevel=0.007)

radiator_y('Radiator_Living', 87.03, 87.25, 18.01, 0.15, 0.95, -1, 'CFG_Radiator_Std')
# Decorative radiator (catalogue: anthracite / black / white): tall, vertical flat tubes
for k in range(4):
    xa = 87.02 + k * 0.06
    box(f'RadD_Tube{k}', (xa, 17.905, 0.12), (xa + 0.05, 17.935, 1.80), M['rad'], 'CFG_Radiator_Design', bevel=0.008)
for z in (0.2, 1.72): box(f'RadD_Bar{z}', (87.02, 17.94, z), (87.25, 17.96, z + 0.04), M['rad'], 'CFG_Radiator_Design', bevel=0.004)
tube('RadD_Valve', [(87.05, 17.92, 0.12), (87.05, 17.92, 0.03)], 0.009, M['steel'], 'CFG_Radiator_Design')

# Ceiling downlights
def downlight(name, x, y, parent):
    cyl(name + '_Ring', (x, y, CEIL - 0.004), 0.045, 0.008, M['black'], parent, segs=32)
    cyl(name + '_LED', (x, y, CEIL - 0.009), 0.034, 0.004, M['led'], parent, segs=32)

for i, (x, y) in enumerate(((85.7, 15.4), (85.7, 17.4), (86.6, 15.4), (86.6, 17.4))): downlight(f'Light_Living{i}', x, y, 'INT_Lights')

# ================================================================ KITCHEN
K = 'INT_Kitchen'
FRONT_Y = 15.461            # base fronts face north at this y
UP_Y = 15.247               # wall cabinets
mods = [(87.546, 87.907), (87.907, 88.507), (88.507, 89.107)]
# Hob in the 60 cm module, left of the sink: one CFG group per catalogue hob
hx, hy = 88.81, 15.17
def hob_glass(name, w, d, zones, parent):
    rounded_rect_slab(name, hx, hy, 0.915, w, d, 0.006, 0.01, M['hob'], parent)
    for i, (dx, dy, r) in enumerate(zones):
        cyl(f'{name}_Ring{i}', (hx + dx, hy + dy, 0.9215), r, 0.0012, M['hobring'], parent, segs=48)
        cyl(f'{name}_RingIn{i}', (hx + dx, hy + dy, 0.9218), r - 0.006, 0.0014, M['hob'], parent, segs=48)
hob_glass('Hob_Induction', 0.29, 0.52, ((0, -0.11, 0.085), (0, 0.12, 0.075)), 'CFG_Hob_Induction')     # Välbildad
hob_glass('Hob_Lagan1', 0.29, 0.30, ((0, 0.0, 0.09),), 'CFG_Hob_Lagan1')                                  # Lagan 1 zone
hob_glass('Hob_Lagan2', 0.29, 0.52, ((0, -0.11, 0.08), (0, 0.12, 0.08)), 'CFG_Hob_Lagan2')                # Lagan 2 zones
hob_glass('Hob_Grundad', 0.50, 0.52, ((-0.11, -0.12, 0.08), (0.11, -0.12, 0.07), (-0.11, 0.12, 0.07), (0.11, 0.12, 0.08)), 'CFG_Hob_Grundad')
def gas_hob(name, burners, parent):
    rounded_rect_slab(name, hx, hy, 0.915, 0.30 if len(burners) < 3 else 0.45, 0.52, 0.008, 0.01, M['steel'], parent)
    for i, (dx, dy, r) in enumerate(burners):
        cyl(f'{name}_Cap{i}', (hx + dx, hy + dy, 0.935), r, 0.022, M['black'], parent, segs=32)
        for k in range(4):
            a = math.radians(45 + 90 * k)
            tube(f'{name}_Grid{i}{k}', [(hx + dx + r * 1.1 * math.cos(a), hy + dy + r * 1.1 * math.sin(a), 0.95), (hx + dx + r * 2.2 * math.cos(a), hy + dy + r * 2.2 * math.sin(a), 0.95)], 0.004, M['black'], parent)
gas_hob('Hob_Gas2', ((0, -0.12, 0.035), (0, 0.11, 0.045)), 'CFG_Hob_Gas2')
gas_hob('Hob_Gas3', ((-0.09, -0.12, 0.035), (-0.09, 0.11, 0.045), (0.1, 0.0, 0.04)), 'CFG_Hob_Gas3')
# Oven under the hob (front 4.5 cm proud of the doors, so it covers that door's handle)
ox0, ox1 = 88.512, 89.102
box('Oven_Front', (ox0, FRONT_Y, 0.105), (ox1, FRONT_Y + 0.045, 0.675), M['oven'], 'INT_Kitchen', bevel=0.006)
box('Oven_Window', (ox0 + 0.06, FRONT_Y + 0.045, 0.18), (ox1 - 0.06, FRONT_Y + 0.047, 0.52), M['screen'], 'INT_Kitchen', bevel=0.004)
tube('Oven_Handle', [(ox0 + 0.06, FRONT_Y + 0.045, 0.60), (ox0 + 0.06, FRONT_Y + 0.075, 0.60), (ox1 - 0.06, FRONT_Y + 0.075, 0.60), (ox1 - 0.06, FRONT_Y + 0.045, 0.60)], 0.007, M['steel'], 'INT_Kitchen')
for k in range(2): cyl(f'Oven_Knob{k}', (ox0 + 0.08 + k * 0.06, FRONT_Y + 0.055, 0.645), 0.013, 0.02, M['steel'], 'INT_Kitchen', axis='Y', segs=20)
# Kitchen wall panel around the window (white board / stainless / wallpaper)
KW_Y = 14.866; WIN = (87.654, 88.854, 0.90, 1.35)
box('KWall_L', (87.546, KW_Y, 0.915), (WIN[0], KW_Y + 0.006, 1.50), M['kwall'], 'INT_Kitchen', bevel=0)
box('KWall_R', (WIN[1], KW_Y, 0.915), (89.107, KW_Y + 0.006, 1.50), M['kwall'], 'INT_Kitchen', bevel=0)
box('KWall_T', (WIN[0], KW_Y, WIN[3]), (WIN[1], KW_Y + 0.006, 1.50), M['kwall'], 'INT_Kitchen', bevel=0)
# Tall fridge-freezer at the bow end of the kitchen (catalogue upgrade; standard = under-counter, hidden)
fx0, fx1, fy0, fy1 = 86.96, 87.53, 14.88, 15.50
FT = 'CFG_Fridge_Tall'
box('Fridge_Body', (fx0, fy0, 0.0), (fx1, fy1 - .02, 1.86), M['white'], FT, bevel=0.012)
box('Fridge_DoorLow', (fx0 + .004, fy1 - .025, 0.03), (fx1 - .004, fy1, 1.11), M['white'], FT, bevel=0.006)
box('Fridge_DoorUp', (fx0 + .004, fy1 - .025, 1.125), (fx1 - .004, fy1, 1.85), M['white'], FT, bevel=0.006)
tube('Fridge_HandleUp', [(fx1 - .05, fy1, 1.18), (fx1 - .05, fy1 + .03, 1.18), (fx1 - .05, fy1 + .03, 1.42), (fx1 - .05, fy1, 1.42)], 0.007, M['steel'], FT)
tube('Fridge_HandleLow', [(fx1 - .05, fy1, 0.80), (fx1 - .05, fy1 + .03, 0.80), (fx1 - .05, fy1 + .03, 1.04), (fx1 - .05, fy1, 1.04)], 0.007, M['steel'], FT)

# Cabinet handles, one CFG group per catalogue model (finish via MAT_Handle)
def bagganas(name, c, L, parent):          # D-shaped bar on two round legs
    c = Vector(c); a = Vector((1, 0, 0)); o = Vector((0, 1, 0)); d = 0.03
    tube(name, [c - a * L / 2, c - a * L / 2 + o * d * 0.8, c - a * (L / 2 - 0.01) + o * d, c + a * (L / 2 - 0.01) + o * d, c + a * L / 2 + o * d * 0.8, c + a * L / 2], 0.0055, M['handle'], parent)
def orrnas(name, c, L, parent):            # long thin straight bar on two posts
    bar_handle(name, c, L, 'X', (0, 1), parent)
def hackas(name, x0, x1, ztop, y, parent):  # aluminium grip profile on the top edge of the front
    box(name + '_Top', (x0 + 0.003, y - 0.002, ztop - 0.004), (x1 - 0.003, y + 0.022, ztop + 0.004), M['handle'], parent, bevel=0.002)
    box(name + '_Lip', (x0 + 0.003, y + 0.016, ztop - 0.03), (x1 - 0.003, y + 0.022, ztop + 0.004), M['handle'], parent, bevel=0.002)
def strap(name, c, parent):                # Östernäs leather loop with two screws
    c = Vector(c); pts = []
    for k in range(13):
        t = math.pi * k / 12
        pts.append(c + Vector((0, 0.028 * math.sin(t), -0.05 + 0.10 * k / 12)))
    tube(name, pts, 0.008, M['leather'], parent)
    for z in (-0.05, 0.05): cyl(f'{name}_Screw{z}', c + Vector((0, 0.009, z)), 0.006, 0.004, M['steel'], parent, axis='Y', segs=16)
def leather_knob(name, c, parent):
    c = Vector(c)
    tube(name, [c + Vector((0, 0, -0.025)), c + Vector((0, 0.024, -0.012)), c + Vector((0, 0.024, 0.012)), c + Vector((0, 0, 0.025))], 0.009, M['leather'], parent)
    cyl(name + '_Screw', c + Vector((0, 0.034, 0)), 0.008, 0.004, M['steel'], parent, axis='Y', segs=16)

for st in ('Bagganas', 'Orrnas', 'Hackas', 'Strap', 'Knob', 'Gola'): group(f'CFG_Handle_{st}')
for i, (x0, x1) in enumerate(mods):
    xc = (x0 + x1) / 2; L = 0.128 if x1 - x0 < 0.5 else 0.25
    for nm, (y, z) in (('Drawer', (FRONT_Y, 0.79)), ('Door', (FRONT_Y, 0.61)), ('Wall', (UP_Y, 1.57))):
        bagganas(f'H_Bag_{nm}{i}', (xc, y, z), L, 'CFG_Handle_Bagganas')
        orrnas(f'H_Orr_{nm}{i}', (xc, y, z), L + 0.06, 'CFG_Handle_Orrnas')
        strap(f'H_Strap_{nm}{i}', (x1 - 0.05, y, z if nm != 'Drawer' else 0.76), 'CFG_Handle_Strap') if nm != 'Drawer' else strap(f'H_Strap_{nm}{i}', (xc, y, 0.76), 'CFG_Handle_Strap')
        leather_knob(f'H_Knob_{nm}{i}', ((x1 - 0.05) if nm != 'Drawer' else xc, y, z), 'CFG_Handle_Knob')
    hackas(f'H_Hack_Drawer{i}', x0, x1, 0.836, FRONT_Y, 'CFG_Handle_Hackas')
    hackas(f'H_Hack_Door{i}', x0, x1, 0.681, FRONT_Y, 'CFG_Handle_Hackas')
    box(f'H_Hack_Wall{i}', (x0 + 0.003, UP_Y - 0.002, 1.50), (x1 - 0.003, UP_Y + 0.022, 1.508), M['handle'], 'CFG_Handle_Hackas', bevel=0.002)
# Handleless (Voxtorp fronts): aluminium J-profile in the groove and under the wall cabinets
box('H_Gola_Base', (87.556, FRONT_Y - 0.06, 0.652), (89.097, FRONT_Y - 0.004, 0.708), M['handle'], 'CFG_Handle_Gola', bevel=0.002)
box('H_Gola_Wall', (87.556, UP_Y - 0.03, 1.50), (89.097, UP_Y + 0.004, 1.515), M['handle'], 'CFG_Handle_Gola', bevel=0.002)
for i, x in enumerate((87.75, 88.75)): downlight(f'Light_Kitchen{i}', x, 15.9, 'INT_Lights')

# Microwave (option) built into the 60 cm wall cabinet
mx0, mx1 = 87.912, 88.502
box('Microwave_Front', (mx0, UP_Y, 1.505), (mx1, UP_Y + 0.045, 1.885), M['black'], 'CFG_Microwave', bevel=0.006)
box('Microwave_Window', (mx0 + 0.03, UP_Y + 0.045, 1.55), (mx1 - 0.16, UP_Y + 0.047, 1.84), M['screen'], 'CFG_Microwave', bevel=0.003)
box('Microwave_Panel', (mx1 - 0.13, UP_Y + 0.045, 1.60), (mx1 - 0.03, UP_Y + 0.047, 1.80), M['screen'], 'CFG_Microwave', bevel=0.002)

# ================================================================ BATHROOM
B = 'INT_Bathroom'
bx0, bx1, by0, by1 = 87.372, 88.911, 16.669, 18.009
# Wall tiles on all four bathroom walls (door opening left free), 8 mm thick
TT = 0.008; DOOR = (87.43, 88.15)
box('Tiles_W', (bx0, by0, 0.0), (bx0 + TT, by1, CEIL - 0.01), M['tiles'], B, bevel=0)
box('Tiles_E', (bx1 - TT, by0, 0.0), (bx1, by1, CEIL - 0.01), M['tiles'], B, bevel=0)
box('Tiles_N', (bx0, by1 - TT, 0.0), (bx1, by1, CEIL - 0.01), M['tiles'], B, bevel=0)
box('Tiles_S1', (bx0, by0, 0.0), (DOOR[0], by0 + TT, CEIL - 0.01), M['tiles'], B, bevel=0)
box('Tiles_S2', (DOOR[1], by0, 0.0), (bx1, by0 + TT, CEIL - 0.01), M['tiles'], B, bevel=0)
box('Tiles_S3', (DOOR[0], by0, 2.07), (DOOR[1], by0 + TT, CEIL - 0.01), M['tiles'], B, bevel=0)
bx0 += TT; bx1 -= TT; by1 -= TT; by0 += TT
# Shower 80 x 80 in the north-east corner
sx0 = bx1 - 0.80; sy0 = by1 - 0.80
box('Shower_Tray', (sx0, sy0, 0.0), (bx1, by1, 0.04), M['tray'], B, bevel=0.006)
cyl('Shower_Drain', ((sx0 + bx1) / 2, (sy0 + by1) / 2, 0.041), 0.04, 0.002, M['steel'], B, segs=24)
box('Shower_GlassS', (sx0, sy0 - 0.004, 0.04), (bx1 - 0.02, sy0 + 0.004, 2.0), M['glass'], B, bevel=0.002)
box('Shower_GlassW', (sx0 - 0.004, sy0, 0.04), (sx0 + 0.004, by1 - 0.40, 2.0), M['glass'], B, bevel=0.002)
box('Shower_ProfileS', (sx0, sy0 - 0.008, 1.98), (bx1, sy0 + 0.008, 2.0), M['bathfit'], B)
box('Shower_ProfileW', (sx0 - 0.008, sy0, 1.98), (sx0 + 0.008, by1 - 0.40, 2.0), M['bathfit'], B)
tube('Shower_Arm', [(bx1, (sy0 + by1) / 2, 2.12), (bx1 - 0.35, (sy0 + by1) / 2, 2.12)], 0.009, M['bathfit'], B)
tube('Shower_Riser', [(bx1 - 0.01, (sy0 + by1) / 2, 1.0), (bx1 - 0.01, (sy0 + by1) / 2, 2.12)], 0.011, M['bathfit'], B)
rounded_rect_slab('Shower_Head', bx1 - 0.38, (sy0 + by1) / 2, 2.09, 0.25, 0.25, 0.012, 0.02, M['bathfit'], B)
box('Shower_Mixer', (bx1 - 0.05, (sy0 + by1) / 2 - 0.08, 1.02), (bx1 - 0.005, (sy0 + by1) / 2 + 0.08, 1.10), M['bathfit'], B, bevel=0.008)
# Toilets (catalogue): electric 24V/230V standard, wall-hung and Cinderella as upgrades
wx = 87.72
WCW = 'CFG_WC_Wall'
box('WC_Frame', (wx - 0.22, by1 - 0.14, 0.0), (wx + 0.22, by1, 1.12), M['whitem'], WCW, bevel=0.004)
box('WC_Plate', (wx - 0.12, by1 - 0.148, 0.98), (wx + 0.12, by1 - 0.14, 1.12), M['bathfit'], WCW, bevel=0.002)
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=1)
bmesh.ops.scale(bm, vec=(0.18, 0.27, 0.16), verts=bm.verts)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > 0.06], context='VERTS')
bmesh.ops.translate(bm, vec=(wx, by1 - 0.14 - 0.25, 0.40), verts=bm.verts)
finish(bm, 'WC_Bowl', M['ceramic'], WCW)
rounded_rect_slab('WC_Seat', wx, by1 - 0.14 - 0.26, 0.40, 0.36, 0.50, 0.03, 0.15, M['ceramic'], WCW)
# Electric marine toilet (floor standing, compact) with wall switch
WCE = 'CFG_WC_Electric'
rounded_rect_slab('WCE_Base', wx, by1 - 0.30, 0.0, 0.30, 0.38, 0.30, 0.10, M['ceramic'], WCE)
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=1)
bmesh.ops.scale(bm, vec=(0.19, 0.25, 0.14), verts=bm.verts)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > 0.04], context='VERTS')
bmesh.ops.translate(bm, vec=(wx, by1 - 0.33, 0.40), verts=bm.verts)
finish(bm, 'WCE_Bowl', M['ceramic'], WCE)
rounded_rect_slab('WCE_Seat', wx, by1 - 0.34, 0.40, 0.37, 0.47, 0.025, 0.15, M['ceramic'], WCE)
rounded_rect_slab('WCE_Lid', wx, by1 - 0.08, 0.42, 0.37, 0.05, 0.40, 0.02, M['ceramic'], WCE)
box('WCE_Switch', (wx + 0.26, by1 - 0.012, 0.95), (wx + 0.34, by1, 1.05), M['socket'], WCE, bevel=0.004)
# Cinderella incinerating toilet: tall box with seat on top
WCC = 'CFG_WC_Cinderella'
box('WCC_Body', (wx - 0.20, by1 - 0.60, 0.0), (wx + 0.20, by1 - 0.01, 0.52), M['ceramic'], WCC, bevel=0.04, segs=4)
rounded_rect_slab('WCC_Seat', wx, by1 - 0.33, 0.52, 0.36, 0.44, 0.03, 0.14, M['black'], WCC)
box('WCC_Panel', (wx - 0.12, by1 - 0.605, 0.40), (wx + 0.12, by1 - 0.595, 0.47), M['screen'], WCC, bevel=0.003)
# Vanity: black steel open frame 50 x 50 with La Mare logo plate, white basin on top, round mirror
vy0, vy1 = 16.86, 17.36
VX = bx0 + 0.45
for yy in (vy0 + 0.012, vy1 - 0.012):
    tube(f'Vanity_FrameF{yy}', [(VX, yy, 0.0), (VX, yy, 0.80)], 0.012, M['black'], B)
    tube(f'Vanity_FrameB{yy}', [(bx0 + 0.015, yy, 0.30), (VX, yy, 0.30)], 0.012, M['black'], B)
    tube(f'Vanity_FrameT{yy}', [(bx0 + 0.015, yy, 0.80), (VX, yy, 0.80)], 0.012, M['black'], B)
box('Vanity_Shelf', (bx0 + 0.01, vy0 + 0.02, 0.29), (VX, vy1 - 0.02, 0.31), M['black'], B, bevel=0.003)
box('Vanity_Logo', (VX - 0.002, (vy0 + vy1) / 2 - 0.08, 0.74), (VX + 0.004, (vy0 + vy1) / 2 + 0.08, 0.78), M['bathfit'], B, bevel=0.001)
rounded_rect_slab('Basin', bx0 + 0.24, (vy0 + vy1) / 2, 0.80, 0.46, 0.50, 0.12, 0.03, M['ceramic'], B)
rounded_rect_slab('Basin_Bowl', bx0 + 0.25, (vy0 + vy1) / 2, 0.885, 0.36, 0.40, 0.036, 0.05, mat('INT_Basin_In', '#e9e9e7', 0.15), B)
tube('Basin_Tap', [(bx0 + 0.04, (vy0 + vy1) / 2, 0.92), (bx0 + 0.04, (vy0 + vy1) / 2, 1.14), (bx0 + 0.19, (vy0 + vy1) / 2, 1.14), (bx0 + 0.19, (vy0 + vy1) / 2, 1.09)], 0.011, M['bathfit'], B)
cyl('Mirror', (bx0 + 0.012, (vy0 + vy1) / 2, 1.55), 0.27, 0.012, M['mirror'], B, axis='X', segs=64)
cyl('Mirror_Rim', (bx0 + 0.009, (vy0 + vy1) / 2, 1.55), 0.285, 0.012, M['black'], B, axis='X', segs=64)
# Towel ladder heater on the east wall, by the door
for k, yy in enumerate((16.74, 17.12)):
    tube(f'Towel_Rail{k}', [(bx1 - 0.04, yy, 0.25), (bx1 - 0.04, yy, 1.55)], 0.013, M['bathfit'], B)
for k in range(9):
    zz = 0.32 + k * 0.145
    tube(f'Towel_Rung{k}', [(bx1 - 0.04, 16.74, zz), (bx1 - 0.04, 17.12, zz)], 0.009, M['bathfit'], B)
downlight('Light_Bath0', (bx0 + sx0) / 2, 17.3, 'INT_Lights')
downlight('Light_Bath1', (sx0 + bx1) / 2, (sy0 + by1) / 2, 'INT_Lights')

# Porthole in the bathroom door (option), both faces
door_c = Vector((87.82, 16.62, 1.45))
for side, yy in (('S', 16.548), ('N', 16.692)):
    out = -1 if side == 'S' else 1
    cyl(f'Porthole_{side}_Glass', (door_c.x, yy + out * 0.002, door_c.z), 0.13, 0.004, M['frost'], 'CFG_Porthole', axis='Y', segs=48)
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=False, segments=48, radius=0.15)
    ring = bm.verts[:]
    bmesh.ops.create_circle(bm, cap_ends=False, segments=48, radius=0.128)
    inner = bm.verts[48:]
    for i in range(48): bm.faces.new((ring[i], ring[(i + 1) % 48], inner[(i + 1) % 48], inner[i]))
    ext = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces))
    bmesh.ops.translate(bm, vec=(0, 0, 0.012), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.transform(bm, matrix=Matrix.Rotation(math.pi / 2, 4, 'X'), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(door_c.x, yy + (0.012 if out > 0 else 0), door_c.z), verts=bm.verts)
    finish(bm, f'Porthole_{side}_Rim', M['bathfit'], 'CFG_Porthole', bevel=0.002)

# ================================================================ BUNK ROOMS (stern)
def bunk(name, x0, x1, y0, y1, ladder_x, ladder_side, parent):
    """Bunk bed 2 levels: walnut posts and rails, white mattresses, pillows and duvets.
    ladder_side: +1 = ladder on the north edge, -1 = south edge."""
    post = 0.05
    for i, x in enumerate((x0, x1 - post)):
        for j, y in enumerate((y0, y1 - post)):
            box(f'{name}_Post{i}{j}', (x, y, 0), (x + post, y + post, 1.72), M['bunk'], parent, bevel=0.006)
    for lvl, z in (('Low', 0.22), ('Up', 1.22)):
        box(f'{name}_{lvl}_RailA', (x0 + post, y0, z), (x1 - post, y0 + 0.03, z + 0.16), M['bunk'], parent, bevel=0.005)
        box(f'{name}_{lvl}_RailB', (x0 + post, y1 - 0.03, z), (x1 - post, y1, z + 0.16), M['bunk'], parent, bevel=0.005)
        box(f'{name}_{lvl}_RailW', (x0, y0 + post, z), (x0 + 0.03, y1 - post, z + 0.16), M['bunk'], parent, bevel=0.005)
        box(f'{name}_{lvl}_RailE', (x1 - 0.03, y0 + post, z), (x1, y1 - post, z + 0.16), M['bunk'], parent, bevel=0.005)
        box(f'{name}_{lvl}_Slats', (x0 + 0.03, y0 + 0.03, z + 0.03), (x1 - 0.03, y1 - 0.03, z + 0.05), M['bunk'], parent)
        box(f'{name}_{lvl}_Mattress', (x0 + 0.035, y0 + 0.035, z + 0.05), (x1 - 0.035, y1 - 0.035, z + 0.20), M['bed'], parent, bevel=0.03, segs=4)
        box(f'{name}_{lvl}_Duvet', (x0 + 0.5, y0 + 0.02, z + 0.19), (x1 - 0.02, y1 - 0.02, z + 0.25), M['bed'], parent, bevel=0.03, segs=4)
        box(f'{name}_{lvl}_Pillow', (x0 + 0.06, y0 + 0.12, z + 0.19), (x0 + 0.42, y1 - 0.12, z + 0.31), M['bed'], parent, bevel=0.05, segs=4)
    # Upper guard rail
    yy = y1 - 0.03 if ladder_side < 0 else y0
    box(f'{name}_Guard', (x0 + post, yy, 1.52), (x1 - post, yy + 0.03, 1.66), M['bunk'], parent, bevel=0.005)
    # Ladder on the long open side
    ly = y0 - 0.0 if ladder_side < 0 else y1
    for k, xx in enumerate((ladder_x - 0.2, ladder_x + 0.17)):
        box(f'{name}_LadderSide{k}', (xx, ly - 0.03 if ladder_side < 0 else ly, 0), (xx + 0.03, ly if ladder_side < 0 else ly + 0.03, 1.62), M['bunk'], parent, bevel=0.005)
    for k in range(5):
        zz = 0.45 + k * 0.25
        box(f'{name}_LadderStep{k}', (ladder_x - 0.17, ly - 0.03 if ladder_side < 0 else ly, zz), (ladder_x + 0.17, ly if ladder_side < 0 else ly + 0.03, zz + 0.03), M['bunk'], parent, bevel=0.004)

# North stern room: bunk along the north wall (window behind), deck door at the stern end
bunk('BunkN', 89.40, 91.42, 17.08, 18.0, 89.75, -1, 'INT_BunkRoom')
radiator_y('Radiator_Bunk', 90.0, 90.9, 16.279, 0.15, 0.75, +1, 'INT_BunkRoom')
downlight('Light_BunkN', 90.4, 16.7, 'INT_Lights')
# South stern room: second bunk along the south wall
bunk('BunkS', 89.78, 91.60, 14.865, 15.785, 90.15, +1, 'INT_StemRoom')
downlight('Light_BunkS', 90.6, 15.95, 'INT_Lights')

# Sleeping lights (option): small black wall lamps over each bunk level, inside the bunk
for nm, y, out, x in (('N', 17.999, -1, 91.25), ('S', 14.866, 1, 91.43)):
    for lvl, z in (('Low', 0.85), ('Up', 1.85)):
        cyl(f'NightLight_{nm}{lvl}_Base', (x, y + out * 0.01, z), 0.04, 0.02, M['black'], 'CFG_Night_Lights', axis='Y', segs=24)
        tube(f'NightLight_{nm}{lvl}_Arm', [(x, y + out * 0.02, z), (x, y + out * 0.10, z + 0.06)], 0.006, M['black'], 'CFG_Night_Lights')
        cyl(f'NightLight_{nm}{lvl}_Shade', (x, y + out * 0.12, z + 0.04), 0.035, 0.07, M['black'], 'CFG_Night_Lights', segs=24, r2=0.025)
        cyl(f'NightLight_{nm}{lvl}_LED', (x, y + out * 0.12, z + 0.004), 0.03, 0.002, M['led'], 'CFG_Night_Lights', segs=24)

# Design walls in bedrooms (option): vertical lamels on the partition walls of both bunk rooms
for nm, (xa, xb), yw, side in (('N', (89.95, 91.55), 16.279, +1), ('S', (89.85, 91.55), 16.179, -1)):
    n = int((xb - xa) / 0.06)
    ya, yb = sorted((yw + side * 0.003, yw + side * 0.025))
    box(f'DesignWall_{nm}_Back', (xa, min(ya, yb) - side * 0.0, 0.0), (xb, min(ya, yb) + 0.003, 2.40), M['dwall'], 'CFG_Design_Wall')
    for i in range(n):
        x = xa + i * 0.06 + 0.01
        box(f'DesignWall_{nm}_L{i}', (x, ya, 0.0), (x + 0.04, yb, 2.40), M['dwall'], 'CFG_Design_Wall', bevel=0.003)

# ================================================================ OPTIONS around the cabin
# Curtains (option): grey, gathered open at both ends of the bow glass and beside the side windows
def curtain(name, a, b, x_or_y, axis, parent, folds=None):
    """Gathered curtain hanging from the ceiling track between a and b along `axis` ('Y' = along y)."""
    n = folds or max(6, int(abs(b - a) / 0.03))
    bm = bmesh.new(); rows = []
    for zi, z in enumerate((0.02, 2.37)):
        row = []
        for i in range(n + 1):
            t = a + (b - a) * i / n
            off = 0.035 * math.sin(i * math.pi / 2)
            row.append(bm.verts.new((x_or_y + off, t, z) if axis == 'Y' else (t, x_or_y + off, z)))
        rows.append(row)
    for i in range(n): bm.faces.new((rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]))
    o = finish(bm, name, M['curtain'], parent)
    sol = o.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = 0.004
    sub = o.modifiers.new('sub', 'SUBSURF'); sub.levels = 1; sub.render_levels = 1
    return o

C = 'CFG_Curtains'
CB, CS = 'CFG_Curtains_Bow', 'CFG_Curtains_Side'
curtain('Curtain_BowS', 14.90, 15.25, 85.25, 'Y', CB)
curtain('Curtain_BowN', 17.62, 17.98, 85.25, 'Y', CB)
box('Curtain_TrackBow', (85.22, 14.88, 2.385), (85.27, 18.0, 2.405), M['black'], CB)
curtain('Curtain_SideS', 86.40, 86.72, 14.96, 'X', CS)
curtain('Curtain_SideN', 86.40, 86.72, 17.93, 'X', CS)
box('Curtain_TrackS', (85.20, 14.93, 2.385), (86.75, 14.98, 2.405), M['black'], CS)
box('Curtain_TrackN', (85.20, 17.91, 2.385), (86.75, 17.96, 2.405), M['black'], CS)

# Plissé blinds (option): side windows of the living room and the bunk-room windows, half lowered
def plisse(name, a, b, wall, axis, inward, z0, z1, parent):
    n = int((z1 - z0) / 0.025)
    for i in range(n):
        za = z0 + i * (z1 - z0) / n
        depth = 0.012 if i % 2 else 0.0
        if axis == 'X':
            y = wall + inward * (0.03 + depth)
            box(f'{name}_P{i}', (a, min(y, y + inward * 0.01), za), (b, max(y, y + inward * 0.01), za + (z1 - z0) / n), M['plisse'], parent)
        else:
            x = wall + inward * (0.03 + depth)
            box(f'{name}_P{i}', (min(x, x + inward * 0.01), a, za), (max(x, x + inward * 0.01), b, za + (z1 - z0) / n), M['plisse'], parent)
    box(f'{name}_Rail', (a, wall + inward * 0.02 - 0.015, z1) if axis == 'X' else (wall + inward * 0.02 - 0.015, a, z1),
        (b, wall + inward * 0.02 + 0.015, z1 + 0.03) if axis == 'X' else (wall + inward * 0.02 + 0.015, b, z1 + 0.03), M['black'], parent)

PL = 'CFG_Plisse'
plisse('Plisse_LivingS', 85.20, 86.68, 14.775, 'X', +1, 1.55, 2.35, PL)
plisse('Plisse_LivingN', 85.20, 86.68, 18.105, 'X', -1, 1.55, 2.35, PL)
plisse('Plisse_BunkN', 90.02, 90.35, 18.105, 'X', -1, 1.55, 2.35, PL)
plisse('Plisse_BunkS', 90.02, 90.35, 14.775, 'X', +1, 1.55, 2.35, PL)

# Smart TV 42" (option) on the living-room side of the bathroom wall, facing the sofa
TVc = Vector((87.268, 17.30, 1.30))
box('TV_Panel', (TVc.x - 0.03, TVc.y - 0.47, TVc.z - 0.27), (TVc.x - 0.005, TVc.y + 0.47, TVc.z + 0.27), M['black'], 'CFG_TV', bevel=0.004)
box('TV_Screen', (TVc.x - 0.031, TVc.y - 0.462, TVc.z - 0.262), (TVc.x - 0.029, TVc.y + 0.462, TVc.z + 0.262), M['screen'], 'CFG_TV')

# Oil wall heaters PURMO (option): living room (under the TV) and the south bunk room
def oil_heater(name, x0, x1, ywall, side, parent):
    n = int((x1 - x0) / 0.08)
    ya, yb = sorted((ywall + side * 0.02, ywall + side * 0.11))
    for i in range(n):
        xa = x0 + i * (x1 - x0) / n
        box(f'{name}_C{i}', (xa + 0.006, ya, 0.12), (xa + (x1 - x0) / n - 0.006, yb, 0.70), M['white'], parent, bevel=0.03, segs=3)
    cyl(f'{name}_Knob', (x1 - 0.03, (ya + yb) / 2, 0.75), 0.02, 0.03, M['rubber'], parent, segs=16)

for i in range(0):
    pass
# living room heater stands against the bathroom wall (runs along y): build rotated version
n = 6
for i in range(n):
    ya = 16.75 + i * 0.08
    box(f'OilHeater_Living_C{i}', (87.272 - 0.11, ya + 0.006, 0.12), (87.272 - 0.02, ya + 0.074, 0.70), M['white'], 'CFG_Oil_Heaters', bevel=0.03, segs=3)
oil_heater('OilHeater_Bunk', 90.2, 90.7, 16.179, -1, 'CFG_Oil_Heaters') if False else None
for i in range(6):
    xa = 89.85 + i * 0.08
    box(f'OilHeater_Stern_C{i}', (xa + 0.006, 16.179 - 0.11, 0.12), (xa + 0.074, 16.179 - 0.02, 0.70), M['white'], 'CFG_Oil_Heaters', bevel=0.03, segs=3)

# ================================================================ CATALOGUE DETAILS
# Bar lamps over the dining table (one CFG per catalogue lamp)
lx, ly = 86.02, 15.50
def cord(name, z, parent): tube(name, [(lx, ly, CEIL), (lx, ly, z)], 0.003, M['black'], parent); cyl(name + '_Rose', (lx, ly, CEIL - 0.01), 0.04, 0.02, M['lampA'], parent, segs=24)
cord('Solin_Cord', 1.62, 'CFG_Lamp_Solin')
bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=20, radius=0.17)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.02], context='VERTS')
bmesh.ops.translate(bm, vec=(lx, ly, 1.45), verts=bm.verts)
o = finish(bm, 'Solin_Shade', M['black'], 'CFG_Lamp_Solin'); sol = o.modifiers.new('s', 'SOLIDIFY'); sol.thickness = 0.004
cyl('Solin_Inner', (lx, ly, 1.448), 0.165, 0.004, M['gold'], 'CFG_Lamp_Solin', segs=40)
cyl('Solin_Bulb', (lx, ly, 1.47), 0.03, 0.03, M['led'], 'CFG_Lamp_Solin', segs=20)
cord('Mark_Cord', 1.70, 'CFG_Lamp_Markslojd')
cyl('Mark_Shade', (lx, ly, 1.58), 0.11, 0.24, M['lampA'], 'CFG_Lamp_Markslojd', segs=40, r2=0.03)
cyl('Mark_Bulb', (lx, ly, 1.47), 0.06, 0.01, M['led'], 'CFG_Lamp_Markslojd', segs=24)
for nm, mm in (('SpotsBlack', M['black']), ('SpotsWhite', M['white'])):
    g = f'CFG_Lamp_{nm}'
    box(f'{nm}_Rail', (lx - 0.45, ly - 0.015, CEIL - 0.03), (lx + 0.45, ly + 0.015, CEIL - 0.002), mm, g, bevel=0.004)
    for k in (-0.3, 0.0, 0.3):
        tube(f'{nm}_Arm{k}', [(lx + k, ly, CEIL - 0.03), (lx + k, ly, CEIL - 0.08)], 0.008, mm, g)
        cyl(f'{nm}_Head{k}', (lx + k, ly, CEIL - 0.13), 0.035, 0.11, mm, g, segs=24)
        cyl(f'{nm}_LED{k}', (lx + k, ly, CEIL - 0.186), 0.028, 0.003, M['led'], g, segs=20)

# Vector Premium Model E doors: three horizontal grooves on both faces of the bathroom door
for side, yy in (('S', 16.546), ('N', 16.694)):
    for z in (0.52, 1.02, 1.86):
        box(f'DoorGroove_{side}{z}', (87.52, yy - 0.002, z), (88.09, yy + 0.002, z + 0.006), M['rubber'], 'INT_Doors')

# Sockets and switches (anthracite or white)
def plate(name, x, y, z, facing, n=1):
    w = 0.085 * n; d = 0.012
    if facing in ('+y', '-y'):
        y0 = y if facing == '+y' else y - d
        box(name, (x - w / 2, y0, z - 0.0425), (x + w / 2, y0 + d, z + 0.0425), M['socket'], 'INT_Electric', bevel=0.004)
    else:
        x0 = x if facing == '+x' else x - d
        box(name, (x0, y - w / 2, z - 0.0425), (x0 + d, y + w / 2, z + 0.0425), M['socket'], 'INT_Electric', bevel=0.004)
plate('Switch_Bath', 88.30, 16.569, 1.05, '-y')          # outside the bathroom door
plate('Socket_Sofa', 87.268, 16.75, 0.30, '-x', 2)       # living side of the bathroom wall
plate('Socket_Kitchen', 88.98, 14.872, 1.10, '+y', 2)    # on the kitchen wall panel
plate('Switch_Bunk', 89.75, 16.279, 1.05, '+y')
plate('Socket_Bunk', 91.10, 16.279, 0.30, '+y')
plate('Switch_Stern', 89.95, 16.179, 1.05, '-y')
plate('Switch_Living', 87.268, 16.62, 1.05, '-x', 2)

# Skirting boards (6 cm) along the solid walls of the rooms
def skirt_x(name, x0, x1, y, inward):
    ya, yb = sorted((y, y + inward * 0.012))
    box(name, (x0, ya, 0.0), (x1, yb, 0.06), M['skirt'], 'INT_Skirting', bevel=0.002)
def skirt_y(name, y0, y1, x, inward):
    xa, xb = sorted((x, x + inward * 0.012))
    box(name, (xa, y0, 0.0), (xb, y1, 0.06), M['skirt'], 'INT_Skirting', bevel=0.002)
skirt_x('Sk_LivN', 86.73, 87.272, 18.0, -1)
skirt_y('Sk_BathW', 16.569, 18.0, 87.272, -1)
skirt_x('Sk_BathS1', 87.272, 87.43, 16.569, -1)
skirt_x('Sk_BathS2', 88.15, 89.11, 16.569, -1)
skirt_x('Sk_KitS', 86.73, 86.96, 14.863, +1)
skirt_y('Sk_BunkW', 16.669, 18.0, 89.011, +1)
skirt_x('Sk_BunkS', 89.90, 91.62, 16.279, +1)
skirt_y('Sk_BunkE1', 16.279, 16.43, 91.621, -1)
skirt_y('Sk_BunkE2', 16.92, 18.0, 91.621, -1)
skirt_x('Sk_BunkN1', 89.011, 90.0, 18.0, -1)
skirt_x('Sk_BunkN2', 90.37, 91.62, 18.0, -1)
skirt_x('Sk_SternS1', 89.207, 90.0, 14.863, +1)
skirt_x('Sk_SternS2', 90.37, 91.62, 14.863, +1)
skirt_x('Sk_SternN', 89.90, 91.62, 16.179, -1)
skirt_y('Sk_SternE', 14.863, 15.32, 91.621, -1)

# ---------------------------------------------------------------- export
# Apply modifiers so the export carries the final shapes
dg = bpy.context.evaluated_depsgraph_get()
for o in list(scene.objects):
    if o.type == 'MESH' and o.modifiers:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        o.modifiers.clear(); o.data = me
# Merge parts that share a group and a material (fewer draw calls in the browser)
from collections import defaultdict
buckets = defaultdict(list)
for o in list(scene.objects):
    if o.type == 'MESH': buckets[(o.parent.name if o.parent else '', o.data.materials[0].name)].append(o)
for (par, mname), objs in buckets.items():
    if len(objs) < 2: continue
    with bpy.context.temp_override(active_object=objs[0], selected_editable_objects=objs, object=objs[0]):
        bpy.ops.object.join()
    objs[0].name = f"{par}__{mname}"
for o in scene.objects:
    if o.type == 'MESH' and len(buckets.get((o.parent.name if o.parent else '', o.data.materials[0].name), [])) == 1:
        o.name = f"{o.parent.name if o.parent else ''}__{o.name}"
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLTF_SEPARATE', export_yup=True, export_apply=True,
                          export_materials='EXPORT', export_image_format='AUTO', export_extras=False)
print('exported', OUT, len([o for o in scene.objects if o.type == 'MESH']), 'meshes')
