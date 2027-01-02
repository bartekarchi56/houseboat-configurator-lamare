# Black frames for the side and stern windows and clear panes for all openings of the printed Modern 11 (1:16).
# usage: okna.py out-dir    frames go in from outside, panes lie in a step on the back of the frame
import sys,os; from w import *
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True); h=3.17*U
CX=.45; BAR=3.6; TH=5.1; RB=1.5; RIM=1.6; GC=.3; GT=.9             # side play, bar, depth, step for the pane, rim behind it, play and thickness of the pane
FR={}; GL={}; BACK=YO-D
for n,s,x0,x1,z0 in WIN:
    top=(2.53 if z0 else 3.17)*U; a,b,lo,top=pocket(s,x0,x1,z0,top); wide=x1-x0>1 and z0 is None
    a+=CX; b-=CX; z=lo+.25; t=top-(.5 if wide else .7); Y=lambda p,q: sorted((s*p,s*q))
    f=bmm(a,b,*Y(BACK,BACK+TH),z,t)-bmm(a+BAR,b-BAR,*Y(BACK-9,BACK+99),z+BAR,t-BAR)-bmm(a+RIM,b-RIM,*Y(BACK-9,BACK+RB),z+RIM,t-RIM)
    if wide: f-=bmm(a-9,b+9,*Y(BACK-9,BACK+.6),top-LIP-.4,top+9)     # the lintel under the roof comes down here
    FR[n]=(f,(0,s,0)); g=RIM+GC; GL[n]=(bmm(a+g,b-g,*Y(BACK+RB-GT,BACK+RB),z+g,t-g),(0,s,0))
# stern door: cover over the white frame, sleeve into its opening, own handle
d0,d1=-.59*U,.06*U; W=4.8; CL=.35; SL=1.4; FT=2.4; i=W+CL+SL; zb=F0+.25; zt=h-.1
c=bmm(XO-FT,XO,d0,d1,zb,zt)+bmm(XO-.1,XO+4.8,d0+W+CL,d1-W-CL,zb,h-W-CL)-bmm(XO-99,XO+99,d0+i,d1-i,zb+5,h-i)
c-=bmm(XO-1.6,XO+1,d0+1.2,d0+3.6,2.0*U-2.2,2.13*U+.7)                # room for the white handle
k=(d0+4.0,d0+5.4,2.0*U,2.28*U); c-=bmm(XO-FT-1,XO-FT+.6,k[0]-.2,k[1]+.2,k[2]-.2,k[3]+.2)
FR['drzwi-tyl']=(c,(-1,0,0)); HAND=bmm(XO-FT-1.5,XO-FT+.6,*k); q=LIP+.4; xg=XO+D+.25
GL['drzwi-tyl']=(bmm(xg,xg+GT,d0+q,d1-q,F0+.3,h-q),(-1,0,0))
# one pane for the whole front, glued to the inside of the printed front frame
XG=XF-.2-4.8; GL['front']=(bmm(XG-.1-GT,XG-.1,-117.5,117.5,F0+.3,3.17*U-3.6+2.4),(1,0,0))
def flat(m,n):                                                       # outside down on the bed, height along y
    v=m.to_mesh(); p=np.array(v.vert_properties[:,:3],float); u=np.cross((0,0,1),n); p=np.c_[-(p@u),p[:,2],-(p@np.array(n))]; p-=p.min(0)
    return Manifold(Mesh(p.astype('f4'),np.array(v.tri_verts,'u4')))
def turn(m): m=m.rotate((0,0,90)); b=m.bounding_box(); return m.translate((-b[0],-b[1],-b[2]))
def save(name,L):                                                    # L: (part, x, y); centred on the small printer like the other files
    M=Manifold()
    for m,x,y in L: M+=m.translate((x,y,0))
    b=M.bounding_box(); M=M.translate((202.5-(b[0]+b[3])/2,230-(b[1]+b[4])/2,0)); q=M.to_mesh(); t=trimesh.Trimesh(np.array(q.vert_properties[:,:3]),np.array(q.tri_verts)); t.export(f'{OUT}/{name}.stl')
    r=trimesh.load(f'{OUT}/{name}.stl'); print(name,'closed',r.is_watertight,'pieces',len(r.split()),'size',(r.bounds[1]-r.bounds[0]).round(1).tolist(),round(r.volume*1.24e-3),'g')
if __name__=='__main__':
    F={n:flat(*v) for n,v in FR.items()}; G={n:flat(*v) for n,v in GL.items()}; S=lambda m:[round(v,1) for v in m.bounding_box()[3:]]
    for n in G: print(n,'frame',S(F[n]) if n in F else '-','pane',S(G[n]))
    w=lambda m:m.bounding_box()[3]; l=lambda m:m.bounding_box()[4]
    def row(L,y,gap=8,x=0):
        o=[]
        for m in L: o.append((m,x,y)); x+=w(m)+gap
        return o
    kl=flat(HAND,(1,0,0))                                             # back of the handle down
    save('9-ramy-okien-CZARNY',row([F['salon-lewa'],F['salon-prawa'],F['sypialnia']],0,6)+row([F['waskie-A'],F['waskie-B'],F['drzwi-tyl'],F['kuchnia']],138)+row([kl,kl],200,8,130))
    save('10-szyby-front-tyl-male-PRZEZROCZYSTY',row([G['front'],G['drzwi-tyl']],0)+row([turn(G['waskie-A']),turn(G['waskie-B'])],138)+row([turn(G['kuchnia']) if l(G['kuchnia'])>w(G['kuchnia']) else G['kuchnia']],170))
    save('11-szyby-boczne-duze-PRZEZROCZYSTY',row([G['salon-lewa'],G['salon-prawa'],G['sypialnia']],0,6))
