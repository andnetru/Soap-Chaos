const {chromium}=require('playwright');
(async()=>{let b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});try{
let p=await b.newPage({viewport:{width:1100,height:540},hasTouch:true});p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
await p.goto('file:///'+__dirname.replaceAll('\\','/')+'/assets/index.html');

let assert=require('node:assert/strict'),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
await p.setViewportSize({width:800,height:380});
const cdp=await p.context().newCDPSession(p);
const touch=async(type,...pts)=>cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:pts.map(([x,y],id)=>({x,y,id:id+1}))});
let tap=sel=>p.locator(sel).first().tap();let status=()=>p.evaluate(()=>[locationId,jars.length,savedShelf.length,!!savedShelf[0]?.pinned,tapOn]);let at=()=>p.evaluate(()=>{let j=jars[0],q=new T.Vector3(j.x,j.y,j.z).project(cam);return [(1+q.x)*innerWidth/2,(1-q.y)*innerHeight/2]});
async function pull22(sel,x){
 await p.waitForTimeout(380);let box=await p.locator(sel).first().boundingBox();let a=[box.x+box.width*.5,box.y+box.height*.52];await touch('Start',a);await touch('Move',[x,113]);await touch('End')
}
await tap('#play');await tap('#skipGuide');await tap('#wareTab');await pull22('#row button',599);await p.waitForTimeout(430);let [x,y]=await at();
await touch('Start',[x,y]);await touch('Start',[x,y],[x+49,y]);await touch('Move',[x,y],[x+39,y-31]);await p.waitForTimeout(240);let a=await p.evaluate(()=>jars[0].ta);await touch('End');console.log('tilt',a);assert.ok(Math.abs(a)>.42);
await p.waitForTimeout(680);[x,y]=await at();await touch('Start',[x,y]);await touch('Move',[398,368]);await p.waitForTimeout(320);await touch('End');assert.equal((await status())[1],1);
await p.waitForTimeout(390);[x,y]=await at();await touch('Start',[x,y]);await touch('Move',[403,364]);await p.waitForTimeout(1250);await touch('End');console.log(await status());assert.deepEqual(await status(),[0,0,1,false,false]);
await tap('#site');await tap('#choices button:nth-child(2)');await tap('#pull');await tap('#savedTab');
let q=await p.locator('.savedCard').first().boundingBox();let pt=[q.x+q.width/2,q.y+q.height/2];
async function pin(){for(let i=0;i<2;i++){await touch('Start',pt);await touch('End');await p.waitForTimeout(77)}}
await pin();console.log(await status());assert.equal((await status())[3],true);
await pull22('.savedCard',594);await p.waitForTimeout(680);assert.deepEqual(await status(),[1,1,1,true,false]);await tap('#pull');await tap('#savedTab');await p.waitForTimeout(370);await pin();await pull22('.savedCard',149);await p.waitForTimeout(740);
assert.deepEqual(await status(),[1,2,0,false,false]);await tap('#site');await tap('#choices button:nth-child(4)');assert.deepEqual(await status(),[3,0,0,false,false]);await tap('#site');await tap('#choices button:nth-child(2)');assert.deepEqual(await status(),[1,2,0,false,false]);assert.deepEqual(errors,[]);console.log('touch OK')
}finally{await b.close()}})()


