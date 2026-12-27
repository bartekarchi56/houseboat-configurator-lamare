# follows the nozzle: per layer what lies under every extruded line (raster), islands on the bed, layer times
import sys,re,numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as ni
def layers(f):
    x=y=z=0.; F=1500.; t='';L=[];cur=None;z0=None
    for l in open(f):
        if l[0]==';':
            if l.startswith(';TYPE:'): t=l[6:].strip()
            elif l.startswith(';Z:'): cur=[float(l[3:]),[],0.]; L.append(cur)
            continue
        if l[:3]!='G1 ': continue
        nx,ny,e=x,y,0.
        for w in l.split(';')[0].split()[1:]:
            c=w[0]
            if c=='X': nx=float(w[1:])
            elif c=='Y': ny=float(w[1:])
            elif c=='E': e=float(w[1:])
            elif c=='F': F=float(w[1:])
        if cur is not None and (nx!=x or ny!=y):
            d=((nx-x)**2+(ny-y)**2)**.5; cur[2]+=d/F*60
            if e>0: cur[1].append((x,y,nx,ny,t))
        x,y=nx,ny
    return [c for c in L if c[1]]
if __name__=='__main__':
    n,w=sys.argv[1],float(sys.argv[2]); L=layers(f'sim/{n}.gcode'); A=np.array([s[:4] for c in L for s in c[1]]); x0,y0=min(A[:,0].min(),A[:,2].min())-2,min(A[:,1].min(),A[:,3].min())-2; x1,y1=max(A[:,0].max(),A[:,2].max())+2,max(A[:,1].max(),A[:,3].max())+2
    S=5 if (x1-x0)*(y1-y0)<1.4e5 else 4; W,H=int((x1-x0)*S)+1,int((y1-y0)*S)+1; prev=None; bad=[]; br=[]; lw=max(1,round(w*S)); loose=[]
    for i,(z,seg,t) in enumerate(L):
        im=Image.new('L',(W,H)); d=ImageDraw.Draw(im)
        for a in seg: d.line([(a[0]-x0)*S,(a[1]-y0)*S,(a[2]-x0)*S,(a[3]-y0)*S],fill=255,width=lw)
        c=np.asarray(im)>0
        if prev is None:
            lb,k=ni.label(ni.binary_dilation(c,iterations=1)); ar=np.sort(ni.sum(c,lb,range(1,k+1)))/S/S; print(n,'layers',len(L),'first layer: separate pieces',k,'smallest mm2',ar[:4].round(),'contact cm2',round(c.sum()/S/S/100),'inside bed X',round(x0+2,1),round(x1-2,1),'Y',round(y0+2,1),round(y1-2,1))
        else:
            sup=ni.binary_dilation(prev,iterations=max(1,round(w*S/2)))
            lb,k=ni.label(c); q=ni.sum(c&prev,lb,range(1,k+1)) if k else []
            for j in range(k):
                if q[j]==0: 
                    m=lb==j+1; r=np.argwhere(m); loose.append((round(z,1),round(m.sum()/S/S,1),[round(float(v),0) for v in (r[:,1].mean()/S+x0,r[:,0].mean()/S+y0)]))
            for a in seg:
                D=((a[2]-a[0])**2+(a[3]-a[1])**2)**.5
                if D<2: continue
                s=np.linspace(0,1,int(D/.4)+2); X=np.clip(((a[0]+s*(a[2]-a[0])-x0)*S).astype(int),0,W-1); Y=np.clip(((a[1]+s*(a[3]-a[1])-y0)*S).astype(int),0,H-1); u=~sup[Y,X]
                if not u.any(): continue
                e=np.flatnonzero(np.diff(np.r_[0,u.astype(int),0])); run=[(q-p,p,q) for p,q in zip(e[::2],e[1::2])]; m,p,q=max(run); ln=m*D/(len(s)-1); free=(p==0 or q==len(s))
                if ln>2: (br if not free else bad).append((round(ln,1),round(z,1),a[4]))
        prev=c
    from collections import defaultdict
    g=defaultdict(lambda:[0,0,None])
    for k,v in (('bridge',br),('one end free',bad)):
        for ln,z,t in v: q=g[(k,t)]; q[0]+=1; 
        for ln,z,t in v:
            q=g[(k,t)]
            if ln>q[1]: q[1],q[2]=ln,z
    print(n,'pieces starting in the air',loose[:8],len(loose)); [print('   ',k,'count',v[0],'longest mm',v[1],'at z',v[2]) for k,v in sorted(g.items())]
    T=[c[2] for c in L]; print(n,'fastest layer s',round(min(T),1),'nozzle hours',round(sum(T)/3600,1))
