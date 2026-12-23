const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:800,height:380},hasTouch:true}),errors=[];
 p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e);console.error(e)});
 await p.goto(require('node:url').pathToFileURL(__dirname+'/assets/index.html').href);
await p.click('#play');await p.click('#skipGuide');
 console.log(await p.evaluate(()=>{
 playing=false;const result={},run=n=>{for(let i=0;i<n;i++)step(1/60)};
 const test=(key,ok,val)=>{if(!ok)throw Error(key+' '+JSON.stringify(val));result[key]=val??true};
 openRoom(0);for(let n=0;n<10;n++)spawn(0,0);run(220);
 const liquid=()=>beads.filter(p=>p.basin);
 test('fill',volume>.4,volume);toggleDrain();run(12);
 let spin=liquid().reduce((s,p)=>s+p.x*p.w-p.z*p.u,0)/liquid().length;
 test('spin',spin>.25,spin);run(450);test('drained',volume<.0121,volume);
 openRoom(0);spawn(71,0);run(80);test('dry',parts.every(p=>!p.wetAge),parts.length);
 let j=useVessel(0,4);emptyJar(j);measure();
 for(let a of parts)a.wetAge=59;
 let count=relocate(gatherItems(),j);test('transfer',count===18&&j.cargo.length===18,count);
 const card=recordItem(j);savedShelf.push(card);discard(j);takeItem(card,4);run(110);
 unpack(pack());j=jars[0];test('age',j.cargo.every(p=>p.wetAge===59),j.cargo[0].wetAge);
 j.closed=false;j.a=pi;cargoStep(1/60);test('tilt',parts.length===3&&parts.every(p=>p.wetAge===59),parts.length);
 const p=parts[0],x=p.x,y=p.y,z=p.z;parts.length=1;j.cargo=[];discard(j);
 let w=addBead(x,y,z,aqua,properties(0));indexWater();for(let i=0;i<59;i++)soapFilm(p,1/60);test('stillPetal',!p.gone,p.wetAge);
 soapFilm(p,1/60);test('dust',p.gone&&parts.some(v=>v.additive===84));
 openRoom(0);for(let n=0;n<6;n++)spawn(0,0);run(200);spawn(71,0);run(240);
 let ages=parts.map(p=>p.wetAge||0);test('floating',ages.filter(a=>a>1).length>4,[ages.length,Math.max(...ages)]);
 openRoom(3);spawn(80,0);test('milk',beads.length===22&&beads.every(p=>p.props.froth>.5));
 j=placeDish(0,-3);relocate(gatherItems(),j);test('movedMilk',beads.every(p=>p.jar===j));
 choose(2);let loc=beads[0];Object.assign(hand,{x:loc.x,y:loc.y-.27,z:loc.z,a:0});scoopNow();
 test('spoon',hand.spoon?.length>0,hand.spoon?.length);const vol=beads.length+hand.spoon.length;unpack(pack());tipLadle();test('ladleMass',beads.length===vol,beads.length);
 openRoom(3);j=useVessel(0,1);const initial=beads.length;setView(true);run(70);
 for(let i=0;i<80;i++){turn21(j,.04,.034);run(1)}
 test('sealed3d',beads.length===initial&&beads.every(p=>p.jar===j),[initial,beads.length,j.pitch,j.spinY]);
 let a=pack();unpack(a);j=jars[0];run(10);test('pose',j.pitch>2&&j.spinY>3&&beads.every(p=>p.jar===j));
 setView(false);run(60);test('flat',!j.pitch&&!j.spinY&&beads.every(p=>p.jar===j));
 openRoom(3);for(let n=0;n<4;n++)spawn(80,0);run(80);let q=pack();unpack(q);test('milkID',beads.every(p=>p.props.kind===80));
 return result
 }));assert.deepEqual(errors,[]);
}finally{await b.close()}})()

