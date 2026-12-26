import sys,math,collections
f=sys.argv[1]; T=collections.defaultdict(float); E=collections.defaultdict(float); Zt=collections.defaultdict(float); x=y=0; F=1; z=0; ty=''
for l in open(f):
    if l[0]==';':
        if l.startswith(';TYPE:'): ty=l[6:].strip()
        elif l.startswith(';Z:'): z=float(l[3:])
        continue
    if l[0]!='G' or l[1] not in '123' or l[2]!=' ': continue
    nx,ny,e=x,y,0
    for t in l.split(';')[0].split()[1:]:
        c=t[0]
        if c=='X': nx=float(t[1:])
        elif c=='Y': ny=float(t[1:])
        elif c=='E': e=float(t[1:])
        elif c=='F': F=float(t[1:])/60
    d=math.hypot(nx-x,ny-y); k=ty if e>0 and d else 'przejazdy'
    if d or e: v=(d or abs(e))/F; T[k]+=v; Zt[int(z//10)]+=v
    if e>0: E[k]+=e*2.405*1.24e-3
    x,y=nx,ny
print(f[:14],'czas bez przyspieszen',round(sum(T.values())/3600,1)); 
for k in sorted(T,key=lambda k:-T[k]): print(f'  {k:28}{T[k]/3600:6.1f} h {E[k]:7.0f} g')
print('  wysokosc co 10 mm:',[round(Zt[i]/3600,1) for i in sorted(Zt)])
