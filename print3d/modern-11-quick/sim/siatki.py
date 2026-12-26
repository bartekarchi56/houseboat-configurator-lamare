import zipfile,glob,re,numpy as np,trimesh
stl={p.split('/')[-1].replace('_x2','')[:-4]:trimesh.load(p) for p in glob.glob('z/czesci-stl/*/*.stl')}
for f in sorted(glob.glob('z/plyty-3mf/*.3mf')):
    x=zipfile.ZipFile(f).read('3D/3dmodel.model').decode(); T={}
    for i,o in re.findall(r'<object id="(\d+)"(.*?)</object>',x,re.S):
        n=re.search('name="([^"]+)"',o)[1]; V=np.array(re.findall(r'<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"',o),float); F=np.array(re.findall(r'v1="(\d+)" v2="(\d+)" v3="(\d+)"',o),int); T[i]=(n,trimesh.Trimesh(V,F,process=False))
    B=[]
    for i,m in re.findall(r'objectid="(\d+)" transform="([^"]+)"',x):
        n,t=T[i]; M=np.array(m.split(),float).reshape(4,3); P=t.vertices@M[:3]+M[3]; B.append((n,P.min(0),P.max(0)))
        tri=t.triangles; bed=(np.abs(tri[:,:,2]).max(1)<.01); A=t.area_faces[bed].sum(); c=t.center_mass; s=stl.get(n); 
        print(f[15:20],n,'szczelna' if t.is_watertight else 'DZIURY','bryl',t.body_count,'stol',round(A),'mm2 z0',P[:,2].min().round(3),'wys',P[:,2].max().round(1),'STL zgodny' if s is not None and abs(s.volume-t.volume)<1 else '-')
    lo=np.min([b[1] for b in B],0); hi=np.max([b[2] for b in B],0); print('   razem',(hi-lo).round(1))
    for a in range(len(B)):
        for b in range(a): 
            g=max((B[a][1]-B[b][2])[:2].max(),(B[b][1]-B[a][2])[:2].max())
            if g<10.5: print('   odstep',B[a][0],B[b][0],round(g,1))
