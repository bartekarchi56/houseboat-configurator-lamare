# follow every extrusion of the G-code: which stretches have nothing under them (previous layer) and nothing beside them (this layer)
import sys,re,numpy as np,json
from PIL import Image,ImageDraw; from scipy.ndimage import binary_dilation
S=5.0 # px per mm
def layers(f):
    x=y=0.; z=0.; typ=''; cur=[]; path=None; sx,sy=(-20,175) if f.split('/')[-1][:2] in ('01','02') else (350,350)      # plates sit in the middle of a 1040 x 650 or 300 x 300 bed, the checks expect 500,500
    for l in open(f):
        if l[0]==';':
            if l.startswith(';TYPE:'): typ=l[6:].strip(); path=None
            elif l.startswith(';Z:'):
                if cur: yield z,cur
                cur=[]; z=float(l[3:]); path=None
            continue
        if l[0]!='G' or l[1] not in '123' or l[2]!=' ': continue
        nx,ny,e=x,y,0.
        for t in l.split(';')[0].split()[1:]:
            c=t[0]
            if c=='X': nx=float(t[1:])
            elif c=='Y': ny=float(t[1:])
            elif c=='E': e=float(t[1:])
        if (nx!=x or ny!=y):
            if e>0:
                if path is None: path=[(x+sx,y+sy)]; cur.append((typ,path))
                path.append((nx+sx,ny+sy))
            else: path=None
        x,y=nx,ny
    if cur: yield z,cur
def run(f):
    L=list(layers(f)); allp=np.array([p for _,c in L[:1] for t,pp in c for p in pp]); 
    a=np.array([[min(p[0] for p in pp),min(p[1] for p in pp),max(p[0] for p in pp),max(p[1] for p in pp)] for _,c in L for t,pp in c]); x0,y0=a[:,0].min()-2,a[:,1].min()-2; W=int((a[:,2].max()-x0+2)*S)+1; H=int((a[:,3].max()-y0+2)*S)+1
    prev=None; res=[]; disk=np.hypot(*np.mgrid[-1:2,-1:2])<=1.01
    for z,c in L:
        im=Image.new('L',(W,H)); d=ImageDraw.Draw(im); here=[]
        for t,pp in c:
            q=[((p[0]-x0)*S,(p[1]-y0)*S) for p in pp]
            if prev is not None and 'Internal infill' not in t:
                A=np.array(q); sg=np.hypot(*np.diff(A,axis=0).T); L_=np.r_[0,np.cumsum(sg)]
                if L_[-1]>6*1:
                    s=np.linspace(0,L_[-1],max(2,int(L_[-1]/1.5))); X=np.interp(s,L_,A[:,0]).astype(int); Y=np.interp(s,L_,A[:,1]).astype(int); sup=prev[Y,X]
                    if not sup.all():
                        e=np.flatnonzero(np.diff(np.r_[1,sup.astype(int),1])); 
                        for i,j in zip(e[::2],e[1::2]):
                            ln=(s[min(j,len(s)-1)]-s[i])/S
                            if ln>2.5: here.append((ln,i>0,j<len(s),X[(i+j)//2],Y[(i+j)//2],t,q,i,j))
            d.line(q,fill=255,width=3,joint='curve')
        m=np.asarray(im)>0
        for ln,a_,b_,X_,Y_,t,q,i,j in here:
            res.append((round(z,1),round(ln,1),'most' if a_ and b_ else 'jeden koniec' if a_ or b_ else 'W POWIETRZU',round(X_/S+x0,0),round(Y_/S+y0,0),t))
        prev=binary_dilation(m,disk,iterations=1)
    return dict(f=f,layers=len(L),org=(x0,y0),res=res)
if __name__=='__main__':
    r=run(sys.argv[1]); json.dump(r,open(sys.argv[1][:2]+'_air.json','w'),default=float)
    g={}
    for z,ln,k,x,y,t in r['res']: g.setdefault((z,k,t),[]).append((ln,x,y))
    print('==',r['f'],r['layers'],'layers')
    for (z,k,t),v in sorted(g.items()): 
        m=max(v)
        if m[0]>4 or k!='most': print(' ',z,k,t,len(v),'max',m)
