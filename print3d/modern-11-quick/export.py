from labels import L as LB,FN
"""plates, STL and 3MF files, viewer data"""
import pickle,os,zipfile,json,struct,shutil,math; import numpy as np
P=pickle.load(open('parts.pkl','rb')); OUT='kit_out/La-Mare-Modern-11-szybka-1-16'; shutil.rmtree('kit_out',ignore_errors=True)
FIL={'antracyt':('Czarny','202124',('darkgrey','navy')),'black':('Czarny','202124',('black','navyblack')),'white':('Bialy','f4f4f2',('white',)),'deck':('Jasny-szary','c5c7c4',('deck',)),'lightgrey':('Jasny-szary','c3c7ca',('silver','lightgrey','grey')),'wood':('Jasne-drewno','c9a878',('wood','floor','gold')),'beige':('Bezowy','b7aea2',('beige',))}
f_of={c:k for k,v in FIL.items() for c in v[2]}
def big(p): return True
KEY=lambda p: str((p.get('swap') or [None])[0])+(p['name'] if p['name']=='Dach' else '')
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
    for kind,noz,bw,gap,sel in (('large','0.6 mm',720,12,True),('fine','0.6 mm',386,5,False)):
      for sw in sorted({KEY(p) for p in P}):
        L=[(i,float(p['V'][:,0].max()),float(p['V'][:,1].max())) for i,p in enumerate(P) if 'abliczk' not in p['name'] and f_of[p['color']]==k and big(p)==sel and KEY(p)==sw for _ in p['inst']]
        B=bw
        if L: pack(L,B,B,gap,kind,noz,k)
# two printers: the big one takes the roof with the floats and the hull, the 300 x 300 one everything else
ix={p['name']:i for i,p in enumerate(P)}
def rows(kind,col,name,*R,gap=12):
    y=0; W=0; it=[]
    for r in R:
        x=0; h=0
        for n in r: a,b=P[ix[n]]['V'][:,:2].max(0); it.append((ix[n],0,float(x),float(y))); x+=a+gap; h=max(h,b)
        W=max(W,x-gap); y+=h+gap
    pl.append(dict(col=col,noz='0.8 mm' if kind=='large' else '0.5 mm',kind=kind,name=name,size=(float(W),float(y-gap)),items=it))
pl.clear()
rows('large','antracyt','01_duza-drukarka_dach-i-plywaki_czarny',['Dach'],['Plywak'],['Plywak'])
rows('large','white','02_duza-drukarka_lodz_bialy-szary-bialy',['Lodz'])
D_=lambda n:['Reling_'+n+'_lewy','Reling_'+n+'_prawy']
rows('mala','antracyt','03_mala-drukarka_relingi-tarasu_czarny',['Reling_tarasu_dziob'],['Reling_tarasu_rufa'],['Reling_tarasu_lewy'],['Reling_tarasu_prawy'],gap=10)
rows('mala','antracyt','04_mala-drukarka_relingi-pokladu-i-schodow_podstawka_czarny',['Podstawka'],D_('dziob_przod')+['Reling_podestu'],D_('dziob_bok')+['Reling_rufa_lewy'],['Reling_schodow','Reling_rufa_prawy'])
rows('mala','antracyt','05_mala-drukarka_front-silniki-podstawka_czarny',['Front_z_drzwiami'],['Podstawka'],['Silnik_prawy','Silnik_lewy'])
rows('mala','white','06_mala-drukarka_tabliczka_bialy',['Tabliczka'],['Nozka_tabliczki','Nozka_tabliczki'])
assert sorted(i for s in pl for i,*_ in s['items'])==sorted(i for i,p in enumerate(P) for _ in p['inst'])
for s in pl: assert max(s['size'])+10<=(300 if s['kind']=='mala' else 1040) and s['size'][1]+10<=650
def stl(path,V,F):
    t=V[F].astype('<f4'); n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12); r=np.zeros(len(F),dtype=[('n','<f4',3),('v','<f4',(3,3)),('a','<u2')]); r['n']=n; r['v']=t; open(path,'wb').write(b'La Mare Modern 11 1:16'.ljust(80,b' ')+struct.pack('<I',len(F))+r.tobytes())
WALLS=(18.9,180,dict(extruder=0,fill_density='5%',fill_pattern='honeycomb',layer_height=.3))      # honeycomb from the deck up, read by PrusaSlicer
LIGHT=(0,180,dict(extruder=0,fill_density='12%',fill_pattern='lightning',layer_height=.3))          # floats and small parts
RANGE={'Lodz':WALLS}|{n:LIGHT for n in ('Plywak','Front_z_drzwiami','Podstawka','Silnik_prawy','Silnik_lewy')}      # roof and name plate: gyroid 7% from the settings
CC={2:((1.2,'C5C7C4'),(19.2,'F4F4F2'))}          # first layer (its top) printed with the new spool
def mf(path,plate,title):
    ids={}; res=[]; bld=[]
    for nr,(i,r,x,y) in enumerate(plate['items']):
        p=P[i]
        ids.pop(i,None)                        # every piece its own object, so the range settings reach all of them
        if i not in ids:
            ids[i]=nr+2; res.append(f'<object id="{ids[i]}" type="model" name="{p["name"]}" pid="1" pindex="0"><mesh><vertices>'+''.join('<vertex x="%.6f" y="%.6f" z="%.6f"/>'%tuple(v) for v in p['V'])+'</vertices><triangles>'+''.join('<triangle v1="%d" v2="%d" v3="%d"/>'%tuple(f) for f in p['F'])+'</triangles></mesh></object>')
        w,h=p['V'][:,0].max(),p['V'][:,1].max(); m=f'1 0 0 0 1 0 0 0 1 {x:.3f} {y:.3f} 0' if not r else f'0 1 0 -1 0 0 0 0 1 {x+h:.3f} {y:.3f} 0'; bld.append(f'<item objectid="{ids[i]}" transform="{m}"/>')
    c=FIL[plate['col']]; x='<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">'+title+f'</metadata><resources><basematerials id="1"><base name="{c[0]}" displaycolor="#{c[1].upper()}FF"/></basematerials>'+''.join(res)+'</resources><build>'+''.join(bld)+'</build></model>'
    with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        z.writestr('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')
        z.writestr('_rels/.rels','<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')
        z.writestr('3D/3dmodel.model',x)
        g=[(nr+1,RANGE[P[i]['name']]) for nr,(i,*_) in enumerate(plate['items']) if P[i]['name'] in RANGE]
        if g: z.writestr('Metadata/Prusa_Slicer_layer_config_ranges.xml','<?xml version="1.0" encoding="utf-8"?>\n<objects>\n'+''.join(f' <object id="{n}">\n  <range min_z="{q[0]}" max_z="{q[1]}">\n'+''.join(f'   <option opt_key="{k}">{v}</option>\n' for k,v in q[2].items())+'  </range>\n </object>\n' for n,q in g)+'</objects>\n')
        if plate['n'] in CC: z.writestr('Metadata/Prusa_Slicer_custom_gcode_per_print_z.xml','<?xml version="1.0" encoding="utf-8"?>\n<custom_gcodes_per_print_z>\n'+''.join(f'<code print_z="{h}" type="0" extruder="1" color="#{c_}" extra="" gcode="M600"/>\n' for h,c_ in CC[plate['n']])+'<mode value="SingleExtruder"/>\n</custom_gcodes_per_print_z>\n')
def area(V,F): t=V[F]; return np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1).sum()/2
for p in P: sh=min(p['vol'],area(p['V'],p['F'])*1.2); p['g']=1.24e-3*(sh+.10*(p['vol']-sh))
os.makedirs(OUT+'/plyty-3mf'); os.makedirs(OUT+'/czesci-stl')
for i,p in enumerate(P):
    q=len(p['inst']); d=f"{OUT}/czesci-stl/{FIL[f_of[p['color']]][0].replace(' ','-').lower()}"; os.makedirs(d,exist_ok=True); p['file']=f"{p['name']}"+(f'_x{q}' if q>1 else '')+'.stl'; stl(f"{d}/{p['file']}",p['V'],p['F'])
ini=open('../simf/base.ini').read()
import re
for nm,bed,hh,nz_,wd in (('duza-drukarka-dysza-0.8','0x0,1040x0,1040x650,0x650',500,.8,.8),('mala-drukarka-dysza-0.5','0x0,300x0,300x300,0x300',300,.5,.55)):
    t=ini.replace('bed_shape = 0x0,1000x0,1000x1000,0x1000','bed_shape = '+bed).replace('max_print_height = 1000',f'max_print_height = {hh}').replace('nozzle_diameter = 0.6',f'nozzle_diameter = {nz_}'); t,q=re.subn(r'(\w*extrusion_width) = 0\.6',rf'\1 = {wd}',t); assert q==7; open(f'{OUT}/ustawienia-{nm}.ini','w').write(t)
for n,s in enumerate(pl):
    s['n']=n+1; sw=P[s['items'][0][0]].get('swap'); s['sw']=sw[0] if sw else None; s['file']=s['name']+'.3mf'; s['g']=sum(P[i]['g'] for i,*_ in s['items']); mf(f"{OUT}/plyty-3mf/{s['file']}",s,f"Modern 11 1:16, plyta {n+1}")
    print(s['file'],[round(v) for v in s['size']],len(s['items']),'parts',round(s['g']),'g',max(round(float(P[i]['V'][:,2].max())) for i,*_ in s['items']),'mm high')
print('total g',round(sum(s['g'] for s in pl)),'parts',len(P),'pieces',sum(len(p['inst']) for p in P))
# viewer data
os.makedirs('view',exist_ok=True); bl=b''; meta=[]
M=np.array([[1,0,0],[0,0,1],[0,-1,0]])
for i,p in enumerate(P):
    def put(V,F): 
        global bl
        lo=V.min(0); s=max(np.ptp(V,axis=0).max(),1e-6)/65535; q=np.round((V-lo)/s).astype('<u2'); u,inv=np.unique(q,axis=0,return_inverse=True); f=inv.reshape(-1)[F].astype('<u2' if len(u)<65536 else '<u4'); o=len(bl); bl+=u.tobytes(); bl+=b'\0'*(-len(bl)%4); o2=len(bl); bl+=f.tobytes(); bl+=b'\0'*(-len(bl)%4); return [o,len(u),o2,f.size,[round(float(a),4) for a in lo],float(s)]
    if p.get('swap'): (sh_,sc_),lo_,hi_=p['swap']; put_a=[put(*lo_),sc_,put(*hi_),sh_]+([p['paint'][0],put(*p['paint'][1])] if p.get('paint') else [])
    else: put_a=None
    meta.append(dict(l=LB[p['name']],x=put_a,n=p['name'],c=p['color'],f=f_of[p['color']],g=p['group'],t=p['note'],i=[[round(float(v),4) for v in d] for d in p['inst']],a=put(p['AV'],p['AF']),b=put(p['V'],p['F']),s=[round(float(v),1) for v in p['V'].max(0)],w=round(p['g'],1),h=big(p)))
CZ=json.load(open('../simf/czasy.json')) if os.path.exists('../simf/czasy.json') else {}          # grams of the sliced plates
for s in pl: s['g']=CZ.get('%02d'%s['n'],[0,s['g']])[1]
json.dump(dict(parts=meta,plates=[dict(n=s['n'],c=s['col'],k=s['kind'],x=s['sw'],z=s['noz'],f=s['file'],s=[round(v) for v in s['size']],g=round(s['g']),i=[[a,b,round(c,2),round(d,2)] for a,b,c,d in s['items']]) for s in pl],fil={k:[v[0],v[1],FN[k]] for k,v in FIL.items() if k in FN}),open('view/kit.json','w'),separators=(',',':')); open('view/kit.bin','wb').write(bl); print('view',len(bl)//1024,'KB'); pickle.dump((P,pl,FIL,f_of),open('exp.pkl','wb'))
