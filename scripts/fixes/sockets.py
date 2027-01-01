"""Wall sockets where they belong: above free worktop and whole on the kitchen panel (never behind the hob, the sink or a
microwave), low on a bare wall, in reach beside a bed. Also Modern 12, two bedrooms: the kitchen panel ends with the kitchen.
usage: python3 scripts/fixes/sockets.py <folder with unpacked models> [only these, e.g. 11-layouts]      (meshopt.mjs unpack before, pack after; run once)
CAD metres, x y z up = glTF (x, z, -y). A move: box of the plate now, then dx dy dz, and True to stand it upright."""
import json, sys, base64, struct, os
W = 14.86, 14.90
MOVES = {
    '10-interior-later': [((88.85, 89.11, *W, 1.0, 1.2), (-1.38, 0, .10), True)],                          # from behind the hob to the narrow end of the panel
    '11-layouts': [((87.70, 87.89, *W, 1.0, 1.2), (-1.425, 0, .18), False)],                               # the same; 1.28 m clears the microwave
    '11-layouts-later': [((87.05, 87.25, 18.83, 18.86, 1.0, 1.2), (-.47, 0, 0), False), ((88.22, 88.25, 14.89, 15.0, .40, .50), (0, 1.165, .60), False)],   # between hob and sink; from behind the headboard to beside the switch above it
    '12-layout-one': [((87.50, 87.70, *W, 1.0, 1.2), (.055, 0, 0), False), ((89.13, 89.16, 15.70, 15.90, 1.0, 1.2), (0, 0, -.80), False)],
    '12-layout-two': [((87.50, 87.70, *W, 1.0, 1.2), (0, 0, -.80), False), ((89.13, 89.16, 15.70, 15.90, 1.0, 1.2), (0, -.44, 0), False)],    # no panel beside the window here: on the side wall over the worktop
    '14-layout-one': [((87.50, 87.70, *W, 1.0, 1.2), (.055, 0, 0), False), ((89.13, 89.16, 15.70, 15.90, 1.0, 1.2), (0, 0, -.80), False)],
    '14-layout-two': [((87.50, 87.70, *W, 1.0, 1.2), (-.045, 0, 0), False), ((89.13, 89.16, 15.70, 15.90, 1.0, 1.2), (0, 0, -.80), False)],
    '15-interior': [((154.75, 154.95, 15.25, 15.29, 1.0, 1.2), (-.725, 0, .18), False), ((153.15, 153.35, 15.25, 15.29, 1.0, 1.2), (.705, 0, .18), False)],   # one row between hob and sink
    '15-layout-two': [((153.94, 154.06, 16.49, 16.53, .98, 1.12), (-.08, 0, 0), False)],      # toilet light switch: clear of the door frame
    '15-layout-three': [((152.79, 152.82, 17.25, 17.45, .25, .35), (0, 1.05, .50), False)],                  # twin room: over the mattress, near the pillow
    '16-layouts': [((153.34, 153.37, 17.25, 17.45, .25, .35), (0, 1.05, .50), False)]}

class Model:
    def __init__(s, path):
        s.path, s.g = path, json.load(open(path)); assert len(s.g['buffers']) == 1 and 'EXT_meshopt_compression' not in s.g.get('extensionsUsed', []), 'unpack first'
        s.head, b = s.g['buffers'][0]['uri'].split(',', 1); s.buf = bytearray(base64.b64decode(b)); s.par = {c: i for i, n in enumerate(s.g['nodes']) for c in n.get('children', [])}
    def at(s, i):
        t = [0, 0, 0]
        while i is not None: n = s.g['nodes'][i]; assert not {'matrix', 'rotation', 'scale'} & set(n), n['name']; t = [a + b for a, b in zip(t, n.get('translation', [0, 0, 0]))]; i = s.par.get(i)
        return t
    def loc(s, a): v = s.g['bufferViews'][a['bufferView']]; return v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride')
    def read(s, k): a = s.g['accessors'][k]; o, st = s.loc(a); return [struct.unpack_from('<3f', s.buf, o + i * (st or 12)) for i in range(a['count'])]
    def write(s, k, P):
        a = s.g['accessors'][k]; o, st = s.loc(a)
        for i, p in enumerate(P): struct.pack_into('<3f', s.buf, o + i * (st or 12), *p)
        if 'min' in a: a['min'], a['max'] = [min(p[c] for p in P) for c in range(3)], [max(p[c] for p in P) for c in range(3)]
    def prims(s, start):
        for i, n in enumerate(s.g['nodes']):
            if 'mesh' in n and n['name'].startswith(start):
                for p in s.g['meshes'][n['mesh']]['primitives']: yield s.at(i), p
    def save(s): s.g['buffers'][0]['uri'] = s.head + ',' + base64.b64encode(bytes(s.buf)).decode(); json.dump(s.g, open(s.path, 'w'), separators=(',', ':'), ensure_ascii=False)

for f, moves in MOVES.items():
    if sys.argv[2:] and f not in sys.argv[2:]: continue
    m = Model(os.path.join(sys.argv[1], f'modern-proline-{f}.gltf.json')); count = [0] * len(moves)
    for t, p in m.prims('INT_Electric'):
        kp, kn = p['attributes']['POSITION'], p['attributes']['NORMAL']; P, N = m.read(kp), m.read(kn); Q, R = list(P), list(N)
        for j, ((x0, x1, y0, y1, z0, z1), (dx, dy, dz), up) in enumerate(moves):
            cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
            for i, q in enumerate(P):
                x, y, z = q[0] + t[0], -(q[2] + t[2]), q[1] + t[1]
                if not (x0 <= x <= x1 and y0 <= y <= y1 and z0 <= z <= z1): continue
                if up: x, z = cx - (z - cz), cz + (x - cx); n = N[i]; R[i] = (-n[1], n[0], n[2])      # a quarter turn on the wall
                Q[i] = (x + dx - t[0], z + dz - t[1], -(y + dy) - t[2]); count[j] += 1
        m.write(kp, Q); m.write(kn, R)
    assert all(count), (f, count)
    if f == '12-layout-two':      # kitchen ends at x 87.95, the window runs on to 87.76: one piece of panel stood in front of it
        t, p = next(m.prims('INT_Kitchen__MAT_Kitchen_Wall')); k = p['attributes']['POSITION']; P = [(q[0] + t[0], q[1], q[2]) for q in m.read(k)]
        a = m.g['accessors'][p['indices']]; o, _ = m.loc(a); fm, sz = {5123: ('<3H', 6), 5125: ('<3I', 12)}[a['componentType']]; gone = 0
        box = lambda b: [P[i] for i in range(b * 24, b * 24 + 24)]                                         # four boxes of 24 points
        bad = [b for b in range(len(P) // 24) if max(q[0] for q in box(b)) < 87.951 and max(q[1] for q in box(b)) - min(q[1] for q in box(b)) > .5]; assert len(bad) == 1, bad
        for i in range(a['count'] // 3):
            tri = struct.unpack_from(fm, m.buf, o + i * sz)
            if tri[0] // 24 in bad: struct.pack_into(fm, m.buf, o + i * sz, tri[0], tri[0], tri[0]); gone += 1
        m.write(k, [(max(q[0], 87.950) - t[0], q[1], q[2]) for q in P]); print('  panel cut to the kitchen,', gone, 'triangles of the piece before the window gone')
    m.save(); print(f, count)
