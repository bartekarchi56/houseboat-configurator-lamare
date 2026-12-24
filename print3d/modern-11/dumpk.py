import pickle; from kit11b import *
def arr(m): q=m.to_mesh(); return np.array(q.vert_properties[:,:3],np.float64),np.array(q.tri_verts)
R=[]
for p in PARTS:
    pm=dict(p,m=p.get('pm',p['m'])); q=to_bed(pm); V,F=arr(q); A,B_=arr(p['m']); sw=pa=None
    if 'swap' in p:
        n=p['bed']; d=max(float(x@n) for x in arr(p['m'])[0]); lo,hi_=p['m'].split_by_plane(tuple(map(float,n)),d-p['swap'][0]); pt=p.get('paint'); sw=(p['swap'],arr(lo),arr(hi_^pt[1] if pt else hi_)); pa=(pt[0],arr(hi_-pt[1])) if pt else None
    R.append(dict(name=p['name'],color=p['color'],group=p['group'],note=p['note'],inst=p['inst'],V=V,F=F,AV=A,AF=B_,vol=p['m'].volume(),swap=sw,paint=pa))
pickle.dump(R,open('parts.pkl','wb')); print(len(R),'rodzajow',sum(len(r['inst']) for r in R),'sztuk')

G={p['name']:p for p in PARTS}; T=[]
def crop(n,x0,y0,z0,x1,y1,z1,t):
    m=G[n]['m']^Manifold.cube((x1-x0,y1-y0,z1-z0)).translate((x0,y0,z0)); m=max(m.decompose(),key=lambda q:q.volume()); q=to_bed(dict(m=m,bed=G[n]['bed'])); V,F=arr(q); T.append(dict(name=t,V=V,F=F)); print(t,V.max(0).round(1))
q=[v for v in PO if abs(v[:,0].mean())<4.5*U and v[:,0].mean()<0 and v[:,1].mean()>0][0]; cx,cy=q[:,0].mean(),q[:,1].mean()
crop('Dach',cx-9,cy-9,0,cx+9,cy+9,1.11*U+22,'Proba_slup'); crop('Belka_boczna_lewa',cx-12,cy-15,0,cx+12,cy+15,999,'Proba_gniazdo')
crop('Plywak',3.6*U-10,yc-10,.77*U-16,3.6*U+10,yc+10,999,'Proba_kolek_otwor')
crop('Dach',-3.38*U-8,-yo*U-4,RTOP-9,-3.38*U+8,-yo*U+9,999,'Proba_reling_gniazdo'); r=G['Reling_taras_prawa_burta']; crop('Reling_taras_prawa_burta',-3.38*U-6,-999,0,-3.38*U+6,999,RTOP+16,'Proba_reling')
r=next(r for r in R if r['name']=='Kolek_4x23'); T.append(dict(name=r['name'],V=r['V'],F=r['F']))
pickle.dump(T,open('test.pkl','wb'))
