from lib import *
ZF=1.07; TI=3.0; ZB=ZF-TI/U; ZR=3.36                       # floor level, insert thickness (mm), recess floor, underside of the roof
C=.2                                                       # clearance a side
DW=4.0; DH=4.3                                             # dowel and its hole
def rect(x0,x1,y0,y1): return sbox(x0*U,y0*U,x1*U,y1*U)
belki=sel('Belki_1'); strip=sel('Belki_2')
# ------------------------------------------------ hull platform
g=section(belki,2,1.0*U,False).union(section(strip,2,1.0*U,False)).buffer(.15,join_style=2).buffer(-.15,join_style=2)
big=max(polys(g),key=lambda p:Polygon(p.exterior).area); OUT=clean(Polygon(big.exterior)); INN=clean(max((Polygon(i) for i in big.interiors),key=lambda p:p.area))
t=section(strip,2,.82*U,False); TRIM=clean(Polygon(max(polys(t),key=lambda p:Polygon(p.exterior).area).exterior)).union(OUT)
cut=INN.difference(rect(-5.85,5.27,2.60,3).buffer(-C,join_style=2)).buffer(.01)
cut=cut.union(rect(-5.85,5.27,-2.65,2.60).buffer(C,join_style=2))
TRIM=OUT.buffer(.05*U,join_style=2).difference(rect(-8,-7.071,-.95,.90)).union(OUT); FASC=[p for p in polys(section(strip,2,1.0*U,False)) if p.area>50]; fas=unary_union(FASC)
base=ext(TRIM,.77*U,.88*U)+ext(OUT,.87*U,1.11*U)-ext(cut,ZB*U,1.2*U)-ext(fas.buffer(.15,join_style=2),.88*U,1.2*U)
def insert(area,col,name,plank,step,group='Deck and floor',cuts=()):
    b=area.bounds; m=ext(area,ZB*U,ZF*U); gr=[]
    if plank=='y':
        x=b[0]+step
        while x<b[2]-2: gr.append(bmm(x-.4,x+.4,b[1]-1,b[3]+1,ZF*U-.6,ZF*U+1)); x+=step
    else:
        y=b[1]+step; k=0
        while y<b[3]-2: gr.append(bmm(b[0]-1,b[2]+1,y-.3,y+.3,ZF*U-.4,ZF*U+1)); y+=step
        y=b[1]
        while y<b[3]:
            x=b[0]+(k*47%80)+20; k+=1
            while x<b[2]: gr.append(bmm(x-.3,x+.3,y,min(y+step,b[3]+1),ZF*U-.4,ZF*U+1)); x+=80
            y+=step
    return m-U_(gr+list(cuts))
STERN=INN.intersection(rect(-9,-5.85,-3,3)).buffer(-.35,join_style=2); BOW=INN.intersection(rect(5.27,9,-3,3)).buffer(-.35,join_style=2)
FLOOR=rect(-5.60,5.02,-2.40,2.35).buffer(-.5,join_style=2)
deckcuts=[]; floorcuts=[]; basecuts=[]; roofcuts=[]
# ------------------------------------------------ floats: split along a level plane, no supports
ZS=.5
from comps import comps
def solids(i): 
    r=[]
    for q in comps(items[i]):
        f=np.array(q.faces,np.uint32); m=Manifold(m3.Mesh(np.array(q.vertices*U,np.float32),f))
        if m.volume()<0: m=Manifold(m3.Mesh(np.array(q.vertices*U,np.float32),f[:,::-1]))
        if m.status()==m3.Error.NoError and not m.is_empty(): r.append(m)
    return r
fl=[m for m in solids(next(i for i,x in enumerate(items) if 'EXT_Floats' in x['path'])) if m.bounding_box()[4]<0]
DY=3.507; F1=U_(fl); by=F1.bounding_box(); yc=(by[1]+by[4])/2
F2=[m for m in solids(next(i for i,x in enumerate(items) if 'EXT_Floats' in x['path'])) if m.bounding_box()[1]>0]; b2=U_(F2).bounding_box(); DYM=b2[1]-by[1]
hi,lo=F1.split_by_plane((0,0,1),ZS*U); hi=hi.trim_by_plane((0,0,-1),-.77*U)
tail=__import__('check').poly(lo.slice(.43*U)).intersection(sbox(-9*U,-9*U,-6.84*U,9*U)); lo+=ext(tail.buffer(.05),.42*U,ZS*U)^bmm(-9*U,9*U,-9*U,9*U,0,ZS*U)      # the stern recess ends at the joint, else it needs supports
for x in (-4.5,0,4.8):
    lo-=cyl(DH/2,6.5,(x*U,yc,ZS*U-6.5)); hi-=cyl(DH/2,40,(x*U,yc,ZS*U-1)); basecuts+=[cyl(DH/2,6.5,(x*U,yc+k,.77*U-.1)) for k in (0,DYM)]
lo=lo.simplify(.01); hi=hi.simplify(.01)
add('Float_lower',lo,'black','+z','Hull',inst=[(0,0,0),(0,DYM,0)],note='Flat side down. Glue to the upper half with three 28.5 mm pins.')
add('Float_upper',hi,'black','-z','Hull',inst=[(0,0,0),(0,DYM,0)],note='The 3 holes go right through: one long pin joins lower half, upper half and platform.')
# ------------------------------------------------ outer walls, printed lying down with the boards up
T=.25*U; D=5.6; STEP=1.5; FR=[]                              # wall thickness, depth of the window pocket, ledge the frame rests on
def wall(name,amap,a0,a1,wins,cutz=None,skip_g=(),pins=()):
    """local: a along the wall, z up, t from the inner to the outer face"""
    P=sbox(a0*U,ZB*U,a1*U,ZR*U); m=ext(P,0,T); 
    for w in wins:
        x0,x1,z0,z1=(v*U for v in w['o']); m-=bmm(x0+STEP,x1-STEP,z0+(0 if w.get('low') else STEP),z1-STEP,-1,T+1); m-=bmm(x0,x1,z0,z1,T-D,T+1)
    z=ZF+.25
    while z<ZR-.05: m-=bmm(a0*U-1,a1*U+1,z*U-.4,z*U+.4,T-.6,T+1); z+=.25
    if name in 'ns':
        for a,s in ((a0*U,1),(a1*U,-1)): m-=hull([(a-s,z,t) for z in (0,999) for t in (-1,1.3)]+[(a+s*1.3,z,-1) for z in (0,999)]+[(a+s*1.3,z,0) for z in (0,999)])
    if cutz is not None: m-=cutz
    for a in pins: m-=cyl(DH/2,8,(a*U,ZR*U-8,T/2),'y'); roofcuts.append(place(cyl(DW/2+.35,7,(a*U,ZR*U-.5,T/2),'y'),*amap)) 
    m=place(m,*amap); return m
def frame(name,amap,w):
    """black frame with its mullions, and the clear panes that drop into it from behind (room side)"""
    x0,x1,z0,z1=(v*U for v in w['o']); c=C; x0+=c; x1-=c; z0+=c; z1-=c; F=3.6; LIP=1.6; TH=5.0; GL=1.5
    xs=[x0,*[q*U for q in w.get('m',())],x1]; m=bmm(x0,x1,z0,z1,0,TH); n=len(xs)-1; gl=[]
    for i in range(n):
        l=xs[i]+(F if i==0 else F/2); r=xs[i+1]-(F if i==n-1 else F/2); b,tp=z0+F,z1-F
        m-=bmm(l,r,b,tp,-1,TH+1); e=LIP if True else 0
        el=e if i==0 else 1.0; er=e if i==n-1 else 1.0
        m-=bmm(l-el,r+er,b-e,tp+e,-1,GL+.3)                         # rebate on the room side
        if w.get('door'):
            for q in range(8): e3=1.6*(1-(q+1)/8); m-=bmm(l-el*(1-(q+1)/8),r+er*(1-(q+1)/8),b-e3,tp+e3,GL+.2+q*.2,GL+.5+q*.2)
        gl.append((l-el+C,r+er-C,b-e+C,tp+e-C))
        if w.get('door'): hx=r+F/2 if i%2==0 else l-F/2; m+=bmm(hx-.8,hx+.8,(z0+z1)/2-9 if w['door']=='bar' else (z0+z1)/2-1,(z0+z1)/2+9 if w['door']=='bar' else (z0+z1)/2+1,TH-.1,TH+1.2); 
        if w.get('door')=='lever': d=-1 if i%2==0 else 1; m+=bmm(hx-.8,hx+.8,(z0+z1)/2-6,(z0+z1)/2+.8,TH-.1,TH+1.2)
    u,v,nn,o=amap; o2=np.array(o)+np.array(nn)*(T-D+.05)
    add(f'Window_{name}',place(m,u,v,nn,o2),'black',np.array(nn) if not w.get('door') else -np.array(nn),'Windows and doors',note='Glue the clear pane in from the room side first, then the frame into its pocket from outside.')
    for i,(l,r,b,tp) in enumerate(gl): add(f'Glass_{name}'+(f'_{i+1}' if n>1 else ''),place(bmm(l,r,b,tp,0,GL),u,v,nn,o2+np.array(nn)*.1),'clear',-np.array(nn),'Glazing',note='1.5 mm. Clear PETG, or cut from 1.5 mm acrylic with the DXF.')
X,Y,Z=np.eye(3)
mapN=(X,Z,Y,(0,2.35*U,0)); mapS=(X,Z,-Y,(0,-2.40*U,0)); mapE=(Y,Z,-X,(-5.60*U,0,0)); mapW=(Y,Z,X,(5.02*U,0,0))
N=[dict(n='port_1',o=(-4.68,-3.48,2.0,2.44)),dict(n='port_2',o=(-1.13,.08,2.0,2.44)),dict(n='port_3',o=(1.08,1.87,ZF,3.22)),dict(n='port_4',o=(2.61,5.0,ZF,3.22),m=(3.41,4.31))]
S=[dict(n='starboard_1',o=(-4.40,-3.95,ZF,3.17)),dict(n='starboard_2',o=(-3.38,-2.92,ZF,3.17)),dict(n='starboard_3',o=(-1.68,-.09,ZF,3.18),m=(-.885,)),dict(n='starboard_4',o=(1.08,1.87,ZF,3.22)),dict(n='starboard_5',o=(2.61,5.0,ZF,3.22),m=(3.31,4.21))]
E=[dict(n='stern_door_1',o=(-.15,.55,ZF,3.17),door='lever'),dict(n='stern_door_2',o=(1.54,2.24,ZF,3.17),door='lever')]
W=[dict(n='bow_doors',o=(-2.34,2.29,ZF,3.17),m=(-1.12,-.03,1.09),door='bar')]
letters=[]                                                   # LA MARE on the side walls: left off at the client's request
for sgn,ms in ((-1,None),(1,None)):
    p=[(a,b) for a,b in sel('Umeblowanie_4')]; tri=[]
    for a,b in p:
        for q in a[b]:
            if np.sign(q[:,1].mean())==sgn:
                pg=Polygon(q[:,[0,2]]); 
                if pg.area>1e-3: tri.append(pg.buffer(.03))
    letters.append(clean(unary_union(tri).buffer(.22),.02))
wn=wall('n',mapN,-5.85,5.27,N,pins=(-5.2,-2.4,.55,2.24))
ws=wall('s',mapS,-5.85,5.27,S,pins=(-5.1,-2.3,.5,2.24))
c=.15/U
we=wall('e',mapE,-2.40+c,2.35-c,E,cutz=bmm(-3*U,-1.80*U,2.20*U,4*U,-1,T+1),pins=(-1.0,1.05))
ww=wall('w',mapW,-2.40+c,2.35-c,W)
add('Wall_port',wn,'navy','-y','Walls',note='Room side down, boards up.'); add('Wall_starboard',ws,'navy','+y','Walls',note='Room side down, boards up.')
add('Wall_stern',we,'navy','+x','Walls',note='Room side down. The step at the corner is for the roof stairs.'); add('Wall_bow',ww,'navy','-x','Walls',note='Room side down.')
for mp,l in ((mapN,N),(mapS,S),(mapE,E),(mapW,W)):
    for w in l: frame(w['n'],mp,w)
