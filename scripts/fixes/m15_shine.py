"""Modern 15: its CAD export lost the shine of the surfaces (roughness 1 everywhere, so paint, metal and glass looked chalky).
Takes the values of the same surfaces from the other boats.   python3 scripts/fixes/m15_shine.py   (packed files are fine)"""
import json, glob
from collections import Counter, defaultdict
seen = defaultdict(Counter)
for f in glob.glob('models/modern-proline-1[016]*.gltf.json'):
    for m in json.load(open(f)).get('materials', []):
        r = m.get('pbrMetallicRoughness', {}).get('roughnessFactor')
        if r is not None and r < 1: seen[m['name']][r] += 1
for f in sorted(glob.glob('models/modern-proline-15*.gltf.json')):
    g = json.load(open(f)); n = 0
    for m in g.get('materials', []):
        p = m.setdefault('pbrMetallicRoughness', {})
        if p.get('roughnessFactor', 1) == 1 and seen[m['name']]: p['roughnessFactor'] = seen[m['name']].most_common(1)[0][0]; n += 1
    if n: json.dump(g, open(f, 'w'), separators=(',', ':'), ensure_ascii=False)
    print(f, n)
