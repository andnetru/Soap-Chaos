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
const shot=async n=>{await p.waitForTimeout(330);await p.screenshot({path:__dirname+'/../'+n+'21.png'})};
await p.click('#play');await p.click('#skipGuide');
await p.click('#mineTab');await p.locator('#row button').nth(1).click();
await p.fill('#objectTitle','Test OBJ');await p.selectOption('#body21','obj');
await p.setInputFiles('#objFile',{name:'solid.obj',mimeType:'model/obj',buffer:Buffer.from('v 0 0 0\nv 1 0 0\nv 0 1 0\nv 0 0 1\nf 1 2 3\nf 1 2 4\nf 2 3 4\nf 1 4 3')});
await p.waitForFunction(()=>newShape?.faces.length===12);
await p.click('#toArt');await p.selectOption('#artPattern',{index:2});await p.click('#artApply');
await p.waitForFunction(()=>myItems.length===1);
await p.locator('#row button').nth(0).click();await shot('magic');
await p.fill('#fluidTitle','Melon');await p.fill('#numvisc','212');await p.click('#keepFluid');
await p.waitForFunction(()=>myItems.length===2);await p.reload();await p.waitForFunction(()=>myItems.length===2);
await p.click('#play');await p.click('#mineTab');await shot('mine');
await drag22(p.getByText('Melon',{exact:true}).locator('..'));await p.waitForFunction(()=>jars.length===1);
assert.ok(await p.evaluate(()=>jars[0].original.visc===2.12));await p.click('#pull');await p.click('#mineTab');await drag22(p.getByText('Test OBJ',{exact:true}).locator('..'));
await p.waitForFunction(()=>parts.some(a=>a.model&&painted.has(a)));await p.click('#top');await shot('rotate');
const turn=await p.locator('#turn21').boundingBox();await p.mouse.move(turn.x+5,turn.y+5);await p.mouse.down();await p.mouse.move(turn.x+81,turn.y+64,{steps:5});await p.mouse.up();
assert.ok(await p.evaluate(()=>parts.some(a=>a.pitch&&a.spinY)));await p.click('#side');assert.ok(await p.evaluate(()=>parts.every(a=>!a.pitch&&!a.spinY)));
const rejects=await p.evaluate(()=>['<script>alert(1)</script>','v 1 0 0\n'.repeat(20001),'v NaN 1 1','v 0 0 0\nf 0 1 2','v 0 0 0\nv 1 0 0\nv 0 1 0\n'+'f 1 2 3\n'.repeat(20001)].every(t=>{try{readOBJ(t);return false}catch{return true}}));assert.ok(rejects);
await p.evaluate(()=>{openRoom(3);spawn(71,0);spawn(42,0);});await p.click('#collect21');
await p.selectOption('#scope21','all');await p.selectOption('#material21','71');await shot('gather');await p.click('#send21');assert.equal(await p.evaluate(()=>jars[0].cargo.length),18);
for(let lang of ['en','es','ru']){
 await p.click('#settings');await p.selectOption('#lang21',lang);await p.selectOption('#theme21',lang==='en'?'night':lang==='es'?'sun':'sea');await p.click('#prefTabs button:nth-child(3)');await p.click('#eco21');await p.click('#save');
 await p.evaluate(()=>{inventory(8);drawer(true)});await shot('tabs'+lang);
 console.log(lang,await p.evaluate(()=>[config.lang,config.scale,$('foodTab').textContent,$('findItem').getBoundingClientRect().x,$('natural').getBoundingClientRect().right]));
 await p.click('#settings');await shot('perf'+lang);await p.click('#prefTabs button:first-child');await p.click('#save')
}
console.log(errors);assert.deepEqual(errors,[]);
}finally{await b.close()}})()

