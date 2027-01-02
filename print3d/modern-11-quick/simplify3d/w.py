# house, roof and front frame from the printed STL files, back in the world of the kit (mm, x to the bow, z up)
import trimesh,numpy as np
from manifold3d import Manifold,Mesh
from shapely.geometry import Polygon,MultiPolygon
U=62.5; F0=1.07*U; A='Modern-11-ALL-FILES/'      # unpacked Modern-11-ALL-FILES.zip
def man(t): return Manifold(Mesh(np.asarray(t.vertices,'f4'),np.asarray(t.faces,'u4')))
def house():
    t=trimesh.load(A+'BIG-printer-0.8/2-house-and-deck-WHITE.stl'); v=t.vertices.copy(); w=np.c_[v[:,1],-v[:,0],v[:,2]]; t.vertices=w; return t
def sec(M,z):
    g=Polygon()
    for p in M.slice(z).to_polygons():
        if len(p)>2: g=g.symmetric_difference(Polygon(p).buffer(0))
    return g
RTOP=3.60*U
def bmm(x0,x1,y0,y1,z0,z1): return Manifold.cube((x1-x0,y1-y0,z1-z0)).translate((x0,y0,z0))
def H():
    t=house(); b=t.bounds; v=t.vertices+[-499.69,.05-(b[0,1]+b[1,1])/2,F0-18.9]; return man(trimesh.Trimesh(v,t.faces,process=False))
def R(dx=0,dy=0,flip=1):
    t=trimesh.load(A+'BIG-printer-0.8/1-roof-BLACK.stl'); v=t.vertices; v=np.c_[v[:,1]*flip+dx,v[:,0]*flip+dy,RTOP-v[:,2]]; return man(trimesh.Trimesh(v,t.faces,process=False))
YO=2.25*U; D=5.6; LIP=3.; YS=2.0*U+3.6+.4; XF=3.38*U; XO=-4.12*U; XI=-3.87*U
WIN=[('sypialnia',1,-3.16,-1.95,None),('kuchnia',1,.05,1.25,2.09),('salon-lewa',1,1.78,3.38,None),('waskie-A',-1,-2.91,-2.46,None),('waskie-B',-1,-.81,-.36,None),('salon-prawa',-1,1.78,3.38,None)]
def pocket(s,x0,x1,z0,top): a=x0*U; b=XF-.01 if x1>3.3 else x1*U; return a,b,F0 if z0 is None else z0*U,top
