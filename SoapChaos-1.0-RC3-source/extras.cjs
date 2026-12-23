// Offline catalogue photographer. Run with Node + Playwright and Edge.
const fs=require('node:fs'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const page=await browser.newPage();
 page.on('pageerror',console.error);
 page.on('console',m=>{if(m.type()==='error')console.error(m.text())});
 await page.addInitScript(()=>{let seed=328;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)});
 await page.goto(require('node:url').pathToFileURL(__dirname+'/assets/index.html').href);
 await page.click('#play');
 const png=await page.evaluate(()=>{
 playing=false;drawer(false);openRoom(3);config.detail=true;config.refraction=true;gu.ref.value=false;sheet.skin.material.uniforms.optics.value=false;
 const size=160,res=410;
 const atlas=document.createElement('canvas'),tmp=document.createElement('canvas');
 atlas.width=size*6;atlas.height=size*4;tmp.width=tmp.height=res;
 const ctx=atlas.getContext('2d'),read=tmp.getContext('2d',{willReadFrequently:true});
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
 renderer.setSize(res,res);
 const studio=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,.1,80);
 for(let m of scene.children)if(m.isLight)studio.add(m.clone());
 let key=new T.DirectionalLight(0xffeed9,.51);key.position.set(1,5,4);studio.add(key);
 signal22.mode='full';for(let slot=0;slot<22;slot++){
  seed();const root=group(studio);
  let tilt=.39,yaw=-.37,roll=0;
  if(slot<10){
    let j;if(slot<5)j=cosmicBottle22(slot,0,0);else{let [name,color,props]=extraFood22[slot-5];j=own21({name,fluid:{...properties(1),color,...props}},0,0)}
    updateJar(j);column23(j,beads)||bakeVessel(j,beads);let item=j.g.clone();item.position.set(0,0,0);root.add(item);yaw=.08;tilt=.155
  }else{
    let bar=slot<16,col=(bar?metals22:gems22)[bar?slot-10:slot-16][1];
    let material=new T.MeshPhongMaterial({color:col,shininess:27,specular:0xa9d2fa,flatShading:true});
    mesh(root,solids22[bar?'bar':'gem'],material);tilt=.42;yaw=bar?-.55:.3;roll=bar?0:-.29
  }
  root.rotation.set(tilt,yaw,roll,'ZXY');root.updateMatrixWorld(true);
  let box=new T.Box3().setFromObject(root),center=box.getCenter(new T.Vector3()),dims=box.getSize(new T.Vector3());
  let span=Math.max(dims.x,dims.y)*.55;
  eye.position.copy(center);eye.position.z+=25;eye.left=eye.bottom=-span;eye.right=eye.top=span;eye.updateProjectionMatrix();renderer.render(studio,eye);
  read.clearRect(0,0,res,res);read.drawImage(renderer.domElement,0,0);
  const a=read.getImageData(0,0,res,res).data;
  let l=res,r=0,t=res,b=0;
  for(let y=0;y<res;y++)for(let x=0;x<res;x++)if(a[(y*res+x)*4+3]>8){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
  if(r<=l||b<=t)throw Error('Empty item '+slot);
  const scale=(size-14)/Math.max(r-l,b-t),w=(r-l+1)*scale,h=(b-t+1)*scale;
  ctx.imageSmoothingQuality='high';
  ctx.save();
  ctx.shadowColor='rgba(12,44,72,.38)';ctx.shadowBlur=6;ctx.shadowOffsetY=4;
  ctx.filter='saturate(1.2) contrast(1.07)';
  if(slot===158){ctx.shadowColor="#29fbaa";ctx.shadowBlur=14}if(slot===7||slot===38||slot>=54&&slot<=63||slot===68){
   ctx.shadowColor='rgba(15,61,73,.72)';ctx.shadowBlur=4;ctx.shadowOffsetY=1.6;
  }
  ctx.drawImage(tmp,l,t,r-l+1,b-t+1,slot%6*size+(size-w)/2,Math.floor(slot/6)*size+(size-h)/2,w,h);
  ctx.restore();studio.remove(root);
 }
 renderer.dispose();return atlas.toDataURL('image/webp',.94).split(',')[1]
 });
 fs.writeFileSync(__dirname+'/assets/extra22.webp',Buffer.from(png,'base64'));
 }finally{await browser.close()}
})();


