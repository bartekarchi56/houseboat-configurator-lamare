"""Pack a layouts export (its pictures already point at the model's own texture folder); facade exports
of single plans go in under their part, further plans (+file) next to the first.
Run: python3 pack_layouts.py in.gltf out.gltf.json [+plan2.gltf …] [CFG_Layout_1=facade.gltf …]"""
import json, sys, os, base64
src, out = sys.argv[1:3]; g = json.load(open(src))
def data(j, f): return 'data:application/octet-stream;base64,' + base64.b64encode(open(os.path.join(os.path.dirname(f), j['buffers'][0]['uri']), 'rb').read()).decode()
g['buffers'][0]['uri'] = data(g, src)
for a in sys.argv[3:]:
    part, f = (None, a[1:]) if a[0] == '+' else a.split('='); q = json.load(open(f)); assert part is None or not q.get('images')
    if q.get('textures'):                      # same picture = same entry
        for k in ('images', 'samplers', 'textures'): g.setdefault(k, [])
        im = []
        for x in q['images']:
            if x not in g['images']: g['images'].append(x)
            im.append(g['images'].index(x))
        ns, nt = len(g['samplers']), len(g['textures']); g['samplers'] += q.get('samplers', [])
        g['textures'] += [{**t, 'source': im[t['source']], **({'sampler': t['sampler'] + ns} if 'sampler' in t else {})} for t in q['textures']]
        def shift(o):
            if isinstance(o, list): return [shift(v) for v in o]
            return {k: {**shift(v), 'index': v['index'] + nt} if isinstance(v, dict) and 'index' in v else shift(v) for k, v in o.items()} if isinstance(o, dict) else o
        q['materials'] = shift(q['materials'])
        for k in ('extensionsUsed', 'extensionsRequired'):
            if q.get(k): g[k] = sorted({*g.get(k, []), *q[k]})
    o = {k: len(g[k]) for k in ('buffers', 'bufferViews', 'accessors', 'materials', 'meshes', 'nodes')}
    q['buffers'][0]['uri'] = data(q, f); g['buffers'] += q['buffers']
    g['bufferViews'] += [{**v, 'buffer': v['buffer'] + o['buffers']} for v in q['bufferViews']]
    g['accessors'] += [{**v, 'bufferView': v['bufferView'] + o['bufferViews']} for v in q['accessors']]
    g['materials'] += q['materials']
    for m in q['meshes']:
        for p in m['primitives']:
            p['attributes'] = {k: v + o['accessors'] for k, v in p['attributes'].items()}; p['indices'] += o['accessors']; p['material'] += o['materials']
    g['meshes'] += q['meshes']
    g['nodes'] += [{**n, **({'mesh': n['mesh'] + o['meshes']} if 'mesh' in n else {}), **({'children': [c + o['nodes'] for c in n['children']]} if 'children' in n else {})} for n in q['nodes']]
    (next(n for n in g['nodes'] if n['name'] == part)['children'] if part else g['scenes'][0]['nodes']).extend(i + o['nodes'] for i in q['scenes'][0]['nodes'])
json.dump(g, open(out, 'w'), separators=(',', ':')); print('packed', out, round(os.path.getsize(out) / 1e6, 2), 'MB')
