# roof with a plain first layer (the old one had 48 loose tiles there), the solar panels as a thin plate to glue on
# usage: dach_gladki.py plyta1.stl out-dir   (pip: trimesh manifold3d shapely mapbox_earcut scipy networkx)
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
r=centre(roof); g=sec(r,.05); q=max(g.geoms,key=lambda v:v.area); outer=Polygon(q.exterior)
holes=[Polygon(i) for i in q.interiors]; keep=[p for p in holes if p.area<40 or p.area>8000]; print('first layer pieces before',len(g.geoms),'kept holes',len(keep))
P=np.array(q.exterior.coords); C=[P[np.argmax(P@np.array(d))] for d in ((1,1),(1,-1),(-1,1),(-1,-1))]
r=r+ext(outer.buffer(-.01).difference(unary_union(keep).buffer(.01)),1.0)
ears=unary_union([Point(*c).buffer(13,48) for c in C]).difference(outer.buffer(-.02)); r=r+ext(ears,T)
a=sec(r,.05); print('first layer pieces now',1 if a.geom_type=='Polygon' else len(a.geoms)); save(r,'dach-gladki-CZARNY')
tiles=[v for v in g.geoms if v.area<1000]; box=unary_union(tiles).envelope; from shapely.affinity import scale
BX,BY=405,460; k=lambda v: scale(v,-1,1,origin=(0,0))                              # turned over: the pattern looks up
pan=ext(k(box).buffer(2,join_style=2),.9)
for t in tiles: pan+=ext(k(t),1.5)
save(centre(pan),'panele-sloneczne-CZARNY'); o=outer.bounds; b=box.buffer(2,join_style=2).bounds; print('panel from sides',round(b[0]-o[0],1),round(o[2]-b[2],1),'from bow',round(o[3]-b[3],1),'size',round(b[2]-b[0],1),round(b[3]-b[1],1))
