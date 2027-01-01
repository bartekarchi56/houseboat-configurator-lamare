"""Put the cut panel of a build_facade.py export (x.gltf) into an unpacked model file, in place of the one a plan has.
Run on unpacked files (scripts/meshopt.mjs unpack), then pack them again:
  python3 scripts/fixes/one_panel.py model.gltf.json CFG_Layout_1 x.gltf"""
import base64, json, os, sys
f, plan, src = sys.argv[1:]
g, n = json.load(open(f)), json.load(open(src)); GB = [base64.b64decode(b['uri'].split(',', 1)[1]) for b in g['buffers']]
NB = [open(os.path.join(os.path.dirname(src), b['uri']), 'rb').read() for b in n['buffers']]
def panel(j, top=None):
    par = {c: i for i, x in enumerate(j['nodes']) for c in x.get('children', [])}
    for i, x in enumerate(j['nodes']):
        if not x.get('name', '').startswith('CFG_Panel_White') or 'mesh' not in x: continue
        up, q = [], i
        while q in par: q = par[q]; up.append(j['nodes'][q].get('name'))
        if top is None or top in up: return j['meshes'][x['mesh']]['primitives']
    sys.exit(f'no panel in {top}')
(old,), (new,) = panel(g, plan), panel(n)
def view(v, B): return B[v['buffer']][v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
def take(i):
    a = dict(n['accessors'][i]); v = {k: x for k, x in n['bufferViews'][a['bufferView']].items() if k not in ('buffer', 'byteOffset')}
    v['raw'] = view(n['bufferViews'][a['bufferView']], NB); a['bufferView'] = len(g['bufferViews']); g['bufferViews'].append(v); return a
assert set(new['attributes']) == set(old['attributes']), (new['attributes'], old['attributes'])
for k, i in [*old['attributes'].items(), ('', old['indices'])]: g['accessors'][i] = take(new['attributes'][k] if k else new['indices'])
# views nobody uses any more go, the rest is written again one after the other
used = sorted({a['bufferView'] for a in g['accessors']} | {i['bufferView'] for i in g.get('images', []) if 'bufferView' in i})
out, views = bytearray(), []
for u in used:
    v = g['bufferViews'][u]; raw = v.pop('raw', None) or view(v, GB); out += bytes(-len(out) % 4); v.update(buffer=0, byteOffset=len(out)); out += raw; views.append(v)
at = {u: i for i, u in enumerate(used)}
for a in [*g['accessors'], *(i for i in g.get('images', []) if 'bufferView' in i)]: a['bufferView'] = at[a['bufferView']]
g['bufferViews'] = views; g['buffers'] = [{'byteLength': len(out), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(out).decode()}]
json.dump(g, open(f, 'w'), separators=(',', ':'), ensure_ascii=False); a = g['accessors'][old['attributes']['POSITION']]
print(os.path.basename(f), plan, a['count'], 'corners', [round(x, 2) for x in a['min'] + a['max']])
