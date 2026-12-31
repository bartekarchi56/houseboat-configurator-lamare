"""Floor plans as switchable parts (CFG_Layout_*): walls, doors, windows, tiles and skirting from
a few plan points, plus the CAD furniture placed again in another room.

Workflow in a model script:
  … build with the usual helpers (they fill the CFG_* / INT_* groups) …
  capture('CFG_Layout_1')        moves everything built since the last capture under that part
Names repeat between layouts on purpose: the configurator switches every object with the name.
"""
import bpy, bmesh, json, math, re
from mathutils import Vector, Matrix
import interior_lib as L
from interior_lib import M, mat, box, finish, group, link, scene, ROOT

WALL = mat('Tynk szlachetny - Biały gładki', '#bcb8b2', 0.92)
CLAD = mat('MAT_Cabin_Cladding', '#383e42', 0.5)
FRAME = mat('Farba - Czerń krucza', '#141416', 0.5)
GLASS = mat('Szkło - Czyste Szybkie', '#dfe8e8', 0.03, 0, alpha=0.3)
GRASS = mat('MAT_Grass_Panel', '#4f7a3a', 1)
SILL = mat('INT_Sill_Black', '#18191b', 0.55)
ALIAS = {'Farba - Biel błyszcząca': 'INT_Door_Leaf', 'Drewno - Mahoń poziomo': 'MAT_Kitchen_Front', 'Kamień - Granit czerwony': 'MAT_Worktop', 'Farba - Jasnonefrytowy': 'INT_White_Matt'}
PIECES = {}
TOP = 2.415      # partitions end just inside the ceiling

def load_pieces(path):
    PIECES.update(json.load(open(path)))

# ---------------------------------------------------------------- CAD pieces
def turn(deg=0, src=(0, 0), dst=(0, 0), scale=(1, 1, 1), dz=0):
    """Matrix: scale about src, turn by deg, move src to dst."""
    return Matrix.Translation((*dst, dz)) @ Matrix.Rotation(math.radians(deg), 4, 'Z') @ Matrix.Diagonal((*scale, 1)) @ Matrix.Translation((-src[0], -src[1], 0))

def mirror_y(c): return Matrix.Translation((0, 2 * c, 0)) @ Matrix.Diagonal((1, -1, 1, 1))

def piece(name, parent, mx=None, alias=None, only=None, tag=''):
    """A CAD piece (split_*_cad.py) with its own normals and texture coordinates, placed by mx.
    only(lo, hi): keep connected bits whose bounding box passes."""
    mx = mx or Matrix(); flip = mx.determinant() < 0
    nm = mx.to_3x3().inverted().transposed(); made = []
    for mname, tris in PIECES[name].items():
        if only: tris = _bits(tris, only)
        if not tris: continue
        tgt = (alias if alias is not None else ALIAS).get(mname, mname)
        m = L.MATS.get(tgt) or mat(tgt, '#cccccc')
        key, vs, fs, ns, uvs = {}, [], [], [], []
        for t in tris:
            t = t[::-1] if flip else t
            idx = []
            for v in t:
                k = tuple(round(c, 4) for c in v[:3])
                if k not in key: key[k] = len(vs); vs.append(mx @ Vector(v[:3]))
                idx.append(key[k])
            if len(set(idx)) < 3: continue
            fs.append(idx); ns += [(nm @ Vector(v[3:6])).normalized() for v in t]; uvs += [(v[6], 1 - v[7]) for v in t]
        me = bpy.data.meshes.new(f'{name}{tag}'); me.from_pydata(vs, [], fs)
        if len(me.polygons) != len(fs): raise SystemExit('faces lost ' + name)
        me.materials.append(m); uv = me.uv_layers.new(name='UVMap')
        for i, c in enumerate(uvs): uv.data[i].uv = c
        for p in me.polygons: p.use_smooth = True
        me.normals_split_custom_set(ns)
        o = bpy.data.objects.new(f'{name}{tag}', me); link(o, parent); made.append(o)
    return made

def _bits(tris, ok):
    key, par = {}, []
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    ids = []
    for t in tris:
        r = []
        for v in t:
            k = tuple(round(c, 3) for c in v[:3])
            if k not in key: key[k] = len(par); par.append(len(par))
            r.append(key[k])
        ids.append(r)
    for a, b, c in ids: par[f(a)] = f(b); par[f(b)] = f(c)
    bb = {}
    for t, r in zip(tris, ids):
        q = bb.setdefault(f(r[0]), [[9e9] * 3, [-9e9] * 3])
        for v in t:
            for i in range(3): q[0][i] = min(q[0][i], v[i]); q[1][i] = max(q[1][i], v[i])
    return [t for t, r in zip(tris, ids) if ok(*bb[f(r[0])])]

def move(objs, mx):
    """Place built objects somewhere else (modifiers are applied at export, so they turn too)."""
    for o in objs:
        o.data.transform(mx)
        if mx.determinant() < 0: o.data.flip_normals()

def built_since(before): return [o for o in scene.objects if o.type == 'MESH' and o not in before]
def snapshot(): return set(scene.objects)

def capture(part):
    """Everything in the current groups becomes part of `part`; the groups start again empty."""
    kids = [(n, e) for n, e in list(ROOT.items()) if not e.get('done')]
    top = bpy.data.objects.new(part, None); scene.collection.objects.link(top); top['done'] = 1
    for n, e in kids:
        if e.parent is None: e.parent = top
        e['done'] = 1; del ROOT[n]
    return top

def model_piece(name, path, node, box_, dy=0.0):
    """Connected bits of a node of the packed model whose bounding box lies in box_ (lo, hi) as a piece."""
    import base64, numpy as np
    g = json.load(open(path)); B = [base64.b64decode(b['uri'].split(',', 1)[1]) for b in g['buffers']]; out = {}
    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        return np.frombuffer(B[v['buffer']], {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']], a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
    (lo, hi) = box_
    for q in g['nodes']:
        if q.get('name') != node or 'mesh' not in q: continue
        for p in g['meshes'][q['mesh']]['primitives']:
            m = g['materials'][p['material']]['name']
            if re.search('Tynk|Beton|Cladding|tytanowa', m): continue
            at = p['attributes']; V = np.hstack([acc(at['POSITION']) * [1, -1, -1], acc(at['NORMAL']) * [1, -1, -1], acc(at['TEXCOORD_0'])]).astype(float)
            T = V[acc(p['indices']).reshape(-1, 3).astype(int)]; T = T[((T[:, :, :3] > lo) & (T[:, :, :3] < hi)).all((1, 2))]
            if len(T): out.setdefault(m, []).extend(np.round(T, 5).tolist())
    assert out, name; PIECES[name] = out

# ---------------------------------------------------------------- walls
def _prism(name, quad, z0, z1, material, parent):
    bm = bmesh.new(); vs = [bm.verts.new((x, y, z0)) for x, y in quad]; f = bm.faces.new(vs)
    e = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, 0, z1 - z0), verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finish(bm, name, material, parent, smooth=False)

def _strip(a, b, t0, t1):
    """Plan quad along a→b between the offsets t0 and t1 to the left of the line."""
    d = (b - a).normalized(); n = Vector((-d.y, d.x))
    return [tuple(a + n * t0), tuple(b + n * t0), tuple(b + n * t1), tuple(a + n * t1)]

DOOR_W, DOOR_H = 0.65, 2.10
def partition(name, p, q, door=None, t=0.10, parent='INT_Walls', flip=False, leaf=True, holes=None):
    """Inner wall with centre line p→q, 10 cm; door = distance of the door centre from p.
    Leaf, frame and handles are the CAD's own door. flip: the leaf opens to the other side."""
    a, b = Vector(p), Vector(q); d = (b - a).normalized(); ln = (b - a).length
    if door is None: _prism(name, _strip(a, b, -t / 2, t / 2), 0, TOP, WALL, parent); return
    d0, d1 = door - DOOR_W / 2, door + DOOR_W / 2
    if d0 > 0.002: _prism(name + '_a', _strip(a, a + d * d0, -t / 2, t / 2), 0, TOP, WALL, parent)
    if d1 < ln - 0.002: _prism(name + '_b', _strip(a + d * d1, b, -t / 2, t / 2), 0, TOP, WALL, parent)
    _prism(name + '_top', _strip(a + d * d0, a + d * d1, -t / 2, t / 2), DOOR_H, TOP, WALL, parent)
    c = a + d * door; DOORS.append((c.copy(), d.copy(), DOOR_W))
    if leaf:   # CAD bedroom door: wall centre (88.17, 16.665), running along +y
        ang = math.degrees(math.atan2(d.y, d.x)) - 90 + (180 if flip else 0)
        piece('c_doors', 'INT_Doors', turn(ang, (88.17, 16.665), c), only=lambda lo, hi: lo[0] > 88.0 and hi[0] < 88.3 and lo[1] > 16.25 and hi[1] < 17.1, tag=name)

DOORS, WINDOWS = [], []
def reset_openings(): DOORS.clear(); WINDOWS.clear()

def edge_run(a, b, extra=(), gap=0.0):
    """Parts of the room edge a→b that are wall: not a door, a window or an extra cut."""
    a, b = Vector(a), Vector(b); d = (b - a); ln = d.length; d.normalize(); n = Vector((-d.y, d.x))
    keep = [(0, ln)]
    for c, w in [(c, w + 0.08) for c, dd, w in DOORS] + [(c, w) for c, w in WINDOWS] + list(extra):
        c = Vector(c); r = c - a
        if abs(r.dot(n)) > 0.20: continue
        s = r.dot(d); lo, hi = s - w / 2 - gap, s + w / 2 + gap
        keep = [x for k0, k1 in keep for x in ((k0, min(k1, lo)), (max(k0, hi), k1)) if x[1] - x[0] > 1e-3]
    return [(a + d * k0, a + d * k1) for k0, k1 in keep]

def skirt_room(name, poly, cuts=(), parent='INT_Skirting', h=0.06, t=0.012):
    """Skirting round a room (corner points counter-clockwise)."""
    for i in range(len(poly)):
        for k, (a, b) in enumerate(edge_run(poly[i], poly[(i + 1) % len(poly)], cuts)):
            if (b - a).length > 0.05: _prism(f'{name}{i}_{k}', _strip(a, b, -0.004, t), 0, h, M['skirt'], parent)

def tile_room(name, poly, parent='INT_Bathroom', t=0.008):
    """Wall covering round a bathroom, open at its door and window, closed above them."""
    top = L.CEIL - 0.01
    for i in range(len(poly)):
        a, b = Vector(poly[i]), Vector(poly[(i + 1) % len(poly)])
        for k, (p, q) in enumerate(edge_run(a, b)): _prism(f'{name}{i}_{k}', _strip(p, q, 0, t), 0, top, M['tiles'], parent)
        _prism(f'{name}{i}_top', _strip(a, b, 0, t), DOOR_H + 0.04, top, M['tiles'], parent)

# ---------------------------------------------------------------- outer walls and windows
DOOR_SILL = 0.24      # how far a door's black sill reaches into the wall (Modern 12 and 14: to the leaf only, as on the Modern 11)
def outer_wall(name, axis, out, inn, a0, a1, wins, parent='INT_Walls', slab_z=(0.0, 2.50), plaster=None, cap0=True):
    """Piece of the outer wall between a0 and a1. axis 'X': runs along x with its faces at y = out
    (cladding) and y = inn (plaster); 'Y' likewise. wins: [(from, to, z0, z1)], with 'door' (a CAD door
    is placed there), 'open' for a bare opening or 'three' for a three-part window as 5th value.
    plaster: other reach of the inner layer; cap0=False: no end face at a0 (it runs into another wall)."""
    s = 1 if inn > out else -1; mid = out + s * 0.115
    def quads(a0, a1):
        xs = sorted({a0, a1, *[v for w in wins for v in w[:2] if a0 < v < a1]}); r = []
        for u0, u1 in zip(xs, xs[1:]):
            w = next((w for w in wins if w[0] <= u0 + 1e-6 and w[1] >= u1 - 1e-6), None)
            if not w: r.append((u0, u1, *slab_z))
            else:
                if w[2] > slab_z[0]: r.append((u0, u1, slab_z[0], w[2]))
                if w[3] < slab_z[1]: r.append((u0, u1, w[3], slab_z[1]))
        zs = sorted({v for w in wins for v in w[2:4]})        # same heights everywhere: no hairlines where pieces meet
        cut = lambda z0, z1: [z0, *[v for v in zs if z0 + 1e-6 < v < z1 - 1e-6], z1]
        return [(u0, u1, a, b) for u0, u1, z0, z1 in r for a, b in zip(cut(z0, z1), cut(z0, z1)[1:])]
    for lay, (y0, y1, m) in enumerate(((out, mid, CLAD), (mid, inn, WALL))):
        lo, hi = sorted((y0, y1))
        # one closed skin on a common grid, without faces between the pieces: those showed as light hairlines
        cells = quads(*(plaster if lay and plaster else (a0, a1))); R = lambda *c: tuple(round(v, 5) for v in c); have = {R(*c) for c in cells}
        us, zs = (sorted({round(v, 5) for c in cells for v in c[n:n + 2]}) for n in (0, 2))
        nb = lambda L, a, d: (lambda n: (L[n], L[n + 1]) if 0 <= n < len(L) - 1 else (None, None))(L.index(a) + d)
        bm = bmesh.new(); vs = {}
        def V(u, v, z):
            c = (u, v, z) if axis == 'X' else (v, u, z)
            return vs.get(c) or vs.setdefault(c, bm.verts.new(c))
        for u0, u1, z0, z1 in have:
            for v in (lo, hi): bm.faces.new((V(u0, v, z0), V(u1, v, z0), V(u1, v, z1), V(u0, v, z1)))
            for d, u in ((-1, u0), (1, u1)):
                if (*nb(us, u0, d), z0, z1) not in have and (cap0 or u != us[0]): bm.faces.new((V(u, lo, z0), V(u, hi, z0), V(u, hi, z1), V(u, lo, z1)))
            for d, z in ((-1, z0), (1, z1)):
                if (u0, u1, *nb(zs, z0, d)) not in have: bm.faces.new((V(u0, lo, z), V(u1, lo, z), V(u1, hi, z), V(u0, hi, z)))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        finish(bm, f'{name}_{lay}', m, parent, 0, smooth=False)
    for k, w in enumerate(wins):
        u0, u1, z0, z1 = w[:4]
        if len(w) > 4 and w[4] != 'three':
            if w[4] == 'door':
                v0, v1 = sorted((out - s * 0.012, out + s * DOOR_SILL)); a, b = ((u0, v0, -0.03), (u1, v1, 0.012)) if axis == 'X' else ((v0, u0, -0.03), (v1, u1, 0.012))
                box(f'{name}_Sill{k}', a, b, SILL, parent, bevel=0.002); c = (u0 + u1) / 2; v = out + s * .25
                WINDOWS.append((Vector((c, v) if axis == 'X' else (v, c)), u1 - u0))
            continue
        window(f'{name}_W{k}', axis, out, s, u0, u1, z0, z1, parent, parts=3 if len(w) > 4 else 1)

def window(name, axis, out, s, u0, u1, z0, z1, parent='INT_Walls', floor=0.05, parts=1):
    """Fixed black aluminium window set 12 cm into the wall, as in the CAD, with its sill plank."""
    P = (lambda u, v, z: (u, out + s * v, z)) if axis == 'X' else (lambda u, v, z: (out + s * v, u, z))
    def B(nm, ua, ub, va, vb, za, zb, m, bev=0.002):
        a, b = P(ua, va, za), P(ub, vb, zb)
        box(f'{name}_{nm}', tuple(min(a[i], b[i]) for i in range(3)), tuple(max(a[i], b[i]) for i in range(3)), m, parent, bevel=bev)
    f = 0.05
    B('L', u0, u0 + f, 0.12, 0.17, z0, z1, FRAME); B('R', u1 - f, u1, 0.12, 0.17, z0, z1, FRAME)
    B('B', u0 + f, u1 - f, 0.12, 0.17, z0, z0 + f, FRAME); B('T', u0 + f, u1 - f, 0.12, 0.17, z1 - f, z1, FRAME)
    bm = bmesh.new(); w = (u1 - u0) / parts
    for i in range(parts):
        a0, a1 = u0 + i * w + (f if not i else f / 2), u0 + (i + 1) * w - (f if i == parts - 1 else f / 2)
        bm.faces.new([bm.verts.new(P(u, 0.145, z)) for u, z in ((a0, z0 + f), (a1, z0 + f), (a1, z1 - f), (a0, z1 - f))])
        if i: B(f'M{i}', a0 - f, a0, 0.12, 0.17, z0 + f, z1 - f, FRAME)
    finish(bm, f'{name}_G', GLASS, parent, smooth=False)
    if z0 < 0.01: B('Sill', u0, u1, -0.012, 0.125, -0.03, 0.012, SILL)
    else: B('Sill', u0, u1, -0.02, 0.125, z0 - 0.02, z0 + 0.004, SILL); B('SillIn', u0, u1, 0.16, 0.262, z0 - 0.012, z0 + 0.004, L.M['white'])
    WINDOWS.append((Vector(P((u0 + u1) / 2, 0.25, 0)[:2]), u1 - u0)) if z0 < 0.05 else None

def grass_panel(axis, out, s, rects):
    """Green wall outside (option), left open at the windows."""
    for i, (u0, u1, z0, z1) in enumerate(rects):
        lo, hi = sorted((out, out - s * 0.018))
        a, b = ((u0, lo, z0), (u1, hi, z1)) if axis == 'X' else ((lo, u0, z0), (hi, u1, z1))
        box(f'Grass_{i}', a, b, GRASS, 'CFG_Panel_Grass', bevel=0)

# ---------------------------------------------------------------- rooms' extras
def lamels(p, q, z0=0.0, z1=2.40, tag='', skip=()):
    """White lamel wall (option) along p→q, facing left of the line; skip: [(from, to, z)] windows,
    lamels start above z there."""
    a, b = Vector(p), Vector(q); d = (b - a).normalized(); ln = (b - a).length
    _prism(f'DW{tag}_Back0', _strip(a, b, 0, 0.003), max([z0, *[s[2] for s in skip]]), z1, M['dwall'], 'CFG_Design_Wall')
    edges = [0, *[v for s in skip for v in s[:2]], ln]
    for k in range(0, len(edges), 2):
        if skip and edges[k + 1] - edges[k] > 0.02: _prism(f'DW{tag}_Back{k + 1}', _strip(a + d * edges[k], a + d * edges[k + 1], 0, 0.003), z0, z1, M['dwall'], 'CFG_Design_Wall')
    for i in range(int(ln / 0.06)):
        s = i * 0.06 + 0.01; za = max([z0, *[w[2] for w in skip if s + 0.04 > w[0] and s < w[1]]])
        _prism(f'DW{tag}_L{i}', _strip(a + d * s, a + d * (s + 0.04), 0.002, 0.024), za, z1, M['dwall'], 'CFG_Design_Wall')

def night_light(tag, p, out, z=1.15):
    """Reading light on the wall at p, reaching out into the room."""
    o = Vector((*out, 0)); c = Vector((p[0], p[1], z)); G = 'CFG_Night_Lights'; m = M['black']
    L.cyl_dir(f'NL{tag}_Base', c, c + o * 0.02, 0.04, m, G)
    L.tube(f'NL{tag}_Arm', [tuple(c + o * 0.018), tuple(c + o * 0.10 + Vector((0, 0, 0.06)))], 0.006, m, G)
    e = c + o * 0.12
    L.cyl(f'NL{tag}_Shade', (e.x, e.y, z + 0.04), 0.035, 0.07, m, G, segs=24, r2=0.025)
    L.cyl(f'NL{tag}_LED', (e.x, e.y, z + 0.004), 0.03, 0.002, M['led'], G, segs=24)

def oil_heater(tag, p, along, out, n=6):
    a, u, o = Vector(p), Vector(along), Vector(out)
    for i in range(n):
        q0 = a + u * (i * 0.08 + 0.006) + o * 0.02; q1 = a + u * (i * 0.08 + 0.074) + o * 0.11
        box(f'Oil{tag}_{i}', (min(q0.x, q1.x), min(q0.y, q1.y), 0.12), (max(q0.x, q1.x), max(q0.y, q1.y), 0.70), M['white'], 'CFG_Oil_Heaters', bevel=0.03, segs=3)

def round_table(c, r=0.45, parent='INT_Living'):
    L.cyl('Table_Top', (*c, 0.735), r, 0.03, M['tabletop'], parent, segs=64, bevel=0.006)
    L.cyl('Table_Stem', (*c, 0.375), 0.035, 0.70, M['black'], parent, segs=32)
    L.cyl('Table_Foot', (*c, 0.012), 0.24, 0.024, M['black'], parent, segs=48, bevel=0.006)

def coffee_table(c, w=0.66, d=0.48, parent='INT_Living'):
    L.rounded_rect_slab('Coffee_Top', c[0], c[1], 0.37, w, d, 0.025, d / 2 - 0.002, M['oak'], parent)
    for i in range(3):
        a = math.radians(90 + 120 * i); x, y = c[0] + 0.17 * math.cos(a), c[1] + 0.12 * math.sin(a)
        L.tube(f'Coffee_Leg{i}', [(x, y, 0.37), (x + 0.05 * math.cos(a), y + 0.05 * math.sin(a), 0)], 0.012, M['black'], parent)

def tv_corner(c, deg, z=1.42, w=0.94, h=0.545):
    """42" TV on a ceiling pole in a corner, turned to the sofa."""
    G = 'CFG_TV'; old = snapshot()
    box('TV_Panel', (-w / 2, 0, z), (w / 2, 0.03, z + h), M['black'], G, bevel=0.004)
    box('TV_Screen', (-w / 2 + 0.008, 0.03, z + 0.008), (w / 2 - 0.008, 0.033, z + h - 0.008), M['screen'], G)
    box('TV_Plate', (-0.1, -0.02, z + 0.17), (0.1, 0.0, z + 0.37), M['black'], G)
    L.tube('TV_Pole', [(0, -0.03, z + 0.2), (0, -0.03, L.CEIL)], 0.016, M['black'], G)
    L.cyl('TV_Rose', (0, -0.03, L.CEIL - 0.006), 0.05, 0.012, M['black'], G, segs=32)
    move(built_since(old), turn(deg, (0, 0), c))

KY = 14.8625         # wall line of a kitchen run in its own frame: x along the wall, fronts facing +y
def kitchen_run(tag, widths, mx, sink=None, hob=None, oven=None, wallcab=True, blind=0.0, hole=None, socket=None, micro=None, wall0=0.0):
    """Kitchen along a wall: base units `widths` from x = 0 (own frame, see KY), then a blind corner,
    single drawer and door fronts with 3 mm gaps, worktop with upstand, wall units, all catalogue
    sinks, taps, hobs, handles and frames. sink, hob, oven, micro: module number.
    wall0: start of the splashback (below 0 = into the corner). mx puts it in place."""
    old = snapshot(); G = 'INT_Kitchen'; F = M['front']; mods, x = [], 0.0
    for w in widths: mods.append((x, x + w)); x += w
    X1, FY, UY = x + blind, KY + 0.5985, KY + 0.3985
    for i, (a, b) in enumerate(mods):
        top = 0.66 if i == sink else 0.879
        box(f'{tag}C{i}', (a, KY, 0.10), (b, FY - 0.022, top), F, G, bevel=0)
        box(f'{tag}D{i}', (a + .0015, FY - 0.020, 0.682), (b - .0015, FY, 0.853), F, G, bevel=0.0015, segs=1)
        box(f'{tag}F{i}', (a + .0015, FY - 0.020, 0.102), (b - .0015, FY, 0.679), F, G, bevel=0.0015, segs=1)
        if wallcab: box(f'{tag}W{i}', (a + .0015, UY - 0.020, 1.503), (b - .0015, UY, 2.097), F, G, bevel=0.0015, segs=1)
    for k, a in enumerate((0.0, X1 - 0.018)): box(f'{tag}End{k}', (a, KY, 0.0), (a + 0.018, FY - 0.0205, 0.879), F, G, bevel=0)
    if sink is not None:       # hides the hollow behind the sink front
        a, b = mods[sink]; box(f'{tag}SF', (a, FY - .04, .60), (b, FY - .0205, .879), F, G, bevel=0)
    if blind: box(f'{tag}Blind', (x, KY, 0.10), (X1, FY - 0.022, 0.879), F, G, bevel=0)
    box(f'{tag}Plinth', (0, KY, 0.0), (X1, FY - 0.08, 0.10), F, G, bevel=0)
    if wallcab: box(f'{tag}WC', (0, KY, 1.501), (X1, UY - 0.022, 2.099), F, G, bevel=0)
    tops = [(0, X1)] if sink is None else [(0, mods[sink][0]), (mods[sink][1], X1)]
    for k, (a, b) in enumerate(tops):
        if b - a > .01:
            box(f'{tag}Top{k}', (a, KY, 0.88), (b, KY + .62, 0.915), M['top'], G, bevel=0); box(f'{tag}Lip{k}', (a, KY, 0.915), (b, KY + .02, 0.935), M['top'], G, bevel=0)
    old2 = snapshot()
    L.kitchen_kit(mods=mods, front_y=FY, up_y=UY, up_z0=1.526, up_z1=2.099, hob=((sum(mods[hob]) / 2, KY + .3075) if hob is not None else (0, 0)), hob_z=0.915, oven_mod=oven,
                  sink=(*mods[sink], KY, KY + .62) if sink is not None else None, wall=(wall0, X1, KY + .0035, 0.935, 1.50, *([hole] if hole else [])))
    for o in built_since(old2):
        if (hob is None and o.parent.name.startswith('CFG_Hob_')) or (not wallcab and re.search(r'_Wall\d|Gola_Wall', o.name)): bpy.data.objects.remove(o)
    if hole and hole[2] > .935: box(f'{tag}KLow', (hole[0], KY + .0035, .935), (hole[1], KY + .0095, hole[2]), M['kwall'], G, bevel=0)
    if micro is not None:
        a, b = mods[micro]; Q = 'CFG_Microwave'
        box('Micro_F', (a + .006, UY, 1.505), (b - .006, UY + .045, 1.885), M['black'], Q, bevel=.006); box('Micro_W', (a + .036, UY + .045, 1.55), (b - .166, UY + .047, 1.84), M['screen'], Q, bevel=.003)
        box('Micro_P', (b - .136, UY + .045, 1.60), (b - .036, UY + .047, 1.80), M['screen'], Q, bevel=.002)
    if socket is not None: L.plate(f'Socket_{tag}', socket, KY + .0095, 1.10, '+y', 2)
    move(built_since(old), mx)

def oval_table(c, l, w, deg=0, parent='CFG_Dining'):
    old = snapshot(); L.rounded_rect_slab('OTable', 0, 0, 0.72, l, w, 0.03, w / 2 - .002, M['tabletop'], parent)
    for s in (-1, 1): L.cyl(f'OTable_Stem{s}', (s * l * .23, 0, .36), .035, .72, M['black'], parent, segs=32); L.cyl(f'OTable_Foot{s}', (s * l * .23, 0, .012), .2, .024, M['black'], parent, segs=48, bevel=.006)
    move(built_since(old), turn(deg, (0, 0), c))

def tv_wall(tag, p, along, out, z=1.12, w=0.94, h=0.545):
    """TV flat on a wall at p, `out` into the room."""
    a, u, o = Vector((*p, 0)), Vector((*along, 0)), Vector((*out, 0))
    def B(n, ua, ub, va, vb, za, zb, m, bev):
        q, r = a + u * ua + o * va, a + u * ub + o * vb; box(n, (min(q.x, r.x), min(q.y, r.y), za), (max(q.x, r.x), max(q.y, r.y), zb), m, 'CFG_TV', bevel=bev)
    B(f'TV{tag}_Panel', -w / 2, w / 2, .01, .04, z, z + h, M['black'], .004); B(f'TV{tag}_Screen', -w / 2 + .008, w / 2 - .008, .04, .042, z + .008, z + h - .008, M['screen'], 0)

def sideboard(tag, x0, x1, y0, y1, n=3, h=0.52, parent='INT_Living'):
    """Low TV cabinet against a wall on its high-x side: white fronts facing the bow, oak top."""
    box(f'{tag}_Body', (x0 + .02, y0, .08), (x1, y1, h - .02), M['whitem'], parent, bevel=.002); box(f'{tag}_Foot', (x0 + .06, y0 + .03, 0), (x1, y1 - .03, .08), M['black'], parent, bevel=0)
    box(f'{tag}_Top', (x0 - .005, y0 - .005, h - .02), (x1, y1 + .005, h + .005), M['oak'], parent, bevel=.002); w = (y1 - y0) / n
    for i in range(n): box(f'{tag}_F{i}', (x0, y0 + i * w + .002, .083), (x0 + .019, y0 + (i + 1) * w - .002, h - .024), M['whitem'], parent, bevel=.002)

def single_bed(tag, cx, head_y, length=2.0, w=0.80, parent='INT_Bedroom'):
    """80 x 200 bed, head against a wall on the high-y side."""
    x0, x1, y0, y1 = cx - w / 2, cx + w / 2, head_y - length - .04, head_y - .01; W = M['bed']; T = mat('Tkanina - 01', '#8f8a83', .95)
    box(f'{tag}_Base', (x0, y0, .06), (x1, y1 - .06, .30), T, parent, bevel=.02, segs=3); box(f'{tag}_Head', (x0, y1 - .07, .06), (x1, y1, .92), T, parent, bevel=.03, segs=3)
    box(f'{tag}_Mat', (x0 + .015, y0 + .015, .29), (x1 - .015, y1 - .075, .48), W, parent, bevel=.04, segs=4)
    box(f'{tag}_Duvet', (x0 - .01, y0 - .005, .40), (x1 + .01, y1 - .62, .54), W, parent, bevel=.045, segs=4)
    box(f'{tag}_Pillow', (x0 + .10, y1 - .52, .47), (x1 - .10, y1 - .12, .60), W, parent, bevel=.055, segs=4)

# ---------------------------------------------------------------- sauna and bathtub
SAUNA = mat('INT_Sauna_Wood', '#c99e6b', 0.6)
SAUNA2 = mat('INT_Sauna_Bench', '#dcb887', 0.55)
STONE = mat('INT_Sauna_Stone', '#4b4a49', 0.95)
def sauna(x0, x1, y0, y1, bench=0.87, stove=(0, 0), low_ceiling=None):
    """Finnish sauna in a room: horizontal boards on every wall (open at door and window), a
    two-step bench along the west wall with backrest, round electric stove with stones and rail."""
    G = 'INT_Sauna'; poly = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    for i in range(4):
        for k, (a, b) in enumerate(edge_run(poly[i], poly[(i + 1) % 4])):
            z = 0.0; n = 0
            while z < L.CEIL - 0.02:
                _prism(f'Board{i}_{k}_{n}', _strip(a, b, 0, 0.014), z + 0.002, min(z + 0.093, L.CEIL - 0.01), SAUNA, G); z += 0.095; n += 1
        a, b = Vector(poly[i]), Vector(poly[(i + 1) % 4])
        for n in range(3): _prism(f'BoardTop{i}_{n}', _strip(a, b, 0, 0.013), 2.15 + n * 0.085, 2.15 + n * 0.085 + 0.083, SAUNA, G)
    def bench_at(tag, xa, xb, z):
        n = max(2, round((xb - xa) / 0.095)); w = (xb - xa) / n
        for i in range(n): box(f'Bench{tag}_{i}', (xa + i * w + 0.006, y0 + 0.02, z - 0.028), (xa + (i + 1) * w - 0.006, y1 - 0.02, z), SAUNA2, G, bevel=0.005)
        for y in (y0 + 0.12, (y0 + y1) / 2, y1 - 0.16): box(f'Bench{tag}_R{y:.2f}', (xa + 0.01, y, z - 0.075), (xb - 0.01, y + 0.04, z - 0.028), SAUNA2, G, bevel=0.004)
        box(f'Bench{tag}_Front', (xb - 0.028, y0 + 0.02, z - 0.10), (xb - 0.006, y1 - 0.02, z - 0.03), SAUNA2, G, bevel=0.004)
        for y in (y0 + 0.03, y1 - 0.07): box(f'Bench{tag}_Leg{y:.2f}', (xb - 0.055, y, 0), (xb - 0.015, y + 0.04, z - 0.05), SAUNA2, G, bevel=0.004)
    bench_at('Hi', x0 + 0.015, x0 + 0.015 + bench * 0.58, 0.90); bench_at('Lo', x0 + 0.015 + bench * 0.55, x0 + bench, 0.45)
    for k, z in enumerate((1.18, 1.30, 1.42)): box(f'Rest{k}', (x0 + 0.03, y0 + 0.10, z), (x0 + 0.055, y1 - 0.10, z + 0.075), SAUNA2, G, bevel=0.006)
    sx, sy = stove
    L.cyl('Stove', (sx, sy, 0.37), 0.17, 0.62, M['black'], G, segs=40, bevel=0.008)
    L.cyl('Stove_Rim', (sx, sy, 0.69), 0.18, 0.03, M['steel'], G, segs=40, bevel=0.004)
    import random; rnd = random.Random(5)
    for i in range(34):
        a, r = rnd.uniform(0, 6.28), 0.14 * math.sqrt(rnd.random()); s = rnd.uniform(0.028, 0.046)
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=s)
        for v in bm.verts: v.co *= rnd.uniform(0.8, 1.15)
        bmesh.ops.translate(bm, vec=(sx + r * math.cos(a), sy + r * math.sin(a), 0.70 + rnd.uniform(0, 0.05)), verts=bm.verts); finish(bm, f'Stone{i}', STONE, G, smooth=False)
    # safety rail and bucket
    r = 0.27; pts = [(sx + r * math.cos(math.radians(a)), sy + r * math.sin(math.radians(a)), 0.62) for a in range(100, 291, 19)]
    L.tube('Stove_Rail', pts, 0.012, SAUNA2, G)
    for p in (pts[1], pts[len(pts) // 2], pts[-2]): L.tube(f'Stove_Post{p[0]:.2f}{p[1]:.2f}', [(p[0], p[1], 0), p], 0.011, SAUNA2, G)
    L.cyl('Bucket', (x0 + bench - 0.13, y0 + 0.2, 0.53), 0.085, 0.16, SAUNA2, G, segs=28, r2=0.10, bevel=0.003)

def bathtub(cx, cy, w, l, parent='INT_Bathtub', tap=(1, 0)):
    """Free-standing bath, long side along y, with a floor-standing mixer on the side `tap`."""
    from interior_lib import rr_loop
    P = lambda u, v, z: Vector((cx + u, cy + v, z)); white = M['ceramic']; H = 0.57
    def sec(z, a, b, r): return [P(x, y, z) for x, y in rr_loop(0, 0, a, b, r, n=10)]
    out = [sec(0.0, w * .74, l * .82, .16), sec(0.02, w * .76, l * .84, .17), sec(0.25, w * .86, l * .92, .22), sec(0.48, w * .97, l * .985, .27), sec(H - .012, w, l, .29), sec(H, w - .008, l - .008, .286)]
    inn = [sec(H, w - .05, l - .05, .265), sec(H - .012, w - .06, l - .06, .26), sec(0.45, w - .12, l - .14, .23), sec(0.22, w - .22, l - .38, .17), sec(0.14, w - .32, l - .56, .12), sec(0.13, w - .42, l - .70, .08)]
    bm = bmesh.new(); rings = [[bm.verts.new(p) for p in r] for r in out + inn]; n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); finish(bm, 'Tub', white, parent)
    L.cyl('Tub_Drain', tuple(P(0, 0, 0.132)), 0.03, 0.005, M['bathfit'], parent, segs=28)
    tx, ty = tap; b = Vector((cx + tx * (w / 2 + 0.07), cy + ty, 0)); f = M['bathfit']; i = -1 if tx > 0 else 1
    L.cyl('TubTap_Foot', (b.x, b.y, 0.008), 0.05, 0.016, f, parent, segs=32, bevel=0.003)
    L.tube('TubTap', [(b.x, b.y, 0), (b.x, b.y, 0.86), (b.x + i * .03, b.y, 0.90), (b.x + i * .20, b.y, 0.90), (b.x + i * .22, b.y, 0.87), (b.x + i * .22, b.y, 0.82)], 0.013, f, parent, segs=16)
    L.cyl_dir('TubTap_Mix', (b.x, b.y - 0.07, 0.72), (b.x, b.y + 0.07, 0.72), 0.02, f, parent)
    L.tube('TubTap_Lever', [(b.x, b.y + 0.07, 0.72), (b.x, b.y + 0.10, 0.76)], 0.006, f, parent)
    L.tube('TubTap_Hand', [(b.x, b.y - 0.07, 0.72), (b.x, b.y - 0.10, 0.75), (b.x, b.y - 0.10, 0.95)], 0.011, f, parent)

# ---------------------------------------------------------------- export
def finish_file(gltf, model_gltf, share=(), more=()):
    """After export(): give the CAD materials their full look from the model file (same texture files)."""
    j = json.load(open(gltf)); by = {}
    for f in (*more, model_gltf):          # more: files whose CAD pieces were used as well
        q = json.load(open(f)); by |= {m['name']: (m, q, f) for m in q['materials']}
    im, tx, sm = j.setdefault('images', []), j.setdefault('textures', []), j.setdefault('samplers', [])
    assert not im, 'layout parts carry no pictures of their own'
    done = {}
    def tex(i, s, f):
        k = (f, i)
        if k not in done:
            t = dict(s['textures'][i]); im.append(dict(s['images'][t['source']])); t['source'] = len(im) - 1
            if 'sampler' in t: sm.append(dict(s['samplers'][t['sampler']])); t['sampler'] = len(sm) - 1
            tx.append(t); done[k] = len(tx) - 1
        return done[k]
    def walk(o, s, f):
        if isinstance(o, dict): return {k: ({**v, 'index': tex(v['index'], s, f)} if isinstance(v, dict) and 'index' in v else walk(v, s, f)) for k, v in o.items()}
        return [walk(v, s, f) for v in o] if isinstance(o, list) else o
    for i, m in enumerate(j['materials']):
        if m['name'] in by: j['materials'][i] = walk(*by[m['name']])
    for k in ('images', 'textures', 'samplers'):
        if not j[k]: del j[k]
    if any('KHR_materials_specular' in m.get('extensions', {}) for m in j['materials']): j['extensionsUsed'] = sorted({*j.get('extensionsUsed', []), 'KHR_materials_specular'})
    for n in j['nodes']: n['name'] = re.sub(r'\.\d{3}$', '', n['name'])
    # share: [(from part, to part, name pattern, move (x, y, z), scale (x, y, z))]: groups another layout
    # shows in a second place use the same meshes, so the file does not carry them twice
    byname = lambda n: next(i for i, q in enumerate(j['nodes']) if q['name'] == n)
    for src, dst, rx, (mx, my, mz), (sx, sy, sz) in share:
        for i in list(j['nodes'][byname(src)]['children']):
            g = j['nodes'][i]
            if not re.search(rx, g['name']): continue
            kids = []
            for c in g['children']:
                q = j['nodes'][c]; assert not {'translation', 'rotation', 'scale', 'matrix'} & set(q)
                j['nodes'].append({'name': q['name'], 'mesh': q['mesh'], 'translation': [mx, mz, -my], 'scale': [sx, sz, sy]}); kids.append(len(j['nodes']) - 1)
            j['nodes'].append({'name': g['name'], 'children': kids}); j['nodes'][byname(dst)]['children'].append(len(j['nodes']) - 1)
    json.dump(j, open(gltf, 'w'))
