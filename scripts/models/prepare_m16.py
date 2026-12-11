"""Modern 16 ProLine: the Archicad FBX (MODERN_ProLine_16.fbx) as the configurator's main model.

Same steps as prepare_m9.py. Modern 16 is drawn like Modern 15 (same CAD origin, 4.85 m beam) with
a 12 m house: open living room under six skylights, kitchen on the partition wall at x 158.26 with
an island, bathroom and utility room at the stern, stairs from the stern deck through a hatch to
the roof terrace.

  420-K Ściany: Malt Oak / Okładzina (outer faces)  -> MAT_Cabin_Cladding  (facade option)
  440-K Słupy, 450-K Belki: Farba - Antracyt         -> MAT_Frame
  450-K Belki: Czerń krucza below the deck           -> MAT_Hull_Paint      (float boxes, stripped later)
  460-K Stropy: Płytki / Podłoga deski on the decks  -> MAT_Deck
                Dach Dachówka (under the roof)       -> MAT_Ceiling
                roof membrane (Linoleum, deski)      -> MAT_Roof_Terrace inside the rails / MAT_Roof_Cover
  020-M Kształty: Antracyt bars above the decks      -> 'Metal - Perforowany (slats)' (roof_sheet.py)
                  the other Antracyt                 -> MAT_Frame
  260-A Balustrady: Ciemnoszary / stainless          -> MAT_Railing / MAT_Railing.001
  250-A Schody + stair and roof rails                -> CFG_Roof_Terrace (RoofStairs, StairRails, RoofRails)
  roof hatch plate                                   -> CFG_Roof_Closed (RoofPatch), shown without a roof terrace
  OB-60 / PURA outboard parts                        -> CFG_Drive_Outboard
  the six CAD solar collectors on the roof are removed (solar panels are an option)

Run:  bvenv/bin/python prepare_m16.py -- MODERN_ProLine_16.fbx out.gltf   (scripts/models/build_m16.sh)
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
    'MAT_Frame': copy_mat('Farba - Antracyt', 'MAT_Frame'),
    'MAT_Hull_Paint': copy_mat('Farba - Czerń krucza', 'MAT_Hull_Paint'),
    'MAT_Railing': copy_mat('Farba - Ciemnoszary', 'MAT_Railing'),
    'MAT_Railing.001': copy_mat('Metal - Stal nierdzewna', 'MAT_Railing.001'),
    'MAT_Cabin_Cladding': copy_mat('Okładzina elewacyjna - ciemna', 'MAT_Cabin_Cladding'),
    'MAT_Deck': copy_mat('Podłoga deski - 03', 'MAT_Deck'),
    'MAT_Ceiling': copy_mat('Dach Dachówka bitumiczna zielona', 'MAT_Ceiling'),
    'MAT_Roof_Terrace': copy_mat('Linoleum - Szare', 'MAT_Roof_Terrace'),
    'MAT_Roof_Cover': copy_mat('Linoleum - Szare', 'MAT_Roof_Cover'),
    'SLATS': copy_mat('Farba - Antracyt', 'Metal - Perforowany (slats)'),
}

def slot(o, m):
    for i, s in enumerate(o.material_slots):
        if s.material == m: return i
    o.data.materials.append(m); return len(o.material_slots) - 1

def remap(oname, rule):
    """rule(material name, world centre, face) -> new MAT key or None (o_mw: the layer's world matrix)"""
    global o_mw
    o = obj[oname]; mw = o_mw = o.matrix_world; n = 0
    names = [s.material.name for s in o.material_slots]
    for p in o.data.polygons:
        to = rule(names[p.material_index], mw @ p.center, p)
        if to: p.material_index = slot(o, MAT[to]); n += 1
    print(f'{oname}: {n} faces remapped')

HOUSE = (148.2, 160.46, 14.63, 19.89)               # outer faces of the cabin walls
ROOF_RAILS = (154.50, 160.40, 14.45, 20.02)         # roof terrace railing rectangle (CAD x0, x1, y0, y1)
HATCH = (159.56, 160.21, 18.20, 18.80)              # roof hatch above the stairs

# The six solar collectors on the roof above the living room (320-W Umeblowanie, x 148.4-153.4):
# solar panels are an option (CFG_Solar_* in the interior file), as on Modern 15
furn = obj['320-W Umeblowanie']; bm = bmesh.new(); bm.from_mesh(furn.data); fmw = furn.matrix_world
gone = [f for f in bm.faces if (fmw @ f.calc_center_median()).z > 2.44 and (fmw @ f.calc_center_median()).x < 153.5]
bmesh.ops.delete(bm, geom=gone, context='FACES'); bm.to_mesh(furn.data); bm.free()
print('solar collectors: faces removed', len(gone))

# The simple CAD float boxes (Czerń krucza below z -0.15) and the grey plates hanging between
# them (Ciemnoszary, white slivers in the floats on Modern 15) are deleted here, not only made
# degenerate: their vertices would still set the ground height (stage ground: true)
bel = obj['450-K Belki']; bm = bmesh.new(); bm.from_mesh(bel.data); bmw = bel.matrix_world
mats = [s.material.name if s.material else '' for s in bel.material_slots]
gone = [f for f in bm.faces if mats[f.material_index] in ('Farba - Czerń krucza', 'Farba - Ciemnoszary') and all((bmw @ v.co).z < -0.15 for v in f.verts)]
bmesh.ops.delete(bm, geom=gone, context='FACES'); bm.to_mesh(bel.data); bm.free()
print('old float boxes: faces removed', len(gone))

remap('440-K Słupy', lambda m, c, p: 'MAT_Frame')
remap('450-K Belki', lambda m, c, p: 'MAT_Frame' if m == 'Farba - Antracyt' else
      'MAT_Hull_Paint' if m == 'Farba - Czerń krucza' else None)
remap('420-K Ściany', lambda m, c, p: 'MAT_Cabin_Cladding' if m == 'Malt Oak' or m.startswith('Okładzina elewacyjna') else None)
def stropy(m, c, p):
    if c.z > 2.3:
        if m.startswith('Dach Dachówka'): return 'MAT_Ceiling'
        if m in ('Linoleum - Szare', 'Podłoga deski - 03') and (o_mw.to_3x3() @ p.normal).z > 0.5 and c.z > 2.43:
            x0, x1, y0, y1 = ROOF_RAILS
            return 'MAT_Roof_Terrace' if x0 < c.x < x1 and y0 < c.y < y1 else 'MAT_Roof_Cover'
        return None
    if c.z > -0.25 and (m.startswith('Płytki') or m == 'Podłoga deski - 03'): return 'MAT_Deck'
remap('460-K Stropy', stropy)
remap('260-A Balustrady', lambda m, c, p: 'MAT_Railing' if m == 'Farba - Ciemnoszary' else 'MAT_Railing.001' if m == 'Metal - Stal nierdzewna' else None)
# roof slats over the bow and stern terraces: bars above 2.3 m outside the house
remap('020-M Kształty', lambda m, c, p: ('SLATS' if c.z > 2.3 and not (HOUSE[0] < c.x < HOUSE[1]) else 'MAT_Frame') if m == 'Farba - Antracyt' else None)

def split(oname, pick, newname):
    """Move the faces pick(material, world centre) == True of an object to a new object."""
    o = obj[oname]; mw = o.matrix_world; names = [s.material.name for s in o.material_slots]
    me = o.data
    for v in me.vertices: v.select = False
    for e in me.edges: e.select = False
    n = 0
    for p in me.polygons:
        p.select = pick(names[p.material_index], mw @ p.center)
        if p.select:
            n += 1
            for i in p.vertices: me.vertices[i].select = True
    if not n: raise SystemExit(f'{newname}: nothing picked')
    bpy.context.scene.tool_settings.mesh_select_mode = (False, False, True)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    new = next(x for x in bpy.context.selected_objects if x != o)
    new.name = new.data.name = newname
    print(newname, n, 'faces')
    return new

def group(name, children):
    root = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(root)
    for o in children:
        mwo = o.matrix_world.copy(); o.parent = root; o.matrix_world = mwo
    return root

# Roof terrace: rails above the roof, the stair rails beside the stairs, and the stairs
roof_rails = split('260-A Balustrady', lambda m, c: c.z > 2.45, 'RoofRails')
stair_rails = split('260-A Balustrady', lambda m, c: m == 'MAT_Railing' and 159.4 < c.x < 161.2 and 17.4 < c.y < 19.0 and c.z > 0.2, 'StairRails')
stairs = obj['250-A Schody Pochylnie']; stairs.name = 'RoofStairs'
group('CFG_Roof_Terrace', [roof_rails, stair_rails, stairs])

# Without a roof terrace the hatch is closed with a roof plate (membrane on top, ceiling below)
bm = bmesh.new()
x0, x1, y0, y1 = HATCH
r = bmesh.ops.create_cube(bm, size=1)
for v in r['verts']:
    v.co.x = x0 if v.co.x < 0 else x1; v.co.y = y0 if v.co.y < 0 else y1; v.co.z = 2.41 if v.co.z < 0 else 2.51
me = bpy.data.meshes.new('RoofPatch'); me.materials.append(MAT['MAT_Roof_Cover']); me.materials.append(MAT['MAT_Ceiling'])
bm.normal_update()
for f in bm.faces: f.material_index = 1 if f.normal.z < -0.5 else 0
bm.to_mesh(me); bm.free()
patch = bpy.data.objects.new('RoofPatch', me); bpy.context.scene.collection.objects.link(patch)
group('CFG_Roof_Closed', [patch])

# Outboard: the CAD engine parts (two OB-60 on the stern bracket) as the drive option
group('CFG_Drive_Outboard', [o for n, o in obj.items() if n.startswith('OB-60') or n.startswith('PURA')])

# UVs: 1 unit per metre, projected along each face's main axis (as prepare_m9.py)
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
