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
 atlas.width=size*10;atlas.height=size*18;tmp.width=tmp.height=res;
 const ctx=atlas.getContext('2d'),read=tmp.getContext('2d',{willReadFrequently:true});
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
 renderer.setSize(res,res);
 const studio=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,.1,80);
 for(let m of scene.children)if(m.isLight)studio.add(m.clone());
 let key=new T.DirectionalLight(0xffeed9,.51);key.position.set(1,5,4);studio.add(key);
 for(let slot=0;slot<179;slot++){
  seed();const root=group(studio);
  let tilt=.39,yaw=-.37,roll=0;
  if(slot>=166&&slot<171){
   let g=tools[17+slot-166].clone();g.visible=true;g.rotation.set(0,0,0);g.position.set(0,0,0);root.add(g);roll=-.49;tilt=.31
  }else if(slot>=140&&slot<158){
   let j=slot<146?placeDish(slot-140+7,0):useVessel(slot-146+40,0);
   updateJar(j);if(beads.length)column23(j,beads)||bakeVessel(j,beads);
   let item=j.g.clone();item.position.set(0,0,0);root.add(item);yaw=.28;tilt=slot<146?.41:.16
  }else if(slot>=116&&slot<120){
   let g=tools[slot-116+13].clone();g.visible=true;g.position.set(0,0,0);g.rotation.set(0,0,0);root.add(g);roll=-.49;tilt=.42
  }else if(slot>=110&&slot<116){
   let j=useVessel(slot-110+34,0);updateJar(j);column23(j,beads)||bakeVessel(j,beads);let item=j.g.clone();item.position.set(0,0,0);root.add(item);yaw=.19;tilt=.17
  }else if(slot===98){const fan=tools[DRYER].clone();fan.getObjectByName("air").removeFromParent();fan.visible=true;fan.position.set(0,0,0);fan.rotation.set(0,0,0);root.add(fan);tilt=.2;yaw=-.48;roll=-.08}else if(slot>=88&&slot<98){root.add(buildKit({k:slot-56}));tilt=.25;yaw=.35}else if(slot>=100||slot<27||slot===64||slot===65||slot>=79&&slot<=81){
   const k=slot>=171?slot-171+80:slot>=158?slot-158+72:slot>=120?slot-120+52:slot>=100?slot-100+42:slot>=79?slot-50:slot>=64?slot-37:slot;
   spawn(k,0);
   if(liquid(k)||k===28){
    let drops=[[0,0,.37],[.06,.22,.295],[.14,.4,.21],[.20,.57,.13],[.225,.68,.079]];
    if(k>=72&&k<76){drops[1][0]=.02;drops[2][0]=.02;drops[3][0]=.021;drops[4][0]=.021}if(k!==0)drops.push([-.545,.49,.21],[.61,-.15,.202]);
    sheet.build(drops.map(([x,y,r])=>({x,y:y+3,z:0,r,c:new T.Color(colors[k])})));
    if(k>=72&&k<76){
     let art=group(root),col=paint(colors[k]);let line=paint(k===73?0x101c38:0xffffff);
     if(k===72){ring(art,0,.52,.039,col);art.rotation.x=1.35}
     if(k===73){let back=ball(art,0,0,-.17,.449,line,.48,.12);back.rotation.z=-.2}
     if(k===74)for(let i=0;i<3;i++){let band=ring(art,-.21+i*.16,.364,.038,paint([0xffae81,0x77ffd8,0xff8ad9][i]));band.rotation.z=-.31}
     if(k===75){mesh(art,new T.OctahedronGeometry(.32),col,.42,.49,.1)}
    }
    const shape=sheet.skin.clone();shape.position.y=-3;root.add(shape);tilt=.08;yaw=0;
   }else{
    if(parts.length>1){
     let num=Math.min(parts.length,k===71?6:k===2||k===42?18:k>=42?16:k===7?16:k===10?3:9);parts.length=num;
     parts.forEach((p,i)=>{
      let r=p.r,a=i*2.4,d=r*Math.sqrt(i)*1.48;
      if(k===71)d*=1.33;p.x=d*cos(a);p.z=d*sin(a);p.y=(1-i/num)*r*1.35;
      if(k===10){p.x=(i-1)*.38;p.y=i===1?.2:0;p.z=0;p.a=.2*i}
      if(k===7){p.r=.14-.006*i;p.x=.127*Math.sqrt(i)*cos(a);p.z=.127*Math.sqrt(i)*sin(a);p.y=.21-i*.016}
     });
    }
    displayParts();for(let m of batches)if(m.count){let c=m.clone();c.boundingBox=c.boundingSphere=null;root.add(c)}
    for(let o of shards.values())root.add(o.clone());
    tilt=parts.length>1?.89:.5;yaw=-.56;roll=-.13;
   }
  }else if(slot<37||slot===66||slot===67){
   let i=slot>=66?slot-56:slot-27,g=tools[i].clone();g.visible=true;g.position.set(0,0,0);g.rotation.set(0,0,0);root.add(g);roll=i===7||i===4?0:-.59;yaw=i===2?-.15:.28;tilt=i===2?.65:.28;if(i===2)roll=.58;
  }else if(slot===57){
   let machine=placeLab(2,0),vessel=placeLab(0,-2);rig.input=rig.output=vessel;updateJar(machine);updateJar(vessel);drawRig();
   for(let h of hoses){let copy=h.root.clone();copy.visible=true;root.add(copy)}
  }else{
   let j=slot===99?useVessel(silverID,0):slot===68?placeDish(6,0):slot>=82?useVessel(slot-55,0):slot>=69?useVessel(slot-52,0):slot<54?useVessel(slot-37,0):slot<58?placeLab(slot-54,0):placeDish(slot-58,0);
   updateJar(j);if(beads.length)column23(j,beads)||bakeVessel(j,beads);
   const item=j.g.clone();item.position.set(0,0,0);root.add(item);yaw=slot===38?-.3:.19;tilt=slot>=58&&slot<69?.46:.19;
  }
  root.rotation.set(tilt,yaw,roll,'ZXY');root.updateMatrixWorld(true);
  let box=new T.Box3().setFromObject(root),center=box.getCenter(new T.Vector3()),dims=box.getSize(new T.Vector3());
  let span=Math.max(dims.x,dims.y)*.55;if(slot===65||slot<27&&liquid(slot)||slot>=171&&slot!==175||slot>=158&&slot<162){span=.85;center.set(0,.15,0)}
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
  ctx.drawImage(tmp,l,t,r-l+1,b-t+1,slot%10*size+(size-w)/2,Math.floor(slot/10)*size+(size-h)/2,w,h);
  ctx.restore();studio.remove(root);
 }
 renderer.dispose();return atlas.toDataURL('image/webp',.94).split(',')[1]
 });
 fs.writeFileSync(__dirname+'/assets/items.webp',Buffer.from(png,'base64'));
 }finally{await browser.close()}
})();


