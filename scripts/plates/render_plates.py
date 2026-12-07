"""Water plates for the configuration PDF: a calm lake with sky and a distant tree line,
rendered in Blender (Cycles) from each exterior PDF camera. The page then draws the
visitor's own boat on top, with its reflection (src/engine/stage.js, snapshot plate).

Run (Blender 4.2+ or the bpy module):
  python render_plates.py -- jobs.json out_dir [--samples 48] [--width 3000] [--skip 1] [--only name]
jobs.json: [{ "name": "modern-proline-10/exterior", "pos": [x,y,z], "target": [x,y,z],
             "fovY": deg (whole plate), "aspect": 1.5, "waterY": 0.40 }]  (viewer coordinates, y up)
  A job with "pano": true is a 360° equirectangular view from "pos" (the interior shots'
  view through the windows); its width is --pano-width (default 6144).
Written by scripts/plates/plates.mjs, which also writes the plates.json the page reads.
"""
import bpy, sys, os, json, math, random
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
JOBS, OUT = argv[0], argv[1]
opt = {argv[i]: argv[i + 1] for i in range(2, len(argv) - 1, 2)}
SAMPLES = int(opt.get('--samples', 48))
WIDTH = int(opt.get('--width', 3000))
ONLY = opt.get('--only')

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.device = 'CPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 4
sc.view_settings.view_transform = 'AgX'
try: sc.view_settings.look = 'AgX - Medium High Contrast'
except Exception: pass
sc.view_settings.exposure = 0.0
sc.render.image_settings.file_format = 'JPEG'
sc.render.image_settings.quality = 92

# ---------------------------------------------------------------- sky
# The page's sun shines from (12, 18, 8) (viewer space, y up) → Blender (12, -8, 18)
sun = Vector((12, -8, 18)).normalized()
world = bpy.data.worlds.new('Lake'); sc.world = world
world.use_nodes = True
nt = world.node_tree; nt.nodes.clear()
sky = nt.nodes.new('ShaderNodeTexSky')
for t in ('NISHITA', 'MULTIPLE_SCATTERING', 'SINGLE_SCATTERING'):
    try: sky.sky_type = t; break
    except Exception: continue
sky.sun_elevation = math.asin(sun.z) * 0.62          # a lower, warmer sun than the page's light: nicer sky
sky.sun_rotation = math.atan2(sun.x, -sun.y)
for k, v in (('altitude', 30.0), ('air_density', 1.0), ('dust_density', 2.6), ('ozone_density', 1.0), ('sun_size', math.radians(0.6))):
    if hasattr(sky, k): setattr(sky, k, v)
bg = nt.nodes.new('ShaderNodeBackground'); bg.inputs['Strength'].default_value = 0.22
out = nt.nodes.new('ShaderNodeOutputWorld')
nt.links.new(sky.outputs['Color'], bg.inputs['Color']); nt.links.new(bg.outputs['Background'], out.inputs['Surface'])

# ---------------------------------------------------------------- materials
def node_mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree; n.nodes.clear(); return m, n

# Water: dark teal body under a glossy surface (Fresnel at IOR 1.333), two scales of ripples
wm, n = node_mat('Water')
tc = n.nodes.new('ShaderNodeTexCoord')
def noise(scale, detail, rough, distort=0.0, w=None):
    t = n.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale
    t.inputs['Detail'].default_value = detail; t.inputs['Roughness'].default_value = rough
    t.inputs['Distortion'].default_value = distort
    mp = n.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.0, 2.6 if w else 1.0, 1.0)
    if w: mp.inputs['Rotation'].default_value = (0, 0, w)
    n.links.new(tc.outputs['Object'], mp.inputs['Vector']); n.links.new(mp.outputs['Vector'], t.inputs['Vector'])
    return t
big = noise(0.35, 4, 0.55, 0.4, w=0.5)                  # long gentle swell, stretched across the wind
small = noise(2.2, 10, 0.62, 0.35, w=0.5)                # cat's-paw ripples
mix = n.nodes.new('ShaderNodeMath'); mix.operation = 'MULTIPLY_ADD'; mix.inputs[1].default_value = 0.55
n.links.new(small.outputs['Fac'], mix.inputs[0]); n.links.new(big.outputs['Fac'], mix.inputs[2])
bump = n.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.32; bump.inputs['Distance'].default_value = 0.05
n.links.new(mix.outputs['Value'], bump.inputs['Height'])
gl = n.nodes.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = 0.012
body = n.nodes.new('ShaderNodeBsdfDiffuse'); body.inputs['Color'].default_value = (0.0045, 0.0125, 0.0115, 1)
fr = n.nodes.new('ShaderNodeFresnel'); fr.inputs['IOR'].default_value = 1.333
ms = n.nodes.new('ShaderNodeMixShader'); o = n.nodes.new('ShaderNodeOutputMaterial')
for a, b in ((bump.outputs['Normal'], gl.inputs['Normal']), (bump.outputs['Normal'], body.inputs['Normal']), (bump.outputs['Normal'], fr.inputs['Normal']),
             (fr.outputs['Fac'], ms.inputs[0]), (body.outputs['BSDF'], ms.inputs[1]), (gl.outputs['BSDF'], ms.inputs[2]), (ms.outputs['Shader'], o.inputs['Surface'])):
    n.links.new(a, b)

# Distant forest: dark green, a little lighter at the top (lit crowns), seen through haze
fm, n = node_mat('Forest')
tc2 = n.nodes.new('ShaderNodeTexCoord'); sep = n.nodes.new('ShaderNodeSeparateXYZ')
ramp = n.nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].color = (0.020, 0.032, 0.022, 1); ramp.color_ramp.elements[1].color = (0.060, 0.085, 0.050, 1)
mp = n.nodes.new('ShaderNodeMapRange'); mp.inputs['From Min'].default_value = 0; mp.inputs['From Max'].default_value = 26
d = n.nodes.new('ShaderNodeBsdfDiffuse'); o = n.nodes.new('ShaderNodeOutputMaterial')
n.links.new(tc2.outputs['Object'], sep.inputs['Vector']); n.links.new(sep.outputs['Z'], mp.inputs['Value'])
n.links.new(mp.outputs['Result'], ramp.inputs['Fac']); n.links.new(ramp.outputs['Color'], d.inputs['Color']); n.links.new(d.outputs['BSDF'], o.inputs['Surface'])

def add_obj(name, verts, faces, m):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    ob = bpy.data.objects.new(name, me); ob.data.materials.append(m); sc.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth = True
    return ob

def build(water_z):
    for ob in list(sc.collection.objects):
        if ob.type == 'MESH': bpy.data.objects.remove(ob)
    S = 3000.0
    add_obj('Lake', [(-S, -S, water_z), (S, -S, water_z), (S, S, water_z), (-S, S, water_z)], [(0, 1, 2, 3)], wm)
    # Tree line round the lake, 700 to 1100 m away, its height varying like groups of trees
    rnd = random.Random(7); N = 5760; verts, faces = [], []
    ph = [rnd.uniform(0, 6.3) for _ in range(6)]
    for i in range(N):
        a = 2 * math.pi * i / N
        r = 850 + 220 * math.sin(a * 2 + ph[0]) + 80 * math.sin(a * 7 + ph[1])
        h = 13 + 4 * math.sin(a * 5 + ph[2]) + 2.5 * math.sin(a * 23 + ph[3])
        h += 2.6 * abs(math.sin(a * 340 + 0.9 * math.sin(a * 41))) + 1.9 * abs(math.sin(a * 523 + 1.3 * math.sin(a * 17))) + rnd.uniform(0, 1.4)   # crowns
        g = math.sin(a * 3 + ph[5]); h *= 1 - 0.7 * max(0.0, min(1.0, (g - 0.75) / 0.2))      # a few low shores, eased
        x, y = r * math.cos(a), r * math.sin(a)
        verts += [(x, y, water_z - 1), (x, y, water_z + h)]
    for i in range(N):
        j = (i + 1) % N
        faces.append((2 * i, 2 * j, 2 * j + 1, 2 * i + 1))
    add_obj('Forest', verts, faces, fm)

# Haze over the distance (volume scatter in a big low box would be slow): mist pass instead
sc.view_layers[0].use_pass_mist = True
sc.world.mist_settings.start = 120; sc.world.mist_settings.depth = 1400; sc.world.mist_settings.falloff = 'QUADRATIC'
sc.use_nodes = True
try:
    ct = sc.node_tree
except AttributeError:
    ct = None
if ct is not None:
    ct.nodes.clear()
    rl = ct.nodes.new('CompositorNodeRLayers'); comp = ct.nodes.new('CompositorNodeComposite')
    haze = ct.nodes.new('CompositorNodeMixRGB'); haze.blend_type = 'MIX'
    haze.inputs[2].default_value = (0.62, 0.70, 0.78, 1)
    k = ct.nodes.new('CompositorNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = 0.55
    ct.links.new(rl.outputs['Mist'], k.inputs[0]); ct.links.new(k.outputs[0], haze.inputs[0])
    ct.links.new(rl.outputs['Image'], haze.inputs[1]); ct.links.new(haze.outputs[0], comp.inputs['Image'])

cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.clip_end = 6000; cam.data.sensor_fit = 'VERTICAL'

V = lambda p: Vector((p[0], -p[2], p[1]))                 # viewer (y up) → Blender (z up)
jobs = json.load(open(JOBS))
built = None
for j in jobs:
    if ONLY and ONLY not in j['name']: continue
    if built != j['waterY']: build(j['waterY']); built = j['waterY']
    p, t = V(j['pos']), V(j['target'])
    cam.location = p
    if j.get('pano'):
        # 360° view for the interior shots: image centre = viewer -Z, right = +X, top = up
        cam.data.type = 'PANO'; cam.data.panorama_type = 'EQUIRECTANGULAR'
        cam.rotation_euler = (math.pi / 2, 0, 0)
        w = int(opt.get('--pano-width', 6144))
        sc.render.resolution_x = w; sc.render.resolution_y = w // 2
    else:
        cam.data.type = 'PERSP'
        cam.rotation_euler = (t - p).to_track_quat('-Z', 'Y').to_euler()
        cam.data.angle_y = math.radians(j['fovY'])
        sc.render.resolution_x = WIDTH; sc.render.resolution_y = round(WIDTH / j['aspect'])
    sc.render.resolution_percentage = 100
    path = os.path.join(OUT, j['name'] + '.jpg'); os.makedirs(os.path.dirname(path), exist_ok=True)
    if opt.get('--skip') and os.path.exists(path): print('plate (kept)', path, flush=True); continue
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('plate', path, flush=True)
