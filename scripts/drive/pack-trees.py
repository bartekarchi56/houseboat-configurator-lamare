from PIL import Image,ImageFilter
import numpy as np,os
p='assets/drive/trees.png';im=Image.open(p).convert('RGBA');a=np.asarray(im).astype(float);al=a[...,3:]/255
rgb=a[...,:3]*al;acc=np.where(al>.02,a[...,:3],0);have=(al>.02).astype(float)
for r in (2,4,8,16,32):
    c=np.stack([np.asarray(Image.fromarray((rgb[...,k]).clip(0,255).astype('uint8')).filter(ImageFilter.BoxBlur(r))).astype(float) for k in range(3)],-1);ww=np.asarray(Image.fromarray((al[...,0]*255).astype('uint8')).filter(ImageFilter.BoxBlur(r))).astype(float)[...,None]/255
    f=(have<.5)&(ww>.03);acc=np.where(f,c/np.maximum(ww,.03),acc);have=np.where(f,1,have)
Image.fromarray(np.concatenate([acc.clip(0,255),a[...,3:]],-1).astype('uint8')).save('assets/drive/trees.webp',quality=86,exact=True)
bg=Image.new('RGBA',im.size,(150,180,200,255));bg.alpha_composite(im);bg.convert('RGB').resize((1024,640)).save('../t.jpg',quality=92);os.remove(p);print(os.path.getsize('assets/drive/trees.webp'))
