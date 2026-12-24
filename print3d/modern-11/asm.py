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
Z=(0,0,1); base='^(Platforma|Belka|Wnetrze)'
go('^Wnetrze$','^(Platforma|Belka)',Z,30,6); go('^(Szyba_burta|Front|Szyba_front)',base,Z,170); go('^Sciany$',base+'|^(Szyba_burta|Front|Szyba_front|Szafki|Blat|Sofa|Lozko|Stol)',Z,170)
go('^(Dach|Lampy|Reling_dziob|Reling_rufa)',base+'|^(Sciany|Schody|Reling_schodow|Reling_podestu|Klima|Konsola|Szafki|Blat|Stol|Szyba|Front|Drzwi)',Z,170)
go('^Schody_gora',base+'|^Sciany',Z,60); go('^(Szafki|Blat)','^Wnetrze',(0,-1,0),6); go('^Blat','^(Wnetrze|Szafki)',(0,-1,0),6)
go('^Reling_dziob_bok_lewy','^Dach',(-.9798,.1996,0),88); go('^Reling_dziob_bok_prawy','^Dach',(-.9798,-.1996,0),88); go('^Reling_rufa_lewy','^Dach',(.35,-1,0),8); go('^(Reling_taras)','^(Dach|Pokrycie)',Z,8); go('^Drzwi','^(Sciany|Wnetrze|Platforma)',(-1,0,0),9); go('^Lampy','^Dach',(0,0,-1),6)
