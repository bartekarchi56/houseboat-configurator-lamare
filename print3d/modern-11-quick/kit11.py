"""Modern 11 ProLine, 1:16, few big parts"""
from lib import *
from comps import comps
X,Y,Z=np.eye(3)
ZF=1.07; F0=ZF*U; ZB=F0-2.0; ZR=3.36; RTOP=3.60*U; ZC=3.48; C=.2; DW=4.0; DH=4.3; LT=3.6; LX=2.0; SH=.4
def rect(x0,x1,y0,y1): return sbox(x0*U,y0*U,x1*U,y1*U)
def PM(l): return Polygon([(x*U,y*U) for x,y in l])
def sym(l): return PM(l+[(x,-y) for x,y in l[::-1]])
def solids(i):
    r=[]
    for q in comps(items[i]):
        f=np.array(q.faces,np.uint32); V=np.array(q.vertices*U,np.float32); m=Manifold(m3.Mesh(V,f))
        if m.volume()<0: m=Manifold(m3.Mesh(V,f[:,::-1]))
        if m.status()==m3.Error.NoError and not m.is_empty(): r.append(m)
    return r
idx=lambda k,mt='':next(i for i,x in enumerate(items) if k in x['path'] and mt in x['mats'][0])
def grooves_z(z0,z1): 
    r=[]; z=ZF+.25
    while z<z1/U-.04: r.append(z*U); z+=.25
    return r
# ================================================================ main sizes (mm)
YI=2.00*U; YL=YI+LT; YS=YL+.4; YO=2.25*U                 # inner face, lining, shell inside, shell outside
XI=-3.87*U; XL=XI-LX; XS=XL-.4; XO=-4.12*U                # the same at the stern
XF=3.38*U; XG=XF-.2-4.8; XE=XG-.25; XB=3.63*U               # front columns, front frame, end of the core
ZT=3.475*U; ZK=3.46*U
PORT=[(-3.16,-1.95,None,3.17),(.05,1.25,2.09,2.53),(1.78,3.38,None,3.17)]
STBD=[(-2.91,-2.46,None,3.17),(-.81,-.36,None,3.17),(1.78,3.38,None,3.17)]
DOOR=(-.59,.06)
# ================================================================ shell: outer walls as one ring
D=5.6; LIP=3.0
sh=bmm(XO,XB,-YO,YO,ZB,ZT)-bmm(XS,XF,-YS,YS,0,999)
ribs=[]
for s,W in ((1,PORT),(-1,STBD)):
    for x0,x1,z0,z1 in W:
        a,b,h=x0*U,x1*U,z1*U; lo=0 if z0 is None else z0*U; l2=0 if z0 is None else lo+LIP; b2=b-LIP if x1<3.3 else XF-2.0
        if x1>3.3: b=XF-.01
        sh-=bmm(a,b,*sorted((s*(YO-D),s*(YO+9))),lo,h); sh-=bmm(a+LIP,b2,*sorted((s*(YS-9),s*(YO+9))),l2,h-LIP)
        if z0 is not None:                                                   # break-away ribs under the sill, only in the print file
            for q in (.25,.5,.75): xq=a+(b-a)*q; ribs.append(bmm(xq-.4,xq+.4,*sorted((s*(YS+.8),s*(YO-.8))),l2+.25,h-LIP+.3))
sh-=bmm(XB-99,XB+9,-1.9*U,1.9*U,0,3.17*U)^bmm(XF-1,XB+9,-999,999,0,999)     # front opening
sh-=bmm(XO-9,XO+D,DOOR[0]*U,DOOR[1]*U,0,3.17*U); sh-=bmm(XO-9,XS+9,DOOR[0]*U+LIP,DOOR[1]*U-LIP,0,3.17*U-LIP)
sh-=bmm(XO-9,XS+1,-YS,-1.42*U,2.425*U,999)                                 # stairs pass over the stern wall
core_box=bmm(XO+.6,XB-.6,-YO+.6,YO-.6,0,999)
def vee(z,o=.65,i=.05,dp=.6):                                                 # board groove as a V, 45 degrees, so its upper edge prints in the air nowhere
    bx=lambda q,h:[(x,y,h) for x in (XO+q,XB-q) for y in (-YO+q,YO-q)]
    return bmm(XO-1,XB+1,-YO-1,YO+1,z-o,z+o)-(hull(bx(0,z-o-.001)+bx(dp,z-i))+bmm(XO+dp,XB-dp,-YO+dp,YO-dp,z-i-.01,z+i+.01)+hull(bx(dp,z+i)+bx(0,z+o+.001)))
gz=U_([vee(z) for z in grooves_z(ZB,ZT)])
def wedge(ax,f,s,a0,a1,z,dp):                                                # 45 degree slope over a slot cut dp deep into a face (outward normal s along ax)
    return hull([((q,a,h) if ax=='x' else (a,q,h)) for a in (a0,a1) for q,h in ((f-s*dp,z-.02),(f+s*.02,z-.02),(f+s*.02,z+dp+.02))])
sh-=gz
lets=[]
for s in (1,-1):
    tri=[]
    for p,t in sel('Umeblowanie_3'):
        for q in p[t]:
            if np.sign(q[:,1].mean())==s:
                pg=Polygon(q[:,[0,2]])
                if pg.area>1e-3: tri.append(pg.buffer(.03))
    g=clean(unary_union(tri).buffer(.22),.02); lets.append(place(ext(g,-.65,.8),X,Z,Y*s,(0,s*YO,0)))
# no LA MARE letters on the walls (client's request); lets holds them if they are wanted back
sh=max(sh.decompose(),key=lambda m:m.volume())
# ================================================================ core: floor, lining, rooms and furniture in one print
fl=sbox(XL,-YL,XE,YL).union(sbox(XO+D+.4,DOOR[0]*U+LIP+.4,XL+1,DOOR[1]*U-LIP-.4))
c=[ext(fl,ZB,F0)]; cut=[]
y=-YL+7
while y<YL: cut.append(bmm(XL-20,XE+1,y-.3,y+.3,F0-.4,F0+.001)); y+=.11*U
lin=bmm(XL,XE,-YL,YL,ZB,ZK)-bmm(XI,999,-YI,YI,0,999)
def hole(s,x0,x1,z0,z1,top): 
    b=x1*U-LIP+.6 if x1<3.3 else 999
    return bmm(x0*U+LIP-.6,b,*sorted((s*(YI-1),s*(YL+1))),F0 if z0 is None else z0*U+LIP-.6,999 if top else z1*U-LIP+.6)
for a in PORT: lin-=hole(1,*a,a[2] is None)
for a in STBD: lin-=hole(-1,*a,a[0]>1)
lin-=bmm(XL-1,XI+1,DOOR[0]*U+LIP-.6,DOOR[1]*U-LIP+.6,F0,3.17*U-LIP+.6)
c.append(lin)
# partitions
PT=dict(A=(-1.13,-1.02,-.82,2.0),B=(-.24,-.13,.73,2.0),B2=(-1.05,-.13,.73,.82),C=(-3.88,-1.02,-.82,-.72),D=(-1.05,.47,-.38,-.28),E=(.36,.47,-2.0,-.12),F=(-1.99,-1.88,-2.0,-.8))
for k,(x0,x1,y0,y1) in PT.items(): c.append(bmm(x0*U,x1*U,y0*U-(.1 if y0<-1.9 else 0),y1*U+(.1 if y1>1.9 else 0),F0-.5,ZK))
DR=dict(A=('y',-.13,.53),B2=('x',-.97,-.30),C=('x',-3.24,-2.60),D=('x',-.90,-.25))
hnd=[]
for k,(ax,d0,d1) in DR.items():                                               # closed doors: a line all round, a lever on both sides
    x0,x1,y0,y1=PT[k]; h=3.12*U; hz=2.03*U
    for s,f in ((-1,(x0 if ax=='y' else y0)*U),(1,(x1 if ax=='y' else y1)*U)):
        t=sorted((f-s*.6,f+s*1)); mk=lambda a0,a1,z0,z1,t=t:bmm(*t,a0,a1,z0,z1) if ax=='y' else bmm(a0,a1,*t,z0,z1)
        cut.append(mk(d0*U-.4,d1*U+.4,F0,h+.4)-mk(d0*U+.4,d1*U-.4,F0-1,h-.4))
        cut.append(wedge('x' if ax=='y' else 'y',f,s,d0*U-.4,d1*U+.4,h+.4,.6))
        a=d1*U-5; q=[(a-6,hz),(a+1.4,hz),(a+1.4,hz+1.6),(a-6,hz+1.6)]; P=lambda a,z,o:(f+s*o,a,z) if ax=='y' else (a,f+s*o,z)
        hnd.append(hull([P(a,z-(1.3 if z==hz else 0),-.2) for a,z in q]+[P(a,z,1.2) for a,z in q]))
# sloped back of the stairs and its side wall
up_=lambda x:2.26+(x+4.06)*1.366; dn=lambda x:2.26+(x+3.87)*1.366
xz=lambda pg,y0,y1:place(ext(pg,y0,y1),X,Z,-Y,(0,0,0)) if 0 else place(ext(pg,-y1,-y0),X,Z,-Y,(0,0,0))
xl=XL/U; xt=lambda z:(z-2.26)/1.366-3.87; xu=lambda z:(z-2.26)/1.366-4.06; zk=ZK/U
nich=PM([(xl,dn(xl)),(xl,up_(xl)),(xu(zk),zk),(xt(zk),zk)]); side=PM([(xl,dn(xl)),(xl,zk),(xt(zk),zk)])
cut_n=xz(PM([(xl-1,up_(xl-1)),(xu(zk+1),zk+1),(xl-1,zk+1)]),-YI,-1.41*U)
c+=[xz(nich,-YL,-1.3*U),xz(side,-1.41*U,-1.26*U)]
cut.append(bmm(XL-9,XI+.01,-YI,-1.41*U,up_(xl)*U,999))
# kitchen base, wardrobe, boiler
KX=(-.14,1.51); KY=1.42
c.append(bmm(KX[0]*U,KX[1]*U,KY*U,YI+.1,F0-.5,1.95*U-.05)); g=[]
g+=[bmm(q*U-.3,q*U+.3,KY*U-1,KY*U+.6,1.17*U,999) for q in (.47,1.06)]+[bmm(.47*U,1.06*U,KY*U-1,KY*U+.6,1.75*U-.3,1.75*U+.3)]
g.append(hull([(x,y_,z) for x in (KX[0]*U,KX[1]*U+1) for y_,z in ((KY*U-1,F0),(KY*U+2,F0),(KY*U+2,1.17*U-3),(KY*U-1,1.17*U))]))
g+=[bmm(-.09*U,.42*U,KY*U-1,KY*U+.8,1.25*U,1.59*U),bmm(-.09*U,.42*U,KY*U-1,KY*U+.8,1.67*U-.5,1.67*U+.5),bmm(-.14*U,.47*U,KY*U-1,KY*U+.6,1.76*U-.3,1.76*U+.3)]
SK=(.54*U,1.0*U,1.62*U,1.91*U); g.append(bmm(*SK,1.84*U,999)); cut+=[q^bmm(KX[0]*U+.0,KX[1]*U+2,KY*U-1.5,YI,0,1.96*U) for q in g]
c.append(bmm(-2.42*U,-1.9*U,-YI-.1,-.80*U,F0-.5,3.17*U)); wx=-2.42*U
cut+=[bmm(wx-1,wx+.6,-1.41*U-.3,-1.41*U+.3,F0+2,999)^bmm(-999,0,-999,0,0,3.17*U+1),bmm(wx-1,wx+.6,-1.98*U,-.84*U,3.13*U-.3,3.13*U+.3)]
hnd+=[hull([(wx+.2,y_-.7,z) for y_ in (-1.47*U,-1.35*U) for z in (1.80*U-1.2,2.06*U)]+[(wx+.2,y_+.7,z) for y_ in (-1.47*U,-1.35*U) for z in (1.80*U-1.2,2.06*U)]) if 0 else bmm(wx-.9,wx+.2,y_-.6,y_+.6,1.84*U,2.02*U) for y_ in (-1.48*U,-1.34*U)]
c.append(bmm(-.93*U,-.33*U,1.60*U,YI+.1,F0-.5,2.07*U)); c.append(cyl(2.2,.30*U,(-.63*U,1.84*U,2.07*U-.1))); c.append(cyl(1.1,.2*U,(-.80*U,1.88*U,2.07*U-.1))); c.append(cyl(1.1,.2*U,(-.46*U,1.88*U,2.07*U-.1)))
cut.append(bmm(-.93*U-1,-.33*U+1,1.60*U-1,1.60*U+.6,1.17*U-.3,1.17*U+.3)^bmm(-.94*U,-.32*U,0,999,0,999))
cut+=[wedge('y',1.60*U,-1,-.93*U-1,-.33*U+1,1.17*U+.3,.6),wedge('y',KY*U,-1,.47*U,1.06*U,1.75*U+.3,.6),wedge('y',KY*U,-1,-.09*U,.42*U,1.59*U,.8),wedge('y',KY*U,-1,-.09*U,.42*U,1.67*U+.5,.8),wedge('y',KY*U,-1,-.14*U,.47*U,1.76*U+.3,.6),wedge('x',wx,-1,-1.98*U,-.84*U,3.13*U+.3,.6)]
# radiator, bathroom
rx=.47*U
#- for i in range(5): a=(-.72+.0505*i)*U; c.append(hull([(rx-.1,y_,z) for y_ in (a,a+2.5) for z in (1.22*U-5,2.02*U)]+[(rx+5,y_,z) for y_ in (a,a+2.5) for z in (1.22*U,2.02*U)]))
#- c.append(bmm(rx-.1,rx+3.4,-.72*U+.3,-.72*U+.202*U+2.2,1.22*U-1.5,2.02*U-.6))
#- tr=bmm(-1.89*U,-1.02*U,-YI-.1,-.80*U,F0-.5,1.17*U)-ext(sbox(-1.88*U+3,-YI+3,-1.02*U-3,-.82*U-3).buffer(-2).buffer(2),1.09*U,99); tr-=cyl(2,9,(-1.7*U,-1.83*U,1.09*U-.6)); c.append(tr)
def rel(x0,x1,z0,z1,t):                                                       # shallow relief on the starboard wall of the bathroom, 45 degrees below
    return hull([(x,-YI-.1,z) for x in (x0,x1) for z in (z0-t,z1)]+[(x,-YI+t,z) for x in (x0,x1) for z in (z0,z1)])
#- c.append(rel(-1.66*U,-1.24*U,1.86*U,1.89*U,1.8)); c.append(rel(-1.45*U-.8,-1.45*U+.8,1.88*U,3.0*U,1.4)); c.append(hull([(-1.45*U+a,-YI-.1,3.0*U-15*(b==0)) for a in (-1,1) for b in (0,1)]+[(-1.45*U+7*math.cos(q),-YI+8.5+6*math.sin(q),3.0*U-.2) for q in np.linspace(0,2*math.pi,24)]) if 0 else Manifold())
#- tw=[rel(x*U-1.0,x*U+1.0,2.02*U,2.82*U,2.0) for x in (-.23,.27)]+[rel(-.23*U,.27*U,z*U-.9,z*U+.9,1.8) for z in (2.07,2.21,2.35,2.49,2.77)]
#- c+= [q-bmm(-.81*U+LIP-.6,-.36*U-LIP+.6,-999,0,0,999) for q in tw]
def toilet():
    el=lambda x0,x1,w,z:[(x,y,z) for x,y in affinity.translate(affinity.scale(Point(0,0).buffer(1,10),(x1-x0)/2,w/2),(x0+x1)/2,0).exterior.coords]
    m=hull([(0,-7,0),(0,7,0),(0,-10.5,20),(0,10.5,20),(8,-7,0),(8,7,0),(8,-10.5,20),(8,10.5,20)]+el(6,22,13,0)+el(8,32.5,22,20)+el(8,33,22.6,23)+[(0,-10.5,23),(0,10.5,23)])
    lid=hull(el(9,33,22.6,23.6)+el(9,32.4,21.8,26)+[(5,-9,23.6),(5,9,23.6),(5,-8.4,26),(5,8.4,26)]); seam=hull(el(9,32.4,21.8,22.9)+el(9,32.4,21.8,23.7)+[(5,-8.4,22.9),(5,8.4,22.9),(5,-8.4,23.7),(5,8.4,23.7)])
    return m+lid+seam+bmm(0,4.5,-10.5,10.5,0,27.5)
c.append(toilet().transform(mat((-X,-Y,Z),(.36*U+.1,-1.565*U,F0-.05))))
b0,b1=-.09*U,.36*U+.1; y0,y1=-1.15*U,-.45*U; zb=1.94*U; zt_=2.07*U
A_=sbox(b0,y0,b1,y1).buffer(-1.5).buffer(1.5).union(sbox(b1-4,y0,b1,y1)); bas=ext(A_,zb+3.5,zt_)+hull([(x,y,zb) for x in (b0+3.5,b1) for y in (y0+1.6,y1-1.6)]+[(x,y,zb+3.51) for x,y in A_.exterior.coords])
bas=bas-ext(sbox(b0+2,y0+2.4,b1-7,y1-2.4).buffer(-3).buffer(3),zt_-5.5,zt_+1)-cyl(1.2,9,((b0+b1)/2-2,(y0+y1)/2,zt_-6.2))
leg=[]
for ya,s in ((y0+1.6,1),(y1-1.6,-1)):                                         # side plates that open out to carry the basin
    leg.append(hull([(x,ya+k*s,F0-.2) for x in (b0+3.5,b1) for k in (0,1.6)]+[(x,ya+k*s,zb-9) for x in (b0+3.5,b1) for k in (0,1.6)])); leg.append(hull([(x,ya+k*s,zb-9) for x in (b0+3.5,b1) for k in (0,1.6)]+[(x,ya+k*s,zb+.1) for x in (b0+3.5,b1) for k in (0,10.4)])); 
leg.append(hull([(b0+3.4,y_,zb+.1) for y_ in (y0+1.6,y1-1.6)]+[(b0+.5,y_,zb+.1) for y_ in (y0+1.6,y1-1.6)]+[(b0+3.5,y_,zb-3) for y_ in (y0+1.6,y1-1.6)]+[(b0+4.5,y_,zb+.1) for y_ in (y0+1.6,y1-1.6)]) if 0 else Manifold())
c+=[bas,*leg]; tx=b1-3.4; ty=(y0+y1)/2; c.append(cyl(1.0,9.5,(tx,ty,zt_-.1),seg=24)); c.append(hull([(tx+a,ty+b_,zt_+z) for a,z in ((-.9,2.5),(-.9,8.8),(-7.5,8.8),(-7.5,7.6)) for b_ in (-.9,.9)]))
# chairs grow out of the floor
def chair():                                                                  # +x to the table
    s=ext(sbox(-14.5,-14.7,13.5,14.7).buffer(-4).buffer(4),0,30.5); legs=[]
    for a,b_ in ((-1,-1),(-1,1),(1,-1),(1,1)): legs.append(hull([(a*13+i-.3*a,b_*13.4+j-.3*b_,0) for i in (-1.1,1.1) for j in (-1.1,1.1)]+[(a*11+i,b_*11+j,30) for i in (-1.3,1.3) for j in (-1.3,1.3)]))
    seat=ext(sbox(-14.5,-14.7,13.5,14.7).buffer(-4).buffer(4),16,30.5)-hull([(a*12.4,b_*12.4,15.99) for a in (-1,1) for b_ in (-1,1)]+[(0,0,28.4)])
    seat-=U_([hull([(a*14.8,b_,15.9) for b_ in (-10,10)]+[(a*11,b_,15.9) for b_ in (-10,10)]+[(a*14.8,0,26),(a*11,0,26)]).translate((-.5,0,0)) for a in (-1,1)]+[hull([(b_,a*15,15.9) for b_ in (-10,10)]+[(b_,a*11,15.9) for b_ in (-10,10)]+[(0,a*15,26),(0,a*11,26)]) for a in (-1,1)])
    arc=Point(0,0).buffer(17.8,64).difference(Point(0,0).buffer(16.2,64)).intersection(sbox(-20,-20,3,20)); band=ext(arc,37,49.4)
    prop=ext(arc,20,49.4); inn=[]
    # shell of the back stands on the seat: widens out from the seat edge at 45 degrees
    q=Point(0,0).buffer(17.8,64).intersection(sbox(-20,-20,3,20)); q2=Point(0,0).buffer(16.2,64).intersection(sbox(-20,-20,9,20)); base=sbox(-14,-14.2,3,14.2).buffer(-4).buffer(4)
    lo=hull([(x,y,26) for x,y in base.exterior.coords]+[(x,y,33.5) for x,y in q.exterior.coords]); bowl=hull([(x,y,30.5) for x,y in affinity.scale(base,.9,.9).buffer(-.2).exterior.coords]+[(x,y,37) for x,y in q2.exterior.coords]+[(9,-13,37),(9,13,37),(5,-11,30.5),(5,11,30.5)])
    return (U_([seat,*legs,lo])-bowl)+(ext(arc,33.4,49.4))
CH=chair()
#- for x,y,a in ((2.335,.375,90),(2.335,1.585,-90),(1.735,.98,0),(2.935,.98,180)): c.append(CH.rotate((0,0,a)).translate((x*U,y*U,F0-.05)))
cor=U_(c)-U_(cut)-cut_n+U_(hnd); cor=cor^bmm(XL-20,XE,-YL,YL,ZB,ZK)
cor=max(cor.decompose(),key=lambda m:m.volume())
# ================================================================ the whole house as one print, floor down: ring + core + the gap between them
# lintels over the wide openings would hang in the air, so they belong to the roof (printed top down) and drop into these notches
SLAB=sbox(XO,-YO,XB,YO); g_=.3; notch=[bmm(XF-1,XB+9,-1.9*U,1.9*U,3.17*U-.01,999)]; NAD=[bmm(XF+.05,XB,-1.9*U+g_,1.9*U-g_,3.17*U,ZC*U+.1)]
for s,W in ((1,PORT),(-1,STBD)):
    for x0,x1,z0,z1 in W:
        if x1-x0<1 or z0 is not None: continue
        cr=x1>3.3; a=x0*U; b=XF if cr else x1*U; b2=XF-2.0 if cr else b-LIP; h=z1*U; yy=lambda p,q:sorted((s*p,s*q))
        notch+=[bmm(a,b,*yy(YO-D,YO+9),h-.01,999),bmm(a+LIP,b2,*yy(YI-1,YO-D+.01),h-LIP-.01,999)]
        q=bmm(a+g_,b-g_,*yy(YO-D+g_,YO),h,ZC*U+.1)+bmm(a+LIP+g_,b2-g_,*yy(YI,YO-D+g_+.01),h-LIP,ZC*U+.1)
        NAD.append(q-bmm(XE-.3,XF+.5,-YS-.25,YS+.25,0,999) if cr else q)
NAD=U_(NAD)-gz
stair_=bmm(XO-9,XS+1,-YS,-1.42*U,2.425*U,999)
fill=bmm(XS-.1,XE,-YS-.1,YS+.1,ZB,ZK)-bmm(XL+.1,999,-YL+.1,YL-.1,0,999)-U_([hole(1,*a,a[2] is None) for a in PORT]+[hole(-1,*a,a[0]>1) for a in STBD])-bmm(XO-9,XI+1,DOOR[0]*U+LIP-.6,DOOR[1]*U-LIP+.6,F0,3.17*U-LIP+.6)

fill-=U_([bmm(q[0],q[3],*((YL-.5,YS+.5) if s>0 else (-YS-.5,-YL+.5)),q[2],q[5]) for s,W in ((1,PORT),(-1,STBD)) for a in W for q in [hole(s,*a,a[2] is None if s>0 else a[0]>1).bounding_box()]])
fill=fill-stair_-cut_n-bmm(XL-9,XI+.01,-YS-1,-1.41*U,up_(xl)*U,999)
DOM=ext(SLAB,ZB,F0-.4)+(ext(SLAB.difference(sbox(XL,-YL,XE,YL)),ZB,F0))+(sh-U_(notch))+fill+cor
DOM=max(DOM.decompose(),key=lambda m:m.volume()); print('dom',[round(v,1) for v in DOM.bounding_box()],round(DOM.volume()/1000),'cm3')
KR=[]                                                                       # ribs that carry the bridge over the kitchen window
for x0,x1,z0,z1 in PORT:
    if z0 is None: continue
    a,b,lo,h=x0*U,x1*U,z0*U,z1*U
    for q in (.2,.4,.6,.8): xq=a+(b-a)*q; KR+=[bmm(xq-.4,xq+.4,YI+.6,YS-.05,lo+LIP-.8,h-LIP+.35),bmm(xq-.4,xq+.4,YS-.1,YO-D-.01,lo+LIP-.3,h-LIP-.25),bmm(xq-.4,xq+.4,YO-D-.02,YO-.8,lo-.3,h-.25)]
# ================================================================ platform
SB=[(-5.44,2.10),(-5.04,2.46),(4.42,2.455),(5.245,2.285),(5.21,2.13),(4.41,2.295),(-4.98,2.295),(-5.33,1.99)]
BEAM=PM(SB)
up_out=sym([(-5.043,.82),(-5.43,.82),(-5.43,2.10),(-5.04,2.455),(4.42,2.455),(5.23,2.285),(5.76,2.085)])
t=section(sel('Belki_2'),2,.82*U,False); TR=clean(Polygon(max(polys(t),key=lambda p:Polygon(p.exterior).area).exterior))
TRIM=up_out.buffer(.05*U,join_style=2).difference(sbox(-9*U,-.82*U+.0,-5.043*U,.82*U)).union(TR.difference(sbox(-9*U,-.82*U,-5.043*U,.82*U)))
TRIM=clean(TRIM.buffer(1,join_style=2).buffer(-1,join_style=2),.05)
pl_=ext(TRIM,.77*U,.88*U)+ext(up_out,.87*U,F0)
BM2=unary_union([BEAM,affinity.scale(BEAM,1,-1,origin=(0,0))])
pl_-=ext(BM2.buffer(.2,join_style=2).union(up_out.buffer(9).difference(up_out).intersection(sbox(-5.44*U,-9*U,5.25*U,9*U).difference(sbox(-9*U,-2.0*U,9*U,2.0*U)))),.88*U,999)
pocket=SLAB.buffer(.25,join_style=2)
pl_-=ext(pocket,ZB-.05,999)
gr=[]; x=-5.43*U+.15*U
HO=sbox(XO-.5,-2.4*U,XB+.5,2.4*U)
while x<5.72*U:
    q=sbox(x-.4,-3*U,x+.4,3*U).difference(HO.union(BM2.buffer(.2)))
    if not q.is_empty: gr.append(ext(q,F0-.6,F0+1))
    x+=.15*U
pl_-=U_(gr)
# floats, one piece each, printed upside down
fs=[m for m in solids(193) if m.bounding_box()[4]<0]; Fv=U_(fs); by=Fv.bounding_box(); yc=(by[1]+by[4])/2
f2=U_([m for m in solids(193) if m.bounding_box()[1]>0]); DYM=f2.bounding_box()[1]-by[1]
flo=Fv.trim_by_plane((0,0,-1),-.77*U); bc=[]
tail=__import__('check').poly(flo.slice(.43*U)).intersection(sbox(-9*U,-9*U,-4.86*U,9*U)); flo+=ext(tail.buffer(.05),.42*U,.77*U)
for x in (-3.2,3.6): flo-=cyl(DH/2,12.5,(x*U,yc,.77*U-12)); bc+=[cyl(DH/2,12.5,(x*U,yc+k,.77*U-.5)) for k in (0,DYM)]
flo=flo.simplify(.01); FLO=flo
# ================================================================ roof with its posts
OUT=sym([(-5.22,2.09),(-5.33,2.20),(-5.04,2.46),(3.89,2.455),(5.53,2.23),(5.77,2.18),(5.74,2.02)])
INN=sym([(-5.06,2.02),(-5.10,2.19),(-4.98,2.295),(3.89,2.295),(5.545,2.065),(5.585,2.05)])
opn=rect(-5.06,-4.125,-2.295,-.67).union(rect(-4.2,-3.125,-2.0,-1.41)).buffer(0)
opn=opn.intersection(INN)
ro=ext(OUT.difference(opn),3.53*U,RTOP)
ro+=ext(sbox(XO,-YO,XB,YO).difference(opn),ZC*U,RTOP)
bm=OUT.difference(INN).union(unary_union([rect(3.645,3.79,-2.35,2.35),rect(3.7,5.6,1.71,1.87),rect(3.7,5.6,-1.82,-1.66),rect(-5.10,-4.14,-.67,-.51)]).intersection(OUT))
ro+=ext(bm,ZR*U,RTOP)
gl=[]
for y in (1.79,-1.75): gl.append(bmm(3.74*U,5.62*U,y*U-.4,y*U+.4,RTOP-.6,RTOP+1))
gl+= [bmm(3.70*U-.4,3.70*U+.4,-2.29*U,2.29*U,RTOP-.6,RTOP+1),bmm(-4.14*U-.4,-4.14*U+.4,-.6*U,2.29*U,RTOP-.6,RTOP+1)]
RD=2.4; RM=1.8; RT=2.4; hol=[]; pk=[]; posts=[]
def bar2(p,q,w,z0,z1):
    d=np.subtract(q,p); L=np.hypot(*d); a=math.degrees(math.atan2(d[1],d[0])); return bmm(0,L,-w/2,w/2,0,z1-z0).rotate((0,0,a)).translate((p[0],p[1],z0))
PO=[np.round(np.unique(np.round(m.vertices,3),axis=0)*U,3) for m in comps(items[15])]
for v in PO:
    z=v[:,2]; b=v[z<1.5*U].copy(); t=v[z>3*U].copy(); b[:,2]=1.11*U+.1; t[:,2]=ZR*U+.5; k=t[:,:2].mean(0)-b[:,:2].mean(0); k3=np.r_[k,3.36*U-1.11*U]/(3.36*U-1.11*U)
    posts.append(hull(np.r_[b,t])); cc=b.mean(0); q=b.copy(); q[:,:2]=cc[:2]+(q[:,:2]-cc[:2])*.62; kz=np.array((0,0,1.)); peg=hull(np.r_[q+k3*.5,q-kz*3.0]); posts.append(peg)
    q=b.copy(); r=np.linalg.norm(q[:,:2]-cc[:2],axis=1).mean(); q[:,:2]=cc[:2]+(q[:,:2]-cc[:2])*(.62+.3*1.42/r); pk.append(hull(np.r_[q+kz*9,q-kz*3.5]))
# bow rails go through the slanted posts, stern rails lie in open notches
A=np.array((4.32*U,2.37*U)); e=np.array((5.67*U,2.095*U)); d=(e-A)/np.linalg.norm(e-A); B2=e-d*(RD/2+.2); XR=5.675*U
side_r=lambda g:[bar2(A-d*0,B2+d*2*(g>0),RD+2*g,z*U-h/2-g,z*U+h/2+g) for z,h in ((1.55,RM),(2.015,RT))]
mir=lambda m:m.mirror((0,1,0))
hol+=side_r(.2)+[mir(m) for m in side_r(.2)]
Pn=[(-3.96,2.36),(-4.985,2.36),(-5.205,2.165)]; SG=LineString([(x*U,y*U) for x,y in Pn]).buffer(RD/2,cap_style=2,join_style=2); zs=(1.575*U,2.045*U)
swp=unary_union([affinity.translate(SG.buffer(.2,join_style=2),k_*.35,-k_) for k_ in np.arange(0,9,.5)]).buffer(.05)
for z in zs: q=ext(swp,z-1.2,z+1.2); hol+=[q,mir(q)]
ro=ro+(U_(posts)-U_(hol))-U_(gl)+NAD
RZ=(3.80,4.05,4.30); CV=.01; pegd=5.0; rc=[]
def terrace(name,axis,at,ps,e0,e1,bed):
    w=RD; bz=RTOP+CV; mk=lambda a0,a1,z0,z1,g=0:(bmm(a0,a1,at-w/2-g,at+w/2+g,z0,z1) if axis=='x' else bmm(at-w/2-g,at+w/2+g,a0,a1,z0,z1)); L=[mk(e0,e1,z*U-.9,z*U+.9) for z in RZ]+[mk(e0,e1,4.515*U-1.3,4.515*U+1.3)]
    for p in ps: p*=U; L+=[mk(p-w/2,p+w/2,RTOP-pegd,4.515*U),mk(max(p-2.7,e0),min(p+2.7,e1),bz,bz+1.2)]; rc.append(mk(p-1.7,p+1.7,RTOP-pegd-.4,RTOP+9,.3))
    return name,U_(L),bed
yo=2.195; xs0=-4.07*U; xs1=-.72*U; ee=yo*U-RD/2-.2
TER=[terrace('Reling_taras_prawa_burta','x',-yo*U,(-4.07,-3.38,-2.68,-1.98,-1.28,-.72),xs0-RD/2,xs1+RD/2,'+y'),
     terrace('Reling_taras_lewa_burta','x',yo*U,(-4.07,-3.26,-2.41,-1.56,-.72),xs0-RD/2,xs1+RD/2,'-y'),
     terrace('Reling_taras_rufa','y',xs0,(-1.375,-.48,.42,1.31,2.12),-1.395*U,ee,'+x'),
     terrace('Reling_taras_dziob','y',xs1,(-2.12,-1.30,-.6,.09,.79,1.49,2.12),-ee,ee,'-x')]
RC=U_(rc)
ro=ro-RC; ro=max(ro.decompose(),key=lambda m:m.volume())
cov=sbox(-4.0*U,-YO,XB,YO).difference(opn.buffer(.6,join_style=2)); cov=ext(max(polys(cov),key=lambda p:p.area),RTOP,RTOP+CV)-RC-bmm(-.63*U-.3,-.63*U+.3,-999,999,RTOP+CV-.4,RTOP+9)
