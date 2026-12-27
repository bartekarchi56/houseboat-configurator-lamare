import json,numpy as np,trimesh
from manifold3d import Manifold,Mesh
from scipy.spatial import cKDTree
d=json.load(open('vw/kit.json')); B=bytearray(open('vw/kit.bin','rb').read()); P=d['parts']
def rd(a): 
    v=np.frombuffer(bytes(B[a[0]:a[0]+a[1]*6]),np.uint16).reshape(-1,3)*a[5]+np.array(a[4]); n=2 if a[1]<65536 else 4; return v,np.frombuffer(bytes(B[a[2]:a[2]+a[3]*n]),'<u2' if n==2 else '<u4').reshape(-1,3)
def put(V,F):
    lo=V.min(0); s=float((V-lo).max()/65535)
    while len(B)%4: B.append(0)
    o=len(B); B.extend(np.round((V-lo)/s).astype('<u2').tobytes())
    while len(B)%4: B.append(0)
    o2=len(B); B.extend(F.astype('<u2' if len(V)<65536 else '<u4').tobytes()); return [o,len(V),o2,int(F.size),[round(float(x),4) for x in lo],s]
man=lambda V,F:Manifold(Mesh(V.astype('f4'),F.astype('u4')))
n0=[trimesh.load(f'g/silnik_nowy{i}.stl') for i in (1,2)]; H=man(*rd(P[0]['a'])); print('hull solid',H.status(),round(H.volume()/1000))
boxes={}
for k in (16,17):
    a,F=rd(P[k]['a']); t=cKDTree(a); best=None
    O=man(a,F); bv,bF=rd(P[k]['b']); 
    if k==16: print('ext boat',np.ptp(a,axis=0).round(1),'bed',np.ptp(bv,axis=0).round(1),'same faces',len(F)==len(bF) and (F==bF).mean())
    ca,cb=a.mean(0),bv.mean(0); 
    # same solid in two poses: match by principal axes, then refine
    vol=lambda V,F:(lambda t:(t.volume,t.center_mass,t.moment_inertia))(trimesh.Trimesh(V,F,process=False)); _,ma,Ia=vol(a,F); _,mb,Ib=vol(bv,bF); ea,Ea=np.linalg.eigh(Ia); eb,Eb=np.linalg.eigh(Ib); best=None; t=cKDTree(a)
    import itertools
    for s in itertools.product((1,-1),repeat=3):
        R=Ea@np.diag(s)@Eb.T
        if np.linalg.det(R)<0: continue
        e=t.query((bv[::5]-mb)@R.T+ma)[0].mean()
        if best is None or e<best[0]: best=(e,R)
    e,R=best; 
    # pick the new engine whose bed frame equals this old one (old plate copy shifted to its corner)
    c=[]
    for j,m in enumerate(n0):
        v=m.vertices-m.vertices.min(0); c.append((round(cKDTree(v).query(bv[::5])[0].mean(),2),round(cKDTree(np.c_[92.3-v[:,1],v[:,0],v[:,2]]).query(bv[::5])[0].mean(),2),round(cKDTree(np.c_[v[:,1],51.9-v[:,0],v[:,2]]).query(bv[::5])[0].mean(),2)))
    c=np.array(c); j,q=np.unravel_index(c.argmin(),c.shape); v=n0[j].vertices-n0[j].vertices.min(0); v=[v,np.c_[92.3-v[:,1],v[:,0],v[:,2]],np.c_[v[:,1],51.9-v[:,0],v[:,2]]][q]
    X=(v-mb)@R.T+ma; N=man(X,n0[j].faces); print(P[k]['n'],'pose error',round(e,3),'file',j+1,'turn',q,c.min(),'| overlap with hull mm3: old',round((O^H).volume(),1),'new',round((N^H).volume(),1),[(P[g]['n'],round((man(*rd(P[g]['a'])).translate(tuple(i))^O).volume(),1),round((man(*rd(P[g]['a'])).translate(tuple(i))^N).volume(),1)) for g in (4,7,8,15,18,21) for i in P[g]['i']]); print('  box old',O.bounding_box(),'new',N.bounding_box())
    P[k]['a']=put(X,n0[j].faces); v=n0[j].vertices; P[k]['b']=put(v,n0[j].faces); P[k]['w']=27.5
json.dump(d,open('vw/kit.json','w'),ensure_ascii=False); open('vw/kit.bin','wb').write(B); print([p['n'] for p in P[15:]],len(B))
