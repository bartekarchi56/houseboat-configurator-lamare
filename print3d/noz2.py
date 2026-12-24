import sys,pickle; sys.path.insert(0,'.'); from noz import *
P={p['name']:p for p in pickle.load(open('parts.pkl','rb'))}
for a in sys.argv[1:]:
    n,z=a.split(':'); p=P[n]; m=Manifold(m3.Mesh(p['V'].astype(np.float32),p['F'].astype(np.uint32))); s=poly(m.slice(float(z)))
    t=s.difference(s.buffer(-1.13/2,join_style=2).buffer(1.13/2+.03,join_style=2)); q=sorted([p for p in ps(t) if p.length/2>2],key=lambda p:-p.area)
    print(n,z,[tuple(round(v,1) for v in g.bounds)+(round(g.area,1),) for g in q[:5]],len(q))
