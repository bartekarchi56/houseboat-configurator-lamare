from kit2 import *
G='Interior'; F0=ZF*U+.05
mN=(X,Z,-Y,(0,2.35*U-.2,0)); mS=(X,Z,Y,(0,-2.40*U+.2,0))                 # a along the wall, b up, t out of the wall
mG=(X,Z,Y,(0,.65*U+.1,0)); mBE=(Y,Z,X,(-2.48*U+.2,0,0)); mCN=(X,Z,-Y,(0,.55*U-.2,0)); mCE=(Y,Z,X,(.01*U+.2,0,0))
def ln_(a0,a1,b0,b1,d,w=.6,dp=.6): return bmm(a0,a1,b0,b1,d-dp,d+5)
def cab(a0,a1,b0,b1,d,cols=0,rows=(),opens=(),plinth=0,edge=1.2):
    """box that lies on its back; fronts are cut with grooves, open shelves are pockets"""
    a0,a1,b0,b1,d=[v*U for v in (a0,a1,b0,b1,d)]; a0+=.15; a1-=.15; b0=max(b0,F0); m=bmm(a0,a1,b0,b1,0,d); g=[]
    for i in range(1,cols): x=a0+(a1-a0)*i/cols; g.append(bmm(x-.3,x+.3,b0+plinth*U,b1+1,d-.6,d+1))
    for r in rows: g.append(bmm(a0-1,a1+1,r*U-.3,r*U+.3,d-.6,d+1))
    for (p0,p1,q0,q1) in opens: g.append(bmm(p0*U,p1*U,q0*U,q1*U,1.2,d+1))
    if plinth: g.append(bmm(a0-1,a1+1,b0-1,b0+plinth*U,d-2.4,d+1))
    return m-U_(g)
def cells(a0,a1,b0,b1,nx,ny,w=1.4):
    a0,a1,b0,b1=[v*U for v in (a0,a1,b0,b1)]; r=[]; cw=(a1-a0-w*(nx+1))/nx; ch=(b1-b0-w*(ny+1))/ny
    return [tuple(v/U for v in (a0+w+i*(cw+w),a0+w+i*(cw+w)+cw,b0+w+j*(ch+w),b0+w+j*(ch+w)+ch)) for i in range(nx) for j in range(ny)]
# ---- kitchen
k=cab(-1.47,.33,ZF,1.95,.585,3,(),(),.10)
k-=U_([bmm(-1.47*U-1,-.87*U,z*U-.3,z*U+.3,.585*U-.6,99) for z in (1.42,1.68)][:0]+[bmm(-.87*U,.33*U+1,1.74*U-.5,1.74*U+.5,.585*U-.8,99),bmm(-1.47*U,-.87*U,1.77*U-.4,1.77*U+.4,.585*U-.6,99)])
k-=bmm(-1.47*U+1.6,-.87*U-1.4,1.19*U,1.755*U,.585*U-1.2,99)
sk=(-.18*U,.24*U,.10*U,.36*U)                                               # sink bowl
sz=1.85*U; k-=hull([(x,y,t) for x in (sk[0]-.3,sk[1]+.3) for y,t in ((sz-.3,sk[2]-.3),(sz-.3,sk[3]+.3),(2*U,sk[2]-.3),(2*U,sk[3]+.3+2*U-sz+.3))])
add('Kitchen_units',place(k,*mN),'white','+y',G,note='Printed on its back.')
ov=bmm(-1.47*U+1.8,-.87*U-1.6,1.19*U+.2,1.755*U-.2,0,1.6); ov-=bmm(-1.41*U,-.93*U,1.25*U,1.58*U,1.1,9); ov+=bmm(-1.40*U,-.94*U,1.66*U,1.66*U+1.0,1.5,2.6)
add('Kitchen_oven',place(ov,X,Z,-Y,(0,(2.35-.585)*U-.2+1.2-.05,0)),'black','+y',G)
wt=bmm(-1.47*U+.15,.33*U-.15,1.95*U+.05,2.01*U,.2,.62*U); wt-=bmm(sk[0],sk[1],0,999,sk[2],sk[3]); zt_=2.01*U
hob=sbox(-1.31*U,.05*U,-1.02*U,.55*U); wt-=place(ext(hob.difference(hob.buffer(-.6)),zt_-.5,zt_+1),X,-Y,Z,(0,0,0)).mirror((0,0,0)) if 0 else U_([bmm(-1.31*U,-1.02*U,zt_-.5,zt_+1,.05*U,.55*U)-bmm(-1.31*U+.6,-1.02*U-.6,zt_-1,zt_+2,.05*U+.6,.55*U-.6)]+[place(cyl(r,2,(0,0,0))-cyl(r-.6,2,(0,0,0)),X,Z,Y,(-1.165*U,zt_-.5,y*U)) for r,y in ((4.6,.17),(4.6,.42))])
wt-=place(cyl(1.15,9,(0,0,-4)),X,Z,Y,(.05*U,zt_,.05*U))
add('Kitchen_worktop',place(wt,*mN),'black','-z',G,note='With hob rings and sink opening.')
sb=bmm(sk[0]+.25,sk[1]-.25,sz,zt_,sk[2]+.25,sk[3]-.25)-bmm(sk[0]+1.45,sk[1]-1.45,sz+1.2,zt_+1,sk[2]+1.45,sk[3]-1.45)
add('Kitchen_sink',place(sb,*mN),'silver','-z',G,note='Drops through the worktop.')
tp=LineString([(0,-1.8),(0,15)]+[(4.5-4.5*math.cos(math.radians(a)),15+4.5*math.sin(math.radians(a))) for a in range(15,181,15)]+[(9,12.5)]).buffer(.8,cap_style=2)
add('Kitchen_tap',place(ext(clean(tp.union(sbox(-1.4,0,1.4,1.2))),-.8,.8),-Y,Z,X,(.05*U,2.30*U-.2,zt_)),'silver','-x',G,note='Tiny part. Print slowly or use 1.6 mm wire.')
add('Kitchen_wall_units',place(cab(-1.47,.33,2.57,3.34,.40,3,(2.60,)),*mN),'white','+y',G)
add('Kitchen_splashback',place(bmm(-1.47*U+.15,.33*U-.15,2.01*U+.1,2.57*U-.1,0,1.2),*mN),'white','+y',G)
add('Fridge_unit',place(cab(-2.07,-1.47,ZF,3.22,.58,1,(2.055,2.475),[(-2.04,-1.50,2.09,2.45)],.0),*mN),'white','+y',G,note='Tall unit with the open niche.')
# ---- hall cabinet and coat shelf
add('Hall_cabinet',place(cab(-4.87,-2.07,ZF,1.51-.001,.39,0,(),cells(-4.87,-2.07,ZF,1.51,8,2)),*mN),'white','+y',G); add('Hall_top',place(bmm(-4.87*U+.15,-2.07*U-.15,1.51*U,1.54*U,.1,.40*U),*mN),'wood','-z',G)
cs_=cab(-4.87,-2.07,2.62,3.22,.38,0,(),cells(-4.87,-2.07,2.87,3.22,8,1)); cs_-=bmm(-4.88*U,-2.06*U,0,2.87*U,1.4,99)
cs_+=U_([bmm(x*U-.8,x*U+.8,2.68*U-.8,2.68*U+.8,1.2,4.6) for x in np.linspace(-4.72,-2.22,9)]); add('Hall_coat_shelf',place(cs_,*mN),'white','+y',G,note='With nine coat hooks.')
# ---- wardrobes
for n,(a,b,c_) in dict(stern=(-5.60,-4.62,2),mid=(-1.57,-.10,3)).items(): add(f'Wardrobe_{n}',place(cab(a,b,ZF,3.22,.385,c_,(),(),.10),*mG),'walnut','-y',G)
# ---- desks
def desk(n,mp,a0,a1,leg,sg):
    s_=cab(a0,a1,1.83+.04/U,3.28,.20,0,(),cells(a0,a1,1.83,2.45,3,2)); 
    s_-=U_([bmm((a0+(a1-a0)*i/3)*U-.3,(a0+(a1-a0)*i/3)*U+.3,2.45*U,999,.2*U-.6,99) for i in (1,2)]+[bmm(-9999,9999,2.45*U-.3,2.45*U+.3,.2*U-.6,99)])
    add(f'Desk_shelf_{n}',place(s_,*mp),'white',-np.array(mp[2]),G)
    tk=.035*U; tp=bmm(a0*U+.15,a1*U-.15,1.83*U-tk,1.83*U,0,.50*U-.2); br=[]
    for i in range(4):
        x=(a0+(a1-a0)*(i+.5)/4)*U; br.append(place(ext(Polygon([(0,1.83*U-tk+.1),(.30*U,1.83*U-tk+.1),(0,1.62*U)]),x-.8,x+.8),Z if 0 else Y*0+np.array((0,0,1.)),Y,X,(0,0,0)))
    tp+=U_(br)+place(Manifold.cylinder(1.83*U-tk-F0+.1,1.7,2.1,quality=32),X,Z,-Y,(0,0,0)).rotate((0,0,0)) if 0 else U_(br)
    lx=(a0+.07)*U if leg==0 else (a1-.07)*U; L=Manifold.cylinder(1.83*U-tk-F0+.05,1.6,2.0,quality=32); L=L.transform(np.array([[1,0,0,lx],[0,0,1,F0],[0,1,0,.43*U]],float))
    add(f'Desk_{n}',place(tp+L,*mp),'wood','+z',G,note='Printed upside down.')
desk('cabin',mBE,-2.40+.2/U,-1.00,1,1); desk('study',mCN,-1.48,-.095,0,-1)
# ---- sofa, shelf, table
sofa=clean(rect(.02,.555,-2.40,.65).union(rect(.02,1.02,-2.40,-1.84)).buffer(-.2,join_style=2)); sf=ext(sofa,F0,1.47*U)
sf-=U_([bmm(.555*U-.8,.555*U,y*U-.3,y*U+.3,0,999) for y in (-1.02,-.19)]+[bmm(.57*U-3,99,y0*U,y0*U+9,1.38*U,1.38*U+.9)-bmm(-99,.555*U-1.0,-999,999,0,999) for y0 in (-1.25,-.42,.45)])
add('Sofa_base',sf,'white','-z',G)
seat=ext(clean(sofa.buffer(-.3,join_style=2)),1.47*U+.05,1.545*U); bk=clean(sofa.buffer(-.3,join_style=2).intersection(rect(0,.105,-2.4,.65).union(rect(0,1.1,-2.4,-2.33)))); seat+=ext(bk,1.47*U+.05,2.07*U)
seat-=U_([bmm(0,.6*U,y*U-.3,y*U+.3,1.545*U-.6,999)-bmm(0,.105*U-.6,-999,999,0,999) for y in (-1.83,-1.02,-.19)]+[bmm(.105*U-.6,.105*U+.05,y*U-.3,y*U+.3,1.5*U,999) for y in (-1.33,-.345)])
add('Sofa_cushions',seat,'green','-z',G)
add('Sofa_shelf',place(cab(-2.395,.65,2.66,3.31,.40,0,(),cells(-2.395,.65,2.66,3.31,6,2)),*mCE),'white','-x',G)
tb=ext(rect(.64,1.66,-1.70,.22).buffer(-1).buffer(1),1.80*U-2.4,1.80*U); lg=[]
for y in (-1.33,-.15): tb-=bmm(.80*U-.25,1.50*U+.25,y*U-1.25,y*U+1.25,0,1.80*U-1.4)
add('Dining_table_top',tb,'wood','+z',G,note='Printed upside down, slots for the legs up.')
hl=1.80*U-1.45-F0; lf=Polygon([(.80*U,hl),(1.50*U,hl),(1.44*U,0),(.86*U,0)]); lf=lf.difference(lf.buffer(-2.2,join_style=2)); add('Dining_table_leg',place(ext(lf,-1,1),X,Z,Y,(0,-1.33*U,F0)),'black','-y',G,inst=[(0,0,0),(0,1.18*U,0)])
# ---- fold-down tables by both side walls
f1=cab(1.92,2.61,ZF,1.77,.35,0,(),[(1.945,2.49,1.13,1.74)]+cells(2.505,2.61,ZF,1.77,1,4,1.2)[:0])
f1=cab(1.92,2.60,ZF,1.77,.35,0,(),[]); f1-=U_([bmm(2.51*U-.3,2.51*U+.3,0,999,.35*U-.6,99),bmm(1.92*U,2.51*U,1.40*U-.3,1.40*U+.3,.35*U-.6,99),bmm(2.545*U-.5,2.545*U+.5,1.42*U,1.58*U,.35*U-.8,99)])
f1+=bmm(1.92*U+.15,2.60*U-.15,1.76*U,3.30*U,0,1.4)
S1=f1+bmm(1.93*U,2.51*U,1.81*U,3.24*U,1.3,3.2); S1+=bmm(2.19*U,2.49*U,2.42*U,3.09*U,3.1,.155*U)-U_([bmm(2.19*U+1.2,2.49*U-1.2,a*U,b*U,4.2,99) for a,b in ((2.45,2.64),(2.67,2.85),(2.88,3.06))])
add('Fold_table_starboard_up',place(S1,*mS),'white','-y',G,note='Table folded up against the wall.'); add('Fold_table_port_unit',place(f1,*mN),'white','+y',G)
ft=ext(rect(1.90,2.49,.55,1.985).buffer(-1.2).buffer(1.2),1.77*U+.05,1.77*U+2.05); lg=bmm(2.17*U,2.45*U,.575*U,.70*U,F0,1.77*U); lg-=U_([bmm(2.17*U+1.2,2.45*U-1.2,.575*U+1.2,99,a*U,b*U) for a,b in ((1.10,1.31),(1.335,1.54),(1.565,1.74))])
add('Fold_table_port_top',ft,'wood','-z',G,note='Glue on the unit and on the small shelf leg.'); add('Fold_table_port_leg',lg,'white','-y',G)
# ---- chair and lectern
def chair():
    sd=LineString([(0,14.2),(1.4,8),(3.2,2.6),(6.5,.9),(13,1.2),(20,0.6),(24,1.4)]); c=np.array(sd.coords)
    from scipy.interpolate import splprep,splev
    t_,_=splprep(c.T,s=.05); q=np.array(splev(np.linspace(0,1,40),t_)).T; p=LineString(q).buffer(.8,cap_style=1)
    s_=place(ext(p,-11.6,11.6),X,Z,Y,(0,0,0)); up_=place(ext(affinity.scale(Point(0,0).buffer(1,32),14.5,11.6).union(sbox(0,-10.4,24,10.4)).buffer(-2).buffer(2),0,30),X,Y,Z,(14,0,-5)); 
    out=ext(clean(sbox(0,-11.6,24.5,11.6).buffer(-4).buffer(4)),-5,20); bkc=place(ext(clean(sbox(-11.6,-4,11.6,15).buffer(-4.5).buffer(4.5)),-9,30),Y,Z,X,(0,0,0)); return (s_^out)^bkc
cs2=chair().translate((3.73*U,-1.73*U,1.79*U+.26)); add('Chair_seat',cs2,'white','+y',G,note='Printed on its side.')
cx,cyy=3.945*U,-1.73*U; hz=1.79*U+.05
pl=ext(sbox(-6,-6,6,6).buffer(-1.5).buffer(1.5),hz-1.4,hz).translate((cx,cyy,0)); L=[pl]
for a in (-1,1):
    for b in (-1,1): L.append(hull([(cx+a*4.6+i,cyy+b*4.6+j,hz-1.2) for i in (-1.1,1.1) for j in (-1.1,1.1)]+[(cx+a*9.6+i,cyy+b*9.6+j,F0) for i in (-.8,.8) for j in (-.8,.8)]))
add('Chair_legs',U_(L),'wood','+z',G,note='Printed upside down.')
lx,ly0,ly1=4.40*U,-1.93*U,-1.49*U; fr=[sbox(ly0+1,F0,ly0+4.4,1.96*U),sbox(ly1-4.4,F0,ly1-1,1.96*U),sbox(ly0,F0,ly1,F0+1.8),sbox(ly0+1,1.90*U-2,ly1-1,1.90*U)]
add('Lectern_stand',place(ext(clean(unary_union(fr)),-1.7,1.7),Y,Z,X,(lx,0,0)),'silver','-x',G)
hp=place(ext(Polygon([(4.24*U,1.90*U+.05),(4.61*U,1.90*U+.05),(4.61*U,2.215*U),(4.60*U,2.23*U),(4.24*U,2.09*U)]),ly0,ly1),X,Z,-Y,(0,ly0+ly1,0)); hp-=U_([bmm(lx-2,lx+2,ly0+.8,ly0+4.6,0,1.96*U+.4),bmm(lx-2,lx+2,ly1-4.6,ly1-.8,0,1.96*U+.4)]); add('Lectern_top',hp,'wood','-z',G)
# ---- bathrooms
def toilet():
    el=lambda x0,x1,w,z:[(x,y,z) for x,y in affinity.translate(affinity.scale(Point(0,0).buffer(1,10),(x1-x0)/2,w/2),(x0+x1)/2,0).exterior.coords]
    bk=[(0,-8,0),(0,8,0)]
    m=hull([(0,-7,0),(0,7,0),(0,-10.5,20),(0,10.5,20),(8,-7,0),(8,7,0),(8,-10.5,20),(8,10.5,20)]+el(6,22,13,0)+el(8,32.5,22,20)+el(8,33,22.6,23)+[(0,-10.5,23),(0,10.5,23)])
    lid=hull(el(9,33,22.6,23.6)+el(9,32.4,21.8,26)+[(5,-9,23.6),(5,9,23.6),(5,-8.4,26),(5,8.4,26)]); seam=hull(el(9,32.4,21.8,22.9)+el(9,32.4,21.8,23.7)+[(5,-8.4,22.9),(5,8.4,22.9),(5,-8.4,23.7),(5,8.4,23.7)])
    return m+lid+seam+bmm(0,4.5,-10.5,10.5,0,27.5)
T0=toilet(); a=T0.transform(mat((-X,-Y,Z),(-2.58*U-BT-.1,-2.01*U,F0))); b_=T0.transform(mat((Y,-X,Z),(-2.80*U,-.94*U+BT+.1,F0)))
add('Toilet_1',a,'white','-z',G); add('Toilet_2',b_,'white','-z',G)
def basin():                                                             # x out of the wall, y along
    o=sbox(0,-15.5,19,15.5).buffer(-2).buffer(2); i=sbox(4.6,-13.6,17.2,13.6).buffer(-2).buffer(2); m=ext(o,0,8.4)-ext(i,2.4,9)-cyl(1.15,9,(2.4,0,5)); 
    for s_ in (-1,1): m-=bmm(1.0,17.4,s_*12.6-1.15,s_*12.6+1.15,-1,1.4)
    return m
bz=1.94*U; H_=bz+1.35-F0; fr=sbox(0,0,15.6,H_).difference(sbox(1.8,1.8,13.8,H_-1.8)).union(sbox(0,18.6,15.6,20.4)); fs=ext(fr.difference(sbox(1.8,-1,13.8,3)),-1,1)
sh_=bmm(1.2,16.8,-13.4,13.4,0,1.6)-U_([bmm(0,99,s_*12.6-1.15,s_*12.6+99*s_ if s_>0 else s_*12.6+1.15,-1,9) if s_>0 else bmm(0,99,-99,-12.6+1.15,-1,9) for s_ in (-1,1)])
bt=LineString([(0,-3.2),(0,11),(1.2,12.4),(8.0,12.4),(8.0,11.0)]).buffer(.8,cap_style=2,join_style=2).union(sbox(-1.3,0,1.3,1))
WB=[('1',(-X,-Y,Z),(-2.58*U-BT-.1,-1.50*U)),('2',(Y,-X,Z),(-3.39*U,-.94*U+BT+.1))]
for n,ax,(px,py) in WB:
    M=lambda m,z:m.transform(mat(ax,(px,py,z)))
    add(f'Washbasin_{n}',M(basin(),bz),'white','-z',G); 
    for s_ in (-1,1): add(f'Washbasin_{n}_stand_{"a" if s_<0 else "b"}',M(place(fs,X,Z,Y,(1.2,s_*12.6,0)),F0),'black',np.array(ax[1])*-1.,G)
    add(f'Washbasin_{n}_shelf',M(sh_,F0+20.45),'black','-z',G); add(f'Washbasin_{n}_tap',M(place(ext(clean(bt),-.8,.8),X,Z,Y,(2.4,0,8.4)),bz),'black',np.array(ax[1])*-1.,G,note='Tiny part. Print slowly or bend from 1.6 mm wire.')
tw=[sbox(.15*U-0,2.0*U,.15*U+1.8,2.82*U),sbox(.65*U-1.8,2.0*U,.65*U,2.82*U)]+[sbox(.15*U,z*U-.9,.65*U,z*U+.9) for z in (2.03,2.21,2.35,2.49,2.635,2.77)]
add('Towel_radiator',place(ext(clean(unary_union(tw)),0,2.0),Y,Z,-X,(-2.58*U-BT-.1,0,0)),'black','+x',G)
# ---- heating, air conditioning, lamps
r_=bmm(.57*U,.83*U,1.22*U,2.02*U,0,.085*U)-U_([bmm(x*U-.35,x*U+.35,1.25*U,1.99*U,.085*U-1.2,99) for x in np.linspace(.60,.80,6)]); add('Radiator',place(r_,*mN),'white','+y',G)
ac=place(ext(clean(Polygon([(0,2.97*U),(.17*U,2.97*U),(.20*U,3.02*U),(.20*U,3.20*U),(.16*U,3.24*U),(0,3.24*U)])),.33*U,1.085*U),Z*0+np.array((0,0,1.)),Y,X,(0,0,0)); ac-=bmm(.36*U,1.055*U,3.035*U-.4,3.035*U+.4,.2*U-.8,99); add('Air_conditioner_indoor',place(ac,*mN),'white','+y',G)
lz=ZR*U; g=[sbox(3.46*U,lz-1.8,4.18*U,lz+.8)]; cone=[]
for x in (3.56,3.82,4.08): g.append(sbox(x*U-.8,2.80*U-3,x*U+.8,lz))
add('Lamp_bar',place(ext(clean(unary_union(g)),-1,1),X,Z,Y,(0,0,0)),'black','-y',G,note='Glue into the groove under the roof.'); roofcuts.append(bmm(3.46*U-.3,4.18*U+.3,-1.3,1.3,lz-1,lz+1.1))
c1=Manifold.cylinder(.25*U,4.1,2.4,quality=40)-Manifold.cylinder(6,2.9,2.3,quality=32).translate((0,0,-1))-bmm(-.98,.98,-1.18,1.18,.25*U-4.2,99); add('Lamp_shade',c1.translate((3.56*U,0,2.57*U-.4)),'gold','-z',G,inst=[(0,0,0),(.26*U,0,0),(.52*U,0,0)])
# ------------------------------------------------ outside equipment
GE='Outside equipment'
w,h,d=.52*U,.45*U,.36*U; a_=bmm(-.64*U/2,.64*U/2,0,h,0,d); fan=cyl(10.8,3,(-5,h/2+.3,d-.8))-cyl(1.8,9,(-5,h/2+.3,d-2)); bars=U_([bmm(-17,8,h/2+.3+y-.6,h/2+.3+y+.6,d-1.5,d+1) for y in (-8.1,-5.4,-2.7,0,2.7,5.4,8.1)]); a_=a_-(fan-bars)-bmm(8.6,9.2,1.5,h-1.5,d-.6,d+1)-U_([bmm(11,18,z-.4,z+.4,d-.6,d+1) for z in (8,10,12,14,16)])
add('Air_conditioner_outdoor',place(a_,Y,Z,-X,(-5.85*U-.3,-2.01*U,F0)),'white','+x',GE)
con=U_(solids(next(i for i,x in enumerate(items) if 'MAT_Console' in x['mats'][0]))); cb=con.bounding_box(); body=con.trim_by_plane((0,0,1),cb[2]+.0)
body+=bmm(cb[0]+.6,cb[3]-.0,cb[1]+1,cb[4]-1,cb[2],cb[2]+3) if 0 else Manifold(); hy=1.935*U; hx=6.77*U
body-=cyl(1.65,7,(hx-2,hy,1.79*U),'x'); body-=bmm(6.90*U-1.0,6.90*U+1.0,1.935*U-3.2,1.935*U+3.2,2.07*U-4,999)
add('Console_body',body,'silver','-z',GE); 
sc=[sbox(1.82*U,2.13*U,2.05*U,2.29*U),sbox(1.935*U-3,2.07*U-3.8,1.935*U+3,2.2*U)]; sm=place(ext(clean(unary_union(sc)),-.9,.9),Y,Z,X,(6.90*U,0,0)); sm-=bmm(0,6.90*U-.5,1.835*U,2.035*U,2.145*U,2.275*U); add('Console_screen',sm,'black','+x',GE)
wh=cyl(12.4,2.2,(0,0,0),seg=64)-cyl(10.2,9,(0,0,-1),seg=64)+cyl(2.6,2.2,(0,0,0))+U_([bmm(0,11.4,-.9,.9,0,2.0).rotate((0,0,q)) for q in (90,210,330)])+cyl(1.5,2.2+6,(0,0,0)); add('Console_wheel',wh.transform(mat((Y,Z,X),(hx-3.3,hy,1.79*U))),'black','-x',GE)
th=[sbox(0,0,2.4,8),sbox(0,6.6,6.2,9)]; add('Console_throttle',place(ext(clean(unary_union([sbox(0,0,9,3),Polygon([(4,2.5),(6.2,2.5),(8.4,9),(6.2,9)])])),-1.1,1.1),Y*-1,Z,X,(6.89*U,1.73*U-.2,1.93*U)),'black','-x',GE,note='Glue to the side of the console.')
# ------------------------------------------------ outboards (two the same)
i_=lambda k:next(i for i,x in enumerate(items) if k in x['path']); YE=-.342*U; DE=.70*U
def one(k): return U_([m for m in solids(i_(k)) if (lambda b:b[1]+b[4]<0)(m.bounding_box())])
cowl=one('CowlingModel_IFC_5'); pan=one('CowlingModel_IFC_4'); band=one('CowlingModel_IFC_3'); xo=-7.50*U
cb=cowl.bounding_box(); pb=pan.bounding_box(); zc=pb[5]-.6
pin=lambda z0,z1:cyl(DH/2,z1-z0,(xo,YE,z0))
band2=ext(clean(Polygon(max(polys(section(sel('CowlingModel_IFC_3'),2,1.18*U)),key=lambda p:-p.centroid.y).exterior)),zc,zc+1.4)-pin(0,999)
cowl2=cowl.trim_by_plane((0,0,1),cb[2]+.6).simplify(.01); cowl2=cowl2.translate((0,0,zc+1.45-cowl2.bounding_box()[2]))
cc=cowl2.bounding_box(); cowl2-=U_([bmm(cc[0]-1,cc[0]+1.0,YE-6,YE+6,cc[2]+4.2+q*1.7,cc[2]+4.2+q*1.7+.7) for q in range(5)]); cowl2-=pin(0,cc[2]+4)
pan2=pan.trim_by_plane((0,0,-1),-zc).simplify(.01)-pin(pb[2]+3.2,999); peg_=cyl(2,4.2,(xo,YE,1.0*U-1.05)); pan2-=cyl(2.2,3.5,(xo,YE,1.0*U-.3))
EI=[(0,0,0),(0,DE,0)]
add('Outboard_cowl',cowl2,'silver','-z','Outboards',inst=EI); add('Outboard_band',band2,'orange','-z','Outboards',inst=EI); add('Outboard_pan',pan2,'grey','+z','Outboards',inst=EI,note='Printed with the wide side down.')
def eng(p): return p[:,1]<0
lm=[(p,t[(p[t][:,:,1].mean(1)<0)]) for p,t in sel('GearcaseModel_IFC_1|MidsectionModel_IFC_2|BracketModel_IFC_2|BracketModel_IFC_4|GearcaseModel_IFC_4')]
clipx=sbox(-9*U,-2*U,-7.075*U,pb[2]-.05)
for s_,nm_ in ((1,'left'),(-1,'right')):
    L=layered(lm,1,YE+s_*.02,YE+s_*.145*U,.2,1.3,clip=clipx.union(sbox(-7.3*U,.80*U,-7.075*U,1.02*U)) if 0 else clipx)
    L+=place(ext(sbox(-7.40*U,.80*U,-7.078*U,.985*U),0,7.0),X,Z,Y*s_,(0,YE,0))                         # solid clamp behind the transom
    h2=bmm(-9999,9999,min(YE,YE+s_*50),max(YE,YE+s_*50),-99,999); L+=(peg_^h2)
    L-=cyl(DH/2,9,(-7.078*U-8.5,YE,.90*U),'x'); L-=cyl(1.65,8,(-7.55*U-1,YE,.115*U),'x')
    add(f'Outboard_leg_{nm_}',L.simplify(.01),'black',np.array((0,-s_,0)),'Outboards',inst=EI,note='Two halves, glue on the flat side.')
for k in (0,DE): basecuts.append(cyl(DH/2,8.5,(-7.09*U,YE+k,.90*U),'x'))
bl=[]
for q in range(3):
    a=affinity.scale(Point(0,0).buffer(1,24),2.9,1.0); blade=hull([(x,y,z) for x,y,z in [(2.0,-1.9,0),(2.0,-.6,0),(2.0,1.9,3.6),(2.0,.6,3.6),(5.8,-3.0,0),(5.8,-1.7,0),(5.8,3.0,3.6),(5.8,1.7,3.6),(8.4,-1.6,.6),(8.4,-.4,.6),(8.4,1.6,3.0),(8.4,.4,3.0)]]); bl.append(blade.rotate((0,0,120*q)))
pr_=U_(bl)+Manifold.cylinder(4.6,2.9,2.5,quality=40)+cyl(1.4,4.6+5.5,(0,0,0),seg=32); add('Propeller',pr_.transform(mat((Y,Z,X),(-7.55*U-4.65,YE,.115*U))),'silver','-x','Outboards',inst=EI)
# ------------------------------------------------ finish the big parts
C_=U_(basecuts+ph); base-=C_
cap=U_(ph+deckcuts)
bow=insert(BOW,'deck','Deck_bow','y',.15*U,cuts=[cap]); stern=insert(STERN,'deck','Deck_stern','y',.15*U,cuts=[cap])
base-=U_(deckcuts); fa=[ext(p.buffer(-.02),.88*U+.1,1.11*U) for p in FASC]
add('Platform',base,'darkgrey','-z','Hull',note='Change the filament to a wood colour for the first 6.9 mm if you want the timber band.')
add('Deck_bow',bow,'deck','-z','Deck and floor'); add('Deck_stern',stern,'deck','-z','Deck and floor')
for f_,n in zip(sorted(fa,key=lambda m:-m.bounding_box()[0]),('bow','stern')): add(f'Fascia_{n}',f_-cap,'deck','-z','Deck and floor',note='Stands on edge, use a brim.')
for i,r in enumerate(rooms): add(f'Floor_{i+1}',insert(r,'floor','','x',.11*U),'floor','-z','Deck and floor')
rc=U_(roofcuts); roof-=rc; roof-=U_(railcuts); mem-=U_(railcuts)
add('Roof',roof,'darkgrey','-z','Roof',note='Ceiling side down. Sits on ten pins, lifts off.'); add('Roof_cover',mem,'lightgrey','-z','Roof')
for n_,h_,c_ in (('Wall_port',1.0,'white'),('Wall_starboard',1.0,'white'),('Wall_stern',1.0,'white'),('Wall_bow',1.0,'white'),('Platform',6.8,'wood')): part(n_)['swap']=(h_,c_)
for n_ in ('port','starboard','stern','bow'): part('Wall_'+n_)['note']='Room side down. Print the first 1 mm in white, then change to navy: the rooms are white and the boards navy.'
part('Platform')['note']='Print the first 6.8 mm in light wood for the timber band, then change to dark grey. Or print it all in dark grey.'
def pinm(L,r=2.0): 
    c_=cyl(r,L,(0,0,0),'x',40).trim_by_plane((0,0,1),-r*.8); return c_
add('Pin_4x28',pinm(28.5).translate((-4.5*U-14,yc,.5*U)),'black','-z','Hull',inst=[(0,0,0)]*6,note='4 mm. A 4 mm steel or wood rod does the same job.'); add('Pin_4x13',pinm(13.5),'black','-z','Hull',inst=[(0,0,0)]*16,note='Ten for wall tops to roof, two for the engine brackets, two for the engine covers, two spare. Glue on one side only.')
# ------------------------------------------------ display stand and name plate
ST=[]; ZL=-17.0
allf=F1+F1.translate((0,DYM,0))
sec=unary_union([Polygon() ]+[__import__('check').poly(allf.transform(np.array([[0,1,0,0],[0,0,1,0],[1,0,0,0]],float)).slice(4.0*U+d)) for d in (-5,-2.5,0,2.5,5)])
y0_,y1_=-2.43*U,2.43*U
pf=sbox(y0_,ZL,y1_,.12*U).difference(sec.buffer(.5)); ym=(y0_+y1_)/2; pf=pf.difference(sbox(-1.25*U,2,1.25*U,99)); pf=max(polys(pf),key=lambda p:p.area); pf=clean(pf.buffer(-1).buffer(1))
for q in polys(sbox(-1.20*U,ZL+5,1.20*U,-3.5).buffer(0)): pf=pf.difference(q.buffer(-1.5).buffer(1.5))
stand=place(ext(pf,-6,6),Y,Z,X,(4.0*U,0,0)); add('Stand',stand,'black','-x','Display stand',inst=[(0,0,0),(-7.6*U,0,0)],note='Two cradles. They keep the engine fins off the table.')
from matplotlib.textpath import TextPath; from matplotlib.font_manager import FontProperties
def text(s,h,x,y,w='bold'):
    tp=TextPath((0,0),s,size=20,prop=FontProperties(family='DejaVu Sans',weight=w)); g=Polygon()
    for q in tp.to_polygons():
        if len(q)>3: g=g.symmetric_difference(Polygon(q).buffer(0))
    b=g.bounds; k=h/14.6; g=affinity.scale(g,k,k,origin=(0,0)); b=g.bounds; return affinity.translate(g,x-(b[0]+b[2])/2,y)
np_=ext(sbox(-70,0,70,30).buffer(-3).buffer(3),0,2.4); tx=text('MODERN 15 PROLINE',7.6,0,15.2).union(text('1:16',5.6,0,6)); assert tx.bounds[2]<65; fr_=sbox(-70,0,70,30).buffer(-3).buffer(3); fr_=fr_.buffer(-1.6).difference(fr_.buffer(-2.6))
np_+=ext(clean(tx.buffer(.06)).union(fr_),2.3,3.4); add('Name_plate',np_.rotate((70,0,90)).translate((8.6*U,0,ZL+1.2)),'black',np.array((0,0,-1.)) if 0 else np.array((-math.sin(math.radians(70)),0,-math.cos(math.radians(70)))),'Display stand',note='Change the filament at 2.4 mm to get light letters.')
part('Name_plate')['swap']=(2.41,'black'); part('Name_plate')['color']='lightgrey'; part('Name_plate')['note']='First 2.4 mm in black, then light grey for the letters.'
