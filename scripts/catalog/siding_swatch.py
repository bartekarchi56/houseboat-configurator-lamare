"""Swatch for the facade siding colours: horizontal boards with a shadow groove, in the colour.
The catalogue only has flat colour chips for these, which read as plain dots in the configurator.

Run:  python3 siding_swatch.py <swatch.jpg>...   (redraws each file in its own mean colour)
"""
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageStat

def siding_thumb(rgb, size=192, boards=5):
    r, g, b = rgb
    light = sum(rgb) / 3 > 150
    im = Image.new('RGB', (size, size), rgb); dr = ImageDraw.Draw(im)
    h = size / boards
    for k in range(boards):
        y0 = round(k * h)
        # soft shading down each board (lit from above), groove shadow at its foot, highlight on its top edge
        for y in range(y0, round(y0 + h)):
            t = (y - y0) / h
            f = 1.10 - 0.22 * t if not light else 1.03 - 0.10 * t
            dr.line([(0, y), (size, y)], fill=tuple(max(0, min(255, int(c * f))) for c in rgb))
        gy = round(y0 + h) - 1
        shadow = tuple(int(c * (0.45 if not light else 0.70)) for c in rgb)
        dr.rectangle([0, gy - 3, size, gy], fill=shadow)
        dr.line([(0, y0), (size, y0)], fill=tuple(min(255, int(c * 1.25 + 18)) for c in rgb))
    return im.filter(ImageFilter.GaussianBlur(0.6))

if __name__ == '__main__':
    for p in sys.argv[1:]:
        rgb = tuple(int(v) for v in ImageStat.Stat(Image.open(p).convert('RGB')).mean)
        siding_thumb(rgb).save(p, quality=90)
        print(p, rgb)
