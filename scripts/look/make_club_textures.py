"""Pictures for the La Mare Club interior (photos of the boat in Bydgoszcz) and the chevron floor of the "Herringbone flooring" extra:
  assets/textures/club_wood_*        fine-striped dark wood of the wall panels, bar and kitchen wall (1.2 m, grain upwards)
  assets/textures/club_marble_color  light marble worktop (1.2 m)
  assets/catalog/tex/<floor>-chevron.jpg and assets/textures/chevron_normal.jpg   the four floors laid as a chevron (2.4 m, 60 cm columns)
Run: python3 scripts/look/make_club_textures.py        (needs numpy, scipy, Pillow)"""
import glob, os, sys
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets')
rng = np.random.default_rng(16)
def save(a, f, q=86): Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype(np.uint8)).save(os.path.join(ROOT, f), quality=q, optimize=True, subsampling=0 if q > 88 else 2)
def noise(h, w, sy, sx):
    n = gaussian_filter(rng.standard_normal((h, w)).astype(np.float32), (sy, sx), mode='wrap'); return (n - n.mean()) / n.std()

def club_wood(n=1024):
    warp = noise(n, n, 160, 60) * 5; x = np.arange(n)[None] + warp; y = np.arange(n)[:, None] * np.ones((1, n))
    def line(s): l = noise(4, n, .1, s)[0]; return map_coordinates(l, [x.ravel() % n], order=1, mode='wrap').reshape(n, n)
    g = .40 * line(26) + .42 * line(9) + .30 * line(3) + .22 * noise(n, n, 60, .8) + .12 * noise(n, n, 14, .6)
    pore = np.clip(noise(n, n, 9, .55) - 1.5, 0, 2) * .35
    v = np.clip(.5 + g * .2 - pore, 0, 1)[..., None]
    save(np.array([.150, .124, .110]) * (1 - v) + np.array([.345, .287, .250]) * v, 'textures/club_wood_color.jpg', 88)
    save(np.repeat(np.clip(.50 + .10 * (1 - v) + pore[..., None] * .25, 0, 1), 3, 2), 'textures/club_wood_rough.jpg')

def marble(n=1024):
    c = .1 * noise(n, n, 120, 120) + .08 * noise(n, n, 30, 45); a = np.full((n, n), .90) + .022 * c * 3
    for s, k, w in ((70, .30, 34), (38, .17, 26), (20, .10, 30)):
        f = noise(n, n, s, s * 1.6) + .07 * noise(n, n, 9, 9); a -= k * np.exp(-(f * w) ** 2 / 9) * np.clip(.45 + .5 * noise(n, n, 60, 60), 0, 1)
    a = gaussian_filter(a, .7, mode='wrap')[..., None]
    save(a * np.array([1, .985, .955]) - (1 - a) * np.array([0, .02, .05]), 'textures/club_marble_color.jpg', 88)

# ---- chevron: columns 60 cm wide along u, boards 15 cm high at the joint, leaning 35 degrees
S, N, COL, PITCH, SLOPE = 2.4, 2048, .6, .15, np.tan(np.radians(35))
def layout():
    u, v = np.meshgrid((np.arange(N) + .5) / N * S, (np.arange(N) + .5) / N * S)
    col = np.floor(v / COL).astype(int); t = v / COL % 1; up = col % 2 == 0                        # columns run along u, boards lean across v
    s = (u + np.where(up, t, 1 - t) * COL * SLOPE) % S; k = np.floor(s / PITCH).astype(int); w = s / PITCH % 1
    c = np.cos(np.arctan(SLOPE))
    across = (w - .5) * PITCH * c; along = (t - .5) * COL / c + np.where(up, -1, 1) * across * SLOPE
    edge = np.minimum(np.minimum(w, 1 - w) * PITCH * c, np.minimum(t, 1 - t) * COL)                 # metres to the nearest joint
    return col * 16 + k, along, across, edge
def boards(ids, along, across):
    """One grey wood picture: every board has its own grain, some with a cathedral or a knot."""
    M = 1024; mm = M / 1.6
    fine = noise(M, M, .9, 34) * .5 + noise(M, M, 2.2, 60) * .6 + noise(M, M, .6, 9) * .22          # grain along x
    broad = noise(M, M, 9, 120); bend = noise(M, M, 40, 90); out = np.zeros_like(along); tone = np.zeros_like(along)
    for i in range(ids.max() + 1):
        m = ids == i
        if not m.any(): continue
        ox, oy = rng.uniform(0, M, 2); a, b = along[m], across[m].copy(); f = rng.choice([-1, 1]); a = a * f
        dark = 0
        for _ in range(rng.choice([0, 0, 1, 1, 2])):                                              # knots push the grain aside
            ka, kb, r = rng.uniform(-.28, .28), rng.uniform(-.045, .045), rng.uniform(.004, .011); d = np.hypot((a - ka) / 2.3, b - kb)
            b += np.sign(b - kb) * -r * 1.5 * np.exp(-(d / (r * 2.6)) ** 2); dark = dark - 1.5 * np.exp(-(d / r) ** 2) - .55 * np.exp(-(d / (r * 3.2)) ** 2)
        smp = lambda t, kx=1, ky=1: map_coordinates(t, [(b * mm * ky + oy) % M, (a * mm * kx + ox) % M], order=1, mode='wrap')
        g = .62 * smp(fine) + .45 * smp(broad)
        if rng.random() < .55:                                                                     # cathedral: long arches
            c0 = rng.uniform(-.03, .03); q = (b - c0) * 1000 / rng.uniform(4.2, 6.5); ph = np.sqrt(q * q + 6) * 1.35 - a * rng.uniform(9, 16) + .5 * smp(bend)
            g += .55 * np.clip(np.sin(ph * 2.1), -1, .6) * np.exp(-(q / 9) ** 2)
        out[m] = g + dark; tone[m] = rng.normal(0, 1)
    return out, tone

if __name__ == '__main__':
    club_wood(); marble()
    ids, along, across, edge = layout(); g, tone = boards(ids, along, across); joint = np.clip(1 - edge / .0011, 0, 1)
    want = {'r278-buckeye-natural': ([.80, .635, .455], [.52, .375, .25]), 'r286-paisley-tan-oak': ([.80, .665, .43], [.56, .43, .255])}
    for f in sorted(glob.glob(os.path.join(ROOT, 'catalog/tex/floor-*.jpg'))):
        if 'chevron' in f: continue
        a = np.asarray(Image.open(f).convert('RGB').resize((256, 256), Image.BOX)) / 255.
        lum = a.mean(2); hi, lo = a[lum >= np.quantile(lum, .8)].mean(0), a[lum <= np.quantile(lum, .2)].mean(0)     # the floor's own light and dark tone
        hi, lo = hi * 1.07, lo * .84
        v = np.clip(.60 + .17 * g + .10 * tone, 0, 1.15)[..., None]; c = lo + (hi - lo) * v
        c *= (1 - .72 * joint)[..., None]
        save(np.clip(c, 0, 1), os.path.relpath(f, ROOT).replace('.jpg', '-chevron.jpg'), 84)
    h = -1.6 * np.clip(1 - edge / .0022, 0, 1) + .10 * g; dy, dx = np.gradient(gaussian_filter(h, .6, mode='wrap'))
    n = np.dstack([-dx, dy, np.full_like(h, .9)]); n /= np.linalg.norm(n, axis=2, keepdims=True); save(n * .5 + .5, 'textures/chevron_normal.jpg', 88)
