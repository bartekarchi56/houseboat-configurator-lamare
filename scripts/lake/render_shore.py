"""Far shore for the live lake (src/engine/lake.js): a forest all round, rendered in Blender
(Cycles) on a clear background as a 360° band, cut into four rows of one image.

  python render_shore.py out_dir [samples] [width]     (bpy module or blender -b -P)
Writes band.png (width x BAND, elevation LAT0..LAT1); make_assets.py packs it.
"""
import bpy, sys, os, math, random
from mathutils import Vector, noise
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = argv[0]; SAMPLES = int(argv[1]) if len(argv) > 1 else 32; WIDTH = int(argv[2]) if len(argv) > 2 else 16384
LAT0, LAT1 = -0.25, 3.75            # degrees; also in lake.js
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = False; sc.cycles.max_bounces = 2; sc.render.film_transparent = True
sc.view_settings.view_transform = 'Standard'
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sun_dir = Vector((12, -8, 18)).normalized()                      # the sun of the configurator
az = math.atan2(sun_dir.y, sun_dir.x); el = math.asin(sun_dir.z) * 0.62
S = Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)))
l = bpy.data.lights.new('Sun', 'SUN'); l.energy = 4.2; l.color = (1, 0.93, 0.82); l.angle = 0.02
lo = bpy.data.objects.new('Sun', l); lo.rotation_euler = S.to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(lo)
w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.50, 0.64, 0.85, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.9

def mat(name, col, var=0.35):
    """Leaves with a little colour of their own per tree, fading into the haze with distance"""
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; n.nodes.clear()
    info = n.nodes.new('ShaderNodeObjectInfo'); hsv = n.nodes.new('ShaderNodeHueSaturation'); hsv.inputs['Color'].default_value = (*col, 1)
    mr = n.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = 1 - var; mr.inputs['To Max'].default_value = 1 + var
    mh = n.nodes.new('ShaderNodeMapRange'); mh.inputs['To Min'].default_value = 0.475; mh.inputs['To Max'].default_value = 0.515
    n.links.new(info.outputs['Random'], mr.inputs['Value']); n.links.new(mr.outputs[0], hsv.inputs['Value'])
    n.links.new(info.outputs['Random'], mh.inputs['Value']); n.links.new(mh.outputs[0], hsv.inputs['Hue'])
    d = n.nodes.new('ShaderNodeBsdfDiffuse'); n.links.new(hsv.outputs[0], d.inputs['Color'])
    cd = n.nodes.new('ShaderNodeCameraData'); hz = n.nodes.new('ShaderNodeMapRange')
    hz.inputs['From Min'].default_value = 250; hz.inputs['From Max'].default_value = 2300; hz.inputs['To Max'].default_value = 0.75
    n.links.new(cd.outputs['View Distance'], hz.inputs['Value'])
    e = n.nodes.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (0.52, 0.64, 0.76, 1)
    mx = n.nodes.new('ShaderNodeMixShader'); o = n.nodes.new('ShaderNodeOutputMaterial')
    n.links.new(hz.outputs[0], mx.inputs[0]); n.links.new(d.outputs[0], mx.inputs[1]); n.links.new(e.outputs[0], mx.inputs[2]); n.links.new(mx.outputs[0], o.inputs[0])
    return m
PINE = mat('Pine', (0.030, 0.060, 0.026)); LEAF = mat('Leaf', (0.075, 0.125, 0.032)); GRASS = mat('Grass', (0.13, 0.17, 0.06), 0); REED = mat('Reed', (0.24, 0.23, 0.10))

rnd = random.Random(11)
def mesh(name, v, f, m):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.materials.append(m); me.update(); return me
def spruce(k):
    """Leaf tufts hung in whorls: a ragged cone, not a smooth one"""
    v, f = [], []; H = 1.0
    for i in range(420):
        t = rnd.random() ** 0.75; z = 0.10 + 0.9 * t; r = (0.17 + 0.03 * k) * (1 - t) ** 0.85 * rnd.uniform(0.35, 1.1)
        a = rnd.uniform(0, 6.283); s = 0.035 * (1.25 - t); p = Vector((r * math.cos(a), r * math.sin(a), z))
        out = Vector((math.cos(a), math.sin(a), -0.55)).normalized() * s * 1.7; side = Vector((-math.sin(a), math.cos(a), 0)) * s
        b = len(v); v += [p - side, p + side, p + out, p + Vector((0, 0, s * 0.9))]; f += [(b, b + 1, b + 2), (b, b + 2, b + 3), (b + 1, b + 3, b + 2)]
    return mesh(f'spruce{k}', v, f, PINE)
def broad(k):
    """Leaf clusters on a few round crowns"""
    v, f = [], []; crowns = [(rnd.uniform(-.16, .16), rnd.uniform(-.16, .16), rnd.uniform(.45, .8), rnd.uniform(.16, .27)) for _ in range(6)]
    for i in range(700):
        cx, cy, cz, cr = rnd.choice(crowns); d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
        p = Vector((cx, cy, cz)) + d * cr * rnd.uniform(0.75, 1.05); s = rnd.uniform(.02, .045)
        t = d.cross(Vector((rnd.random(), rnd.random(), rnd.random()))).normalized() * s; u = d.cross(t).normalized() * s
        b = len(v); v += [p - t, p + u, p + t, p - u]; f.append((b, b + 1, b + 2, b + 3))
    return mesh(f'broad{k}', v, f, LEAF)
spr = [spruce(k) for k in range(5)]; brd = [broad(k) for k in range(5)]
reed = mesh('reed', [q for i in range(60) for x in [rnd.uniform(-1, 1)] for q in ((x - .03, rnd.uniform(-.4, .4), 0), (x + .03, 0, 0), (x + rnd.uniform(-.12, .12), 0, rnd.uniform(.5, 1)))], [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(60)], REED)

ph = [rnd.uniform(0, 6.28) for _ in range(8)]
shore = lambda a: 760 + 230 * math.sin(2 * a + ph[0]) + 120 * math.sin(3 * a + ph[1]) + 45 * math.sin(7 * a + ph[2]) + 14 * math.sin(23 * a + ph[3])
def ground(a, back):
    hill = 22 * max(0, math.sin(2 * a + ph[4])) + 14 * max(0, math.sin(5 * a + ph[5])) + 5
    t = min(1, back / 420); return 0.3 + hill * t * t * (3 - 2 * t)
N, M = 1440, 14; v, f = [], []
for i in range(N):
    a = 2 * math.pi * i / N
    for j in range(M):
        b = 0 if j == 0 else 4 * 1.55 ** j; r = shore(a) + b; v.append((r * math.cos(a), r * math.sin(a), ground(a, b) if j else -0.5))
for i in range(N):
    for j in range(M - 1): f.append((i * M + j, ((i + 1) % N) * M + j, ((i + 1) % N) * M + j + 1, i * M + j + 1))
g = bpy.data.objects.new('Ground', mesh('Ground', v, f, GRASS)); sc.collection.objects.link(g)
def put(me, a, back, h, wide=1.0):
    o = bpy.data.objects.new('t', me); r = shore(a) + back; o.location = (r * math.cos(a), r * math.sin(a), ground(a, back) - 0.3)
    o.scale = (h * wide, h * wide, h); o.rotation_euler = (0, 0, rnd.uniform(0, 6.28)); sc.collection.objects.link(o)
count = 0
for i in range(26000):
    a = rnd.uniform(0, 2 * math.pi); back = 6 + 420 * rnd.random() ** 1.7
    mask = noise.noise(Vector((math.cos(a) * 6, math.sin(a) * 6, back / 260)))      # clearings and groves
    if mask < -0.18 - 0.0003 * back: continue
    kind = noise.noise(Vector((math.cos(a) * 9 + 50, math.sin(a) * 9, back / 200))) + rnd.uniform(-.35, .35)
    if kind > 0.02: put(rnd.choice(brd), a, back, rnd.uniform(9, 19), rnd.uniform(.9, 1.25))
    else: put(rnd.choice(spr), a, back, rnd.uniform(12, 25), rnd.uniform(.85, 1.2))
    count += 1
for i in range(9000):
    a = rnd.uniform(0, 2 * math.pi)
    if noise.noise(Vector((math.cos(a) * 14, math.sin(a) * 14, 3))) < 0.02: continue
    put(reed, a, rnd.uniform(-9, 3), rnd.uniform(1.4, 2.6), 1.6)
print('trees', count, flush=True)
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); sc.collection.objects.link(cam); sc.camera = cam
c = cam.data; c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; c.clip_end = 6000
c.latitude_min = math.radians(LAT0); c.latitude_max = math.radians(LAT1); c.longitude_min = -math.pi; c.longitude_max = math.pi
cam.location = (0, 0, 2.6); cam.rotation_euler = (math.pi / 2, 0, 0)      # image centre = viewer -Z, right = +X
sc.render.resolution_x = WIDTH; sc.render.resolution_y = round(WIDTH / 360 * (LAT1 - LAT0)); sc.render.resolution_percentage = 100
sc.render.filepath = os.path.join(OUT, 'band.png'); bpy.ops.render.render(write_still=True); print('done', flush=True)
