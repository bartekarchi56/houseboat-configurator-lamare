"""The drawn bar of Modern 16 (white lit body, stone top, LA MARE letters) as a group of its own, CFG_Bar_White, so the "Bar counter"
choice can swap it for the wooden one. Only moves mesh parts between nodes, so it also works on a packed file. Run once:
  python3 scripts/fixes/split_bar16.py models/modern-proline-16.gltf.json"""
import json, sys
g = json.load(open(sys.argv[1])); M = [m['name'] for m in g['materials']]; N = g['nodes']
assert not any(n.get('name') == 'CFG_Bar_White' for n in N), 'already done'
room = next(n for n in N if n.get('name') == 'CFG_Layout_Rooms'); new = []
for i in list(room['children']):
    n = N[i]; take = {'020-M Kształty': ('Szkło - Lampa', 'Kamień - Granit czerwony'), '320-W Umeblowanie': ('Farba - Żółcień kadmowa',)}.get(n.get('name'), ())
    if not take: continue
    P = g['meshes'][n['mesh']]['primitives']; out = [p for p in P if M[p['material']] in take]
    g['meshes'][n['mesh']]['primitives'] = [p for p in P if M[p['material']] not in take]
    g['meshes'].append({'name': 'CFG_Bar_White', 'primitives': out}); N.append({**{k: v for k, v in n.items() if k in ('rotation', 'translation', 'scale', 'matrix')}, 'name': 'Bar_White', 'mesh': len(g['meshes']) - 1}); new.append(len(N) - 1)
assert len(new) == 2; N.append({'name': 'CFG_Bar_White', 'children': new}); room['children'].append(len(N) - 1)
json.dump(g, open(sys.argv[1], 'w'), ensure_ascii=False, separators=(',', ':')); print('moved', len(new))
