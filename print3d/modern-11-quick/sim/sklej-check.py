# re-read the joined file: extrusion, first/last commands, pauses, nozzle never below 0, compare with the sliced file turned
import sys,math
def rd(f):
    x=y=z=0;e=0;P=[];r=[]
    for l in open(f):
        if l.startswith(('M600','M226')): r.append(round(z,2))
        if l[:3]!='G1 ': continue
        d={t[0]:float(t[1:]) for t in l.split(';')[0].split()[1:]}
        x=d.get('X',x);y=d.get('Y',y);z=d.get('Z',z);e+=d.get('E',0);P.append((x,y,z,d.get('E',0)))
    return P,r,e
n=sys.argv[1]; A,ra,ea=rd(f'gx/0{n}.gcode'); B,rb,eb=rd(sys.argv[2]); k=len(B)
a=[p for p in A if p[3]>0]; b=[p for p in B if p[3]>0]; assert len(b)==len(a)+1,(len(a),len(b)); b=b[1:]
w=max(max(abs(q[1]-(p[0]-520+510)),abs(q[0]-(325-p[1]+312.5)),abs(q[2]-p[2]),abs(q[3]-p[3])) for p,q in zip(a,b))
print(n,'linii z plastikiem',len(a),len(b),'najwieksza roznica mm',round(w,4),'pauzy na Z',ra,rb,'E',round(ea),round(eb),'minZ',min(p[2] for p in B if p[3]>0),'maxE/linie',max(p[3] for p in b))
