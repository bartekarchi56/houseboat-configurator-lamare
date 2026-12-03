"""Modern 10 ProLine: interior furniture and details, built as separate named objects.

Run:  bvenv/bin/python build_m10_interior.py -- <out.gltf>
Coordinates are the Archicad/Blender model frame (metres, floor z = 0, ceiling z = 2.41).
Every configurable surface uses a MAT_* material, every optional object sits under a CFG_*
empty, so the configurator can recolour and show/hide them by name.
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from interior_lib import *

OUT = sys.argv[-1]
HERE = os.path.dirname(os.path.abspath(__file__))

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

# Dining: round table + two upholstered chairs (near the south window). Two layouts:
# A (helm on the terrace): chairs west and east of the table, next to the bow glass;
# B (helm inside by the front doors): table moved aside, chairs north and east of it.
DINING = {'A': (Vector((86.02, 15.50)), [('W', (85.43, 15.50), -90), ('E', (86.61, 15.50), 90)]),
          'B': (Vector((86.62, 15.50)), [('N', (86.62, 16.10), 180), ('E', (87.21, 15.50), 90)])}
for tag, (dt, chairs) in DINING.items():
    G = f'CFG_Dining_{tag}'
    cyl(f'Dining{tag}_Top', (dt.x, dt.y, 0.735), 0.40, 0.03, M['tabletop'], G, segs=72, bevel=0.006)
    cyl(f'Dining{tag}_Column', (dt.x, dt.y, 0.37), 0.035, 0.70, M['black'], G, segs=24)
    cyl(f'Dining{tag}_Foot', (dt.x, dt.y, 0.012), 0.22, 0.024, M['black'], G, segs=48, r2=0.20, bevel=0.004)
    for side, c, ang in chairs:
        chair(f'Chair{tag}_{side}', c, math.radians(ang), G)

# Wall radiator (Thermeco style) on the north wall next to the sofa
radiator_y('Radiator_Living', 87.03, 87.25, 18.01, 0.15, 0.95, -1, 'CFG_Radiator_Std')
# Decorative radiator (catalogue: anthracite / black / white): tall, vertical flat tubes
for k in range(4):
    xa = 87.02 + k * 0.06
    box(f'RadD_Tube{k}', (xa, 17.905, 0.12), (xa + 0.05, 17.935, 1.80), M['rad'], 'CFG_Radiator_Design', bevel=0.008)
for z in (0.2, 1.72): box(f'RadD_Bar{z}', (87.02, 17.94, z), (87.25, 17.96, z + 0.04), M['rad'], 'CFG_Radiator_Design', bevel=0.004)
tube('RadD_Valve', [(87.05, 17.92, 0.12), (87.05, 17.92, 0.03)], 0.009, M['steel'], 'CFG_Radiator_Design')

# Ceiling downlights
for i, (x, y) in enumerate(((85.7, 15.4), (85.7, 17.4), (86.6, 15.4), (86.6, 17.4))): downlight(f'Light_Living{i}', x, y, 'INT_Lights')

# ================================================================ KITCHEN
K = 'INT_Kitchen'
FRONT_Y = 15.461            # base fronts face north at this y
UP_Y = 15.247               # wall cabinets
mods = [(87.546, 87.907), (87.907, 88.507), (88.507, 89.107)]
# Hob variants, oven, kitchen wall panel around the window and all handle models (shared kit)
kitchen_kit(mods=mods, front_y=FRONT_Y, up_y=UP_Y, up_z0=1.50, hob=(88.81, 15.17), hob_z=0.915, oven_mod=2,
            wall=(87.546, 89.107, 14.866, 0.915, 1.50, (87.654, 88.854, 0.90, 1.35)))
# Tall fridge-freezer at the bow end of the kitchen (catalogue upgrade; standard = under-counter, hidden)
fx0, fx1, fy0, fy1 = 86.96, 87.53, 14.88, 15.50
FT = 'CFG_Fridge_Tall'
box('Fridge_Body', (fx0, fy0, 0.0), (fx1, fy1 - .02, 1.86), M['white'], FT, bevel=0.012)
box('Fridge_DoorLow', (fx0 + .004, fy1 - .025, 0.03), (fx1 - .004, fy1, 1.11), M['white'], FT, bevel=0.006)
box('Fridge_DoorUp', (fx0 + .004, fy1 - .025, 1.125), (fx1 - .004, fy1, 1.85), M['white'], FT, bevel=0.006)
tube('Fridge_HandleUp', [(fx1 - .05, fy1, 1.18), (fx1 - .05, fy1 + .03, 1.18), (fx1 - .05, fy1 + .03, 1.42), (fx1 - .05, fy1, 1.42)], 0.007, M['steel'], FT)
tube('Fridge_HandleLow', [(fx1 - .05, fy1, 0.80), (fx1 - .05, fy1 + .03, 0.80), (fx1 - .05, fy1 + .03, 1.04), (fx1 - .05, fy1, 1.04)], 0.007, M['steel'], FT)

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
def bar_lamps_at(tag, lx, ly):
    """The four catalogue bar lamps over dining layout `tag`; each sits under its lamp's CFG group."""
    L = lambda nm: group(f'CFG_Din{tag}_{nm}', f'CFG_Lamp_{nm}').name
    def cord(name, z, parent): tube(name, [(lx, ly, CEIL), (lx, ly, z)], 0.003, M['black'], parent); cyl(name + '_Rose', (lx, ly, CEIL - 0.01), 0.04, 0.02, M['lampA'], parent, segs=24)
    g = L('Solin'); cord(f'{tag}Solin_Cord', 1.62, g)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=20, radius=0.17)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.02], context='VERTS')
    bmesh.ops.translate(bm, vec=(lx, ly, 1.45), verts=bm.verts)
    o = finish(bm, f'{tag}Solin_Shade', M['black'], g); sol = o.modifiers.new('s', 'SOLIDIFY'); sol.thickness = 0.004
    cyl(f'{tag}Solin_Inner', (lx, ly, 1.448), 0.165, 0.004, M['gold'], g, segs=40)
    cyl(f'{tag}Solin_Bulb', (lx, ly, 1.47), 0.03, 0.03, M['led'], g, segs=20)
    g = L('Markslojd'); cord(f'{tag}Mark_Cord', 1.70, g)
    cyl(f'{tag}Mark_Shade', (lx, ly, 1.58), 0.11, 0.24, M['lampA'], g, segs=40, r2=0.03)
    cyl(f'{tag}Mark_Bulb', (lx, ly, 1.47), 0.06, 0.01, M['led'], g, segs=24)
    for nm, mm in (('SpotsBlack', M['black']), ('SpotsWhite', M['white'])):
        g = L(nm)
        box(f'{tag}{nm}_Rail', (lx - 0.45, ly - 0.015, CEIL - 0.03), (lx + 0.45, ly + 0.015, CEIL - 0.002), mm, g, bevel=0.004)
        for k in (-0.3, 0.0, 0.3):
            tube(f'{tag}{nm}_Arm{k}', [(lx + k, ly, CEIL - 0.03), (lx + k, ly, CEIL - 0.08)], 0.008, mm, g)
            cyl(f'{tag}{nm}_Head{k}', (lx + k, ly, CEIL - 0.13), 0.035, 0.11, mm, g, segs=24)
            cyl(f'{tag}{nm}_LED{k}', (lx + k, ly, CEIL - 0.186), 0.028, 0.003, M['led'], g, segs=20)
for tag, (dt, _) in DINING.items():
    bar_lamps_at(tag, dt.x, dt.y)

# Vector Premium Model E doors: three horizontal grooves on both faces of the bathroom door
for side, yy in (('S', 16.546), ('N', 16.694)):
    for z in (0.52, 1.02, 1.86):
        box(f'DoorGroove_{side}{z}', (87.52, yy - 0.002, z), (88.09, yy + 0.002, z + 0.006), M['rubber'], 'INT_Doors')

# Sockets and switches (anthracite or white)
plate('Switch_Bath', 88.30, 16.569, 1.05, '-y')          # outside the bathroom door
plate('Socket_Sofa', 87.268, 16.75, 0.30, '-x', 2)       # living side of the bathroom wall
plate('Socket_Kitchen', 88.98, 14.872, 1.10, '+y', 2)    # on the kitchen wall panel
plate('Switch_Bunk', 89.75, 16.279, 1.05, '+y')
plate('Socket_Bunk', 91.10, 16.279, 0.30, '+y')
plate('Switch_Stern', 89.95, 16.179, 1.05, '-y')
plate('Switch_Living', 87.268, 16.70, 1.05, '-x', 2)

# Skirting boards (6 cm) along every plastered wall face at floor level
print('skirting pieces', skirting_from_segments(os.path.join(HERE, 'data', 'm10_walls_z003.json'), (85.05, 91.70, 14.80, 18.06), r'^(Tynk|Beton)'))

# ================================================================ ROOF AND TERRACE
# Solar panels on the bow half of the roof (the roof terrace is on the stern half):
# A = 4 panels (packages ≥1600 W), B = +2 (≥2400 W), C = +2 (≥3200 W), X = 2 extra panels option
solar_panels(85.08, 14.66, 18.23, 2.51, 4, [('CFG_Solar_A', 0, 1), ('CFG_Solar_B', 2, 2), ('CFG_Solar_C', 3, 3)])
solar_panels(85.08, 14.66, 18.23, 2.51, 5, [('CFG_Solar_X', 4, 4)])
# Steering console on the stern terrace, north corner (outboard in the middle, stairs south)
helm_positions((83.75, 15.25), (85.40, 15.18))   # bow terrace, south side / inside the front doors, south corner

export(OUT)
