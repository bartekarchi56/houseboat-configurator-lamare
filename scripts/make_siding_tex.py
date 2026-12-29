"""Facade siding texture set (colour, normal, roughness), drawn procedurally.

Smooth horizontal boards with a crisp dark shadow groove between them, like composite / steel
facade siding. The image has VERTICAL boards (the configs turn it 90 degrees, like synthetic_wood).
The colour map is near white with dark grooves, so the option colour tints it.
Tile: 1024 px = TILE metres, BOARDS boards per tile.

Run: python3 scripts/make_siding_tex.py
"""
import numpy as np
from PIL import Image

N, BOARDS = 1024, 8                      # 8 boards per 2 m tile = 25 cm boards
P = N // BOARDS                          # 128 px per board
GROOVE, BEVEL = 6, 2                     # ~12 mm shadow gap, 4 mm rounded edge
rng = np.random.default_rng(7)

def smooth_noise(shape, scale):
    """Value noise, blurred, period = shape (tiles seamlessly)."""
    h, w = shape
    g = rng.standard_normal((max(1, h // scale), max(1, w // scale)))
    f = np.fft.fft2(g, s=None)
    big = np.zeros((h, w), complex)
    gh, gw = g.shape
    big[:gh // 2, :gw // 2] = f[:gh // 2, :gw // 2]; big[-(gh // 2):, :gw // 2] = f[-(gh // 2):, :gw // 2]
    big[:gh // 2, -(gw // 2):] = f[:gh // 2, -(gw // 2):]; big[-(gh // 2):, -(gw // 2):] = f[-(gh // 2):, -(gw // 2):]
    n = np.real(np.fft.ifft2(big)); return (n - n.mean()) / (n.std() + 1e-9)

x = np.arange(N)
pos = x % P                               # position across a board (0..P-1); groove at 0..GROOVE
height_x = np.zeros(N)
for i, p in enumerate(pos):
    if p < GROOVE: height_x[i] = -1.0
    elif p < GROOVE + BEVEL: t = (p - GROOVE + 0.5) / BEVEL; height_x[i] = -1 + np.sin(t * np.pi / 2) ** 0.7
    elif p >= P - BEVEL: t = (P - p - 0.5) / BEVEL; height_x[i] = -1 + np.sin(t * np.pi / 2) ** 0.7
H = np.tile(height_x, (N, 1)) * 2.0                        # groove depth in px units for the gradient
# faint lengthwise brushing (along the board = image y) and very soft waviness: not a flat CG plane
brush = smooth_noise((N, N // 1), 1)
brush = np.real(np.fft.ifft2(np.fft.fft2(brush) * (np.abs(np.fft.fftfreq(N))[:, None] < 0.01)))
brush /= brush.std() + 1e-9
wave = smooth_noise((N, N), 64)
face = height_x == 0
H += np.where(face[None, :], 0.012 * brush + 0.012 * wave, 0)

# normal map (OpenGL / three.js: green = +v = up in the image)
dx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / 2
dy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / 2
nrm = np.dstack([-dx, dy, np.ones_like(H)])
nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
Image.fromarray(((nrm * 0.5 + 0.5) * 255).round().astype(np.uint8)).save('assets/textures/siding_normal.webp', lossless=True, exact=True)

# colour: near white face, a touch of shade per board, dark groove, soft occlusion next to it
board = (x // P)
tone = 1 + 0.025 * rng.standard_normal(BOARDS)[board]
ao_x = np.ones(N)
d = np.minimum(np.abs(pos - GROOVE), np.abs(P - pos)).astype(float)
ao_x = 1 - 0.18 * np.exp(-d / 3.0)
col_x = np.where(pos < GROOVE, 0.18, tone * ao_x)
col = np.tile(col_x, (N, 1)) * (1 + 0.004 * wave)
col = np.clip(col * 0.94, 0, 1)
Image.fromarray((np.dstack([col] * 3) * 255).round().astype(np.uint8)).save('assets/textures/siding_color.jpg', quality=92)

# roughness: satin face with a little variation, matte groove
r_x = np.where(pos < GROOVE, 0.95, 0.72)
rough = np.clip(np.tile(r_x, (N, 1)) + 0.015 * wave, 0, 1)
Image.fromarray((np.dstack([rough] * 3) * 255).round().astype(np.uint8)).save('assets/textures/siding_rough.jpg', quality=92)
print('done')
