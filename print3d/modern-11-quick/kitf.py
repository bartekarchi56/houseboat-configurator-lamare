"""Modern 11 ProLine 1:16, quick version: ten pieces on three plates. The hull, the house with its furniture, the posts, the
deck railings and the stairs are one print; roof plate; terrace railing as one ring; front frame; floats, engines, stands.
Uses the solids of kit11.py (few-parts version) and changes only how they are joined."""
from kit11 import *
import kit11, check
G1,G2,G3='Duże bryły','Małe bryły','Relingi i front'
LAY=.3; ZD=F0-63*LAY                                                          # bed side of the hull: the deck ends exactly on layer 63
# ---------------------------------------------------------------- hull: platform with the side beams
hu=[ext(TRIM,ZD,.88*U),ext(up_out,.87*U,F0),ext(BM2.intersection(TRIM.buffer(.01)),.88*U-.1,F0)]
hc=list(gr)
ln_=BM2.buffer(.35).difference(BM2.buffer(-.35)).intersection(up_out.buffer(-1.5)).difference(SLAB.buffer(2)); hc.append(ext(ln_,F0-.75,F0+1))       # line between beam and deck
# ---------------------------------------------------------------- posts: four corner posts stand free, four grow out of the house walls
pegs=[]; sock=[]; po=[]
for v in PO:
    z=v[:,2]; b=v[z<1.5*U].copy(); t=v[z>3*U].copy(); b[:,2]=1.115*U; t[:,2]=ZR*U; k=(t.mean(0)-b.mean(0))/(ZR*U-1.115*U)
    lo=b+k*(F0-1-1.115*U); po.append(hull(np.r_[lo,t-k*.1]))
    if abs(b[:,0].mean())>4.5*U:
        c0=t.mean(0); q=c0+(t-c0)*.6; q2=c0+(t-c0)*.52; pegs.append(hull(np.r_[q-(0,0,1),q+(0,0,1.8),q2+(0,0,3.0)])); r=np.linalg.norm((t-c0)[:,:2],axis=1).mean(); s=c0+(t-c0)*(.6+.35*1.42/r); sock.append(hull(np.r_[s-(0,0,1),s+(0,0,3.6)]))
    else:
        x0,x1=b[:,0].min(),b[:,0].max(); s=np.sign(b[:,1].mean()); po.append(bmm(x0,x1,*sorted((s*(YO-1),s*2.37*U)),F0-1,ZR*U-.1))
# ---------------------------------------------------------------- railings: flat panels printed lying down, their posts end in pegs
PT=3.0; PW=3.0; PD=5.0; RAILS=[]; SOCK=dict(deck=[],roof=[])
def panel(name,a,b,st,bars,foot,into,note,slope=None):
    """a,b: ends of the run (mm, plan); st: post positions along it; bars: (height, width); foot(s): height of the floor at s; slope(s,z): moves a bar down"""
    a,b=np.array(a,float),np.array(b,float); L=np.linalg.norm(b-a); u=(b-a)/L; n=np.array((u[1],-u[0])); sl=slope or (lambda q:0.0); g=[]
    br=sorted({0.0,L,*(slope.k if slope else [])}); top=max(z+h/2 for z,h in bars)
    for z,h in bars:
        for p,q in zip(br,br[1:]): g.append(Polygon([(p,z-sl(p)-h/2),(q,z-sl(q)-h/2),(q,z-sl(q)+h/2),(p,z-sl(p)+h/2)]))
    for q in st:
        f=foot(q); x0,x1=max(q-PW/2,0),min(q+PW/2,L); g+=[sbox(x0,f,x1,top-sl(q)),sbox(max(q-3,0),f,min(q+3,L),f+1.4),Polygon([(q-1.4,f+.5),(q+1.4,f+.5),(q+1.4,f-PD+1),(q+.9,f-PD),(q-.9,f-PD),(q-1.4,f-PD+1)])]
        c=a+u*q; SOCK[into].append(bmm(-1.7,1.7,-PT/2-.25,PT/2+.25,-PD-.5,9).rotate((0,0,math.degrees(math.atan2(u[1],u[0])))).translate((c[0],c[1],f)))
    m=place(ext(clean(unary_union(g)),-PT/2,PT/2),(*u,0),Z,(*n,0),(a[0],a[1],0)); RAILS.append((name,m,(*n,0),note)); return m
ev=lambda L,n,e=1.5:[e+(L-2*e)*i/n for i in range(n+1)]
RH=((1.55*U,2.4),(2.015*U,3.0)); dk=lambda q:F0; NT='Drukowany na leżąco. Nóżki wchodzą 5 mm w pokład, wklej.'
off_=.125*U; a_=A+np.array((0,-.2)); c_=np.array((5.60*U,2.085*U)); d_=(c_-a_)/np.linalg.norm(c_-a_); n_=np.array((d_[1],-d_[0])); a_,c_=a_+n_*off_,c_+n_*off_        # just inside the slanted corner posts
c_=c_-d_*((c_[0]-(5.60*U-PT/2-.55))/d_[0]); fy=c_[1]+PT/2
for s_,nm in ((1,'lewy'),(-1,'prawy')):
    q=lambda p:(p[0],p[1]*s_); L=float(np.linalg.norm(c_-a_)); panel('Reling_dziob_bok_'+nm,q(a_),q(c_),ev(L,2),RH,dk,'deck',NT)
    panel('Reling_dziob_przod_'+nm,(5.60*U,fy*s_),(5.60*U,.52*U*s_),ev(fy-.52*U,2),RH,dk,'deck',NT)
    p0,p1=np.array((-3.98*U,2.33*U)),np.array((-5.25*U,2.17*U)); f_=lambda x:p0+(p1-p0)*((x-p0[0])/(p1[0]-p0[0])); w0,w1=f_(-4.125*U),f_(-5.10*U)
    panel('Reling_rufa_'+nm,q(w0),q(w1),ev(float(np.linalg.norm(w1-w0)),2),RH,dk,'deck',NT)
# ---------------------------------------------------------------- stern door frame as part of the wall
d0,d1=DOOR[0]*U-.3,DOOR[1]*U+.3; fz=3.17*U+.3; xf=XO+.2
door=bmm(xf,XO+D+.2,d0,d1,F0-.5,fz)-bmm(-999,0,DOOR[0]*U+4.8,DOOR[1]*U-4.8,F0,3.17*U-4.8)
hy_=DOOR[0]*U+2.4; door+=hull([(x,hy_+y,z) for x,g in ((xf+.1,0),(xf-1.4,1)) for y in (-.8,.8) for z in (2.0*U+(0 if g else -1.6),2.13*U)])
door-=bmm(xf-.1,xf+.6,DOOR[0]*U+1.0,DOOR[1]*U-1.0,F0+1.2,3.17*U-1.0)-bmm(-999,0,DOOR[0]*U+1.7,DOOR[1]*U-1.7,0,3.17*U-1.7)
door_hole=bmm(-999,XI+1,DOOR[0]*U+4.8,DOOR[1]*U-4.8,F0,3.17*U-4.8)
# ---------------------------------------------------------------- stairs: closed below, printed upright
LT0=-4.72*U; xw=XO+.5; TT=1.9
low=[(-.99,1.32),(-1.14,1.545),(-1.29,1.77),(-1.44,2.00)]
yz=lambda pg,x0,x1:place(ext(clean(pg),x0,x1),Y,Z,X,(0,0,0))
prof=unary_union([sbox(y*U,F0-1,(y+.17)*U,z*U) for y,z in low]+[sbox(-2.02*U,F0-1,-1.42*U,2.23*U)]); st=yz(prof,LT0,xw)
nose=unary_union([sbox(y*U-(1 if y<-1.4 else 0),z*U-TT-.5,(y+.17)*U+.01,z*U-TT+.1) for y,z in low]+[sbox(-2.03*U,2.23*U-TT-.5,-1.42*U,2.23*U-TT+.1)])
st-=yz(nose,LT0-1,LT0+.7)
for y,z in low+[(-1.59,2.23)]: st-=wedge('y',(y+.17)*U,1,LT0-1,xw-.6,z*U-TT+.1,.6)+bmm(LT0-1,xw-.6,(y+.17)*U-.6,(y+.17)*U+1,z*U-TT-.5,z*U-TT+.12)
# the outdoor unit: a relief on the side of the stairs
ay,az=-1.72*U,F0+14.5; un=lambda g,d_:place(ext(g,0,d_),Y,Z,X,(LT0-.02,ay,az)); fr_=sbox(-17,-12.5,17,12.5)
fan=Point(-5,0).buffer(10,32).difference(Point(-5,0).buffer(2,24)); bars=unary_union([sbox(-20,y-.7,20,y+.7) for y in (-7.5,-4.5,-1.5,1.5,4.5,7.5)])
st-=un(fr_.buffer(.4).difference(fr_.buffer(-.4)),.7)+un(fan.difference(bars),.8)+un(unary_union([sbox(9,y-.4,14.5,y+.4) for y in (-6,-3,0,3,6)]),.7)
RX=LT0+3.7; ys_=[-.90*U,-1.47*U,-1.985*U+1.6]; y0_,y1_,y2_=ys_; hz=((3.20,2.8),(2.985,2.4),(2.73,2.4),(2.48,2.4))
s1=y0_-y1_+1.5; s2=y0_-y2_+1.5; zh=[(z*U,h) for z,h in hz]                      # along the flight, down from the landing by .82
class Sl:
    k=[1.5,s1]
    def __call__(s,q): return .82*U*min(1,max(0,(s1-q)/(s1-1.5)))
panel('Reling_schodow',(RX,y0_+1.5),(RX,y2_-1.5),(1.5,s1,s2),zh,lambda q:1.32*U if q<9 else 2.23*U,'deck','Schody i bok podestu w jednym kawałku. Drukowany na leżąco. Nóżki wchodzą w stopień i w podest, wklej.',Sl())
panel('Reling_podestu',(RX+PT/2+.2,y2_),(XO-.25,y2_),ev(XO-.25-RX-PT/2-.2,1),zh,lambda q:2.23*U,'deck','Tył podestu schodów, między relingiem schodów a ścianą. Drukowany na leżąco.')
xl_=XL/U-.004
N6=[(-4.12+.15*i,2.45+.2275*i) for i in range(6)]
w6=unary_union([sbox(x*U,1*U,(x+.17)*U if i==5 else -3.2*U,z*U) for i,(x,z) in enumerate(N6)]).intersection(sbox(-99*U,0,-3.2*U,99*U))
w6=w6.intersection(PM([(-4.12,2.40),(xl_,2.40),(xl_,up_(xl_)-.03),(xu(3.9),3.9-.03),(-4.12,3.9)]))
ups=xz(clean(w6),-YI+.25,-1.425*U-.1)+(xz(clean(w6),-YI-.3,-1.40*U)^bmm(-999,0,-999,0,0,3.34*U))
cw=lambda x,z:bmm(x*U-.1,x*U+.5,-999,0,z*U-TT-.5,z*U-TT+.1)+wedge('x',x*U,-1,-2.1*U,-1.3*U,z*U-TT+.1,.6)
ups-=U_([cw(x,z) for x,z in N6[1:]])
# ---------------------------------------------------------------- furniture that grows out of the floor and the walls
fu=[]
wt=bmm(-.13*U,1.51*U,1.38*U,YI+.1,1.95*U,2.01*U); wt+=hull([(x,y,z) for x in (-.13*U,1.51*U) for y,z in ((1.38*U,1.95*U),(1.43*U,1.95*U),(1.43*U,1.95*U-.05*U))])
wt-=bmm(SK[0]-.2,SK[1]+.2,SK[2]-.2,SK[3]+.2,1.85*U,999); zt=2.01*U
wt-=U_([cyl(r,2,(x*U,y*U,zt-.6))-cyl(r-.8,4,(x*U,y*U,zt-1)) for r,x,y in ((5.2,.165,1.86),(4.6,.165,1.60))])
ty=1.953*U; tx=.765*U; tap=hull([(tx+a,ty+b_,z) for a in (-1.4,1.4) for b_ in (-1.3,1.3) for z in (zt-.2,zt+12)])+hull([(tx+a,ty+b_,zt+z) for a in (-1.4,1.4) for b_,z in ((1.3,7),(1.3,12),(-10,18.5),(-10,20.3),(-7.4,20.3))])
fu+=[wt,tap]
cd=.24*U; fu.append(place(ext(Polygon([(-(YI+.1),2.57*U-.1),(-YI,2.57*U),(-(YI-cd),2.57*U+cd),(-(YI-cd),3.20*U),(-(YI+.1),3.20*U)]),-.13*U,1.51*U),-Y,Z,X,(0,0,0)) if 0 else hull([(x,y,z) for x in (-.13*U,1.51*U) for y,z in ((YI+.1,2.57*U),(YI,2.57*U),(YI-cd,2.57*U+cd),(YI-cd,3.20*U),(YI+.1,3.20*U))])-U_([bmm(q*U-.35,q*U+.35,YI-cd-1,YI-cd+.6,2.4*U,999) for q in (.47,1.06)]))
fb=F0-.3
#- so=ext(rect(.70,2.68,-1.94,-1.24).union(rect(.70,1.39,-1.94,-.67)).buffer(-1).buffer(1),fb,1.49*U)+ext(rect(.54,.70,-1.95,-1.22).union(rect(2.68,2.84,-1.95,-1.22)).buffer(-1.5).buffer(1.5).union(rect(.60,.75,-1.90,-1.27)).union(rect(2.63,2.78,-1.90,-1.27)),fb,1.66*U)+ext(rect(.60,2.78,-1.95,-1.75).buffer(-1).buffer(1),fb,1.82*U)
#- so-=U_([bmm(1.39*U-.4,1.39*U+.4,-1.75*U,-1.22*U,1.40*U,1.6*U),bmm(1.39*U-.4,1.39*U+.4,-1.951*U,-1.74*U,1.45*U,999),bmm(2.035*U-.4,2.035*U+.4,-1.75*U,-1.2*U,1.36*U,1.6*U)]); fu.append(so)
#- bd=ext(rect(-3.32,-1.79,.01,1.99).buffer(-1).buffer(1),fb,1.42*U)+ext(rect(-3.28,-1.83,.05,1.90).buffer(-2).buffer(2),1.40*U,1.62*U)+ext(rect(-3.32,-1.79,1.86,1.99),fb,1.97*U)
#- fu+=[bd]+[ext(rect(x0,x1,1.47,1.84).buffer(-2.5).buffer(2.5),1.6*U,1.68*U) for x0,x1 in ((-3.20,-2.60),(-2.51,-1.91))]
rt=.44*U; zu=1.785*U; cz=lambda r0,r1,h,at:Manifold.cylinder(h,r0,r1,quality=48).translate(at); at=(2.335*U,.98*U)       # tulip table: the top opens at 45 degrees from the column
#- fu+=[cz(rt,rt,2.3,(*at,zu)),cz(3.2,rt,rt-3.2,(*at,zu-rt+3.2+.01)),cz(3.2,3.2,zu-F0,(*at,F0)),cz(9.5,9.5,1.5,(*at,fb)),cz(9.5,3.2,6.3,(*at,fb+1.49))]
ct_=lambda r:LineString([(1.94*U,-.56*U),(2.12*U,-.56*U)]).buffer(r,32).exterior.coords; z1=1.435*U
#- fu+=[hull([(x,y,z) for x,y in ct_(15) for z in (z1,z1+2.2)]+[(x,y,z1-11) for x,y in ct_(4)]),ext(Polygon(ct_(4)),fb,z1-10.9),hull([(x,y,fb) for x,y in ct_(8)]+[(x,y,fb+4) for x,y in ct_(4)])]
# console with its wheel
con=U_(solids(107)); hy=1.555*U; hx=(6.77-1.968)*U; sx=4.955*U
con+=place(ext(clean(Polygon([(hy-3,2.05*U),(hy+3,2.05*U),(hy+3,2.12*U),(1.68*U,2.12*U+1.68*U-hy-3),(1.68*U,2.31*U),(1.43*U,2.31*U),(1.43*U,2.12*U+1.68*U-hy-3),(hy-3,2.12*U)])),-1.2,1.2),Y,Z,X,(sx,0,0)); con-=bmm(0,sx-.7,1.46*U,1.65*U,2.20*U,2.28*U)
cb=con.bounding_box(); con+=ext(sbox(cb[0]+1,cb[1]+1,cb[3]-1,cb[4]-1).intersection(check.poly(con.slice(1.12*U)).buffer(.01)),F0-.5,1.13*U)
wh=Manifold.cylinder(2.2,12.0,9.8,quality=64)-Manifold.cylinder(2.3,8.4,10.4,quality=64).translate((0,0,.3))+U_([hull([(x,y,z) for x in (0,9.6) for y,z in ((-1.9,-.1),(1.9,-.1),(-.6,1.5),(.6,1.5))]).rotate((0,0,q)) for q in (90,210,330)])+Manifold.cylinder(2.0,3.4,1.6,quality=32)
con+=wh.transform(mat((Y,Z,-X),(hx+.1,hy,1.79*U)))
con=max(con.decompose(),key=lambda m:m.volume())
# ---------------------------------------------------------------- everything into one solid
flt=[(-3.2*U,yc+k) for k in (0,DYM)]+[(3.6*U,yc+k) for k in (0,DYM)]; PH=1.35                                      # pins: bits of 1.75 mm filament
YE=-.515*U; DE=1.0*U; xT=-5.05*U; TG=(5.0,3.0)                               # engine tongue: 10 wide, 6 high
eng=[(YE,1),(YE+DE,-1)]
hc+=[cyl(PH,7.0,(x,y,ZD-1),seg=24) for x,y in flt]+[bmm(-5.043*U-2,-5.043*U+8.4,*sorted((y-q*(TG[0]+.4),y+q*(.13*U+.4))),.93*U-TG[1]-.35,.93*U+TG[1]+.45) for y,q in eng]
HULL=U_(hu)-U_(hc)
dom=kit11.DOM
LODZ=U_([HULL,dom+door-door_hole,st,ups,*fu,*po,*pegs,con])
LODZ-=door_hole; LODZ-=U_(SOCK['deck'])
ps=sorted(LODZ.decompose(),key=lambda m:-m.volume()); print('kadlub z domem: kawalki',[(round(p.volume(),2),[round(x/U,2) for x in p.bounding_box()]) for p in ps[:6]]); LODZ=ps[0]
def wood(m): return m
add('Lodz',LODZ,'white','-z',G1,note='Pokład, dom z meblami, słupy i schody w jednym wydruku. Relingi wkleja się osobno. Do 0,9 mm biały, do 18,9 mm jasnoszary, dalej biały. Cztery żebra w oknie kuchennym wyłam po druku.')
part('Lodz').update(swap=(63*LAY,'deck'),pm=LODZ+U_(KR))
# ---------------------------------------------------------------- roof plate: no posts, terrace floor and solar panels as lines in the face on the bed
ro=ext(OUT.difference(opn),3.53*U,RTOP)+ext(sbox(XO,-YO,XB,YO).difference(opn),ZC*U,RTOP)+ext(bm,ZR*U,RTOP)
W1=1.0; DP=.75; V=[bmm(3.74*U,5.62*U,y*U-W1/2,y*U+W1/2,RTOP-DP,RTOP+1) for y in (1.79,-1.75)]+[bmm(3.70*U-W1/2,3.70*U+W1/2,-2.29*U,2.29*U,RTOP-DP,RTOP+1)]
for x in (1.24,2.39):
    for y in (-1.73,.01):
        x0,y0=x*U+1.2,y*U+1.2; w,h=1.13*U-2.4,1.72*U-2.4
        V+=[bmm(x0+w*i/6-W1/2,x0+w*i/6+W1/2,y0-W1/2,y0+h+W1/2,RTOP-DP,RTOP+1) for i in (0,2,4,6)]+[bmm(x0-W1/2,x0+w+W1/2,y0+h*i/8-W1/2,y0+h*i/8+W1/2,RTOP-DP,RTOP+1) for i in range(0,9,2)]
ro=ro+NAD-U_(V)-U_(sock)-bmm(-999,0,-YI+.25-.4,-1.425*U+.3,0,3.5*U)
# ---------------------------------------------------------------- terrace railing: one ring, open at the stairs, printed on its handrail
yo=2.195*U; xs0=-4.07*U; xs1=-.72*U; HR=4.515*U; TB=((3.80*U,2.4),(4.05*U,2.4),(4.30*U,2.4),(HR,3.0)); rf=lambda q:RTOP; NR='Drukowany na leżąco. Nóżki wchodzą 5 mm w dach, wklej.'
for s_,nm in ((1,'lewy'),(-1,'prawy')): panel('Reling_tarasu_'+nm,(xs0-PT/2,yo*s_),(xs1+PT/2,yo*s_),ev(xs1-xs0+PT,4),TB,rf,'roof',NR)
yi_=yo-PT/2-.15
panel('Reling_tarasu_dziob',(xs1,-yi_),(xs1,yi_),ev(2*yi_,5,3.6),TB,rf,'roof',NR); panel('Reling_tarasu_rufa',(xs0,-1.375*U-1.5),(xs0,yi_),[1.5]+ev(yi_+1.375*U+1.5,4,3.6)[1:],TB,rf,'roof',NR+' Otwarty bok przy schodach.')
ro-=U_(SOCK['roof'])
ro=sorted(ro.decompose(),key=lambda m:-m.volume()); print('dach kawalki',[round(m.volume(),1) for m in ro[:4]]); ro=ro[0]
add('Dach',ro,'darkgrey','+z',G1,note='Płaska płyta bez słupów, drukowana górą do stołu. Leży na słupach i ścianach, zdejmuje się bez kleju.')
for nm,m,n,nt in RAILS: add(nm,m,'darkgrey',n,G3,note=nt)
# ---------------------------------------------------------------- front frame
fz0,fz1=F0+.2,3.36*U; TH=XF-.4-XG; yw=YS-.5; mkf=lambda a0,a1,z0,z1,t0,t1:bmm(XG+t0,XG+t1,a0,a1,z0,z1)
fm=mkf(-yw,yw,fz0,fz1,0,TH); ys=(-1.90,-1.0,0,1.0,1.90); h3=3.6
for i in range(4): fm-=mkf(ys[i]*U+(h3/2 if i else h3),ys[i+1]*U-(h3/2 if i<3 else h3),F0+h3,3.17*U-h3,-1,99)
for s in (-1,1): fm+=bmm(XG+TH-.1,XG+TH+1.2,*sorted((s*.6,s*2.0)),2.0*U,2.28*U)
fm-=bmm(XG+TH-.5,XG+TH+9,-.3,.3,F0+1,3.17*U-1)
add('Front_z_drzwiami',fm,'darkgrey','-x',G3,note='Wsuwa się z góry w szczelinę za narożnymi słupkami domu.')
# ---------------------------------------------------------------- floats with a flat top 0.15 mm lower, holes for filament pins
flo=FLO.trim_by_plane((0,0,-1),-ZD)+U_([ext(Point(x*U,yc).buffer(DH/2+.3),ZD-13,ZD) for x in (-3.2,3.6)])-U_([cyl(PH,7.0,(x*U,yc,ZD-6),seg=24) for x in (-3.2,3.6)])
add('Plywak',flo,'darkgrey','+z',G1,inst=[(0,0,0),(0,DYM,0)],note='Drukowany płaską górą do stołu. Dwa kawałki filamentu 1,75 mm długości 11 mm ustawiają go pod pokładem.')
# ---------------------------------------------------------------- engine in one piece, on its side; the bed side looks at the other engine
lm=[(p,t[(p[t][:,:,1].mean(1)<0)]) for p,t in sel('GearcaseModel_IFC_1|MidsectionModel_IFC_2|BracketModel_IFC_2|BracketModel_IFC_4|GearcaseModel_IFC_4|CowlingModel_IFC_[345]')]
xp=(-7.55+2.061)*U-4.2; zp=.115*U
def msh(m): q=m.to_mesh(); return np.array(q.vert_properties[:,:3],float),np.array(q.tri_verts)
for k in range(3):
    a=math.radians(90+120*k); u_=np.array((0,math.cos(a),math.sin(a))); v_=np.array((0,-math.sin(a),math.cos(a))); lm.append(msh(hull([np.array((xp+i*1.4,YE,zp))+u_*r+v_*j*w for i in (-1,1) for r,w in ((0,1.5),(5.5,2.6),(8.2,1.4)) for j in (-1,1)])))
lm.append(msh(cyl(2.3,8.0,(xp-2.2,YE,zp),'x',32)))
e0,e1=YE+.13*U,YE-.206*U; EN=layered(lm,1,e0,e1,LAY,1.5,clip=sbox(-9*U,-2*U,xT,9*U))
EN+=place(ext(sbox(xT-.32*U,.80*U,xT,.985*U),0,e0-YE+7),X,Z,-Y,(0,e0,0)); EN+=bmm(xT-3,xT+8,YE-TG[0],e0,.93*U-TG[1],.93*U+TG[1])
EN-=bmm(xT-3.01,xT+9,e0-.01,YE+99,-999,999); EN=max(EN.simplify(.02).decompose(),key=lambda m:m.volume())
add('Silnik_prawy',EN,'darkgrey','+y',G2,note='Jeden kawałek ze śrubą. Czop wklej w prostokątny otwór w pawęży.'); add('Silnik_lewy',EN.mirror((0,1,0)).translate((0,2*YE+DE,0)),'darkgrey','-y',G2,note='Jeden kawałek ze śrubą. Czop wklej w prostokątny otwór w pawęży.')
# ---------------------------------------------------------------- stands
ZL=-16.0; allf=flo+flo.translate((0,DYM,0)); xs_=3.2*U; xr=-2.9*U
def cut_at(x): return unary_union([check.poly(allf.transform(np.array([[0,1,0,0],[0,0,1,0],[1,0,0,0]],float)).slice(x+q)) for q in (-5,-2.5,0,2.5,5)])
sec=cut_at(xs_).union(cut_at(xr)); pf=sbox(-2.08*U,ZL,2.08*U,.12*U).difference(sec.buffer(.5)).difference(sbox(-.80*U,2,.76*U,99)); pf=max(polys(pf),key=lambda p:p.area); pf=clean(pf.buffer(-1).buffer(1)); pf=pf.difference(sbox(-.75*U,ZL+5,.71*U,-3.5).buffer(-1.5).buffer(1.5))
add('Podstawka',place(ext(pf,-6,6),Y,Z,X,(xs_,0,0)),'darkgrey','-x',G2,inst=[(0,0,0),(xr-xs_,0,0)],note='Dwie sztuki. Unoszą łódź, żeby silniki nie dotykały blatu.')
# ---------------------------------------------------------------- name plate in front of the bow, as in the detailed kit, on two glued feet
from matplotlib.textpath import TextPath; from matplotlib.font_manager import FontProperties
def text(s,h,x,y,w='bold'):
    tp=TextPath((0,0),s,size=20,prop=FontProperties(family='DejaVu Sans',weight=w)); g=Polygon()
    for q in tp.to_polygons():
        if len(q)>3: g=g.symmetric_difference(Polygon(q).buffer(0))
    k=h/14.6; g=affinity.scale(g,k,k,origin=(0,0)); b=g.bounds; return affinity.translate(g,x-(b[0]+b[2])/2,y)
sg=sbox(-70,0,70,30).buffer(-3).buffer(3); tx=text('MODERN 11 PROLINE',7.6,0,15.2).union(text('1:16',5.6,0,6)); assert tx.bounds[2]<65
np_=ext(sg,0,2.4)+ext(clean(tx.buffer(.06)).union(sg.buffer(-1.6).difference(sg.buffer(-2.6))),2.3,3.3)
for fx in (-45,45): np_-=bmm(fx-1.45,fx+1.45,6.7,15.3,-1,1.5)                          # pockets for the feet
TA=math.radians(70); BD=np.array((-math.sin(TA),0,-math.cos(TA))); set_=lambda m: m.rotate((70,0,90)).translate((6.6*U,0,ZL))
add('Tabliczka',set_(np_),'white',BD,G2,note='Napis MODERN 11 PROLINE. Pierwsze 2,4 mm czarny, potem biały na litery. Stoi przed dziobem na dwóch nóżkach.'); part('Tabliczka')['swap']=(2.4,'darkgrey')
ln=lambda t,d=0: (t*math.cos(TA)-d*math.sin(TA),t*math.sin(TA)+d*math.cos(TA)); ft=Polygon([ln(0),(16,0),(16,2),ln(22)]).union(Polygon([ln(7),ln(7,1.3),ln(15,1.3),ln(15)]).buffer(.01))
add('Nozka_tabliczki',place(ext(clean(ft),-1.2,1.2),-X,Z,Y,(6.6*U,-45,ZL)),'darkgrey','-y',G2,inst=[(0,0,0),(0,90,0)],note='Dwie sztuki. Wklej w otwory z tyłu tabliczki.')
# ---------------------------------------------------------------- closed cavities (slivers left by the booleans) are filled
def novoid(m):
    import trimesh
    q=m.to_mesh(); t=trimesh.Trimesh(np.array(q.vert_properties[:,:3],float),np.array(q.tri_verts),process=False); L=t.split(only_watertight=False)
    if len(L)==1: return m
    L=[b for b in L if b.volume>0]; r=U_([Manifold(m3.Mesh(np.array(b.vertices,np.float32),np.array(b.faces,np.uint32))) for b in L]); assert abs(r.volume()-m.volume())<30 and r.status()==m3.Error.NoError; return r
for p in PARTS:
    for k in ('m','pm'):
        if k in p: p[k]=novoid(p[k])
