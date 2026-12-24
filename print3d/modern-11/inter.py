import pickle,time; from multiprocessing import Pool; import numpy as np, manifold3d as m3; from manifold3d import Manifold
P=pickle.load(open('parts.pkl','rb')); L=[]
for p in P:
    if p['name'].startswith('Pin_'): continue
    m=Manifold(m3.Mesh(p['AV'].astype(np.float32),p['AF'].astype(np.uint32)))
    for k,d in enumerate(p['inst']): q=m.translate(tuple(map(float,d))); L.append((p['name']+(f'#{k+1}' if len(p['inst'])>1 else ''),q,np.array(q.bounding_box())))
def f(i):
    n,m,b=L[i]; r=[]; near=9; nn=''
    for j,(n2,m2,b2) in enumerate(L):
        if j==i or (b[:3]>b2[3:]+1).any() or (b2[:3]>b[3:]+1).any(): continue
        if j>i:
            v=(m^m2).volume()
            if v>.02: x=(m^m2).bounding_box(); r.append((n,n2,round(v,2),[round(x[k+3]-x[k],2) for k in range(3)],[round((x[k+3]+x[k])/2/62.5,2) for k in range(3)]))
        if near>.02: 
            g=m.min_gap(m2,1.0) if near>.02 else near
            if g<near: near,nn=g,n2
    return n,r,near,nn
if __name__=='__main__':
    t=time.time()
    with Pool(4) as p:
        for n,r,g,nn in p.imap_unordered(f,range(len(L))):
            for q in r: print('HIT',*q)
            if g>.3: print('LOOSE',n,round(g,2),nn)
    print(len(L),round(time.time()-t))
