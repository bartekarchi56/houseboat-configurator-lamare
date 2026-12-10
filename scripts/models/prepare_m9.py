"""Modern 9 ProLine: the Archicad FBX (MODERN_9.2.fbx) as the configurator's main model.

Does what scripts/prepare_model.py did for the other models (that script stayed on the
original computer): the Archicad layers stay as nodes, the materials the configurator
recolours get their MAT_ names, and the roof terrace (stairs + roof railings) becomes the
optional node CFG_Roof_Terrace.

  Okładzina elewacyjna - ciemna            -> MAT_Cabin_Cladding   (siding)
  440-K Słupy, 450-K Belki (frame paint)   -> MAT_Frame            (posts and beams)
  450-K Belki, Żeliwo below the deck       -> MAT_Hull_Paint       (old float boxes, stripped later)
  Podłoga deski - 03                       -> MAT_Deck             (terraces)
  Dach Dachówka bitumiczna zielona         -> MAT_Ceiling          (cabin ceiling)
  Farba - Jasna szarość on the roof        -> MAT_Roof_Terrace     (inside the roof railings)
                                              MAT_Roof_Cover       (rest of the roof)
  260-A Balustrady paint / stainless       -> MAT_Railing / MAT_Railing.001
  250-A Schody + railings above the roof   -> CFG_Roof_Terrace (RoofStairs, RoofRails)
  420-K Ściany, white cut panel outside    -> CFG_Panel_White (design element, both sides)
  320-W Umeblowanie, steel letters on it   -> CFG_Panel_White (PanelLetters)
  grass wall boxes on the same runs        -> CFG_Panel_Grass (south: kitchen + bedroom windows left open)

Run:  bvenv/bin/python prepare_m9.py -- MODERN_9.2.fbx out.gltf
then: python3 tools/pack_gltf.py out.gltf models modern-proline-9   (and the fixes, see README)
"""
import bpy, bmesh, sys

FBX, OUT = sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=FBX)
obj = {o.name: o for o in bpy.data.objects}

def copy_mat(src, name):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials[src].copy(); m.name = name
    return m

MAT = {
    'MAT_Frame': copy_mat('Metal - Żeliwo', 'MAT_Frame'),
    'MAT_Hull_Paint': copy_mat('Metal - Żeliwo', 'MAT_Hull_Paint'),
    'MAT_Railing': copy_mat('Farba - Ciemnoszary', 'MAT_Railing'),
    'MAT_Railing.001': copy_mat('Metal - Stal nierdzewna', 'MAT_Railing.001'),
    'MAT_Cabin_Cladding': copy_mat('Okładzina elewacyjna - ciemna', 'MAT_Cabin_Cladding'),
    'MAT_Deck': copy_mat('Podłoga deski - 03', 'MAT_Deck'),
    'MAT_Ceiling': copy_mat('Dach Dachówka bitumiczna zielona', 'MAT_Ceiling'),
    'MAT_Roof_Terrace': copy_mat('Farba - Jasna szarość', 'MAT_Roof_Terrace'),
    'MAT_Roof_Cover': copy_mat('Farba - Jasna szarość', 'MAT_Roof_Cover'),
}

def slot(o, m):
    for i, s in enumerate(o.material_slots):
        if s.material == m: return i
    o.data.materials.append(m); return len(o.material_slots) - 1

def remap(oname, rule):
    """rule(material name, world centre, face) -> new MAT_ name or None"""
    o = obj[oname]; mw = o.matrix_world; n = 0
    names = [s.material.name for s in o.material_slots]
    for p in o.data.polygons:
        to = rule(names[p.material_index], mw @ p.center, p)
        if to: p.material_index = slot(o, MAT[to]); n += 1
    print(f'{oname}: {n} faces remapped')

ROOF_BOW = 162.62                                  # bow end of the Archicad roof terrace railings
XC = 165.25                                        # the roof terrace covers only the stern half: its bow railing moves here
ROOF_RAILS = (XC, 168.08, 14.60, 17.99)            # roof terrace railing rectangle (CAD x0, x1, y0, y1)
# split the roof membrane at XC, so the terrace floor finish stops at the moved railing
st = obj['460-K Stropy']; bm = bmesh.new(); bm.from_mesh(st.data); bm.transform(st.matrix_world)
names_st = [m.name for m in st.data.materials]
roof_faces = [f for f in bm.faces if names_st[f.material_index] == 'Farba - Jasna szarość' and f.calc_center_median().z > 2.3]
geom = list({v for f in roof_faces for v in f.verts}) + list({e for f in roof_faces for e in f.edges}) + roof_faces
bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(XC, 0, 0), plane_no=(1, 0, 0))
bm.transform(st.matrix_world.inverted()); bm.to_mesh(st.data); bm.free()
remap('440-K Słupy', lambda m, c, p: 'MAT_Frame')
remap('450-K Belki', lambda m, c, p: 'MAT_Frame' if m == 'Farba - Biel błyszcząca' else
      ('MAT_Hull_Paint' if c.z < -0.15 else 'MAT_Frame') if m == 'Metal - Żeliwo' else None)
# the long side walls are drawn in 'Farba - Antracyt' paint: they are the same siding, so the facade
# option must reach them too (outer faces at y 14.6 / 18.0, plus the window reveals)
remap('420-K Ściany', lambda m, c, p: 'MAT_Cabin_Cladding' if m.startswith('Okładzina elewacyjna') or m.startswith('Farba - Antracyt') else None)
def stropy(m, c, p):
    if m == 'Podłoga deski - 03': return 'MAT_Deck'
    if m.startswith('Dach Dachówka'): return 'MAT_Ceiling'
    if m == 'Farba - Jasna szarość' and c.z > 2.3:
        x0, x1, y0, y1 = ROOF_RAILS
        return 'MAT_Roof_Terrace' if x0 < c.x < x1 and y0 < c.y < y1 else 'MAT_Roof_Cover'
remap('460-K Stropy', stropy)
# the white ceiling slab edge stands 1 cm out of the long side walls, just under the roof beam: it takes the
# facade siding, so it reads as part of the wall in every frame / facade colour
remap('460-K Stropy', lambda m, c, p: 'MAT_Cabin_Cladding' if m == 'Farba - Biel tytanowa' and (c.y < 14.75 or c.y > 17.85) else None)
remap('260-A Balustrady', lambda m, c, p: 'MAT_Railing' if m == 'Farba - Ciemnoszary' else 'MAT_Railing.001' if m == 'Metal - Stal nierdzewna' else None)

# Roof terrace: the railing pieces above the roof go to their own object
rails = obj['260-A Balustrady']
bpy.ops.object.select_all(action='DESELECT')
bm = bmesh.new(); bm.from_mesh(rails.data)
mw = rails.matrix_world
up = set()
# connected pieces: a piece goes up when all its vertices are above the roof
bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
seen = set()
for f in bm.faces:
    if f.index in seen: continue
    stack, piece = [f], []
    seen.add(f.index)
    while stack:
        g = stack.pop(); piece.append(g)
        for v in g.verts:
            for h in v.link_faces:
                if h.index not in seen: seen.add(h.index); stack.append(h)
    if min((mw @ v.co).z for g in piece for v in g.verts) > 2.45: up.update(g.index for g in piece)
bm.free()
for v in rails.data.vertices: v.select = False
for e in rails.data.edges: e.select = False
for p in rails.data.polygons:
    p.select = p.index in up
    if p.select:
        for i in p.vertices: rails.data.vertices[i].select = True
bpy.context.scene.tool_settings.mesh_select_mode = (False, False, True)
bpy.context.view_layer.objects.active = rails; rails.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
roof_rails = next(o for o in bpy.context.selected_objects if o != rails)
roof_rails.name = roof_rails.data.name = 'RoofRails'
# Shrink the roof terrace to the stern half (x XC..168.08): the bow crossbar and its posts move to
# XC, the long side bars are shortened, the side posts on the bow half go
bm = bmesh.new(); bm.from_mesh(roof_rails.data); bm.transform(roof_rails.matrix_world)
for f in bm.faces: f.tag = False
dx = XC - ROOF_BOW - 0.05
drop = []
for f in bm.faces:
    if f.tag: continue
    stack, comp = [f], []; f.tag = True
    while stack:
        g = stack.pop(); comp.append(g)
        for v in g.verts:
            for h in v.link_faces:
                if not h.tag: h.tag = True; stack.append(h)
    vs = {v for g in comp for v in g.verts}
    x0, x1 = min(v.co.x for v in vs), max(v.co.x for v in vs)
    if x1 < ROOF_BOW + 0.2:                     # bow crossbars and their posts
        for v in vs: v.co.x += dx
    elif x1 - x0 > 1.0:                         # long side bars
        for v in vs:
            if v.co.x < XC: v.co.x += dx
    elif x1 < XC: drop += comp                  # side posts on the bow half
bmesh.ops.delete(bm, geom=list(set(drop)), context='FACES')
bm.transform(roof_rails.matrix_world.inverted()); bm.to_mesh(roof_rails.data); bm.free()
print('roof railing faces', len(up))

root = bpy.data.objects.new('CFG_Roof_Terrace', None); bpy.context.scene.collection.objects.link(root)
for o in (roof_rails, obj['250-A Schody Pochylnie']):
    mwo = o.matrix_world.copy(); o.parent = root; o.matrix_world = mwo
obj['250-A Schody Pochylnie'].name = 'RoofStairs'

# Design element: the white cut panel outside the side walls gets its own node, and a grass
# wall on the same runs is added for the other choice of the order sheet ("WHITE/GRASS").
walls = obj['420-K Ściany']; wmw = walls.matrix_world
wn = [s.material.name for s in walls.material_slots]
for p in walls.data.polygons:
    c = wmw @ p.center
    p.select = wn[p.material_index] == 'Farba - Biel błyszcząca' and (c.y < 14.70 or c.y > 17.90) and 163.9 < c.x < 168.1 and c.z > 0.03
for v in walls.data.vertices: v.select = False
for e in walls.data.edges: e.select = False
for p in walls.data.polygons:
    if p.select:
        for i in p.vertices: walls.data.vertices[i].select = True
bpy.context.scene.tool_settings.mesh_select_mode = (False, False, True)
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active = walls; walls.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
panel = next(o for o in bpy.context.selected_objects if o != walls)
panel.name = panel.data.name = 'DesignPanel'
proot = bpy.data.objects.new('CFG_Panel_White', None); bpy.context.scene.collection.objects.link(proot)
mwo = panel.matrix_world.copy(); panel.parent = proot; panel.matrix_world = mwo
# the steel "LA MARE" letters on the panels (in 320-W Umeblowanie) go with it
furn = obj['320-W Umeblowanie']; fmw = furn.matrix_world; fn = [s.material.name for s in furn.material_slots]
for v in furn.data.vertices: v.select = False
for e in furn.data.edges: e.select = False
for p in furn.data.polygons:
    c = fmw @ p.center
    p.select = fn[p.material_index] == 'Metal - Stal' and (c.y < 14.62 or c.y > 17.965) and c.z > 2.0
    if p.select:
        for i in p.vertices: furn.data.vertices[i].select = True
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active = furn; furn.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
letters = next(o for o in bpy.context.selected_objects if o != furn)
letters.name = letters.data.name = 'PanelLetters'
mwo = letters.matrix_world.copy(); letters.parent = proot; letters.matrix_world = mwo
# a forest-green plane between the ceiling and the roof (z 2.21-2.29) showed as a green line outside
bm = bmesh.new(); bm.from_mesh(walls.data)
gi = [i for i, n in enumerate(wn) if n == 'Farba - Zieleń lasu']
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in gi], context='FACES')
bm.to_mesh(walls.data); bm.free()

grass = bpy.data.materials.new('MAT_Grass_Panel'); grass.use_nodes = True
bsdf = grass.node_tree.nodes['Principled BSDF']; bsdf.inputs['Base Color'].default_value = (0.115, 0.27, 0.03, 1); bsdf.inputs['Roughness'].default_value = 1.0
Z0, Z1 = 0.04, 2.29
WIN_S = [(164.40, 165.55, 0.975, 1.375)]          # kitchen window (bedroom slot 167.52-167.90 is kept clear below)
runs = {'S': (14.555, 14.580, [(164.07, 164.40, Z0, Z1), (164.40, 165.55, Z0, 0.975), (164.40, 165.55, 1.375, Z1), (165.55, 167.51, Z0, Z1)]),
        'N': (18.005, 18.030, [(164.02, 167.98, Z0, Z1)])}
groot = bpy.data.objects.new('CFG_Panel_Grass', None); bpy.context.scene.collection.objects.link(groot)
for side, (y0, y1, boxes) in runs.items():
    bm = bmesh.new()
    for x0, x1, z0, z1 in boxes:
        r = bmesh.ops.create_cube(bm, size=1)
        for v in r['verts']:
            v.co.x = x0 if v.co.x < 0 else x1; v.co.y = y0 if v.co.y < 0 else y1; v.co.z = z0 if v.co.z < 0 else z1
    me = bpy.data.meshes.new(f'GrassWall_{side}'); bm.to_mesh(me); bm.free(); me.materials.append(grass)
    o = bpy.data.objects.new(f'GrassWall_{side}', me); bpy.context.scene.collection.objects.link(o); o.parent = groot

# UVs: 1 unit per metre, projected along each face's main axis (as in the Archicad glTF exports of
# the other models; the FBX had them scaled per texture, so catalogue textures came out 2-3× too big)
for o in bpy.context.scene.objects:
    if o.type != 'MESH': continue
    me = o.data
    if not me.uv_layers: me.uv_layers.new()
    lay = me.uv_layers.active.data; mw = o.matrix_world; r3 = mw.to_3x3()
    for p in me.polygons:
        n = r3 @ p.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            c = mw @ me.vertices[me.loops[li].vertex_index].co
            lay[li].uv = (c.y, c.z) if ax == 0 else (c.x, c.z) if ax == 1 else (c.x, c.y)

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLTF_SEPARATE', export_yup=True, export_apply=False,
                          export_extras=True, export_image_format='AUTO')
print('written', OUT)
