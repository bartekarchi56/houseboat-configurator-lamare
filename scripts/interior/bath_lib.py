"""Bathroom pieces in more detail: steel washstand with a solid-surface basin and a slim
mixer, and the three catalogue toilets (wall-hung, electric, Cinderella incinerating).

Every piece is built in a local frame and placed with P(u, v, z):
  u = distance out from the wall the piece stands against, v = across that wall, z = up.
"""
import math
import bmesh
from mathutils import Vector
from interior_lib import M, mat, box, cyl, tube, finish, _loft, rr_loop


def frame(wall_x=None, wall_y=None, along=0.0, out=+1):
    """P(u, v, z) for a piece against a wall: wall_x = the wall is at that x (u runs along ±x),
    wall_y = the wall is at that y (u runs along ±y). along = centre on the other axis."""
    if wall_x is not None:
        return lambda u, v, z: Vector((wall_x + out * u, along + v, z))
    return lambda u, v, z: Vector((along + v, wall_y + out * u, z))


def _box(name, P, u0, u1, v0, v1, z0, z1, material, parent, bevel=0.003):
    a, b = P(u0, v0, z0), P(u1, v1, z1)
    return box(name, tuple(min(a[i], b[i]) for i in range(3)), tuple(max(a[i], b[i]) for i in range(3)), material, parent, bevel=bevel)


def _slab(name, P, sections, material, parent):
    """Rounded slab from (z, cu, du, dv, r) sections, both ends capped."""
    return _loft(name, sections, material, parent, P)


def _tube(name, P, pts, r, material, parent):
    return tube(name, [tuple(P(*p)) for p in pts], r, material, parent)


# ---------------------------------------------------------------- washstand
def washstand(P, depth, width, parent, logo=True):
    """Black steel stand (4 square legs, top frame, shelf tray with a lip), white solid-surface
    basin 12 cm thick with a soft rectangular bowl and a deck for the tap, slim mixer, waste."""
    top_z = 0.80
    vanity_stand(P, depth, width, top_z, parent, logo=logo)
    # basin: solid surface, rounded corners, bowl carved in front of a 7 cm deck
    from interior_lib import carve
    bz0, bz1 = top_z, top_z + 0.12
    o = finish(_bm_rr(P, depth / 2, 0, depth + 0.02, width + 0.02, 0.035, bz0, bz1), 'Wash_Basin', M['ceramic'], parent)
    bowl_u = 0.07 + (depth - 0.07) / 2 + 0.005
    cut = _bm_rr(P, bowl_u, 0, depth - 0.07 - 0.03, width - 0.05, 0.06, bz1 - 0.085, bz1 + 0.05, bevel_bottom=0.03)
    carve(o, [cut])
    cyl('Wash_Waste', tuple(P(bowl_u, 0, bz1 - 0.084)), 0.019, 0.003, M['steel'], parent, segs=24)
    slim_mixer('Wash_Tap', P, 0.035, 0, bz1, reach=bowl_u - 0.035, parent=parent)
    return bz1


def vanity_stand(P, depth, width, top_z, parent, logo=True, name='Wash'):
    """The black steel vanity under a basin: 4 square legs on round feet, a frame just under the
    basin (top_z = basin underside), a second frame round a shelf tray 30 cm up, a towel bar in
    the bathroom-set finish across the front and the small La Mare plate on the front rail."""
    black, leg = M['black'], 0.018
    us, vs = (0.015, depth - 0.015), (-width / 2 + 0.015, width / 2 - 0.015)
    for i, u in enumerate(us):
        for j, v in enumerate(vs):
            _box(f'{name}_Leg{i}{j}', P, u - leg / 2, u + leg / 2, v - leg / 2, v + leg / 2, 0.0, top_z, black, parent, bevel=0.002)
            cyl(f'{name}_Foot{i}{j}', tuple(P(u, v, 0.004)), 0.012, 0.008, M['black'], parent, segs=16)
    for k, z in enumerate((top_z - 0.03, 0.30)):          # rails under the basin and round the shelf
        _box(f'{name}_RailF{k}', P, depth - 0.015 - leg / 2, depth - 0.015 + leg / 2, vs[0], vs[1], z, z + 0.022, black, parent, bevel=0.002)
        _box(f'{name}_RailB{k}', P, 0.015 - leg / 2, 0.015 + leg / 2, vs[0], vs[1], z, z + 0.022, black, parent, bevel=0.002)
        for j, v in enumerate(vs):
            _box(f'{name}_RailS{k}{j}', P, us[0], us[1], v - leg / 2, v + leg / 2, z, z + 0.022, black, parent, bevel=0.002)
    # shelf tray: plate with an upstand on all four sides
    _box(f'{name}_Shelf', P, 0.024, depth - 0.024, vs[0] + 0.009, vs[1] - 0.009, 0.30, 0.31, black, parent, bevel=0.002)
    # towel bar across the front, under the basin
    _tube(f'{name}_TowelBar', P, [(depth - 0.015, vs[0] + 0.02, top_z - 0.10), (depth + 0.035, vs[0] + 0.03, top_z - 0.10),
                               (depth + 0.035, vs[1] - 0.03, top_z - 0.10), (depth - 0.015, vs[1] - 0.02, top_z - 0.10)], 0.006, M['bathfit'], parent)
    if logo:   # small La Mare plate on the front rail, in the stand's black with a fine rim
        _box(f'{name}_Logo', P, depth - 0.006, depth + 0.003, -0.05, 0.05, top_z - 0.028, top_z - 0.012, M['bathfit'], parent, bevel=0.001)


def _bm_rr(P, cu, cv, du, dv, r, z0, z1, bevel_bottom=0.0):
    """Rounded rectangle prism in the local frame (u, v), as a bmesh."""
    bm = bmesh.new()
    loop = rr_loop(cu, cv, du, dv, r)
    f = bm.faces.new([bm.verts.new(tuple(P(u, v, z0))) for u, v in loop])
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, 0, z1 - z0), verts=[v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel_bottom:
        bmesh.ops.bevel(bm, geom=[e for e in bm.edges if all(abs(v.co.z - z0) < 1e-6 for v in e.verts)],
                        offset=bevel_bottom, segments=4, profile=0.5, affect='EDGES', clamp_overlap=True)
    return bm


def slim_mixer(name, P, u, v, z, reach, parent, h=0.27):
    """Lugano Slim style: round base, slim column, smooth bend into a spout over the bowl,
    aerator, lever on the side. MAT_Bath_Fitting (black or gold with the bathroom set)."""
    fit = M['bathfit']
    cyl(f'{name}_Base', tuple(P(u, v, z + 0.006)), 0.024, 0.012, fit, parent, segs=32, bevel=0.002)
    r = 0.045                                            # bend radius
    pts = [(u, v, z + 0.01), (u, v, z + h - r)]
    for k in range(1, 9):
        a = math.radians(90 * k / 8)
        pts.append((u + r - r * math.cos(a), v, z + h - r + r * math.sin(a)))
    pts.append((u + reach - 0.012, v, z + h))
    _tube(f'{name}_Body', P, pts, 0.011, fit, parent)
    cyl(f'{name}_Aerator', tuple(P(u + reach - 0.008, v, z + h - 0.012)), 0.0125, 0.03, fit, parent, segs=24)
    cyl(f'{name}_Outlet', tuple(P(u + reach - 0.008, v, z + h - 0.028)), 0.009, 0.003, M['black'], parent, segs=20)
    # lever: short stub on the right of the column, handle pointing forward
    _tube(f'{name}_LeverStub', P, [(u, v + 0.01, z + 0.15), (u, v + 0.03, z + 0.15)], 0.008, fit, parent)
    _tube(f'{name}_Lever', P, [(u, v + 0.03, z + 0.15), (u + 0.05, v + 0.03, z + 0.165)], 0.0045, fit, parent)


# ---------------------------------------------------------------- toilets
def _seat_and_lid(name, P, u0, z, length, width, parent, seat=M['ceramic'] if 'ceramic' in M else None, hinge_u=None):
    """Seat ring and closed lid (soft-close), on a rim at height z; u0 = back of the seat."""
    sec = lambda zz, sh: (zz, u0 + length / 2 - sh / 2, length - sh, width - sh, (width - sh) / 2 - 0.01)
    _slab(f'{name}_Seat', P, [sec(z, 0.0), sec(z + 0.022, 0.006)], seat, parent)
    _slab(f'{name}_Lid', P, [sec(z + 0.022, 0.004), sec(z + 0.045, 0.02)], seat, parent)
    hu = u0 + 0.025 if hinge_u is None else hinge_u
    for s in (-1, 1):
        cyl(f'{name}_Hinge{s}', tuple(P(hu, s * 0.075, z + 0.02)), 0.011, 0.03, M['steel'], parent, axis='Z', segs=16)


def toilet_wall_hung(P, parent, prewall_w=0.60, prewall_d=0.12):
    """Rimless wall-hung bowl on a concealed frame: tiled pre-wall to 1.12 m with a shelf top,
    dual flush plate, egg-shaped bowl (36 x 53 cm) on a slim neck, seat and closed lid."""
    _box('WCW_Prewall', P, 0.0, prewall_d, -prewall_w / 2, prewall_w / 2, 0.0, 1.12, M['tiles'], parent, bevel=0.004)
    _box('WCW_PrewallTop', P, -0.002, prewall_d + 0.01, -prewall_w / 2 - 0.005, prewall_w / 2 + 0.005, 1.12, 1.135, M['ceramic'], parent, bevel=0.003)
    # flush plate with two rectangular buttons
    _box('WCW_Plate', P, prewall_d, prewall_d + 0.007, -0.123, 0.123, 0.88, 1.045, M['bathfit'], parent, bevel=0.003)
    _box('WCW_BtnL', P, prewall_d + 0.006, prewall_d + 0.011, -0.110, -0.004, 0.895, 1.030, M['bathfit'], parent, bevel=0.002)
    _box('WCW_BtnR', P, prewall_d + 0.006, prewall_d + 0.011, 0.004, 0.110, 0.895, 1.030, M['bathfit'], parent, bevel=0.002)
    u0 = prewall_d
    # bowl: lofted from the narrow underside to the rim
    _slab('WCW_Bowl', P, [
        (0.30, u0 + 0.16, 0.30, 0.24, 0.10),
        (0.33, u0 + 0.22, 0.42, 0.31, 0.14),
        (0.37, u0 + 0.255, 0.50, 0.35, 0.17),
        (0.395, u0 + 0.265, 0.53, 0.36, 0.175)], M['ceramic'], parent)
    _box('WCW_Back', P, u0, u0 + 0.10, -0.165, 0.165, 0.27, 0.395, M['ceramic'], parent, bevel=0.03)
    _seat_and_lid('WCW', P, u0 + 0.005, 0.395, 0.52, 0.355, parent)


def toilet_electric(P, parent):
    """Compact electric marine toilet (macerator, 24 V / 230 V): floor-standing bowl on a pump
    base, small rear housing with the motor, seat and closed lid, two-button wall switch."""
    _slab('WCE_Pump', P, [(0.0, 0.11, 0.20, 0.30, 0.06), (0.24, 0.11, 0.20, 0.28, 0.06)], M['ceramic'], parent)
    _slab('WCE_Base', P, [
        (0.0, 0.31, 0.30, 0.26, 0.10),
        (0.18, 0.31, 0.28, 0.24, 0.09),
        (0.28, 0.31, 0.40, 0.33, 0.14),
        (0.36, 0.30, 0.50, 0.37, 0.17),
        (0.38, 0.295, 0.51, 0.37, 0.175)], M['ceramic'], parent)
    _slab('WCE_Motor', P, [(0.24, 0.10, 0.18, 0.26, 0.05), (0.44, 0.10, 0.18, 0.26, 0.05)], M['ceramic'], parent)
    cyl('WCE_Inlet', tuple(P(0.005, 0.10, 0.12)), 0.018, 0.03, M['steel'], parent, axis='Y' if abs(P(0, 1, 0).y - P(0, 0, 0).y) < 0.5 else 'X', segs=16)
    _seat_and_lid('WCE', P, 0.045, 0.38, 0.50, 0.36, parent)
    # wall switch: plate with two buttons, beside the toilet
    _box('WCE_Switch', P, 0.0, 0.012, -0.36, -0.28, 0.92, 1.04, M['socket'], parent, bevel=0.004)
    _box('WCE_SwBtn1', P, 0.010, 0.016, -0.345, -0.295, 0.99, 1.025, M['ceramic'], parent, bevel=0.002)
    _box('WCE_SwBtn2', P, 0.010, 0.016, -0.345, -0.295, 0.94, 0.975, M['ceramic'], parent, bevel=0.002)


def toilet_cinderella(P, parent, ceiling=2.41):
    """Cinderella incinerating toilet (Standard / Comfort, as the catalogue photo): square white
    moulded body 39 x 60 cm that narrows towards a thin black base, flat square white lid with a
    shadow gap, control strip with blue LEDs across the top at the back. (The flue is left out: it runs
    hidden in the wall in the configurator view.)"""
    W, D, H = 0.39, 0.60, 0.505
    _slab('WCC_Plinth', P, [(0.0, 0.30, 0.50, 0.35, 0.09), (0.022, 0.30, 0.50, 0.35, 0.09)], M['black'], parent)
    _slab('WCC_Body', P, [
        (0.022, 0.29, 0.48, 0.345, 0.09),
        (0.12, 0.29, 0.48, 0.35, 0.085),
        (0.24, 0.295, 0.50, 0.36, 0.07),     # the waist: the front swells out towards the top
        (0.33, 0.30, 0.56, 0.38, 0.045),
        (0.38, 0.30, D, W, 0.03),
        (H - 0.004, 0.30, D, W, 0.025),
        (H, 0.30, D - 0.006, W - 0.006, 0.022)], M['ceramic'], parent)
    # flat square lid with a dark shadow gap under it, hinged behind at the control strip
    _slab('WCC_Gap', P, [(H - 0.001, 0.36, 0.47, W - 0.02, 0.02), (H + 0.004, 0.36, 0.47, W - 0.02, 0.02)], M['drain'], parent)
    _slab('WCC_Lid', P, [(H + 0.004, 0.36, 0.475, W - 0.008, 0.022), (H + 0.026, 0.36, 0.475, W - 0.008, 0.022),
                          (H + 0.032, 0.355, 0.46, W - 0.02, 0.016)], M['ceramic'], parent)
    _box('WCC_LidGrip', P, 0.585, 0.598, -0.06, 0.06, H + 0.006, H + 0.014, M['drain'], parent, bevel=0.002)
    # control strip at the back of the top: dark glass with buttons and blue status LEDs
    _box('WCC_Strip', P, 0.035, 0.115, -W / 2 + 0.03, 0.07, H, H + 0.016, M['screen'], parent, bevel=0.003)
    for k, vv in enumerate((-0.13, -0.10, -0.07, -0.04)):
        cyl(f'WCC_Led{k}', tuple(P(0.08, vv, H + 0.0165)), 0.0045, 0.0015, M['acdisp'], parent, axis='Z', segs=12)
    for k, vv in enumerate((0.0, 0.035)):
        cyl(f'WCC_Button{k}', tuple(P(0.075, vv, H + 0.017)), 0.009, 0.003, M['steel'], parent, axis='Z', segs=20)


def vanity_cabinet(P, depth, width, top_z, parent, bottom=0.30, name='Wash'):
    """The white glossy cabinet under a basin (Apart boats, 60 x 32 cm on the order form): hung on the wall, a carcass
    with two doors, 3 mm gaps and a slim bar handle on each door. top_z = basin underside."""
    white, g = mat('MAT_Vanity_White', '#f6f6f4', .10), .003
    w, d = width / 2, depth - .019
    _box(f'{name}_Cab', P, 0.0, d, -w, w, bottom, top_z, white, parent, bevel=.0015)
    _box(f'{name}_Gap', P, d - .001, d + .0015, -w + .004, w - .004, bottom + .004, top_z - .004, M['black'], parent, bevel=0)
    for s in (-1, 1):
        a, b = sorted((s * g / 2, s * w))
        _box(f'{name}_Door{s}', P, d + .0015, d + .019, a, b, bottom, top_z - g, white, parent, bevel=.0015)
        h = s * .035
        _tube(f'{name}_Pull{s}', P, [(d + .019, h, top_z - .07), (d + .040, h, top_z - .07), (d + .040, h, top_z - .21), (d + .019, h, top_z - .21)], .005, M['bathfit'], parent)
