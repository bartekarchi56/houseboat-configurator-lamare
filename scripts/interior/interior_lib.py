"""Shared parts for the interior builders (Blender bpy).
A model script does:  from interior_lib import *  … build its layout …  export(OUT)
Coordinates are the Archicad frame as Blender imports it (metres, floor z = 0).
Materials: MAT_* are configurable (configurator targets), INT_* fixed; CFG_* empties are
optional parts the configurator shows or hides.
"""
import bpy, bmesh, sys, math, random
from mathutils import Vector, Matrix

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
CEIL = 2.41          # model scripts may change it (set_ceiling)
HOB = (0, 0)
def set_ceiling(z):
    global CEIL
    CEIL = z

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
    'chair':   mat('MAT_Chair', '#cdc5b8', 0.95),        # beige woven fabric
    'oak':     mat('INT_Oak_Legs', '#a97d48', 0.55),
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
    'solarcell': mat('INT_Solar_Cells', '#121a2a', 0.18, 0.3),
    'solarframe': mat('INT_Solar_Frame', '#b9bdc0', 0.35, 1.0),
    'console': mat('MAT_Console', '#7d8084', 0.45, 0.1),
    'wheel':   mat('MAT_Wheel', '#151517', 0.5, 0.0),
    'white':   mat('INT_White_Gloss', '#f4f4f2', 0.25),
    'whitem':  mat('INT_White_Matt', '#efeeea', 0.7),
    'black':   mat('INT_Black_Metal', '#18181a', 0.45, 0.5),
    'ceramic': mat('INT_Ceramic', '#f7f7f5', 0.12),
    'glass':   mat('INT_Shower_Glass', '#dfe8e8', 0.03, 0, alpha=0.18),
    'frost':   mat('INT_Frosted_Pane', '#eef2f2', 0.35, 0, alpha=0.55),
    'mirror':  mat('INT_Mirror', '#e8eaec', 0.03, 1.0),
    'steel':   mat('INT_Steel', '#c9ccce', 0.3, 1.0),
    'bed':     mat('INT_Bedding', '#f5f4f0', 0.95),
    'hob':     mat('INT_Hob_Ceramic', '#08080a', 0.38),
    'hobring': mat('INT_Hob_Ring', '#3a3a3e', 0.3),
    'screen':  mat('INT_Screen', '#050506', 0.08),
    'led':     mat('INT_LED', '#ffffff', 0.5, 0, emit='#fff4e0'),
    'tray':    mat('INT_Shower_Tray', '#f2f2f0', 0.4),
    'tabletop':mat('INT_Table_Top', '#efe9e0', 0.4),
    'rubber':  mat('INT_Dark_Plastic', '#2a2a2c', 0.7),
    'sinksteel': mat('INT_Sink_Steel', '#c4c7c9', 0.3, 1.0),
    'granite': mat('INT_Granite_Black', '#1f1f21', 0.55),
    'drain':   mat('INT_Drain', '#0c0c0d', 0.6),
    'chrome':  mat('INT_Chrome', '#eceef0', 0.06, 1.0),
    'tapblack':mat('INT_Tap_Black', '#141416', 0.45, 0.3),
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
        # keep real edges crisp: smooth only across gentle angles, so flat tops stay flat
        try: me.set_sharp_from_angle(angle=math.radians(40))
        except AttributeError: pass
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

def chair(name, c, facing, g='INT_Living'):
    """Upholstered dining chair with oak-look round legs (the catalogue chair): a soft seat
    cushion on an oak apron, a curved upholstered band that wraps from one side round the back
    to the other, the front legs rising through the sides of the seat to carry the band ends,
    the back legs stopping under the seat. facing = direction it looks (radians)."""
    cx, cy = c; R = Matrix.Rotation(facing, 4, 'Z')
    def T(x, y, z): v = R @ Vector((x, y, z)); return (cx + v.x, cy + v.y, v.z)
    fab, oak = M['chair'], M['oak']
    # seat cushion: 47 x 45 cm, 6.5 cm thick, soft rounded edges
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(0.47, 0.45, 0.065), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0.0, 0.4575), verts=bm.verts)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.028, segments=5, profile=0.55, affect='EDGES', clamp_overlap=True)
    bmesh.ops.transform(bm, matrix=R, verts=bm.verts); bmesh.ops.translate(bm, vec=(cx, cy, 0), verts=bm.verts)
    finish(bm, name + '_Seat', fab, g)
    # oak apron under the cushion (the wooden strip seen under the seat)
    for k, (x0, y0, x1, y1) in enumerate(((-0.205, 0.17, 0.205, 0.19), (-0.205, -0.19, 0.205, -0.17),
                                          (-0.215, -0.19, -0.195, 0.19), (0.195, -0.19, 0.215, 0.19))):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(x1 - x0, y1 - y0, 0.035), verts=bm.verts)
        bmesh.ops.translate(bm, vec=((x0 + x1) / 2, (y0 + y1) / 2, 0.4075), verts=bm.verts)
        bmesh.ops.transform(bm, matrix=R, verts=bm.verts); bmesh.ops.translate(bm, vec=(cx, cy, 0), verts=bm.verts)
        finish(bm, f'{name}_Apron{k}', oak, g, bevel=0.003)
    # backrest band: horseshoe in plan, ends at the sides of the seat, leaning back a little
    yc, a_, b_ = -0.03, 0.262, 0.245
    z0, z1, lean = 0.60, 0.80, 0.07
    bm = bmesh.new(); segs = 28; low, high = [], []
    for i in range(segs + 1):
        th = math.radians(-90 + 180 * i / segs)
        x, y = a_ * math.sin(th), yc - b_ * math.cos(th)
        nx, ny = math.sin(th), -math.cos(th)                 # outward in plan
        low.append(bm.verts.new(T(x, y, z0)))
        high.append(bm.verts.new(T(x + nx * lean * abs(ny), y + ny * lean, z1)))
    for i in range(segs): bm.faces.new((low[i], low[i + 1], high[i + 1], high[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    band = finish(bm, name + '_Back', fab, g)
    sol = band.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = 0.048; sol.offset = 0
    sub = band.modifiers.new('sub', 'SUBSURF'); sub.levels = 2; sub.render_levels = 2
    # legs: 28 mm round oak; front pair from the floor up past the seat to the band ends,
    # back pair from the floor to the apron
    r = 0.014
    for s in (-1, 1):
        tube(f'{name}_LegF{s}', [T(s * 0.245, 0.235, 0.0), T(s * 0.25, yc + 0.01, z0 + 0.09)], r, oak, g)
        tube(f'{name}_LegB{s}', [T(s * 0.215, -0.245, 0.0), T(s * 0.205, -0.17, 0.425)], r, oak, g)
        for (x, y) in ((s * 0.245, 0.235), (s * 0.215, -0.245)):           # black floor glides
            cyl(f'{name}_Glide{s}{y:+.2f}', T(x, y, 0.004), r * 0.95, 0.008, M['rubber'], g, segs=16)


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


def downlight(name, x, y, parent):
    cyl(name + '_Ring', (x, y, CEIL - 0.004), 0.045, 0.008, M['black'], parent, segs=32)
    cyl(name + '_LED', (x, y, CEIL - 0.009), 0.034, 0.004, M['led'], parent, segs=32)


def hob_glass(name, w, d, zones, parent, hx=None, hy=None, z=0.915):
    hx = HOB[0] if hx is None else hx; hy = HOB[1] if hy is None else hy
    rounded_rect_slab(name, hx, hy, z, w, d, 0.006, 0.01, M['hob'], parent)
    for i, (dx, dy, r) in enumerate(zones):
        cyl(f'{name}_Ring{i}', (hx + dx, hy + dy, z + 0.0065), r, 0.0012, M['hobring'], parent, segs=48)
        cyl(f'{name}_RingIn{i}', (hx + dx, hy + dy, z + 0.0068), r - 0.006, 0.0014, M['hob'], parent, segs=48)

def gas_hob(name, burners, parent, hx=None, hy=None, z=0.915):
    hx = HOB[0] if hx is None else hx; hy = HOB[1] if hy is None else hy
    rounded_rect_slab(name, hx, hy, z, 0.30 if len(burners) < 3 else 0.45, 0.52, 0.008, 0.01, M['steel'], parent)
    for i, (dx, dy, r) in enumerate(burners):
        cyl(f'{name}_Cap{i}', (hx + dx, hy + dy, z + 0.02), r, 0.022, M['black'], parent, segs=32)
        for k in range(4):
            a = math.radians(45 + 90 * k)
            tube(f'{name}_Grid{i}{k}', [(hx + dx + r * 1.1 * math.cos(a), hy + dy + r * 1.1 * math.sin(a), z + 0.035), (hx + dx + r * 2.2 * math.cos(a), hy + dy + r * 2.2 * math.sin(a), z + 0.035)], 0.004, M['black'], parent)

def bagganas(name, c, L, parent):
    """Bagganäs: round steel bar bent into a U, rounded corners, 12 mm diameter."""
    c = Vector(c); a = Vector((1, 0, 0)); o = Vector((0, 1, 0)); d = 0.032; r = 0.012
    pts = [c - a * L / 2]
    for k in range(7):                                   # left bend
        t = math.pi / 2 * k / 6
        pts.append(c + a * (-L / 2 + r - r * math.cos(t)) + o * (d - r + r * math.sin(t)))
    for k in range(7):                                   # right bend
        t = math.pi / 2 - math.pi / 2 * k / 6
        pts.append(c + a * (L / 2 - r + r * math.cos(t)) + o * (d - r + r * math.sin(t)))
    pts.append(c + a * L / 2)
    tube(name, pts, 0.006, M['handle'], parent)
    for e in (-1, 1): cyl(f'{name}_Rose{e}', c + a * e * L / 2 + o * 0.002, 0.008, 0.004, M['handle'], parent, axis='Y', segs=20)

def orrnas(name, c, L, parent):
    """Orrnäs: slim straight bar on two round legs, rounded bar ends."""
    c = Vector(c); a = Vector((1, 0, 0)); o = Vector((0, 1, 0)); d = 0.034
    tube(name + '_bar', [c - a * L / 2 + o * d, c + a * L / 2 + o * d], 0.0055, M['handle'], parent)
    for e in (-1, 1):
        p = c + a * e * (L / 2 - 0.02)
        cyl(f'{name}_leg{e}', p + o * d / 2, 0.0055, d, M['handle'], parent, axis='Y', segs=20)
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=8, radius=0.0056)
        bmesh.ops.translate(bm, vec=c + a * e * L / 2 + o * d, verts=bm.verts); finish(bm, f'{name}_end{e}', M['handle'], parent)

def hackas(name, xc, L, edge, y, parent, down=False):
    """Hackås: anthracite aluminium grip profile clipped on the top edge of a front (bottom edge on
    wall cabinets, down=True). A flange lies on the edge, a J-shaped lip hangs in front of the
    front leaving a finger channel. Extruded from the real profile, rounded ends."""
    s = -1 if down else 1
    prof = [(-0.018, 0.0025), (0.006, 0.0025), (0.013, 0.0008), (0.0185, -0.0035), (0.0205, -0.010), (0.0205, -0.0235),
            (0.0190, -0.0265), (0.0160, -0.0270), (0.0148, -0.0245), (0.0148, -0.0115), (0.0133, -0.0068), (0.0090, -0.0040),
            (0.0025, -0.0034), (0.0025, -0.0120), (0.0, -0.0120), (0.0, 0.0), (-0.018, 0.0)]
    bm = bmesh.new()
    vs = [bm.verts.new((xc - L / 2, y + v, edge + s * h)) for v, h in prof]
    f = bm.faces.new(vs if not down else vs[::-1])
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(L, 0, 0), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    return finish(bm, name, M['handle'], parent, bevel=0.0006, segs=1)

def shaker(name, x0, x1, z0, z1, y, parent, s=0.055):
    """Enköping frame-and-panel front: a raised frame (stiles and rails) on the flat front."""
    s = min(s, (z1 - z0) / 4.2, (x1 - x0) / 5)
    box(name + '_L', (x0, y, z0), (x0 + s, y + 0.007, z1), M['front'], parent, bevel=0.0025)
    box(name + '_R', (x1 - s, y, z0), (x1, y + 0.007, z1), M['front'], parent, bevel=0.0025)
    box(name + '_B', (x0 + s - 0.002, y, z0), (x1 - s + 0.002, y + 0.007, z0 + s), M['front'], parent, bevel=0.0025)
    box(name + '_T', (x0 + s - 0.002, y, z1 - s), (x1 - s + 0.002, y + 0.007, z1), M['front'], parent, bevel=0.0025)
    box(name + '_P', (x0 + s, y, z0 + s), (x1 - s, y + 0.0025, z1 - s), M['front'], parent, bevel=0.001)

def leather_band(name, path, width, thick, parent, across=(1, 0, 0)):
    """Flat leather band swept along a path; `across` is the band's width direction."""
    across = Vector(across).normalized()
    bm = bmesh.new(); rings = []
    for i, p in enumerate(path):
        q = path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]
        tdir = q.normalized(); n = across.cross(tdir).normalized()       # thickness direction
        rings.append([bm.verts.new(p + across * sx * width / 2 + n * sn * thick / 2) for sx, sn in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for i in range(len(rings) - 1):
        for k in range(4): bm.faces.new((rings[i][k], rings[i][(k + 1) % 4], rings[i + 1][(k + 1) % 4], rings[i + 1][k]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finish(bm, name, M['leather'], parent, bevel=0.0008, segs=1)

def strap(name, c, parent, L=0.12, vertical=False):
    """Östernäs handle: a 25 mm leather strap screwed to the front at both ends and bowing
    out into an arch (about 2.5 cm), brushed-steel screw heads at the ends."""
    c = Vector(c); a = Vector((0, 0, 1)) if vertical else Vector((1, 0, 0))
    path = [c + a * (-L / 2 + L * k / 24) + Vector((0, 0.003 + 0.024 * math.sin(math.pi * k / 24) ** 0.75, 0)) for k in range(25)]
    leather_band(name, path, 0.025, 0.004, parent, across=(1, 0, 0) if vertical else (0, 0, 1))
    for e in (-1, 1):
        cyl(f'{name}_Screw{e}', c + a * e * (L / 2 - 0.012) + Vector((0, 0.0085, 0)), 0.0065, 0.004, M['steel'], parent, axis='Y', segs=20)

def leather_knob(name, c, parent):
    """Östernäs knob: short folded leather tab (4 cm) held by a round screw head."""
    c = Vector(c); path = []
    for k in range(17):
        t = k / 16
        path.append(Vector((c.x, c.y + 0.004 + 0.014 * (1 - math.cos(math.pi * t)) / 2, c.z + 0.012 - 0.036 * math.sin(math.pi * t) ** 0.8)))
    leather_band(name, path, 0.022, 0.0045, parent)
    cyl(name + '_Screw', c + Vector((0, 0.0085, 0.012)), 0.006, 0.004, M['steel'], parent, axis='Y', segs=20)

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


def curtain(name, a, b, x_or_y, axis, parent, folds=None, top=None, hem=0.015, rings=None):
    """Wave-fold curtain drawn open: a stack hanging from the ceiling track between a and b
    along `axis` ('Y' = along y), at x_or_y. Even S-waves held by carriers at the top, each fold
    a little different and flaring slightly towards the weighted hem, as heavy fabric hangs."""
    top = CEIL - 0.04 if top is None else top
    rnd = random.Random(name)
    width = abs(b - a); lo, hi = min(a, b), max(a, b)
    nw = folds or max(3, round(width / 0.062))          # waves in the stack
    per = 8                                              # vertices per wave (smooth shading does the rest)
    n = nw * per
    amp = [0.040 * rnd.uniform(0.85, 1.15) for _ in range(nw)]
    ph = [rnd.uniform(-0.25, 0.25) for _ in range(nw)]
    rows = 14
    bm = bmesh.new(); grid = []
    for r in range(rows + 1):
        t = r / rows                                     # 0 = hem, 1 = heading
        z = hem + (top - hem) * t
        flare = 1.0 + 0.12 * (1 - t) ** 1.6              # folds open up towards the hem
        row = []
        for i in range(n + 1):
            w = min(i // per, nw - 1); f = (i - w * per) / per if i < n else 1.0
            ang = 2 * math.pi * (f + (ph[w] * (1 - t) if i < n and i > 0 else 0))
            depth = amp[w] * flare * (0.5 - 0.5 * math.cos(ang)) * (1.0 if 0 < i < n else 0.6)
            # heading: crisp regular waves; lower down a soft random sway
            sway = 0.006 * math.sin(t * 5.0 + w * 1.7) * (1 - t)
            u = lo + width * i / n
            u = (lo + hi) / 2 + (u - (lo + hi) / 2) * (1.0 + 0.05 * (1 - t))
            v = depth + sway
            row.append(bm.verts.new((x_or_y + v, u, z) if axis == 'Y' else (u, x_or_y + v, z)))
        grid.append(row)
    for r in range(rows):
        for i in range(n): bm.faces.new((grid[r][i], grid[r][i + 1], grid[r + 1][i + 1], grid[r + 1][i]))
    o = finish(bm, name, M['curtain'], parent, smooth=True)
    sol = o.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = 0.003; sol.offset = 0
    # Carriers on the track at every wave (small runners between the heading and the track)
    for w in range(nw + 1):
        u = lo + width * w / nw
        if rings:   # rings round a rod (line, z) with a small hook down to the heading
            line, rz = rings
            c = (line, u, rz) if axis == 'Y' else (u, line, rz)
            ring = cyl(f'{name}_Ring{w}', c, 0.016, 0.006, M['steel'], parent, axis=axis, segs=12)
            h = (x_or_y + 0.001, u, (top + rz - 0.016) / 2) if axis == 'Y' else (u, x_or_y + 0.001, (top + rz - 0.016) / 2)
            cyl(f'{name}_Hook{w}', h, 0.0015, max(rz - 0.016 - top, 0.004), M['steel'], parent, segs=5)
            continue
        c = (x_or_y + 0.001, u, top + 0.008) if axis == 'Y' else (u, x_or_y + 0.001, top + 0.008)
        cyl(f'{name}_Carrier{w}', c, 0.005, 0.018, M['black'], parent, segs=12)
    # Weighted hem: a slightly thicker band along the bottom
    return o


def curtain_track(name, a, b, x_or_y, axis, z, parent):
    """Ceiling track: slim profile with end stops."""
    lo, hi = min(a, b), max(a, b)
    if axis == 'Y':
        box(f'{name}', (x_or_y - 0.012, lo, z), (x_or_y + 0.012, hi, z + 0.02), M['black'], parent, bevel=0.002)
        box(f'{name}_Slot', (x_or_y - 0.003, lo + 0.01, z - 0.0005), (x_or_y + 0.003, hi - 0.01, z + 0.002), M['rubber'], parent, bevel=0.0)
        for k, u in enumerate((lo - 0.008, hi)):
            box(f'{name}_End{k}', (x_or_y - 0.014, u, z - 0.002), (x_or_y + 0.014, u + 0.008, z + 0.02), M['black'], parent, bevel=0.002)
    else:
        box(f'{name}', (lo, x_or_y - 0.012, z), (hi, x_or_y + 0.012, z + 0.02), M['black'], parent, bevel=0.002)
        box(f'{name}_Slot', (lo + 0.01, x_or_y - 0.003, z - 0.0005), (hi - 0.01, x_or_y + 0.003, z + 0.002), M['rubber'], parent, bevel=0.0)
        for k, u in enumerate((lo - 0.008, hi)):
            box(f'{name}_End{k}', (u, x_or_y - 0.014, z - 0.002), (u + 0.008, x_or_y + 0.014, z + 0.02), M['black'], parent, bevel=0.002)


def window_curtains(name, a, b, wall, axis, inward, parent, rod_z=None, out=0.11, stack=None):
    """Curtains on a stainless-steel rod fixed to the wall above a side window (a..b along
    `axis`, wall at `wall`, room side `inward`): a stack drawn open at each side of the
    window, rings on the rod, wall brackets and end finials."""
    rod_z = (CEIL - 0.07) if rod_z is None else rod_z
    lo, hi = min(a, b), max(a, b); W = hi - lo
    stack = stack or (0.28 if W > 0.8 else 0.15)
    inset = 0.03 if W > 0.8 else -0.09                  # wide windows: stacks over the frame edge
    spans = [(lo + inset, lo + inset + stack), (hi - inset - stack, hi - inset)]
    line = wall + inward * out                           # rod axis, out from the wall
    P = (lambda u, v, z: (u, wall + inward * v, z)) if axis == 'X' else (lambda u, v, z: (wall + inward * v, u, z))
    r0, r1 = spans[0][0] - 0.06, spans[1][1] + 0.06
    # rod and finials
    L = r1 - r0
    cyl(f'{name}_Rod', P((r0 + r1) / 2, out, rod_z), 0.0095, L, M['steel'], parent, axis=axis, segs=20)
    for k, u in enumerate((r0, r1)):
        cyl(f'{name}_Finial{k}', P(u + (-0.012 if k == 0 else 0.012), out, rod_z), 0.013, 0.024, M['steel'], parent, axis=axis, segs=20, bevel=0.004)
    # wall brackets: a round plate on the wall and an arm out to the rod
    for k, u in enumerate((r0 + 0.04, (r0 + r1) / 2, r1 - 0.04) if L > 1.2 else (r0 + 0.04, r1 - 0.04)):
        x, y, z = P(u, 0.004, rod_z)
        cyl(f'{name}_Plate{k}', (x, y, z), 0.022, 0.008, M['steel'], parent, axis='Y' if axis == 'X' else 'X', segs=20, bevel=0.002)
        x, y, z = P(u, out / 2, rod_z)
        cyl(f'{name}_Arm{k}', (x, y, z), 0.006, out, M['steel'], parent, axis='Y' if axis == 'X' else 'X', segs=12)
    # the curtains: their wave line centred on the rod, hanging from rings
    for k, (u0, u1) in enumerate(spans):
        curtain(f'{name}_C{k}', u0, u1, line - 0.02, axis, parent, top=rod_z - 0.04, rings=(line, rod_z))

# ---------------------------------------------------------------- wooden venetian blinds
M['venetian'] = mat('MAT_Venetian', '#17171a', 0.55)            # slats, head rail, cornice, bottom rail
M['vtape'] = mat('MAT_Venetian_Tape', '#141416', 0.92)          # ladder tapes, cords, tassels

def _prism(bm, prof, u0, u1, P):
    """Closed profile [(v, z)] extruded along the wall from u0 to u1, with end caps."""
    A = [bm.verts.new(P(u0, v, z)) for v, z in prof]; B = [bm.verts.new(P(u1, v, z)) for v, z in prof]
    n = len(prof)
    for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
    bm.faces.new(A[::-1]); bm.faces.new(B)

def _slat_profile(w, t, crown, tilt, vc, zc):
    """Crowned wooden slat section with rounded edges, tilted (front edge down) by `tilt` degrees."""
    r = t / 2; pts = []
    for k in range(9):                                   # top face, back to front
        s = -w / 2 + r + (w - 2 * r) * k / 8
        pts.append((s, r + crown * (1 - (2 * s / w) ** 2)))
    for k in range(1, 4):                                # rounded front edge
        a = math.pi / 2 - math.pi * k / 4
        pts.append((w / 2 - r + r * math.cos(a), r * math.sin(a)))
    for k in range(9):                                   # bottom face, front to back
        s = w / 2 - r - (w - 2 * r) * k / 8
        pts.append((s, -r + crown * (1 - (2 * s / w) ** 2)))
    for k in range(1, 4):                                # rounded back edge
        a = -math.pi / 2 - math.pi * k / 4
        pts.append((-w / 2 + r + r * math.cos(a), r * math.sin(a)))
    ca, sa = math.cos(math.radians(-tilt)), math.sin(math.radians(-tilt))
    return [(vc + v * ca - z * sa, zc + v * sa + z * ca) for v, z in pts]

def venetian(name, a, b, wall, axis, inward, z_top, z_bottom, parent, tilt=14, overlap=0.04, cords='right'):
    """Wooden venetian blind, 50 mm slats on 38 mm ladder tapes (as the client's photo):
    head rail behind a rounded cornice, lowered to z_bottom, slats tilted half open,
    lift and tilt cords with tassels on one side. Face-fixed on the wall over the window
    from a to b (along `axis`, wall at `wall`, room side = `inward`)."""
    P = (lambda u, v, z: (u, wall + inward * v, z)) if axis == 'X' else (lambda u, v, z: (wall + inward * v, u, z))
    u0, u1 = min(a, b) - overlap, max(a, b) + overlap
    W = u1 - u0
    sw, st, vc = 0.050, 0.0028, 0.050                   # slat width, thickness, centre from the wall
    pitch = 0.044
    zr = z_top - 0.072                                   # under the head rail
    # Cornice (rounded valance) over the head rail, full width plus returns
    bm = bmesh.new(); R = 0.036
    prof = [(0.012, z_top), (0.072, z_top)]
    prof += [(0.072 + R * 0.62 * math.cos(math.radians(a_)), z_top - R + R * math.sin(math.radians(a_))) for a_ in range(80, -91, -17)]
    prof += [(0.068, z_top - 2 * R), (0.012, z_top - 2 * R)]
    _prism(bm, prof, u0 - 0.012, u1 + 0.012, P)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    finish(bm, f'{name}_Cornice', M['venetian'], parent, smooth=True)
    # Head rail inside (dark steel channel), visible from below
    bm = bmesh.new(); _prism(bm, [(0.018, z_top - 0.02), (0.07, z_top - 0.02), (0.07, z_top - 0.07), (0.018, z_top - 0.07)], u0 + 0.01, u1 - 0.01, P)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, f'{name}_HeadRail', M['black'], parent, smooth=False)
    # Slats
    bm = bmesh.new(); k = 0; z = zr - 0.03
    while z > z_bottom + 0.03:
        _slat_profile_pts = _slat_profile(sw, st, 0.0016, tilt, vc, z)
        _prism(bm, _slat_profile_pts, u0, u1, P); z -= pitch; k += 1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    finish(bm, f'{name}_Slats', M['venetian'], parent, smooth=True)
    # Bottom rail: a deeper slat, level
    bm = bmesh.new(); _prism(bm, _slat_profile(sw + 0.002, 0.011, 0.001, 0, vc, z_bottom + 0.0055), u0, u1, P)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, f'{name}_BottomRail', M['venetian'], parent, smooth=True)
    # Ladder tapes (front and back strips, 38 mm), lift cords between them
    nt = max(2, math.ceil((W - 0.2) / 0.6) + 1)
    us = [u0 + 0.11 + (W - 0.22) * i / (nt - 1) for i in range(nt)]
    half = sw / 2 * math.cos(math.radians(tilt))
    bm = bmesh.new()
    for i, u in enumerate(us):
        for side in (-1, 1):
            v = vc + side * (half + 0.0012)
            _prism(bm, [(v - 0.0004, z_bottom - 0.004), (v + 0.0004, z_bottom - 0.004), (v + 0.0004, z_top - 0.068), (v - 0.0004, z_top - 0.068)],
                   u - 0.019, u + 0.019, P)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    finish(bm, f'{name}_Tapes', M['vtape'], parent, smooth=False)
    for i, u in enumerate(us):
        cyl(f'{name}_Lift{i}', P(u, vc, (z_top - 0.07 + z_bottom) / 2), 0.0009, z_top - 0.07 - z_bottom, M['vtape'], parent, segs=6)
    # Cords and tassels on one side: lift cord (two strands, one tassel) and the tilt cord pair
    uc = u1 - 0.035 if cords == 'right' else u0 + 0.035
    du = -1 if cords == 'right' else 1
    zc = z_top - 0.07
    for j, (off, vv, drop) in enumerate(((0.0, 0.092, 0.98), (0.006 * du, 0.092, 0.98), (0.03 * du, 0.088, 0.72), (0.038 * du, 0.088, 0.80))):
        zb = max(zc - drop, 0.35)
        x, y, _ = P(uc + off, vv, 0)
        cyl(f'{name}_Cord{j}', (x, y, (zc + zb) / 2), 0.0011, zc - zb, M['vtape'], parent, segs=6)
        if j == 1: continue                              # the two lift strands share one tassel
        xo, yo, _ = P(uc + off - (0.003 * du if j == 0 else 0), vv, 0)
        lathe(f'{name}_Tassel{j}', (xo, yo), [(0.0001, zb + 0.006), (0.0028, zb + 0.004), (0.0058, zb - 0.012), (0.0062, zb - 0.04),
                                             (0.0050, zb - 0.056), (0.0001, zb - 0.058)], M['vtape'], parent, segs=16)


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


SOCKET_HOLE = mat('INT_Socket_Recess', '#1b1c1e', 0.6)
SOCKET_PIN = mat('INT_Socket_Contact', '#b8bbbe', 0.3, 1.0)
SOCKET_PINHOLE = mat('INT_Socket_Pinhole', '#070708', 0.8)

def plate(name, x, y, z, facing, n=1, kind=None):
    """Wall socket / light switch, n gangs side by side on one frame (85 mm modules).
    kind: 'socket' or 'switch' (default from the name). The frame and the rockers use
    MAT_Socket (colour chosen in the configurator); recess, pin holes and contacts are fixed."""
    kind = kind or ('switch' if 'Switch' in name else 'socket')
    out = {'+y': (0, 1), '-y': (0, -1), '+x': (1, 0), '-x': (-1, 0)}[facing]
    along = (-out[1], out[0])
    ax = 'Y' if out[0] == 0 else 'X'
    def P(u, v, h):   # local: u along the wall, v out of the wall, h height offset
        return (x + along[0] * u + out[0] * v, y + along[1] * u + out[1] * v, z + h)
    def B(nm, u0, u1, v0, v1, h0, h1, m, bev):
        a, b = P(u0, v0, h0), P(u1, v1, h1)
        box(nm, tuple(min(a[i], b[i]) for i in range(3)), tuple(max(a[i], b[i]) for i in range(3)), m, 'INT_Electric', bevel=bev)
    def C(nm, u, v, h, r, t, m, segs=32, bev=0.0):
        cyl(nm, P(u, v + t / 2, h), r, t, m, 'INT_Electric', axis=ax, segs=segs, bevel=bev)
    W = 0.085 * n
    # frame: thin back plate and a slightly smaller raised face, softly rounded
    B(name + '_Back', -W / 2, W / 2, 0.0, 0.006, -0.0425, 0.0425, M['socket'], 0.0025)
    B(name + '_Face', -W / 2 + 0.002, W / 2 - 0.002, 0.004, 0.009, -0.0405, 0.0405, M['socket'], 0.003)
    for g in range(n):
        u = -W / 2 + 0.0425 + g * 0.085
        if kind == 'socket':
            C(f'{name}_Rim{g}', u, 0.009, 0, 0.0225, 0.0015, M['socket'], 48, 0.0006)        # raised ring round the recess
            C(f'{name}_Recess{g}', u, 0.0098, 0, 0.0195, 0.0012, SOCKET_HOLE, 48)            # dark socket well
            for e in (-1, 1):
                C(f'{name}_Pin{g}{e}', u + e * 0.0095, 0.0105, 0, 0.0028, 0.0010, SOCKET_PINHOLE, 16)   # pin holes
                B(f'{name}_Earth{g}{e}', u - 0.004, u + 0.004, 0.0100, 0.0112, e * 0.0165 - 0.0015, e * 0.0165 + 0.0015, SOCKET_PIN, 0.0003)
        else:
            B(f'{name}_Gap{g}', u - 0.0295, u + 0.0295, 0.0085, 0.0095, -0.0295, 0.0295, SOCKET_HOLE, 0.001)   # shadow line
            B(f'{name}_Rocker{g}', u - 0.0285, u + 0.0285, 0.009, 0.0125, -0.0285, 0.0285, M['socket'], 0.0025)
            B(f'{name}_Tick{g}', u - 0.006, u + 0.006, 0.0124, 0.0129, 0.021, 0.0222, SOCKET_HOLE, 0.0002)    # small mark on the rocker

def skirt_x(name, x0, x1, y, inward):
    ya, yb = sorted((y, y + inward * 0.012))
    box(name, (x0, ya, 0.0), (x1, yb, 0.06), M['skirt'], 'INT_Skirting', bevel=0.002)

def skirt_y(name, y0, y1, x, inward):
    xa, xb = sorted((x, x + inward * 0.012))
    box(name, (xa, y0, 0.0), (xb, y1, 0.06), M['skirt'], 'INT_Skirting', bevel=0.002)


def export(out):
    """Apply modifiers, merge parts per group and material, write glTF."""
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
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLTF_SEPARATE', export_yup=True, export_apply=True,
                              export_materials='EXPORT', export_image_format='AUTO', export_extras=False)
    print('exported', out, len([o for o in scene.objects if o.type == 'MESH']), 'meshes')


# ================================================================ KITS (used by the model layouts)
def kitchen_kit(mods, front_y, up_y, up_z0=1.526, up_z1=2.339, hob=(0, 0), hob_z=0.915, oven_mod=None, wall=None, sink=None, parent='INT_Kitchen'):
    """Catalogue kitchen parts on an Archicad kitchen block.
    mods: [(x0, x1), …] base/wall module edges; fronts face +y at front_y (base) and up_y (wall).
    hob: hob centre; oven_mod: index of the module that gets the oven; wall: (x0, x1, y, z0, z1)
    for the kitchen wall panel, optionally with a window hole as wall=(…, (wx0, wx1, wz0, wz1))."""
    global HOB
    HOB = hob
    hob_glass('Hob_Induction', 0.29, 0.52, ((0, -0.11, 0.085), (0, 0.12, 0.075)), 'CFG_Hob_Induction', z=hob_z)
    hob_glass('Hob_Lagan1', 0.29, 0.52, ((0, 0.0, 0.10),), 'CFG_Hob_Lagan1', z=hob_z)
    hob_glass('Hob_Lagan2', 0.29, 0.52, ((0, -0.11, 0.08), (0, 0.12, 0.08)), 'CFG_Hob_Lagan2', z=hob_z)
    hob_glass('Hob_Grundad', 0.50, 0.52, ((-0.11, -0.12, 0.08), (0.11, -0.12, 0.07), (-0.11, 0.12, 0.07), (0.11, 0.12, 0.08)), 'CFG_Hob_Grundad', z=hob_z)
    gas_hob('Hob_Gas2', ((0, -0.12, 0.035), (0, 0.11, 0.045)), 'CFG_Hob_Gas2', z=hob_z)
    gas_hob('Hob_Gas3', ((-0.09, -0.12, 0.035), (-0.09, 0.11, 0.045), (0.1, 0.0, 0.04)), 'CFG_Hob_Gas3', z=hob_z)
    if oven_mod is not None:
        ox0, ox1 = mods[oven_mod][0] + 0.005, mods[oven_mod][1] - 0.005
        box('Oven_Front', (ox0, front_y, 0.105), (ox1, front_y + 0.045, 0.675), M['oven'], parent, bevel=0.006)
        box('Oven_Window', (ox0 + 0.06, front_y + 0.045, 0.18), (ox1 - 0.06, front_y + 0.047, 0.52), M['screen'], parent, bevel=0.004)
        tube('Oven_Handle', [(ox0 + 0.06, front_y + 0.045, 0.60), (ox0 + 0.06, front_y + 0.075, 0.60), (ox1 - 0.06, front_y + 0.075, 0.60), (ox1 - 0.06, front_y + 0.045, 0.60)], 0.007, M['steel'], parent)
    if wall:
        x0, x1, y, z0, z1 = wall[:5]; hole = wall[5] if len(wall) > 5 else None
        if not hole:
            box('KWall', (x0, y, z0), (x1, y + 0.006, z1), M['kwall'], parent, bevel=0)
        else:
            wx0, wx1, wz0, wz1 = hole
            box('KWall_L', (x0, y, z0), (wx0, y + 0.006, z1), M['kwall'], parent, bevel=0)
            box('KWall_R', (wx1, y, z0), (x1, y + 0.006, z1), M['kwall'], parent, bevel=0)
            box('KWall_T', (wx0, y, wz1), (wx1, y + 0.006, z1), M['kwall'], parent, bevel=0)
    for st in ('Bagganas', 'Orrnas', 'Hackas', 'Strap', 'Knob', 'Gola'): group(f'CFG_Handle_{st}')
    for i, (x0, x1) in enumerate(mods):
        xc = (x0 + x1) / 2; L = 0.128 if x1 - x0 < 0.5 else 0.25
        for nm, (y, z) in (('Drawer', (front_y, 0.79)), ('Door', (front_y, 0.61)), ('Wall', (up_y, up_z0 + 0.07))):
            bagganas(f'H_Bag_{nm}{i}', (xc, y, z), L, 'CFG_Handle_Bagganas')
            orrnas(f'H_Orr_{nm}{i}', (xc, y, z), L + 0.06, 'CFG_Handle_Orrnas')
            strap(f'H_Strap_{nm}{i}', ((x1 - 0.05) if nm != 'Drawer' else xc, y, z - (0.06 if nm == 'Door' else 0)), 'CFG_Handle_Strap', vertical=(nm != 'Drawer'))
            leather_knob(f'H_Knob_{nm}{i}', ((x1 - 0.05) if nm != 'Drawer' else xc, y, z), 'CFG_Handle_Knob')
        L = 0.216 if x1 - x0 < 0.5 else 0.316
        hackas(f'H_Hack_Drawer{i}', xc, L, 0.854, front_y, 'CFG_Handle_Hackas')
        if i != oven_mod: hackas(f'H_Hack_Door{i}', xc, L, 0.654, front_y, 'CFG_Handle_Hackas')
        hackas(f'H_Hack_Wall{i}', xc, L, up_z0, up_y, 'CFG_Handle_Hackas', down=True)
        # Enköping: frame-and-panel fronts (the doors behind the oven have none)
        shaker(f'Frame_Drawer{i}', x0 + 0.002, x1 - 0.002, 0.682, 0.853, front_y, 'CFG_Front_Frame', s=0.045)
        if i != oven_mod: shaker(f'Frame_Door{i}', x0 + 0.002, x1 - 0.002, 0.102, 0.653, front_y, 'CFG_Front_Frame')
        shaker(f'Frame_Wall{i}', x0 + 0.002, x1 - 0.002, up_z0 + 0.001, up_z1 - 0.001, up_y, 'CFG_Front_Frame')
    xa, xb = mods[0][0] + 0.01, mods[-1][1] - 0.01
    box('H_Gola_Base', (xa, front_y - 0.06, 0.652), (xb, front_y - 0.004, 0.708), M['handle'], 'CFG_Handle_Gola', bevel=0.002)
    box('H_Gola_Wall', (xa, up_y - 0.03, up_z0), (xb, up_y + 0.004, up_z0 + 0.015), M['handle'], 'CFG_Handle_Gola', bevel=0.002)
    if sink: sink_kit(*sink)

# ---------------------------------------------------------------- sinks, taps, bar lamps
def rr_loop(cx, cy, w, d, r, n=6):
    """Rounded rectangle outline (counter-clockwise)."""
    r = max(min(r, w / 2 - 1e-4, d / 2 - 1e-4), 1e-4); pts = []
    for qx, qy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + k * 90 / n)
            pts.append((cx + qx * (w / 2 - r) + r * math.cos(a), cy + qy * (d / 2 - r) + r * math.sin(a)))
    return pts

def rprism(cx, cy, w, d, r, z0, z1, bevel_bottom=0.0):
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, y, z0)) for x, y in rr_loop(cx, cy, w, d, r)])
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, 0, z1 - z0), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel_bottom:
        bmesh.ops.bevel(bm, geom=[e for e in bm.edges if all(abs(v.co.z - z0) < 1e-6 for v in e.verts)],
                        offset=bevel_bottom, segments=4, profile=0.5, affect='EDGES', clamp_overlap=True)
    return bm

def carve(o, cutters):
    """Boolean-subtract bmesh cutters from object o (exact solver), result applied."""
    tmp = []
    for i, bm in enumerate(cutters):
        me = bpy.data.meshes.new(f'{o.name}_cut{i}'); bm.to_mesh(me); bm.free()
        c = bpy.data.objects.new(me.name, me); scene.collection.objects.link(c); tmp.append(c)
        m = o.modifiers.new(f'b{i}', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; m.object = c
    for m in list(o.modifiers):
        if m.type != 'BOOLEAN': o.modifiers.remove(m)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    for m in list(o.modifiers): o.modifiers.remove(m)
    old = o.data; o.data = me; bpy.data.meshes.remove(old)
    for c in tmp: bpy.data.objects.remove(c)
    for p in me.polygons: p.use_smooth = True
    try: me.set_sharp_from_angle(angle=math.radians(40))
    except AttributeError: pass
    if not me.uv_layers: world_uv(o)
    o.modifiers.new('ws', 'WEIGHTED_NORMAL').keep_sharp = True
    return o

# Catalogue sinks: (outer w, d, corner r, rim height above the worktop, material,
# bowls [(dx, dy, w, d, corner r, depth)], drainer (dx0, dx1) or None). dx/dy from the sink centre.
SINKS = {
    'Boholmen':  (0.47, 0.30, 0.035, 0.004, 'sinksteel', [(0, 0, 0.43, 0.26, 0.03, 0.15)], None),
    'Fyndig':    (0.46, 0.40, 0.012, 0.004, 'sinksteel', [(0, 0.01, 0.40, 0.33, 0.02, 0.16)], None),
    'Langudden': (0.46, 0.46, 0.020, 0.005, 'sinksteel', [(0, 0.045, 0.40, 0.33, 0.035, 0.17)], None),
    'Chichi':    (0.44, 0.44, 0.015, 0.010, 'granite',   [(0, 0.015, 0.37, 0.35, 0.03, 0.18)], None),
    'Zorba2513': (0.52, 0.46, 0.015, 0.010, 'granite',   [(-0.06, 0.02, 0.27, 0.37, 0.03, 0.18), (0.165, 0.02, 0.14, 0.30, 0.03, 0.13)], None),
    'ZorbaG11A': (0.62, 0.44, 0.015, 0.010, 'granite',   [(-0.10, 0.015, 0.36, 0.36, 0.03, 0.18)], (0.10, 0.29)),
}
SINK_SHIFT = {'ZorbaG11A': 0.10}   # bowl stays over the cabinet, drainer to the right

def worktop_piece(name, x0, x1, y0, y1, hole, parent, z0=0.88, z1=0.915, lip=0.02, lip_z=0.935):
    """The worktop module under the sink (replaces the CAD one), with a hole for the bowls.
    Top UVs follow the CAD worktop (u = x, v = 1 - y) so the grain continues."""
    hx0, hx1, hy0, hy1 = hole
    x0 -= 0.001; x1 += 0.001   # overlap the CAD neighbours a hair: no light crack at the joints
    parts = [((x0, y0, z0), (hx0, y1, z1)), ((hx1, y0, z0), (x1, y1, z1)), ((hx0, y0, z0), (hx1, hy0, z1)),
             ((hx0, hy1, z0), (hx1, y1, z1)), ((x0, y0, z1), (x1, y0 + lip, lip_z))]
    for i, (a, b) in enumerate(parts):
        o = box(f'{name}_{i}', a, b, M['top'], parent, bevel=0)
        uv = o.data.uv_layers.active
        for p in o.data.polygons:
            if abs(p.normal.z) > 0.9:
                for li in p.loop_indices: uv.data[li].uv = (uv.data[li].uv[0], 1 - uv.data[li].uv[1])

def sink_model(key, cx, cy, z, parent):
    w, d, r, rim, mk, bowls, drainer = SINKS[key]
    m = M[mk]; steel = mk == 'sinksteel'
    o = finish(rprism(cx, cy, w, d, r, z - 0.24, z + rim), f'Sink_{key}', m, parent, smooth=False)
    cuts = [rprism(cx + dx, cy + dy, bw, bd, br, z - depth, z + rim + 0.05, bevel_bottom=min(0.035, depth / 3))
            for dx, dy, bw, bd, br, depth in bowls]
    if steel:   # pressed steel: a soft raised rim around the bowl
        cuts.append(rprism(cx, cy, w - 0.03, d - 0.03, max(r - 0.01, 0.005), z + rim - 0.0015, z + rim + 0.05))
    if drainer:  # draining grooves
        for k in range(7):
            gx = cx + drainer[0] + (drainer[1] - drainer[0]) * (k + 0.5) / 7
            cuts.append(rprism(gx, cy + 0.02, 0.012, d - 0.12, 0.006, z + rim - 0.004, z + rim + 0.05))
    carve(o, cuts)
    for i, (dx, dy, bw, bd, br, depth) in enumerate(bowls):
        bx, by, bz = cx + dx, cy + dy, z - depth
        cyl(f'Sink_{key}_Drain{i}', (bx, by, bz + 0.0015), 0.042 if bw > 0.2 else 0.032, 0.003, M['sinksteel'] if steel else m, parent, segs=40, bevel=0.001)
        cyl(f'Sink_{key}_DrainIn{i}', (bx, by, bz + 0.0028), 0.03 if bw > 0.2 else 0.022, 0.001, M['sinksteel'], parent, segs=40)
        for k in range(8):   # strainer slots
            a = math.pi * k / 8
            ob = box(f'Sink_{key}_Slot{i}_{k}', (bx - 0.012, by - 0.0012, bz + 0.0034), (bx + 0.012, by + 0.0012, bz + 0.0036), M['drain'], parent, bevel=0)
            T = Matrix.Translation((bx, by, 0)); ob.data.transform(T @ Matrix.Rotation(a, 4, 'Z') @ T.inverted())
    if steel and key == 'Langudden':   # tap hole cover on the back deck
        cyl('Sink_Langudden_Plug', (cx + 0.14, cy - d / 2 + 0.04, z + rim + 0.002), 0.017, 0.004, M['sinksteel'], parent, segs=32, bevel=0.0015)

def sink_kit(mx0, mx1, y0, y1, z=0.915):
    """Six catalogue sinks for the sink module x mx0..mx1 (worktop y0 wall .. y1 front edge): each its
    own group with the matching worktop piece; the four taps behind them (CFG_Tap_*)."""
    cx = (mx0 + mx1) / 2
    back = y0 + 0.08
    for key, spec in SINKS.items():
        g = f'CFG_Sink_{key}'
        w, d, r, rim, mk, bowls, drainer = spec
        sx = cx + SINK_SHIFT.get(key, 0); sy = back + d / 2
        hx0 = min(sx + b[0] - b[2] / 2 for b in bowls) - 0.004; hx1 = max(sx + b[0] + b[2] / 2 for b in bowls) + 0.004
        hy0 = min(sy + b[1] - b[3] / 2 for b in bowls) - 0.004; hy1 = max(sy + b[1] + b[3] / 2 for b in bowls) + 0.004
        worktop_piece(f'Top_{key}', mx0, mx1, y0, y1, (max(hx0, mx0 + 0.02), min(hx1, mx1 - 0.02), hy0, hy1), g)
        sink_model(key, sx, sy, z, g)
    taps(cx, y0 + 0.048, z)

def cyl_dir(name, a, b, r, material, parent, segs=24, r2=None, bevel=0.0):
    """Cylinder from point a to point b."""
    a, b = Vector(a), Vector(b); v = b - a
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r if r2 is None else r2, depth=v.length)
    q = Vector((0, 0, 1)).rotation_difference(v.normalized())
    bmesh.ops.transform(bm, matrix=q.to_matrix().to_4x4(), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(a + b) / 2, verts=bm.verts)
    return finish(bm, name, material, parent, bevel=bevel, segs=2)

def arc(c, r, a0, a1, n=10, axis='X'):
    """Points on an arc in the y-z plane (axis X) around c."""
    return [Vector((c[0], c[1] + r * math.cos(math.radians(a0 + (a1 - a0) * k / n)), c[2] + r * math.sin(math.radians(a0 + (a1 - a0) * k / n)))) for k in range(n + 1)]

def sweep_rect(name, path, w, h, material, parent):
    """Rectangular section (w across x, h in the bend plane) swept along a path in the y-z plane."""
    bm = bmesh.new(); rings = []; X = Vector((1, 0, 0))
    for i, p in enumerate(path):
        t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized(); n = X.cross(t).normalized()
        rings.append([bm.verts.new(p + X * sx * w / 2 + n * sn * h / 2) for sx, sn in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for i in range(len(rings) - 1):
        for k in range(4): bm.faces.new((rings[i][k], rings[i][(k + 1) % 4], rings[i + 1][(k + 1) % 4], rings[i + 1][k]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finish(bm, name, material, parent, bevel=0.0015, segs=2)

def lathe(name, c, prof, material, parent, segs=40, solid=0.0):
    """Surface of revolution: prof = [(radius, z), ...] around the vertical axis through c."""
    bm = bmesh.new(); rings = []
    for r, z in prof:
        rings.append([bm.verts.new((c[0] + r * math.cos(2 * math.pi * k / segs), c[1] + r * math.sin(2 * math.pi * k / segs), z)) for k in range(segs)])
    for i in range(len(rings) - 1):
        for k in range(segs): bm.faces.new((rings[i][k], rings[i][(k + 1) % segs], rings[i + 1][(k + 1) % segs], rings[i + 1][k]))
    o = finish(bm, name, material, parent)
    if solid: s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = solid
    return o

def taps(tx, ty, z):
    """The four catalogue kitchen taps on the worktop behind the sink, spouts reaching over the bowl (+y)."""
    P = lambda dx, dy, dz: Vector((tx + dx, ty + dy, z + dz))
    # Älmaren: brushed steel, round body, side lever, spout up and over in squared bends
    g = 'CFG_Tap_Almaren'; st = M['steel']
    cyl('Alm_Base', P(0, 0, 0.003), 0.027, 0.006, st, g, segs=40, bevel=0.002)
    cyl('Alm_Body', P(0, 0, 0.095), 0.023, 0.18, st, g, segs=40, bevel=0.003)
    cyl_dir('Alm_LeverHub', P(0.018, 0, 0.15), P(0.036, 0, 0.15), 0.011, st, g, bevel=0.002)
    cyl_dir('Alm_Lever', P(0.034, 0, 0.15), P(0.04, 0, 0.215), 0.0055, st, g, r2=0.004, bevel=0.001)
    path = [P(0, 0, 0.17), P(0, 0, 0.31)] + [p + Vector((0, 0, 0)) for p in arc(P(0, 0.035, 0.31), 0.035, 180, 90)][1:] + \
           [P(0, 0.185, 0.345)] + arc(P(0, 0.185, 0.31), 0.035, 90, 0)[1:] + [P(0, 0.22, 0.275)]
    tube('Alm_Spout', path, 0.0105, st, g, segs=16)
    cyl('Alm_Aerator', P(0, 0.22, 0.272), 0.0115, 0.008, M['black'], g, segs=24)
    # Alpine BGA 063M: polished chrome, square body, flat paddle lever, square L spout
    g = 'CFG_Tap_Alpine'; ch = M['chrome']
    box('Alp_Base', P(-0.026, -0.026, 0), P(0.026, 0.026, 0.006), ch, g, bevel=0.002)
    box('Alp_Body', P(-0.021, -0.021, 0.006), P(0.021, 0.021, 0.165), ch, g, bevel=0.004)
    box('Alp_LeverHub', P(0.021, -0.012, 0.115), P(0.03, 0.012, 0.15), ch, g, bevel=0.003)
    box('Alp_Lever', P(0.028, -0.009, 0.122), P(0.078, 0.009, 0.134), ch, g, bevel=0.003)
    sweep_rect('Alp_Spout', [P(0, 0, 0.16), P(0, 0, 0.30)] + arc(P(0, 0.02, 0.30), 0.02, 180, 90, n=6)[1:] + [P(0, 0.19, 0.32)] + arc(P(0, 0.19, 0.30), 0.02, 90, 0, n=6)[1:] + [P(0, 0.21, 0.27)],
               0.022, 0.022, ch, g)
    box('Alp_Aerator', P(-0.008, 0.202, 0.266), P(0.008, 0.218, 0.27), M['black'], g, bevel=0.001)
    # Nemezja BEN 262M: matt black, short round body, slim side lever, round gooseneck
    g = 'CFG_Tap_Nemezja'; bk = M['tapblack']
    cyl('Nem_Base', P(0, 0, 0.003), 0.027, 0.006, bk, g, segs=40, bevel=0.002)
    cyl('Nem_Body', P(0, 0, 0.075), 0.024, 0.14, bk, g, segs=40, bevel=0.003)
    cyl_dir('Nem_LeverHub', P(0.02, 0, 0.11), P(0.034, 0, 0.11), 0.01, bk, g, bevel=0.002)
    cyl_dir('Nem_Lever', P(0.034, 0, 0.10), P(0.034, 0, 0.175), 0.0055, bk, g, r2=0.0045, bevel=0.001)
    path = [P(0, 0, 0.14), P(0, 0, 0.25)] + arc(P(0, 0.10, 0.25), 0.10, 180, 0, n=24)[1:] + [P(0, 0.20, 0.225)]
    tube('Nem_Spout', path, 0.0115, bk, g, segs=16)
    cyl('Nem_Aerator', P(0, 0.20, 0.222), 0.0105, 0.006, M['drain'], g, segs=24)
    # Silia BQS B730: black body, brushed-steel pull-out spout with a spray head
    g = 'CFG_Tap_Silia'
    cyl('Sil_Base', P(0, 0, 0.003), 0.029, 0.006, bk, g, segs=40, bevel=0.002)
    cyl('Sil_Body', P(0, 0, 0.11), 0.026, 0.21, bk, g, segs=40, r2=0.022, bevel=0.003)
    cyl_dir('Sil_LeverHub', P(0.016, 0, 0.19), P(0.034, 0, 0.19), 0.011, bk, g, bevel=0.002)
    cyl_dir('Sil_Lever', P(0.032, 0, 0.192), P(0.035, 0.0, 0.26), 0.006, bk, g, r2=0.0045, bevel=0.001)
    path = [P(0, 0, 0.20), P(0, 0, 0.255)] + arc(P(0, 0.05, 0.255), 0.05, 180, 110, n=8)[1:] + [P(0, 0.12, 0.33)]
    tube('Sil_Spout', path, 0.0125, st, g, segs=16)
    cyl_dir('Sil_Head', P(0, 0.115, 0.335), P(0, 0.175, 0.30), 0.0165, st, g, r2=0.0155, bevel=0.002)
    cyl_dir('Sil_HeadTip', P(0, 0.172, 0.302), P(0, 0.19, 0.291), 0.0158, bk, g, bevel=0.002)

def bar_lamps(lx, ly, tag='', G=None):
    """The four catalogue bar lamps hanging at (lx, ly), one CFG group each, modelled on the photos.
    tag/G: name prefix and group function when a model has several lamp positions."""
    G = G or (lambda nm: f'CFG_Lamp_{nm}')
    # Solin Gold Black: black ceiling bar, three long black stems, slim gold bell shades
    g = G('Solin')
    box(f'{tag}Solin_Canopy', (lx - 0.36, ly - 0.02, CEIL - 0.025), (lx + 0.36, ly + 0.02, CEIL), M['lampA'], g, bevel=0.004)
    for k in (-0.27, 0.0, 0.27):
        x = lx + k
        tube(f'{tag}Solin_Cord{k}', [(x, ly, CEIL - 0.025), (x, ly, 1.80)], 0.0035, M['black'], g)
        cyl(f'{tag}Solin_Holder{k}', (x, ly, 1.775), 0.013, 0.06, M['lampA'], g, segs=24, bevel=0.002)
        lathe(f'{tag}Solin_Shade{k}', (x, ly), [(0.013, 1.745), (0.018, 1.72), (0.026, 1.67), (0.036, 1.61), (0.047, 1.555), (0.057, 1.51), (0.060, 1.50)], M['gold'], g, solid=0.0015)
        cyl(f'{tag}Solin_Bulb{k}', (x, ly, 1.53), 0.022, 0.03, M['led'], g, segs=20)
    # Markslöjd: black LED bar held by two rectangular frames hanging on chains
    g = G('Markslojd'); zb = 1.56
    box(f'{tag}Mark_Bar', (lx - 0.42, ly - 0.035, zb), (lx + 0.42, ly + 0.035, zb + 0.035), M['lampA'], g, bevel=0.004)
    box(f'{tag}Mark_LED', (lx - 0.39, ly - 0.022, zb - 0.002), (lx + 0.39, ly + 0.022, zb + 0.001), M['led'], g, bevel=0)
    for k in (-0.24, 0.24):
        x = lx + k; ztop = zb + 0.36
        for s in (-1, 1):
            box(f'{tag}Mark_Post{k}{s}', (x - 0.006, ly + s * 0.05 - 0.006, zb - 0.012), (x + 0.006, ly + s * 0.05 + 0.006, ztop), M['lampA'], g, bevel=0.002)
        box(f'{tag}Mark_Under{k}', (x - 0.006, ly - 0.056, zb - 0.012), (x + 0.006, ly + 0.056, zb), M['lampA'], g, bevel=0.002)
        box(f'{tag}Mark_Top{k}', (x - 0.006, ly - 0.056, ztop - 0.012), (x + 0.006, ly + 0.056, ztop), M['lampA'], g, bevel=0.002)
        cyl(f'{tag}Mark_Rose{k}', (x, ly, CEIL - 0.008), 0.03, 0.016, M['lampA'], g, segs=24, bevel=0.002)
        z = ztop; bm = bmesh.new()
        while z < CEIL - 0.03:   # chain: alternating oval links (one low-poly mesh per chain)
            ang = (round((z - ztop) / 0.017) % 2) * math.pi / 2
            ring = []
            for j in range(10):
                t = 2 * math.pi * j / 10; cx_, cz_ = 0.006 * math.cos(t), 0.010 + 0.011 * math.sin(t)
                ring.append([Vector((x + (cx_ + 0.0017 * math.cos(t) * math.cos(u)) * math.cos(ang), ly + (cx_ + 0.0017 * math.cos(t) * math.cos(u)) * math.sin(ang),
                                     z + cz_ + 0.0017 * math.sin(t) * math.cos(u))) + Vector((-math.sin(ang), math.cos(ang), 0)) * 0.0017 * math.sin(u)
                             for u in [2 * math.pi * q / 4 for q in range(4)]])
            vs = [[bm.verts.new(p) for p in r] for r in ring]
            for j in range(10):
                for q in range(4): bm.faces.new((vs[j][q], vs[j][(q + 1) % 4], vs[(j + 1) % 10][(q + 1) % 4], vs[(j + 1) % 10][q]))
            z += 0.017
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        finish(bm, f'{tag}Mark_Chain{k}', M['lampA'], g)
    # track spotlights (white or black): rail, adapters, tilted cylinder heads
    for nm, mm in (('SpotsBlack', M['black']), ('SpotsWhite', M['white'])):
        g = G(nm)
        box(f'{tag}{nm}_Rail', (lx - 0.45, ly - 0.0175, CEIL - 0.034), (lx + 0.45, ly + 0.0175, CEIL - 0.001), mm, g, bevel=0.003)
        for e in (-1, 1): box(f'{tag}{nm}_End{e}', (lx + e * 0.45 - 0.008, ly - 0.018, CEIL - 0.035), (lx + e * 0.45 + 0.008, ly + 0.018, CEIL - 0.001), mm, g, bevel=0.003)
        for k in (-0.3, 0.0, 0.3):
            x = lx + k; za = CEIL - 0.034
            box(f'{tag}{nm}_Adapter{k}', (x - 0.05, ly - 0.02, za - 0.03), (x + 0.03, ly + 0.02, za), mm, g, bevel=0.004)
            cyl(f'{tag}{nm}_Stem{k}', (x + 0.012, ly, za - 0.045), 0.007, 0.03, mm, g, segs=16)
            for s in (-1, 1):   # yoke
                box(f'{tag}{nm}_Yoke{k}{s}', (x + 0.012 + s * 0.047 - 0.003, ly - 0.012, za - 0.10), (x + 0.012 + s * 0.047 + 0.003, ly + 0.012, za - 0.058), mm, g, bevel=0.0015)
            box(f'{tag}{nm}_YokeTop{k}', (x + 0.012 - 0.05, ly - 0.012, za - 0.064), (x + 0.012 + 0.05, ly + 0.012, za - 0.058), mm, g, bevel=0.0015)
            pivot = Vector((x + 0.012, ly, za - 0.09)); d = Vector((0, 0.45, -1)).normalized()
            cyl_dir(f'{tag}{nm}_Head{k}', pivot - d * 0.05, pivot + d * 0.085, 0.043, mm, g, segs=28, bevel=0.003)
            cyl_dir(f'{tag}{nm}_Face{k}', pivot + d * 0.082, pivot + d * 0.0865, 0.036, M['black'], g, segs=28)
            cyl_dir(f'{tag}{nm}_LED{k}', pivot + d * 0.078, pivot + d * 0.0862, 0.022, M['led'], g, segs=24)

def porthole(door_x, door_z, y_faces, r=0.15):
    """Round porthole (rim + frosted pane) on both faces of a door leaf in a wall along x."""
    for side, yy in y_faces:
        out = -1 if side == 'S' else 1
        cyl(f'Porthole_{side}_Glass', (door_x, yy + out * 0.002, door_z), r - 0.02, 0.004, M['frost'], 'CFG_Porthole', axis='Y', segs=48)
        bm = bmesh.new()
        bmesh.ops.create_circle(bm, cap_ends=False, segments=48, radius=r)
        ring = bm.verts[:]
        bmesh.ops.create_circle(bm, cap_ends=False, segments=48, radius=r - 0.022)
        inner = bm.verts[48:]
        for i in range(48): bm.faces.new((ring[i], ring[(i + 1) % 48], inner[(i + 1) % 48], inner[i]))
        ext = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces))
        bmesh.ops.translate(bm, vec=(0, 0, 0.012), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bmesh.ops.transform(bm, matrix=Matrix.Rotation(math.pi / 2, 4, 'X'), verts=bm.verts)
        bmesh.ops.translate(bm, vec=(door_x, yy + (0.012 if out > 0 else 0), door_z), verts=bm.verts)
        finish(bm, f'Porthole_{side}_Rim', M['bathfit'], 'CFG_Porthole', bevel=0.002)

def design_radiator_x(x_wall, y0, side, z0=0.12, z1=1.80, parent='CFG_Radiator_Design'):
    """Vertical flat-tube design radiator on a wall that runs along y (faces side = ±1 in x)."""
    xa, xb = sorted((x_wall + side * 0.005, x_wall + side * 0.035))
    for k in range(4):
        ya = y0 + k * 0.06
        box(f'RadD_Tube{k}', (xa, ya, z0), (xb, ya + 0.05, z1), M['rad'], parent, bevel=0.008)
    for z in (z0 + 0.08, z1 - 0.08):
        box(f'RadD_Bar{z}', (min(xa, xb) - side * 0.0, y0, z), (max(xa, xb) + 0.0, y0 + 0.23, z + 0.04), M['rad'], parent, bevel=0.004)


# ================================================================ ROOF, TERRACE, SKIRTING
def solar_panels(x0, y0, y1, z, cols, groups, parent_prefix='CFG_Solar'):
    """Rows of 1.72 × 1.13 m panels on low rails, columns running from x0 towards +x.
    cols: number of panel columns; groups: list of (CFG group, first column, last column)."""
    W, H, gap = 1.13, 1.72, 0.02
    rows = max(1, int((y1 - y0 + gap) // (H + gap)))
    ys = (y0 + y1) / 2 - rows * (H + gap) / 2 + gap / 2
    for g, c0, c1 in groups:
        for ci in range(c0, c1 + 1):
            xa = x0 + ci * (W + gap)
            for ri in range(rows):
                ya = ys + ri * (H + gap)
                box(f'Solar_{ci}_{ri}_Frame', (xa, ya, z + 0.04), (xa + W, ya + H, z + 0.075), M['solarframe'], g, bevel=0.004)
                box(f'Solar_{ci}_{ri}_Cells', (xa + 0.02, ya + 0.02, z + 0.075), (xa + W - 0.02, ya + H - 0.02, z + 0.078), M['solarcell'], g, bevel=0)
            for yy in (ys + 0.25, ys + rows * (H + gap) - 0.27):
                box(f'Solar_{ci}_Rail{yy:.2f}', (xa, yy, z), (xa + W, yy + 0.04, z + 0.04), M['solarframe'], g, bevel=0.003)

def _loft(name, sections, material, parent, P, cap_top=True):
    """Rounded-rectangle sections lofted into a closed body. sections: (z, cu, du, dv, r) with
    cu = centre offset towards the helmsman, du = depth, dv = width, r = corner radius."""
    bm = bmesh.new(); rings = []
    for z, cu, du, dv, r in sections:
        ring = []
        for qu, qv, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
            for k in range(7):
                a = math.radians(a0 + k * 15)
                ring.append(bm.verts.new(P(cu + qu * (du / 2 - r) + r * math.cos(a), qv * (dv / 2 - r) + r * math.sin(a), z)))
        rings.append(ring)
    n = len(rings[0])
    for r0, r1 in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((r0[i], r0[(i + 1) % n], r1[(i + 1) % n], r1[i]))
    bm.faces.new(list(reversed(rings[0])))
    if cap_top: bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finish(bm, name, material, parent)

def steering_console(x, y, z, facing, parent='CFG_Console'):
    """Helm pedestal as fitted by La Mare: tall moulded white column on a base plate, wheel on
    the front face (5 steel spokes, black rim, chrome hub), engine display panel and switches,
    service hatch below the wheel, camera monitor on a stalk on top and the throttle box on
    the right side. facing: +1 = the helmsman stands at +x looking towards -x (the bow)."""
    R = Matrix.Rotation(0 if facing > 0 else math.pi, 4, 'Z')
    def P(du, dv, dz): w = R @ Vector((du, dv, dz)); return (x + w.x, y + w.y, z + w.z)
    def V(du, dv, dz): return Vector(P(du, dv, dz))
    def B(name, a, b, mat, bevel=0.004):
        pa, pb = P(*a), P(*b)
        box(name, tuple(min(pa[i], pb[i]) for i in range(3)), tuple(max(pa[i], pb[i]) for i in range(3)), mat, parent, bevel=bevel)
    grey = mat('INT_Grey_Plastic', '#8c8f93', 0.6)
    # base plate and column: slim lower part, wider head (front face at u = 0.20)
    _loft('Console_Base', [(0.0, 0.0, 0.34, 0.30, 0.04), (0.025, 0.0, 0.34, 0.30, 0.04)], M['console'], parent, P)
    _loft('Console_Body', [(0.025, 0.0, 0.26, 0.24, 0.05), (0.50, 0.0, 0.27, 0.26, 0.05), (0.60, 0.02, 0.34, 0.40, 0.06),
                           (0.97, 0.02, 0.36, 0.42, 0.06), (1.00, 0.02, 0.33, 0.39, 0.05)], M['console'], parent, P)
    for k, dv in enumerate((-0.10, 0.10)):
        cyl(f'Console_Bolt{k}', P(0.15, dv, 0.027), 0.008, 0.006, M['steel'], parent, segs=12)
    # service hatch on the lower front face
    B('Console_Hatch', (0.130, -0.09, 0.14), (0.137, 0.09, 0.44), M['console'], 0.006)
    B('Console_HatchGrip', (0.137, -0.03, 0.39), (0.140, 0.03, 0.41), grey, 0.002)
    # engine display panel (upper left), switch and 12 V socket (upper right)
    B('Console_Display', (0.200, -0.17, 0.80), (0.208, -0.02, 0.91), grey, 0.008)
    B('Console_Switch', (0.200, 0.10, 0.80), (0.212, 0.13, 0.85), M['black'], 0.003)
    a, b = V(0.2, 0.12, 0.90), V(0.215, 0.12, 0.90); tube('Console_Socket', [a, b], 0.016, M['black'], parent)
    # wheel: hub on the face, axis tilted 25° up towards the helmsman
    t = math.radians(25)
    axis = (V(math.cos(t), 0, math.sin(t)) - V(0, 0, 0)).normalized()
    face = V(0.20, 0.0, 0.68); hub = face + axis * 0.10
    tube('Wheel_Boss', [face - axis * 0.005, face + axis * 0.035], 0.055, M['black'], parent)
    tube('Wheel_Hub', [face + axis * 0.035, hub + axis * 0.012], 0.042, M['steel'], parent)
    tube('Wheel_Cap', [hub + axis * 0.012, hub + axis * 0.016], 0.030, M['black'], parent)
    up = Vector((0, 0, 1)); u = axis.cross(up).normalized(); v = axis.cross(u).normalized()
    RIM = 0.19
    ring = [hub + (u * math.cos(q) + v * math.sin(q)) * RIM for q in [2 * math.pi * k / 64 for k in range(65)]]
    tube('Wheel_Rim', ring, 0.017, M['wheel'], parent, segs=16)
    for k in range(5):
        q = 2 * math.pi * k / 5 + math.pi / 2
        d = u * math.cos(q) + v * math.sin(q)
        tube(f'Wheel_Spoke{k}', [hub + d * 0.035, hub + d * 0.13], 0.006, M['steel'], parent)
        tube(f'Wheel_Grip{k}', [hub + d * 0.13, hub + d * (RIM - 0.012)], 0.010, M['wheel'], parent)
    # camera monitor on a stalk on top
    cyl('Monitor_Foot', P(0.05, 0.0, 1.005), 0.05, 0.01, M['black'], parent, segs=24)
    tube('Monitor_Stalk', [V(0.05, 0.0, 1.0), V(0.05, 0.0, 1.06)], 0.012, M['black'], parent)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(0.025, 0.25, 0.16), verts=bm.verts)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(-12), 3, 'Y'))
    bmesh.ops.transform(bm, matrix=R, verts=bm.verts); bmesh.ops.translate(bm, vec=P(0.05, 0.0, 1.14), verts=bm.verts)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.006, segments=2, affect='EDGES', clamp_overlap=True)
    finish(bm, 'Monitor_Body', M['black'], parent)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(0.002, 0.215, 0.115), verts=bm.verts)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(-12), 3, 'Y'))
    bmesh.ops.transform(bm, matrix=R, verts=bm.verts)
    bmesh.ops.translate(bm, vec=V(0.05, 0.0, 1.15) + (V(math.cos(math.radians(12)), 0, math.sin(math.radians(12))) - V(0, 0, 0)) * 0.0135, verts=bm.verts)
    finish(bm, 'Monitor_Screen', M['screen'], parent, smooth=False)
    # throttle box on the right side (helmsman's right = +v) with the lever and grip
    B('Throttle_Box', (0.04, 0.21, 0.62), (0.17, 0.30, 0.86), M['black'], 0.02)
    B('Throttle_Plate', (0.06, 0.205, 0.64), (0.15, 0.212, 0.84), grey, 0.004)
    tube('Throttle_Lever', [V(0.10, 0.27, 0.86), V(0.10, 0.27, 0.93), V(0.08, 0.30, 0.96)], 0.014, M['black'], parent)
    tube('Throttle_Grip', [V(0.08, 0.27, 0.96), V(0.08, 0.42, 0.96)], 0.022, M['black'], parent)
    tube('Throttle_Trim', [V(0.12, 0.30, 0.80), V(0.12, 0.31, 0.80)], 0.012, mat('INT_Red', '#c8321f', 0.5), parent)

def helm_positions(terrace, inside):
    """Steering console on the bow terrace (CFG_Console_Out) or inside next to the front doors
    (CFG_Console_In). Both sit under CFG_Console, so the package / console pack shows the
    console and the position choice picks where: visible only when both are on."""
    group('CFG_Console_Out', 'CFG_Console'); group('CFG_Console_In', 'CFG_Console')
    steering_console(*terrace, 0.0, +1, parent='CFG_Console_Out')
    steering_console(*inside, 0.0, +1, parent='CFG_Console_In')

def skirting_from_segments(json_path, bounds, mat_regex, h=0.06, t=0.012, parent='INT_Skirting', min_len=0.16, obj_regex=r'^420-K', cuts_path=None):
    """Skirting along every wall face found at floor level (segments from slice_plan.py at z ≈ 0.03).
    Each board straddles the face: half sits inside the wall, 6 mm shows in the room, so no
    need to know which side the room is on. bounds = (x0, x1, y0, y1) of the cabin interior.
    cuts_path: JSON list of plan rectangles [x0, x1, y0, y1] around windows and glass doors that
    reach the floor; skirting is cut away there. Pieces shorter than min_len (wall ends at door
    jambs, frame returns) are left out."""
    import json, re as _re
    rx = _re.compile(mat_regex)
    cuts = json.load(open(cuts_path)) if cuts_path else []
    x0, x1, y0, y1 = bounds; n = 0
    def pieces(A, Bv):
        # parts of A..B outside every cut rectangle (parameter intervals 0..1)
        keep = [(0.0, 1.0)]
        for cx0, cx1, cy0, cy1 in cuts:
            lo, hi = 0.0, 1.0
            for a0, d0, mn, mx in ((A.x, Bv.x - A.x, cx0, cx1), (A.y, Bv.y - A.y, cy0, cy1)):
                if abs(d0) < 1e-9:
                    if not (mn <= a0 <= mx): lo, hi = 1, 0
                else:
                    t0, t1 = sorted(((mn - a0) / d0, (mx - a0) / d0)); lo, hi = max(lo, t0), min(hi, t1)
            if lo >= hi: continue
            keep = [q for k0, k1 in keep for q in ((k0, min(k1, lo)), (max(k0, hi), k1)) if q[1] - q[0] > 1e-6]
        return [(A + (Bv - A) * k0, A + (Bv - A) * k1) for k0, k1 in keep]
    for a, b, mname, oname in json.load(open(json_path)):
        if not rx.search(mname) or not _re.search(obj_regex, oname): continue
        if not all(x0 <= p[0] <= x1 and y0 <= p[1] <= y1 for p in (a, b)): continue
        for A, Bv in pieces(Vector((a[0], a[1], 0)), Vector((b[0], b[1], 0))):
            L = (Bv - A).length
            if L < min_len: continue
            d = (Bv - A).normalized(); nrm = Vector((-d.y, d.x, 0))
            bm = bmesh.new()
            corners = [A - nrm * t / 2, Bv - nrm * t / 2, Bv + nrm * t / 2, A + nrm * t / 2]
            vs = [bm.verts.new((c.x, c.y, 0.0)) for c in corners]
            f = bm.faces.new(vs)
            ext = bmesh.ops.extrude_face_region(bm, geom=[f])
            bmesh.ops.translate(bm, vec=(0, 0, h), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            finish(bm, f'Skirt{n}', M['skirt'], parent, smooth=False); n += 1
    return n

# ---------------------------------------------------------------- wall-mounted split air conditioner
M['acbody'] = mat('INT_AC_Body', '#f3f3f1', 0.32)
M['acpanel'] = mat('INT_AC_Panel', '#fafaf8', 0.18)
M['acdisp'] = mat('INT_AC_Display', '#7fd6ff', 0.4, 0, emit='#59c8ff')

def ac_split(name, u0, u1, wall, axis, inward, z0, parent, depth=0.205, height=0.285):
    """Indoor unit of a split air conditioner (2.5 kW class), face-fixed high on a wall:
    rounded white body, gloss front panel with a shadow gap, intake grille on top, outlet
    with vertical vanes and an angled flap below, small display and logo plate."""
    P = (lambda u, v, z: (u, wall + inward * v, z)) if axis == 'X' else (lambda u, v, z: (wall + inward * v, u, z))
    D, H = depth, height
    def rr(pts):  # list of (v, z) relative to the unit, to absolute
        return [(v, z0 + z) for v, z in pts]
    # Body shell: flat back, rounded top front, bottom curving back to the outlet
    prof = [(0.006, 0.035), (0.006, H - 0.004)]
    prof += [(D - 0.05 + 0.045 * math.sin(math.radians(a)), H - 0.045 + 0.045 * math.cos(math.radians(a))) for a in range(0, 91, 15)]
    prof += [(D - 0.004, 0.11), (D - 0.012, 0.07), (D - 0.035, 0.045), (0.14, 0.028), (0.05, 0.012), (0.012, 0.018)]
    bm = bmesh.new(); _prism(bm, rr(prof), u0 + 0.004, u1 - 0.004, P)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, f'{name}_Body', M['acbody'], parent, bevel=0.004, segs=2)
    # Front panel: slightly bowed gloss slab, proud of the body with a dark gap line round it
    fp = [(D - 0.004, H - 0.05), (D + 0.004, H - 0.06), (D + 0.010, H * 0.6), (D + 0.010, 0.15), (D + 0.004, 0.115),
          (D - 0.002, 0.112), (D + 0.002, 0.15), (D + 0.002, H * 0.6), (D - 0.004, H - 0.058)]
    bm = bmesh.new(); _prism(bm, rr(fp), u0 + 0.012, u1 - 0.012, P)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, f'{name}_Panel', M['acpanel'], parent, bevel=0.002, segs=2)
    bm = bmesh.new(); _prism(bm, rr([(D - 0.006, 0.105), (D + 0.001, 0.105), (D + 0.001, 0.111), (D - 0.006, 0.111)]), u0 + 0.014, u1 - 0.014, P)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, f'{name}_Gap', M['rubber'], parent, smooth=False)
    # Intake grille on top: thin dark slots across the width
    for k in range(9):
        v = 0.03 + k * 0.016
        bm = bmesh.new(); _prism(bm, rr([(v, H - 0.0035), (v + 0.008, H - 0.0035), (v + 0.008, H + 0.0006), (v, H + 0.0006)]), u0 + 0.05, u1 - 0.05, P)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, f'{name}_Grille{k}', M['rubber'], parent, smooth=False)
    # Outlet: dark throat under the panel, vertical vanes, and the louvre flap angled down
    bm = bmesh.new(); _prism(bm, rr([(0.06, 0.016), (D - 0.03, 0.040), (D - 0.03, 0.062), (0.06, 0.045)]), u0 + 0.05, u1 - 0.05, P)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, f'{name}_Outlet', M['drain'], parent, smooth=False)
    n = int((u1 - u0 - 0.12) / 0.035)
    for k in range(n + 1):
        u = u0 + 0.06 + k * (u1 - u0 - 0.12) / n
        bm = bmesh.new(); _prism(bm, rr([(0.09, 0.024), (D - 0.045, 0.040), (D - 0.045, 0.052), (0.09, 0.040)]), u - 0.0012, u + 0.0012, P)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, f'{name}_Vane{k}', M['acbody'], parent, smooth=False)
    # Louvre flap: a gently curved blade hinged at the front lip, opened 30° down
    piv = (D - 0.016, 0.046); L = 0.095; ang = math.radians(-150)
    top = [(L * t, 0.010 * math.sin(math.pi * t)) for t in (i / 8 for i in range(9))]
    blade = top + [(x, y - 0.005) for x, y in reversed(top)]
    ca, sa = math.cos(ang), math.sin(ang)
    fl = [(piv[0] + x * ca - y * sa, piv[1] + x * sa + y * ca) for x, y in blade]
    bm = bmesh.new(); _prism(bm, rr(fl), u0 + 0.045, u1 - 0.045, P)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, f'{name}_Flap', M['acpanel'], parent, smooth=True)
    # Display window (temperature digits) and power LED at the right, logo plate at the left
    um = u1 - 0.11
    bm = bmesh.new(); _prism(bm, rr([(D + 0.0105, 0.135), (D + 0.012, 0.135), (D + 0.012, 0.160), (D + 0.0105, 0.160)]), um - 0.032, um + 0.032, P)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, f'{name}_Screen', M['screen'], parent, smooth=False)
    for k, du in enumerate((-0.012, -0.004, 0.006, 0.014)):
        bm = bmesh.new(); _prism(bm, rr([(D + 0.0122, 0.140), (D + 0.0128, 0.140), (D + 0.0128, 0.155), (D + 0.0122, 0.155)]), um + du - 0.003, um + du + 0.003, P)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, f'{name}_Digit{k}', M['acdisp'], parent, smooth=False)
    bm = bmesh.new(); _prism(bm, rr([(D + 0.0105, 0.124), (D + 0.0125, 0.124), (D + 0.0125, 0.128), (D + 0.0105, 0.128)]), um + 0.024, um + 0.030, P)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, f'{name}_PowerLED', M['acdisp'], parent, smooth=False)
    bm = bmesh.new(); _prism(bm, rr([(D + 0.0102, 0.212), (D + 0.0118, 0.212), (D + 0.0118, 0.222), (D + 0.0102, 0.222)]), u0 + 0.06, u0 + 0.14, P)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, f'{name}_Logo', M['steel'], parent, smooth=False)
    # Mounting plate edge visible behind (a thin dark line where it meets the wall)
    bm = bmesh.new(); _prism(bm, rr([(0.0, 0.03), (0.007, 0.03), (0.007, H - 0.01), (0.0, H - 0.01)]), u0 + 0.02, u1 - 0.02, P)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, f'{name}_Plate', M['rubber'], parent, smooth=False)
