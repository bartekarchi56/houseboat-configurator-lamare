"""Pack a GLTF_SEPARATE export into the configurator's .gltf.json format:
geometry embedded as a base64 data URI, images as files in <name>_tex/ next to it.
Usage: python3 pack_gltf.py in.gltf out_dir name"""
import json, base64, shutil, sys, os
from urllib.parse import unquote
src, out_dir, name = sys.argv[1:4]
g = json.load(open(src)); base = os.path.dirname(src)
assert len(g['buffers']) == 1
bin_ = open(os.path.join(base, g['buffers'][0]['uri']), 'rb').read()
g['buffers'][0]['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(bin_).decode()
tex = os.path.join(out_dir, name + '_tex'); os.makedirs(tex, exist_ok=True)
for i, im in enumerate(g.get('images', [])):
    if '_tex/' in im['uri'] and os.path.exists(os.path.join(out_dir, im['uri'])): continue      # a picture of another model file, used from there
    ext = os.path.splitext(im['uri'])[1]
    shutil.copy(os.path.join(base, unquote(im['uri'])), os.path.join(tex, f'{i}{ext}'))
    im['uri'] = f'{name}_tex/{i}{ext}'
g.setdefault('asset', {})['generator'] = 'witkowski interior builder (Blender)'
if not os.listdir(tex): os.rmdir(tex)
json.dump(g, open(os.path.join(out_dir, name + '.gltf.json'), 'w'), separators=(',', ':'))
print('packed', name, round(os.path.getsize(os.path.join(out_dir, name + '.gltf.json')) / 1e6, 2), 'MB')
