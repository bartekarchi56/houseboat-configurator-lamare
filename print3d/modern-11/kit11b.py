from kit11 import *
G1,G2,G3,G4,G5='Duże bryły','Okna i drzwi','Wnętrze','Schody i relingi','Wyposażenie zewnętrzne'
# ------------------------------------------------ outboards
YE=-.515*U; DE=1.0*U; dx=2.061; xT=-5.05*U
lm=[(p,t[(p[t][:,:,1].mean(1)<0)]) for p,t in sel('GearcaseModel_IFC_1|MidsectionModel_IFC_2|BracketModel_IFC_2|BracketModel_IFC_4|GearcaseModel_IFC_4|CowlingModel_IFC_[345]')]
clipx=sbox(-9*U,-2*U,xT,9*U); EI=[(0,0,0),(0,DE,0)]
for s_,nm in ((1,'lewa'),(-1,'prawa')):
    L=layered(lm,1,YE+s_*.02,YE+s_*.206*U,.2,1.3,clip=clipx)
    L+=place(ext(sbox(xT-.32*U,.80*U,xT-.0,.985*U),0,7.0),X,Z,Y*s_,(0,YE,0))
    h2=bmm(-9999,9999,min(YE,YE+s_*50),max(YE,YE+s_*50),-99,999); L+=cyl(2.0,9.0,(xT-2,YE,.93*U),'x')^h2
    L-=cyl(1.65,8,((-7.55+dx)*U-1,YE,.115*U),'x')
    b=L.bounding_box(); L-=U_([hull([(b[0]-1,YE+s_*k,z+w) for k in (0,6) for w in (0,.8)]+[(b[0]+1.3,YE+s_*k,z+w) for k in (0,6) for w in (0,.8)]) for z in (1.21*U,1.24*U,1.27*U,1.30*U)])
    L-=ext(sbox(-9*U,YE-20,xT,YE+20).difference(__import__('check').poly((sum_:=L).slice(1.165*U)).buffer(-.5)),1.165*U-.5,1.165*U+.5)       # line under the cowl
    L=max(L.simplify(.01).decompose(),key=lambda m:m.volume()); add(f'Silnik_polowa_{nm}',L,'darkgrey',np.array((0,-s_,0)),G5,inst=EI,note='Dwie połówki sklejane płaską stroną. Trzpień wchodzi w otwór w pawęży.')
thole=[cyl(DH/2,8.0,(-5.043*U-1,YE+k,.93*U),'x') for k in (0,DE)]
bl=[]
for q in range(3):
    blade=hull([(2.0,-1.9,0),(2.0,-.6,0),(2.0,1.9,3.6),(2.0,.6,3.6),(5.8,-3.0,0),(5.8,-1.7,0),(5.8,3.0,3.6),(5.8,1.7,3.6),(8.4,-1.6,.6),(8.4,-.4,.6),(8.4,1.6,3.0),(8.4,.4,3.0)]); bl.append(blade.rotate((0,0,120*q)))
pr_=U_(bl)+Manifold.cylinder(4.6,2.9,2.5,quality=40)+cyl(1.4,10.1,(0,0,0),seg=32); add('Sruba_silnika',pr_.transform(mat((Y,Z,X),((-7.55+dx)*U-4.65,YE,.115*U))),'silver','-x',G5,inst=EI)
# ------------------------------------------------ rails of the bow and stern
q=U_(side_r(0)+[bar2(A-d*RD/2,A+d*RD/2,RD,1.11*U-3,2.015*U+RT/2),bar2(A-d*2.6,A+d*2.6,RD,1.11*U+.1,1.11*U+1.0)])
nn=np.array((-d[1],d[0],0)); add('Reling_dziob_bok_lewy',q,'silver',nn,G4,note='Wsuń przez dwa otwory w pochyłym słupie.'); add('Reling_dziob_bok_prawy',mir(q),'silver',nn*np.array((1,-1,1)),G4,note='Wsuń przez dwa otwory w pochyłym słupie.')
bh=[bar2(A-d*1.6,A+d*1.6,RD+.6,1.11*U-3.4,99)]; ph=[]
fr=[bmm(XR-RD/2,XR+RD/2,.48*U,2.09*U,z*U-h/2,z*U+h/2) for z,h in ((1.55,RM),(2.015,RT))]
for y in (.50,1.32): y*=U; fr+=[bmm(XR-RD/2,XR+RD/2,y-RD/2,y+RD/2,F0-2.8,2.015*U),bmm(XR-RD/2,XR+RD/2,max(y-2.6,.48*U),y+2.6,F0,F0+.9)]; ph.append(bmm(XR-RD/2-.3,XR+RD/2+.3,y-1.6,y+1.6,F0-3.2,99))
fr=U_(fr); add('Reling_dziob_przod',fr,'silver','-x',G4,inst=[(0,0,0)],note='Koniec przyklej do relingu bocznego.'); add('Reling_dziob_przod_prawy',mir(fr),'silver','-x',G4,note='Koniec przyklej do relingu bocznego.')
sb_=ext(SG,zs[0]-1,zs[0]+1); 
for n,m in (('lewy',sb_),('prawy',mir(sb_))): add(f'Reling_rufa_{n}',m,'silver','-z',G4,inst=[(0,0,0),(0,0,zs[1]-zs[0])],note='Końce wchodzą w wycięcia słupów od środka.')
for n,m,bd in TER: add(n,m,'silver',bd,G4,note='Drukowany na płasko. Trzpienie wchodzą 5 mm w dach.')
# ------------------------------------------------ side beams, platform
bmL=ext(BEAM,.88*U+.1,1.11*U)-U_(pk)-U_(bh); bmR=ext(affinity.scale(BEAM,1,-1,origin=(0,0)),.88*U+.1,1.11*U)-U_(pk)-U_([mir(m) for m in bh])
pl_-=U_(bc+thole+ph+[mir(m) for m in ph])
pl_=max(pl_.decompose(),key=lambda m:m.volume())
add('Platforma',pl_,'deck','-z',G1,note='Pierwsze 6,8 mm w kolorze drewna (listwa odbojowa), potem kolor desek pokładu.'); part('Platforma')['swap']=(6.8,'wood')
add('Plywak',FLO,'black','+z',G1,inst=[(0,0,0),(0,DYM,0)],note='Drukowany płaską górą do stołu. Dwa kołki 4 mm łączą go z platformą.')
add('Belka_boczna_lewa',bmL,'darkgrey','-z',G1,note='Gniazda na słupy do góry.'); add('Belka_boczna_prawa',bmR,'darkgrey','-z',G1,note='Gniazda na słupy do góry.')
add('Wnetrze',cor,'white','-z',G1,note='Podłoga, ściany działowe, drzwi, kuchnia, szafa, łazienka i krzesła w jednym wydruku. Pierwsze 2 mm w kolorze drewna, potem biały.'); part('Wnetrze')['swap']=(2.0,'floor')
add('Sciany',sh,'navy','+z',G1,note='Cały dom jako jeden pierścień, drukowany górą do stołu. Trzy cienkie żebra w oknie kuchennym wyłam po druku.'); part('Sciany')['pm']=sh+U_(ribs)
add('Dach',ro,'darkgrey','+z',G1,note='Dach razem z ośmioma słupami, drukowany górą do stołu. Zdejmuje się w całości.')
add('Pokrycie_dachu',cov,'lightgrey','-z',G1,note='Cienki arkusz 1 mm. Można też wyciąć z kartonu lub PVC.')
sp=[bmm(x*U,(x+1.13)*U,y*U,(y+1.72)*U,0,1.4) for x in (1.24,2.39) for y in (-1.73,.01)]; z0=RTOP+CV
sp=bmm(1.26*U,3.50*U,-1.70*U,1.70*U,0,3.0)+U_([m.translate((0,0,1.6)) for m in sp]) if 0 else bmm(1.24*U,3.52*U,-1.73*U,1.73*U,0,3.2)-U_([bmm(2.38*U-.5,2.38*U+.5,-999,999,2.2,9),bmm(0,999,-.5,.5,2.2,9)])
g=[]
for x in (1.24,2.39):
    for y in (-1.73,.01): x0,y0=x*U+1.4,y*U+1.4; w,h=1.13*U-2.8,1.72*U-2.8; g+=[bmm(x0+w*i/6-.3,x0+w*i/6+.3,y0,y0+h,2.7,9) for i in range(7)]+[bmm(x0,x0+w,y0+h*i/9-.3,y0+h*i/9+.3,2.7,9) for i in range(10)]
add('Panele_sloneczne',(sp-U_(g)).translate((0,0,z0)),'navyblack','-z',G5,note='Cztery panele w jednej płytce.')
# ------------------------------------------------ front frame, stern door, panes
def rebate(m,mk,l,r,b,tp,e=1.6,GL=1.8):
    m-=mk(l,r,b,tp,-1,99); m-=mk(l-e,r+e,b-e,tp+e,-1,GL)
    for q in range(8): k=e*(1-(q+1)/8); m-=mk(l-k,r+k,b-k,tp+k,GL-.1+q*.2,GL+.2+q*.2)
    return m
fz0,fz1=F0-1.7,3.36*U; TH=XF-.2-XG; yw=YS-.3
mkf=lambda a0,a1,z0,z1,t0,t1:bmm(XG+t0,XG+t1,a0,a1,z0,z1)
fm=mkf(-yw,yw,fz0,fz1,0,TH); ys=(-1.90,-1.0,0,1.0,1.90); h3=3.6
for i in range(4):
    l=ys[i]*U+(h3/2 if i else h3); r=ys[i+1]*U-(h3/2 if i<3 else h3); 
    fm=rebate(fm,mkf,l,r,F0+h3,3.17*U-h3,e=1.6 if 0 else .9)
for s in (-1,1): fm+=bmm(XG+TH-.1,XG+TH+1.3,s*2.6-.8,s*2.6+.8,2.0*U,2.25*U) if 0 else bmm(XG+TH-.1,XG+TH+1.2,*sorted((s*.6,s*2.0)),2.0*U,2.28*U)
fm-=bmm(XG+TH-.5,XG+TH+9,-.3,.3,F0+1,3.17*U-1)
add('Front_z_drzwiami',fm,'black','-x',G2,note='Rama przeszklenia od dziobu. Wchodzi od środka, za narożne słupki ścian.')
pn=[bmm(XG+.1,XG+1.6,ys[i]*U+(h3/2 if i else h3)-.7,ys[i+1]*U-(h3/2 if i<3 else h3)+.7,F0+h3-.7,3.17*U-h3+.7) for i in range(4)]
add('Szyba_front_bok',pn[0],'clear','-x',G2,inst=[(0,0,0),(0,(1.0+1.90)*U-h3/2,0)],note='1,5 mm. Druk z przezroczystego PETG albo pleksi 1,5 mm.')
add('Szyba_front_drzwi',pn[1],'clear','-x',G2,inst=[(0,0,0),(0,1.0*U,0)],note='1,5 mm. Druk z przezroczystego PETG albo pleksi 1,5 mm.')
mkd=lambda a0,a1,z0,z1,t0,t1:bmm(XO+.2+(5.0-t1 if t1<50 else -99),XO+.2+(5.0-t0),a0,a1,z0,z1)
d0,d1=DOOR[0]*U+.25,DOOR[1]*U-.25; dm=mkd(d0,d1,F0+.2,3.17*U-.25,0,5.0); dm=rebate(dm,mkd,d0+4.6,d1-4.6,F0+.2+5,3.17*U-.25-4.6)
dm+=bmm(XO+.2-1.2,XO+.3,d0+1.4,d0+3.0,2.0*U,2.0*U+7)+bmm(XO+.2-1.2,XO+.3,d0+1.4,d0+7.5,2.05*U+3.4,2.05*U+5.0)
add('Drzwi_rufowe',dm,'black','+x',G2,note='Najpierw wklej szybkę od środka, potem drzwi w zagłębienie ściany.')
add('Szyba_drzwi_rufowe',mkd(d0+4.6-1.4,d1-4.6+1.4,F0+.2+5-1.4,3.17*U-.25-4.6+1.4,.1,1.6),'clear','+x',G2,note='1,5 mm.')
px0,px1=-3.22*U,XG-.6
add('Szyba_burta',bmm(px0,px1,YL+.2,YL+1.7,ZB+.2,3.26*U),'clear','-y',G2,inst=[(0,0,0),(0,-(2*YL+1.9),0)],note='Jeden pas na całą burtę, wsuwany między wnętrze a ściany. Bez klejenia.')
# ------------------------------------------------ stairs
TT=1.9; xw=XO-.15; LT0=-4.72*U
low=[(-.99,1.32),(-1.14,1.545),(-1.29,1.77),(-1.44,2.00)]
yz=lambda pg,x0,x1:place(ext(clean(pg),x0,x1),Y,Z,X,(0,0,0))
tr_=[sbox(y*U,z*U-TT,(y+.17)*U,z*U) for y,z in low]+[sbox(-2.02*U,2.23*U-TT,-1.42*U,2.23*U)]
st=U_([yz(p,LT0,xw) for p in tr_]); spn=PM([(-.81,1.075),(-.95,1.075),(-1.60,2.05),(-2.02,2.05),(-2.02,2.23),(-1.42,2.23),(-1.42,2.0),(-1.29,2.0),(-1.27,1.77),(-1.14,1.77),(-1.12,1.545),(-.99,1.545),(-.97,1.32),(-.82,1.32)])
st+=yz(spn,xw-2.4,xw)
RX=-4.665*U; hh=lambda y,z:bmm(RX-1.5,RX+1.5,y-1.5,y+1.5,z-9,z+9)
ysr=[-.84*U,-1.47*U,-1.985*U]; st-=U_([hh(ysr[0],1.32*U),hh(ysr[1],2.23*U),hh(ysr[2],2.23*U)])
add('Schody_dol',st,'wood','+x',G4,note='Drukowane bokiem, ścianką policzka na stole. Przyklej do ściany rufowej.')
N6=[(-4.12+.15*i,2.45+.2275*i) for i in range(6)]
w=unary_union([sbox(x*U,1*U,(x+.17)*U if i==5 else -3.2*U,z*U) for i,(x,z) in enumerate(N6)]).intersection(sbox(-99*U,0,-3.2*U,99*U))
w=w.intersection(PM([(-4.12,2.425+.3/U),(XL/U-.004,2.425+.3/U),(XL/U-.004,up_(XL/U)+.6/U),(xu(3.9),3.9+.6/U),(-4.12,3.9)]))
wg=xz(clean(w),-YI+.25,-1.425*U-.1)
gr=[bmm(-999,0,-YI+.25-1,-YI+.25+.5,z*U-TT-.3,z*U-TT+.3) for x,z in N6]+[bmm(-999,0,-1.41*U-.75,-1.41*U+1,z*U-TT-.3,z*U-TT+.3) for x,z in N6]
add('Schody_gora',wg-U_([U_([bmm(x*U-.1,x*U+.5,-999,999,z*U-TT-.3,z*U-TT+.3) for x,z in N6[1:]])]),'wood','-y',G4,note='Kładzie się na skośnej płycie wnętrza, po zdjęciu dachu też zostaje.')
ln=lambda p,q,w:LineString([p,q]).buffer(w/2,cap_style=3)
g=[sbox(ysr[0]-RD/2,1.32*U-1.7,ysr[0]+RD/2,2.30*U),sbox(ysr[1]-RD/2,2.23*U-1.7,ysr[1]+RD/2,3.20*U),sbox(ysr[2]-RD/2,2.23*U-1.7,ysr[2]+RD/2,3.20*U)]
for z,w_ in ((3.20,2.4),(2.985,1.8),(2.73,1.8),(2.48,1.8)): g+=[ln((ysr[2],z*U),(ysr[1],z*U),w_),ln((ysr[1],z*U),(ysr[0],(z-.905)*U),w_)]
add('Reling_schodow',yz(unary_union(g),RX-RD/2,RX+RD/2),'silver','-x',G4,note='Trzpienie wchodzą w pierwszy stopień i podest.')
xa,xb=RX+RD/2+.1,XO-.4; g=[bmm(xa,xb,ysr[2]-RD/2,ysr[2]+RD/2,z*U-w_/2,z*U+w_/2) for z,w_ in ((3.20,2.4),(2.985,1.8),(2.73,1.8),(2.48,1.8))]+[bmm(xb-RD,xb,ysr[2]-RD/2,ysr[2]+RD/2,2.23*U+.05,3.20*U)]
add('Reling_podestu',U_(g),'silver','-y',G4)
# ------------------------------------------------ outdoor unit and console
w,h,dd=.64*U,.45*U,.34*U; a_=bmm(-w/2,w/2,0,h,0,dd); fan=cyl(10.8,3,(-5,h/2+.3,dd-.8))-cyl(1.8,9,(-5,h/2+.3,dd-2)); bars=U_([bmm(-17,8,h/2+.3+y-.6,h/2+.3+y+.6,dd-1.5,dd+1) for y in (-8.1,-5.4,-2.7,0,2.7,5.4,8.1)]); a_=a_-(fan-bars)-bmm(8.6,9.2,1.5,h-1.5,dd-.6,dd+1)-U_([bmm(11,18,z-.4,z+.4,dd-.6,dd+1) for z in (8,10,12,14,16)])
add('Klimatyzator',place(a_,Y,Z,-X,(XO-.3,-1.75*U,F0)),'white','+x',G5,note='Jednostka zewnętrzna, stoi pod podestem schodów.')
con=U_(solids(107)); cb=con.bounding_box(); hy=1.555*U; hx=(6.77-1.968)*U; body=con-cyl(1.65,7,(hx-2,hy,1.79*U),'x')
sx=4.955*U; body+=place(ext(clean(Polygon([(hy-3,2.05*U),(hy+3,2.05*U),(hy+3,2.12*U),(1.68*U,2.12*U+1.68*U-hy-3),(1.68*U,2.31*U),(1.43*U,2.31*U),(1.43*U,2.12*U+1.68*U-hy-3),(hy-3,2.12*U)])),-.9,.9),Y,Z,X,(sx,0,0))
body-=bmm(0,sx-.5,1.45*U,1.66*U,2.21*U,2.29*U); body=max(body.decompose(),key=lambda m:m.volume())
add('Konsola',body,'silver','-z',G5,note='Pulpit sterniczy z ekranem.')
wh=cyl(12.4,2.2,(0,0,0),seg=64)-cyl(10.2,9,(0,0,-1),seg=64)+cyl(2.6,2.2,(0,0,0))+U_([bmm(0,11.4,-.9,.9,0,2.0).rotate((0,0,q)) for q in (90,210,330)])+cyl(1.5,8.2,(0,0,0)); add('Konsola_kolo_steru',wh.transform(mat((Y,Z,X),(hx-3.3,hy,1.79*U))),'black','-x',G5)
# ------------------------------------------------ loose furniture
wt=bmm(-.13*U+.2,1.51*U,1.38*U,YI-.25,1.95*U,2.01*U)-bmm(SK[0]-.2,SK[1]+.2,SK[2]-.2,SK[3]+.2,0,999); zt=2.01*U
wt-=U_([cyl(r,2,(x*U,y*U,zt-.5))-cyl(r-.6,4,(x*U,y*U,zt-1)) for r,x,y in ((5.2,.165,1.86),(4.6,.165,1.63))]+[bmm(.02*U,.31*U,1.50*U,1.985*U,zt-.4,zt+1)-bmm(.02*U+.6,.31*U-.6,1.50*U+.6,1.985*U-.6,0,999)])
ty=1.953*U; tx=.765*U; tp=hull([(tx+a,ty+b_,z) for a in (-1.1,1.1) for b_ in (-1.1,1.1) for z in (zt-.2,zt+13)])+hull([(tx+a,ty+b_,zt+z) for a in (-1.1,1.1) for b_,z in ((1.1,8),(1.1,13),(-11,20),(-11,21.6),(-8,21.6))])
add('Blat_kuchenny',wt+tp,'black','-z',G3,note='Z płytą grzewczą, otworem zlewu i kranem.')
wu=bmm(-.13*U+.25,1.51*U,0,.38*U,2.57*U,3.17*U)-U_([bmm(x*U-.3,x*U+.3,.38*U-.6,99,0,999) for x in (.47,1.06)]); add('Szafki_wiszace',place(wu,X,-Y,-Z,(0,YI-.1,0)).transform(np.eye(3,4)) if 0 else wu.mirror((0,1,0)).translate((0,YI-.1,0)),'white','+y',G3,note='Przyklej do ściany nad blatem.')
so=ext(rect(.70,2.68,-1.94,-1.24).union(rect(.70,1.39,-1.94,-.67)).buffer(-1).buffer(1),F0+.05,1.49*U)+ext(rect(.54,.70,-1.95,-1.22).union(rect(2.68,2.84,-1.95,-1.22)).buffer(-1.5).buffer(1.5).union(rect(.60,.75,-1.90,-1.27)).union(rect(2.63,2.78,-1.90,-1.27)),F0+.05,1.66*U)+ext(rect(.60,2.78,-1.95,-1.75).buffer(-1).buffer(1),F0+.05,1.82*U)
so-=U_([bmm(1.39*U-.35,1.39*U+.35,-1.75*U,-1.22*U,1.40*U,1.6*U),bmm(1.39*U-.35,1.39*U+.35,-1.951*U,-1.74*U,1.45*U,999),bmm(2.035*U-.35,2.035*U+.35,-1.75*U,-1.2*U,1.36*U,1.6*U),bmm(.70*U-.35,.70*U+.35,-1.22*U,-.6*U,0,0.01)]); so-=bmm(.71*U,9*U,-1.24*U-.6,-1.2*U,1.32*U-.3,1.32*U+.3)-bmm(0,1.39*U,-999,999,0,999)
so-=bmm(.71*U-9,1.38*U,-.67*U-.6,-.6*U,1.32*U-.3,1.32*U+.3); add('Sofa',so,'beige','-z',G3)
bd=ext(rect(-3.32,-1.79,.01,1.99).buffer(-1).buffer(1),F0+.05,1.42*U)+ext(rect(-3.28,-1.83,.05,1.90).buffer(-2).buffer(2),1.40*U,1.62*U)+ext(rect(-3.32,-1.79,1.86,1.99),F0+.05,1.97*U)
pil=[ext(rect(x0,x1,1.47,1.84).buffer(-2.5).buffer(2.5),1.6*U,1.68*U) for x0,x1 in ((-3.20,-2.60),(-2.51,-1.91))]; add('Lozko',bd+U_(pil),'beige','-z',G3)
tb=ext(Point(2.335*U,.98*U).buffer(.45*U,64),1.785*U,1.82*U)+Manifold.cylinder(6,2.4,8.4,quality=48).translate((2.335*U,.98*U,1.785*U-5.9))+cyl(2.4,1.79*U-F0-3,(2.335*U,.98*U,F0+3))+Manifold.cylinder(9,11.4,2.4,quality=48).translate((2.335*U,.98*U,F0+1.35))+Manifold.cylinder(1.4,11.4,11.4,quality=48).translate((2.335*U,.98*U,F0+.05))
add('Stol',tb,'lightgrey','+z',G3,note='Drukowany blatem do stołu.')
ct=ext(LineString([(1.94*U,-.56*U),(2.12*U,-.56*U)]).buffer(.24*U,32),1.435*U,1.47*U)
for x,y in ((2.03,-.71),(1.865,-.48),(2.205,-.48)): ct+=Manifold.cylinder(1.44*U-F0,1.3,1.8,quality=32).translate((x*U,y*U,F0+.05))
add('Stolik_kawowy',ct,'wood','+z',G3,note='Drukowany blatem do stołu.')
pf=[sbox(1.97*U,ZC*U-1.4,2.70*U,ZC*U+.8)]; L=[]
for x in (2.06,2.335,2.605): L+=[bmm(x*U-1.1,x*U+1.1,.98*U-1.1,.98*U+1.1,2.80*U,ZC*U),(Manifold.cylinder(.25*U,4.2,2.2,quality=48)-Manifold.cylinder(5,3.0,2.4,quality=32).translate((0,0,-1))).translate((x*U,.98*U,2.57*U))]
L.append(bmm(1.97*U,2.70*U,.98*U-1.1,.98*U+1.1,ZC*U-1.4,ZC*U+.8)); la=U_(L).trim_by_plane((0,1,0),.98*U-1.1); add('Lampy',la,'gold','-y',G3,note='Belka wchodzi w rowek pod dachem.')
# ------------------------------------------------ pins, stand, plate
pin=cyl(2.0,23.0,(0,0,0),'x',40).trim_by_plane((0,0,1),-1.6); add('Kolek_4x23',pin,'black','-z',G1,inst=[(0,0,0)]*4,note='Po dwa na pływak. Pasuje też pręt 4 mm.')
ZL=-13.0; allf=FLO+FLO.translate((0,DYM,0)); xs_=3.2*U; xr=-2.9*U
def cut_at(x): return unary_union([__import__('check').poly(allf.transform(np.array([[0,1,0,0],[0,0,1,0],[1,0,0,0]],float)).slice(x+q)) for q in (-5,-2.5,0,2.5,5)])
sec=cut_at(xs_).union(cut_at(xr)); pf=sbox(-1.80*U,ZL,1.76*U,.17*U).difference(sec.buffer(.5)).difference(sbox(-.80*U,2,.76*U,99)); pf=max(polys(pf),key=lambda p:p.area); pf=clean(pf.buffer(-1).buffer(1)); pf=pf.difference(sbox(-.75*U,ZL+5,.71*U,-3.5).buffer(-1.5).buffer(1.5))
add('Podstawka',place(ext(pf,-6,6),Y,Z,X,(xs_,0,0)),'black','-x',G5,inst=[(0,0,0),(xr-xs_,0,0)],note='Dwie sztuki. Unoszą łódź, żeby silniki nie dotykały blatu.')
from matplotlib.textpath import TextPath; from matplotlib.font_manager import FontProperties
def text(s,h,x,y,w='bold'):
    tp=TextPath((0,0),s,size=20,prop=FontProperties(family='DejaVu Sans',weight=w)); g=Polygon()
    for q in tp.to_polygons():
        if len(q)>3: g=g.symmetric_difference(Polygon(q).buffer(0))
    b=g.bounds; k=h/14.6; g=affinity.scale(g,k,k,origin=(0,0)); b=g.bounds; return affinity.translate(g,x-(b[0]+b[2])/2,y)
np_=ext(sbox(-70,0,70,30).buffer(-3).buffer(3),0,2.4); tx=text('LA MARE',9.5,0,16).union(text('MODERN 11 PROLINE   1:16',5.4,0,6)); fr_=sbox(-70,0,70,30).buffer(-3).buffer(3); fr_=fr_.buffer(-1.6).difference(fr_.buffer(-2.6))
np_+=ext(clean(tx.buffer(.06)).union(fr_),2.3,3.4); add('Tabliczka',np_.rotate((70,0,90)).translate((6.6*U,0,ZL+1.2)),'lightgrey',np.array((-math.sin(math.radians(70)),0,-math.cos(math.radians(70)))),G5,note='Pierwsze 2,4 mm czarne, potem jasny szary na litery.'); part('Tabliczka')['swap']=(2.4,'black')
