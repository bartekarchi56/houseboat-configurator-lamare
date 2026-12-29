"""Tileable detail textures for the rich look (src/engine/look.js). All drawn here, no photos.
   Each file: RG = surface slope (0.5 = flat), B = brightness variation (0.5 = none), 512 px.
   python3 scripts/look/make_textures.py assets/look"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
N = 512; out = sys.argv[1]; R = np.random.default_rng(7)
y, x = np.mgrid[0:N, 0:N] / N; T = 2 * np.pi
blur = lambda a, s: G(a, s, mode='wrap')
def noise(s):
    a = blur(R.standard_normal((N, N)), s); return a / a.std()
def save(name, h, tone, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    a = np.stack([.5 - gx, .5 - gy, .5 + tone], -1)
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8')).save(f'{out}/{name}.webp', lossless=True, exact=True)
# Fabric: plain weave of slightly uneven yarns, 40 x 40 per tile
n = 40; wob = noise(9) * .0016; u, v = (x + wob) * n, (y + np.roll(wob, 60, 0)) * n
over = (np.floor(u) + np.floor(v)) % 2
warp = np.abs(np.sin(np.pi * u)) ** .7 * (.62 + .38 * np.cos(np.pi * (v - np.floor(v) - .5)) * np.where(over, 1, -.6))
weft = np.abs(np.sin(np.pi * v)) ** .7 * (.62 + .38 * np.cos(np.pi * (u - np.floor(u) - .5)) * np.where(over, -.6, 1))
h = np.maximum(warp, weft) + noise(1.2) * .05
save('fabric', blur(h, .8), (h - h.mean()) * .32 + noise([1, 14]) * .018 + noise([14, 1]) * .018 + noise(24) * .012, .75)
# Leather / boucle for the chairs: pebbled grain (cells)
pts = R.random((900, 2)); d1 = np.full((N, N), 9.); d2 = d1.copy()
for px, py in pts:
    dx = np.abs(x - px); dx = np.minimum(dx, 1 - dx); dy = np.abs(y - py); dy = np.minimum(dy, 1 - dy); d = np.hypot(dx, dy)
    d2 = np.where(d < d1, d1, np.minimum(d2, d)); d1 = np.minimum(d1, d)
h = np.clip((d2 - d1) * 60, 0, 1) ** .6
save('leather', blur(h, 1.6) + noise(3) * .02, (h - h.mean()) * .10 + noise(20) * .014, 1.5)
# Oak: long grain along x, with pores and slow bands
g = noise([1.0, 60]) * .55 + noise([2.6, 90]) * .8 + noise([10, 120]) * 1.0
ring = np.sin(T * (y * 9 + noise([26, 70]) * .16)); pores = -np.clip(noise([.6, 9]) - 1.6, 0, 2)
t = g * .03 + ring * .035 + pores * .10
save('oak', blur(pores * .5 + g * .06, .6), t - t.mean(), .7)
# Plaster / painted panel: fine roller texture
h = noise(1.6) * .6 + noise(4) * .5
save('plaster', h * .1, noise(40) * .003 + h * .004, .55)
print('ok')
