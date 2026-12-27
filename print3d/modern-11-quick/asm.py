# can it really be put together: every group is moved along its way in, nothing may touch
import pickle,numpy as np,manifold3d as m3; from manifold3d import Manifold
P={p['name']:p for p in pickle.load(open('parts.pkl','rb'))}
def M(rx):
    import re; r=[]
    for n,p in P.items():
        if re.search(rx,n):
            m=Manifold(m3.Mesh(p['AV'].astype(np.float32),p['AF'].astype(np.uint32))); r+=[(n,m.translate(tuple(map(float,d)))) for d in p['inst']]
    return r
def go(mv,st,d,L,steps=24):
    bad={}
    for k in list(np.linspace(0,4,17)[1:])+list(np.linspace(4,L,steps)):
        for n,m in M(mv):
            q=m.translate(tuple(float(k*x) for x in d))
            for n2,m2 in M(st):
                v=(q^m2).volume()
                if v>.05: bad.setdefault((n,n2),[]).append((round(float(k),2),round(v,1)))
    print(mv[:40],'->',{k:(len(v),max(x[1] for x in v),v[:2]) for k,v in bad.items()} or 'OK')
Z=(0,0,1)
go('^Front','^Lodz',Z,170); go('^Dach','^(Lodz|Front|Reling_(dz|r|s|p))',Z,60); go('^Reling_tarasu','^(Dach|Lodz)',Z,60)
for n in [k for k in P if k.startswith('Reling_') and 'tarasu' not in k]: go('^'+n,'^(Lodz|Front)',Z,12)
go('^Silnik','^(Lodz|Plywak)',(-1,0,0),14); go('^Plywak','^(Lodz|Silnik|Podstawka)',(0,0,-1),3,3)
