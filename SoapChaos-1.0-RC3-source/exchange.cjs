const {chromium}=require('playwright');
(async()=>{let b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});try{
let p=await b.newPage({viewport:{width:1100,height:540},hasTouch:true});p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
await p.goto('file:///'+__dirname.replaceAll('\\','/')+'/assets/index.html');
const assert=require('node:assert/strict');
p.setDefaultTimeout(5400);await p.setViewportSize({width:800,height:380});
await p.click('#play');await p.click('#skipGuide');await p.click('#workshop');await p.fill('#numvisc','180');await p.click('#rainDemo');await p.click('.makerTabs button:nth-child(3)');
const code=await p.inputValue('#codeBox');console.log(code);
let second=await b.newPage({viewport:{width:800,height:380},hasTouch:true});second.setDefaultTimeout(6100);await second.goto(p.url());
await second.click('#play');await second.click('#skipGuide');await second.click('#workshop');await second.click('.makerTabs button:nth-child(3)');await second.fill('#codeBox',code);await second.click('#importCode');assert.equal(await second.locator('.block').count(),4);await second.click('#makeMagic');
let data=await second.evaluate(()=>[jars[0].index,jars[0].props.spell,jars[0].closed]);assert.deepEqual(data,[14,'004206304405',false]);await second.close();await p.bringToFront();
await p.click('#dismissMagic');await p.click('#pull');await p.waitForTimeout(340);let elt=await p.locator('#row button').nth(1).boundingBox();await p.mouse.move(elt.x+26,elt.y+25);await p.mouse.down();await p.mouse.move(219,102,{steps:4});
await p.waitForTimeout(730);assert.equal(await p.evaluate(()=>beads.length),0);assert.equal(await p.locator('#preview').isVisible(),true);await p.waitForTimeout(1750);let n=await p.evaluate(()=>beads.length);console.log('Stream',n);assert.ok(n>0);await p.mouse.up();assert.ok(await p.evaluate(()=>pouringTouch===null));
await p.evaluate(()=>{openRoom(3);spawn(28,-3);for(let i=0;i<80;i++)step(1/60);redraw()});
const xy=await p.evaluate(()=>{let a=beads[0],v=new T.Vector3(a.x,a.y,a.z).project(cam);return [(1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2]});await p.mouse.move(...xy);await p.mouse.down();await p.mouse.move(xy[0]+120,xy[1]-80,{steps:7});await p.waitForTimeout(650);
let slime=await p.evaluate(()=>[!!slimeGrip,beads.reduce((v,p)=>Math.max(v,p.x),-9)]);console.log('slime',slime);assert.ok(slime[0]&&slime[1]>-2.1);await p.mouse.up();
}finally{await b.close()}})()

