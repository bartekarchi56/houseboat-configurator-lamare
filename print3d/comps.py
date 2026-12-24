from src import *; import trimesh, sys
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
def comps(it):
    p,t=get(it); q=np.round(p,4); u,inv=np.unique(q,axis=0,return_inverse=True); T=inv.reshape(-1)[t]; T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
    n=len(u); g=coo_matrix((np.ones(len(T)*2),(np.r_[T[:,0],T[:,1]],np.r_[T[:,1],T[:,2]])),shape=(n,n)); k,l=connected_components(g,False)
    for c in range(k):
        F=T[l[T[:,0]]==c]
        if len(F): ids,iv=np.unique(F,return_inverse=True); yield trimesh.Trimesh(u[ids],iv.reshape(-1,3),process=False)
if __name__=='__main__':
    import re
    for i,it in enumerate(items):
        if not re.search(sys.argv[1],it['path']+'|'+it['mats'][0]): continue
        L=list(comps(it)); print('##',i,it['path'][-60:],'|',it['mats'][0],len(L))
        for m in sorted(L,key=lambda m:-np.prod(m.extents+.01))[:int(sys.argv[2])]:
            a,b=m.bounds; v=abs(m.volume)/max(np.prod(m.extents),1e-9); print('  ',' '.join(f'{x:.2f}..{y:.2f}' for x,y in zip(a,b)),f'n{len(m.faces)} f{v:.2f}','W' if m.is_watertight else '-')
