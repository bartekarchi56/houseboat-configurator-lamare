# fit: nothing may touch in place, nor on the way in
import sys; sys.argv=['x','/tmp/okna']; from okna import *
HS=H(); RF=R(-496.25,-312.5); 
for n,s,x0,x1,z0 in WIN:
    if z0: HS-=bmm(x0*U+.02,x1*U-.02,YO-15.1,YO-.5,z0*U-.35,2.53*U-.02)^bmm(x0*U+LIP+.1,x1*U-LIP-.1,0,999,0,999)   # the ribs are broken out
print('roof in house',round((RF^HS).volume(),2))
xf=XF-.2-4.8; yw=YS-.5; front=bmm(xf,xf+4.6,-yw,yw,F0+.2,3.36*U)-bmm(xf-9,xf+9,-115.15,115.15,F0+3.6,3.17*U-3.6)
for n,(m,d) in FR.items():
    o=[round((m.translate(tuple(k*x for x in d))^HS).volume(),2) for k in (0,.5,2,5,12)]; print(n,'house',o,'roof',round((m^RF).volume(),2),'roof 0.3 lower',round((m^RF.translate((0,0,-.3))).volume(),2))
for n,(m,d) in GL.items():
    print('pane',n,'house',round((m^HS).volume(),2),'roof',round((m^RF).volume(),2),'frame',round((m^FR[n][0]).volume(),2) if n in FR else round((m^front).volume(),2))
A_=[m for m,_ in FR.values()]+[m for m,_ in GL.values()]+[front,HAND]
bad=[(i,j,round((A_[i]^A_[j]).volume(),2)) for i in range(len(A_)) for j in range(i) if (A_[i]^A_[j]).volume()>.01]; print('between parts',bad)
print('handle in cover',round((HAND^FR['drzwi-tyl'][0]).volume(),2))
