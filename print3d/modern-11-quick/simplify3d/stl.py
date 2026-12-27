# one STL per plate, all parts in place, long side along Y, in the middle of the client's bed
import sys,pickle,numpy as np; sys.path.insert(0,'/home/user/tools/spr')
P,pl=pickle.load(open('/home/user/tools/p11f/exp.pkl','rb'))[:2]
import os; os.makedirs('stl',exist_ok=True)
N={1:'plyta1-dach-plywaki-CZARNY',2:'plyta2-lodz-BIALY-SZARY-BIALY',3:'plyta3-relingi-tarasu-CZARNY',4:'plyta4-relingi-pokladu-CZARNY',5:'plyta5-front-silniki-CZARNY',6:'plyta6-tabliczka-BIALY'}
for s in pl:
    k=s['n']; w,h=s['size']; bx,by=(625,1020) if k<3 else (405,460); T=[]
    for i,r,x,y in s['items']:
        p=P[i]; v=np.asarray(p['V'],float)+[x-w/2,y-h/2,0]; t=v[np.asarray(p['F'])]; T.append(t)
    t=np.concatenate(T); t=np.stack([-t[...,1]+bx/2,t[...,0]+by/2,t[...,2]],-1).astype('<f4')
    n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
    d=np.zeros(len(t),dtype=[('n','<f4',3),('v','<f4',(3,3)),('a','<u2')]); d['n']=n; d['v']=t
    open(f'stl/{N[k]}.stl','wb').write(b'\0'*80+np.uint32(len(t)).tobytes()+d.tobytes())
    print(k,len(s['items']),len(t),t.reshape(-1,3).min(0).round(1),t.reshape(-1,3).max(0).round(1))
