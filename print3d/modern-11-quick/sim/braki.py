# thin features of the model that got no plastic: model section against the extruded lines with their own widths
import sys; from air2 import sil,pickle,Manifold,m3; from air import *; from scipy.ndimage import binary_opening,binary_dilation,label
import math
def wl(f):
    sx,sy=(-20,175) if f.split('/')[-1][:2] in ('01','02') else (350,350); x=y=z=0.; w=.6; cur=[]
    for l in open(f):
        if l[0]==';':
            if l.startswith(';WIDTH:'): w=float(l[7:])
            elif l.startswith(';Z:'):
                if cur: yield z,cur
                cur=[]; z=float(l[3:])
            continue
        if l[0]!='G' or l[1] not in '123' or l[2]!=' ': continue
        nx,ny,e=x,y,0.
        for t in l.split(';')[0].split()[1:]:
            if t[0]=='X': nx=float(t[1:])
            elif t[0]=='Y': ny=float(t[1:])
            elif t[0]=='E': e=float(t[1:])
        if e>0 and (nx!=x or ny!=y): cur.append((x+sx,y+sy,nx+sx,ny+sy,w))
        x,y=nx,ny
    if cur: yield z,cur
f=sys.argv[1]; every=int(sys.argv[2]); k=int(f.split('/')[-1][:2]); P,pl=pickle.load(open('../p11f/exp.pkl','rb'))[:2]; s=pl[k-1]; w,h=s['size']; ms=[]
for i,r,x,y in s['items']:
    p=P[i]; m=Manifold(m3.Mesh(p['V'].astype(np.float32),p['F'].astype(np.uint32))); ms.append((p['name'],m.translate((x+500-w/2,y+500-h/2,0)),float(p['V'][:,2].max())))
x0,y0=500-w/2-8,500-h/2-8; W,H=int((w+16)*S),int((h+16)*S); el=np.hypot(*np.mgrid[-4:5,-4:5])<=4; res=[]; tot=0
for n,(z,c) in enumerate(wl(f)):
    if n%every: continue
    im=Image.new('L',(W,H)); d=ImageDraw.Draw(im)
    for a,b,e,g,ww in c: d.line([(a-x0)*S,(b-y0)*S,(e-x0)*S,(g-y0)*S],fill=255,width=max(1,round(ww*S)))
    m=sil([(q,t) for _,q,t in ms],z-.15,x0,y0,W,H); thin=m&~binary_opening(m,el); miss=thin&~binary_dilation(np.asarray(im)>0,np.ones((3,3)),iterations=1); tot+=thin.sum()/S/S
    lb,q=label(miss)
    if q:
        A=np.bincount(lb.ravel())[1:]/S/S
        for j in np.flatnonzero(A>.8): yy,xx=np.nonzero(lb==j+1); X,Y=xx.mean()/S+x0,yy.mean()/S+y0; res.append((round(float(A[j]),1),round(z,1),round(X-500+w/2),round(Y-500+h/2)))
print(f,'cienkie pola sprawdzone',round(tot),'mm2, bez plastiku:',len(res),sorted(res,reverse=True)[:10])
