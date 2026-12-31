"""Outer-wall openings of the order-form plans for Modern 10 / 15 / 16, used by build_layouts.py (walls)
and build_facade.py (green wall and cut panel between the windows).
(from, to, bottom, top) along the wall; 'E' = stern wall, along y; a door has 'door' as 5th value,
'open' = the recess under the roof stairs."""
FULL = (0.0, 2.10)
def plan_b(kx, bx, ward, bed, stern):
    """Modern 15 plan 2 and Modern 16: kx, bx = kitchen and bathroom cross walls."""
    return {'N': [(kx - 1.33, kx - .18, 1.00, 1.45), (*{152.75: (153.17, 154.33), 153.30: (153.79, 154.95)}[kx], .95, 2.10), (bx - .51, bx - .07, *FULL), (*ward, *FULL)],
            'S': [(kx - 1.33, kx - .18, *FULL), (bx - .53, bx - .07, *FULL), (*bed, *FULL)], 'E': stern}
def one(key, kx, table):
    """plan_b without the twin room: kitchen wall at kx, a full-height window by the dining table."""
    w = WIN[key]; k = min(x for x in w['N'] if x[2] == 1.0)[0] + 1.33; mv = lambda q: (q[0] + kx - k, q[1] + kx - k, *q[2:])
    return {'N': [(table - .575, table + .575, *FULL), mv(w['N'][0]), *w['N'][2:]], 'S': [mv(w['S'][0]), *w['S'][1:]], 'E': w['E']}
WIN = {
  'm10_1': {'S': [(87.65, 88.85, 0.96, 1.41), (89.55, 90.73, *FULL)], 'N': [(88.42, 88.84, 0.0, 2.15), (89.96, 90.41, 0.0, 2.15)],
            'E': [(16.235, 16.885, 0.0, 2.15, 'door')]},
  'm15_1': {'S': [(151.07, 152.24, *FULL), (156.74, 157.92, *FULL)], 'N': [(151.05, 151.90, *FULL), (153.97, 154.42, *FULL), (156.76, 157.94, *FULL)],
            'E': [(17.13, 17.83, 0.0, 2.10, 'door'), (18.64, 19.27, 1.15, 2.46, 'open')]},
  'm15_2': plan_b(152.75, 156.01, (156.90, 158.02), (156.98, 158.16), [(15.365, 16.065, 0.0, 2.10, 'door'), (16.25, 17.40, *FULL), (18.64, 19.27, 1.15, 2.46, 'open')]),
  'm16_1': plan_b(153.30, 156.81, (157.75, 158.95), (157.75, 158.95), [(15.365, 16.065, 0.0, 2.10, 'door'), (16.30, 17.35, 0.55, 2.10), (17.69, 18.52, 1.16, 2.47, 'open')]),
}
WIN['m15_3'] = one('m15_2', 154.74, 152.00); WIN['m16_2'] = one('m16_1', 155.44, 152.50)
# Modern 12 and 14: the Modern 11 house, 1.20 m / 2.40 m longer. Three-part living-room windows of 2.40 m on both sides,
# kitchen strip window, bathroom window 45 cm, bedroom windows 1.20 m (order form plans; heights as on the Modern 11)
def _long(d, s, n):
    live = (84.42, 86.82, 0.0, 2.10, 'three')
    return {'S': [live, (87.76, 88.96, 1.02, 1.46), (*s, 0.0, 2.10)], 'N': [live, (89.38, 89.83, 0.0, 2.10), (*n, 0.0, 2.10)],
            'E': [(16.775, 17.475, 0.0, 2.10, 'door'), (18.274, 18.8655, 1.356, 2.50, 'open')]}
WIN |= {'m12_1': _long(1.2, (90.91, 92.12), (91.24, 91.69)), 'm12_2': _long(1.2, (90.92, 92.12), (90.82, 91.82)),
        'm14_1': _long(2.4, (91.13, 92.33), (91.27, 92.47)), 'm14_2': _long(2.4, (91.60, 92.80), (91.64, 92.84))}
SHELL = {'m10': dict(W=85.13, E=91.62, S=14.863, N=18.011, OS=14.6125, ON=18.2612, OE=91.8708, XL=86.745, end=91.59),
         'm15': dict(W=148.21, E=159.07, S=15.253, N=19.266, OS=15.003, ON=19.516, OE=159.32, XL=150.62, end=159.29),
         'm16': dict(W=148.45, E=160.21, S=15.253, N=19.266, OS=15.003, ON=19.516, OE=160.46, XL=151.04, end=160.18),
         **{f'm{n}': dict(W=84.37, E=91.62 + d, S=14.8625, N=18.8625, OS=14.6125, ON=19.1125, OE=91.87 + d, XL=84.39, X0=84.12, end=91.59 + d) for n, d in ((12, 1.2), (14, 2.4))}}

WET = {('m10_1', 'N', 0), ('m15_1', 'N', 1), ('m15_2', 'N', 2), ('m15_3', 'N', 2), ('m16_1', 'N', 2), ('m16_2', 'N', 2), *((f'm{k}', 'N', 1) for k in ('12_1', '12_2', '14_1', '14_2'))}      # full-height bathroom window behind the toilet: blinds only, no curtains

def solid_runs(key):
    """Per side wall: [(x0, x1, holes)] between the full-height windows, as build_facade.py wants them."""
    s = SHELL[key[:3]]; r = {}
    for side in 'SN':
        x, runs, holes = s['XL'] + .03, [], []
        for w in sorted(WIN[key][side]):
            if w[2] > .5: holes.append(w); continue
            runs.append((x, w[0] - .03, holes)); x, holes = w[1] + .03, []
        runs.append((x, s['end'], holes)); r[side] = [q for q in runs if q[1] - q[0] > .12]
    return r
