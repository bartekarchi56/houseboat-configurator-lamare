"""plates, STL and 3MF files, viewer data"""
import pickle,os,zipfile,json,struct,shutil,math; import numpy as np
P=pickle.load(open('parts.pkl','rb')); OUT='kit_out/La-Mare-Modern-15-1-16'; shutil.rmtree('kit_out',ignore_errors=True)
FIL={'black':('Black','202124',('black','marble','navyblack')),'darkgrey':('Dark grey','383e42',('darkgrey',)),'navy':('Navy','2b3444',('navy',)),'white':('White','f4f4f2',('white',)),'lightgrey':('Light grey','c3c7ca',('silver','lightgrey','grey')),'clear':('Clear','cfe4ee',('clear',)),'wood':('Light wood','c9a878',('wood','floor','pine')),'deck':('Weathered wood','a3a191',('deck',)),'green':('Sage green','9bb3a2',('green',)),'walnut':('Walnut','6d3f27',('walnut',)),'orange':('Orange','ee7a2f',('orange',)),'gold':('Gold','c9a15a',('gold',))}
f_of={c:k for k,v in FIL.items() for c in v[2]}
BIG=('Float','Platform','Roof','Roof_cover','Wall_','Partition_','Stand','Deck_','Floor_','Canopy','Fascia')
def big(p): return any(p['name'].startswith(b) for b in BIG) 
RAW={'Pin_4x13','Pin_4x28'}
pl=[]
def pack(L,bw,bh,gap,name,noz,col):
    L=sorted(L,key=lambda q:(-q[2],-q[1])); sheets=[]
    for i,w,h in L:
        best=None
        for si,s in enumerate(sheets):
            for r,(a,b) in enumerate(((w,h),(h,w))):
                for x,y in s['c']:
                    if x+a>bw or y+b>bh: continue
                    if any(x<X+A+gap and X<x+a+gap and y<Y+B+gap and Y<y+b+gap for X,Y,A,B in s['r']): continue
                    k=(si,y+b,x); 
                    if best is None or k<best[0]: best=(k,s,r,x,y,a,b)
        if best is None:
            r=0 if w<=bw and h<=bh else 1; a,b=(w,h) if r==0 else (h,w); assert a<=bw and b<=bh,(P[i]['name'],a,b); s=dict(c=[(0,0)],r=[],i=[]); sheets.append(s); best=(0,s,r,0,0,a,b)
        _,s,r,x,y,a,b=best; s['r'].append((x,y,a,b)); s['i'].append((i,r,x,y)); s['c']+=[(x+a+gap,y),(x,y+b+gap)]+[(x+a+gap,Y) for X,Y,A,B in s['r']]+[(X,y+b+gap) for X,Y,A,B in s['r']]
    for s in sheets:
        W=max(x+a for x,y,a,b in s['r']); H=max(y+b for x,y,a,b in s['r']); pl.append(dict(col=col,noz=noz,kind=name,size=(W,H),items=s['i']))
for k,(nm,hx,cs) in FIL.items():
    for kind,noz,bw,gap,sel in (('large','0.6 mm',966,12,True),('fine','0.6 mm',380,6,False)):
      for sw in sorted({str((p.get('swap') or [None])[0]) for p in P}):
        L=[(i,float(p['V'][:,0].max()),float(p['V'][:,1].max())) for i,p in enumerate(P) if f_of[p['color']]==k and big(p)==sel and str((p.get('swap') or [None])[0])==sw for _ in p['inst']]
        B=380 if sel and L and max(max(w,h) for _,w,h in L)<380 else bw
        if L: pack(L,B,B,gap,kind,noz,k)
pl.sort(key=lambda s:(s['kind']!='large',list(FIL).index(s['col'])))
def stl(path,V,F):
    t=V[F].astype('<f4'); n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12); r=np.zeros(len(F),dtype=[('n','<f4',3),('v','<f4',(3,3)),('a','<u2')]); r['n']=n; r['v']=t; open(path,'wb').write(b'La Mare Modern 15 1:16'.ljust(80,b' ')+struct.pack('<I',len(F))+r.tobytes())
def mf(path,plate,title):
    ids={}; res=[]; bld=[]
    for i,r,x,y in plate['items']:
        p=P[i]
        if i not in ids:
            ids[i]=len(ids)+2; res.append(f'<object id="{ids[i]}" type="model" name="{p["name"]}" pid="1" pindex="0"><mesh><vertices>'+''.join('<vertex x="%.6f" y="%.6f" z="%.6f"/>'%tuple(v) for v in p['V'])+'</vertices><triangles>'+''.join('<triangle v1="%d" v2="%d" v3="%d"/>'%tuple(f) for f in p['F'])+'</triangles></mesh></object>')
        w,h=p['V'][:,0].max(),p['V'][:,1].max(); m=f'1 0 0 0 1 0 0 0 1 {x:.3f} {y:.3f} 0' if not r else f'0 1 0 -1 0 0 0 0 1 {x+h:.3f} {y:.3f} 0'; bld.append(f'<item objectid="{ids[i]}" transform="{m}"/>')
    c=FIL[plate['col']]; x='<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">'+title+f'</metadata><resources><basematerials id="1"><base name="{c[0]}" displaycolor="#{c[1].upper()}FF"/></basematerials>'+''.join(res)+'</resources><build>'+''.join(bld)+'</build></model>'
    with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        z.writestr('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        z.writestr('_rels/.rels','<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        z.writestr('3D/3dmodel.model',x)
def area(V,F): t=V[F]; return np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1).sum()/2
for p in P: sh=min(p['vol'],area(p['V'],p['F'])*1.2); p['g']=1.24e-3*(sh+.12*(p['vol']-sh))
os.makedirs(OUT+'/plates-3mf'); os.makedirs(OUT+'/parts-stl')
for i,p in enumerate(P):
    q=len(p['inst']); d=f"{OUT}/parts-stl/{FIL[f_of[p['color']]][0].replace(' ','-').lower()}"; os.makedirs(d,exist_ok=True); p['file']=f"{p['name']}"+(f'_x{q}' if q>1 else '')+'.stl'; stl(f"{d}/{p['file']}",p['V'],p['F'])
T=pickle.load(open('test.pkl','rb'))
def testplate():
    n0=len(P); x=0; it=[]
    for t in T: P.append(dict(name=t['name'],V=t['V'],F=t['F'])); it.append((len(P)-1,0,x,0)); x+=t['V'][:,0].max()+6
    mf(OUT+'/plates-3mf/00_FIT-TEST_print-this-first.3mf',dict(col='lightgrey',items=it),'Fit test, print this first'); del P[n0:]; print('test plate',round(x),'mm')
testplate()
for n,s in enumerate(pl):
    s['n']=n+1; sw=P[s['items'][0][0]].get('swap'); s['sw']=sw[0] if sw else None; s['file']=f"{n+1:02d}_{FIL[s['col']][0].replace(' ','-').lower()}_{s['kind']}{'_colour-change-at-'+format(s['sw'][0],'.1f')+'mm' if s['sw'] else ''}.3mf"; s['g']=sum(P[i]['g'] for i,*_ in s['items']); mf(f"{OUT}/plates-3mf/{s['file']}",s,f"Modern 15 1:16, plate {n+1}")
    print(s['file'],[round(v) for v in s['size']],len(s['items']),'parts',round(s['g']),'g',max(round(float(P[i]['V'][:,2].max())) for i,*_ in s['items']),'mm high')
print('total g',round(sum(s['g'] for s in pl)),'parts',len(P),'pieces',sum(len(p['inst']) for p in P))
# clear panes as DXF for acrylic
g=[p for p in P if p['color']=='clear']; x=0; L=['0','SECTION','2','HEADER','9','$INSUNITS','70','4','0','ENDSEC','0','SECTION','2','ENTITIES']
for p in g:
    w,h=p['V'][:,0].max(),p['V'][:,1].max(); q=[(x,0),(x+w,0),(x+w,h),(x,h)]; x+=w+5
    for a,b in zip(q,q[1:]+q[:1]): L+=['0','LINE','8',p['name'],'10',f'{a[0]:.3f}','20',f'{a[1]:.3f}','11',f'{b[0]:.3f}','21',f'{b[1]:.3f}']
open(OUT+'/clear-panes-1.5mm.dxf','w').write('\n'.join(L+['0','ENDSEC','0','EOF'])+'\n')
# viewer data
os.makedirs('view',exist_ok=True); bl=b''; meta=[]
M=np.array([[1,0,0],[0,0,1],[0,-1,0]])
for i,p in enumerate(P):
    def put(V,F): 
        global bl
        lo=V.min(0); s=max(np.ptp(V,axis=0).max(),1e-6)/65535; q=np.round((V-lo)/s).astype('<u2'); u,inv=np.unique(q,axis=0,return_inverse=True); f=inv.reshape(-1)[F].astype('<u2' if len(u)<65536 else '<u4'); o=len(bl); bl+=u.tobytes(); bl+=b'\0'*(-len(bl)%4); o2=len(bl); bl+=f.tobytes(); bl+=b'\0'*(-len(bl)%4); return [o,len(u),o2,f.size,[round(float(a),4) for a in lo],float(s)]
    if p.get('swap'): (sh_,sc_),lo_,hi_=p['swap']; put_a=[put(*lo_),sc_,put(*hi_),sh_]
    else: put_a=None
    meta.append(dict(x=put_a,n=p['name'],c=p['color'],f=f_of[p['color']],g=p['group'],t=p['note'],i=[[round(float(v),4) for v in d] for d in p['inst']],a=put(p['AV'],p['AF']),b=put(p['V'],p['F']),s=[round(float(v),1) for v in p['V'].max(0)],w=round(p['g'],1),h=big(p)))
json.dump(dict(parts=meta,plates=[dict(n=s['n'],c=s['col'],k=s['kind'],x=s['sw'],z=s['noz'],f=s['file'],s=[round(v) for v in s['size']],g=round(s['g']),i=[[a,b,round(c,2),round(d,2)] for a,b,c,d in s['items']]) for s in pl],fil={k:[v[0],v[1]] for k,v in FIL.items()}),open('view/kit.json','w'),separators=(',',':')); open('view/kit.bin','wb').write(bl); print('view',len(bl)//1024,'KB'); pickle.dump((P,pl,FIL,f_of),open('exp.pkl','wb'))
