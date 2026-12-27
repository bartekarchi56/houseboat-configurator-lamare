# strong engines: lying on the side, every part goes straight down to the bed (flat solid back), small gaps closed, one-layer brim: silniki_mocne.py plyta5.stl outdir
import sys,trimesh,numpy as np
from manifold3d import Manifold,Mesh,CrossSection,OpType
from shapely.geometry import Polygon,MultiPolygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from shapely.affinity import translate
m=trimesh.load(sys.argv[1]); M=Manifold(Mesh(m.vertices.astype('f4'),m.faces.astype('u4'))); T=.32; O=sys.argv[2]
ps=lambda p:[q for q in (p.geoms if isinstance(p,MultiPolygon) else [p]) if q.area>.2]
cs=lambda p:CrossSection([np.array(c.coords)[:-1] for q in map(orient,ps(p)) for c in [q.exterior,*q.interiors]])
def shp(c):
    pos=[];neg=[]
    for p in c.to_polygons(): a=np.sum(p[:,0]*np.roll(p[:,1],-1)-p[:,1]*np.roll(p[:,0],-1)); (pos if a>0 else neg).append(Polygon(p).buffer(0))
    return unary_union(pos).difference(unary_union(neg))
def strong(e):
    x0,y0,_,x1,y1,H=e.bounding_box(); ten=None; S=[]; cur=Polygon(); zs=np.arange(0,H-.05,.3)
    for z in zs[::-1]:
        s=shp(e.slice(float(z)+.15)).buffer(.7,join_style=2).buffer(-.7,join_style=2); cur=unary_union([cur,s]).buffer(0); cur=unary_union([Polygon(q.exterior,[i for i in q.interiors if Polygon(i).area>6]) for q in ps(cur)]).simplify(.02); S.append((z,cur))
    r=Manifold.batch_boolean([Manifold.extrude(cs(c),min(.3,H-z)+(.002 if z+.31<H else 0)).translate((0,0,float(z))) for z,c in S]+[e],OpType.Add); return r,S[-1][1],shp(e.slice(.15))
eng=[];oth=[]
for b in M.decompose(): (eng if b.bounding_box()[3]-b.bounding_box()[0]<70 and b.bounding_box()[5]>15 else oth).append(b)
new=[]
for e in eng:
    r,f,old=strong(e); assert len(r.decompose())==1; new.append((r,f)); print('engine vol cm3',round(e.volume()/1000,1),'->',round(r.volume()/1000,1),'on the bed cm2',round(old.area/100,1),'->',round(f.area/100,1),'box',np.round(r.bounding_box(),1),np.round(e.bounding_box(),1))
    q=r.to_mesh(); trimesh.Trimesh(q.vert_properties[:,:3],q.tri_verts).export(f'g/silnik_nowy{len(new)}.stl')
rest=unary_union([shp(b.slice(.05)) for b in oth]).buffer(1.5)
def save(ms,n):
    A=Manifold.batch_boolean(ms,OpType.Add); q=A.to_mesh(); trimesh.Trimesh(q.vert_properties[:,:3],q.tri_verts).export(f'{O}/{n}.stl'); t=trimesh.load(f'{O}/{n}.stl'); print(n,A.status(),'closed',t.is_watertight,'bodies',t.body_count,t.bounds.round(1).tolist())
P=[r+Manifold.extrude(cs(f.buffer(6).difference(rest)),T) for r,f in new]
save(oth+P,'plyta5-front-i-mocne-silniki-CZARNY')
A=P[0]+P[1]; b=A.bounding_box(); save([p.translate((202.5-(b[0]+b[3])/2,230-(b[1]+b[4])/2,0)) for p in P],'tylko-mocne-silniki-CZARNY')
