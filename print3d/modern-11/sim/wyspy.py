# true islands: connected pieces of a layer that touch nothing of the layer below
import sys; from air import *; from scipy.ndimage import label,find_objects
f=sys.argv[1]; L=list(layers(f)); a=np.array([(min(p[0] for p in pp),min(p[1] for p in pp),max(p[0] for p in pp),max(p[1] for p in pp)) for _,c in L for _,pp in c]); x0,y0=a[:,0].min()-2,a[:,1].min()-2; W=int((a[:,2].max()-x0+2)*S)+1; H=int((a[:,3].max()-y0+2)*S)+1
prev=None; n=0
for z,c in L:
    im=Image.new('L',(W,H)); d=ImageDraw.Draw(im)
    for t,pp in c: d.line([((p[0]-x0)*S,(p[1]-y0)*S) for p in pp],fill=255,width=4,joint='curve')
    m=np.asarray(im)>0
    if prev is not None:
        lb,k=label(m,np.ones((3,3))); ok=set(np.unique(lb[prev&m]))
        for i,o in enumerate(find_objects(lb),1):
            if i not in ok: n+=1; print(f'  WYSPA z{z:.1f} x{o[1].start/S+x0:.0f}-{o[1].stop/S+x0:.0f} y{o[0].start/S+y0:.0f}-{o[0].stop/S+y0:.0f} pole {(lb[o]==i).sum()/S/S:.1f} mm2')
    prev=m
print(f[:2],'warstw',len(L),'wysp',n)
