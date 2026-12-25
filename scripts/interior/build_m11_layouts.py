"""Modern 11 ProLine: the three floor plans of the order form (order-formular-2026.xlsx, sheet
"Modern 11 ProLine") as switchable parts.

  CFG_Layout_1    plan 1: one bedroom, wardrobe room
  CFG_Layout_2    plan 2: two bedrooms
  CFG_Layout_3    plan 3: one bedroom, sauna and bathtub (the Archicad house, completed)
  CFG_Layout_12   what plans 1 and 2 share: kitchen 165 cm, sofa corner, south wall, bathroom pieces
  CFG_Layout_13   north wall with the small window (plans 1 and 3)

Coordinates are read from the plan pictures (108 px = 1 m) and squared to the CAD walls.
Run:  bvenv/bin/python build_m11_layouts.py -- <pieces.json> <shared model.gltf.json> <out.gltf>
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from interior_lib import *
import interior_lib as L
from layout_lib import *
from bath_lib import frame, vanity_stand, slim_mixer
PIECE_FILE, MODEL, OUT = sys.argv[-3:]
load_pieces(PIECE_FILE)
HERE = os.path.dirname(os.path.abspath(__file__))
W, E, S, N = 84.37, 91.62, 14.8625, 18.8625            # inside faces of the house
OS, ON, OE = 14.6125, 19.1125, 91.87                    # outside faces

def sockets(items):
    for it in items: plate(*it)

# ================================================================ plans 1 and 2 together
# south wall: strip window over the worktop, bedroom window 1.2 m; stern wall closed beside the door
KW, BW = (86.50, 87.70, 1.02, 1.46), (89.70, 90.91, 0.0, 2.10)
outer_wall('South12', 'X', OS, S, 86.0, E, [KW, BW])
outer_wall('Stern12', 'Y', OE, E, 15.40, 16.78, [])
grass_panel('X', OS, 1, [(85.97, KW[0], 0.04, 2.29), (KW[0], KW[1], 0.04, KW[2] - 0.02), (KW[0], KW[1], KW[3], 2.29), (KW[1], BW[0], 0.04, 2.29)])
# kitchen 165 cm: 45 cm drawers, 60 cm sink, 60 cm hob and oven, up to the technical room
SH = 0.66
piece('kitchen', 'INT_Kitchen', turn(dst=(SH, 0)))
first = lambda lo, hi: hi[0] < 86.64 and not (lo[2] > 0.6 and hi[2] < 0.72 and hi[1] < 15.445)
piece('kitchen', 'INT_Kitchen', turn(src=(86.029, 0), dst=(86.24, 0), scale=(0.7502, 1, 1)), only=first)
K = [(86.24, 86.69), (86.69, 87.29), (87.29, 87.89)]
box('K45_Top', (86.24, 14.8625, 0.88), (86.691, 15.4825, 0.915), M['top'], 'INT_Kitchen', bevel=0)
box('K45_Lip', (86.24, 14.8625, 0.915), (86.691, 14.8825, 0.935), M['top'], 'INT_Kitchen', bevel=0)
for nm, y1, z0, z1 in (('Base', 15.395, 0.10, 0.879), ('Plinth', 15.38, 0.0, 0.10), ('Wall', 15.238, 1.501, 2.099)):
    box(f'K45_{nm}', (86.24, S, z0), (86.689, y1, z1), M['front'], 'INT_Kitchen', bevel=0)
kitchen_kit(mods=K, front_y=15.461, up_y=15.261, up_z0=1.526, up_z1=2.099, sink=(86.69, 87.29, 14.8625, 15.4825),
            hob=(87.59, 15.155), hob_z=0.915, oven_mod=2, wall=(86.24, 87.89, 14.866, 0.935, 1.50, KW))
box('KWall_Low', (KW[0], 14.866, 0.935), (KW[1], 14.872, KW[2]), M['kwall'], 'INT_Kitchen', bevel=0)
piece('sofa', 'INT_Sofa')
TBL = (85.42, 15.88)
round_table(TBL, parent='CFG_Dining')
for k, a in enumerate((90, 0, 270, 180)):
    r = math.radians(a); c = (TBL[0] + 0.60 * math.cos(r), TBL[1] + 0.60 * math.sin(r)); chair(f'Chair{k}', c, r + math.pi / 2, 'CFG_Dining')
coffee_table((85.72, 17.42))
bar_lamps(*TBL)
tv_corner((84.90, 15.22), -45)
radiator_x('Radiator_Living', 17.32, 17.58, 87.29, 0.15, 0.95, -1, 'CFG_Radiator_Std')
design_radiator_x(87.29, 17.33, -1)
oil_heater('Living', (87.29, 17.75), (0, 1), (-1, 0))
# technical room (74 to 79 cm wide) with the boiler
partition('TechW', (87.94, S), (87.94, 16.09)); partition('TechN', (87.89, 16.09), (88.88, 16.09), door=0.495)
piece('boiler', 'INT_Tech', turn(dst=(SH, 0)))
# bathroom: WC and washbasin on the west wall
partition('BathW', (87.34, 16.985), (87.34, N))
piece('toilet', 'INT_Bathroom', turn(-90, (88.50, 17.242), (87.398, 18.42)))
piece('basin', 'INT_Bathroom', turn(90, (87.754, 18.863), (87.398, 17.66)))
PB = frame(wall_x=87.39, along=17.66, out=+1)
vanity_stand(PB, 0.40, 0.66, 0.865, 'INT_Bathroom'); slim_mixer('Wash_Tap', PB, 0.045, 0, 1.0, reach=0.16, parent='INT_Bathroom', h=0.19)
window_curtains('Curtain_Bed12', 89.72, 90.89, 14.775, 'X', +1, 'CFG_Curtains_Side')
plisse('Plisse_Bed12', 89.72, 90.89, 14.775, 'X', +1, 1.55, 2.35, 'CFG_Plisse')
venetian('Venetian_Bed12', 89.72, 90.89, 14.863, 'X', +1, 2.23, 1.25, 'CFG_Venetian')
sockets([('Socket_Sofa', 87.29, 17.20, 0.30, '-x', 2), ('Socket_Kitchen', 87.795, 14.872, 1.10, '+y', 2)])
capture('CFG_Layout_12')
WIN12 = list(WINDOWS); DOOR12 = list(DOORS)
LIV_WIN = [(Vector((85.19, S)), 1.62), (Vector((85.19, N)), 1.62)]     # living-room side windows (shared shell)
BATH_WIN = (Vector((88.343, N)), 0.46)

def room_start():
    reset_openings(); WINDOWS.extend(WIN12 + LIV_WIN + [BATH_WIN]); DOORS.extend(DOOR12)
STERN_DOOR = ((E, 17.125), 0.74)
KITCHEN = ((87.07, S), 1.64)
TECH = [(87.99, S), (88.78, S), (88.78, 16.04), (87.99, 16.04)]

# ================================================================ plan 1
room_start()
WINDOWS.append((Vector((90.4425, N)), 0.46))
partition('BedW1', (88.83, S), (88.83, 17.68), door=1.8025)
partition('BathS1', (87.29, 17.19), (88.78, 17.19), door=1.035)
partition('Step1', (88.88, 17.63), (E, 17.63), door=1.80)
partition('BathE1', (89.69, 17.68), (89.69, N))
piece('shower', 'INT_Bathroom')
tile_room('Tiles1_', [(87.39, 17.24), (88.78, 17.24), (88.78, 17.68), (89.64, 17.68), (89.64, N), (87.39, N)])
porthole(88.325, 1.45, (('S', 17.138), ('N', 17.262)))
piece('bed', 'INT_Bedroom', turn(90, (88.22, 15.555), (90.305, S), (1, 1.10, 1)))
piece('wardrobe', 'INT_Wardrobe', turn(90, (89.625, 17.58), (89.742, 18.27), (0.76, 1, 1)))
lamels((88.90, S), (91.60, S), tag='1', skip=[(BW[0] - 88.90, BW[1] - 88.90, 2.12)])
night_light('A', (89.30, S), (0, 1)); night_light('B', (91.31, S), (0, 1))
oil_heater('Bed1', (89.30, 17.58), (1, 0), (0, -1))
sockets([('Switch_Bath', 87.83, 17.138, 1.05, '-y'), ('Switch_Bed', 88.882, 16.18, 1.05, '+x'), ('Socket_Bed', 88.882, 15.35, 0.45, '+x'),
         ('Socket_BedE', 91.618, 15.35, 0.45, '-x'), ('Switch_Wardrobe', 90.22, 17.578, 1.05, '-y')])
skirt_room('Sk1L', [(W, S), (87.89, S), (87.89, 16.14), (88.78, 16.14), (88.78, 17.14), (87.29, 17.14), (87.29, N), (W, N)], [KITCHEN, ((W, 16.86), 3.84)])
skirt_room('Sk1T', TECH); skirt_room('Sk1B', [(88.88, S), (E, S), (E, 17.58), (88.88, 17.58)], [STERN_DOOR])
skirt_room('Sk1W', [(89.74, 17.68), (E, 17.68), (E, N), (89.74, N)])
capture('CFG_Layout_1')

# ================================================================ plan 2
room_start()
NW = (89.62, 90.62, 0.0, 2.10)          # window of the second bedroom, up to the stair recess
outer_wall('North2', 'X', ON, N, 89.40, 90.6695, [NW])
grass_panel('X', ON, -1, [(88.58, NW[0], 0.04, 2.29)])
partition('Bed1W2', (88.83, S), (88.83, 16.15))
P1, Q1 = Vector((88.80, 16.10)), Vector((89.49, 16.77)); partition('Bed1D2', P1, Q1, door=(Q1 - P1).length / 2, flip=True)
partition('Mid2', (89.46, 16.75), (90.84, 16.75)); partition('NicheW2', (90.79, 16.32), (90.79, 16.70)); partition('NicheS2', (90.84, 16.37), (E, 16.37))
partition('Bed2W2', (89.49, 16.80), (89.49, N), door=0.39)
partition('BathS2', (87.29, 17.03), (88.12, 17.03)); partition('Step2', (88.62, 17.63), (89.44, 17.63))
P2, Q2 = Vector((88.075, 16.995)), Vector((88.635, 17.655)); partition('BathD2', P2, Q2, door=(Q2 - P2).length / 2)
piece('shower', 'INT_Bathroom', turn(dst=(-0.20, 0)))
def cross(a, b, c, d):
    r, s = b - a, d - c; t = ((c - a).x * s.y - (c - a).y * s.x) / (r.x * s.y - r.y * s.x); return tuple(a + r * t)
def off(p, q, t): d = (q - p).normalized(); n = Vector((-d.y, d.x)) * t; return p + n, q + n
V = Vector
bi, bo = off(P2, Q2, 0.05), off(P2, Q2, -0.05); di, do = off(P1, Q1, -0.05), off(P1, Q1, 0.05)     # inner / hall faces
tile_room('Tiles2_', [(87.39, 17.08), cross(*bi, V((87, 17.08)), V((89, 17.08))), cross(*bi, V((87, 17.68)), V((89, 17.68))), (89.44, 17.68), (89.44, N), (87.39, N)])
c2, ang2 = (P2 + Q2) / 2, math.degrees(math.atan2((Q2 - P2).y, (Q2 - P2).x))
old = snapshot(); porthole(88.0, 1.45, (('S', 17.138), ('N', 17.262))); move(built_since(old), turn(ang2, (88.0, 17.19), c2))
piece('bed', 'INT_Bedroom', turn(180, (88.22, 15.555), (E - 0.02, 15.575), (1, 0.97, 1)))
piece('bed', 'INT_Bedroom', turn(0, (88.22, 15.555), (89.545, 18.15), (0.975, 0.95, 1)), tag='2')
piece('wardrobe', 'INT_Wardrobe', turn(180, (89.625, 17.58), (91.23, 16.422), (0.51, 0.86, 1)))
piece('wardrobe', 'INT_Wardrobe', turn(90, (89.625, 17.58), (88.882, 15.27), (0.51, 0.86, 1)), tag='2')
lamels((E, S), (E, 16.31), tag='2a'); lamels((89.54, N), (89.54, 17.56), tag='2b')
night_light('A', (E, 15.06), (-1, 0)); night_light('B', (E, 16.09), (-1, 0)); night_light('C', (89.54, 17.65), (1, 0)); night_light('D', (89.54, 18.66), (1, 0))
oil_heater('Bed2', (89.75, 16.70), (1, 0), (0, -1))
window_curtains('Curtain_Bed2N', 89.66, 90.58, 18.955, 'X', -1, 'CFG_Curtains_Side')
plisse('Plisse_Bed2N', 89.66, 90.58, 18.955, 'X', -1, 1.55, 2.35, 'CFG_Plisse')
venetian('Venetian_Bed2N', 89.66, 90.58, 18.863, 'X', -1, 2.23, 1.25, 'CFG_Venetian')
sockets([('Switch_Bath', 87.95, 16.978, 1.05, '-y'), ('Switch_Bed1', 89.62, 16.698, 1.05, '-y'), ('Switch_Bed2', 89.72, 16.802, 1.05, '+y'),
         ('Socket_Bed1', 90.55, 16.698, 0.45, '-y'), ('Socket_Bed2', 90.40, 16.802, 0.45, '+y')])
hall = [(87.89, 16.14), (88.78, 16.14), cross(*do, V((88, 16.14)), V((90, 16.14))), cross(*do, V((89.44, 16)), V((89.44, 18))), (89.44, 17.58),
        cross(*bo, V((87, 17.58)), V((89, 17.58))), cross(*bo, V((87, 16.98)), V((89, 16.98))), (87.29, 16.98)]
skirt_room('Sk2L', [(W, S), (87.89, S)] + hall + [(87.29, N), (W, N)], [KITCHEN, ((W, 16.86), 3.84)])
skirt_room('Sk2T', TECH)
skirt_room('Sk2A', [(88.88, S), (E, S), (E, 16.32), (90.74, 16.32), (90.74, 16.70), cross(*di, V((89, 16.70)), V((91, 16.70))), cross(*di, V((88.88, 16)), V((88.88, 17)))])
skirt_room('Sk2B', [(89.54, 16.80), (90.84, 16.80), (90.84, 16.42), (E, 16.42), (E, N), (89.54, N)], [STERN_DOOR])
capture('CFG_Layout_2')

# ================================================================ plan 3 (the CAD walls and doors)
reset_openings()
for p in ('c_walls', 'c_wall'): piece(p, 'INT_Walls')
piece('c_doors', 'INT_Doors'); piece('c_grass', 'CFG_Panel_Grass')
for a, b in ((88.4225, 89.2025), (90.2825, 90.7225)): box(f'Sill_{a}', (a, 14.60, -0.03), (b, 14.749, 0.012), SILL, 'INT_Walls', bevel=0.002)
box('Sill_Stern', (91.735, 15.4525, -0.03), (91.883, 16.7525, 0.012), SILL, 'INT_Walls', bevel=0.002)
for p in ('toilet', 'basin', 'shower'): piece(p, 'INT_Bathroom')
piece('boiler', 'INT_Tech'); piece('bed', 'INT_Bedroom')
B, TT, WIN = 'INT_Bathroom', 0.008, (88.118, 88.568, 2.10)
box('Tiles_W', (87.39, 17.24, 0.0), (87.39 + TT, 18.86, CEIL - 0.01), M['tiles'], B, bevel=0)
box('Tiles_N1', (87.39, 18.86 - TT, 0.0), (WIN[0], 18.86, CEIL - 0.01), M['tiles'], B, bevel=0)
box('Tiles_N2', (WIN[1], 18.86 - TT, 0.0), (89.64, 18.86, CEIL - 0.01), M['tiles'], B, bevel=0)
box('Tiles_N3', (WIN[0], 18.86 - TT, WIN[2]), (WIN[1], 18.86, CEIL - 0.01), M['tiles'], B, bevel=0)
box('Tiles_E', (89.64 - TT, 17.68, 0.0), (89.64, 18.86, CEIL - 0.01), M['tiles'], B, bevel=0)
box('Tiles_S', (88.04, 17.24, 0.0), (88.78, 17.24 + TT, CEIL - 0.01), M['tiles'], B, bevel=0)
porthole(87.72, 1.45, (('S', 17.138), ('N', 17.262)))
PB = frame(wall_y=18.863, along=87.754, out=-1)
vanity_stand(PB, 0.40, 0.66, 0.865, B); slim_mixer('Wash_Tap', PB, 0.045, 0, 1.0, reach=0.16, parent=B, h=0.19)
# kitchen on the north wall against the bathroom, the sofa corner along the south wall
MY = mirror_y((S + N) / 2)
old = snapshot(); piece('kitchen', 'INT_Kitchen')
kitchen_kit(mods=[(86.029, 86.629), (86.629, 87.229)], front_y=15.461, up_y=15.261, up_z0=1.526, up_z1=2.099, hob=(86.93, 15.155), hob_z=0.915, oven_mod=1, wall=(86.029, 87.229, 14.866, 0.935, 1.50))
plate('Socket_Kitchen', 87.15, 14.872, 1.10, '+y', 2)
for o in built_since(old):
    if o.parent.name.startswith('CFG_Hob_'): bpy.data.objects.remove(o)
for n in [n for n in ROOT if n.startswith('CFG_Hob_')]: bpy.data.objects.remove(ROOT.pop(n))
move(built_since(old), MY)
coffee_table((85.80, 16.35))       # sofa, lamps, sink, tap and hob: the meshes of plans 1 and 2 (see SHARE)
box('TV_Panel', (87.195, 14.98, 1.03), (87.225, 15.92, 1.57), M['black'], 'CFG_TV', bevel=0.004)
box('TV_Screen', (87.192, 14.988, 1.038), (87.196, 15.912, 1.562), M['screen'], 'CFG_TV')
radiator_x('Radiator_Living', 17.32, 17.58, 87.29, 0.15, 0.95, -1, 'CFG_Radiator_Std'); design_radiator_x(87.29, 17.33, -1)
oil_heater('Living', (87.29, 17.66), (0, 1), (-1, 0)); oil_heater('Bed3', (89.90, 17.58), (1, 0), (0, -1))
for tag, a, b in (('Bed', 88.47, 89.15), ('BedE', 90.35, 90.66)):
    window_curtains(f'Curtain_{tag}', a, b, 14.775, 'X', +1, 'CFG_Curtains_Side')
    plisse(f'Plisse_{tag}', a, b, 14.775, 'X', +1, 1.55, 2.35, 'CFG_Plisse'); venetian(f'Venetian_{tag}', a, b, 14.863, 'X', +1, 2.23, 1.25, 'CFG_Venetian')
night_light('A', (88.22, 15.05), (1, 0)); night_light('B', (88.22, 16.05), (1, 0))
lamels((88.22, 16.28), (88.22, 14.87), tag='3')
DOORS.append((Vector((91.055, 17.63)), Vector((1, 0)), 0.65)); WINDOWS.append((Vector((90.4425, N)), 0.46))
sauna(89.735, E, 17.68, N, stove=(91.26, 18.52))
bathtub(91.14, 15.80, 0.80, 1.70, tap=(-1, 0.0))
sockets([('Switch_Bath', 88.25, 17.138, 1.05, '-y'), ('Socket_Sofa', 87.29, 17.20, 0.30, '-x', 2), ('Switch_Bed', 88.232, 16.20, 1.05, '+x'),
         ('Socket_Bed', 88.232, 14.95, 0.45, '+x'), ('Switch_Sauna', 90.60, 17.578, 1.05, '-y')])
skirting_from_segments(os.path.join(HERE, 'data', 'm11_walls_z003.json'), (84.30, 91.70, 14.80, 19.02), r'^(Tynk|Beton)', cuts_path=os.path.join(HERE, 'data', 'm11_openings.json'))
capture('CFG_Layout_3')

# ================================================================ north wall of plans 1 and 3
piece('nac_wall', 'INT_Walls'); piece('nac_grass', 'CFG_Panel_Grass')
box('Sill_N', (90.2225, 18.977, -0.03), (90.6625, 19.10, 0.012), SILL, 'INT_Walls', bevel=0.002)
capture('CFG_Layout_13')

L.export(OUT)
SHARE = [('CFG_Layout_12', 'CFG_Layout_3', r'^CFG_(Sink|Tap|Hob)_', (-SH, S + N, 0), (1, -1, 1)),
         ('CFG_Layout_12', 'CFG_Layout_3', r'^INT_Sofa$', (87.21 * 0.07, S + N, 0), (0.93, -1, 1)),
         ('CFG_Layout_12', 'CFG_Layout_3', r'^CFG_Lamp_', (85.05 - TBL[0], 17.30 - TBL[1], 0), (1, 1, 1))]
finish_file(OUT, MODEL, SHARE)
