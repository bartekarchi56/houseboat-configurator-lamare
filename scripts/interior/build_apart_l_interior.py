"""Apart L: the rooms of the order-form plan (sheet "Apart L 1.1b"): living room with a 165 cm kitchen, bedroom,
bathroom, technical room. Same own frame as scripts/models/build_apart_l.py (bow at low x, y to starboard, floor 0).
plan(px, py) turns a point of the plan picture (1 px = 1 cm) into it.

Run:  bvenv/bin/python build_apart_l_interior.py -- <M11 pieces.json> <unpacked modern-proline-11.gltf.json> <out.gltf>
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from interior_lib import *
import interior_lib as L
import layout_lib as LL
from layout_lib import *
from bath_lib import frame, vanity_stand, slim_mixer
PIECE_FILE, MODEL, OUT = sys.argv[-3:]; load_pieces(PIECE_FILE)
CEILING = 2.18; L.set_ceiling(CEILING - .010); LL.TOP = CEILING - .005
plan = lambda px, py: (round(6.43 - px / 100, 3), round((py - 248.5) / 100, 3)); V = Vector
W, E, S, N = -2.845, 4.13, -1.85, 1.85          # inside faces: front glass, stern wall, port, starboard
GX = -0.26                                      # from here to the bow the sides are glass
BX, CY, TX, HX = 1.53, .805, 3.05, .74          # walls: bedroom, along the boat, technical room, bathroom (centre lines)
PORTS = ((1.735, N), (3.645, N)); PZ, PR = 1.45, .30
WINDOWS += [(V(((GX + W) / 2, y)), GX - W + .06) for y in (S, N)] + [(V((W, 0)), 3.8), (V((E, .25)), .72)]
def rect(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]

# floor, ceiling, inner walls with the three doors
box('Floor', (-2.905, -1.93, -.02), (4.14, 1.93, 0.0), mat('MAT_Floor', '#ece2d6', .6), 'INT_Floor', bevel=0)
box('Ceil', (W - .005, S - .002, CEILING - .010), (E + .002, N + .002, CEILING - .001), mat('MAT_Ceiling', '#f4f4f2', .6), 'INT_Floor', bevel=0)
partition('BedW', (BX, S), (BX, CY - .05), door=.32 - S)
partition('LongA', (E, CY), (2.30, CY), door=E - 3.745, flip=True); partition('LongB', (2.30, CY), (HX - .05, CY), door=2.30 - 1.105, flip=True)
partition('TechW', (TX, CY + .05), (TX, N)); partition('BathW', (HX, CY + .05), (HX, N))

# ---------------------------------------------------------------- living room
P = 'INT_Sofa'; x0, x1, y0, y1 = -2.42, -.30, 1.0, 1.84; F = M['sofa']      # 3 seats, back to the starboard glass
box('Sofa_Base', (x0 + .02, y0 + .04, .06), (x1 - .02, y1, .40), F, P, bevel=.02, segs=3)
for k, a in enumerate((x0, x1 - .16)): box(f'Sofa_Arm{k}', (a, y0 + .02, .06), (a + .16, y1, .62), F, P, bevel=.04, segs=4)
box('Sofa_Back', (x0 + .14, y1 - .22, .38), (x1 - .14, y1 - .02, .84), F, P, bevel=.05, segs=4); w = (x1 - x0 - .32) / 2
for i in range(2):
    a = x0 + .16 + i * w
    box(f'Sofa_Seat{i}', (a + .005, y0 + .02, .40), (a + w - .005, y1 - .2, .50), F, P, bevel=.035, segs=4); box(f'Sofa_Cush{i}', (a + .01, y1 - .36, .48), (a + w - .01, y1 - .2, .80), F, P, bevel=.05, segs=4)
for x in (x0 + .08, x1 - .08):
    for y in (y0 + .1, y1 - .08): cyl(f'Sofa_Foot{x:.2f}{y:.2f}', (x, y, .03), .018, .06, M['black'], P, segs=16)
coffee_table((-1.36, .47))
T = (-1.10, -1.10)                              # table 120 x 86 with four chairs
rounded_rect_slab('Table', *T, .72, .86, 1.20, .03, .05, M['tabletop'], 'CFG_Dining')
for sx in (-1, 1):
    for sy in (-1, 1): tube(f'TableLeg{sx}{sy}', [(T[0] + sx * .30, T[1] + sy * .46, .72), (T[0] + sx * .37, T[1] + sy * .54, 0)], .018, M['black'], 'CFG_Dining')
for k, (sx, dy) in enumerate(((1, -.29), (1, .29), (-1, -.29), (-1, .29))): chair(f'Chair{k}', (T[0] + sx * .62, T[1] + dy), sx * math.pi / 2, 'CFG_Dining')
old = snapshot(); bar_lamps(*T); move(built_since(old), turn(90, T, T))
sideboard('Sideboard', .29, HX - .05, 1.055, 1.815, n=2, parent='CFG_Sideboard')
tv_wall('', (HX - .05, 1.37), (0, 1), (-1, 0), z=1.02); L.ac_split('AC_Living', .92, 1.70, HX - .05, 'Y', -1, 1.868, 'CFG_AC_Living')
kitchen_run('K', [.60, .45, .60], turn(90, (0, LL.KY), (BX - .05, S + .005)), sink=2, hob=0, oven=0, micro=1, socket=.82)
oil_heater('Living', (-.235, N), (1, 0), (0, -1)); oil_heater('Bed', (1.72, CY - .05), (1, 0), (0, -1))

# ---------------------------------------------------------------- bathroom, technical room
Q = frame(wall_y=N, along=1.085, out=-1); piece('basin', 'INT_Bathroom', turn(0, (87.754, 18.863), (1.085, N - .008), (.60 / .69, .86, 1)))
vanity_stand(Q, .36, .56, .865, 'INT_Bathroom', name='Wash'); slim_mixer('Wash_Tap', Q, .045, 0, 1.0, reach=.15, parent='INT_Bathroom', h=.19)
piece('shower', 'INT_Bathroom', turn(0, (89.645, 18.86), (TX - .058, N - .008), (.90 / .905, (N - CY - .066) / 1.18, 1)))
old = snapshot(); tile_room('Tiles', rect(HX + .05, CY + .05, TX - .05, N))
for o in built_since(old):                      # the round window stays open
    zs = [o.matrix_world @ V(c) for c in o.bound_box]
    if min(c.y for c in zs) > N - .05 and min(c.z for c in zs) < 1: 
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=72, radius1=PR + .01, radius2=PR + .01, depth=.3)
        bmesh.ops.transform(bm, matrix=Matrix.Translation((PORTS[0][0], N, PZ)) @ Matrix.Rotation(math.pi / 2, 4, 'X'), verts=bm.verts); carve(o, [bm]); print('window in', o.name)

# ---------------------------------------------------------------- bedroom
piece('bed', 'INT_Bedroom', turn(0, (88.19, 15.555), (BX + .07, -.965), (1, 1.60 / 1.47, 1)), tag='1')
for t, y in (('A', -1.60), ('B', -.33)): night_light(t, (BX + .05, y), (1, 0))
radiator_y('Radiator_Bed', 2.52, 3.08, CY - .05, .15, .75, -1, 'INT_Bedroom')

# ---------------------------------------------------------------- curtains, blinds, electrics, skirting, steering console
window_curtains('Curtain_Bow', -1.82, 1.82, W, 'Y', +1, 'CFG_Curtains_Bow', out=.10, stack=.34)
for s, tag in ((-1, 'P'), (1, 'S')):
    window_curtains(f'Curtain_{tag}', GX - .03, W + .19, s * 1.85, 'X', -s, 'CFG_Curtains_Side', out=.10, stack=.26)
    w = (GX + 2.895) / 3
    for i in range(3): plisse(f'Plisse_{tag}{i}', -2.895 + i * w + .03, -2.895 + (i + 1) * w - .03, s * 1.89, 'X', -s, 1.30, 2.06, 'CFG_Plisse')
    venetian(f'Venetian_{tag}', W + .06, GX - .02, s * 1.875, 'X', -s, CEILING - .02, 1.15, 'CFG_Venetian')
plisse('Plisse_Stern', -.02, .52, 4.165, 'Y', -1, 1.05, 1.90, 'CFG_Plisse')
for i, (x, y) in enumerate([(-2.1, -.95), (-2.1, .95), (-.35, -.95), (-.35, .95), (1.10, .33), (1.10, 1.35), (2.45, 1.35), (2.2, -.95), (3.4, -.95), (3.0, .30), (3.6, 1.35)]): downlight(f'Light{i}', x, y, 'INT_Lights')
b = .052; c = CY - b
for it in [('Socket_BedStern', E - .002, -1.745, .30, '-x', 2), ('Socket_Tech', E - .002, 1.085, 1.05, '-x', 1), ('Socket_Living', .42, S + .002, .30, '+y', 2), ('Socket_Sofa', .05, N - .002, .85, '-y', 2),
           ('Socket_Bath', .86, N - .010, 1.20, '-y', 1), ('Socket_Night', BX + b, -.10, .62, '+x', 1),
           ('Switch_Living', -.18, S + .002, 1.05, '+y'), ('Switch_Bath', HX - b, CY + .015, 1.05, '-x'), ('Switch_Bed', 2.20, c, 1.05, '-y'), ('Switch_Tech', 3.26, c, 1.05, '-y'), ('Switch_Stern', E - .002, .672, 1.05, '-x')]: plate(*it)
skirt_room('SkL', [(W, S), (BX - .05, S), (BX - .05, CY - .05), (HX - .05, CY - .05), (HX - .05, N), (W, N)], [((BX - .05, S + .83), 1.68), ((BX - .35, S), .64)])
skirt_room('SkB', rect(BX + .05, S, E, CY - .05)); skirt_room('SkT', rect(TX + .05, CY + .05, E, N))
helm_positions((-4.42, -1.12), (-2.48, -1.25))
L.export(OUT); finish_file(OUT, MODEL)
