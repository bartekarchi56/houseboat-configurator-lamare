"""Modern 11 ProLine: interior parts that every layout shares (living-room window coverings, roof
solar panels, steering console). Rooms, kitchen, bathroom and bedrooms are in build_m11_layouts.py.

Run:  bvenv/bin/python build_m11_interior.py -- <out.gltf>
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from interior_lib import *

OUT = sys.argv[-1]
# curtains (bow glass + side windows) on steel wall rods, plissé and wooden venetian blinds
window_curtains('Curtain_Bow', 14.99, 18.74, 84.43, 'Y', +1, 'CFG_Curtains_Bow', out=0.09, stack=0.34)
window_curtains('Curtain_LivingS', 84.45, 85.92, 14.775, 'X', +1, 'CFG_Curtains_Side')
window_curtains('Curtain_LivingN', 84.45, 85.92, 18.955, 'X', -1, 'CFG_Curtains_Side')
plisse('Plisse_LivingS', 84.45, 85.92, 14.775, 'X', +1, 1.55, 2.35, 'CFG_Plisse')
plisse('Plisse_LivingN', 84.45, 85.92, 18.955, 'X', -1, 1.55, 2.35, 'CFG_Plisse')
venetian('Venetian_LivingS', 84.45, 85.92, 14.863, 'X', +1, 2.23, 1.25, 'CFG_Venetian', cords='left')
venetian('Venetian_LivingN', 84.45, 85.92, 18.863, 'X', -1, 2.23, 1.25, 'CFG_Venetian', cords='left')
solar_panels(84.23, 14.65, 19.07, 2.51, 4, [('CFG_Solar_A', 0, 1), ('CFG_Solar_B', 2, 2), ('CFG_Solar_C', 3, 3)])
solar_panels(84.23, 14.65, 19.07, 2.51, 5, [('CFG_Solar_X', 4, 4)])
helm_positions((82.75, 15.30), (84.65, 15.25))   # bow terrace, south side / inside the front doors, south corner

export(OUT)
