"""Inter (OFL) for the PDF export: CFF outlines → TrueType (jsPDF reads only TrueType),
subset to Latin incl. Polish and the signs the price list uses (≥ × · € – …).
Usage: python3 scripts/pdf/make-fonts.py /usr/share/fonts/opentype/inter assets/fonts
Needs: pip install fonttools"""
import sys
from fontTools.ttLib import TTFont, newTable
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools import subset

src, out = sys.argv[1], sys.argv[2]
UNI = list(range(0x20, 0x7F)) + list(range(0xA0, 0x180)) + [0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E,
      0x2022, 0x2026, 0x2032, 0x2033, 0x20AC, 0x2122, 0x2190, 0x2192, 0x2212, 0x2264, 0x2265, 0x2248, 0x00D7, 0x2009, 0x202F, 0x2116]

def to_ttf(f):
    gs = f.getGlyphSet(); order = f.getGlyphOrder(); glyf = {}
    for name in order:
        pen = TTGlyphPen(gs); gs[name].draw(Cu2QuPen(pen, 1.0, reverse_direction=True)); glyf[name] = pen.glyph()
    del f['CFF ']
    if 'VORG' in f: del f['VORG']
    t = newTable('glyf'); t.glyphOrder = order; t.glyphs = glyf; f['glyf'] = t
    f['loca'] = newTable('loca')
    f['maxp'].tableVersion = 0x00010000
    for k in ('maxZones', 'maxTwilightPoints', 'maxStorage', 'maxFunctionDefs', 'maxInstructionDefs', 'maxStackElements', 'maxSizeOfInstructions', 'maxComponentElements'):
        setattr(f['maxp'], k, 0)
    f['maxp'].maxZones = 1
    f['head'].indexToLocFormat = 0; f['head'].glyphDataFormat = 0
    post = f['post']; post.formatType = 2.0; post.extraNames = []; post.mapping = {}; post.glyphOrder = order
    f.sfntVersion = '\x00\x01\x00\x00'
    return f

for w in ('Regular', 'Medium', 'SemiBold'):
    f = TTFont(f'{src}/Inter-{w}.otf')
    opts = subset.Options(); opts.layout_features = ['kern', 'liga', 'tnum']; opts.name_IDs = ['*']; opts.notdef_outline = True
    s = subset.Subsetter(opts); s.populate(unicodes=UNI); s.subset(f)
    to_ttf(f).save(f'{out}/Inter-{w}.ttf')
    print(w, 'ok')
