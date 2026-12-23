const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:800,height:380},hasTouch:true}),errors=[];
 p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e);console.error(e)});
 async function drag22(b){
 await b.scrollIntoViewIfNeeded();await p.waitForTimeout(360);let r=await b.boundingBox();let a=await p.locator('#tray').boundingBox();
 await p.mouse.move(r.x+r.width*.5,r.y+r.height*.54);await p.mouse.down();await p.mouse.move(640,a.y-40,{steps:5});await p.mouse.up()
}
await p.goto(require('node:url').pathToFileURL(__dirname+'/assets/index.html').href);

await p.tap('#quality');await p.screenshot({path:__dirname+'/../options20.png'});await p.tap('#save');await p.tap('#play');await p.tap('#skipGuide');
await p.screenshot({path:__dirname+'/../rack20.png'});
await p.tap('#findItem');await p.fill('#itemQuery','молоток');await drag22(p.locator('#row button').first());
assert.equal(await p.evaluate(()=>mode),21);
let a=await p.evaluate(()=>{
 playing=false;const log=[];
 for(let room of [3,6,7]){
  openRoom(room);spawn(12,0);let block=parts[0];block.y=5;for(let i=0;i<15;i++)step(1/60);
  log.push([room,world.gravity.y,block.y]);
 }
 openRoom(7);spawn(0,0);for(let i=0;i<550;i++)step(1/60);
 log.push([beads.filter(p=>p.ice).length,volume]);
 setSite(6);spawn(12,0);setSite(7);log.push([beads.length]);redraw();return log
});
console.log(a);assert.ok(a[1][2]>a[0][2]&&a[3][0]>=10&&a[4][0]>=22);
await p.screenshot({path:__dirname+'/../frost20.png'});
await p.evaluate(()=>{openRoom(6);for(let i=0;i<6;i++)useVessel(i+40,2.38*(i-2.5));config.scale=100;resize();for(let i=0;i<40;i++)step(1/60);redraw()});
await p.screenshot({path:__dirname+'/../space20.png'});
assert.ok(await p.evaluate(()=>{
 openRoom(7);choose(12,2.4);hand.y=.1;hand.airSpeed=3;hand.warm=true;
 let q=addBead(-.34,.74,0,aqua,{...properties(0),heat:-24});q.ice=q.basin=true;
 for(let i=0;i<24;i++){blowAir(1/60);animateFluid(q,1/60)}
 return !q.ice&&q.props.heat> -20
}));
let wind=await p.evaluate(()=>{
 const log=[];
 for(let n of [0,1,2,3]){
  openRoom(3);choose(DRYER,4);hand.y=hand.ty=2.53;hand.airSpeed=n;
  let soap=particle(5,1.3,3.2,0);soap.r=.34;parts.push(soap);
  for(let i=0;i<15;i++)step(1/60);
  log.push([n,soap.x,soap.y,soap.u,soap.v]);
  hand.airSpeed=0;for(let i=0;i<60;i++)step(1/60);
  if(!soap.gone&&soap.y<lip-.05&&Math.abs(soap.x)<7.46)throw Error('floor');
 }
 return log
});
console.log(wind);assert.ok(wind[3][1]<wind[2][1]&&wind[2][1]<wind[1][1]&&wind[3][4]<0);
assert.deepEqual(errors,[]);
}finally{await b.close()}})()

