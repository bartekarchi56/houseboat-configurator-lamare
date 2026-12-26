# layers around the head of the kitchen window: draw them
import sys; sys.path.insert(0,'.'); from air import *
import glob
f=glob.glob('03*.gcode')[0]; x0,x1,y0,y1=330+147,440+147,265+343,315+343
ims=[]
C={'External perimeter':(230,80,60),'Perimeter':(250,170,60),'Overhang perimeter':(60,90,255),'Bridge infill':(60,200,255),'Internal infill':(120,120,120),'Solid infill':(150,60,160),'Top solid infill':(40,170,70)}
for z,c in layers(f):
    if any(abs(z-q)<.01 for q in (106.5,107.1,107.4,107.7,108.0,110.1,110.4)):
        im=Image.new('RGB',((x1-x0)*8,(y1-y0)*8),'white'); d=ImageDraw.Draw(im)
        for t,p in c: d.line([((a-x0)*8,(y1-b)*8) for a,b in p],fill=C.get(t,(0,0,0)),width=4)
        d.text((5,5),str(z),fill=(0,0,0)); ims.append(im)
o=Image.new('RGB',(ims[0].width,sum(i.height+6 for i in ims)),'black'); y=0
for i in ims: o.paste(i,(0,y)); y+=i.height+6
o.save('okno.png'); print(len(ims),o.size)
