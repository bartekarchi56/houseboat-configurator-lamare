import pickle; from kit3 import *
def arr(m): q=m.to_mesh(); return np.array(q.vert_properties[:,:3],np.float64),np.array(q.tri_verts)
R=[]
for p in PARTS:
    q=to_bed(p); V,F=arr(q); A,B_=arr(p['m']); sw=None
    if 'swap' in p:
        n=p['bed']; d=max(float(x@n) for x in arr(p['m'])[0]); lo,hi_=p['m'].split_by_plane(tuple(map(float,n)),d-p['swap'][0]); sw=(p['swap'],arr(lo),arr(hi_))
    R_=dict(swap=sw); R.append(dict(name=p['name'],color=p['color'],group=p['group'],note=p['note'],inst=p['inst'],V=V,F=F,AV=A,AF=B_,vol=p['m'].volume(),**R_))
# ---- small fit test, cut out of the real parts
G={p['name']:p for p in PARTS}; T=[]
def crop(n,x0,y0,z0,x1,y1,z1,t):
    m=G[n]['m']^Manifold.cube((x1-x0,y1-y0,z1-z0)).translate((x0,y0,z0)); m=max(m.decompose(),key=lambda q:q.volume()); q=to_bed(dict(m=m,bed=G[n]['bed'])); V,F=arr(q); T.append(dict(name=t,V=V,F=F)); print(t,V.max(0).round(1),q.volume()>0)
b=G['Post_stern_side_port']['m'].bounding_box(); crop('Post_stern_side_port',b[0]-1,b[1]-1,b[2]-1,b[3]+1,b[4]+1,b[2]+32,'Test_post')
cx,cy=(b[0]+b[3])/2,(b[1]+b[4])/2; crop('Platform',cx-13,cy-13,-99,cx+13,cy+13,99,'Test_post_socket')
b=G['Window_port_1']['m'].bounding_box(); crop('Wall_port',b[0]-7,b[1]-40,b[2]-7,b[3]+7,b[4]+40,b[5]+7,'Test_wall')
b=G['Float_upper']['m'].bounding_box(); s=G['Platform']['m'].slice(G['Platform']['m'].bounding_box()[2]+2); hs=[np.array(c) for c in s.to_polygons() if len(c)>8 and np.ptp(np.array(c),axis=0).max()<4.8]; h=min(hs,key=lambda c:abs(c.mean(0)).sum()).mean(0); crop('Platform',h[0]-9,h[1]-9,-99,h[0]+9,h[1]+9,99,'Test_pin_block')
for n in ('Window_port_1','Glass_port_1','Pin_4x28'): r=next(r for r in R if r['name']==n); T.append(dict(name=n,V=r['V'],F=r['F']))
pickle.dump(T,open('test.pkl','wb')); pickle.dump(R,open('parts.pkl','wb')); print(len(R),max(len(p['F']) for p in R))
