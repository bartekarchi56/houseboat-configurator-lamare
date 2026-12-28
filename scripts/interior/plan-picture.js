// Floor plan picture for a layout option (assets/layouts): the boat from above, cut open at a height over the floor.
// node scripts/interior/plan-picture.js <port> <model id> "group:option,…" <out.png> [cut height, m]
// then scale to 1000 × 450 and save as webp. PAGE_LIB: another test page helper than scripts/look/lib.js
const L=require(process.env.PAGE_LIB||'../look/lib'),fs=require('fs');(async()=>{const [,,port,n,sel,out,camH]=process.argv;const s=await L.serve(+port);const {b,p,log}=await L.open(+port,'#m='+n,{q:'?quality=high&look=plain&lang=en',vp:{width:900,height:500},scene:'studio'});
for(const x of sel.split(',').filter(Boolean)){await p.evaluate(x=>configurator.cfg.select(...x.split(':')),x);await p.waitForTimeout(900)}
await p.waitForTimeout(1500);
const r=await p.evaluate(async H0=>{const S=configurator.stage,T=S.THREE,R=S.renderer,W=2000,H=900,cam=S.camera;
const box=new T.Box3().setFromObject(S.boatRoot),c=box.getCenter(new T.Vector3()),sz=box.getSize(new T.Vector3());
let floor=0;S.boatRoot.traverse(o=>{if(o.isMesh&&o.material.name==='MAT_Floor'&&o.visible){const f=new T.Box3().setFromObject(o);if(f.max.y>.5)floor=f.max.y}});
const pl=new T.Plane(new T.Vector3(0,-1,0),floor+H0);R.localClippingEnabled=true;
S.boatRoot.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material)){if(m.name==='MAT_Deck'&&!m.userData.dim){m.userData.dim=1;m.color.multiply(new T.Color().setRGB(.33,.38,.5))}m.clippingPlanes=[pl];m.clipShadows=true;m.needsUpdate=true}});
R.shadowMap.needsUpdate=true;S.composer.setPixelRatio(1);R.setPixelRatio(1);S.composer.setSize(W,H);R.setSize(W,H,false);
cam.clearViewOffset?.();cam.aspect=W/H;cam.fov=15;const d=(sz.x*1.12/2)/(Math.tan(7.5*Math.PI/180)*W/H);cam.position.set(c.x,floor+H0*.5+d,c.z);cam.up.set(0,0,1);cam.lookAt(c.x,0,c.z);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
for(let i=0;i<3;i++)S.composer.render(.016);const url=R.domElement.toDataURL('image/png');cam.up.set(0,1,0);return {url,floor,sz:sz.toArray()}},+(camH||1.45));
fs.writeFileSync(out,Buffer.from(r.url.split(',')[1],'base64'));delete r.url;console.log(JSON.stringify(r),log.filter(x=>!/GPU stall|model check/.test(x)).slice(0,3));await b.close();s.close()})().catch(e=>{console.log(e.message.slice(0,400));process.exit(1)})
