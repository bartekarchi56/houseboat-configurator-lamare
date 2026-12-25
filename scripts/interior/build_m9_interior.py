"""Modern 9 ProLine: catalogue details added to the Archicad interior (which already has the sofa,
double bed, kitchen, shower, WC, basin and wardrobe).

Layout (CAD, bow at low x): living x 162.72-164.92 (sofa on the north wall), kitchen on the south
wall x 164.06-165.86 (3 × 60 cm), bathroom x 165.02-166.39 / y 16.46-17.73 (door in its south wall),
bedroom x 165.96-167.93 behind a folding door, stern door x 168.18.

Run:  bvenv/bin/python build_m9_interior.py -- <out.gltf>
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import interior_lib
from interior_lib import *

OUT = sys.argv[-1]
interior_lib.set_ceiling(2.21)
CEIL = interior_lib.CEIL
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')

# ---------------------------------------------------------------- kitchen (south wall, 3 × 60 cm)
# the CAD sink module (x 164.664-165.264) is cut from the main model by scripts/models/cut_sink.py
kitchen_kit(mods=[(164.064, 164.664), (164.664, 165.264), (165.264, 165.864)], front_y=15.461, up_y=15.261, up_z0=1.50, up_z1=2.20,
            sink=(164.664, 165.264, 14.8625, 15.4825),
            hob=(165.564, 15.155), hob_z=0.915, oven_mod=2, wall=(164.064, 165.864, 14.866, 0.935, 1.50, (164.40, 165.55, 0.985, 1.365)))

# ---------------------------------------------------------------- bathroom (x 165.02-166.39, y 16.46-17.73)
B = 'INT_Bathroom'
TT = 0.008
BX0, BX1, BY0, BY1 = 165.019, 166.387, 16.459, 17.726
box('Tiles_W', (BX0, BY0, 0.0), (BX0 + TT, BY1, CEIL - 0.01), M['tiles'], B, bevel=0)
box('Tiles_N', (BX0, BY1 - TT, 0.0), (BX1, BY1, CEIL - 0.01), M['tiles'], B, bevel=0)
box('Tiles_E', (BX1 - TT, BY0, 0.0), (BX1, BY1, CEIL - 0.01), M['tiles'], B, bevel=0)
box('Tiles_S', (165.80, BY0, 0.0), (BX1, BY0 + TT, CEIL - 0.01), M['tiles'], B, bevel=0)      # east of the door
box('Tiles_SD', (BX0, BY0, 2.08), (165.80, BY0 + TT, CEIL - 0.01), M['tiles'], B, bevel=0)     # over the door
porthole(165.42, 1.45, (('S', 16.359), ('N', 16.459)))
# The CAD basin (55 × 55 cm on the north wall, underside 0.86 m) gets the black steel vanity under it
# and the Lugano Slim mixer in the bathroom-set finish
from bath_lib import frame, vanity_stand, slim_mixer
PB = frame(wall_y=BY1, along=165.312, out=-1)
vanity_stand(PB, 0.50, 0.50, 0.86, B)
slim_mixer('Wash_Tap', PB, 0.045, 0, 1.0, reach=0.16, parent=B, h=0.19)

# ---------------------------------------------------------------- living (bow)
bar_lamps(163.35, 15.35)      # over the dining table at the south living-room window
# bathroom wall, living-room face (x 164.919): radiator low down, Smart TV (option) above it
radiator_x('Radiator_Living', 16.45, 16.71, 164.919, 0.15, 0.95, -1, 'CFG_Radiator_Std')
design_radiator_x(164.919, 16.46, -1, z1=0.98)
box('TV_Panel', (164.884, 16.58, 1.07), (164.914, 17.50, 1.60), M['black'], 'CFG_TV', bevel=0.004)
box('TV_Screen', (164.881, 16.588, 1.078), (164.885, 17.492, 1.592), M['screen'], 'CFG_TV')
# curtains: bow glass (fixed pane + sliding door) and the side windows
window_curtains('Curtain_Bow', 14.92, 17.70, 162.74, 'Y', +1, 'CFG_Curtains_Bow', out=0.09, stack=0.30)
window_curtains('Curtain_LivingS', 162.76, 163.99, 14.775, 'X', +1, 'CFG_Curtains_Side')
window_curtains('Curtain_LivingN', 162.75, 163.98, 17.813, 'X', -1, 'CFG_Curtains_Side')
window_curtains('Curtain_Bed', 167.52, 167.90, 14.775, 'X', +1, 'CFG_Curtains_Side')
window_curtains('Curtain_Stern', 14.95, 15.37, 168.04, 'Y', -1, 'CFG_Curtains_Side')
# (glass line, inner wall face): the stern wall is deeper than the side walls
for nm, a, b, wall, face, ax, inw in (('LivingS', 162.76, 163.99, 14.775, 14.863, 'X', +1), ('LivingN', 162.75, 163.98, 17.813, 17.726, 'X', -1),
                                      ('Bed', 167.52, 167.90, 14.775, 14.863, 'X', +1), ('Stern', 14.95, 15.37, 168.04, 167.933, 'Y', -1)):
    plisse(f'Plisse_{nm}', a, b, wall, ax, inw, 1.40, 2.10, 'CFG_Plisse')
    venetian(f'Venetian_{nm}', a, b, face, ax, inw, 2.10, 1.20, 'CFG_Venetian', cords='left' if nm.startswith('Living') else 'right')

# ---------------------------------------------------------------- bedroom (bed head on the north wall)
for nm, x in (('A', 166.33), ('B', 167.57)):
    cyl(f'NightLight_{nm}_Base', (x, 17.722, 1.15), 0.04, 0.02, M['black'], 'CFG_Night_Lights', axis='Y', segs=24)
    tube(f'NightLight_{nm}_Arm', [(x, 17.712, 1.15), (x, 17.632, 1.21)], 0.006, M['black'], 'CFG_Night_Lights')
    cyl(f'NightLight_{nm}_Shade', (x, 17.612, 1.19), 0.035, 0.07, M['black'], 'CFG_Night_Lights', segs=24, r2=0.025)
    cyl(f'NightLight_{nm}_LED', (x, 17.612, 1.154), 0.03, 0.002, M['led'], 'CFG_Night_Lights', segs=24)
# design wall (lamels) behind the bed head
for i in range(int((167.93 - 166.49) / 0.06)):
    x = 166.49 + i * 0.06 + 0.01
    box(f'DesignWall_L{i}', (x, 17.682, 0.0), (x + 0.04, 17.704, CEIL - 0.01), M['dwall'], 'CFG_Design_Wall', bevel=0.003)
box('DesignWall_Back', (166.48, 17.703, 0.0), (167.93, 17.706, CEIL - 0.01), M['dwall'], 'CFG_Design_Wall')
# oil heaters (option): living room on the bathroom wall behind the sofa end, bedroom on the south wall
for i in range(6):
    ya = 17.00 + i * 0.08
    box(f'OilHeater_Living_C{i}', (164.919 - 0.11, ya + 0.006, 0.12), (164.919 - 0.02, ya + 0.074, 0.70), M['white'], 'CFG_Oil_Heaters', bevel=0.03, segs=3)
for i in range(6):
    xa = 166.80 + i * 0.08
    box(f'OilHeater_Bed_C{i}', (xa + 0.006, 14.863 + 0.02, 0.12), (xa + 0.074, 14.863 + 0.11, 0.70), M['white'], 'CFG_Oil_Heaters', bevel=0.03, segs=3)

# ---------------------------------------------------------------- sockets, switches
plate('Switch_Bath', 165.90, 16.359, 1.05, '-y')
plate('Socket_Sofa', 164.919, 16.85, 0.30, '-x', 2)
plate('Socket_Kitchen', 164.214, 14.872, 1.28, '+y', 2)       # beside the window, above the microwave's place
plate('Switch_Bed', 165.963, 16.25, 1.05, '+x')        # beside the folding door
plate('Socket_Bed', 166.43, 17.726, 0.45, '-y')

# ---------------------------------------------------------------- skirting, roof, terrace
print('skirting pieces', skirting_from_segments(os.path.join(DATA, 'm9_walls_z003.json'), (162.70, 168.20, 14.85, 17.74), r'^(Tynk|Beton)',
                                                 cuts_path=os.path.join(DATA, 'm9_openings.json')))
# Solar panels. Standard place: in the frame of the roof over the bow terrace (as on the built
# boats), CFG_Solar_A > CFG_Solar_Bow. With the roof slats there, the same panels go onto the roof,
# on its bow half beside the roof terrace (CFG_Solar_A > CFG_Solar_Up, shown by the slats option).
# Electric package: B and C add panels on the roof bow half.
def panel(name, x0, x1, y0, y1, z, parent):
    if z > 2.54:    # on the roof: two low rails under the panel
        for xr in (x0 + 0.25, x1 - 0.29): box(f'{name}_Rail{xr:.2f}', (xr, y0, z - 0.04), (xr + 0.04, y1, z), M['solarframe'], parent, bevel=0.003)
    box(f'{name}_Frame', (x0, y0, z), (x1, y1, z + 0.035), M['solarframe'], parent, bevel=0.004)
    box(f'{name}_Cells', (x0 + 0.02, y0 + 0.02, z + 0.035), (x1 - 0.02, y1 - 0.02, z + 0.038), M['solarcell'], parent, bevel=0)
group('CFG_Solar_A'); group('CFG_Solar_Bow', 'CFG_Solar_A'); group('CFG_Solar_Up', 'CFG_Solar_A')
for i, (y0, y1) in enumerate(((15.16, 16.27), (16.29, 17.40))):       # bow roof opening x 160.82-162.52, y 15.11-17.45
    panel(f'SolarBow{i}', 160.86, 162.48, y0, y1, 2.522, 'CFG_Solar_Bow')
# visible roof sheet of the bow half (measured in the viewer): x 162.66-165.26, y 14.66-17.94, centre (163.96, 16.30)
RX0, RX1 = 163.10, 164.82                                   # 1.72 m panels, centred along the boat
ROWS2 = [(15.21, 16.29), (16.31, 17.39)]                    # two 1.08 m rows centred across the boat
ROWS3 = [(14.69, 15.75), (15.77, 16.83), (16.85, 17.91)]    # electric package: three 1.06 m rows, centred
for k, (y0, y1) in enumerate(ROWS2):
    panel(f'SolarUp{k}', RX0, RX1, y0, y1, 2.56, 'CFG_Solar_Up')
    panel(f'SolarB{k}', RX0, RX1, y0, y1, 2.56, 'CFG_Solar_B')
for k, (y0, y1) in enumerate(ROWS3):
    panel(f'SolarC{k}', RX0, RX1, y0, y1, 2.56, 'CFG_Solar_C')

helm_positions((161.25, 15.10), (163.15, 15.10))   # bow terrace, south side / inside the front doors, south corner

export(OUT)
