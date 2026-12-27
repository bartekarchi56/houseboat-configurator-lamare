# one layer of the G-code drawn from above, and what lies under the closing layers of a float
import sys; from air import layers; from PIL import Image,ImageDraw
f,z0,x0,y0,x1,y1,s,out=sys.argv[1],*map(float,sys.argv[2:8]),sys.argv[8]
for z,c in layers(f):
    if abs(z-z0)<.02:
        im=Image.new('RGB',(int((x1-x0)*s),int((y1-y0)*s)),(255,255,255)); d=ImageDraw.Draw(im)
        for t,pp in c: d.line([((p[0]-x0)*s,(p[1]-y0)*s) for p in pp],fill=(232,150,70) if 'Internal infill' in t else (40,44,50),width=max(1,int(.6*s)))
        im.save(out)
