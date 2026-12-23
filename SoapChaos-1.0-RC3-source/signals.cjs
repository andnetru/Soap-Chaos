const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:800,height:380},hasTouch:true}),errors=[];
 p.setDefaultTimeout(14000);p.on('pageerror',e=>{errors.push(e);console.error(e)});
 await p.goto(require('node:url').pathToFileURL(__dirname+'/assets/index.html').href);
await p.tap('#play');await p.tap('#skipGuide');await p.tap('#sky22');await p.waitForTimeout(410);await p.screenshot({path:__dirname+'/../sky22.png'});
const b22=await p.locator('#row button').first().boundingBox();await p.mouse.move(b22.x+b22.width/2,b22.y+b22.height/2);await p.mouse.down();await p.mouse.move(320,130,{steps:5});await p.mouse.up();
assert.equal(await p.evaluate(()=>signal22.mode),'pending');await p.evaluate(()=>{signal22.delay=.09});await p.waitForSelector('#yes22');await p.tap('#yes22');await p.waitForSelector('#endDemo22');await p.tap('#endDemo22');
await p.tap('#collect21');await p.mouse.move(180,141);await p.mouse.down();await p.mouse.move(410,240);await p.mouse.up();
await p.evaluate(()=>{resize();dirty=true});await p.waitForTimeout(380);await p.screenshot({path:__dirname+'/../select22.png'});await p.tap('#exit21');
await p.evaluate(()=>{drawer(false);openRoom(3);playing=false;topView=true;angle=.915;setCamera();for(let i=0;i<6;i++)spawn(0,0);for(let i=0;i<190;i++)step(1/60);redraw()});
await p.screenshot({path:__dirname+'/../water22.png'});
console.log(await p.evaluate(()=>({pools:pools.length,samples:beads.length,spread:Math.max(...pools.map(p=>Math.hypot(p.x,p.z)))})));
assert.deepEqual(errors,[])}finally{await b.close()}})()

