# per plate: layer times, thin layers, first layer cover, limits of the bed, height of the colour change
import sys,math,re
f=sys.argv[1]; x=y=0; F=1; z=0; t=0; T=[]; ty=''; b=[1e9,1e9,-1e9,-1e9]; bad=0; e_tot=0; types={}
for l in open(f):
    if l[0]==';':
        if l.startswith(';TYPE:'): ty=l[6:].strip()
        if l.startswith(';Z:'):
            if t: T.append((z,t)); 
            z=float(l[3:]); t=0
        continue
    if l[0]!='G' or l[1] not in '123' or l[2]!=' ': continue
    nx,ny,e=x,y,0
    for q in l.split(';')[0].split()[1:]:
        c=q[0]; v=float(q[1:]) if q[1:] else 0
        if c=='X': nx=v
        elif c=='Y': ny=v
        elif c=='E': e=v
        elif c=='F': F=v/60
    d=math.hypot(nx-x,ny-y); t+=(d or abs(e))/F
    if e>0 and d: b=[min(b[0],nx,x),min(b[1],ny,y),max(b[2],nx,x),max(b[3],ny,y)]
    x,y=nx,ny
T.append((z,t)); zs=[a for a,_ in T]; st={round(q-p,3) for p,q in zip(zs,zs[1:])}
print(f[:2],'warstw',len(T),'kroki',st,'pole z brimem',[round(b[2]-b[0]),round(b[3]-b[1])],'najkrotsze warstwy',[(p,round(q)) for p,q in sorted(T,key=lambda q:q[1])[:3]],'18,9 mm to warstwa',next((i+1 for i,a in enumerate(zs) if abs(a-18.9)<.01),'-'))
