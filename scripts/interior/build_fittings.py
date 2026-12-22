"""Fittings used by every ProLine model and floor plan, in one small file (models/fittings.gltf.json):
toilets, wall and design radiator, bathroom towel radiators, porthole, sliding door, tall fridge, microwave.
Each part stands with its back on the wall plane, centred, on the floor (z = 0) and faces -y here, which is
+z in the configurator. config/fittings.js says where each boat has them; src/engine/fittings.js puts them there.
usage: python build_fittings.py -- out.gltf   then   python3 pack_gltf.py out.gltf ../../models fittings"""
import sys, math
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import interior_lib as L
from interior_lib import M, box, cyl, tube, radiator_y, export
from bath_lib import frame, toilet_wall_hung, toilet_electric, toilet_cinderella
out = sys.argv[sys.argv.index('--') + 1]
P = frame(wall_y=0, along=0, out=-1)
M['ceramic'] = M['ceramic']

toilet_wall_hung(P, 'FIT_WC_Wall', prewall_w=.42)
toilet_electric(P, 'FIT_WC_Electric')
toilet_cinderella(P, 'FIT_WC_Cinderella')

radiator_y('Rad', -.13, .13, 0, .15, .95, -1, 'FIT_Radiator_Std')
D = 'FIT_Radiator_Design'
for k in range(4): box(f'RadD{k}', (-.115 + k * .06, -.045, .12), (-.065 + k * .06, -.01, 1.80), M['rad'], D, bevel=.008)
for z in (.2, 1.72): box(f'RadB{z}', (-.115, -.03, z), (.115, -.004, z + .04), M['rad'], D, bevel=.004)

def ladder(name, w, z0, z1, rungs, flat):
    m, y = M['black'], -.065
    for s in (-1, 1):
        box(f'{name}_Post{s}', (s * w / 2 - .016, y - .016, z0), (s * w / 2 + .016, y + .016, z1), m, name, bevel=.004)
        for z in (z0 + .10, z1 - .10): cyl(f'{name}_Fix{s}{z}', (s * w / 2, y / 2, z), .011, abs(y), m, name, axis='Y', segs=20)
    a = w / 2 - .01
    for k, z in enumerate(rungs):       # bars bow gently into the room
        pts = [(-a + 2 * a * i / 10, y - .028 * (1 - (2 * i / 10 - 1) ** 2), z) for i in range(11)]
        if flat:
            bm = L.bmesh.new(); ring = [[bm.verts.new((x, y1 + d, z1)) for d, z1 in ((-.007, z - .015), (.007, z - .015), (.007, z + .015), (-.007, z + .015))] for x, y1, _ in pts]
            for a0, b0 in zip(ring, ring[1:]):
                for q in range(4): bm.faces.new((a0[q], b0[q], b0[(q + 1) % 4], a0[(q + 1) % 4]))
            bm.normal_update(); L.finish(bm, f'{name}_R{k}', m, name)
        else: tube(f'{name}_R{k}', pts, .0105, m, name, segs=14)
E = 'FIT_Towel_Electric'
ladder(E, .50, .95, 1.75, [1.0 + i * .14 for i in range(6)], True)
box('TE_Therm', (.225, -.09, .85), (.275, -.04, .94), M['black'], E, bevel=.008)     # thermostat with the plug-in lead
cyl('TE_Lamp', (.25, -.0915, .90), .006, .003, M['led'], E, axis='Y', segs=16)
tube('TE_Lead', [(.25, -.065, .85), (.25, -.06, .72), (.25, -.03, .62), (.25, -.006, .60)], .004, M['black'], E)
box('TE_Socket', (.21, -.012, .55), (.29, 0, .63), M['socket'], E, bevel=.003)
W = 'FIT_Towel_Water'
ladder(W, .40, .90, 1.80, [.95 + i * .042 for i in range(5)] + [1.23 + i * .042 for i in range(6)] + [1.55 + i * .042 for i in range(6)], False)
for s in (-1, 1): tube(f'TW_Pipe{s}', [(s * .20, -.065, .90), (s * .20, -.065, .84), (s * .20, -.004, .84)], .009, M['steel'], W)

# porthole on both faces of a door leaf; origin = middle of the wall, on the floor
F = 'FIT_Porthole'
for s in (-1, 1):
    y = s * .051
    cyl(f'PH_Glass{s}', (0, y + s * .003, 1.45), .13, .004, M['frost'], F, axis='Y', segs=48)
    L.lathe(f'PH_Rim{s}', (0, 0, 0), [(.128, 0), (.150, 0), (.150, .008), (.145, .012), (.133, .012), (.128, .008), (.128, 0)], M['bathfit'], F, segs=64)
    o = L.scene.objects[f'PH_Rim{s}']; from mathutils import Matrix
    o.data.transform(Matrix.Translation((0, y, 1.45)) @ Matrix.Rotation(math.pi / 2 * (1 if s < 0 else -1), 4, 'X'))
    for k in range(8): a = math.pi / 4 * k; cyl(f'PH_Bolt{s}{k}', (.139 * math.cos(a), y + s * .013, 1.45 + .139 * math.sin(a)), .0045, .003, M['steel'], F, axis='Y', segs=12)

# sliding door: leaf in front of the wall (wall middle at y 0, 10 cm wall), rail separate (1 m long, stretched per door)
S = 'FIT_Slide_Leaf'; leaf = L.mat('INT_Door_Leaf', '#f1f0ec', .45)
box('SL_Leaf', (-.375, -.115, .012), (.375, -.075, 2.13), leaf, S, bevel=.003)
for z in (.45, .87, 1.29, 1.71): box(f'SL_Groove{z}', (-.375, -.1156, z - .002), (.375, -.1149, z + .002), M['drain'], S, bevel=0)
box('SL_Pull', (.295, -.1175, .94), (.325, -.113, 1.12), M['steel'], S, bevel=.001)
box('SL_PullIn', (.301, -.118, .95), (.319, -.1172, 1.11), M['drain'], S, bevel=0)
box('SR_Pelmet', (-.5, -.135, 2.13), (.5, -.05, 2.235), leaf, 'FIT_Slide_Rail', bevel=.003)

# tall fridge-freezer 56 x 60 cm, 1.86 m
T = 'FIT_Fridge_Tall'; w = .28
box('F_Body', (-w, -.57, .02), (w, 0, 1.86), M['white'], T, bevel=.010)
box('F_Plinth', (-w + .01, -.55, 0), (w - .01, -.02, .03), M['black'], T, bevel=0)
box('F_Low', (-w + .003, -.60, .06), (w - .003, -.572, .70), M['white'], T, bevel=.006)
box('F_Up', (-w + .003, -.60, .712), (w - .003, -.572, 1.853), M['white'], T, bevel=.006)
for z0, z1 in ((.42, .66), (.76, 1.06)): tube(f'F_Handle{z0}', [(-w + .045, -.60, z0), (-w + .045, -.632, z0), (-w + .045, -.632, z1), (-w + .045, -.60, z1)], .007, M['steel'], T)
box('F_Display', (-.05, -.6012, 1.70), (.05, -.5995, 1.725), M['screen'], T, bevel=0)

# free-standing microwave 45 x 33 x 26 cm; origin at the worktop level
U = 'FIT_Microwave'
box('MW_Body', (-.225, -.32, .012), (.225, -.01, .262), M['black'], U, bevel=.006)
box('MW_Door', (-.222, -.335, .016), (.105, -.318, .258), M['black'], U, bevel=.004)
box('MW_Glass', (-.195, -.3365, .05), (.075, -.334, .225), M['screen'], U, bevel=.002)
box('MW_Panel', (.110, -.335, .016), (.222, -.318, .258), M['black'], U, bevel=.004)
box('MW_Clock', (.125, -.3362, .205), (.207, -.3345, .235), M['screen'], U, bevel=0)
box('MW_Digits', (.145, -.3368, .213), (.187, -.3360, .227), L.mat('INT_AC_Display', '#9fe0ff', .4, 0, emit='#9fe0ff'), U, bevel=0)
cyl('MW_Dial', (.166, -.343, .135), .024, .018, M['steel'], U, axis='Y', segs=40, bevel=.002)
box('MW_Open', (.130, -.338, .035), (.202, -.334, .068), M['steel'], U, bevel=.002)
box('MW_Handle', (.083, -.345, .04), (.093, -.333, .235), M['steel'], U, bevel=.003)
for x in (-.18, .18):
    for y in (-.28, -.05): cyl(f'MW_Foot{x}{y}', (x, y, .006), .013, .012, M['rubber'], U, segs=16)
# split air conditioner (80 cm) and a 50 inch TV; origins at their lower edge
L.ac_split('AC', -.385, .385, 0, 'X', -1, 0, 'FIT_AC')
box('TV_Panel', (-.555, -.030, 0), (.555, -.005, .64), M['black'], 'FIT_TV', bevel=.004)
box('TV_Screen', (-.547, -.0312, .008), (.547, -.0298, .632), M['screen'], 'FIT_TV', bevel=0)
export(out)
