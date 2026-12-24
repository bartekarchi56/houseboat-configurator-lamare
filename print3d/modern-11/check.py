import sys,time,pickle; from multiprocessing import Pool; import warnings; warnings.filterwarnings('ignore')
import numpy as np, shapely; from shapely.geometry import Polygon; from shapely.ops import unary_union
import manifold3d as m3; from manifold3d import Manifold
def poly(cs):
    c=[np.array(q) for q in cs.to_polygons() if len(q)>2]
    out=Polygon()
    g=[Polygon(q) for q in c]; g=[x if x.is_valid else x.buffer(0) for x in g]
    for x in sorted(g,key=lambda x:-x.area): out=out.symmetric_difference(x)
    return out
def reach(g,mx=30):
    lo,hi=0,mx
    if g.is_empty: return 0
    while hi-lo>.1:
        m=(lo+hi)/2
        if g.buffer(-m).is_empty: hi=m
        else: lo=m
    return lo
def one(a):
    name,V,F,L=a; m=Manifold(m3.Mesh(V.astype(np.float32),F.astype(np.uint32))); b=m.bounding_box(); H=b[5]; r=[]
    if m.status()!=m3.Error.NoError: r.append('BAD MESH')
    n=len(m.decompose()); 
    if n!=1: r.append(f'{n} pieces')
    if b[3]-b[0]>970 or b[4]-b[1]>970: r.append('TOO BIG')
    dh=.2 if H<70 else .4; zs=np.arange(dh/2,H,dh); prev=None; over=[]; thin=[]; bed=poly(m.slice(.05)).area
    vz=np.unique(np.round(V[:,2],2)); keep=[]                      # only layers near a change of shape matter
    last=None
    for z in zs:
        s=poly(m.slice(float(z)))
        if prev is not None:
            u=s.difference(prev.buffer(dh*1.05+.02,join_style=2))
            for p in (u.geoms if hasattr(u,'geoms') else [u]):
                if isinstance(p,Polygon) and p.area>.05:
                    q=reach(p)
                    if q>.45: 
                        c=p.representative_point(); over.append((round(q,1),round(float(z),1),round(c.x),round(c.y),round(p.area,1),'ISLAND' if not p.buffer(.3).intersects(prev) else ''))
        if prev is None or s.symmetric_difference(prev).area>.02:
            t=s.difference(s.buffer(-.42,join_style=2).buffer(.45,join_style=2))
            for p in (t.geoms if hasattr(t,'geoms') else [t]):
                if isinstance(p,Polygon) and p.area>.6 and p.length>4: thin.append((round(2*p.area/p.length,2),round(float(z),1),round(p.centroid.x),round(p.centroid.y),round(p.length/2,1)))
        prev=s
    over.sort(reverse=True); thin.sort(key=lambda q:-q[4])
    return name,[round(b[i+3],1) for i in range(3)],round(bed),r,over[:5],len(over),thin[:4],len(thin)
if __name__=='__main__':
    t=time.time(); P=pickle.load(open('parts.pkl','rb')); pick=sys.argv[1:] 
    J=[(p['name'],p['V'],p['F'],0) for p in P if not pick or any(k in p['name'] for k in pick)]; J.sort(key=lambda j:-len(j[2]))
    with Pool(4) as pool:
        for n,b,bed,r,o,no,th,nt in pool.imap_unordered(one,J):
            if r or o or th or bed<30: print(n,b,'bed',bed,r or '','| over',no,o,'| thin',nt,th)
    print('checked',len(J),round(time.time()-t))
