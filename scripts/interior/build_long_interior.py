"""Modern 12 and 14 ProLine: interior parts every plan shares (curtain on the bow glass, solar panels on the roof,
steering console), as on the Modern 11 (build_m11_interior.py). The side windows come with the plans.

Run:  bvenv/bin/python build_long_interior.py -- <out.gltf>        (the same file serves both boats)
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from interior_lib import *

window_curtains('Curtain_Bow', 14.99, 18.74, 84.43, 'Y', +1, 'CFG_Curtains_Bow', out=0.09, stack=0.34)
solar_panels(84.23, 14.65, 19.07, 2.51, 4, [('CFG_Solar_A', 0, 1), ('CFG_Solar_B', 2, 2), ('CFG_Solar_X', 3, 3)])        # no electric package here, so no group C
helm_positions((82.75, 15.30), (84.65, 15.25))
export(sys.argv[-1])
