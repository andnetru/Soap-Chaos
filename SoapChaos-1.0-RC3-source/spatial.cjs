const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:800,height:380},hasTouch:true}),errors=[];
 p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e);console.error(e)});
 await p.goto(require('node:url').pathToFileURL(__dirname+'/assets/index.html').href);
await p.tap('#play');await p.tap('#skipGuide');
console.log(await p.evaluate(()=>{
 playing=false;const tests={},run=n=>{for(let i=0;i<n;i++)step(1/60)};
 const test=(key,ok,val)=>{if(!ok)throw Error(key+' '+JSON.stringify(val));tests[key]=val??true};
 openRoom(3);setView(true);let j=placeDish(4,-3);fillJar(j,.6);let count=beads.length;run(110);
 turn21(j,.65,Math.PI);j.ty=4.5;j.guideUntil=clock+5;run(90);
 test('tiltX closed',beads.every(p=>p.jar===j)&&beads.length===count,[count,j.pitch]);
 j.closed=false;run(170);test('tiltX open',j.volume<.04,j.volume);
 openRoom(3);j=placeDish(4,-3);j.props=properties(0);fillJar(j,.65);measure();
 for(let i=0;i<20;i++){let p=particle(2,-3,lip+.5,0,'#ffb5ce');p.additive=71;p.wetAge=59;p.r=.106;parts.push(p)}
 relocate(gatherItems(),j);run(30);let state=pack();unpack(state);run(29);
 j=jars[0];test('59 frames',j.cargo.length===20&&j.cargo.every(r=>r.additive===71),j.cargo[0]?.wetAge);run(1);test('60 frames',j.cargo.length===20&&j.cargo.every(r=>r.additive===84),j.cargo.length);
 run(52);test('dissolved',!j.cargo.length);
 openRoom(3);setView(true);choose(DRYER,2);hand.airSpeed=3;hand.a=0;turn21(hand,Math.PI/2,0);
 const pt=world21(hand,-tipLength-1.25,barrelY,0).clone(),a=addBead(pt.x,pt.y-.48,pt.z,aqua,properties(0));blowAir(1/60);
 test('depth wind',a.w>.01,[a.u,a.v,a.w]);
 openRoom(3);config.compact=true;
 for(let i=0;i<1400;i++){const x=i%10;addBead(x*.19,lip+.09+.154*Math.floor(i/400),Math.floor(i/10)%40*.18-3.5,aqua,properties(0))}
 clock+=1;coarsen();test('compact',beads.length<1400&&Math.abs(beads.reduce((s,p)=>s+p.amount,0)-1400*unit)<1e-6,beads.length);
 return tests
}));
await p.evaluate(()=>{openRoom(3);spawn(71,0);spawn(42,0);drawer(false);redraw()});
await p.click('#collect21');await p.mouse.move(312,63);await p.mouse.down();await p.mouse.move(488,254);await p.mouse.up();
await p.selectOption('#material21','42');await p.click('#send21');assert.equal(await p.evaluate(()=>jars[0].cargo.length),18);
console.log('Frame selected sugar only');assert.deepEqual(errors,[]);}finally{await b.close()}})()

