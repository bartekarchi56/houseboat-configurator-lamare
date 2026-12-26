import pickle; from kitf import *
def arr(m): q=m.to_mesh(); return np.array(q.vert_properties[:,:3],np.float64),np.array(q.tri_verts)
R=[]
for p in PARTS:
    pm=dict(p,m=p.get('pm',p['m'])); q=to_bed(pm); V,F=arr(q); A_,B_=arr(p['m']); sw=None
    if 'swap' in p:
        n=p['bed']; d=max(float(x@n) for x in A_); lo,hi_=p['m'].split_by_plane(tuple(map(float,n)),d-p['swap'][0]); sw=(p['swap'],arr(lo),arr(hi_))
    R.append(dict(name=p['name'],color=p['color'],group=p['group'],note=p['note'],inst=p['inst'],V=V,F=F,AV=A_,AF=B_,vol=p['m'].volume(),swap=sw,paint=None)); print(p['name'],V.max(0).round(1),round(p['m'].volume()/1000),'cm3',len(F),'trojkatow')
pickle.dump(R,open('parts.pkl','wb')); print(len(R),'rodzajow',sum(len(r['inst']) for r in R),'sztuk')

G={p['name']:p for p in PARTS}; T=[]
def crop(n,x0,y0,z0,x1,y1,z1,t):
    m=G[n]['m']^bmm(x0,x1,y0,y1,z0,z1); m=max(m.decompose(),key=lambda q:q.volume()); q=to_bed(dict(m=m,bed=G[n]['bed'])); V,F=arr(q); T.append(dict(name=t,V=V,F=F)); print(t,V.max(0).round(1))
v=[v for v in PO if v[:,0].mean()<-4.5*U and v[:,1].mean()>0][0]; t=v[v[:,2]>3*U]; cx,cy=t[:,0].mean(),t[:,1].mean()
crop('Lodz',cx-14,cy-14,ZR*U-8,cx+14,cy+14,999,'Proba_slup'); crop('Dach',cx-14,cy-16,ZR*U-1,cx+16,cy+14,ZR*U+7,'Proba_gniazdo_slupa')
q=[q for q in rs if abs(q[1]-yo)<.1 and xs0+30<q[0]<xs1-30][0]
crop('Dach',q[0]-9,q[1]-9,RTOP-7,q[0]+9,q[1]+6,999,'Proba_otwor_relingu'); crop('Reling_tarasu',xs1-41,yo-41,0,xs1+9,yo+9,999,'Proba_reling_tarasu')                # real corner, two gaps of the bars
crop('Lodz',5.60*U-6,.52*U-6,F0-2.1,5.60*U+6,.52*U+71,999,'Proba_reling_pokladu')            # real deck railing, three stanchions
y,s_=eng[0]; crop('Lodz',-5.043*U-1,y-10,F0-20,-5.043*U+12,y+13,F0+1,'Proba_otwor_silnika'); crop('Silnik_prawy',xT-6,-999,.93*U-5,999,999,.93*U+5,'Proba_czop_silnika')
pickle.dump(T,open('test.pkl','wb'))

# ---------------------------------------------------------------- spare terrace railing: four flat panels for the same holes
FL=[]; TH_=2.8; nm=['rufa','lewa_burta','dziob','prawa_burta']; allp=Manifold()
for k,(a,b) in enumerate(zip(path,path[1:])):
    a,b=np.array(a),np.array(b); L=np.linalg.norm(b-a); d_=(b-a)/L; n=math.ceil(L/36); st_=-1.5 if k==0 else TH_/2+.15; en=TH_/2 if k<3 else 1.5; t2=lambda u0,u1,z0,z1:bmm(u0,u1,-TH_/2,TH_/2,z0,z1)
    m=[t2(st_,L+en,z*1.0-h/2,z+h/2) for z,h in ((3.80*U,2.4),(4.05*U,2.4),(4.30*U,2.4),(HR,3.0))]
    for j in range(n+1):
        if j==0 and k>0: continue
        u=L*j/n; e_=en if j==n else 1.5; m+=[t2(u-1.5,u+e_,RTOP,HR),hull([(u+x,y,RTOP+.01) for x in (-1.3,1.3) for y in (-TH_/2,TH_/2)]+[(u+x,y,RTOP-PG+q_) for q_,x_ in ((1,1.3),(0,.8)) for x in (-x_,x_) for y in (-TH_/2,TH_/2)])]
    m=U_(m); ang=math.degrees(math.atan2(d_[1],d_[0])); w=m.rotate((0,0,ang)).translate((float(a[0]),float(a[1]),0)); assert len(m.decompose())==1
    assert (w^G['Dach']['m']).volume()<.05,(k,(w^G['Dach']['m']).volume()); assert (w^allp).volume()<.05,(k,'zderzenie'); assert (w^G['Lodz']['m']).volume()<.05; allp+=w
    V,F=arr(to_bed(dict(m=m,bed=np.array((0,-1,0))))); FL.append(dict(name='Reling_plaski_'+nm[k],V=V,F=F)); print(FL[-1]['name'],V.max(0).round(1),round(m.volume()/1000,1),'cm3')
pickle.dump(FL,open('flat.pkl','wb'))
