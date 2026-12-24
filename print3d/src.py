import json, numpy as np, os
D=os.path.dirname(os.path.abspath(__file__)); items=json.load(open(D+'/items.json')); POS=np.fromfile(D+'/pos.bin','<f4').reshape(-1,3).astype(float); IDX=np.fromfile(D+'/idx.bin','<u4')
def get(it): return POS[it['p']:it['p']+it['n']], IDX[it['i']:it['i']+it['c']].reshape(-1,3)
