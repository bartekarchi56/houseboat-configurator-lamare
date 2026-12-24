from kit import *
STRUCT=[]                                                   # finished at the end: base, inserts, roof
E2=.2
# ------------------------------------------------ corner and side posts, peg goes 10 mm into the platform
PEG=10.0; ph=[]
def post(name,bot,top,along,rails=()):
    """bot, top: 4 corners each (mm), along = direction of the beam; peg is half as wide across the beam"""
    a=np.array(along,float); a/=np.linalg.norm(a); n=np.array((-a[1],a[0])); bot=np.array(bot); top=np.array(top)
    k=(bot-top)/(top[0,2]-bot[0,2]); c=bot[:,:2].mean(0)
    def peg(w,d,g): 
        q=bot.copy(); s=(q[:,:2]-c)@n; t=(q[:,:2]-c)@a; f=np.sign(s)*(abs(s)*w+g)-s; sea=np.sign(a@c); q[:,:2]+=np.outer(f,n)+np.outer(np.sign(t)*g-np.where(np.sign(t)==sea,sea*4.0 if abs(c[0])>6*U else 0,0),a); return hull(np.r_[q+k*d,q-k*.5])
    m=hull(np.r_[bot,top-(top-bot)*np.array([.2/(top[0,2]-bot[0,2])])])+peg(.5,PEG-.4,0); ph.append(peg(.5,PEG,E2)-bmm(-999,999,-999,999,bot[0,2]+.001,999))
    for r in rails: m-=r
    ax=(top-bot).mean(0); f=np.cross(ax,(n[0],n[1],0)); f/=np.linalg.norm(f); return m,f*(-np.sign(f[:2]@c))      # bed: the true end face that looks to midship
import comps as _c
PO=[np.round(np.unique(np.round(m.vertices,3),axis=0)*U,3) for m in _c.comps([i for i in items if i['path'].endswith('440-K_Słupy')][0])]
def split(v): 
    z=v[:,2]; b=v[z<1.5*U].copy(); t=v[z>3*U].copy(); b[:,2]=1.11*U; t[:,2]=ZR*U
    o=lambda q:q[np.argsort(np.arctan2(*(q[:,:2]-q[:,:2].mean(0)).T))]; return o(b),o(t)
# rails first, posts need their holes
RT=2.4; RM=1.8; RD=2.4                                        # rail heights and depth
def bar2(p,q,w,z0,z1):                                        # stick between two plan points
    d=np.subtract(q,p); L=np.hypot(*d); a=math.degrees(math.atan2(d[1],d[0])); return bmm(0,L,-w/2,w/2,0,z1-z0).rotate((0,0,a)).translate((p[0],p[1],z0))
bowr=[]; holes={}
for s,sd in ((1,'port'),(-1,'starboard')):
    A=np.array((6.36*U,s*2.70*U)); e=np.array((7.70*U,s*2.44*U)); d=(e-A)/np.linalg.norm(e-A); B2=e-d*(RD/2+.2)
    rails=lambda g:[bar2(A-d*0,B2+d*0,RD+2*g,z*U-h/2-g,z*U+h/2+g) for z,h in ((1.53,RM),(2.0,RT))]
    m=U_(rails(0)+[bar2(A-d*RD/2,A+d*RD/2,RD,1.11*U-4,2.0*U+RT/2),bar2(A-d*2.6,A+d*2.6,RD,1.11*U,1.11*U+1.2)]); holes[('bow',s)]=rails(.2)
    nn=np.array((-d[1],d[0],0)); add(f'Rail_bow_side_{sd}',m,'silver',nn*s,'Railings',note='Push the free ends through the two holes of the slanted corner post before the post goes in.')
    deckcuts.append(bar2(A-d*1.6,A+d*1.6,RD+.5,1.11*U-4.4,ZF*U+9))
    x=7.70*U; fr=[bmm(x-RD/2,x+RD/2,min(s*.86,s*2.46)*U,max(s*.86,s*2.46)*U,z*U-h/2,z*U+h/2) for z,h in ((1.53,RM),(2.0,RT))]
    for y in (.88,1.66): 
        y*=s*U; fr+=[bmm(x-RD/2,x+RD/2,y-RD/2,y+RD/2,ZF*U-2.8,2.0*U),bmm(x-RD/2,x+RD/2,y-2.6,y+2.6,ZF*U,ZF*U+1.2)]; deckcuts.append(bmm(x-RD/2-.25,x+RD/2+.25,y-1.6,y+1.6,ZF*U-3.2,ZF*U+1))
    add(f'Rail_bow_front_{sd}',U_(fr),'silver','-x','Railings',note='Glue the free ends to the side rail.')
sternh=[]
for s,sd in ((1,'port'),(-1,'starboard')):
    P=[(-5.85*U+1.6,s*2.71*U),(-7.02*U,s*2.71*U),(-7.23*U-1.0,s*(2.52*U-.9))]
    g=LineString(P).buffer(RD/2,cap_style=2,join_style=2); m=ext(g,0,2.0); zs=(1.56*U,2.04*U); add(f'Rail_stern_{sd}',m.translate((0,0,zs[0]-1)),'silver','-z','Railings',inst=[(0,0,0),(0,0,zs[1]-zs[0])],note='Ends go into the notches of the two posts.')
    sternh+= [ext(g.buffer(.2,join_style=2),z-1.2,z+1.2) for z in zs]
nm=0
for v in PO:
    b,t=split(v); c=v.mean(0); x,y=c[0]/U,c[1]/U
    if abs(x)<6: al=(1,0); n='Post_stern_side' if x<0 else 'Post_bow_side'
    else: al=(.99,-.2*np.sign(y)) if x>0 else None; n='Post_bow_corner' if x>0 else 'Post_stern_corner'
    if al is None: e=b[1]-b[0]; e2=b[2]-b[1]; e=e if np.linalg.norm(e)>np.linalg.norm(e2) else e2; al=e[:2]
    else:
        e=[b[(i+1)%4]-b[i] for i in range(4)]; al=max(e,key=lambda q:abs(q[:2]@np.array(al))/np.linalg.norm(q))[:2]
    r=holes.get(('bow',np.sign(y)),[]) if x>6 else sternh if x<-5 else []
    m,bed=post(n,b,t,al,r); add(n+('_port' if y>0 else '_starboard'),m,'darkgrey',bed,'Posts',note='Printed lying down for strength. Peg goes 10 mm into the platform.')
# ------------------------------------------------ decks and floors
PT=[('A',(-3.83,-3.73,-2.40,.95)),('B',(-2.58,-2.48,-2.40,.95)),('C',(-.09,.01,-2.40,1.05)),('D',(-4.62,-1.58,.95,1.05)),('E',(-3.73,-2.58,-1.04,-.94)),('F',(-5.60,-3.83,-1.80,-1.70)),('G',(-5.60,-4.50,.55,.65)),('H',(-1.68,-.09,.55,.65)),('I',(-4.60,-4.50,.65,.95)),('J',(-1.68,-1.58,.65,.95))]
foot=unary_union([rect(*q) for _,q in PT])
rooms=sorted(polys(FLOOR.difference(foot.buffer(.25,join_style=2))),key=lambda p:-p.area)
# ------------------------------------------------ partitions, printed flat; doors drop into a ledge
doorspec=dict(A=[(-1.68,-1.08,3.12,'pine')],D=[(-4.48,-3.89,3.12,'white'),(-3.51,-2.81,3.12,'white'),(-2.40,-1.80,3.12,'white')],F=[(-4.66,-3.96,3.12,'pine')])
up=dict(A=1,B=1,C=1,D=1,E=1,F=1,G=-1,H=-1,I=1,J=1); g15=.15
PARTN={}
for n,(x0,x1,y0,y1) in PT:
    if x1-x0>y1-y0: amap=(X,Z,Y if up[n]>0 else -Y,(0,(y0 if up[n]>0 else y1)*U,0)); a0,a1=x0,x1; bed='-y' if up[n]>0 else '+y'
    else: amap=(Y,Z,X,(x0*U,0,0)); a0,a1=y0,y1; bed='-x'
    tk=.10*U; m=bmm(a0*U+g15,a1*U-g15,ZB*U,ZR*U-.3,0,tk)
    for k,(d0,d1,h,col) in enumerate(doorspec.get(n,[])):
        d0*=U; d1*=U; h*=U; zf=ZF*U; m-=bmm(d0+1.2,d1-1.2,zf,h-1.2,-1,tk+1); m-=bmm(d0,d1,zf,h,1.6,tk+1)
        l=bmm(d0+C,d1-C,zf+.2,h-C,1.7,tk-.8); H=bmm; hz=2.05*U
        if n=='F': l-=U_([bmm(d0+(d1-d0)*q/4-.4,d0+(d1-d0)*q/4+.4,0,999,tk-1.4,tk) for q in (1,2,3)])
        elif n=='A': l-=U_([bmm(d0+(d1-d0)*q/4-.3,d0+(d1-d0)*q/4+.3,0,999,tk-1.3,tk) for q in (1,2,3)])
        hx=d1-5 if n!='D' or k else d1-5; l+=bmm(hx-1,hx+1,hz-4,hz+4,tk-.9,tk-.1); l+=bmm(hx-6 if n!='A' else hx-1,hx+1,hz+.4,hz+2.0,tk-.9,tk+.6)
        add(f'Door_{n}{k+1}',place(l,*amap),col,bed,'Windows and doors',note='Drops onto the ledge in the door opening. Leave it out for an open door.')
    PARTN[n]=(m,amap,bed,n)
for n,(m,amap,bed,_) in PARTN.items(): add(f'Partition_{n}',place(m,*amap),'white',bed,'Partitions',note='Stands in the gap between the floor pieces.')
BT=.02*U; zt=3.32
def panel(n,x0,x1,y0,y1): add(f'Bath_panel_{n}',bmm(x0,x1,y0,y1,ZF*U+.2,zt*U),'marble','-x' if x1-x0<2 else '-y','Partitions',note='Dark bathroom wall panel, 1.2 mm.')
q=.25
panel(1,-2.58*U-BT-.05,-2.58*U-.05,-.94*U+BT+q,.95*U-q); panel(2,-3.73*U+BT+q,-2.58*U-BT-q,-.94*U+.05,-.94*U+.05+BT); panel(3,-3.73*U+.05,-3.73*U+.05+BT,-.94*U+BT+q,.95*U-q)
panel(4,-2.58*U-BT-.05,-2.58*U-.05,-2.40*U+q,-1.04*U-BT-q); panel(5,-3.73*U+q,-2.58*U-BT-q,-1.04*U-.05-BT,-1.04*U-.05)
# ------------------------------------------------ roof: lifts off
PM=lambda l:Polygon([(x*U,y*U) for x,y in l])
_top=[(-7.23,2.44),(-7.34,2.56),(-7.05,2.81),(5.94,2.81),(7.56,2.585),(7.80,2.535),(7.77,2.38)]; ring=PM(_top+[(x,-y) for x,y in _top[::-1]])
sternbay=PM([(-7.07,-1.29),(-7.07,2.58),(-6.99,2.65),(-6.01,2.65),(-6.01,-1.29)]); stairbay=PM([(-7.07,-1.45),(-7.07,-2.58),(-6.99,-2.65),(-5.85,-2.65),(-5.85,-1.80),(-6.01,-1.80),(-6.01,-1.45)])
bowbay=PM([(5.43,2.65),(5.92,2.65),(7.53,2.43),(7.61,2.41),(7.61,-2.41),(7.53,-2.43),(5.92,-2.65),(5.43,-2.65)]); bowbeams=rect(5.43,7.61,2.07,2.23).union(rect(5.43,7.61,-2.29,-2.13))
HOUSE=rect(-5.86,5.28,-2.66,2.66); STAIR=rect(-6.02,-4.83,-2.40,-1.80); so=rect(-5.86,-4.83,-2.40,-1.80).buffer(.3,join_style=2)
RO=ring.difference(unary_union([sternbay,stairbay,bowbay])).union(bowbeams.intersection(ring)).union(HOUSE).difference(so).difference(stairbay)
RTOP=3.60*U
roof=ext(RO,ZR*U,RTOP)
cov=[]
for n,bay in (('stern',sternbay),('bow',bowbay)):
    big=bay.buffer(1.6,join_style=2); roof-=ext(big,RTOP-3.2,RTOP+1); sh=ext(big.buffer(-.25,join_style=2),RTOP-3.2,RTOP-.2); b=big.bounds
    if n=='bow':
        for y in (2.15*U,-2.21*U): sh-=bmm(b[0]+2,b[2]-2,y-.4,y+.4,RTOP-.9,RTOP+1)
    add(f'Canopy_{n}',sh,'darkgrey','-z','Roof',note='Drops onto the ledge in the roof frame.')
MEM=rect(-5.85,5.27,-2.65,2.65).buffer(.0).difference(so.buffer(2.4,join_style=2))
MEM=max(polys(MEM.difference(rect(-6.2,-4.83,-2.7,-2.38))),key=lambda p:p.area); MEM=MEM.buffer(-1,join_style=2).buffer(1,join_style=2)
roof-=ext(MEM,RTOP-3,RTOP+1); mem=ext(MEM.buffer(-.25,join_style=2),RTOP-3,RTOP-1)
mem-=ext(rect(-.10,5.27,-2.65,2.65).buffer(-2.6,join_style=2).difference(rect(-.10,5.27,-2.65,2.65).buffer(-3.2,join_style=2)),RTOP-1.5,RTOP+1)
# railings of the roof terrace: four flat panels
RZ=(3.82,4.07,4.33); zb=RTOP; pegd=5.0; railcuts=[]
def terrace(name,axis,at,ps,e0,e1,bed,base_z=RTOP):
    w=RD; mk=lambda a0,a1,z0,z1,g=0:(bmm(a0,a1,at-w/2-g,at+w/2+g,z0,z1) if axis=='x' else bmm(at-w/2-g,at+w/2+g,a0,a1,z0,z1)); L=[mk(e0,e1,z*U-.9,z*U+.9) for z in RZ]+[mk(e0,e1,4.54*U-1.3,4.54*U+1.3)]
    for p in ps: p*=U; L+=[mk(p-w/2,p+w/2,base_z-pegd,4.54*U),mk(p-2.7,p+2.7,RTOP if (axis=='y' and at<-5*U and p<-2.4*U) else base_z,(RTOP if (axis=='y' and at<-5*U and p<-2.4*U) else base_z)+1.2)]; railcuts.append(mk(p-1.7,p+1.7,base_z-pegd-.5,RTOP+1,.3))
    add(name,U_(L),'silver',bed,'Railings',note='Printed flat. Pegs go 5 mm into the roof.')
yo=2.725; xs0=-5.68*U; xs1=-.27*U
terrace('Rail_terrace_starboard','x',-yo*U,(-5.52,-4.66,-3.96,-3.26,-2.56,-1.86,-1.16,-.46),xs0-RD/2,xs1+RD/2,'+y')
terrace('Rail_terrace_port','x',yo*U,(-5.52,-4.48,-3.78,-3.08,-2.38,-1.68,-.98,-.42),xs0-RD/2,xs1+RD/2,'-y')
e=yo*U-RD/2-.2
terrace('Rail_terrace_stern','y',xs0,(-2.50,-1.62,-1.0,-.3,.4,1.1,1.8,2.45),-e,e,'+x',RTOP-1)
terrace('Rail_terrace_bow','y',xs1,(-2.4,-1.8,-1.1,-.4,.3,1.0,1.7,2.4),-e,e,'-x',RTOP-1)
# solar: 4 equal panels
SP=bmm(2.88*U,3.99*U,-1.725*U,-.02*U,RTOP-1,RTOP-1+.075*U); st=RTOP-1+.075*U
gr=[bmm(2.92*U+(3.95-2.92)*U*i/6-.3,2.92*U+(3.95-2.92)*U*i/6+.3,-1.69*U,-.055*U,st-.5,st+1) for i in range(0,7)]+[bmm(2.92*U-.3,3.95*U+.3,-1.69*U+(1.69-.055)*U*i/9-.3,-1.69*U+(1.69-.055)*U*i/9+.3,st-.5,st+1) for i in range(10)]
add('Solar_panel',SP-U_(gr),'navyblack','-z','Roof',inst=[(0,0,0),(0,1.745*U,0),(1.15*U,0,0),(1.15*U,1.745*U,0)],note='Glue on the roof cover.')
# ------------------------------------------------ stairs
TT=.03*U; cy=-2.10*U
def tread(m): return m
low=[(-1.37,1.32),(-1.52,1.54),(-1.67,1.77),(-1.82,2.00)]
hol=lambda x,y,z:bmm(x-RD/2-.25,x+RD/2+.25,y-RD/2-.25,y+RD/2+.25,z-9,z+9)
RX=-6.385*U
TR=rect(-6.45,-5.87,-1.37,-1.20).buffer(-.8).buffer(.8)
t0=ext(TR,1.32*U-TT,1.32*U)-hol(RX,-1.255*U,1.31*U); t1=ext(TR,1.32*U-TT,1.32*U)
add('Stair_tread_first',t0,'wood','-z','Stairs',note='Has the hole for the railing post.'); add('Stair_tread_low',t1,'wood','-z','Stairs',inst=[(0,(y-low[0][0])*U,(z-low[0][1])*U) for y,z in low[1:]])
LAN=rect(-6.45,-5.85,-2.40,-1.80).buffer(-.2).buffer(-.8).buffer(.8).union(rect(-5.90,-5.78,-2.395,-1.805))
land=ext(LAN,2.23*U-TT,2.23*U); rx2=(-5.93*U)
for x,y in ((RX,-1.86*U),(RX,-2.345*U),(rx2,-2.345*U)): land-=hol(x,y,2.2*U)
add('Stair_landing',land,'wood','-z','Stairs',note='Rests on the spine and on the step in the stern wall.')
# spine in the y-z plane
zt=lambda z:z*U-TT-.05
pr=[Polygon([(-1.226*U,ZF*U),(-1.368*U,ZF*U),(-2.017*U,2.05*U),(-2.17*U,2.05*U),(-2.17*U,zt(2.23)),(-1.975*U,zt(2.23))])]
for y,z in low: pr.append(Polygon([(y*U+.4,zt(z)),((y+.17)*U-.4,zt(z)),((y+.17)*U-.4,zt(z)-1.6),((y+.03)*U,zt(z)-8),(y*U-1.5,zt(z)-8),(y*U-1.5,zt(z))]))
pg=clean(unary_union(pr)); xm=-6.155*U; sp=place(ext(pg,-3,3),Y,Z,X,(xm,0,0))-U_([bmm(-7*U,-5*U,y*U-.2,(y+.17)*U+.2,z*U-TT-.05,z*U+3) for y,z in low]); add('Stair_spine',sp,'darkgrey','-x','Stairs',note='Printed on its side. Glue to the deck, then the treads on top.')
# upper flight, a stepped block that fills the niche
N6=[(-5.85+.15*i,2.45+.2275*i) for i in range(6)]; so2=lambda x:2.26+(x+5.78)*1.379
B0=[sbox(x*U,1*U,-4.86*U,z*U-TT-.05) for x,z in N6]; blk=unary_union(B0).intersection(Polygon([(-5.835*U,2.22*U),(-5.78*U,2.26*U),(-4.86*U,so2(-4.86)*U),(-4.86*U,4*U),(-5.835*U,4*U)]))
u=place(ext(clean(blk),0,.592*U),X,Z,-Y,(0,-1.804*U,0)); u-=bmm(-9*U,-5.78*U+.2,-999,999,0,2.23*U+.1); add('Stair_upper_block',u,'white','+y','Stairs',note='Stands on the step of the stern wall, between the starboard wall and partition F.')
TU=rect(-5.86,-5.703,-2.392,-1.808).buffer(-.6).buffer(.6); add('Stair_tread_high',ext(TU,2.45*U-TT,2.45*U),'wood','-z','Stairs',inst=[((x-N6[0][0])*U,0,(z-N6[0][1])*U) for x,z in N6])
# railing of the stairs: one panel along the steps, one across the landing
ys=[-1.255*U,-1.86*U,-2.345*U]; zl=2.23*U; L=[]
yz=lambda pg:place(ext(pg,-RD/2,RD/2),Y,Z,X,(RX,0,0))
ln=lambda p,q,w:LineString([p,q]).buffer(w/2,cap_style=3)
g=[sbox(ys[0]-RD/2,1.32*U-1.7,ys[0]+RD/2,2.36*U),sbox(ys[1]-RD/2,zl-1.7,ys[1]+RD/2,3.22*U),sbox(ys[2]-RD/2,zl-1.7,ys[2]+RD/2,3.22*U)]
for z,w in ((3.21,2.4),(2.99,1.8),(2.74,1.8),(2.49,1.8)): g+=[ln((ys[2],z*U),(ys[1],z*U),w),ln((ys[1],z*U),(ys[0],(z-.90)*U),w)]
add('Rail_stairs',yz(clean(unary_union(g))),'silver','-x','Railings',note='Pegs go into the first tread and the landing.')
xa,xb=RX+RD/2+.15,rx2+RD/2; g=[bmm(xa,xb,ys[2]-RD/2,ys[2]+RD/2,z*U-w/2,z*U+w/2) for z,w in ((3.21,2.4),(2.99,1.8),(2.74,1.8),(2.49,1.8))]+[bmm(xb-RD,xb,ys[2]-RD/2,ys[2]+RD/2,zl-1.7,3.21*U)]
add('Rail_landing',U_(g),'silver','-y','Railings')
