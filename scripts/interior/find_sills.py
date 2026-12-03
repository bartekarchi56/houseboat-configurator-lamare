import json, math, sys, re
def pip(pt, poly):
    x, y = pt; c = False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i][:2], poly[i - 1][:2]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
    return c
def hit(p, n, a, b):
    # ray p + t n vs segment a-b
    dx, dy = b[0] - a[0], b[1] - a[1]
    den = n[0] * dy - n[1] * dx
    if abs(den) < 1e-9: return None
    wx, wy = a[0] - p[0], a[1] - p[1]
    t = (wx * dy - wy * dx) / den; u = (wx * n[1] - wy * n[0]) / den
    return t if t >= -1e-4 and -1e-4 <= u <= 1 + 1e-4 else None
def spans(m, MAXT=0.6, STEP=0.02):
    fp = json.load(open(f'fp{m}.json')); segs = [s for s in json.load(open(f's{m}.json')) if 'Ściany' in s[3] or 'Słupy' in s[3]]
    polys = fp['floor']; inside = lambda q: any(pip(q, p) for p in polys)
    cnt = {}
    for p in polys:
        for i in range(len(p)):
            a, b = tuple(round(v, 4) for v in p[i - 1][:2]), tuple(round(v, 4) for v in p[i][:2])
            k = tuple(sorted([a, b])); cnt[k] = cnt.get(k, 0) + 1
    out = []
    for (a, b), c in cnt.items():
        if c != 1: continue
        L = math.dist(a, b)
        if L < 0.05: continue
        d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (-d[1], d[0])
        mid = ((a[0] + b[0]) / 2 + n[0] * 0.01, (a[1] + b[1]) / 2 + n[1] * 0.01)
        if not inside(mid): n = (-n[0], -n[1])
        k = int(L / STEP); deps = []
        for i in range(k + 1):
            s = min(L, (i + 0.5) * STEP)
            p = (a[0] + d[0] * s - n[0] * 0.001, a[1] + d[1] * s - n[1] * 0.001)
            hs = sorted((t, mt) for (q, r, mt, o) in segs if (t := hit(p, n, q, r)) is not None and t < MAXT)
            if not hs: deps.append(-1)
            elif hs[0][0] > 0.015 and re.search('Czerń krucza|Antracyt', hs[0][1]): deps.append(hs[0][0] + 0.015)
            else: deps.append(None)
        # a doorway with no frame (open passage between two glazed parts) takes its neighbours' depth
        i = 0
        while i < len(deps):
            if deps[i] == -1:
                j = i
                while j < len(deps) and deps[j] == -1: j += 1
                l = deps[i - 1] if i > 0 else None; r = deps[j] if j < len(deps) else None
                fill = max(l, r) if (l and r and l > 0 and r > 0) else None
                for q in range(i, j): deps[q] = fill
                i = j
            else: i += 1
        cur = None
        for i, dep in enumerate(deps):
            s = min(L, (i + 0.5) * STEP)
            if dep:
                if cur and abs(cur[3] - dep) < 0.04: cur[1] = s + STEP / 2; cur[3] = max(cur[3], dep)
                else:
                    if cur: out.append(cur)
                    cur = [a, s + STEP / 2, (d, n), dep, s - STEP / 2]
            elif cur: out.append(cur); cur = None
        if cur: out.append(cur)
    res = []
    for a, s1, (d, n), dep, s0 in out:
        if s1 - s0 < 0.1: continue
        res.append({'a': [a[0] + d[0] * s0, a[1] + d[1] * s0], 'b': [a[0] + d[0] * s1, a[1] + d[1] * s1], 'n': n, 'depth': round(dep, 3)})
    return res
if __name__ == '__main__':
    for m in ('10', '11', '15'):
        r = spans(m); json.dump(r, open(f'sills{m}.json', 'w'))
        print(m, len(r)); [print('  ', [round(v, 2) for v in x['a']], [round(v, 2) for v in x['b']], x['depth']) for x in r]
