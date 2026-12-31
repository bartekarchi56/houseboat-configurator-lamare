// Floor plan pictures for the layout options (assets/layouts): the boat from above, cut open at a height over the floor,
// the cut walls filled solid.
// node scripts/interior/plan-picture.js <port> <model id> <out folder> [cut height, m] [layout ids, comma separated]
// writes <layout id>.png (2000 × 900) for every layout with a picture; scale to 1800 × 810 and save as webp.
// Modern 10 "two" needs 1.45: lower, the cut goes through the upper bunks.
// AO=0: without the soft shading in corners (from far above it can draw a dotted line across the middle of the picture; look for it).
// PAGE_LIB: another test page helper than scripts/look/lib.js. LIST=1 also prints which parts are cut.
const L=require(process.env.PAGE_LIB||'../look/lib'),fs=require('fs');
(async()=>{
  const [,,port,id,out,cut,only]=process.argv; const s=await L.serve(+port);
  const {b,p,log}=await L.open(+port,'#m='+id,{q:'?quality=high&look=plain&lang=en',vp:{width:900,height:500},scene:'studio'});
  const settle=async()=>{await p.waitForTimeout(700);await p.waitForFunction(()=>!document.querySelector('.model-busy')&&!configurator.later);await p.waitForTimeout(1500)};
  // the same standard look on every boat: bright interior, oak deck
  const plans=await p.evaluate(()=>{const c=configurator.cfg,g=(k)=>c.model.groups.find(x=>x.id===k);
    if(g('style'))c.select('style','bright'); if(g('terrace')?.options.some(o=>o.id==='pcv-vintage-oak'))c.select('terrace','pcv-vintage-oak');
    return g('layout').options.filter(o=>o.plan).map(o=>[o.id,o.plan])});
  for(const [lay,file] of plans){ if(only&&!only.split(',').includes(lay))continue;
    await p.evaluate(l=>configurator.cfg.select('layout',l),lay); await settle();
    if(process.env.AO==='0')await p.evaluate(()=>Object.defineProperty(configurator.stage.gtao,'enabled',{get:()=>false,set(){},configurable:true}));
    const r=await p.evaluate(([H0,LIST])=>{
      const S=configurator.stage,T=S.THREE,R=S.renderer,W=2000,H=900,cam=S.camera,root=S.boatRoot;
      const shown=o=>{for(let q=o;q;q=q.parent)if(!q.visible)return false;return true};
      root.updateMatrixWorld(true);
      const box=new T.Box3().setFromObject(root),c=box.getCenter(new T.Vector3()),sz=box.getSize(new T.Vector3());
      let floor=0; root.traverse(o=>{if(o.isMesh&&shown(o)&&[].concat(o.material)[0].name==='MAT_Floor'){const f=new T.Box3().setFromObject(o);if(f.max.y>.5&&f.max.y<2)floor=Math.max(floor,f.max.y)}});
      const Y=floor+H0;

      /* ---- the cut: outlines of walls and of furniture at height Y, with the side they face ---- */
      const WALL=/Ściany|INT_Wall|MAT_Bath_Wall|MAT_Kitchen_Wall|_Wall|Wall_|EXT_|Słupy/i, NOT=/Szkło|Glass|Curtain|Plisse|Venetian|Handle|Socket|Door_Leaf|ANIM_/i;
      const segs={wall:[],box:[]},cutBy=new Map(),A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),N=new T.Vector3(),E=new T.Vector3();
      root.traverse(o=>{ if(!o.isMesh||!shown(o)||!o.geometry.attributes.position)return;
        const g=o.geometry,P=g.attributes.position,I=g.index,mats=[].concat(o.material),bb=new T.Box3().setFromObject(o); if(bb.min.y>Y||bb.max.y<Y)return;
        const n=I?I.count:P.count,at=i=>I?I.getX(i):i,flip=o.matrixWorld.determinant()<0?-1:1;
        const groups=g.groups.length&&Array.isArray(o.material)?g.groups:[{start:0,count:n,materialIndex:0}];
        let path=''; for(let q=o;q&&q!==root;q=q.parent)path+='/'+q.name;
        for(const gr of groups){const m=mats[gr.materialIndex||0],key=path+' '+m.name; if(NOT.test(key)||m.transparent&&m.opacity<.9)continue;
          const kind=WALL.test(key)?'wall':'box';let k=0;
          for(let i=gr.start;i<Math.min(n,gr.start+gr.count);i+=3){
            A.fromBufferAttribute(P,at(i)).applyMatrix4(o.matrixWorld);B.fromBufferAttribute(P,at(i+1)).applyMatrix4(o.matrixWorld);C.fromBufferAttribute(P,at(i+2)).applyMatrix4(o.matrixWorld);
            const v=[A,B,C],q=[];for(let j=0;j<3;j++){const a=v[j],d=v[(j+1)%3];if((a.y>Y)!==(d.y>Y)){const t=(Y-a.y)/(d.y-a.y);q.push([a.x+(d.x-a.x)*t,a.z+(d.z-a.z)*t])}}
            if(q.length<2)continue;N.subVectors(B,A).cross(E.subVectors(C,A)).multiplyScalar(flip);const l=Math.hypot(N.x,N.z);if(!l)continue;
            segs[kind].push([q[0][0],q[0][1],q[1][0],q[1][1],N.x/l,N.z/l]);k++}
          if(k){const e=kind+' | '+o.name+' | '+m.name;cutBy.set(e,(cutBy.get(e)||0)+k)}}});

      /* Inside a part: from the first face that looks back to the last one that looks forward, along both directions of the plan.
         Panels on a wall (bathroom, kitchen) count as part of it, also with a small gap behind them. */
      const G=.004,x0=box.min.x-.05,z0=box.min.z-.05,nx=Math.ceil((sz.x+.1)/G),nz=Math.ceil((sz.z+.1)/G);
      const fill=(list,max)=>{const M=new Uint8Array(nx*nz);
        for(const dir of [0,1]){const lines=Array.from({length:dir?nx:nz},()=>[]);
          for(const q of list){const [u1,v1,u2,v2,nu]=dir?[q[1],q[0],q[3],q[2],q[5]]:[q[0],q[1],q[2],q[3],q[4]];if(Math.abs(nu)<.05)continue;
            const o0=dir?x0:z0,a=Math.min(v1,v2),e=Math.max(v1,v2);
            for(let i=Math.max(0,Math.ceil((a-1e-4-o0)/G-.5));i<=Math.min(lines.length-1,Math.floor((e+1e-4-o0)/G-.5));i++){const v=o0+(i+.5)*G,t=Math.abs(v2-v1)<1e-9?0:Math.min(1,Math.max(0,(v-v1)/(v2-v1)));lines[i].push([u1+(u2-u1)*t,nu>0?1:-1])}}
          lines.forEach((l,i)=>{l.sort((a,d)=>a[0]-d[0]);let k=0,a=null,d=null,n=0;
            const put=()=>{if(a===null||d===null||d-a>=max)return;const o0=dir?z0:x0;for(let j=Math.max(0,Math.round((a-o0)/G));j<Math.min(dir?nz:nx,Math.round((d-o0)/G));j++)M[dir?j*nx+i:i*nx+j]|=1<<dir};
            for(;k<l.length;k++){const [u,f]=l[k];
              if(f<0){if(d!==null&&(n<=0?u-d>.11:u-a>=max)){put();a=d=null}else if(d===null&&a!==null&&u-a>=max)a=null;if(a===null){a=u;n=0}n++}
              else if(a!==null&&u-a<max){d=u;n--}}
            put()})}
        return M};
      const wall=fill(segs.wall,.45),both=fill(segs.box,1.2);
      // small gaps with wall on all four sides (where an inner wall meets the outer one) belong to the wall
      const near=(d,step,lim)=>{const D=new Uint8Array(nx*nz),out=lim/G;for(let i=0;i<nx*nz;i++)D[i]=255;
        const go=(i,e)=>{const q=i-step;D[i]=wall[i]?0:Math.min(255,(e?255:D[q])+1)};
        if(d>0)for(let z=0;z<nz;z++)for(let x=0;x<nx;x++)go(z*nx+x,step===1?x===0:z===0);else for(let z=nz-1;z>=0;z--)for(let x=nx-1;x>=0;x--)go(z*nx+x,step===-1?x===nx-1:z===nz-1);
        return i=>D[i]<out};
      {const l=near(1,1,.25),r=near(-1,-1,.25),u=near(1,nx,.25),d=near(-1,-nx,.25),add=[];for(let i=0;i<nx*nz;i++)if(!wall[i]&&l(i)&&r(i)&&u(i)&&d(i))add.push(i);for(const i of add)wall[i]=1}
      const cv=document.createElement('canvas');cv.width=nx;cv.height=nz;const g2=cv.getContext('2d'),im=g2.createImageData(nx,nz);
      for(let i=0;i<nx*nz;i++){const w=wall[i],f=both[i]===3;if(w||f){im.data.set(w?[66,70,75,255]:[222,220,216,255],i*4)}}
      g2.putImageData(im,0,0);
      const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;
      const cap=new T.Mesh(new T.PlaneGeometry(nx*G,nz*G),new T.MeshBasicMaterial({map:tx,transparent:true,toneMapped:false,depthTest:false})),top=new T.Scene();
      cap.rotation.x=-Math.PI/2;cap.position.set(x0+nx*G/2,Y+.001,z0+nz*G/2);top.add(cap);

      /* ---- the picture ---- */
      const scraps=[];root.traverse(o=>{if(o.isMesh&&o.visible){const b=new T.Box3().setFromObject(o);if(b.min.y>Y-.15&&b.min.y<Y){o.visible=false;scraps.push(o)}}});   // light strips and lamp ends just under the cut
      const pl=new T.Plane(new T.Vector3(0,-1,0),Y);R.localClippingEnabled=true;
      root.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material)){
        if(m.name==='MAT_Deck'){m.userData.planBase??=m.color.clone();m.color.copy(m.userData.planBase).multiply(new T.Color().setRGB(.33,.38,.5))}   // darker, so the rooms stand out
        m.clippingPlanes=[pl];m.clipShadows=true;m.needsUpdate=true}});
      const keep=[cam.aspect,cam.fov];
      R.shadowMap.needsUpdate=true;S.composer.setPixelRatio(1);R.setPixelRatio(1);S.composer.setSize(W,H);R.setSize(W,H,false);
      cam.clearViewOffset();cam.aspect=W/H;cam.fov=15;const d=(sz.x*1.12/2)/(Math.tan(7.5*Math.PI/180)*W/H);
      cam.position.set(c.x,floor+H0*.5+d,c.z);cam.up.set(0,0,1);cam.lookAt(c.x,0,c.z);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
      for(let i=0;i<3;i++)S.composer.render(.016);R.setRenderTarget(null);R.autoClear=false;R.render(top,cam);R.autoClear=true;const url=R.domElement.toDataURL('image/png');
      scraps.forEach(o=>{o.visible=true});cam.up.set(0,1,0);[cam.aspect,cam.fov]=keep;cam.updateProjectionMatrix();
      return {url,floor,cut:LIST?[...cutBy].map(([k,v])=>k+' '+v):0}},[+(cut||1.35),!!process.env.LIST]);
    fs.writeFileSync(`${out}/${lay}.png`,Buffer.from(r.url.split(',')[1],'base64'));console.log(id,lay,file,r.floor.toFixed(3));if(r.cut)console.log(r.cut.join('\n'))}
  console.log(log.filter(x=>!/GPU stall|model check/.test(x)).slice(0,3));await b.close();s.close()})().catch(e=>{console.log(e.message.slice(0,500));process.exit(1)})
