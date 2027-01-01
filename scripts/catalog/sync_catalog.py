"""Bring the La Mare website catalogue into the 3D configurator.

Reads the catalogue the website uses (data/lamare-catalog.json + assets/katalog/ in the
Lamare site repository, Catalog 2026.x) and writes:

  assets/catalog/<photo>.webp       catalogue photos, used as option swatches
  assets/catalog/tex/<group>-<item>.jpg   tileable textures made from the decor photos
  config/catalog-lamare.js          the catalogue as data: groups, items (exact catalogue
                                    names, English names from the site dictionary),
                                    photo, texture, average colour, upgrade flag

Run again whenever the catalogue changes:
    python3 scripts/catalog/sync_catalog.py /path/to/Lamare
"""
import json, os, re, sys, shutil, random, unicodedata
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageStat

SITE = sys.argv[1] if len(sys.argv) > 1 else '../Lamare'
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT_IMG = os.path.join(ROOT, 'assets', 'catalog'); OUT_TEX = os.path.join(OUT_IMG, 'tex')
os.makedirs(OUT_TEX, exist_ok=True)

cat = json.load(open(os.path.join(SITE, 'data', 'lamare-catalog.json'), encoding='utf-8'))
dic = json.load(open(os.path.join(SITE, 'data', 'lamare-i18n.json'), encoding='utf-8'))
if isinstance(dic, dict) and 'dict' in dic: dic = dic['dict']

def en(pl):
    v = dic.get(pl) if isinstance(dic, dict) else None
    return v[0] if isinstance(v, list) and v and v[0] else pl

def de(pl):
    v = dic.get(pl) if isinstance(dic, dict) else None
    return v[1] if isinstance(v, list) and len(v) > 1 and v[1] else ''

def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')

def hexcol(rgb): return '#%02x%02x%02x' % tuple(int(round(c)) for c in rgb[:3])

def mean(im, box=None):
    return hexcol(ImageStat.Stat((im.crop(box) if box else im).convert('RGB')).mean)

def seamless(im, size):
    """Make an image tile without visible edges: blend with a half-offset copy, first across
    then down, weighted sin² so each copy's own edge is where its weight is zero."""
    import numpy as np
    w, h = im.size; t = max(2, int(min(w, h) * 0.04))           # trim photo borders
    a = np.asarray(im.convert('RGB').crop((t, t, w - t, h - t)).resize((size, size), Image.LANCZOS), dtype=np.float32)
    wx = np.sin(np.pi * (np.arange(size) + 0.5) / size) ** 2
    a = a * wx[None, :, None] + np.roll(a, size // 2, axis=1) * (1 - wx)[None, :, None]
    a = a * wx[:, None, None] + np.roll(a, size // 2, axis=0) * (1 - wx)[:, None, None]
    return Image.fromarray(a.clip(0, 255).astype('uint8'))

def planks(decor, seed, px=2048, rows=6, metres=1.2, decor_m=0.4, joints=1, seam=(70, 60, 50), seam_w=3, tint=None):
    """Wood texture (one tile = `metres` square): `rows` boards per tile with staggered end
    joints, each board sampled from the decor with the grain running along it."""
    random.seed(seed)
    tile = seamless(decor.rotate(90, expand=True), int(px / metres * decor_m))
    big = Image.new('RGB', (tile.width * 6, tile.height * 6))
    for i in range(6):
        for j in range(6): big.paste(tile, (i * tile.width, j * tile.height))
    out = Image.new('RGB', (px, px))
    rh = px // rows
    for r in range(rows):
        row = Image.new('RGB', (px, rh)); rd = ImageDraw.Draw(row)
        cuts = sorted(random.sample(range(px // 6, px - px // 6), joints - 1)) if joints > 1 else []
        edges = [0] + cuts + [px]
        for x0, x1 in zip(edges, edges[1:]):
            sx, sy = random.randint(0, big.width - px), random.randint(0, big.height - rh)
            seg = big.crop((sx, sy, sx + (x1 - x0), sy + rh))
            shade = random.uniform(0.93, 1.06)
            row.paste(seg.point(lambda v: max(0, min(255, int(v * shade)))), (x0, 0))
            rd.line([(x0, 0), (x0, rh)], fill=seam, width=seam_w)
        rd.line([(0, 0), (px, 0)], fill=seam, width=seam_w)
        out.paste(ImageChops.offset(row, (r * 737 + random.randint(0, px // 6)) % px, 0), (0, r * rh))
    out = out.filter(ImageFilter.GaussianBlur(0.5))
    if tint:                                   # match the catalogue colour (mean of the photo)
        st = ImageStat.Stat(out).mean; tr = [int(tint[i:i + 2], 16) for i in (1, 3, 5)]
        out = Image.merge('RGB', [ch.point(lambda v, k=tr[i] / max(st[i], 1): max(0, min(255, int(v * k)))) for i, ch in enumerate(out.split())])
    return out

def swatch_thumb(im, size=192):
    """Square thumbnail that shows the product: wide catalogue photos (product left, scene
    right) give their left square; tall ones are fitted on white; others centre-cropped."""
    w, h = im.size
    if w > 1.6 * h: sq = im.crop((0, 0, h, h))
    elif h > 1.6 * w:
        sq = Image.new('RGB', (h, h), (255, 255, 255)); sq.paste(im, ((h - w) // 2, 0))
    else:
        m = min(w, h); sq = im.crop(((w - m) // 2, (h - m) // 2, (w + m) // 2, (h + m) // 2))
    return sq.resize((size, size), Image.LANCZOS)

# How each group's photos are turned into 3D materials
CROP = {   # where the plain material sits in the catalogue photo (fraction of width/height)
    'fronts': (0.06, 0.15, 0.40, 0.85),     # close-up of the front, left half
    'worktop': (0.02, 0.04, 0.34, 0.96),    # swatch square, left
}
TEXTURE = {   # groups whose photo becomes a tileable texture: (kind, metres per tile)
    'floor': ('planks', 1.2), 'bathwall': ('decor', 0.9), 'worktop': ('decor', 0.6),
}
WOODY_FRONTS = re.compile(r'jesion|ash|oak|dąb', re.I)

# Order-form prices per model (the website's data/lamare-prices.json), for catalogue
# upgrades linked to an order option (`opt` = regex on the Polish option name)
try:
    PRICES = json.load(open(os.path.join(SITE, 'data', 'lamare-prices.json'), encoding='utf-8'))
except FileNotFoundError:
    PRICES = []
def option_prices(rx):
    out = {}
    for m in PRICES:
        for items in m.get('categories', {}).values():
            hit = next((it for it in items if re.search(rx, it.get('pl', ''), re.I) and it.get('price') is not None), None)
            if hit: out[m['id']] = (hit['price'], hit['code']); break
    return out

groups = {}
for g in cat['groups']:
    items = []
    for k, it in enumerate(g['items']):
        src = os.path.join(SITE, it['img']); base = os.path.basename(it['img'])
        shutil.copy(src, os.path.join(OUT_IMG, base))
        im = Image.open(src).convert('RGB'); w, h = im.size
        box = None
        if g['id'] in CROP:
            a, b, c, e = CROP[g['id']]; box = (int(a * w), int(b * h), int(c * w), int(e * h))
        item = {
            'key': slug(it['n']), 'name': en(it['n']), 'namePl': it['n'], 'nameDe': de(it['n']),
            'photo': f"assets/catalog/{base}", 'color': mean(im, box) if box else mean(im, (w // 4, h // 4, 3 * w // 4, 3 * h // 4)),
        }
        os.makedirs(os.path.join(OUT_IMG, 'sw'), exist_ok=True)
        thumb = os.path.splitext(base)[0] + '.jpg'
        if g['id'] == 'mpanel':      # facade siding: flat colour chips in the catalogue, drawn as boards
            from siding_swatch import siding_thumb
            siding_thumb(tuple(int(item['color'][i:i + 2], 16) for i in (1, 3, 5))).save(os.path.join(OUT_IMG, 'sw', thumb), quality=90)
        else:
            swatch_thumb(im).save(os.path.join(OUT_IMG, 'sw', thumb), quality=86)
        item['swatch'] = f"assets/catalog/sw/{thumb}"
        if it.get('up'): item['upgrade'] = True
        if it.get('opt'):
            item['orderOption'] = it['opt']
            pr = option_prices(it['opt'])
            if pr: item['prices'] = {k: v[0] for k, v in pr.items()}; item['codes'] = {k: v[1] for k, v in pr.items()}   # by website model id, e.g. 'modern-10-proline'
        kind = TEXTURE.get(g['id'])
        if g['id'] == 'fronts' and WOODY_FRONTS.search(it['n']): kind = ('decor', 0.6)
        OAK_WORKTOP = {'karlby-oak': dict(rows=30, joints=3, metres=1.2, seam=(120, 95, 70), seam_w=2),   # 4 cm staves
                       'saljan-oak': dict(rows=10, joints=1, metres=1.2, seam=(130, 105, 80), seam_w=2)}  # 12 cm planks
        if g['id'] == 'worktop' and item['key'] in OAK_WORKTOP:
            kind = ('oak', 1.2)
        if kind:
            name = f"{g['id']}-{item['key']}.jpg"
            if kind[0] == 'planks': tex = planks(im, k)
            elif kind[0] == 'oak':
                scan = Image.open(os.path.join(SITE, 'assets/katalog/floor-kronostep-spc-r278-buckeye-natural.webp')).convert('RGB')
                tex = planks(scan, k + 11, tint=item['color'], decor_m=0.5, **OAK_WORKTOP[item['key']])
            else: tex = seamless(im.crop(box) if box else im, 1024)
            tex.save(os.path.join(OUT_TEX, name), quality=88)
            item['texture'] = f"assets/catalog/tex/{name}"; item['textureSize'] = kind[1]
        items.append(item)
    groups[g['id']] = {'title': g['en'], 'titlePl': g['pl'], 'titleDe': de(g['pl']), 'series': g['series'], 'items': items}

js = ('/* La Mare catalogue ' + cat['version'] + ' as used by the website (data/lamare-catalog.json).\n'
      '   Upgrade prices: order-form price list ' + (PRICES[0]['version'] if PRICES else '?') + ' (data/lamare-prices.json).\n'
      '   Generated by scripts/catalog/sync_catalog.py; do not edit by hand. */\n'
      'export default ' + json.dumps({'version': cat['version'], 'groups': groups}, ensure_ascii=False, indent=1) + ';\n')
open(os.path.join(ROOT, 'config', 'catalog-lamare.js'), 'w', encoding='utf-8').write(js)
print('catalogue', cat['version'], len(groups), 'groups,', sum(len(g['items']) for g in groups.values()), 'items,',
      len(os.listdir(OUT_TEX)), 'textures')

# The website's price list (data/lamare-prices.json, with the order-form codes) for the
# models the configurator has; options with `code` take their price from here.
CONFIG_MODELS = ['modern-9-proline', 'modern-10-proline', 'modern-11-proline', 'modern-12-proline', 'modern-14-proline', 'modern-15-proline', 'modern-16-proline', 'apart-l']
prices = {}
for m in PRICES:
    if m['id'] not in CONFIG_MODELS: continue
    items = {}
    for cat_id, cat_items in m.get('categories', {}).items():
        for it in cat_items:
            if it.get('price') is not None and it['code'] not in items:
                items[it['code']] = {'price': it['price'], 'cat': cat_id, 'pl': it['pl'], 'en': it.get('en') or en(it['pl']), 'de': de(it['pl'])}
    prices[m['id']] = {'name': m['name'], 'base': m['base'], 'items': items}
js = ('/* La Mare price list ' + (PRICES[0]['version'] if PRICES else '?') + ' from the website (data/lamare-prices.json),\n'
      '   by order-form code. Generated by scripts/catalog/sync_catalog.py; do not edit by hand. */\n'
      'export default ' + json.dumps({'version': PRICES[0]['version'] if PRICES else None, 'models': prices}, ensure_ascii=False, indent=1) + ';\n')
open(os.path.join(ROOT, 'config', 'prices-lamare.js'), 'w', encoding='utf-8').write(js)
print('prices', ', '.join(f"{k} ({len(v['items'])} items)" for k, v in prices.items()))
