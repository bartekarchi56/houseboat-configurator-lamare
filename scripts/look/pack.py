# Joins and cleans the parts from bake.js into assets/look/<model>.light.bin.gz + .json
import gzip,json,sys,numpy as np
from scipy.ndimage import gaussian_filter
mid,parts,out=sys.argv[1],int(sys.argv[2]),sys.argv[3]
J=[json.load(open(f'vol-{i}.json')) for i in range(parts)]; nx,ny,nz=J[0]['cells']
V=np.concatenate([np.fromfile(f'vol-{i}.bin','<f4') for i in range(parts)]).reshape(nz,ny,nx,19)
E,bad=V[...,:18],V[...,18]; ok=bad<.25; print('invalid points',1-ok.mean())
# points inside walls and furniture take the light of their valid neighbours
lum=lambda e:np.log(e.mean(-1)+.02)
offs=[(a,b,c) for a in(-1,0,1) for b in(-1,0,1) for c in(-1,0,1)]
L=lum(E); st=np.stack([np.where(np.roll(ok,o,(0,1,2)),np.roll(L,o,(0,1,2)),np.nan) for o in offs]); med=np.nanmedian(st,0); ok&=~(L<med-.7)   # lone dark points sit inside furniture
for it in range(3):
    L=lum(E); acc=np.zeros_like(E); n=np.zeros_like(L)
    for o in offs:
        g=np.exp(-((np.roll(L,o,(0,1,2))-L)/.45)**2)*np.roll(ok,o,(0,1,2))*2.**-sum(map(abs,o)); acc+=np.roll(E,o,(0,1,2))*g[...,None]; n+=g
    E=np.where((ok&(n>0))[...,None],acc/np.maximum(n,1e-9)[...,None],E)
w=ok.astype(float); F=E*w[...,None]
for _ in range(40):
    if (w>0).all(): break
    acc=np.zeros_like(F); n=np.zeros_like(w)
    for ax in range(3):
        for s in (1,-1):
            a=np.roll(F,s,ax); b=np.roll(w,s,ax); acc+=a; n+=b
    fill=(w==0)&(n>0); F[fill]=acc[fill]/n[fill][:,None]; w=np.where(fill,1,w)
E=F; open_=float(E[-1,-2,:, 6:9].mean()); print('open sky',open_,'median inside',np.median(E[nz//2,ny//2,nx//3:nx//2]))
a=np.sqrt(np.clip(E/8,0,1)); u=(a*255+.5).astype('uint8').reshape(nz,ny,nx,6,3)
o=np.full((6,nz,ny,nx,4),255,'uint8'); o[...,:3]=np.moveaxis(u,3,0); gzip.open(f'{out}/{mid}.light.bin.gz','wb',9).write(o.tobytes())
json.dump({'min':J[0]['min'],'cells':[nx,ny,nz],'step':J[0]['step'],'open':open_},open(f'{out}/{mid}.light.json','w')); print(o.nbytes)
