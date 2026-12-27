# splits plate 1 into two prints: floats (with a brim made in the model and closed grooves on the bed side) and roof (round ears at the corners)
# usage: osobno.py plyta1.stl out-dir   (pip: trimesh manifold3d shapely mapbox_earcut scipy networkx)
import sys,trimesh,numpy as np
from manifold3d import Manifold,Mesh
from shapely.geometry import Polygon,Point,MultiPolygon
from shapely.ops import unary_union
from shapely.affinity import translate
src,out=sys.argv[1:3]; BX,BY=625,1020; T=.42      # T: one layer both at 0.3 and at 0.4 mm
man=lambda b: Manifold(Mesh(b.vertices.astype('f4'),b.faces.astype('u4')))
def sec(M,h):
    g=None
    for p in sorted((Polygon(np.array(p)) for p in M.slice(h).to_polygons()),key=lambda p:-p.area): g=p if g is None else g.symmetric_difference(p)
    return g.buffer(0)
def ext(g,h):
    g=g.simplify(.005); r=Manifold()
    for p in (g.geoms if isinstance(g,MultiPolygon) else [g]): r+=man(trimesh.creation.extrude_polygon(p,h))
    return r
B=[man(b) for b in trimesh.load(src).split(only_watertight=False)]; L=lambda m: m.bounding_box()
roof=max(B,key=lambda m:L(m)[3]-L(m)[0]); flo=[b for b in B if b is not roof]
def centre(m): b=L(m); return m.translate((BX/2-(b[0]+b[3])/2,BY/2-(b[1]+b[4])/2,-b[2]))
def save(m,n):
    q=m.to_mesh(); t=trimesh.Trimesh(q.vert_properties[:,:3],q.tri_verts); t.export(f'{out}/{n}.stl')
    r=trimesh.load(f'{out}/{n}.stl'); print(n,m.status(),'closed',r.is_watertight,'bodies',len(r.split(only_watertight=False)),r.bounds.round(1).tolist(),round(r.volume/1000),'cm3')
def core(f,h=1.,d=1.6):                              # the grooves are 16 mm deep, only the first 1.6 mm is seen: fill the rest (saves hours)
    top=L(f)[5]; H=[]; A=Manifold()
    for z in np.arange(.05,top-1.5,h):
        g=sec(f,z); g=list(g.geoms) if isinstance(g,MultiPolygon) else [g]
        hole=unary_union([Polygon(i) for q in g for i in q.interiors if Polygon(i).area<8]); H.append((unary_union(g).buffer(1).buffer(-1),hole))
    for k in range(len(H)-1):
        q=H[k][0].intersection(H[k+1][0]).buffer(-d).difference(H[k][1].union(H[k+1][1]).buffer(.02))
        if q.area>1: A+=ext(q,h+.01).translate((0,0,.05+k*h))
    return A
F=[]
for f in flo:
    f=centre(f); s=sec(f,.05); pegs=unary_union([Polygon(i) for i in s.interiors])
    full=Polygon(s.exterior).buffer(1).buffer(-1)                          # grooves (0.35 to 1.2 mm) closed
    full=Polygon(full.exterior); a=full.bounds
    brim=unary_union([full.buffer(8),Point(a[0]+4,a[1]+4).buffer(16,48),Point(a[2]-4,a[1]+4).buffer(16,48)]).difference(pegs)
    print('on the bed mm2',round(s.area),'->',round(brim.area),'outline',round(s.length),'->',round(brim.length),'peg holes',len(s.interiors))
    F.append(f+ext(full.difference(pegs),1.2)+ext(brim,T)+core(f))
save(centre(F[0].translate((-56,0,0))+F[1].translate((56,0,0))),'plyta1a-plywaki-CZARNY')
r=centre(roof); s=sec(r,.05); s=max(s.geoms,key=lambda g:g.area) if isinstance(s,MultiPolygon) else s; P=np.array(s.exterior.coords)
C=[P[np.argmax(P@np.array(d))] for d in ((1,1),(1,-1),(-1,1),(-1,-1))]; print('corners',np.round(C,1).tolist())
save(r+ext(unary_union([Point(*c).buffer(13,48) for c in C]).difference(Polygon(s.exterior).buffer(-.01)),T),'plyta1b-dach-CZARNY')
