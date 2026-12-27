# floats for the small printer (405 x 460): each float cut in a groove near the middle, joined by a hook (puzzle tab and pocket)
# usage: zaczep.py plyta1.stl out-dir
import sys,io,contextlib; A=sys.argv[:]
with contextlib.redirect_stdout(io.StringIO()): exec(open(__file__.replace('zaczep.py','osobno.py')).read().split("F=[]")[0])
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
solid.num_tri()
# hook: a puzzle tab on the stern half drops into a pocket of the bow half; both open to the deck side (the bed), so no supports and nothing seen outside
def tab(grow): return Polygon([(-9,-6),(-9,3),(-14.5,14),(14.5,14),(9,3),(9,-6)]).buffer(-1.5).buffer(1.5+grow,16)
def tower(p,h,g,foot):                                       # straight up to h, then a 45 degree roof so the pocket needs no bridge
    m=ext(p.buffer(foot),.7)+ext(p,h); k=1
    while True:
        q=p.buffer(-.4*k)
        if q.is_empty or q.area<3: return m
        m+=ext(q if q.geom_type=='Polygon' else max(q.geoms,key=lambda v:v.area),h+.4*k); k+=1
C=.25; H_=22
tabm=tower(tab(0),H_,0,-.35).translate((0,cut,0)); pock=tower(tab(C),H_+.6,C,.4).translate((0,cut,0))
P=[]; H=[]
for nm,y0,y1 in (('rufa',-1,cut),('dziob',cut,800)):
    h=solid^Manifold.cube((200,y1-y0,100)).translate((-100,y0,-1)); h=h+(tabm^Manifold.cube((200,60,100)).translate((-100,cut-3,-1))) if nm=='rufa' else h-pock.translate((0,0,-.01))
    H.append(h); q=full.intersection(Polygon([(-99,y0),(99,y0),(99,y1),(-99,y1)])); b=q.bounds
    e=[(b[0]+3,b[1]+3),(b[2]-3,b[1]+3)]+([(b[0]+3,b[3]-3),(b[2]-3,b[3]-3)] if nm=='rufa' else [])
    keep=Polygon([(-19,cut-40),(19,cut-40),(19,cut+40),(-19,cut+40)])                     # no brim around the hook
    br=unary_union([q.buffer(7)]+[Point(*c).buffer(13,48) for c in e]).difference(pegs).difference(keep); P.append(h+ext(br,T)); print(nm,'length',round(b[3]-b[1],1),'with brim',np.round(br.bounds,1).tolist())
print('hook parts overlap mm3 (want 0)',round((H[0]^H[1]).volume(),2),'highest pocket',round(L(pock)[5],1))
def put(l,D): 
    r=Manifold()
    for i,p in enumerate(l): r+=p.translate((i*D,-L(p)[1],0))
    return centre(r)
save(put(P,110),'1-plywak-z-zaczepem-DRUKUJ-2x-CZARNY'); save(put([P[0],P[1],P[0],P[1]],92),'oba-plywaki-z-zaczepem-naraz-CZARNY')
for n,h in zip(('rufa','dziob'),H):
    m=h.to_mesh(); trimesh.Trimesh(m.vert_properties[:,:3],m.tri_verts).export(f'g/{n}.stl')
