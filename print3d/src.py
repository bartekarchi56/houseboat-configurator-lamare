import json, numpy as np, os
D=os.path.dirname(os.path.abspath(__file__)); items=json.load(open(D+'/items.json')); POS=np.fromfile(D+'/pos.bin','<f4').reshape(-1,3).astype(float); IDX=np.fromfile(D+'/idx.bin','<u4')
def get(it): return POS[it['p']:it['p']+it['n']], IDX[it['i']:it['i']+it['c']].reshape(-1,3)
if os.path.exists(D+'/floats.npz'):                                   # the longer, larger floats (scripts/models/build_floats.py)
    _f=np.load(D+'/floats.npz'); _g=get
    def get(it): return (_f['p'].astype(float),_f['t']) if it['path'].endswith('EXT_Floats_PE') else _g(it)
