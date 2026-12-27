# floats for the small printer (405 x 460): each float cut in a groove near the middle, three holes for filament pins in the cut faces
# usage: polowki.py plyta1.stl out-dir
import sys,io,contextlib; A=sys.argv[:]
with contextlib.redirect_stdout(io.StringIO()): exec(open(__file__.replace('polowki.py','osobno.py')).read().split("F=[]")[0])
from shapely.geometry import LineString
BX,BY,T=405,460,.32                                         # T: one layer both at 0.24 and at 0.3 mm
f=flo[0]; f=f.translate((-(L(f)[0]+L(f)[3])/2,-L(f)[1],0))                     # x around 0, stern at y 0
s=sec(f,.05); pegs=unary_union([Polygon(i) for i in s.interiors]); full=Polygon(Polygon(s.exterior).buffer(1).buffer(-1).exterior)
hit=LineString([(L(f)[3]-6,.5),(L(f)[3]-6,700)]).difference(sec(f,6)); gaps=[(q.bounds[1],q.bounds[3]) for q in hit.geoms if q.length<2.5]
cut=min((sum(q)/2 for q in gaps),key=lambda y:abs(y-348)); print('grooves',[(round(a,1),round(b-a,2)) for a,b in gaps],'cut at',round(cut,2))
solid=f+ext(full.difference(pegs),1.8)
turn=f.rotate((90,0,0))
for a,b in gaps:                                             # grooves are 16 mm deep, only the first 1.6 mm is seen: fill the rest
    q=sec(turn,a-.6).buffer(-1.6); solid+=ext(q,b-a+.6).translate((0,0,a-.3)).rotate((-90,0,0))
pin=Manifold.cylinder(18,1.05,1.05,32).rotate((-90,0,0)).translate((0,cut-9,0))
solid-=pin.translate((-14,0,14))+pin.translate((14,0,14))+pin.translate((0,0,34)); print('solid',solid.status(),round(f.volume()),round(solid.volume()))
P=[]; H=[]
for nm,y0,y1 in (('rufa',-1,cut),('dziob',cut,800)):
    h=solid^Manifold.cube((200,y1-y0,100)).translate((-100,y0,-1)); H.append(h); q=full.intersection(Polygon([(-99,y0),(99,y0),(99,y1),(-99,y1)])); b=q.bounds
    e=[(b[0]+3,b[1]+3),(b[2]-3,b[1]+3)]+([(b[0]+3,b[3]-3),(b[2]-3,b[3]-3)] if nm=='rufa' else [])
    br=unary_union([q.buffer(7)]+[Point(*c).buffer(13,48) for c in e]).difference(pegs); P.append(h+ext(br,T)); print(nm,'length',round(b[3]-b[1],1),'with brim',np.round(br.bounds,1).tolist())
def put(l,D): 
    r=Manifold()
    for i,p in enumerate(l): r+=p.translate((i*D,-L(p)[1],0))
    return centre(r)
save(put(P,110),'plywak-1-sztuka-DRUKUJ-2x-CZARNY'); save(put([P[0],P[1],P[0],P[1]],92),'oba-plywaki-naraz-CZARNY')
for n,h in zip(('rufa','dziob'),H):
    m=h.to_mesh(); trimesh.Trimesh(m.vert_properties[:,:3],m.tri_verts).export(f'g/{n}.stl')
m=roof.to_mesh(); trimesh.Trimesh(m.vert_properties[:,:3],m.tri_verts).export('g/dach.stl')
