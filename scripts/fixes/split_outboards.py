"""Split a twin-outboard node (Archicad export: each part once, then again as '... #2') into one
sub-node per engine, CFG_Drive_Outboard_A (first) and CFG_Drive_Outboard_B ('#2'), so an option can
hide one engine (e.g. the hybrid package: one petrol outboard plus one electric).

Run:  python3 split_outboards.py <model.gltf.json>      (idempotent)
"""
import json, sys
F = sys.argv[1]
d = json.load(open(F)); N = d['nodes']
root = next(n for n in N if n.get('name') == 'CFG_Drive_Outboard')
if any(N[c].get('name', '').startswith('CFG_Drive_Outboard_') for c in root['children']):
    print('already split'); sys.exit()
a = [c for c in root['children'] if not N[c].get('name', '').endswith('#2')]
b = [c for c in root['children'] if N[c].get('name', '').endswith('#2')]
assert len(a) == len(b) > 0
N.append({'name': 'CFG_Drive_Outboard_A', 'children': a}); N.append({'name': 'CFG_Drive_Outboard_B', 'children': b})
root['children'] = [len(N) - 2, len(N) - 1]
json.dump(d, open(F, 'w'), separators=(',', ':'))
print(f'{F}: {len(a)} + {len(b)} parts')
