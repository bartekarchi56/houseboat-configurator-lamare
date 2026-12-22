"""Pack a layouts export (its pictures already point at the model's own texture folder).
Run: python3 pack_layouts.py in.gltf out.gltf.json"""
import json, sys, os, base64
src, out = sys.argv[1:3]; g = json.load(open(src))
g['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(open(os.path.join(os.path.dirname(src), g['buffers'][0]['uri']), 'rb').read()).decode()
json.dump(g, open(out, 'w'), separators=(',', ':')); print('packed', out, round(os.path.getsize(out) / 1e6, 2), 'MB')
