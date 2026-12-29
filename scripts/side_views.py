"""Raw pictures of side-views.js -> assets/models/<model>.webp: cut to the boat, half size, floats on the lower edge."""
import glob, json, os, sys
import numpy as np
from PIL import Image

src, dst = sys.argv[1], os.path.join(os.path.dirname(__file__), '..', 'assets', 'models')
os.makedirs(dst, exist_ok=True)
for f in sorted(glob.glob(os.path.join(src, '*.rgba'))):
    w, h = json.load(open(f[:-5] + '.json'))
    a = np.frombuffer(open(f, 'rb').read(), np.uint8).reshape(h, w, 4)[::-1].astype(np.float32) / 255
    rows, cols = np.where(a[..., 3].max(1) > .1)[0], np.where(a[..., 3].max(0) > .1)[0]
    x0, x1, y0, y1 = cols[0] // 2 * 2, (cols[-1] + 2) // 2 * 2, rows[0] // 2 * 2, (rows[-1] + 2) // 2 * 2
    a = a[y0:y1, x0:x1]; a = a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2, 4).mean((1, 3))     # colours carry their alpha
    a[..., :3] = np.clip(a[..., :3] / np.maximum(a[..., 3:], 1e-3), 0, 1)
    a[..., :3] **= .82                                      # lighter than on the lake: read at a small size
    name = os.path.basename(f)[:-5]; im = Image.fromarray((a * 255 + .5).astype(np.uint8))
    im.save(os.path.join(dst, name + '.webp'), quality=90, method=6); print(name, im.size, os.path.getsize(os.path.join(dst, name + '.webp')) // 1024, 'kB')
