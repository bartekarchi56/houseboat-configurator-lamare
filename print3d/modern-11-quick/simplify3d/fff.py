import re,xml.dom.minidom as X
B=open('tpl/Simplify3D/Single Extruder/MakerGear M3 SE.fff').read(); B=re.sub(r'  <autoConfigure(Material|Quality|Extruders).*?</autoConfigure\1>\n','',B,flags=re.S)
B=re.sub(r'  <extruder name.*?</extruder>\n','@EX@',B,count=1,flags=re.S); assert '<extruder ' not in B
B=re.sub(r'(  <temperatureController.*?</temperatureController>\n)+','@TC@',B,flags=re.S); B=re.sub(r'  <fanSpeed>.*?</fanSpeed>\n','@FAN@',B,flags=re.S)
def make(fn,name,noz,wd,ret,lift,t1,t2,fan,inf,skirt,bed,start,post=''):
    s=B
    def S(t,v):
        nonlocal s; s,n=re.subn(rf'<{t}>[^<]*</{t}>',lambda m:f'<{t}>{v}</{t}>',s); assert n==1,(t,n)
    s=re.sub(r'<profile name="[^"]*" version="[^"]*"',f'<profile name="{name}" version="2026-12-27 12:00:00"',s)
    s=s.replace('@EX@',f'''  <extruder name="A30">
    <toolheadNumber>0</toolheadNumber>
    <diameter>{noz}</diameter>
    <autoWidth>0</autoWidth>
    <width>{wd}</width>
    <extrusionMultiplier>0.96</extrusionMultiplier>
    <useRetract>1</useRetract>
    <retractionDistance>{ret}</retractionDistance>
    <extraRestartDistance>0</extraRestartDistance>
    <retractionZLift>{lift}</retractionZLift>
    <retractionSpeed>2280</retractionSpeed>
    <useCoasting>0</useCoasting>
    <coastingDistance>0.1</coastingDistance>
    <useWipe>0</useWipe>
    <wipeDistance>5</wipeDistance>
  </extruder>
''')
    tc=lambda n,k,h,sp:f'''  <temperatureController name="{n}">
    <temperatureNumber>{k}</temperatureNumber>
    <isHeatedBed>{h}</isHeatedBed>
    <relayBetweenLayers>0</relayBetweenLayers>
    <relayBetweenLoops>0</relayBetweenLoops>
    <stabilizeAtStartup>1</stabilizeAtStartup>
'''+''.join(f'    <setpoint layer="{a}" temperature="{b}"/>\n' for a,b in sp)+'  </temperatureController>\n'
    s=s.replace('@TC@',tc('Primary Extruder',0,0,((1,t1),(2,t2)))+tc('Bed',1,1,((1,60),))).replace('@FAN@',f'  <fanSpeed>\n    <setpoint layer="1" speed="0"/>\n    <setpoint layer="2" speed="{fan}"/>\n  </fanSpeed>\n')
    for t,v in dict(printMaterial='',printQuality='',printExtruders='',primaryExtruder=0,layerHeight=.3,topSolidLayers=4,bottomSolidLayers=3,perimeterOutlines=2,printPerimetersInsideOut=1,sequentialIslands=0,spiralVaseMode=0,firstLayerHeightPercentage=100,firstLayerWidthPercentage=100,firstLayerUnderspeed=.5,useRaft=0,useSkirt=1,skirtExtruder=0,skirtLayers=1,skirtOutlines=skirt,skirtOffset=0,usePrimePillar=0,useOozeShield=0,infillExtruder=0,internalInfillPattern='Fast Honeycomb',externalInfillPattern='Rectilinear',infillPercentage=inf,outlineOverlapPercentage=20,infillExtrusionWidthPercentage=100,infillLayerInterval=1,generateSupport=0,adjustSpeedForCooling=1,minSpeedLayerTime=10,minCoolingSpeedSlowdown=25,increaseFanForCooling=0,increaseFanForBridging=1,bridgingFanSpeed=100,use5D=1,relativeEdistances=1,allowEaxisZeroing=1,independentExtruderAxes=0,includeM10123=0,stickySupport=1,applyToolheadOffsets=0,gcodeXoffset=0,gcodeYoffset=0,gcodeZoffset=0,overrideMachineDefinition=1,strokeXoverride=bed[0],strokeYoverride=bed[1],strokeZoverride=bed[2],originOffsetXoverride=0,originOffsetYoverride=0,originOffsetZoverride=0,homeXdirOverride=-1,homeYdirOverride=-1,homeZdirOverride=-1,flipXoverride=1,flipYoverride=-1,flipZoverride=1,overrideFirmwareConfiguration=1,firmwareTypeOverride='RepRap (Marlin/Repetier/Sprinter)',baudRateOverride=115200,overridePrinterModels=0,startingGcode=start,layerChangeGcode='',retractionGcode='',toolChangeGcode='',endingGcode='G91,G1 Z5 F600,G90,M104 S0 ; turn off extruder,M140 S0 ; turn off bed,G28 XY  ; home XY,M106 S0   ;fan off,M84 XYE ; disable motors',postProcessing=post,exportFileFormat='gcode',defaultSpeed=3600,outlineUnderspeed=.65,solidInfillUnderspeed=.8,rapidXYspeed=9000,rapidZspeed=1000,bridgingExtraInflation=0,bridgingExtrusionMultiplier=1,bridgingSpeedMultiplier=.5,useMinPrintHeight=0,useMaxPrintHeight=0,mergeAllIntoSolid=0,externalThinWallType=1,internalThinWallType=2,singleExtrusionMinPrintingWidthPercentage=50,singleExtrusionMaxPrintingWidthPercentage=200,horizontalSizeCompensation=0).items(): S(t,v)
    assert '@' not in s; X.parseString(s); open(f'fff/{fn}.fff','w',newline='\n').write(s); return s
GX="G28,; Wykonanie kreski z 50mm filamentu,G92 E0,G1 X15 Z0.6 F300,G1 F150 X75 E60 Z3,G92 E0,; pressure advance,M572 D0 S0.0,M201 X4100 Y4100 Z200 E4100,M566 X1000 Y1000 Z25 E1000,M204 P1000 T2000,G1 X120 F6000"
MX="G28,; Wykonanie kreski z 50mm filamentu,G92 E0,G1 X15 Z0.1 F300,G1 F150 X75 E60 Z2,G92 E0,; pressure advance,M572 D0 S0.033,M201 X2000 Y2000 Z200 E2000,M566 X600 Y600 Z100 E900,M204 P1000 T1500,G1 X110 F6000"
P='{REPLACE "Z = 1.200" "Z = 1.200\\nM226"},{REPLACE "Z = 19.200" "Z = 19.200\\nM226"}'
g=(625,1020,500); m=(405,460,450)
make('profil-plyta1-GX4-czarny','Modern11 plyta 1 GX4 czarny',.8,.8,.7,.4,225,220,70,6,6,g,GX)
make('profil-plyta2-GX4-bialy-szary-bialy','Modern11 plyta 2 GX4 bialy szary bialy',.8,.8,.7,.4,225,220,70,8,6,g,GX,P)
make('profil-plyty-3-4-5-MX3-czarny','Modern11 plyty 3 4 5 MX3 czarny',.5,.55,.5,.3,225,220,100,20,9,m,MX)
s=make('profil-plyta6-MX3-bialy','Modern11 plyta 6 MX3 bialy',.5,.55,.5,.3,220,210,100,20,9,m,MX)
print(s)
