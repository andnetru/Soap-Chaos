const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:800,height:380},hasTouch:true}),errors=[];
 p.setDefaultTimeout(14000);p.on('pageerror',e=>{errors.push(e);console.error(e)});
 await p.goto(require('node:url').pathToFileURL(__dirname+'/assets/index.html').href);
await p.tap('#play');await p.tap('#skipGuide');await p.waitForTimeout(420);
let card=p.locator('#row button').nth(3),box=await card.boundingBox(),tray=await p.locator('#tray').boundingBox();
const at=async()=>p.evaluate(()=>[parts.length,beads.length,jars.length]);
await card.tap();assert.deepEqual(await at(),[0,0,0]);
await p.mouse.move(box.x+box.width*.5,box.y+box.height*.52);await p.mouse.down();await p.mouse.move(box.x-110,tray.y+8,{steps:5});assert.deepEqual(await at(),[0,0,0]);assert.equal(await p.isVisible('#preview'),false);assert.ok(await p.evaluate(()=>$('row').scrollLeft>40));await p.mouse.move(380,tray.y-12);assert.ok(await p.isVisible('#preview'));await p.mouse.up();assert.ok((await at())[0]>0);
await p.evaluate(()=>{playing=false;drawer(false);openRoom(3);spawn(5,2);openArt(parts[0]);$('matter22').open=true});
await p.selectOption('#copy22','5');await p.uncheck('#break22');await p.screenshot({path:__dirname+'/../traits22.png'});await p.tap('#artApply');
console.log(await p.evaluate(()=>{
 const ok=(v,m)=>{if(!v)throw Error(m)};
 let p=parts[0],w=addBead(p.x,p.y,p.z,aqua,properties(0)),r=p.r;
 indexWater();materialStep(p,.25);ok(!breakable(p)&&p.r<r&&w.props.froth>0,'traits');unpack(pack());ok(parts[0].art.traits.foam,'save');
 openRoom(0);let j=placeDish(2,4.2,-1.85);
 for(let i=0;i<11;i++)spawn(4,-4);let n=parts.length;ok(relocate(gatherItems(),j)===n&&n>128,'cargo load');redraw();serve();
 for(let i=0;i<320;i++)step(1/60);
 ok(!j.cargo.length&&Math.abs(j.z+1.85)<.15&&Math.abs(j.x-4.2)<.15,'pour '+[j.cargo.length,j.x,j.z]);
 openRoom(1);spawn(5,3);first22();const mail=()=>{showMail22();ok($('seq22').textContent==='ОРБИТАЛЬНАЯ ПОЧТА','mail header')};mail();
 for(let i=0;i<7;i++){answer22(true);ok(demo22,'demo');for(let k=0;k<8;k++)step(1/60);redraw();endDemo22();ok(locationId===1&&parts.length===1&&parts[0].k===5,'progress');mail()}
 return {cargo:n,index:signal22.index}
}));
await p.screenshot({path:__dirname+'/../mail22.png'});await p.tap('#yes22');console.log(await p.evaluate(()=>{
 const ok=(v,m)=>{if(!v)throw Error(m)};
 ok(signal22.mode==='full','gift');drawer(false);$('settings').click();$('bonus22').checked=true;$('save').click();$('mapBtn22').click();$('mapBase22').value='3';$('gravity22').value=40;$('mapSave22').click();
 let map=activeMap22;ok(map&&Math.abs(world.gravity.y+6.8)<.001,'gravity');
 mineral22('bar',0,-2,0);mineral22('gem',0,1,0);mineral22('sample',117,4,0);cosmicBottle22(0,-5,0);
 for(let i=0;i<55;i++)step(1/60);redraw();setSite(1);ok(parts[0].k===5,'room');switchMap22(map);unpack(pack());redraw();ok(parts.length===3&&jars[0].props.spell&&activeMap22.id===map.id,'map save');
 return [jars[0].design,parts.map(p=>p.design)]
}));await p.screenshot({path:__dirname+'/../map22.png'});
console.log(await p.evaluate(async()=>{
 const A=new AudioContext(),samples=Object.values(samples22).flat();for(let x of samples)await A.decodeAudioData(Uint8Array.from(atob(x),c=>c.charCodeAt(0)).buffer);await A.close();
 showMail22();answer22(false);$('settings').click();$('bonus22').checked=true;$('save').click();let j=cosmicBottle22(1,2,-1);if(signal22.mode!=='retro'||j.props.spell)throw Error('retro');
 real=houseStart();houseMode();openRoom(0);playing=true;
 for(let v=0;v<5;v++){spawn(5,3);startCleaning(v);washFrame(.01);if(real.clean.variant!==v)throw Error('variant');real.clean=null}
 choose(11);let old=fridgeBody22.position.y;houseTick(houseTime+220);if(fridgeBody22.position.y>=old)throw Error('fall');playing=false;showEvent('slipper');
 return {clips:samples.length,variants:5}
}));await p.screenshot({path:__dirname+'/../slide22.png'});
assert.deepEqual(errors,[])}finally{await b.close()}})()

