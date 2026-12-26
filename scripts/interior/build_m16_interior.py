"""Modern 16 ProLine: catalogue details added to the Archicad interior (open living room with the
kitchen island, kitchen, bathroom and utility room are already modelled).

Layout (CAD, bow at low x): living room x 148.45-157.64 (glass bow doors at x 148.45, side windows
x 148.56-153.67 and 156.89-157.45), kitchen on the cross wall x 158.26 facing the bow (tall unit
y 16.37-16.92, 3 × 60 cm modules y 16.92-18.72), island x 156.42-157.02 / y 16.63-18.77, bathroom
x 158.36-160.21 / y 15.98-17.39, utility room and roof stairs y 17.49-19.64, stern doors x 160.21.

Run:  bvenv/bin/python build_m16_interior.py -- <out.gltf>
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import interior_lib as L
from interior_lib import *
from mathutils import Matrix

OUT = sys.argv[-1]
L.set_ceiling(2.41)
C = L.CEIL
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')

def turned(make, angle, about=(0, 0)):
    """Run make() and turn every object it adds by `angle` degrees about the vertical axis
    through `about`: the kits are drawn for a wall along x, Modern 16 has its kitchen along y."""
    before = set(scene.objects)
    make()
    T = Matrix.Translation((about[0], about[1], 0)) @ Matrix.Rotation(math.radians(angle), 4, 'Z') @ Matrix.Translation((-about[0], -about[1], 0))
    for o in scene.objects:
        if o not in before and o.type == 'MESH':
            o.data.transform(T); o.data.update()

# ---------------------------------------------------------------- kitchen (cross wall, facing the bow)
# Drawn in the kit's own frame (u = CAD y, v = -CAD x, fronts facing +v), then turned 90°.
# The CAD sink module (y 18.119-18.719) is cut from the main model by scripts/models/cut_sink.py.
turned(lambda: kitchen_kit(
    mods=[(16.919, 17.519), (17.519, 18.119), (18.119, 18.719)], front_y=-157.636, up_y=-157.636, up_z0=1.50, up_z1=2.34,
    sink=(18.119, 18.719, -158.256, -157.636),
    hob=(17.219, -157.936), hob_z=0.915, oven_mod=0, wall=(16.919, 18.719, -158.256, 0.915, 1.50)), 90)

# ---------------------------------------------------------------- living: bar lamps over the island
turned(lambda: bar_lamps(156.72, 17.70), 90, (156.72, 17.70))

# ---------------------------------------------------------------- curtains, plissés, venetian blinds
window_curtains('Curtain_Bow', 14.96, 19.57, 148.50, 'Y', +1, 'CFG_Curtains_Bow', out=0.09, stack=0.34)
SIDE = (('LivingS', 148.56, 150.99, 14.668, 14.883, 'X', +1), ('LivingS2', 151.24, 153.67, 14.668, 14.883, 'X', +1),
        ('LivingN', 148.56, 150.99, 19.851, 19.636, 'X', -1), ('LivingN2', 151.24, 153.67, 19.851, 19.636, 'X', -1),
        ('KitchenS', 156.89, 157.23, 14.668, 14.883, 'X', +1), ('KitchenN', 157.11, 157.45, 19.851, 19.636, 'X', -1))
for nm, a, b, glass, face, ax, inw in SIDE:
    window_curtains(f'Curtain_{nm}', a, b, glass + inw * 0.007, ax, inw, 'CFG_Curtains_Side')
    plisse(f'Plisse_{nm}', a, b, glass + inw * 0.007, ax, inw, 1.40, 2.05, 'CFG_Plisse')
    venetian(f'Venetian_{nm}', a, b, face, ax, inw, 2.25, 1.15, 'CFG_Venetian', cords='left' if 'N' in nm[-2:] else 'right')
# stern doors (glass x 160.36 / 160.43, inner wall face x 160.207)
window_curtains('Curtain_SternS', 15.08, 15.63, 160.207, 'Y', -1, 'CFG_Curtains_Side')
window_curtains('Curtain_SternN', 18.99, 19.51, 160.207, 'Y', -1, 'CFG_Curtains_Side')
plisse('Plisse_SternS', 15.08, 15.63, 160.35, 'Y', -1, 1.40, 2.05, 'CFG_Plisse')
plisse('Plisse_SternN', 18.99, 19.51, 160.42, 'Y', -1, 1.40, 2.05, 'CFG_Plisse')

# ---------------------------------------------------------------- bathroom: vanity and tap
# The CAD vessel basin stands on a steel shelf (underside 0.90 m) on the north bathroom wall: the
# black steel vanity from the catalogue goes under it and the Lugano Slim mixer in the bathroom-set
# finish replaces the CAD chrome tap (removed by scripts/fixes/strip_cad_basin_taps.py)
from bath_lib import frame, vanity_stand, slim_mixer
PB = frame(wall_y=17.386, along=159.656, out=-1)
vanity_stand(PB, 0.27, 0.46, 0.90, 'INT_Bathroom', name='Wash0')
slim_mixer('Wash0_Tap', PB, 0.04, 0, 1.0, reach=0.13, parent='INT_Bathroom', h=0.18)

# ---------------------------------------------------------------- sockets and switches
plate('Socket_Kitchen', 158.25, 17.82, 1.10, '-x', 2)          # on the kitchen wall panel between hob and sink
plate('Socket_LivingS', 155.20, 14.883, 0.30, '+y', 2)
plate('Socket_LivingN', 155.20, 19.636, 0.30, '-y', 2)
plate('Switch_Bath', 158.86, 15.97, 1.05, '-x')               # on the corner beside the bathroom door

# ---------------------------------------------------------------- skirting, roof, terrace
print('skirting pieces', skirting_from_segments(os.path.join(DATA, 'm16_walls_z003.json'), (148.45, 160.21, 14.88, 19.64), r'^(Tynk|Beton)',
                                                 cuts_path=os.path.join(DATA, 'm16_openings.json')))
# Solar panels on the roof above the living room, where the CAD collectors were (x 148.4-153.4)
solar_panels(148.32, 15.48, 19.00, 2.51, 4, [('CFG_Solar_A', 0, 1), ('CFG_Solar_B', 2, 2), ('CFG_Solar_C', 3, 3)])
helm_positions((146.50, 15.30), (148.80, 15.45))  # bow terrace, south side / inside the front doors, south corner

export(OUT)
