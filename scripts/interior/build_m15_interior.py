"""Modern 15 ProLine: catalogue details added to the Archicad/IFC interior (fitted bamboo
beds, desk, green bench, wardrobes, two bathrooms and the kitchen are already modelled).

Run:  bvenv/bin/python build_m15_interior.py -- <out.gltf>
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import interior_lib as L
from interior_lib import *

OUT = sys.argv[-1]
L.set_ceiling(2.24)                       # Modern 15: lower ceiling
C = L.CEIL

# ---------------------------------------------------------------- kitchen (south wall, 3 × 60 cm)
kitchen_kit(mods=[(153.141, 153.741), (153.741, 154.341), (154.341, 154.941)], front_y=15.481, up_y=15.281, up_z0=1.526, up_z1=2.339,
            sink=(153.1406, 153.7406, 14.8832, 15.5032),
            hob=(154.64, 15.18), hob_z=0.945, oven_mod=2, wall=(153.141, 154.941, 14.886, 0.945, 1.50))

# ---------------------------------------------------------------- living (bow): bar lamps, curtains, blinds
bar_lamps(149.65, 17.25)
curtain('Curtain_BowS', 14.98, 15.33, 148.56, 'Y', 'CFG_Curtains_Bow')
curtain('Curtain_BowN', 19.20, 19.55, 148.56, 'Y', 'CFG_Curtains_Bow')
curtain_track('Curtain_TrackBow', 14.92, 19.60, 148.555, 'Y', C - 0.025, 'CFG_Curtains_Bow')
# side windows: curtains on a steel rod fixed to the wall, drawn open at both sides
window_curtains('Curtain_LivingS', 148.51, 150.79, 14.675, 'X', +1, 'CFG_Curtains_Side')
window_curtains('Curtain_LivingN', 148.51, 150.79, 19.845, 'X', -1, 'CFG_Curtains_Side')
window_curtains('Curtain_S2', 151.64, 152.34, 14.685, 'X', +1, 'CFG_Curtains_Side')
window_curtains('Curtain_N2', 151.64, 152.34, 19.835, 'X', -1, 'CFG_Curtains_Side')
plisse('Plisse_LivingS', 148.51, 150.79, 14.675, 'X', +1, 1.45, C - 0.06, 'CFG_Plisse')
plisse('Plisse_LivingN', 148.51, 150.79, 19.845, 'X', -1, 1.45, C - 0.06, 'CFG_Plisse')
plisse('Plisse_S2', 151.64, 152.34, 14.685, 'X', +1, 1.45, C - 0.06, 'CFG_Plisse')
plisse('Plisse_N2', 151.64, 152.34, 19.835, 'X', -1, 1.45, C - 0.06, 'CFG_Plisse')
# wooden venetian blinds (option) on the same windows
venetian('Venetian_LivingS', 148.51, 150.79, 14.675, 'X', +1, C - 0.015, 1.15, 'CFG_Venetian', cords='left')
venetian('Venetian_LivingN', 148.51, 150.79, 19.845, 'X', -1, C - 0.015, 1.15, 'CFG_Venetian', cords='left')
venetian('Venetian_S2', 151.64, 152.34, 14.685, 'X', +1, C - 0.015, 1.15, 'CFG_Venetian')
venetian('Venetian_N2', 151.64, 152.34, 19.835, 'X', -1, C - 0.015, 1.15, 'CFG_Venetian')

# ---------------------------------------------------------------- sockets and switches
plate('Socket_Kitchen', 154.85, 14.892, 1.10, '+y', 2)
plate('Socket_Kitchen2', 153.25, 14.892, 1.10, '+y', 2)

# ---------------------------------------------------------------- skirting, roof, terrace
print('skirting pieces', skirting_from_segments(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'm15_walls_z003.json'), (148.35, 159.35, 14.84, 19.70), r'^(Tynk|Beton)', cuts_path=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'm15_openings.json')))
solar_panels(148.26, 15.48, 19.00, 2.51, 4, [('CFG_Solar_A', 0, 1), ('CFG_Solar_B', 2, 2), ('CFG_Solar_C', 3, 3)])
solar_panels(148.26, 15.48, 19.00, 2.51, 5, [('CFG_Solar_X', 4, 4)])
helm_positions((146.50, 15.30), (148.80, 15.45))  # bow terrace, south side / inside the front doors, south corner

export(OUT)
