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

 await p.tap('#play');await p.tap('#skipGuide');
 await p.tap('#foodTab');await drag22(p.locator('#row button').first());
 assert.equal(await p.evaluate(()=>parts.filter(o=>o.additive===42).length),18);
 await p.evaluate(()=>{openRoom(3);inventory(0);drawer(true)});
 const card=p.locator('#row button').nth(4);await card.scrollIntoViewIfNeeded();
 await p.waitForTimeout(330);let r=await card.boundingBox();await p.mouse.move(r.x+r.width*.5,r.y+r.height*.46);await p.mouse.down();await p.mouse.move(350,98,{steps:5});
 await p.waitForTimeout(450);assert.equal(await p.evaluate(()=>parts.length),0);
 await p.waitForFunction(()=>parts.filter(o=>o.k===4).length>20);await p.mouse.up();
 assert.ok(await p.evaluate(()=>!pouringTouch));
 const data=await p.evaluate(()=>{
 playing=false;const log={},run=n=>{for(let i=0;i<n;i++)step(1/60)};
 const test=(key,ok,val)=>{if(!ok)throw Error(key+' '+JSON.stringify(val));log[key]=val??true};
 for(let k of [2,3,4,6,9,10,11,24,25,26,29,30,31,42,43,44,45,46,47,48,49,50,51,...Array.from({length:20},(_,i)=>52+i)]){
  seed();spawn(k,0);if(parts.length!==grainDose(k))throw Error('dose '+k);
  pouringTouch={flow:true,at:0,k,x:1,y:5,z:0,color:new T.Color(colors[k])};run(60);if(parts.length<=grainDose(k))throw Error('hold '+k)
 }
 for(let y of [null,3.54,5.92]){
  openRoom(3);placeHeight=y;
  const profile=()=>beads.map(p=>[p.x,p.y,p.z,p.u,p.v,p.w,p.amount]);
  spawn(1,1);const comparison=JSON.stringify(profile());seed();spawn(0,1);
  test('instant '+y,beads.length===22&&JSON.stringify(profile())===comparison&&new Set(beads.map(p=>p.y)).size===22&&beads.every(p=>p.props.water===1));
  placeHeight=null
 }
 for(let y of [5.92,lip+.1,lip-1]){
  seed();pouringTouch={flow:true,at:0,k:0,x:0,y,z:0,color:aqua};run(360);let n=beads.filter(p=>Math.abs(p.x)>.17&&p.y>lip+.32).length;
  test('still '+y,beads.length>=170&&n===0,[beads.length,n]);stopStream()
 }
 openRoom(0);spawn(0,0);run(16);let data=pack();unpack(data);run(130);test('water',Math.abs(volume-.132)<.00001,volume);
 for(const [idx,a,b,m] of [[20,42,43,2],[21,44,47,14],[22,45,51,2],[23,46,47,1],[24,48,49,14],[25,43,50,2],...pantryPairs.map((v,i)=>[28+i,52+i*2,53+i*2,v[3]?14:2])]){
  openRoom(0);for(let n=0;n<3;n++)spawn(0,0);run(180);spawn(a,0);spawn(b,0);run(100);
  let flags=beads.reduce((v,p)=>v|p.props.food,0);let saved=pack();unpack(saved);
  choose(m,0);Object.assign(hand,{guideUntil:clock+2,ty:base+.05,ta:0});
  for(let n=0;n<95;n++){hand.tx=.61*sin(n*.28);step(1/60)}
  test('recipe'+idx,roundDone[idx],[flags,volume,hand.y])
 }
 for(let i=34;i<=39;i++){openRoom(0);let j=useVessel(i,4);test(vessels[i],j.props.spell===extraPotions[i-34][2]);run(12);redraw()}
 for(let mode of [13,14,15,16]){openRoom(3);choose(mode,0);run(1);addBead(hand.x,hand.y+.25,hand.z,0x3311ff,{...properties(1),heat:12});
  if(mode===13)grain(42,hand.x,hand.y+.39,hand.z,aqua,0,true);
  kitchenToolStep();redraw();
  if(mode===13)test('sieve',parts.length===2,parts.length);
  if(mode===14)test('foam',parts.length>0,parts.length);
  if(mode===15){toolAction();test('ring',parts.some(p=>p.air),parts.length)}
  if(mode===16){nextTemp=0;kitchenToolStep();test('temp',tempLast==='32 °C',tempLast)}
 }
 return log
 });console.log(data);assert.deepEqual(errors,[]);
 }finally{await b.close()}
})()

