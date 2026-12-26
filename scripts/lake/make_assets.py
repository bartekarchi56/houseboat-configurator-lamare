"""Images of the live lake (src/engine/lake.js):   python3 make_assets.py <band.png of render_shore.py>
  assets/lake/sky.jpg     sky dome, straight up to a little under the horizon, from pano.jpg (a 360° sky rendered with
                          Blender's Nishita sky; its script is in the history of this repository: scripts/plates/render_plates.py)
  assets/lake/shore.webp  the 360° shore band in four rows (clear above the trees)
  assets/lake/water.jpg   three grey tiles side by side: ripple slope x, slope z, and the light net on the bed"""
import sys, os
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); O = os.path.join(R, 'assets', 'lake'); os.makedirs(O, exist_ok=True)
# --- sky: only the part above the old tree line is used; under it the last clean row is repeated
p = np.asarray(Image.open(os.path.join(R, 'scripts/lake/pano.jpg')).convert('RGB')).astype(np.float32); H, W = p.shape[:2]
# its sun stands 56 degrees right of -Z; turned to the sun of the configurator (stage.js: x 12, z 8 = 123.7 degrees)
top = np.roll(p[:H // 2 - 40], round((123.7 - 56) / 360 * W), 1); a = Image.fromarray(top.astype(np.uint8)).resize((2048, 640), Image.LANCZOS)
a.save(os.path.join(O, 'sky.jpg'), quality=90, subsampling=0); print('sky covers', 90, 'to', round(40 / H * 180, 2), 'deg')
# --- shore
b = Image.open(sys.argv[1]).convert('RGBA'); w, h = b.size; n = w // 4; h4 = h // 4 * 4; out = Image.new('RGBA', (n, h4 * 4))
q = np.asarray(b).astype(np.float32)[h - h4:]; al = q[..., 3:]                      # PNG is straight alpha; bleed colour under the clear part
# sky showing under the crowns of trees behind a hilltop: closed with the hazy colour of the trees above it
A0 = al[..., 0].copy(); above = np.maximum.accumulate(A0 > 200, 0); gap = above & (A0 < 250)          # clear, with something above it
last = np.zeros((w, 3), np.float32)
for y in range(h4):
    solid = A0[y] > 200; last[solid] = q[y, solid, :3]; f = gap[y]
    k = A0[y, f, None] / 255; q[y, f, :3] = q[y, f, :3] * k + last[f] * (1 - k); q[y, f, 3] = 255
al = q[..., 3:].copy(); keep = q[..., 3].copy()
for _ in range(6):
    m = al[..., 0] > 8; c = q[..., :3]; up = np.roll(c, -1, 0); mu = np.roll(m, -1, 0); mu[-1] = m[-1]; f = ~m & mu; c[f] = up[f]; al = np.where(f[..., None], 9, al)
q[..., 3] = keep
im = Image.fromarray(q.astype(np.uint8), 'RGBA')
for k in range(4): out.paste(im.crop((k * n, 0, (k + 1) * n, h4)), (0, k * h4))
out.save(os.path.join(O, 'shore.webp'), quality=88, alpha_quality=90, method=6, exact=True); print('shore', out.size)
# --- ripples: a wind-wave spectrum on a tile that repeats, 4 m wide; light net: rays bent by it, gathered on the bed
N, L = 512, 4.0; rng = np.random.default_rng(4)
kx = np.fft.fftfreq(N, L / N) * 2 * np.pi; KX, KZ = np.meshgrid(kx, kx); K = np.hypot(KX, KZ); K[0, 0] = 1
c = (KX * .8 + KZ * .6) / K; S = K ** -4.6 * np.exp(-(2 * np.pi / 1.5 / K) ** 2) * (.35 + .65 * c ** 2) * np.exp(-(K / 90) ** 2); S[0, 0] = 0
A = np.sqrt(S) * np.exp(2j * np.pi * rng.random((N, N))); ht = np.fft.ifft2(A)
sx = np.real(np.fft.ifft2(1j * KX * A)); sz = np.real(np.fft.ifft2(1j * KZ * A)); s = np.sqrt((sx ** 2 + sz ** 2).mean()); sx /= s; sz /= s
enc = lambda v: np.clip(127.5 + v * 42, 0, 255)                                     # rms slope 1 = 42 steps
S2 = K ** -4.2 * np.exp(-(2 * np.pi / 1.3 / K) ** 2) * np.exp(-(K / 60) ** 2); S2[0, 0] = 0; A2 = np.sqrt(S2) * np.exp(2j * np.pi * rng.random((N, N)))
cx = np.real(np.fft.ifft2(1j * KX * A2)); cz = np.real(np.fft.ifft2(1j * KZ * A2)); cs = np.sqrt((cx ** 2 + cz ** 2).mean()); acc = np.zeros((N, N)); U = 5
g = (np.arange(N * U) / U); GX, GZ = np.meshgrid(g, g); i = GX.astype(int) % N; j = GZ.astype(int) % N; d = 15.0
px = GX + cx[j, i] / cs * d; pz = GZ + cz[j, i] / cs * d
np.add.at(acc, (np.floor(pz).astype(int) % N, np.floor(px).astype(int) % N), 1); acc /= U * U
f = np.fft.ifft2(np.fft.fft2(acc) * np.exp(-(K / 130) ** 2)).real; print('light net', f.min().round(2), f.max().round(2), f.mean().round(2))
Image.fromarray(np.hstack([enc(sx), enc(sz), np.clip(f * 64, 0, 255)]).astype(np.uint8), 'L').save(os.path.join(O, 'water.jpg'), quality=90)
for n in os.listdir(O): print(n, os.path.getsize(os.path.join(O, n)) // 1024, 'KB')
