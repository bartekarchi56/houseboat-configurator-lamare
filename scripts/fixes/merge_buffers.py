"""Fold every buffer of a packed .gltf.json into buffer 0.
stage.loadGLB unpacks only buffer 0 (the published page may not fetch data: URLs), so a
model must carry one embedded buffer.   Run: python3 merge_buffers.py models/<file>.gltf.json"""
import json, sys, base64
path = sys.argv[1]
g = json.load(open(path))
if len(g['buffers']) > 1:
    data = bytearray(base64.b64decode(g['buffers'][0]['uri'].split(',', 1)[1]))
    base = {0: 0}
    for i, b in enumerate(g['buffers'][1:], 1):
        while len(data) % 4: data.append(0)
        base[i] = len(data); data += base64.b64decode(b['uri'].split(',', 1)[1])
    for bv in g['bufferViews']:
        bv['byteOffset'] = bv.get('byteOffset', 0) + base[bv['buffer']]; bv['buffer'] = 0
    g['buffers'] = [{'byteLength': len(data), 'uri': 'data:application/octet-stream;base64,' + base64.b64encode(bytes(data)).decode()}]
    json.dump(g, open(path, 'w'), separators=(',', ':'))
print(path, 'buffers:', len(g['buffers']))
