# what a 0.6 mm nozzle can't draw: per layer, solid narrower than w (two lines = 1.2, one line = 0.6) and slots narrower than 0.5
import sys,pickle,warnings; warnings.filterwarnings('ignore'); from multiprocessing import Pool
import numpy as np, manifold3d as m3; from manifold3d import Manifold; from shapely.geometry import Polygon; sys.path.insert(0,'.'); from check import poly
def ps(g): return [p for p in (g.geoms if hasattr(g,'geoms') else [g]) if isinstance(p,Polygon)]
def one(a):
    n,V,F=a; m=Manifold(m3.Mesh(V.astype(np.float32),F.astype(np.uint32))); H=V[:,2].max(); r={'<0.6':[], '<1.15':[], 'slot<0.5':[]}
    zs=np.arange(.1,H,.2); zs=zs if len(zs)<160 else zs[::len(zs)//160+1]; prev=None
    for z in zs:
        s=poly(m.slice(float(z)))
        if prev is not None and s.symmetric_difference(prev).area<.05: 
            for k in r:
                if r[k] and r[k][-1][3]==lz: r[k][-1][4]+=1
            continue
        prev=s; lz=round(float(z),1)
        for k,w in (('<0.6',.58),('<1.15',1.13)):
            t=s.difference(s.buffer(-w/2,join_style=2).buffer(w/2+.03,join_style=2)); q=[p for p in ps(t) if p.length/2>2.0 and p.area>.35*w]
            if q: b=max(q,key=lambda p:p.area); r[k].append([round(sum(p.length/2 for p in q)),round(b.centroid.x),round(b.centroid.y),lz,1,round(2*b.area/b.length,2)])
        t=s.buffer(.25,join_style=2).buffer(-.27,join_style=2).difference(s); q=[p for p in ps(t) if p.length/2>3 and p.area>.4]
        if q: b=max(q,key=lambda p:p.area); r['slot<0.5'].append([round(sum(p.length/2 for p in q)),round(b.centroid.x),round(b.centroid.y),lz,1,round(2*b.area/b.length,2)])
    return n,V.max(0).round(1).tolist(),{k:(len(v),max(v,key=lambda q:q[0]*q[4])) for k,v in r.items() if v}
if __name__=='__main__':
    P=pickle.load(open('parts.pkl','rb')); J=sorted([(p['name'],p['V'],p['F']) for p in P],key=lambda j:-len(j[2]))
    with Pool(2) as q:
        for n,s,r in q.imap_unordered(one,J):
            if r: print(n,s,r)
