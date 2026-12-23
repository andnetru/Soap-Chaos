const {chromium}=require('playwright');
(async()=>{let b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});try{
let p=await b.newPage({viewport:{width:1100,height:540},hasTouch:true});p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
await p.goto('file:///'+__dirname.replaceAll('\\','/')+'/assets/index.html');
let snap=async n=>p.waitForTimeout(200);const assert=require('node:assert/strict');let n=0
p.setDefaultTimeout(4800);await p.setViewportSize({width:800,height:380});
const cdp=await p.context().newCDPSession(p);
const touch=async(type,...pts)=>cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:pts.map(([x,y],id)=>({x,y,id:id+1}))});
await p.click('#play');await snap('newgame13');
let at=await p.evaluate(()=>{drawer(false);$('skipGuide').click();openRoom(3);let j=useVessel(0,-4);for(let i=0;i<55;i++)step(1/60);redraw();let q=new T.Vector3(j.x,j.y,j.z).project(cam);return [(1+q.x)*innerWidth/2,(1-q.y)*innerHeight/2]});
await touch('Start',at);let move=[343,115];await touch('Move',move);await p.waitForTimeout(170);await snap('carried');
for(let id of ['mode','lid','lid','mode']){
 let r=await p.locator('#'+id).boundingBox();console.log(id,r);
 await touch('Start',move,[r.x+r.width/2,r.y+r.height/2]);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2,id:2}]});await p.waitForTimeout(130);
 assert.deepEqual(await p.evaluate(()=>[!!held,fingers.size,jars[0].closed,jars[0].infinite]),[[true,1,true,true],[true,1,false,true],[true,1,true,true],[true,1,true,false]][n++])
}
await touch('End');await p.evaluate(()=>{playing=false;openRoom(2);tapOn=true;for(let i=0;i<320;i++)step(1/60);redraw()});await snap('board13');
}finally{await b.close()}})()



