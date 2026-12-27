import sys,numpy as np,subprocess; from air import layers; from PIL import Image,ImageDraw,ImageFont
f,out,title,low,hi,lz,ang,hrs=sys.argv[1],sys.argv[2],sys.argv[3],sys.argv[4],sys.argv[5],float(sys.argv[6]),float(sys.argv[7]),float(sys.argv[8])
hx=lambda s:np.array([int(s[i:i+2],16) for i in (0,2,4)],float); low,hi=hx(low),hx(hi); inf=np.array([232,150,70.])
L=list(layers(f)); a=np.radians(ang); R=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]]); el=np.radians(38); SS=2; W,H=1280*SS,720*SS
P=np.array([p for _,c in L[::10] for _,pp in c for p in pp]); r=(P-500)@R.T; zt=L[-1][0]; ex=np.ptp(r[:,0]); ey=np.ptp(r[:,1])*np.sin(el)+zt*np.cos(el); k=min(W*.88/ex,H*.80/ey); cx=(r[:,0].min()+r[:,0].max())/2; y0=r[:,1].min()*np.sin(el)
im=Image.new('RGB',(W,H),(233,236,235)); d=ImageDraw.Draw(im); b=np.array([(-1,-1),(1,-1),(1,1),(-1,1)])*0
fo=lambda s:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',s); T=fo(24); ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','1280x720','-r','24','-i','-','-c:v','libx264','-pix_fmt','yuv420p','-crf','21',out],stdin=subprocess.PIPE)
n=len(L); N=220; at=set(np.linspace(0,n-1,N).astype(int)); w=max(2,int(round(.62*k)))
def shot():
    q=im.resize((1280,720),Image.LANCZOS); e=ImageDraw.Draw(q); e.text((28,22),title,font=T,fill=(14,26,33)); e.text((28,56),f'warstwa {i+1} z {n}   wysokość {z:.1f} mm'.replace('.',','),font=fo(18),fill=(70,84,92)); e.rectangle((28,696,1252,702),fill=(205,211,210)); e.rectangle((28,696,28+1224*(i+1)/n,702),fill=(238,143,47)); return q
for i,(z,c) in enumerate(L):
    base=hi if lz>18 and z<=.91 else low if z<=lz+.01 else hi
    for t,pp in sorted(c,key=lambda q:'xternal' in q[0] or 'verhang' in q[0]):
        q=(np.array(pp)-500)@R.T; X=(q[:,0]-cx)*k+W/2; Y=H*.93-((q[:,1]*np.sin(el)-y0)+z*np.cos(el))*k
        if 'xternal' in t or 'verhang' in t:
            dq=np.diff(np.array(pp),axis=0); s=np.abs(dq[:,1])/(np.hypot(*dq.T)+1e-9); m=.70+.22*s
            for j in range(len(m)): d.line((X[j],Y[j],X[j+1],Y[j+1]),fill=tuple(int(v) for v in base*m[j]),width=w)
        else: d.line(list(zip(X,Y)),fill=tuple(int(v) for v in (inf if 'Internal' in t else base*.97)),width=w)
    if i in at:
        for _ in range(1): ff.stdin.write(shot().tobytes())
q=shot(); q.save(out[:-4]+'.png')
for _ in range(60): ff.stdin.write(q.tobytes())
ff.stdin.close(); ff.wait()
