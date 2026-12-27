import sys,pickle,numpy as np; sys.path.insert(0,'../p11f'); from air import *; import manifold3d as m3; from manifold3d import Manifold
def sil(ms,z,x0,y0,W,H):
    im=np.zeros((H,W),bool)
    for m,b in ms:
        if z>b: continue
        for p in m.slice(float(z)).to_polygons():
            a=np.asarray(p); t=Image.new('L',(W,H)); ImageDraw.Draw(t).polygon([((q[0]-x0)*S,(q[1]-y0)*S) for q in a],fill=255)
            c=0.5*np.sum(a[:,0]*np.roll(a[:,1],-1)-a[:,1]*np.roll(a[:,0],-1)); t=np.asarray(t)>0; im=im|t if c>0 else im&~t
    return im
def go(f):
    k=int(f.split("/")[-1][:2]); P,pl=pickle.load(open('../p11f/exp.pkl','rb'))[:2]; s=pl[k-1]; w,h=s['size']; ms=[]
    # sizes: slicer centres the bounding box of the plate at 500,500
    for i,r,x,y in s['items']:
        p=P[i]; m=Manifold(m3.Mesh(p['V'].astype(np.float32),p['F'].astype(np.uint32))); 
        if r: m=m.rotate((0,0,90)).translate((float(p['V'][:,1].max()),0,0))
        ms.append((p['name'],m.translate((x+500-w/2,y+500-h/2,0)),float(p['V'][:,2].max())))
    L=list(layers(f)); x0,y0=500-w/2-8,500-h/2-8; W,H=int((w+16)*S),int((h+16)*S); prev=None; pz=0; out=[]
    cyc=[(m,b) for _,m,b in ms]; cache=None
    for z,c in L:
        im=Image.new('L',(W,H)); d=ImageDraw.Draw(im); cand=[]
        for t,pp in c:
            q=[((p[0]-x0)*S,(p[1]-y0)*S) for p in pp]
            if prev is not None and 'Internal infill' not in t:
                A=np.array(q); L_=np.r_[0,np.cumsum(np.hypot(*np.diff(A,axis=0).T))]
                if L_[-1]>6:
                    s_=np.linspace(0,L_[-1],max(2,int(L_[-1]/1.5))); X=np.clip(np.interp(s_,L_,A[:,0]).astype(int),0,W-1); Y=np.clip(np.interp(s_,L_,A[:,1]).astype(int),0,H-1); sup=prev[Y,X]
                    if (~sup).sum()>8: cand.append((s_,X,Y,sup,t,q))
            d.line(q,fill=255,width=3,joint='curve')
        if cand:
            si=sil(cyc,pz-.1,x0,y0,W,H); si=binary_dilation(si,np.ones((3,3)),iterations=1)
            for s_,X,Y,sup,t,q in cand:
                sup=sup|si[Y,X]; e=np.flatnonzero(np.diff(np.r_[1,sup.astype(int),1]))
                for i,j in zip(e[::2],e[1::2]):
                    ln=(s_[min(j,len(s_)-1)]-s_[i])/S
                    if ln>2: mid=(i+j)//2; out.append((round(z,1),t,'most' if i>0 and j<len(s_) else '1 koniec' if i>0 or j<len(s_) else 'POWIETRZE',round(ln,1),X[mid]/S+x0,Y[mid]/S+y0))
        prev=binary_dilation(np.asarray(im)>0,np.ones((3,3)),iterations=1); pz=z
    B=[(n,np.array(m.bounding_box())) for n,m,_ in ms]; g={}
    for z,t,k_,ln,x,y in out:
        n=next((n for n,b in B if b[0]-1<=x<=b[3]+1 and b[1]-1<=y<=b[4]+1),'?'); g.setdefault((n,z,t,k_),[]).append((ln,round(x-500+w/2),round(y-500+h/2)))
    print('==',f)
    for (n,z,t,k_),v in sorted(g.items()): print(f'  {n:24} z{z:6} {t:20} {k_:9} x{len(v):4} max {max(v)}')
if __name__=="__main__": go(sys.argv[1])
