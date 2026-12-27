# bending of the tall free sections of the hull: separate islands of the cross-section, second moment of area, deflection under the nozzle
import sys,pickle,numpy as np; import manifold3d as m3
from shapely.geometry import Polygon
P=pickle.load(open('../p11f/parts.pkl','rb')); p=next(q for q in P if q['name']=='Lodz'); m=m3.Manifold(m3.Mesh(p['V'].astype(np.float32),p['F'].astype(np.uint32)))
def isl(z):
    from shapely import unary_union
    out=[];ps=[np.asarray(q) for q in m.slice(float(z)).to_polygons()]
    A=[(0.5*np.sum(a[:,0]*np.roll(a[:,1],-1)-a[:,1]*np.roll(a[:,0],-1)),a) for a in ps]
    o=[Polygon(a).buffer(0) for s,a in A if s>0]; h=[Polygon(a).buffer(0) for s,a in A if s<0]
    u=unary_union(o).difference(unary_union(h)) if h else unary_union(o); return list(u.geoms) if u.geom_type=='MultiPolygon' else [u]
def Imin(g):
    c=np.array(g.centroid.coords[0]); a=np.asarray(g.exterior.coords)[:-1]-c; b=np.roll(a,-1,0); k=a[:,0]*b[:,1]-b[:,0]*a[:,1]
    xx=np.sum((a[:,1]**2+a[:,1]*b[:,1]+b[:,1]**2)*k)/12; yy=np.sum((a[:,0]**2+a[:,0]*b[:,0]+b[:,0]**2)*k)/12; return min(abs(xx),abs(yy))
top=p['V'][:,2].max(); print('gora',round(float(top),1))
for z in (30,50,60,64,70,90,120,150,170,top-.5):
    G=isl(z); print('z',round(float(z),1),'wysp',len(G),[(round(g.area),[round(v) for v in g.bounds],round(Imin(g))) for g in sorted(G,key=lambda g:g.area)[:7]])
print('--- wolne odcinki'); act=[]; done=[]
zs=np.arange(19.5,top,1.5)
for z in zs:
    G=[g for g in isl(z) if g.area<1500]; new=[]
    for g in G:
        q=next((a for a in act if a['g'].buffer(.6).intersects(g)),None)
        if q and g.area<1.6*q['a0']: new.append(dict(g=g,z0=q['z0'],a0=q['a0'],I=min(q['I'],Imin(g)),A=min(q['A'],g.area)))
        else: new.append(dict(g=g,z0=z,a0=g.area,I=Imin(g),A=g.area))
    for a in act:
        if not any(n['z0']==a['z0'] and a['g'].buffer(.6).intersects(n['g']) for n in new): done.append((a,z))
    act=new
done+=[(a,top) for a in act]
R=[]
for a,z in done:
    L=z-a['z0']; R.append((.2*L**3/(3*2800*a['I']),L,a['A'],a['z0'],z,[round(v) for v in a['g'].bounds]))
for r in sorted(R,reverse=True)[:12]: print('ugiecie przy 0,2 N %.2f mm  wysokosc wolna %.0f  przekroj %.0f mm2  z %.0f do %.0f  %s'%r)

print('poprzeczki schodow'); [print('  %.2f mm, %.0f mm, z %.0f-%.0f %s'%(r[0],r[1],r[3],r[4],r[5])) for r in sorted(R,reverse=True) if r[5][0]>=47 and r[5][2]<=52 and r[5][1]>60][:12]