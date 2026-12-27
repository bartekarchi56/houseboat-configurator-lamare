# profiles for the two separate prints, made from the plate 1 profile: osobno_fff.py profil-plyta1-GX4-czarny.fff out-dir
import re,sys,xml.dom.minidom as X
B=open(sys.argv[1]).read()
for fn,name,ch in (('profil-plyta1a-plywaki','Modern11 1a plywaki GX4',dict(skirtOffset=4,skirtOutlines=2)),('profil-plyta1b-dach','Modern11 1b dach GX4',dict(skirtOffset=0,skirtOutlines=6))):
    s,n=re.subn(r'<profile name="[^"]*"',f'<profile name="{name}"',B); assert n==1
    for t,v in dict(ch,firstLayerUnderspeed=.4,infillPercentage=6).items(): s,n=re.subn(rf'<{t}>[^<]*</{t}>',f'<{t}>{v}</{t}>',s); assert n==1,t
    a='<setpoint layer="1" temperature="60"/>'; assert s.count(a)==1; s=s.replace(a,'<setpoint layer="1" temperature="65"/>\n    <setpoint layer="2" temperature="60"/>')
    X.parseString(s); open(f'{sys.argv[2]}/{fn}.fff','w',newline='\n').write(s)
