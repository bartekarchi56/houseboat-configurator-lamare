import pickle; from kitf import *
def arr(m): q=m.to_mesh(); return np.array(q.vert_properties[:,:3],np.float64),np.array(q.tri_verts)
R=[]
for p in PARTS:
    pm=dict(p,m=p.get('pm',p['m'])); q=to_bed(pm); V,F=arr(q); A_,B_=arr(p['m']); sw=None
    if 'swap' in p:
        n=p['bed']; d=max(float(x@n) for x in A_); lo,hi_=p['m'].split_by_plane(tuple(map(float,n)),d-p['swap'][0]); sw=(p['swap'],arr(lo),arr(hi_))
    R.append(dict(name=p['name'],color=p['color'],group=p['group'],note=p['note'],inst=p['inst'],V=V,F=F,AV=A_,AF=B_,vol=p['m'].volume(),swap=sw,paint=None)); print(p['name'],V.max(0).round(1),round(p['m'].volume()/1000),'cm3',len(F),'trojkatow')
pickle.dump(R,open('parts.pkl','wb')); print(len(R),'rodzajow',sum(len(r['inst']) for r in R),'sztuk')
