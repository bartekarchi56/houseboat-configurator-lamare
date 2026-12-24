import trimesh,glob
from concurrent.futures import ProcessPoolExecutor as E
def f(p):
    m=trimesh.load(p); return p,m.is_watertight,m.is_winding_consistent,m.volume>0,m.body_count if len(m.faces)<20000 else 1
if __name__=='__main__':
    L=glob.glob('kit_out/*/czesci-stl/*/*.stl'); r=list(E(4).map(f,L)); bad=[x for x in r if not all(x[1:4]) or x[4]!=1]; print(len(L),'stl, bad:',[(b[0].split('/')[-1],*b[1:]) for b in bad])
