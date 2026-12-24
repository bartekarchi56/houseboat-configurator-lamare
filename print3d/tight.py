# every 3MF object read raw: each edge used exactly twice, no repeated points
import zipfile,glob,re,numpy as np
from concurrent.futures import ProcessPoolExecutor as E
def f(p):
    x=zipfile.ZipFile(p).read('3D/3dmodel.model').decode(); r=[]
    for o in x.split('<object ')[1:]:
        n=re.search('name="([^"]+)"',o)[1]; V=re.findall(r'<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"',o); F=np.array(re.findall(r'v1="(\d+)" v2="(\d+)" v3="(\d+)"',o),int); e=np.r_[F[:,:2],F[:,1:],F[:,[2,0]]]; k=e[:,0]*10**7+e[:,1]; k2=e[:,1]*10**7+e[:,0]
        if len(np.unique(k))!=len(k) or set(k)!=set(k2) or len(set(V))!=len(V): r.append((p[-30:],n,len(V)-len(set(V)),len(k)-len(np.unique(k)),len(set(k)^set(k2))))
    return r
if __name__=='__main__': 
    for r in E(4).map(f,sorted(glob.glob('kit_out/*/plates-3mf/*.3mf'))):
        for q in r: print(q)
    print('done')
