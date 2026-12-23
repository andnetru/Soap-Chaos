const {chromium}=require('playwright');
(async()=>{let b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});try{
let p=await b.newPage({viewport:{width:1100,height:540},hasTouch:true});p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
await p.goto('file:///'+__dirname.replaceAll('\\','/')+'/assets/index.html');
p.setDefaultTimeout(4600);const errors=[];p.on('pageerror',e=>errors.push(e.message));
const assert=require('node:assert/strict');
await p.setViewportSize({width:800,height:380});
await p.click('#play');await p.click('#skipGuide');
let values=await p.evaluate(()=>{
 playing=false;drawer(false);openRoom(3);
 let results={},run=n=>{for(let i=0;i<n;i++)step(1/60)};
 let test=(k,b,meta)=>{if(!b)throw Error(k+' '+JSON.stringify(meta));results[k]=meta??true};
 for(let k of [0,1,8,19,20,21,22,23,28]){
  seed();waterPoint({clientX:480,clientY:100},k);run(4);test('delay'+k,!beads.length);
  pouringTouch.start-=2100;run(15);test('stream'+k,beads.length>=2,beads.length);stopStream()
 }
 for(let k of [5,15,16,17,12,13]){
  seed();spawn(k);let obj=parts[0];if(k>=12&&k<=13)crushGel(obj,-1,1);else fracture(obj,.82,.22,1.3);
  displayParts();
  let sizes=parts.map(b=>shards.get(b)?.geometry.attributes.position.count||0);
  test('cut'+k,sizes.every(x=>x>20)&&parts.every(o=>o.cuts&&o.frame)&&!obj.gone,sizes);
  let data=pack();unpack(data);displayParts();test('keep'+k,parts.every(o=>shards.has(o)))
 }
 seed();spawn(27);run(100);test('ball holds',!!parts.length);crushGel(parts[0],1,1);test('ball pops',beads.length>2&&parts[0].gone);
 for(let [k,v] of [[0,properties(0)],[1,properties(1)],[28,ingredientProps(28)]]){
  seed();for(let i=0;i<38;i++)addBead(.13*Math.sin(i),lip+.3+i*.06,.1*Math.cos(i),aqua,v,unit,null,1.55);
  run(70);results['spread'+k]=+(Math.max(...beads.map(p=>p.x))-Math.min(...beads.map(p=>p.x))).toFixed(2)
 }
 test('flow',results.spread0>results.spread1&&results.spread1>results.spread28,results);
 seed();let pump=useVessel(4,-4);serve();run(23);test('unscrew',pump.closed&&pump.unscrew>0);run(35);test('pump open',!pump.closed);stopAuto();run(50);updateJar(pump);test('pump capped',pump.closed&&pump.cap.visible&&pump.baseModel.visible&&!pump.unscrew);
 seed();let src=placeDish(0,-2),other=placeDish(0,2);fillJar(src,.59);run(70);choose(6,-2);let d=beads.find(q=>q.jar===src&&insideOpen(q,src));
 Object.assign(hand,{x:d.x,y:d.y,z:d.z});pipette();test('pipette sample',sample?.amount>0);
 Object.assign(hand,{x:other.x,y:other.y,z:other.z});pipette();pipetteFlow();test('single',beads.filter(p=>p.jar===other).length===1);for(let i=0;i<110;i++){clock+=1/60;pipetteFlow()}test('pipette delivered',sample===null);
 seed();let drop=addBead(0,lip+.13,0,aqua,properties(0));choose(11,0);hand.y=lip+.42;
 for(let i=0;i<45;i++)animateFluid(drop,1/60);test('ice',drop.ice,drop.props.heat);mode=10;for(let i=0;i<60;i++)animateFluid(drop,1/60);test('thaw',!drop.ice,drop.props.heat);
 seed();tuneMagic();$('rainDemo').click();$('numstick').value='214';let code=codeFor();test('reject',!parseCode('unknown')&&!parseCode(code+'x'));let v=parseCode(code);test('read',v.shape===1&&v.stick===2.14&&v.spell===example,code);
 $('codeBox').value=code;$('importCode').click();$('makeMagic').click();run(90);redraw();test('foam & bubbles',parts.some(p=>p.air)&&parts.some(p=>p.k===7));test('rainbow',new Set(beads.map(p=>p.c.getHex())).size>5);
 let j=jars[0];test('square',j.index===14);let n=beads.length;unpack(pack());run(2);
 test('saved blocks',beads.length===n&&beads.every(p=>p.props.spell===example));let a=beads[0],b=addBead(a.x+.03,a.y,a.z,aqua,properties(0),unit,jars[0]);run(88);test('absorption',b.props.spell===example,b.props);
 openRoom(2);let ps=[17,23];for(let i of ps)for(let k=0;k<8;k++)addBead(.1*Math.cos(k),.5,.18*Math.sin(k),aqua,{...properties(1),...blends[i]});measure();mode=2;experiments(.005);test('recipe',roundDone[6]&&beads.every(b=>b.props.spell==='005806'));redraw();
 return results
});console.log(values);assert.deepEqual(errors,[]);
}finally{await b.close()}})()


