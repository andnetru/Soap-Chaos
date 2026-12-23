const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
let b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true}),errors=[];
 p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e);console.error(e)});
 await p.goto(require('node:url').pathToFileURL(__dirname+'/assets/index.html').href);
 await p.click('#play');await p.click('#skipGuide');
 await p.click('#site');await p.locator('#choices button').nth(5).tap();
 const cdp=await p.context().newCDPSession(p);
 const touch=async(type,...pts)=>cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:pts.map(([x,y],id)=>({x,y,id:id+1}))});
 const at=()=>p.evaluate(()=>{let q=rinser.position.clone().project(cam);return [(1+q.x)*innerWidth/2,(1-q.y)*innerHeight/2]});
 const state=()=>p.evaluate(()=>[locationId,jetPicked,jetReady(),showerOn,beads.length,sprayPose.x,sprayPose.z,sprayPose.yaw,jetDir.x,jetDir.z]);
 let [x,y]=await at();await touch('Start',[x,y]);await touch('Move',[x-89,y-12]);await p.waitForTimeout(420);
 let d=await state();console.log('Drag',d);assert.ok(d[1]&&d[2]&&d[4]>0&&d[5]<1.05);
 await touch('Start',[x-89,y-12],[x+50,y+57]);await touch('Move',[x-90,y-12],[x+60,y+47]);
 let rotated=await state();console.log('Aim',rotated);assert.ok(rotated[8]>.71);
 await touch('End');await p.waitForTimeout(180);assert.equal((await state())[2],false);
 let q=await p.locator('#aimJet').boundingBox();assert.ok(q);
 await touch('Start',[q.x+21,q.y+21]);await touch('Move',[x-219,y+90]);await touch('End');
 let aimed=await state();console.log('One finger',aimed);assert.ok(aimed[8]<-.52&&!aimed[2]);
 await p.locator('#returnHead').tap();let home=await state();assert.equal(home[5],2.33);
 await p.locator('#top').tap();await p.waitForFunction(()=>angle>1.077);
 let pos=await at();await touch('Start',pos);await touch('Move',[pos[0]-91,pos[1]+48]);await touch('End');let top=await state();console.log('Volume',top);assert.ok(top[6]>.5);
 await p.locator('#shower').tap();assert.equal((await state())[3],true);
 await p.evaluate(()=>{let r=pack();openRoom(4);if(sprayPose.z!==0||showerOn)throw Error('rooms not independent');unpack(r)});
 assert.equal((await state())[6],top[6]);
 await p.evaluate(()=>{openRoom(5);redraw()});
 let button=await p.evaluate(()=>{let q=flushKey.position.clone().project(cam);return [(1+q.x)*innerWidth/2,(1-q.y)*innerHeight/2]});
 await p.touchscreen.tap(...button);assert.ok(await p.evaluate(()=>draining));
 console.log(await p.evaluate(()=>{
  playing=false;const logs=[];
  for(let lvl of [0,1,2]){
   config.level=lvl;config.detail=!!lvl;config.refraction=lvl===2;openRoom(5);flush();
   for(let i=0;i<93;i++)step(1/60);
   const inner=beads.filter(p=>p.basin&&basinDist(p.x,p.z)<.95);
   const outer=beads.filter(p=>p.basin&&basinDist(p.x,p.z)>1.55);
   const flow=outer.reduce((a,p)=>a+p.x*p.w-p.z*p.u,0)/outer.length;
   let dip=Math.max(...outer.map(p=>p.y))-Math.max(...inner.map(p=>p.y),base);
   for(let i=0;i<175;i++)step(1/60);
   logs.push([lvl,inner.length,outer.length,flow,dip,beads.length]);
   if(!(outer.length>100&&flow>1&&dip>.49&&beads.length<8&&!draining))throw Error('whirlpool '+JSON.stringify(logs))
  }return logs
 }));assert.deepEqual(errors,[])
}finally{await b.close()}
})()

