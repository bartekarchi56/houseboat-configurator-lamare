import json,numpy as np,trimesh
from scipy.spatial import cKDTree
d=json.load(open('vw/kit.json')); B=bytearray(open('vw/kit.bin','rb').read()); L=trimesh.load
def old(a): 
    q=np.frombuffer(bytes(B),np.uint16,a[1]*3,a[0]).reshape(-1,3)*a[5]+np.array(a[4]); return q
def put(V,F):
    lo=V.min(0); s=float((V-lo).max()/65535); 
    while len(B)%4: B.append(0)
    o=len(B); B.extend(np.round((V-lo)/s).astype('<u2').tobytes())
    while len(B)%4: B.append(0)
    o2=len(B); B.extend(F.astype('<u2' if len(V)<65536 else '<u4').tobytes()); return [o,len(V),o2,int(F.size),[round(float(x),4) for x in lo],s]
def bed(m,turn=False):
    V=m.vertices.copy()
    if turn: V=V@np.array([[0,-1,0],[1,0,0],[0,0,1.]]).T@np.eye(3) if False else np.c_[V[:,1],-V[:,0],V[:,2]]
    return V-V.min(0),m.faces
P=d['parts']; R=P[1]; o=old(R['a']); t=cKDTree(o); r=L('g/dach2.stl'); v=r.vertices; c=(v.min(0)+v.max(0))/2; co=(o.min(0)+o.max(0))/2; best=None
for s in (1,-1):
    X=np.c_[s*(v[:,1]-c[1]),s*(v[:,0]-c[0]),-(v[:,2]-c[2])]+co; e=t.query(X)[0]; print('roof turn',s,'mean distance to old',e.mean().round(3),'max',e.max().round(2)); best=min(best or (9e9,),(e.mean(),s))
s=best[1]; M=lambda q:np.c_[s*(q[:,1]-c[1])+co[0],s*(q[:,0]-c[0])+co[1],-(q[:,2]-c[2])+co[2]]
a_roof=put(M(v),r.faces); top=o[:,2].max()
f=L('new/dach-gladki-CZARNY.stl'); V,F=bed(f,True); R.update(a=a_roof,b=put(V,F),s=[693.8,307.5,29.9],l='Dach gładki',t='Gładka płyta bez luźnych płytek w pierwszej warstwie, drukowana górą do stołu. Panele słoneczne przykleja się osobno. Leży na słupach i ścianach, zdejmuje się bez kleju.',file='dach-gladki-CZARNY.stl')
# panels: tile block in roof coordinates x 204..421, y 573.4..716.5 (turned over in its own file)
p=L('new/panele-sloneczne-CZARNY.stl'); v=p.vertices; pc=(v.min(0)+v.max(0))/2; tc=np.array([(204.1+420.9)/2,(573.4+716.5)/2]); C=np.array([s*(tc[1]-c[1])+co[0],s*(tc[0]-c[0])+co[1]])
X=np.c_[s*(v[:,1]-pc[1])+C[0],-s*(v[:,0]-pc[0])+C[1],v[:,2]+top]; V,F=bed(p); sz=[round(float(x),1) for x in np.ptp(V,axis=0)]
base={k:R[k] for k in ('x','c','f','h')}
P.append(dict(base,l='Panele słoneczne',n='Panele_sloneczne',g='Duże bryły',t='Cienka płytka do przyklejenia na dachu: 14 cm od końca bez otworu na schody, po 4,5 cm od boków.',i=[[0.,0.,0.]],a=put(X,p.faces),b=put(V,F),s=sz,w=52,file='panele-sloneczne-CZARNY.stl'))
fl=P[15]; fo=old(fl['a']); t=cKDTree(fo); yc=(fo[:,1].min()+fo[:,1].max())/2; two=L('new/1-plywak-z-zaczepem-DRUKUJ-2x-CZARNY.stl').split(only_watertight=False); two=sorted(two,key=lambda b:-b.extents[1])
for j,(n,l) in enumerate((('rufa','tył'),('dziob','przód'))):
    h=L(f'g/{n}.stl'); v=h.vertices; X=np.c_[v[:,1]+fo[:,0].min(),v[:,0]+yc,fo[:,2].max()-v[:,2]]; print(n,'mean distance',t.query(X)[0].mean().round(2))
    V,F=bed(two[j]); print(two[j].bounds.round(1).tolist())
    q=dict(base,l=f'Pływak, połówka: {l}',n='Plywak_'+n,g='Duże bryły',t='Połówki łączy zaczep: wsuń go z góry w gniazdo i sklej. Od zewnątrz widać tylko jeden z rowków.',i=fl['i'],a=put(X,h.faces),b=put(V,F),s=[round(float(x),1) for x in np.ptp(v,axis=0)],w=205 if j==0 else 190,file='1-plywak-z-zaczepem-DRUKUJ-2x-CZARNY.stl'); 
    P.append(q) if j else P.__setitem__(15,q)
iF,iP=len(P)-1,len(P)-2; pl=d['plates']; print(P[iF]['n'],P[iP]['n'])
e=[b.bounds[0] for b in two]; m0=np.minimum(*e); m1=np.maximum(*[b.bounds[1] for b in two])
rb=bed(f,True)[0].max(0); pl[0].update(s=[float(rb[0]),float(rb[1])],g=880,i=[[1,0,0.,0.]],t='dach')
com=dict(c='antracyt',k='mala',x=None,z='0.5 mm')
pl+= [dict(com,n=7,s=[float(m1[0]-m0[0]),float(m1[1]-m0[1])],g=390,i=[[15,0,float(e[0][0]-m0[0]),float(e[0][1]-m0[1])],[iF,0,float(e[1][0]-m0[0]),float(e[1][1]-m0[1])]],f='1-plywak',t='pływak, wydrukuj 2 razy'),
      dict(com,n=8,s=sz[:2],g=52,i=[[iP,0,0.,0.]],f='panele',t='panele słoneczne')]
for q,n in zip(pl[1:6],('łódź','relingi tarasu','relingi pokładu i schodów, podstawka','front, silniki, podstawka','tabliczka')): q['t']=n
json.dump(d,open('vw/kit.json','w'),ensure_ascii=False); open('vw/kit.bin','wb').write(B); print(len(B))
h=open('vw/index.html').read()
def S(a,b):
    global h; assert h.count(a)>=1,a; h=h.replace(a,b)
S("Plywak: [0, 0, -80]","Plywak_rufa: [-45, 0, -80], Plywak_dziob: [45, 0, -80], Panele_sloneczne: [0, 0, 330]"); S("/^(Dach|Reling_tarasu)/","/^(Dach|Panele|Reling_tarasu)/")
S("b = s.k === 'mala' ? 300 : 1040, b2 = s.k === 'mala' ? 300 : 650","b = s.k === 'mala' ? 405 : 1020, b2 = s.k === 'mala' ? 460 : 625"); S("b = s.k === 'mala' ? 150 : 520, c = s.k === 'mala' ? 150 : 325","b = s.k === 'mala' ? 203 : 510, c = s.k === 'mala' ? 230 : 313")
S("'mała drukarka 30 × 30 cm'","'mała drukarka'"); S("około ${p.g} g","${p.t}, około ${p.g} g"); S("drukarka, ${p.i.length} szt.`","drukarka: ${p.t}`"); S("p.n + (q > 1 ? '_x' + q : '') + '.stl'","p.file || p.n + (q > 1 ? '_x' + q : '') + '.stl'"); S("razem ze słupami i widać","i widać")
open('vw/index.html','w').write(h)
