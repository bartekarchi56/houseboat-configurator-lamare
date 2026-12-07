"""Modern 11: drop the CAD hob (black plate 'Farba - Czerń krucza' and red rings 'Farba - Cynober'
in '320-W Umeblowanie'). The configurator draws the chosen hob (CFG_Hob_*, interior model),
and the CAD one showed as a second, larger hob under it.
Run once:  python3 strip_m11_cad_hob.py models/modern-proline-11.gltf.json
(the buffer data stays; only the two primitives go)."""
import json, sys
path = sys.argv[1]
g = json.load(open(path))
mesh = next(m for m in g['meshes'] if m.get('name') == '320-W Umeblowanie')
mat = lambda p: g['materials'][p['material']]['name']
def cad_hob(p):
    a = g['accessors'][p['attributes']['POSITION']]
    return mat(p) in ('Farba - Czerń krucza', 'Farba - Cynober') and a['max'][0] - a['min'][0] < 0.6 and a['max'][1] - a['min'][1] < 0.6
before = len(mesh['primitives'])
mesh['primitives'] = [p for p in mesh['primitives'] if not cad_hob(p)]
assert before - len(mesh['primitives']) == 2, before - len(mesh['primitives'])
json.dump(g, open(path, 'w'), separators=(',', ':'))
print('removed 2 primitives')
