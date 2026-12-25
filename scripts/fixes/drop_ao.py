"""Take nodes out of a model's baked shading map: without uv1 the page draws them with a plain copy of the
material (main.js, applyAO). For parts the atlas has no patch for, e.g. the roof sheets of Modern 10: their one
texel was black after the last bake.   Run on an unpacked file, after every new AO bake:
  python3 drop_ao.py models/modern-proline-10.gltf.json EXT_Roof_Sheet CFG_Roof_Sheet"""
import json, sys
path, *names = sys.argv[1:]; g = json.load(open(path)); n = 0
for node in g['nodes']:
    if 'mesh' in node and node.get('name', '').startswith(tuple(names)):
        for p in g['meshes'][node['mesh']]['primitives']: n += p['attributes'].pop('TEXCOORD_1', None) is not None
json.dump(g, open(path, 'w'), separators=(',', ':'), ensure_ascii=False); print(path, n, 'parts without baked shading')
