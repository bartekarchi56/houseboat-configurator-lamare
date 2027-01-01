"""Apart L, refreshed: hull, house and roof of the houseboat, drawn from the order form (sheet "Apart L") with the
agreed new look: straight house, level boards, round windows, soft terrace corners and a roof edge that follows them.

Own CAD frame (metres): origin in the middle of the deck, bow at LOW x, y to starboard, z up, deck at 0.
In the configurator: x = -x, z = y, height = z + 1.07 (transform at: [0, 0] in config/models/apart-l.js).
Sizes read from the plan (1 px = 1 cm): deck 10.80 x 4.25, house 7.20 x 3.90, stern deck 1.20, front terrace 2.40.

Run:  bvenv/bin/python build_apart_l.py -- <out.gltf>
"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'interior'))
from interior_lib import *
import interior_lib as L

OUT = sys.argv[-1]
F, K, W, B = -2.97, 4.23, 1.95, 2.125          # front and stern wall, half widths of house and deck
H, TOP = 2.18, 2.41                            # under the roof (= ceiling), top of the roof
GX = -0.26                                     # from here to the bow the sides are glass
Z = -0.012                                     # decking, a touch below the floor inside
PORTS = {-1: (3.285, 0.535), 1: (3.645, 1.735)}        # round windows, 60 cm: port, starboard
PZ, PR = 1.45, 0.30
DOOR = (-0.085, 0.585, 2.08)                   # stern door

BOARD = mat('MAT_Cabin_Cladding', '#dcdcd6', .6); GROOVE = mat('MAT_Cladding_Groove', '#55564f', .9)
WALL = mat('Tynk szlachetny - Biały gładki', '#bcb8b2', .92); EDGE = mat('MAT_Frame', '#1b1e20', .5, .2)
BLACK = EDGE; GLASS = mat('Szkło - Czyste Szybkie', '#dfe8e8', .03, 0, alpha=.3)
DECK = mat('MAT_Deck', '#d7b894', .6); SOFFIT = mat('MAT_Soffit', '#b98a5c', .65); COVER = mat('MAT_Roof_Cover', '#4c5053', .8)
RAIL = mat('MAT_Railing', '#1b1d1f', .4, .3); RIM = mat('MAT_Porthole_Rim', '#1b1d1f', .35, .2); INOX = mat('Metal - Stal nierdzewna', '#c9ccce', .28, 1)
SURF = mat('MAT_Roof_Terrace', '#c7c9ca', .75); TREAD = mat('INT_Stair_Tread', '#b98a5c', .6); RUB = M['rubber']

# ---------------------------------------------------------------- outlines
def smooth(t): t = max(0, min(1, t)); return t * t * (3 - 2 * t)
def outline(stern, corner, half, r, swell_from, inset=0.0):
    """Plan outline, bow at low x: straight sides, round front corners (radius r, front line of the corners at
    `corner`), the front swelling 20 cm towards the middle. inset: the same line that much further in."""
    b, c, s, R = half - inset, corner + inset, stern - inset, max(r - inset, .01); P = []      # the number of points does not depend on inset
    ns, nf, nb = (round(v) for v in (abs(stern - corner - r) / .12, 2 * (half - r) / .06, 2 * half / .2))
    def line(p, q, n): P.extend((p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n) for i in range(n))
    def corner_(s_, flip): P.extend((c + R - R * (math.cos(a) if flip else math.sin(a)), s_ * (b - R) + s_ * R * (math.sin(a) if flip else math.cos(a))) for a in (math.pi / 2 * i / 32 for i in range(32)))
    line((s, b), (c + R, b), ns); corner_(1, False); line((c, b - R), (c, R - b), nf); corner_(-1, True); line((c + R, -b), (s, -b), ns); line((s, -b), (s, b), nb)
    span = swell_from - corner
    return [(x - .2 * (1 - (y / half) ** 2) * smooth((swell_from - x) / span), y) for x, y in P]
DECK_ = lambda inset=0.0: outline(5.4, -5.2, B, .95, -2.6, inset)
ROOF_ = lambda inset=0.0: outline(K + .25, F - 1.75, B, .95, F + .85, inset)

def slab(name, rings, material, parent, uv=None, smooth=True):
    """Closed body from plan outlines at heights: rings = [(points, z)] from the bottom up."""
    bm = bmesh.new(); R = [[bm.verts.new((x, y, z)) for x, y in p] for p, z in rings]; n = len(R[0])
    for a, b in zip(R, R[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(R[0][::-1]); bm.faces.new(R[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = finish(bm, name, material, parent, smooth=smooth)
    if uv: set_uv(o, uv)
    return o
def set_uv(o, f):
    me = o.data; uv = me.uv_layers.active.data
    for p in me.polygons:
        for li in p.loop_indices: uv[li].uv = f(me.vertices[me.loops[li].vertex_index].co, p.normal)
ACROSS = lambda c, n: (c.y, c.x) if abs(n.z) > .5 else ((c.z, c.x) if abs(n.y) > abs(n.x) else (c.z, c.y))      # boards along the boat

def clip(poly, y0, y1):
    """The strip y0..y1 of a convex outline."""
    for lim, s in ((y0, 1), (y1, -1)):
        out = []
        for a, b in zip(poly, poly[1:] + poly[:1]):
            da, db = s * (a[1] - lim), s * (b[1] - lim)
            if da >= 0: out.append(a)
            if (da > 0) != (db > 0) and abs(da - db) > 1e-9: t = da / (da - db); out.append((a[0] + (b[0] - a[0]) * t, lim))
        poly = out
    res = []
    for p in poly:
        if not res or math.dist(p, res[-1]) > 1e-5: res.append(p)
    if math.dist(res[0], res[-1]) < 1e-5: res.pop()
    return res

class Path:
    def __init__(s, P): s.P = P; s.L = [0]; [s.L.append(s.L[-1] + math.dist(a, b)) for a, b in zip(P, P[1:])]; s.len = s.L[-1]
    def at(s, d):
        d = max(0, min(s.len - 1e-7, d)); i = next(i for i in range(1, len(s.L)) if s.L[i] >= d); t = (d - s.L[i - 1]) / (s.L[i] - s.L[i - 1])
        a, b = s.P[i - 1], s.P[i]; return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
    def near(s, q): return min((math.dist(p, q), l) for p, l in zip(s.P, s.L))[1]
    def part(s, d0, d1, step=.05): n = max(1, math.ceil((d1 - d0) / step)); return [s.at(d0 + (d1 - d0) * i / n) for i in range(n + 1)]

def smooth_tube(name, pts, r, material, parent, segs=10):
    """Tube along a 3D line with joined rings (no gaps or pinched corners on the curves)."""
    V = [Vector(p) for p in pts]; bm = bmesh.new(); R = []
    for i, p in enumerate(V):
        t = (V[min(i + 1, len(V) - 1)] - V[max(i - 1, 0)]).normalized(); up = Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((1, 0, 0))
        u = t.cross(up).normalized(); v = u.cross(t)
        R.append([bm.verts.new(p + (u * math.cos(a) + v * math.sin(a)) * r) for a in (2 * math.pi * k / segs for k in range(segs))])
    for a, b in zip(R, R[1:]):
        for k in range(segs): bm.faces.new((a[k], a[(k + 1) % segs], b[(k + 1) % segs], b[k]))
    bm.faces.new(R[0][::-1]); bm.faces.new(R[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return finish(bm, name, material, parent)

def railing(name, path, d0, d1, z, parent, h=1.0, r=.028, bars=(.25, .5, .75), material=RAIL, step=1.05):
    pts = path.part(d0, d1); smooth_tube(f'{name}_Top', [(*p, z + h) for p in pts], r, material, parent, 14)
    for b in bars: smooth_tube(f'{name}_Bar{b}', [(*p, z + b * h) for p in pts], .011, material, parent, 8)
    n = max(1, round((d1 - d0) / step))
    for i in range(n + 1):
        x, y = path.at(d0 + (d1 - d0) * i / n); cyl(f'{name}_Post{i}', (x, y, z + h / 2 - .01), .019, h - .02, material, parent, segs=18)
        cyl(f'{name}_Foot{i}', (x, y, z + .005), .038, .01, material, parent, segs=24, bevel=.002)

# ---------------------------------------------------------------- deck: boards, fascia, steel frame, rubber edge
E_ = 'EXT_Deck'; NX, NY = 4.97, .83             # the boards leave room for the outboards at the stern
def _cut(P):
    xs = max(p[0] for p in P); keep = [p for p in P if not (p[0] > xs - .01 and abs(p[1]) < NY + .02)]
    k = next(i for i, (a, b) in enumerate(zip(keep, keep[1:] + keep[:1])) if a[0] > xs - .01 and b[0] > xs - .01 and a[1] < 0 < b[1])
    return keep[:k + 1] + [(xs, -NY), (NX, -NY), (NX, NY), (xs, NY)] + keep[k + 1:]
slab('Deck', [(_cut(DECK_(.004)), Z - .035), (_cut(DECK_()), Z - .031), (_cut(DECK_()), Z - .004), (_cut(DECK_(.004)), Z)], DECK, E_, ACROSS)
slab('Fascia', [(_cut(DECK_(.03)), -.215), (_cut(DECK_(.03)), Z - .035)], EDGE, E_)
ring = DECK_(.022); k = next(i for i, p in enumerate(ring) if p[0] > 5.37 and p[1] > NY); ring = ring[k:] + ring[:k]
ring = [p for p in ring if not (p[0] > 5.3 and abs(p[1]) < NY)]; smooth_tube('Bumper', [(*p, -.135) for p in ring], .036, RUB, E_, 12)
bd = [(NX, -NY + .003), (5.4, -NY + .003), (5.4, NY - .003), (NX, NY - .003)]
slab('Infill', [(bd, Z - .035), (bd, Z)], DECK, 'CFG_Deck_Infill', ACROSS, smooth=False)
slab('InfillF', [([(NX, -NY), (5.37, -NY), (5.37, NY), (NX, NY)], -.215), ([(NX, -NY), (5.37, -NY), (5.37, NY), (NX, NY)], Z - .035)], EDGE, 'CFG_Deck_Infill', smooth=False)
smooth_tube('BumperS', [(5.378, -NY - .04, -.135), (5.378, NY + .04, -.135)], .036, RUB, 'CFG_Deck_Infill', 12)
x = -4.6
while x < 5.2: box(f'Beam{x:.1f}', (x, -1.95, -.262), (x + .06, 1.95, -.214), M['steel'], E_, bevel=0); x += 1.0
for s in (-1, 1):
    for a in (.55, .95): box(f'Keel{s}{a}', (-4.6, s * (1.5) - a * .35 - .03 + .26, -.215), (5.2, s * 1.5 - a * .35 + .03 + .26, -.19), M['steel'], E_, bevel=0)
# cleats: bow corners and stern
for cx, cy, a in ((-4.55, 1.86, 30), (-4.55, -1.86, -30), (5.2, 1.93, 0), (5.2, -1.93, 0)):
    R = Matrix.Rotation(math.radians(a), 4, 'Z'); q = lambda u, v, z: tuple(Vector((cx, cy, 0)) + R @ Vector((u, v, 0)) + Vector((0, 0, z)))
    for u in (-.035, .035): cyl(f'Cleat{cx}{cy}{u}', q(u, 0, Z + .022), .011, .05, INOX, E_, segs=16)
    smooth_tube(f'CleatH{cx}{cy}', [q(-.11, 0, Z + .052), q(-.05, 0, Z + .047), q(.05, 0, Z + .047), q(.11, 0, Z + .052)], .012, INOX, E_, 12)
# swimming ladder at the starboard side of the stern deck
for u in (4.55, 4.95):
    smooth_tube(f'Ladder{u}', [(u, 1.98, Z), (u, 1.98, .62), (u, 2.0, .72), (u, 2.05, .78), (u, 2.12, .78), (u, 2.17, .72), (u, 2.19, .62), (u, 2.19, -1.35)], .017, INOX, E_, 12)
for i in range(5): box(f'Rung{i}', (4.55, 2.15, -.32 - i * .24), (4.95, 2.23, -.295 - i * .24), INOX, E_, bevel=.006)

# ---------------------------------------------------------------- house: walls in level boards
P_ = 'EXT_Walls'; NB = 11; BH = (H + .03) / NB
def side_wall(s):
    holes = PORTS[s]; lo, hi = lambda a, b: tuple(sorted((s * a, s * b))), None
    def cutters(r): 
        out = []
        for px in holes:
            bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=72, radius1=r, radius2=r, depth=.5)
            bmesh.ops.transform(bm, matrix=Matrix.Translation((px, s * 1.9, PZ)) @ Matrix.Rotation(math.pi / 2, 4, 'X'), verts=bm.verts); out.append(bm)
        return out
    def part(name, v0, v1, z0, z1, m, r, bevel=0):
        a, b = lo(v0, v1); o = box(name, (GX, a, z0), (K - (.02 if m is BOARD else 0), b, z1), m, P_, bevel=bevel, segs=2)
        if z0 < PZ + r and z1 > PZ - r:
            carve(o, cutters(r))
        return o
    part(f'Wall{s}', 1.85, 1.925, -.03, H, WALL, PR + .005); part(f'Groove{s}', 1.925, 1.934, -.03, H, GROOVE, PR + .005)
    for i in range(NB):
        o = part(f'Board{s}_{i}', 1.932, 1.952, -.03 + i * BH + .005, -.03 + (i + 1) * BH - .005, BOARD, PR + .012, .004)
        uv = o.data.uv_layers.active.data
        for d in uv: d.uv = (d.uv[0] + i * .37 + s, d.uv[1] + i * .11)
    for k, px in enumerate(holes):
        # aluminium rim outside and in, glass between them
        def ring(nm, prof, m):
            bm = bmesh.new(); n = 96; R = []
            for r, v in prof: R.append([bm.verts.new((px + r * math.cos(t), s * v, PZ + r * math.sin(t))) for t in (2 * math.pi * j / n for j in range(n))])
            for a, b in zip(R, R[1:] + R[:1]):
                for j in range(n): bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return finish(bm, nm, m, P_)
        ring(f'Port{s}{k}', [(.285, 1.87), (.285, 1.975), (.292, 1.988), (.305, 1.994), (.325, 1.994), (.342, 1.985), (.352, 1.968), (.355, 1.945), (.31, 1.94), (.31, 1.87)], RIM)
        ring(f'PortIn{s}{k}', [(.285, 1.875), (.285, 1.842), (.290, 1.836), (.335, 1.836), (.342, 1.842), (.342, 1.852), (.31, 1.852), (.31, 1.875)], RIM)
        bm = bmesh.new(); bm.faces.new([bm.verts.new((px + .29 * math.cos(t), s * 1.915, PZ + .29 * math.sin(t))) for t in (2 * math.pi * j / 72 for j in range(72))]); finish(bm, f'PortG{s}{k}', GLASS, P_, smooth=False)
for s in (-1, 1): side_wall(s)
# stern wall with the door opening
def stern(name, x0, x1, z0, z1, m, bevel=0, half=W, off=0):
    d0, d1, dz = DOOR
    for k, (a, b) in enumerate(((-half, d0), (d1, half)) if z0 < dz - 1e-3 else ((-half, half),)):
        o = box(f'{name}_{k}', (x0, a, z0), (x1, b, z1 if z1 <= dz or z0 >= dz else z1), m, P_, bevel=bevel)
        if off:
            for d in o.data.uv_layers.active.data: d.uv = (d.uv[0] + off * .37, d.uv[1] + off * .11)
for a, b, m in ((4.13, 4.205, WALL), (4.205, 4.214, GROOVE)): stern(f'Stern{a}', a, b, -.03, DOOR[2], m, half=1.85 if m is WALL else 1.93); stern(f'SternT{a}', a, b, DOOR[2], H, m, half=1.85 if m is WALL else 1.93)
for i in range(NB):
    z0, z1 = -.03 + i * BH + .005, -.03 + (i + 1) * BH - .005
    if z0 < DOOR[2] < z1: stern(f'SB{i}', 4.212, 4.232, z0, DOOR[2], BOARD, .002, 1.932, i + 5); stern(f'SBt{i}', 4.212, 4.232, DOOR[2], z1, BOARD, .002, 1.932, i + 5)
    else: stern(f'SB{i}', 4.212, 4.232, z0, z1, BOARD, .004, 1.932, i + 5)
for s in (-1, 1):       # slim black profile on the stern corners
    a, b = sorted((s * 1.905, s * 1.96)); box(f'Corner{s}', (4.19, a, -.03), (4.242, b, H), BLACK, P_, bevel=.003)
# stern door: black frame, glazed leaf, lever handle; opens outwards
d0, d1, dz = DOOR; G = 'EXT_Stern_Door'
for nm, a, b in (('L', (4.12, d0, -.01), (4.25, d0 + .045, dz)), ('R', (4.12, d1 - .045, -.01), (4.25, d1, dz)), ('T', (4.12, d0, dz - .05), (4.25, d1, dz)), ('S', (4.11, d0, -.02), (4.27, d1, .014))): box(f'SD_{nm}', a, b, BLACK, G, bevel=.003)
y0, y1 = d0 + .047, d1 - .047; z0, z1 = .018, dz - .053; X = (4.17, 4.225)
for nm, a, b in (('l', (y0, z0), (y0 + .075, z1)), ('r', (y1 - .075, z0), (y1, z1)), ('t', (y0 + .075, z1 - .085), (y1 - .075, z1)), ('b', (y0 + .075, z0), (y1 - .075, z0 + .13))): box(f'SD_leaf{nm}', (X[0], a[0], a[1]), (X[1], b[0], b[1]), BLACK, 'EXT_Stern_Leaf', bevel=.003)
box('SD_Glass', (4.193, y0 + .07, z0 + .12), (4.199, y1 - .07, z1 - .08), mat('INT_Door_Frosted', '#e6ecec', .4, 0, alpha=.72), 'EXT_Stern_Leaf', bevel=0)
for o in (1, -1):
    xh = X[1] if o > 0 else X[0]; cyl(f'SD_Rose{o}', (xh + o * .004, y0 + .037, 1.02), .024, .008, INOX, 'EXT_Stern_Leaf', axis='X', segs=28)
    smooth_tube(f'SD_Lever{o}', [(xh, y0 + .037, 1.02), (xh + o * .04, y0 + .037, 1.02), (xh + o * .05, y0 + .047, 1.02), (xh + o * .05, y0 + .15, 1.02)], .0085, INOX, 'EXT_Stern_Leaf', 12)

# ---------------------------------------------------------------- glass front
G = 'EXT_Glass'; C = .075                      # corner posts
def pane(name, axis, at, u0, u1, z0, z1, d, parent=G, f=.05, fb=.07, ft=.08):
    """Black frame with one pane; the frame is d = (from, to) deep, the pane in its middle."""
    def Bx(nm, a, b, za, zb): box(f'{name}{nm}', (a, d[0], za) if axis == 'X' else (d[0], a, za), (b, d[1], zb) if axis == 'X' else (d[1], b, zb), BLACK, parent, bevel=.003)
    Bx('L', u0, u0 + f, z0, z1); Bx('R', u1 - f, u1, z0, z1); Bx('B', u0 + f, u1 - f, z0, z0 + fb); Bx('T', u0 + f, u1 - f, z1 - ft, z1)
    m = (d[0] + d[1]) / 2; bm = bmesh.new()
    bm.faces.new([bm.verts.new((u, m, z) if axis == 'X' else (m, u, z)) for u, z in ((u0 + f, z0 + fb), (u1 - f, z0 + fb), (u1 - f, z1 - ft), (u0 + f, z1 - ft))]); finish(bm, name + 'G', GLASS, parent, smooth=False)
for s in (-1, 1):
    a, b = sorted((s * W, s * (W - C))); box(f'Post{s}', (F, a, -.03), (F + C, b, H), BLACK, G, bevel=.004)
    n, u0, u1 = 3, F + C, GX; w = (u1 - u0) / n; d = tuple(sorted((s * 1.89, s * 1.945)))
    for i in range(n): pane(f'Side{s}{i}', 'X', None, u0 + i * w, u0 + (i + 1) * w, -.03, H, d, f=.032 if 0 < i < n else .032)
    a, b = sorted((s * 1.845, s * 1.958)); box(f'Jamb{s}', (GX - .012, a, -.03), (GX + .035, b, H), BLACK, G, bevel=.003)
    a, b = sorted((s * .865, s * (W - C))); pane(f'Front{s}', 'Y', None, a, b, -.03, H, (F + .005, F + .06))
box('TrackB', (F + .005, -.87, -.03), (F + .125, .87, .016), BLACK, G, bevel=.003); box('TrackT', (F + .005, -.87, H - .05), (F + .125, .87, H), BLACK, G, bevel=.003)
for nm, a, b, s in (('L', -.90, .022, -1), ('R', -.022, .90, 1)):
    D = f'ANIM_Door_{nm}'; pane(f'Door{nm}', 'Y', None, a, b, .016, H - .05, (F + .066, F + .116), D, f=.055, fb=.085, ft=.07)
    for o in (-1, 1):
        xh = F + .066 if o < 0 else F + .116; y = s * .05; smooth_tube(f'Pull{nm}{o}', [(xh, y, .85), (xh + o * .035, y, .85), (xh + o * .035, y, 1.25), (xh, y, 1.25)], .008, INOX, D, 10)

# ---------------------------------------------------------------- roof: wood ceiling, black edge, membrane
G = 'EXT_Roof'; RO = ROOF_(.006); n = 34; w = 2 * (B - .006) / n
for i in range(n):
    y0 = -(B - .006) + i * w; q = clip(RO, y0 + .002, y0 + w - .002)
    if len(q) > 2:
        rnd = random.Random(i); du, dv = rnd.random() * 2, rnd.random()
        slab(f'Soffit{i}', [(q, H), (q, H + .026)], SOFFIT, G, lambda c, nn, du=du, dv=dv: (c.x + du, c.y + dv), smooth=False)
slab('RoofDark', [(ROOF_(.02), H + .018), (ROOF_(.02), H + .035)], mat('INT_Shadow', '#1a1512', .95), G)
slab('RoofEdge', [(ROOF_(.014), H + .03), (ROOF_(.004), H + .034), (ROOF_(), H + .044), (ROOF_(), TOP - .03), (ROOF_(.006), TOP - .012), (ROOF_(.022), TOP - .001), (ROOF_(.05), TOP), (ROOF_(.10), TOP), (ROOF_(.105), TOP - .012)], EDGE, G)
slab('Membrane', [(ROOF_(.104), TOP - .03), (ROOF_(.104), TOP - .010)], COVER, G)

# ---------------------------------------------------------------- railings on the deck
off = .09; line = DECK_(off); front = [p for p in line if p[0] < F - .25]; FR = Path([(F - .25, B - off)] + front + [(F - .25, -B + off)])
mid = FR.len / 2; G = 'EXT_Railings'
railing('RailS', FR, 0, mid - .43, Z, G); railing('RailP', FR, mid + .43, FR.len, Z, G); railing('Gate', FR, mid - .40, mid + .40, Z, G, step=.8)
for z in (.3, .8): cyl(f'Hinge{z}', (*FR.at(mid - .415), z), .012, .06, RAIL, G, segs=16)
e = 5.4 - off; SP = Path([(K + .03, -B + off), (e - .1, -B + off), (e - .03, -B + off + .03), (e, -B + off + .1), (e, B - off - .1), (e - .03, B - off - .03), (e - .1, B - off), (5.02, B - off)])
WL = .96       # behind the outboards (this far to each side) only the top rail and the upper bar stay: the lower ones come with the closed deck
sp = Path(SP.part(0, SP.len, .02)); q0, q1 = sp.near((e, -WL)), sp.near((e, WL))
railing('RailSternP', sp, 0, q0, Z, G, step=.95); railing('RailSternR', sp, q1, sp.len, Z, G, step=.7)
smooth_tube('RailWell_Top', [(e, -WL, Z + 1), (e, WL, Z + 1)], .028, RAIL, G, 14); smooth_tube('RailWell_Bar', [(e, -WL, Z + .75), (e, WL, Z + .75)], .011, RAIL, G, 8)
for z in (.25, .5): smooth_tube(f'RailWell_Low{z}', [(e, -WL, Z + z), (e, WL, Z + z)], .011, RAIL, 'CFG_Deck_Infill', 8)
cyl('RailWell_Post', (e, 0, Z + .49), .019, .98, RAIL, 'CFG_Deck_Infill', segs=18); cyl('RailWell_Foot', (e, 0, Z + .005), .038, .01, RAIL, 'CFG_Deck_Infill', segs=24, bevel=.002)
SB = Path([(K + .03, B - off), (4.48, B - off)]); railing('RailSternS', SB, 0, SB.len, Z, G, step=.25)

# ---------------------------------------------------------------- roof terrace (option): folding steel rails, stairs on the stern deck
ST = TOP + .012
def terrace(name, x0, x1):
    s = .03; box(f'{name}_Floor', (x0, -1.95, TOP - .012), (x1, 1.95, ST), SURF, name, bevel=.002)
    P = Path([(x1 - s, -1.17), (x1 - s, 1.92), (x0 + s, 1.92), (x0 + s, -1.92), (x1 - s, -1.92)]); railing(f'{name}_R', P, 0, P.len, ST, name, r=.02, material=mat('MAT_Roof_Railing', '#c9ccce', .28, 1))
terrace('CFG_Roof_Terrace', .45, 4.42); terrace('CFG_Roof_Terrace_Long', -2.55, 4.42)
STEEL = mat('MAT_Roof_Railing', '#c9ccce', .28, 1)
# straight: along the stern wall, up towards port, platform level with the roof
G = 'CFG_Stairs_Straight'; xa, xb, ya, yb, n = 4.56, 5.16, -.16, -1.45, 10; rise = (TOP - Z) / (n + 1)
for i in range(n):
    y = ya + (yb - ya) * (i + .5) / n; z = Z + rise * (i + 1); box(f'Step{i}', (xa + .03, y - .10, z - .034), (xb - .03, y + .10, z), TREAD, G, bevel=.005)
box('StepTop', (4.49, -2.02, TOP - .034), (xb - .0, yb - .02, TOP + .002), TREAD, G, bevel=.005)
for x in (xa, xb):
    bm = bmesh.new(); q = [(ya + .09, Z), (ya - .10, Z), (yb - .05, TOP - .01), (yb - .05, TOP - .20), (yb + .06, TOP - .20)]
    a = [bm.verts.new((x - .012, y, z)) for y, z in q]; b = [bm.verts.new((x + .012, y, z)) for y, z in q]; bm.faces.new(a); bm.faces.new(b[::-1])
    for i in range(5): bm.faces.new((a[i], a[(i + 1) % 5], b[(i + 1) % 5], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, f'String{x}', STEEL, G, smooth=False)
cyl('PlatPost', (xb - .03, -1.98, (TOP + Z) / 2 - .02), .022, TOP - Z - .04, STEEL, G, segs=20)
hr = [(xb, ya + .02, Z + .88), (xb, yb, TOP + .90), (xb, -1.98, TOP + .90), (4.62, -2.0, TOP + .90)]; smooth_tube('HandA', hr, .019, STEEL, G, 12)
for x, y, z0, z1 in ((xb, ya + .02, Z, Z + .88), (xb, (ya + yb) / 2, (Z + TOP) / 2 - .05, (Z + TOP) / 2 + .89), (xb, yb, TOP, TOP + .9), (xb, -1.98, TOP, TOP + .9), (4.62, -2.0, TOP, TOP + .9)): cyl(f'HandP{x}{y:.2f}', (x, y, (z0 + z1) / 2), .016, z1 - z0, STEEL, G, segs=16)
# spiral: round a steel pole, wedge treads
G = 'CFG_Stairs_Spiral'; cx, cy, R, n = 4.90, -1.56, .47, 11; rise = (TOP - Z) / n; a0, a1 = math.radians(-15), math.radians(-15 + 285)
cyl('Pole', (cx, cy, (TOP + .95 + Z) / 2), .035, TOP + .95 - Z, STEEL, G, segs=32); rail = []
for i in range(n):
    c = a0 - (a1 - a0) * i / (n - 1); z = Z + rise * (i + 1); h = math.radians(17); pts = [(cx + .03 * math.cos(c + u), cy + .03 * math.sin(c + u)) for u in (1.2, -1.2)]
    arc = [(cx + R * math.cos(c - h + 2 * h * j / 8), cy + R * math.sin(c - h + 2 * h * j / 8)) for j in range(9)]
    o = slab(f'Tread{i}', [(pts + arc, z - .032), (pts + arc, z)], TREAD, G, smooth=False); p = (cx + (R - .015) * math.cos(c), cy + (R - .015) * math.sin(c)); cyl(f'Bal{i}', (*p, z + .43), .008, .9, STEEL, G, segs=12); rail.append((*p, z + .88))
fine = [tuple(Vector(rail[0]).lerp(Vector(rail[0]), 0))]
for i in range(len(rail) * 6 - 5):
    t = i / 6; c = a0 - (a1 - a0) * t / (n - 1); fine.append((cx + (R - .015) * math.cos(c), cy + (R - .015) * math.sin(c), Z + rise * (t + 1) + .88))
smooth_tube('SpiralRail', fine[1:], .019, STEEL, G, 12)
# ---------------------------------------------------------------- solar panels: in front of the 4 x 4 m terrace, so both fit
solar_panels(-4.40, -1.8, 1.8, TOP - .005, 4, [('CFG_Solar_B', 0, 0), ('CFG_Solar_X', 1, 1), ('CFG_Solar_A', 2, 3)])
export(OUT)
# the doors slide behind the fixed panes: offset of the open position (src/engine/stage.js)
import json
g = json.load(open(OUT))
for q in g['nodes']:
    if q['name'] in ('ANIM_Door_L', 'ANIM_Door_R'): q['extras'] = {'slide': [0, 0, .84 if q['name'].endswith('L') else -.84]}
json.dump(g, open(OUT, 'w'))
