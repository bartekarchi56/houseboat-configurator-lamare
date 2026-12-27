# printer's own start/end script around the sliced body: sklej.py in.gcode out.gcode start.txt end.txt pause.txt dx dy bedx bedy
import sys,re
f,o,st,en,pa,dx,dy,bx,by=sys.argv[1:]; dx,dy,bx,by=map(float,(dx,dy,bx,by)); rd=lambda p:open(p).read().rstrip()+'\n'
T={'extruder0_temperature':'225','bed0_temperature':'60'}
S=re.sub(r'\[(\w+)\]',lambda m:T[m[1]],rd(st)); P=rd(pa); L=open(f).read().split('\n')
a=next(i for i,l in enumerate(L) if l.startswith('G92 E0'))+1; b=max(i for i,l in enumerate(L) if l.startswith('M104 S0'))
lo=[1e9]*2; hi=[-1e9]*2; n=np_=0; out=[S+'G21\nG90\nM82\nG92 E0\n']
def mv(m):
    k='XY'.index(m[1]); v=float(m[2])+(dx,dy)[k]; lo[k]=min(lo[k],v); hi[k]=max(hi[k],v); return f'{m[1]}{v:.3f}'.rstrip('0').rstrip('.')
for l in L[a:b]:
    if l.startswith('M204'): continue
    if l.startswith('M600'): out.append(P); np_+=1; continue
    if l[:3] in ('G1 ','G0 '): l=re.sub(r'([XY])(-?[\d.]+)',mv,l); n+=1
    out.append(l+'\n')
out.append(rd(en)); open(o,'w').write(''.join(out))
assert lo[0]>=0 and lo[1]>=0 and hi[0]<=bx and hi[1]<=by,(lo,hi)
print(o,'ruchow',n,'zakres',lo,hi,'pauz',np_)
