"""Bake ambient occlusion for a model and its parts into their UV2 atlases (Cycles).

Run with Blender's Python (bpy module or `blender -b -P`):
  python bake_ao.py -- out_dir file1.gltf.json:name1 file2.gltf.json:name2 ...
Each file must already have TEXCOORD_1 from add_uv2.py. All files are loaded into one
scene, so parts shadow each other (furniture on walls, walls on furniture). Writes
out_dir/<name>_ao.jpg per file, laid out in that file's UV2 atlas.
"""
import bpy, sys, os, json, re, tempfile, shutil
argv = sys.argv[sys.argv.index('--') + 1:]
out_dir, items = argv[0], [a.rsplit(':', 1) for a in argv[1:]]
SAMPLES = int(os.environ.get('AO_SAMPLES', '64'))
DISTANCE = float(os.environ.get('AO_DISTANCE', '1.2'))      # metres an occluder still counts
GLASS = re.compile(r'szk(ł|l)o|glass|frosted|INT_LED|INT_Screen', re.I)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = False
if not sc.world: sc.world = bpy.data.worlds.new('World')
sc.world.light_settings.distance = DISTANCE

groups = []
tmp = tempfile.mkdtemp()
for path, name in items:
    # the importer wants a .gltf name; images resolve next to the original file
    src = os.path.abspath(path); dst = os.path.join(os.path.dirname(src), f'.__bake_{name}.gltf')
    shutil.copy(src, dst)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=dst)
    os.remove(dst)
    objs = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
    w, h = json.load(open(src)).get('extras', {}).get('uv2Atlas', {'width': 2048, 'height': 2048}).values()
    groups.append((name, objs, int(w), int(h)))

# Glass and light sources must not occlude: remove those faces from the bake scene
for _, objs, _, _ in groups:
    for o in objs:
        me = o.data
        bad = {i for i, m in enumerate(me.materials) if m and GLASS.search(m.name)}
        if not bad: continue
        import bmesh
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in bad], context='FACES')
        bm.to_mesh(me); bm.free()

for name, objs, w, h in groups:
    img = bpy.data.images.new(f'{name}_ao', w, h, alpha=False, float_buffer=False)
    img.generated_color = (1, 1, 1, 1)
    mats = set()
    for o in objs:
        uvs = o.data.uv_layers
        if len(uvs) < 2: continue
        uvs.active = uvs[1]                       # bake into TEXCOORD_1
        for m in o.data.materials:
            if not m or m in mats: continue
            mats.add(m); m.use_nodes = True
            n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; n.name = '__ao'
            for other in m.node_tree.nodes: other.select = False
            n.select = True; m.node_tree.nodes.active = n
    targets = [o for o in objs if len(o.data.uv_layers) >= 2 and len(o.data.polygons)]
    bpy.ops.object.select_all(action='DESELECT')
    for o in targets: o.select_set(True)
    bpy.context.view_layer.objects.active = targets[0]
    print(f'[bake] {name}: {len(targets)} objects, {w}x{h}, {SAMPLES} samples, distance {DISTANCE} m', flush=True)
    bpy.ops.object.bake(type='AO', margin=6, margin_type='EXTEND', use_clear=True)
    path = os.path.join(out_dir, f'{name}_ao.png')
    img.filepath_raw = path; img.file_format = 'PNG'; img.save()
    # the next group's materials must not write into this image
    for m in mats:
        nd = m.node_tree.nodes.get('__ao')
        if nd: m.node_tree.nodes.remove(nd)
    print('[bake] saved', path, flush=True)
