import glob
for f in sorted(glob.glob('0*.gcode')):
    z=p=0;c=0;t={}
    for l in open(f):
        if l.startswith('M600'): c+=1
        elif l.startswith(';Z:'): z=float(l[3:])
        elif l.startswith('G92') and 'E' in l: p=0
        elif l[:2]=='G1' and 'E' in l:
            e=float(l.split('E')[1].split()[0].split(';')[0]); a=t.setdefault(c,[0,999,0])
            if e>p: a[1]=min(a[1],z); a[2]=max(a[2],z)
            a[0]+=(e-p)*2.405*1.24/1000; p=e
    print(f[:2],'szpule (g, od warstwy, do warstwy):',[(round(a),b,d) for a,b,d in t.values()])
