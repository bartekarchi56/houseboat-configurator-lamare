# printer's own start/end script around the sliced body: sklej.py in.gcode out.gcode start.txt end.txt pause.txt cx cy bedx bedy
# the plate is turned by +90 degrees around its slicing centre cx,cy (long side along Y) and put in the middle of the bed; relative E
import sys,re
f,o,st,en,pa,*q=sys.argv[1:]; cx,cy,bx,by=map(float,q); rd=lambda p:open(p).read().rstrip()+'\n'
L=open(f).read().split('\n'); T={k:next(re.match(r'M1\d\d S(\d+)',l)[1] for l in L if l.startswith(c)) for k,c in (('extruder0_temperature','M109 S'),('bed0_temperature','M190 S'))}
S=re.sub(r'\[(\w+)\]',lambda m:T[m[1]],rd(st)); P=rd(pa)
a=next(i for i,l in enumerate(L) if l.startswith('M83'))+1; b=max(i for i,l in enumerate(L) if l.startswith('M104 S0'))
assert next(l for l in L[a:b] if l.startswith(';Z:'))==';Z:0.3','first layer missing'
lo=[1e9]*2; hi=[-1e9]*2; n=np_=0; out=[S+'G21\nG90\nM83\nG92 E0\n']
def mv(m):
    v=float(m[2]); k,v=(1,v-cx+by/2) if m[1]=='X' else (0,cy-v+bx/2)
    lo[k]=min(lo[k],v); hi[k]=max(hi[k],v); return 'XY'[k]+f'{v:.3f}'.rstrip('0').rstrip('.')
for l in L[a:b]:
    if l.startswith('M204'): continue
    assert not l.startswith(('M82','G91','G2 ','G3 ')),l
    if l.startswith('M600'): out.append(P); np_+=1; continue
    if l[:3] in ('G1 ','G0 '): l=re.sub(r'([XY])(-?[\d.]+)',mv,l); n+=1
    out.append(l+'\n')
out.append(rd(en)); out+=[l+'\n' for l in L[b:] if l.startswith(('; filament used [mm]','; estimated printing time (n','; layer_height =','; first_layer_height ='))]; open(o,'w').write(''.join(out))
assert lo[0]>=0 and lo[1]>=0 and hi[0]<=bx and hi[1]<=by,(lo,hi)
print(o,'ruchow',n,'zakres',lo,hi,'pauz',np_)
