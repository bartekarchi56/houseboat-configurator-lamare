"""Modern 10 / 12 / 14 / 15 / 16 ProLine: the floor plans of the order form (order-formular-2026.xlsx) as
switchable parts. Modern 11 has its own script (build_m11_layouts.py); today's rooms of these three
boats are CFG_Layout_Rooms (split_rooms.py).

  m10   CFG_Layout_1   sheet "Modern 10 ProLine": one bedroom, technical room with wardrobe
  m12   CFG_Layout_1   sheet "Modern 12 ProLine", first plan: one bedroom, wardrobe room
        CFG_Layout_2   second plan: two bedrooms
  m14   CFG_Layout_1, CFG_Layout_2   the same two plans on sheet "Modern 14 ProLine", larger bedrooms
        (both boats: the Modern 11 rooms of build_m11_layouts.py 1.26 m further astern, a longer living room)
  m15   CFG_Layout_1   sheet "Modern 15 ProLine", first plan: two double bedrooms, bathroom and WC
        CFG_Layout_2   second plan: master bedroom with wardrobe room, twin room
        CFG_Layout_3   our own one-bedroom version of it: the twin room added to the living room
  m16   CFG_Layout_1   the plan on sheet "Modern 16 ProLine" (the same plan), stretched to the 12 m house
        CFG_Layout_2   its one-bedroom version

Positions are read from the plan pictures and fitted to the inside size of the 3D house (which is
wider than the 15/16 pictures and narrower than the 10 picture); furniture keeps its real size.
Run:  bvenv/bin/python build_layouts.py -- <m10_1|m12_1|m12_2|m14_1|m14_2|m15_1|m15_2|m15_3|m16_1|m16_2> <M11 pieces.json> <models dir> <out.gltf>
(one plan per run: Blender slows down with every object in the scene; make_layouts.sh joins them)
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from interior_lib import *
import interior_lib as L
import layout_lib as LL
from layout_lib import *
from layout_windows import WIN, WET, SHELL
from bath_lib import frame, vanity_stand, slim_mixer, toilet_wall_hung, toilet_electric, toilet_cinderella
WHICH, PIECE_FILE, DIR, OUT = sys.argv[-4:]; MOD = WHICH[:3]
load_pieces(PIECE_FILE); MODEL = os.path.join(DIR, f'modern-proline-{MOD[1:]}.gltf.json')
W, E, S, N, OS, ON, OE, XL = (SHELL[MOD][k] for k in ('W', 'E', 'S', 'N', 'OS', 'ON', 'OE', 'XL')); LONG = MOD in ('m12', 'm14'); MID = (S + N) / 2
CEIL_Z = {'m10': 2.41, 'm12': 2.41, 'm14': 2.41, 'm15': 2.24, 'm16': 2.41}[MOD]; L.set_ceiling(CEIL_Z - (.004 if MOD in ('m15', 'm16') else 0)); LL.TOP = CEIL_Z + .005
if MOD in ('m15', 'm16'): LL.FRAME = mat('Farba - Antracyt', '#383e42', .5)
DOOR_Y = {'m10': 16.675, 'm12': 17.125, 'm14': 17.125, 'm15': 15.715, 'm16': 15.715}[MOD]           # the CAD stern door
if LONG: LL.DOOR_SILL = .07; DX = OE - 91.87; model_piece('sdoor', os.path.join(DIR, 'modern-proline-11.gltf.json'), '420-K Ściany', ((91.59, DOOR_Y - .37, -.01), (91.99, DOOR_Y + .37, 2.2)))      # the Modern 11 door
else: DX = 0; model_piece('sdoor', MODEL, '420-K Ściany', ((OE - .16, DOOR_Y - .37, -.01), (OE + .12, DOOR_Y + .37, 2.2)))
V = Vector
def rect(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
def cross(a, b, c, d):
    r, s = b - a, d - c; t = ((c - a).x * s.y - (c - a).y * s.x) / (r.x * s.y - r.y * s.x); return tuple(a + r * t)
def off(p, q, t): d = (q - p).normalized(); n = V((-d.y, d.x)) * t; return p + n, q + n
def sockets(items):
    for it in items: plate(*it)

# ---------------------------------------------------------------- shell of a plan
LIVING = {'m10': [(85.20, 86.68)], 'm15': [(148.27, 150.55)], 'm16': [(148.56, 150.99)]}.get(MOD, [])
def covers(tag, axis, out, inn, a, b, z0):
    s = 1 if inn > out else -1; g = out + s * .1625; low = z0 < .3
    if low: window_curtains(f'Curtain_{tag}', a, b, g, axis, s, 'CFG_Curtains_Side')
    plisse(f'Plisse_{tag}', a, b, g, axis, s, 1.50, min(2.35, L.CEIL - .06), 'CFG_Plisse')
    venetian(f'Venetian_{tag}', a, b, inn, axis, s, min(2.23, L.CEIL - .01), 1.20, 'CFG_Venetian')
def shell(key):
    reset_openings(); w = WIN[key]; end = OE - .115
    x0 = SHELL[MOD].get('X0', XL); kw = dict(plaster=(x0 + .01, end), cap0=False) if LONG else {}      # Modern 12, 14: from the front corner
    outer_wall('South', 'X', OS, S, x0, end, w['S'], **kw); outer_wall('North', 'X', ON, N, x0, end, w['N'], **kw)
    outer_wall('Stern', 'Y', OE, E, OS, ON, w['E'], plaster=(S, N))
    for a, b in LIVING:
        for y in (S, N): WINDOWS.append((V(((a + b) / 2, y)), b - a + .1))
        for tag, o, i in (('LivS', OS, S), ('LivN', ON, N)): covers(tag, 'X', o, i, a, b, 0)
    for side, o, i in (('S', OS, S), ('N', ON, N)):
        for k, (a, b, z0, z1, *_) in enumerate(w[side]):
            if z1 > 1.6: covers(f'{side}{k}', 'X', o, i, a + .05, b - .05, 1 if (key, side, k) in WET else z0)
    for k, q in enumerate(w['E']):
        if len(q) == 4: covers(f'E{k}', 'Y', OE, E, q[0] + .05, q[1] - .05, q[2])
        elif q[4] == 'door': piece('sdoor', 'INT_Walls', turn(dst=(DX, (q[0] + q[1]) / 2 - DOOR_Y)))
    if MOD in ('m15', 'm16'):       # today's ceiling has slots where today's walls stand: one continuous ceiling just below it
        r = {'m15': (158.22, 18.64, 19.27), 'm16': (159.33, 17.69, 18.52)}[MOD]; C = mat('MAT_Ceiling', '#f4f4f2', .6)     # stair recess
        for k, (x0, y0, x1, y1) in enumerate(((XL, S, r[0], N), (r[0], S, E, r[1]), (r[0], r[2], E, N))):
            if y1 - y0 > .01: box(f'Ceil{k}', (x0, y0, CEIL_Z - .004), (x1, y1, CEIL_Z + .004), C, 'INT_Floor', bevel=0)
        z = {'m15': 1.301, 'm16': 1.24}[MOD]; box('RecessEdge', (E - .008, r[1] - .03, 1.13), (E + .004, min(r[2] + .03, N), z), M['white'], 'INT_Walls', bevel=0)
        if MOD == 'm16':     # the south cheek of the stair box stops short of the stern wall and is seen from the bed: closed with a panel
            y, bm = r[1] - .035, bmesh.new(); f = [bm.verts.new((x, y, h)) for x, h in ((E + .04, 1.18), (E + .04, CEIL_Z), (E - (CEIL_Z - 1.21) / 1.39, CEIL_Z), (E - .01, 1.21))]
            g = [bm.verts.new((v.co.x, y + .045, v.co.z)) for v in f]
            bm.faces.new(f); bm.faces.new(g[::-1]); [bm.faces.new((f[(k + 1) % 4], f[k], g[k], g[(k + 1) % 4])) for k in range(4)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            finish(bm, 'RecessCheek', M['white'], 'INT_Walls', smooth=False)
BOW = ((W, MID), N - S - .1)

# ---------------------------------------------------------------- rooms
def wc(side, wall, along):
    """CAD toilet against a wall: side = where the wall is (W, E, N)."""
    piece('toilet', 'INT_Bathroom', turn({'W': -90, 'E': 90, 'N': 180}[side], (88.50, 17.242), {'W': (wall + .008, along), 'E': (wall - .008, along), 'N': (along, wall - .008)}[side]))
def basin(k, side, wall, along, w=0.52):
    deg, dst = {'W': (90, (wall + .008, along)), 'E': (-90, (wall - .008, along)), 'N': (0, (along, wall - .008))}[side]
    piece('basin', 'INT_Bathroom', turn(deg, (87.754, 18.863), dst, (w / .69, 1, 1)), tag=str(k))
    P = frame(wall_x=wall, along=along, out=1 if side == 'W' else -1) if side in 'WE' else frame(wall_y=wall, along=along, out=-1)
    vanity_stand(P, .40, w - .04, .865, 'INT_Bathroom', name=f'Wash{k}'); slim_mixer(f'Wash{k}_Tap', P, .045, 0, 1.0, reach=.16, parent='INT_Bathroom', h=.19)
def shower(x0, x1, y0): piece('shower', 'INT_Bathroom', turn(0, (89.645, 18.86), (x1 - .008, N - .008), ((x1 - x0) / .905, (N - y0) / 1.18, 1)))
def corner_sofa(x0): piece('sofa', 'INT_Sofa', Matrix.Translation((x0, S + .04, 0)) @ Matrix.Diagonal((1.06, -1.10, 1, 1)) @ Matrix.Translation((-84.91, -18.80, 0)))
def bed(deg, head, w): piece('bed', 'INT_Bedroom', turn(deg, (88.19, 15.555), head, (1, w / 1.47, 1)), tag=f'{head[0]:.0f}{head[1]:.0f}')
def pax(deg, back, w, tag=''): piece('wardrobe', 'INT_Wardrobe', turn(deg, (89.625, 17.58), back, (w / 1.49, .88, 1)), tag=tag)
def lamp(c, deg):
    old = snapshot(); bar_lamps(*c); move(built_since(old), turn(deg, c, c))
def tv_place(x, y, y0, y1):
    sideboard('TVBoard', x - .40, x, y0, y1); tv_wall('', (x, y), (0, 1), (-1, 0), z=1.02, w=1.11, h=.64); L.ac_split('AC_Living', y - .40, y + .40, x, 'Y', -1, L.CEIL - .36, 'CFG_AC_Living')
def helm():       # inside the front doors, north corner: the sofa takes the south one
    group('CFG_Console_In', 'CFG_Console'); L.steering_console(W + .35, N - .686, 0.0, +1, parent='CFG_Console_In')
def kitchen_l(x, n_sink, east):
    """L kitchen: hob side on the cross wall at x (fronts facing the bow), sink on the north wall."""
    y0 = N - .62 - sum(east); w = [q for q in WIN[KEY]['N'] if q[2] == 1.0]
    kitchen_run('KE', east, turn(90, (0, LL.KY), (x, y0)), hob=len(east) - 1, oven=len(east) - 1, blind=.62, micro=0, socket=.12)
    hole = (x - .62 - w[0][1], x - .62 - w[0][0], 1.0, 1.45) if w else None
    if hole: hole = (max(hole[0], -.61), min(hole[1], n_sink - .005), 1.0, 1.45)
    kitchen_run('KN', [n_sink], turn(180, (0, LL.KY), (x - .62, N)), sink=0, wallcab=False, hole=hole, wall0=-.612)
    return [((x, (y0 + N) / 2), N - y0 + .04), ((x - (n_sink + .62) / 2, N), n_sink + .66)]

def lights(rooms):
    for i, (x, y) in enumerate(rooms): downlight(f'Light{i}', x, y, 'INT_Lights')

# ================================================================ Modern 10
def plan_m10():
    global KEY; KEY = 'm10_1'; shell(KEY)
    BW, BS, KX, BE = 87.51, 16.961, 89.02, 89.84           # bathroom west and south wall, bedroom wall, bathroom east wall
    partition('BathW', (BW, BS - .05), (BW, N))
    partition('BathS', (BW + .05, BS), (BE, BS), door=.43); partition('TechS', (BE, BS), (E, BS), door=1.33)
    partition('BedW', (KX, S), (KX, BS - .05), door=BS - .05 - S - .36, flip=True); partition('BathE', (BE, BS + .05), (BE, N))
    # floor and ceiling of this plan: those of the CAD carry the baked shadows of today's walls
    box('Floor', (84.885, OS, -.02), (OE, ON, 0.0), mat('MAT_Floor', '#ece2d6', .6), 'INT_Floor', bevel=0); box('Ceil', (85.04, OS, 2.41), (91.76, ON, 2.425), mat('MAT_Ceiling', '#f4f4f2', .6), 'INT_Floor', bevel=0)
    for y0, y1, x1 in ((14.86, 15.77, 85.10), (15.77, 17.11, 85.155), (17.11, 18.02, 85.10)): box(f'SillBow{y0}', (84.872, y0, -.03), (x1, y1, .012), SILL, 'INT_Walls', bevel=.002)
    # living: sofa north, round table with four chairs south, TV and air conditioner on the bathroom wall
    P = 'INT_Living'; x0, x1, y0, y1 = 85.22, 86.92, 17.13, 17.985; F = M['sofa']
    box('Sofa_Base', (x0 + .02, y0 + .04, .06), (x1 - .02, y1, .40), F, P, bevel=.02, segs=3)
    for k, a in enumerate((x0, x1 - .16)): box(f'Sofa_Arm{k}', (a, y0 + .02, .06), (a + .16, y1, .62), F, P, bevel=.04, segs=4)
    box('Sofa_Back', (x0 + .14, y1 - .22, .38), (x1 - .14, y1 - .02, .84), F, P, bevel=.05, segs=4); w = (x1 - x0 - .32) / 2
    for i in range(2):
        a = x0 + .16 + i * w
        box(f'Sofa_Seat{i}', (a + .005, y0 + .02, .40), (a + w - .005, y1 - .2, .50), F, P, bevel=.035, segs=4); box(f'Sofa_Cush{i}', (a + .01, y1 - .36, .48), (a + w - .01, y1 - .2, .80), F, P, bevel=.05, segs=4)
    for x in (x0 + .08, x1 - .08):
        for y in (y0 + .1, y1 - .08): cyl(f'Sofa_Foot{x:.2f}{y:.2f}', (x, y, .03), .018, .06, M['black'], P, segs=16)
    coffee_table((86.02, 16.72)); T = (87.16, 15.60); round_table(T, r=.38, parent='CFG_Dining')
    for k, a in enumerate((40, 140, 220, 320)):
        r = math.radians(a); chair(f'Chair{k}', (T[0] + .57 * math.cos(r), T[1] + .57 * math.sin(r)), r + math.pi / 2, 'CFG_Dining')
    bar_lamps(*T); tv_wall('', (87.46, 17.50), (0, 1), (-1, 0), z=1.03); L.ac_split('AC_Living', 17.10, 17.90, 87.46, 'Y', -1, 2.045, 'CFG_AC_Living')
    radiator_y('Radiator_Living', 88.42, 88.68, 16.911, .15, .95, -1, 'CFG_Radiator_Std')
    for k in range(4): box(f'RadD_Tube{k}', (88.42 + k * .06, 16.871, .12), (88.47 + k * .06, 16.906, 1.80), M['rad'], 'CFG_Radiator_Design', bevel=.008)
    for z in (.2, 1.72): box(f'RadD_Bar{z}', (88.42, 16.88, z), (88.65, 16.905, z + .04), M['rad'], 'CFG_Radiator_Design', bevel=.004)
    oil_heater('Living', (87.46, 16.93), (0, 1), (-1, 0)); oil_heater('Bed', (89.25, 16.911), (1, 0), (0, -1))
    # kitchen 120 cm on the bedroom wall, facing the bow
    kitchen_run('K', [.60, .60], turn(90, (0, LL.KY), (KX - .05, S + .02)), sink=1, hob=0, oven=0, micro=1, socket=.55)
    # bathroom: basin, toilet under the window, shower 80 x 100
    basin(0, 'N', N, 87.93); PW = frame(wall_y=N - .008, along=88.63, out=-1)
    toilet_wall_hung(PW, 'CFG_WC_Wall', prewall_w=.42); toilet_electric(PW, 'CFG_WC_Electric'); toilet_cinderella(PW, 'CFG_WC_Cinderella', ceiling=L.CEIL)
    shower(88.99, 89.79, BS + .055); tile_room('Tiles', rect(BW + .05, BS + .05, BE - .05, N)); porthole(BW + .48, 1.45, (('S', BS - .052), ('N', BS + .052)))
    piece('boiler', 'INT_Tech', turn(-90, (87.73, 14.8625), (BE + .05, 17.66)))
    # bedroom 140 x 200
    bed(180, (E - .02, 15.62), 1.40); lamels((E, S), (E, 16.22), z1=2.40, tag='1'); night_light('A', (E, 14.99), (-1, 0)); night_light('B', (E, 16.17), (-1, 0))
    lights([(85.9, 15.4), (85.9, 17.3), (87.2, 16.5), (88.3, 16.4), (88.1, 17.3), (90.3, 16.4), (90.3, 15.4), (90.9, 17.5)])
    sockets([('Socket_Sofa', 87.46, 17.05, .30, '-x', 2), ('Switch_Bath', 88.37, BS - .052, 1.05, '-y'), ('Switch_Bed', KX + .052, 16.10, 1.05, '+x'), ('Switch_Tech', 90.72, BS - .052, 1.05, '-y'), ('Socket_Bed', 90.55, BS - .052, .30, '-y')])
    skirt_room('SkL', [(W, S), (KX - .05, S), (KX - .05, BS - .05), (BW - .05, BS - .05), (BW - .05, N), (W, N)], [BOW, ((KX - .05, S + .62), 1.26)])
    skirt_room('SkB', rect(KX + .05, S, E, BS - .05)); skirt_room('SkT', rect(BE + .05, BS + .05, E, N)); capture('CFG_Layout_1')

# ================================================================ Modern 15, first plan
def plan_a():
    global KEY; KEY = 'm15_1'; shell(KEY)
    BX, BY, SY, HX, MY, CY = 153.39, 17.41, 17.98, 155.89, 17.06, 16.45     # bathroom west/south, shower south, bedroom west, between bedrooms, corridor south
    P, Q, R, T = V((154.40, BY)), V((155.02, SY)), V((155.41, CY)), V((155.87, MY - .02))
    partition('BathW', (BX, BY - .05), (BX, N)); partition('BathS', (BX + .05, BY), (P.x, BY)); partition('BathD', P, Q, door=(Q - P).length / 2, flip=True); partition('ShowS', (Q.x, SY), (HX - .05, SY))
    partition('HallE', (HX, MY + .05), (HX, N), door=.44); partition('Mid', (HX - .05, MY), (E, MY)); partition('BedD', R, T, door=(T - R).length / 2)
    partition('Cor1', (152.29, CY), (153.34, CY), door=.55); partition('Cor2', (153.34, CY), (155.41, CY), door=1.05)
    for k, x in enumerate((152.34, 153.34, 155.41)): partition(f'Low{k}', (x, S), (x, CY - .05))
    cuts = kitchen_l(BX - .05, .75, [.60, .60]); helm(); corner_sofa(W + .10); coffee_table((W + 1.10, 16.85))
    c = (151.00, 18.39); oval_table(c, 1.50, .82, 90)
    for k, (sx, dy) in enumerate(((-1, -.35), (-1, .35), (1, -.35), (1, .35))): chair(f'Chair{k}', (c[0] + sx * .60, c[1] + dy), sx * math.pi / 2, 'CFG_Dining')
    lamp(c, 90); tv_place(152.29, 15.86, 15.32, 16.40)
    # bathroom with two basins and shower 120 x 90; WC with the boiler
    basin(0, 'W', BX + .05, 18.74); basin(1, 'W', BX + .05, 17.92); wc('N', N, 154.66); shower(154.94, HX - .05, SY + .055)
    bi, bo = off(P, Q, .05), off(P, Q, -.05); hz = lambda y: (V((150, y)), V((160, y))); vt = lambda x: (V((x, 14)), V((x, 20)))
    tile_room('Tiles', [(BX + .05, BY + .05), cross(*bi, *hz(BY + .05)), cross(*bi, *hz(SY + .05)), (HX - .05, SY + .05), (HX - .05, N), (BX + .05, N)])
    wc('W', 153.39, 16.15); basin(2, 'E', 155.36, 15.80); piece('boiler', 'INT_Tech', turn(-90, (87.73, 14.8625), (153.39, 15.60)))
    tile_room('TilesW', rect(153.39, S, 155.36, CY - .05))
    # bedrooms
    bed(180, (E - .02, 18.54), 1.40); bed(180, (E - .02, 16.16), 1.40); pax(90, (HX + .06, 18.86), .75); pax(90, (155.47, 15.66), .75, '2')
    lamels((E, 17.89), (E, 18.61), z1=2.23, tag='N'); lamels((E, S), (E, MY - .05), z1=2.23, tag='S')
    for t, y in (('A', 17.96), ('B', 18.58), ('C', 15.40), ('D', 16.92)): night_light(t, (E, y), (-1, 0), z=1.0 if t == 'B' else 1.15)
    oil_heater('Living', (154.75, CY + .05), (1, 0), (0, 1)); oil_heater('BedN', (156.4, MY + .05), (1, 0), (0, 1)); oil_heater('BedS', (156.4, MY - .05), (1, 0), (0, -1))
    lights([(149.4, 16.0), (149.4, 18.3), (151.4, 16.8), (152.3, 17.9), (154.2, 16.95), (154.3, 18.4), (152.8, 15.8), (154.4, 15.8), (157.3, 18.1), (157.3, 16.1)])
    ti, to = off(R, T, -.05), off(R, T, .05)
    sockets([('Switch_Bath', 154.05, BY - .052, 1.05, '-y'), ('Switch_BedN', HX + .052, 18.04, 1.05, '+x'), ('Switch_BedS', 156.15, MY - .052, 1.05, '-y'), ('Switch_WC', 153.92, CY + .052, 1.05, '+y'), ('Socket_BedN', 158.0, MY + .052, .30, '+y'), ('Socket_BedS', 158.0, MY - .052, .30, '-y'), ('Socket_TV', 152.288, 16.20, .75, '-x', 2)])
    skirt_room('SkL', [(W, S), (152.29, S), (152.29, CY + .05), cross(*to, *hz(CY + .05)), cross(*to, *vt(HX - .05)), (HX - .05, SY - .05), cross(*bo, *hz(SY - .05)), cross(*bo, *hz(BY - .05)), (BX - .05, BY - .05), (BX - .05, N), (W, N)], [BOW, *cuts])
    skirt_room('SkS', rect(152.39, S, 153.29, CY - .05)); skirt_room('SkN', rect(HX + .05, MY + .05, E, N))
    skirt_room('SkM', [(155.46, S), (E, S), (E, MY - .05), cross(*ti, *hz(MY - .05)), cross(*ti, *vt(155.46))]); capture('CFG_Layout_1')

# ================================================================ Modern 15 second plan, Modern 16
def ward_wall(x0, wy, door):
    """Wall of the wardrobe room; on Modern 16 it runs on under the box of the roof stairs."""
    if MOD != 'm16': partition('WardS', (x0, wy), (E, wy), door=door - x0); return
    r = 159.33; partition('WardS', (x0, wy), (r, wy), door=door - x0); low = lambda x: 1.236 + 1.39 * (E - x) + .02
    bm = bmesh.new(); f = [bm.verts.new((x, wy - .05, z)) for x, z in ((r, 0), (E, 0), (E, low(E)), (r, low(r)))]; g = [bm.verts.new((v.co.x, wy + .05, v.co.z)) for v in f]
    bm.faces.new(f); bm.faces.new(g[::-1]); [bm.faces.new((f[(k + 1) % 4], f[k], g[k], g[(k + 1) % 4])) for k in range(4)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    finish(bm, 'WardS_low', LL.WALL, 'INT_Walls', smooth=False)
def plan_b(key, part, kx, tx, bx, sx, wy, ward_door, bed_x, table=None, sofa=148.55):
    """kx == tx: no twin room, the living room reaches the bathroom."""
    global KEY; twin = kx < tx; KEY = key; shell(KEY); CY, SY, TY = 16.08, 17.986, 16.89      # corridor, shower and technical room walls; wy: wardrobe room wall
    partition('KitW', (kx, CY - .05), (kx, N)); partition('CorB', (tx if twin else tx + .05, CY), (bx - .05, CY), door=(bx - tx) / 2 + (.02 if twin else -.03))
    if twin: partition('CorA', (kx + .05, CY), (tx, CY), door=tx - kx - .55); partition('TwinE', (tx, CY + .05), (tx, N))
    partition('BathE1', (bx, S), (bx, 16.45), door=.39, flip=True); partition('BathE2', (bx, 16.45), (bx, SY + .05), door=.99)
    partition('ShowS', (bx + .05, SY), (sx, SY)); partition('TechS', (bx + .05, TY), (sx, TY)); partition('WardW', (sx, TY - .05), (sx, N)); ward_wall(sx + .05, wy, ward_door)
    cuts = kitchen_l(kx - .05, .70, [.60, .60]); helm(); corner_sofa(sofa); coffee_table((sofa + 1.0, 16.85))
    c = (table or (150.28 if MOD == 'm15' else 150.60), 18.18); oval_table(c, 1.50 if twin else 2.00, .82 if twin else .90)
    for k, (dx, s) in enumerate([(dx, s) for s in (1, -1) for dx in ((-.36, .36) if twin else (-.60, 0, .60))]): chair(f'Chair{k}', (c[0] + dx, c[1] + s * .60), math.pi if s > 0 else 0, 'CFG_Dining')
    lamp(c, 0); tv_place(kx - .05, 16.72, 16.04, 17.40)
    # twin room: two 80 x 200 beds, heads to the north window
    if twin: single_bed('TwinA', kx + .05 + .43, N); single_bed('TwinB', tx - .05 - .43, N)
    # bathroom: toilet, two basins, shower 120 x 80; boiler in the technical room
    wc('N', N, tx + .05 + .36); basin(0, 'W', tx + .05, 17.62); basin(1, 'W', tx + .05, 16.86); shower(bx + .0, sx - .05, SY + .055)
    tile_room('Tiles', [(tx + .05, CY + .05), (bx - .05, CY + .05), (bx - .05, SY + .05), (sx - .05, SY + .05), (sx - .05, N), (tx + .05, N)])
    piece('boiler', 'INT_Tech', turn(90, (87.73, 14.8625), (sx - .05, 17.44)))
    # master bedroom 160 x 200 and the wardrobe room
    bed(-90, (bed_x, wy - .07), 1.60); pax(90, (sx + .06, (wy + .05 + N) / 2), min(1.14, N - wy - .12))
    lx = (bed_x - .95, min(bed_x + .95, E - .01)); lx = (max(lx[0], ward_door + .43 if ward_door < bed_x else lx[0]), min(lx[1], ward_door - .43 if ward_door > bed_x else lx[1]))
    r = 159.31 if MOD == 'm16' else 1e3       # Modern 16: the stair box starts here, the lamels go on below it
    lamels((min(lx[1], r), wy - .05), (lx[0], wy - .05), z1=L.CEIL - .01, tag='M')
    if lx[1] > r: lamels((lx[1], wy - .05), (r, wy - .05), z1=1.22, tag='M2')
    night_light('A', (max(lx[0] + .05, bed_x - .86), wy - .05), (0, -1)); night_light('B', (min(lx[1] - .05, bed_x + .86), wy - .05), (0, -1))
    oil_heater('Living', *(((kx + .25, CY - .05), (1, 0), (0, -1)) if twin else ((kx - 1.85, S), (1, 0), (0, 1)))); oil_heater('Bed', (bx + .15, TY - .05), (1, 0), (0, -1))
    if twin: oil_heater('Twin', (kx + .05, 16.45), (0, 1), (1, 0))
    m = (kx + tx) / 2
    lights([(149.4, 16.0), (149.4, 18.3), (151.4, 16.8), (kx - 1.0, 18.0), *([(kx + .6, 15.62), (m, 17.0)] if twin else [(c[0], 16.9), (c[0] + 1.0, 15.7)]), (tx + .6, 15.62), ((tx + bx) / 2, 17.2), ((tx + bx) / 2, 18.6), ((sx + E) / 2, (wy + N) / 2), (bed_x, 15.7), (bx + .4, 15.9)])
    if twin: sockets([('Switch_Twin', tx - 1.05, CY - .052, 1.05, '-y'), ('Socket_Twin', kx + .052, 18.40, .80, '+x', 2)])
    sockets([('Switch_Bath', tx + .10, CY - .052, 1.05, '-y'), ('Switch_Bed', bx + .052, 16.13, 1.05, '+x'), ('Switch_Ward', sx + .052, wy - .3, 1.05, '+x') if ward_door < bed_x else ('Switch_Ward', E - .002, wy - .3, 1.05, '-x'),
             ('Socket_TV', kx - .052, 16.20, .75, '-x', 2), ('Socket_Bed', bx + .052, 16.55, .30, '+x', 2)])
    skirt_room('SkL', [(W, S), (bx - .05, S), (bx - .05, CY - .05), (kx - .05, CY - .05), (kx - .05, N), (W, N)], [BOW, *cuts])
    if twin: skirt_room('SkT', rect(kx + .05, CY + .05, tx - .05, N))
    skirt_room('SkH', rect(bx + .05, TY + .05, sx - .05, SY - .05)); skirt_room('SkW', rect(sx + .05, wy + .05, E, N))
    skirt_room('SkB', [(bx + .05, S), (E, S), (E, wy - .05), (sx + .05, wy - .05), (sx + .05, TY - .05), (bx + .05, TY - .05)]); capture(part)

# ================================================================ Modern 12 and 14: the Modern 11 plans in a longer house
def bar(x0, x1, y1):
    """Wooden bar at the end of the kitchen, out from the south wall: cabinet in the corner, worktop, leg at the end."""
    G = 'CFG_Bar'; y = S + .62
    box('Bar_Cab', (x0 + .02, S, .10), (x1, y - .022, .879), M['front'], G, bevel=0); box('Bar_Plinth', (x0 + .06, S, 0), (x1, y - .08, .10), M['front'], G, bevel=0)
    box('Bar_Top', (x0, S, .88), (x1, y1, .915), M['top'], G, bevel=.002); box('Bar_Leg', (x0 + .03, y1 - .05, 0), (x1 - .03, y1 - .015, .88), M['top'], G, bevel=.002)
    f, w = max(x0, WIN[KEY]['S'][0][1] + .05), WIN[KEY]['S'][1]; c = min(x1, w[0])      # its splashback comes with it, round the end of the kitchen window
    for k, (a, b, z0, z1) in enumerate([(f, c, .935, 1.50), *([(c, x1, .935, w[2]), (c, x1, w[3], 1.50)] if c < x1 else [])]): box('Bar_KWall' + str(k or ''), (a, S + .0035, z0), (b, S + .0095, z1), M['kwall'], G, bevel=0)
    box('Bar_Rail', (x0 + .10, y - .03, .80), (x1 - .10, y1 - .05, .88), M['top'], G, bevel=.002)
def plan_c():
    """BW, BE bathroom walls, TW technical room, HX bedroom wall: the Modern 11 walls 1.26 m further astern (measured on the four plans)."""
    global KEY; KEY = WHICH; shell(KEY); two = WHICH[-1] == '2'; big = MOD == 'm14'
    BW, BE, TW, HX, TY = 88.60, 90.95 if not two else 90.75, 89.20, 90.09, 16.09; hz = lambda y: (V((80, y)), V((99, y))); vt = lambda x: (V((x, 10)), V((x, 25)))
    # living room: sofa corner north, oval table south, television and air conditioner on the bathroom wall
    piece('sofa', 'INT_Sofa', turn(0, (87.21, 18.80), (87.35, 18.82), (1.08, 1.10, 1))); coffee_table((85.80, 17.40))
    T = (85.46, 15.74); oval_table(T, 1.48, .84); lamp(T, 0)
    for k, (dx, sg) in enumerate(((-.32, 1), (.32, 1), (-.32, -1), (.32, -1))): chair(f'Chair{k}', (T[0] + dx, T[1] + sg * .60), math.pi if sg > 0 else 0, 'CFG_Dining')
    tv_place(BW - .05, 18.04, 17.24, 18.84); oil_heater('Living', (88.08, N), (-1, 0), (0, -1))
    # kitchen up to the technical room, wooden bar at its end (total 2.13 / 1.80 / 2.40 m on the plans)
    mods, bw, bl = ([.40, .60, .60], .53, 1.17) if not two else ([.60] * 3, .60, 1.34) if big else ([.60, .60], .60, 1.37)
    kx = TW - .05 - sum(mods); w = WIN[KEY]['S'][1]; n = len(mods)
    kitchen_run('K', mods, turn(dst=(kx, 0)), sink=n - 2, hob=n - 1, oven=n - 1, hole=(max(0, w[0] - kx), w[1] - kx, w[2], w[3]), micro=0, socket=(w[0] - kx) / 2 if w[0] - kx > .18 else None)      # in the middle of the panel beside the window
    bar(kx - bw, kx, S + bl); KIT = ((TW - .05 - sum(mods) / 2, S), sum(mods))      # the skirting runs on behind the bar
    partition('TechW', (TW, S), (TW, TY)); partition('TechN', (TW - .05, TY), (HX + .05, TY), door=.495)
    # bathroom: WC and washbasin on the west wall, shower 120 x 80 in the corner
    wc('W', BW + .05, 18.42); basin(0, 'W', BW + .05, 17.66, .60); piece('shower', 'INT_Bathroom', turn(dst=(BE - .05 - 89.64, 0)))
    cam = [*([('Socket_Kitchen', TW - .052, 15.36, 1.10, '-x', 2), ('Socket_Bar', kx - .35, S + .0095, .30, '+y', 2)] if w[0] < kx else [('Socket_Hall', TW - .052, 15.80, .30, '-x', 2)]), ('Socket_TV', BW - .052, 17.62, .75, '-x', 2)]
    if not two:
        SY, WY, WD = 17.19, 17.63, 93.63 if big else 91.92           # bathroom and wardrobe room walls, wardrobe door
        partition('BathW', (BW, SY - .05), (BW, N)); partition('BathS', (BW + .05, SY), (HX - .05, SY), door=.935); partition('BedW', (HX, S), (HX, WY + .05), door=1.8025)
        partition('Step', (HX + .05, WY), (E, WY), door=WD - HX - .05, flip=big); partition('BathE', (BE, WY + .05), (BE, N))
        tile_room('Tiles', [(BW + .05, SY + .05), (HX - .05, SY + .05), (HX - .05, WY + .05), (BE - .05, WY + .05), (BE - .05, N), (BW + .05, N)]); porthole(BW + .985, 1.45, (('S', SY - .052), ('N', SY + .052)))
        bx = 91.87 if big else 91.57; bed(90, (bx, S), 1.60); b = WIN[KEY]['S'][2]; lx = E - .62 if big else E - .02
        lamels((HX + .07, S), (lx, S), tag='1', skip=[(b[0] - HX - .07, b[1] - HX - .07, 2.12)]); night_light('A', (bx - 1.0, S), (0, 1)); night_light('B', (bx + 1.0, S), (0, 1))
        pax(90, (BE + .052, 18.27), 1.14)
        if big: pax(-90, (E - .002, 15.65), 1.49, '2')
        oil_heater('Bed', (HX + .47, WY - .05), (1, 0), (0, -1))
        sockets([*cam, ('Switch_Bath', BW + .49, SY - .052, 1.05, '-y'), ('Switch_Bed', HX + .052, 16.18, 1.05, '+x'), ('Socket_Bed', HX + .052, 15.35, .45, '+x'), *([] if big else [('Socket_BedE', E - .002, 15.35, .45, '-x')]), ('Switch_Wardrobe', WD - .45, WY - .052, 1.05, '-y')])
        lights([(85.4, 15.8), (85.4, 17.8), (87.4, 15.9), (87.4, 17.8), (89.5, 16.65), (89.35, 18.1), ((HX + E) / 2 - .5, 16.4), ((HX + E) / 2 + .7, 16.4), ((BE + E) / 2, 18.25)])
        skirt_room('SkL', [(W, S), (TW - .05, S), (TW - .05, TY + .05), (HX - .05, TY + .05), (HX - .05, SY - .05), (BW - .05, SY - .05), (BW - .05, N), (W, N)], [KIT, ((W, 16.86), 3.84)])
        skirt_room('SkB', [(HX + .05, S), (E, S), (E, WY - .05), (HX + .05, WY - .05)]); skirt_room('SkW', rect(BE + .05, WY + .05, E, N))
    else:
        SY, WY, MY = 17.03, 17.63, 16.75; P1, Q1, P2, Q2 = (V((x + 1.26, y)) for x, y in ((88.80, 16.10), (89.49, 16.77), (88.075, 16.995), (88.635, 17.655)))
        partition('BathW', (BW, SY - .05), (BW, N)); partition('BathS', (BW + .05, SY), (89.38, SY)); partition('BathD', P2, Q2, door=(Q2 - P2).length / 2); partition('Step', (89.88, WY), (BE - .05, WY))
        partition('Bed1W', (HX, S), (HX, 16.15)); partition('Bed1D', P1, Q1, door=(Q1 - P1).length / 2, flip=True); partition('Bed2W', (BE, MY + .05), (BE, N), door=.39)
        if big: partition('Mid', (90.72, MY), (E, MY))
        else: partition('Mid', (90.72, MY), (92.10, MY)); partition('NicheW', (92.05, 16.32), (92.05, MY - .05)); partition('NicheS', (92.10, 16.37), (E, 16.37))
        bi, bo = off(P2, Q2, .05), off(P2, Q2, -.05); di, do = off(P1, Q1, -.05), off(P1, Q1, .05); c2, a2 = (P2 + Q2) / 2, math.degrees(math.atan2((Q2 - P2).y, (Q2 - P2).x))
        tile_room('Tiles', [(BW + .05, SY + .05), cross(*bi, *hz(SY + .05)), cross(*bi, *hz(WY + .05)), (BE - .05, WY + .05), (BE - .05, N), (BW + .05, N)])
        old = snapshot(); porthole(88.0, 1.45, (('S', 17.138), ('N', 17.262))); move(built_since(old), turn(a2, (88.0, 17.19), c2))
        bed(180, (E - .02, 15.80 if big else 15.575), 1.40); pax(90, (HX + .052, 15.27), .75)
        if big:
            bed(180, (E - .02, 18.10), 1.40); pax(90, (BE + .062, 18.44), .75, '2'); lamels((E, S), (E, MY - .06), tag='2a'); lamels((E, 17.54), (E, 18.26), tag='2b')
            for t, y, z in (('A', 15.02, 1.15), ('B', 16.58, 1.15), ('C', 17.60, 1.0), ('D', 18.74, 1.0)): night_light(t, (E, y), (-1, 0), z=z)
            oil_heater('BedS', (91.6, MY - .05), (1, 0), (0, -1)); oil_heater('BedN', (91.6, MY + .05), (1, 0), (0, 1))
        else:
            bed(0, (BE + .055, 18.15), 1.40); pax(180, (92.49, 16.422), .75, '2'); lamels((E, S), (E, 16.31), tag='2a'); lamels((BE + .05, N), (BE + .05, 17.56), tag='2b')
            for t, p, o in (('A', (E, 14.92), (-1, 0)), ('B', (E, 16.24), (-1, 0)), ('C', (BE + .05, 17.61), (1, 0)), ('D', (BE + .05, 18.70), (1, 0))): night_light(t, p, o)
            oil_heater('Bed', (91.01, MY - .05), (1, 0), (0, -1))
        sockets([*cam, ('Switch_Bath', 89.21, SY - .052, 1.05, '-y'), ('Switch_Bed1', 90.88, MY - .052, 1.05, '-y'), ('Switch_Bed2', 90.98, MY + .052, 1.05, '+y'), ('Socket_Bed1', 91.81, MY - .052, .45, '-y'), ('Socket_Bed2', 91.66, MY + .052, .45, '+y')])
        lights([(85.4, 15.8), (85.4, 17.8), (87.4, 15.9), (87.4, 17.8), (89.4, 16.55), (89.35, 18.1), (91.4 + big * .3, 15.7), (91.8 + big * .3, 17.8)])
        skirt_room('SkL', [(W, S), (TW - .05, S), (TW - .05, TY + .05), (HX - .05, TY + .05), cross(*do, *hz(TY + .05)), cross(*do, *vt(BE - .05)), (BE - .05, WY - .05), cross(*bo, *hz(WY - .05)), cross(*bo, *hz(SY - .05)), (BW - .05, SY - .05), (BW - .05, N), (W, N)], [KIT, ((W, 16.86), 3.84)])
        skirt_room('SkA', [(HX + .05, S), (E, S), *([(E, MY - .05)] if big else [(E, 16.32), (92.0, 16.32), (92.0, MY - .05)]), cross(*di, *hz(MY - .05)), cross(*di, *vt(HX + .05))])
        skirt_room('SkN', [(BE + .05, MY + .05), *([(E, MY + .05)] if big else [(92.10, MY + .05), (92.10, 16.42), (E, 16.42)]), (E, N), (BE + .05, N)])
    skirt_room('SkT', rect(TW + .05, S, HX - .05, TY - .05)); capture('CFG_Layout_' + WHICH[-1])

if MOD == 'm10': plan_m10()
elif LONG: plan_c()
elif WHICH == 'm15_1': plan_a()
elif WHICH == 'm15_3': plan_b('m15_3', 'CFG_Layout_3', 154.74, 154.74, 156.01, 156.80, 17.986, 158.69, 157.65, table=152.00, sofa=149.50)
elif WHICH == 'm16_2': plan_b('m16_2', 'CFG_Layout_2', 155.44, 155.44, 156.81, 157.60, 17.90, 158.03, 159.22, table=152.50, sofa=150.10)
elif MOD == 'm15': plan_b('m15_2', 'CFG_Layout_2', 152.75, 154.74, 156.01, 156.80, 17.986, 158.69, 157.65, sofa=W + .10)
else: plan_b('m16_1', 'CFG_Layout_1', 153.30, 155.44, 156.81, 157.60, 17.90, 158.03, 159.22)
L.export(OUT)
finish_file(OUT, MODEL, more=[os.path.join(DIR, 'modern-proline-11.gltf.json')])
