"""Dark brown oak kitchen front texture (like IKEA SINARP brown) from a front photo.

Input: a straight-on photo of the 60x80 cm front, vertical grain. Output: a seamless
1024 px tile = 0.8 m square (assets/textures/dark_oak_front_{color,normal,rough}.jpg).
Run: python3 scripts/make_dark_oak_front.py <photo>
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

src = Image.open(sys.argv[1]).convert('RGB')
w, h = src.size
src = src.crop((14, 14, w - 14, h - 14))                       # drop the panel edge / bevel
a = np.asarray(src.resize((768, 1024), Image.LANCZOS)).astype(float)   # 0.6 x 0.8 m at 1280 px/m

# width 768 -> 1024: add 256 px taken from the left part, cross-faded over 96 px
F = 96
ext = a[:, :256 + F]
out = np.concatenate([a, np.zeros((1024, 256, 3))], 1)
t = np.linspace(0, 1, F)[None, :, None]
out[:, 768 - F:768] = a[:, 768 - F:] * (1 - t) + ext[:, :F] * t
out[:, 768:] = ext[:, F:F + 256]
# seamless left/right: cross-fade the last 96 px into the first ones
t = np.linspace(0, 1, F)[None, :, None]
out[:, -F:] = out[:, -F:] * (1 - t) + out[:, :F] * t
# seamless top/bottom
t = np.linspace(0, 1, F)[:, None, None]
out[-F:] = out[-F:] * (1 - t) + out[:F] * t
# even out light fall-off of the photo (large-scale brightness), keep the grain
img = Image.fromarray(out.clip(0, 255).astype(np.uint8))
low = np.asarray(img.filter(ImageFilter.GaussianBlur(120))).astype(float)
out = out / (low + 1) * low.mean((0, 1))
col = out.clip(0, 255).astype(np.uint8)
Image.fromarray(col).save('assets/textures/dark_oak_front_color.jpg', quality=90)

# relief from the pores: dark lines sit lower
L = col.astype(float).mean(2)
hp = L - np.asarray(Image.fromarray(L.astype(np.uint8)).filter(ImageFilter.GaussianBlur(6))).astype(float)
H = hp / (np.abs(hp).std() + 1e-6)
dx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / 2; dy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / 2
n = np.dstack([-dx * 0.35, dy * 0.35, np.ones_like(H)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
Image.fromarray(((n * 0.5 + 0.5) * 255).round().astype(np.uint8)).save('assets/textures/dark_oak_front_normal.jpg', quality=92)
r = np.clip(0.62 - 0.06 * np.clip(H, -2, 2), 0, 1)
Image.fromarray((np.dstack([r] * 3) * 255).astype(np.uint8)).save('assets/textures/dark_oak_front_rough.jpg', quality=90)
print('ok', col.shape)
