"""Solids for the 1:16 print kit. World: millimetres, x to the bow, z up. Inputs mostly in boat metres (×U)."""
import numpy as np, math, re, zlib
import manifold3d as m3; from manifold3d import Manifold, CrossSection
import shapely; from shapely.geometry import Polygon, MultiPolygon, LineString, box as sbox, Point; from shapely.ops import unary_union, polygonize; from shapely import affinity
from src import items, get
U=62.5
PARTS=[]
def polys(g):
    if g.is_empty: return []
    return [p for p in (g.geoms if hasattr(g,'geoms') else [g]) if isinstance(p,Polygon) and p.area>1e-4]
def cs(g):
    c=[]
    for p in polys(g):
        p=shapely.geometry.polygon.orient(p); c.append(np.array(p.exterior.coords)[:-1]); c+= [np.array(i.coords)[:-1] for i in p.interiors]
    return CrossSection.even_odd(c) if c else CrossSection()
def ext(g,z0,z1,scale=1): return Manifold.extrude(cs(g),z1-z0).translate((0,0,z0))          # shapely polygon in mm, between two heights
def bmm(x0,x1,y0,y1,z0,z1): return Manifold.cube((x1-x0,y1-y0,z1-z0)).translate((x0,y0,z0))
def B(x0,x1,y0,y1,z0,z1): return bmm(*(v*U for v in (x0,x1,y0,y1,z0,z1)))                        # box in boat metres
def cyl(r,h,at,axis='z',seg=48):
    c=Manifold.cylinder(h,r,quality=seg)
    if axis=='x': c=c.rotate((0,90,0))
    if axis=='y': c=c.rotate((-90,0,0))
    return c.translate(at)
def U_(l): l=[q for q in l if q is not None]; return Manifold.batch_boolean(l,m3.OpType.Add) if l else Manifold()
def mat(cols,o): return np.array([[cols[j][i] for j in range(3)]+[o[i]] for i in range(3)],float)
def place(m,u,v,n,o): return m.transform(mat((u,v,n),o))
def hull(pts): return Manifold.hull_points(np.array(pts,float))
def add(name,m,color,bed,group,note='',inst=((0,0,0),)):
    assert m.status()==m3.Error.NoError,(name,m.status()); assert not m.is_empty(),name
    PARTS.append(dict(name=name,m=m,color=color,bed=np.array({'-z':(0,0,-1),'+z':(0,0,1),'-y':(0,-1,0),'+y':(0,1,0),'-x':(-1,0,0),'+x':(1,0,0)}.get(bed,bed) if isinstance(bed,str) else bed,float),group=group,note=note,inst=list(inst))); return m
def part(n): return next(p for p in PARTS if p['name']==n)
def to_bed(p):
    n=p['bed']/np.linalg.norm(p['bed']); t=np.array((0,0,-1.)); v=np.cross(n,t); c=n@t
    R=np.eye(3) if c>1-1e-9 else np.diag((1,-1,-1.)) if c<-1+1e-9 else np.eye(3)+(K:=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]))+K@K/(1+c)
    m=p['m'].transform(np.c_[R,np.zeros(3)])
    h=np.array(cs_hull(m)); best=None                                   # turn so the long side lies along x
    for a in np.arange(0,180,1.):
        r=math.radians(a); q=h@np.array([[math.cos(r),math.sin(r)],[-math.sin(r),math.cos(r)]]); e=np.ptp(q,axis=0); s=e[0]*e[1]
        if e[0]>=e[1]-1e-6 and (best is None or s<best[0]-1e-3): best=(s,a)
    m=m.rotate((0,0,best[1])); b=m.bounding_box(); T=(-b[0],-b[1],-b[2]); return m.translate(T)
def cs_hull(m):
    v=m.to_mesh().vert_properties[:,:2]; h=shapely.MultiPoint(v).convex_hull; return h.exterior.coords[:-1]
# ---- sections of the boat's own meshes (mm)
def sel(rx,excl=None,cond=None):
    r=[]
    for it in items:
        n=it['path']+'|'+it['mats'][0]
        if re.search(rx,n) and not (excl and re.search(excl,n)): p,t=get(it); r.append((p*U,t))
    assert r,rx; return r
def section(ms,ax,h,fill=True):
    o=[i for i in range(3) if i!=ax]; L=[]
    for p,t in ms:
        d=p[:,ax]-h; D=d[t]; m=(D.min(1)<0)&(D.max(1)>0)
        for a,s in zip(p[t[m]],D[m]):
            q=[]
            for i,j in ((0,1),(1,2),(2,0)):
                if s[i]*s[j]<0: f=s[i]/(s[i]-s[j]); q.append(tuple(np.round((a[i]+f*(a[j]-a[i]))[o],3)))
                elif s[i]==0: q.append(tuple(np.round(a[i][o],3)))
            q=list(dict.fromkeys(q))
            if len(q)>=2: L.append(LineString(q[:2]))
    if not L: return Polygon()
    g=unary_union([p for p in polygonize(unary_union(L))]); return clean(unary_union([Polygon(p.exterior) for p in polys(g)]) if fill else g)
def clean(g,e=.02): return shapely.simplify(shapely.make_valid(g),e) if not g.is_empty else g
def fat(g,w=1.2):
    """features thinner than w grow to about w"""
    r=w/2-.02; core=g.buffer(-r,join_style=2).buffer(r,join_style=2); thin=g.difference(core.buffer(.02))
    return clean(unary_union([g,*[p.buffer(max(0,(w-min(2*p.area/max(p.length,1e-6),w))/2),join_style=1) for p in polys(thin) if p.area>.02]]))
def layered(ms,ax,h0,h1,dh=.2,w=1.2,up=1,self_support=True,clip=None):
    """solid from slices, h0 = the side on the bed; every layer rests on the one below"""
    n=max(1,round(abs(h1-h0)/dh)); s=1 if h1>h0 else -1; S=[fat(section(ms,ax,h0+s*(k+.5)*dh+1e-4),w) for k in range(n)]
    if clip is not None: S=[a.intersection(clip) for a in S]
    if self_support:
        for k in range(n-1,0,-1):
            low=S[k-1]; addl=[]
            for p in polys(S[k]):
                if p.intersection(low).area<.15*p.area: addl.append(p)
                else: addl.append(p.buffer(-dh*.95,join_style=2))
            S[k-1]=clean(unary_union([low,*addl]),.03)
    out=[]; k=0
    while k<n:                                                          # equal neighbours become one block
        j=k+1
        while j<n and S[j].symmetric_difference(S[k]).area<.05: j+=1
        if not S[k].is_empty: out.append(ext(S[k],k*dh,j*dh+(.0 if j==n else .01)))
        k=j
    m=U_(out); o=[i for i in range(3) if i!=ax]; c=[np.eye(3)[o[0]],np.eye(3)[o[1]],np.eye(3)[ax]*s]; return place(m,*c,np.eye(3)[ax]*h0)
