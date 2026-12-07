"""Modern 11 ProLine: catalogue details added to the Archicad interior (which already has
the corner sofa, double bed, kitchen, shower, WC, basin and wardrobe).

Run:  bvenv/bin/python build_m11_interior.py -- <out.gltf>
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from interior_lib import *

OUT = sys.argv[-1]

# ---------------------------------------------------------------- kitchen (south wall, 2 × 60 cm)
kitchen_kit(mods=[(86.029, 86.629), (86.629, 87.229)], front_y=15.461, up_y=15.261, up_z0=1.526, up_z1=2.099,
            sink=(86.029, 86.629, 14.8625, 15.4825),
            hob=(86.93, 15.11), hob_z=0.935, oven_mod=1, wall=(86.029, 87.229, 14.866, 0.935, 1.50))

# ---------------------------------------------------------------- bathroom (north, WC part + shower)
B = 'INT_Bathroom'
TT = 0.008
box('Tiles_W', (87.39, 17.24, 0.0), (87.39 + TT, 18.86, CEIL - 0.01), M['tiles'], B, bevel=0)
# north wall: left free round the full-height window (frame x 88.118 to 88.568, up to 2.10 m)
WIN = (88.118, 88.568, 2.10)
box('Tiles_N1', (87.39, 18.86 - TT, 0.0), (WIN[0], 18.86, CEIL - 0.01), M['tiles'], B, bevel=0)
box('Tiles_N2', (WIN[1], 18.86 - TT, 0.0), (89.64, 18.86, CEIL - 0.01), M['tiles'], B, bevel=0)
box('Tiles_N3', (WIN[0], 18.86 - TT, WIN[2]), (WIN[1], 18.86, CEIL - 0.01), M['tiles'], B, bevel=0)
box('Tiles_E', (89.64 - TT, 17.68, 0.0), (89.64, 18.86, CEIL - 0.01), M['tiles'], B, bevel=0)
box('Tiles_S', (88.04, 17.24, 0.0), (88.78, 17.24 + TT, CEIL - 0.01), M['tiles'], B, bevel=0)
porthole(87.72, 1.45, (('S', 17.138), ('N', 17.262)))
# The CAD basin (70 × 44 cm, on the north wall, underside at 0.865 m) gets the black steel vanity
# from the catalogue under it and the Lugano Slim mixer in the bathroom-set finish (the CAD chrome
# tap is removed from the model by scripts/fixes/strip_cad_basin_taps.py)
from bath_lib import frame, vanity_stand, slim_mixer
PB = frame(wall_y=18.863, along=87.754, out=-1)
vanity_stand(PB, 0.40, 0.66, 0.865, B)
slim_mixer('Wash_Tap', PB, 0.045, 0, 1.0, reach=0.16, parent=B, h=0.19)

# ---------------------------------------------------------------- living (bow)
bar_lamps(85.05, 17.30)
# radiators on the living-room face of the bathroom wall: standard white or the design radiator
radiator_x('Radiator_Living', 17.32, 17.58, 87.29, 0.15, 0.95, -1, 'CFG_Radiator_Std')
design_radiator_x(87.29, 17.33, -1)
# Smart TV 42" (option) on the same wall, facing the sofa
box('TV_Panel', (87.255, 17.66, 1.03), (87.285, 18.60, 1.57), M['black'], 'CFG_TV', bevel=0.004)
box('TV_Screen', (87.252, 17.668, 1.038), (87.256, 18.592, 1.562), M['screen'], 'CFG_TV')
# curtains (bow glass + side windows) and plissé blinds
# bow glass: the same steel wall rod as the side windows, a stack drawn open at each end
window_curtains('Curtain_Bow', 14.99, 18.74, 84.43, 'Y', +1, 'CFG_Curtains_Bow', out=0.09, stack=0.34)
# side windows: curtains on a steel rod fixed to the wall, drawn open at both sides
window_curtains('Curtain_LivingS', 84.45, 85.92, 14.775, 'X', +1, 'CFG_Curtains_Side')
window_curtains('Curtain_LivingN', 84.45, 85.92, 18.955, 'X', -1, 'CFG_Curtains_Side')
window_curtains('Curtain_Bed', 88.47, 89.15, 14.775, 'X', +1, 'CFG_Curtains_Side')
window_curtains('Curtain_BedE', 90.35, 90.66, 14.775, 'X', +1, 'CFG_Curtains_Side')
plisse('Plisse_LivingS', 84.45, 85.92, 14.775, 'X', +1, 1.55, 2.35, 'CFG_Plisse')
plisse('Plisse_LivingN', 84.45, 85.92, 18.955, 'X', -1, 1.55, 2.35, 'CFG_Plisse')
plisse('Plisse_Bed', 88.47, 89.15, 14.775, 'X', +1, 1.55, 2.35, 'CFG_Plisse')
plisse('Plisse_BedE', 90.35, 90.66, 14.775, 'X', +1, 1.55, 2.35, 'CFG_Plisse')
# wooden venetian blinds (option) on the same windows
venetian('Venetian_LivingS', 84.45, 85.92, 14.863, 'X', +1, 2.23, 1.25, 'CFG_Venetian', cords='left')
venetian('Venetian_LivingN', 84.45, 85.92, 18.863, 'X', -1, 2.23, 1.25, 'CFG_Venetian', cords='left')
venetian('Venetian_Bed', 88.47, 89.15, 14.863, 'X', +1, 2.23, 1.25, 'CFG_Venetian')
venetian('Venetian_BedE', 90.35, 90.66, 14.863, 'X', +1, 2.23, 1.25, 'CFG_Venetian')

# ---------------------------------------------------------------- bedroom (south-east, bed head on the west wall)
for nm, y in (('A', 15.05), ('B', 16.05)):
    cyl(f'NightLight_{nm}_Base', (88.232, y, 1.15), 0.04, 0.02, M['black'], 'CFG_Night_Lights', axis='X', segs=24)
    tube(f'NightLight_{nm}_Arm', [(88.24, y, 1.15), (88.32, y, 1.21)], 0.006, M['black'], 'CFG_Night_Lights')
    cyl(f'NightLight_{nm}_Shade', (88.34, y, 1.19), 0.035, 0.07, M['black'], 'CFG_Night_Lights', segs=24, r2=0.025)
    cyl(f'NightLight_{nm}_LED', (88.34, y, 1.154), 0.03, 0.002, M['led'], 'CFG_Night_Lights', segs=24)
# design wall (lamels) behind the bed head
for i in range(int((16.28 - 14.88) / 0.06)):
    y = 14.88 + i * 0.06 + 0.01
    box(f'DesignWall_L{i}', (88.222, y, 0.0), (88.244, y + 0.04, 2.40), M['dwall'], 'CFG_Design_Wall', bevel=0.003)
box('DesignWall_Back', (88.220, 14.87, 0.0), (88.223, 16.28, 2.40), M['dwall'], 'CFG_Design_Wall')
# oil heaters (option): living room on the bathroom wall beside the radiator, bedroom under the window
for i in range(6):
    ya = 17.75 + i * 0.08
    box(f'OilHeater_Living_C{i}', (87.29 - 0.11, ya + 0.006, 0.12), (87.29 - 0.02, ya + 0.074, 0.70), M['white'], 'CFG_Oil_Heaters', bevel=0.03, segs=3)
for i in range(6):
    xa = 89.50 + i * 0.08
    box(f'OilHeater_Bed_C{i}', (xa + 0.006, 14.87 + 0.02, 0.12), (xa + 0.074, 14.87 + 0.11, 0.70), M['white'], 'CFG_Oil_Heaters', bevel=0.03, segs=3)

# ---------------------------------------------------------------- sockets, switches, skirting
plate('Switch_Bath', 88.25, 17.138, 1.05, '-y')
plate('Socket_Sofa', 87.29, 17.20, 0.30, '-x', 2)
plate('Socket_Kitchen', 87.15, 14.872, 1.10, '+y', 2)
plate('Switch_Bed', 88.232, 16.20, 1.05, '+x')        # beside the bedroom door, handle side
plate('Socket_Bed', 88.232, 14.95, 0.45, '+x')

# ---------------------------------------------------------------- skirting, roof, terrace
print('skirting pieces', skirting_from_segments(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'm11_walls_z003.json'), (84.30, 91.70, 14.80, 19.02), r'^(Tynk|Beton)', cuts_path=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'm11_openings.json')))
solar_panels(84.23, 14.65, 19.07, 2.51, 4, [('CFG_Solar_A', 0, 1), ('CFG_Solar_B', 2, 2), ('CFG_Solar_C', 3, 3)])
solar_panels(84.23, 14.65, 19.07, 2.51, 5, [('CFG_Solar_X', 4, 4)])
helm_positions((82.75, 15.30), (84.65, 15.25))   # bow terrace, south side / inside the front doors, south corner

export(OUT)
