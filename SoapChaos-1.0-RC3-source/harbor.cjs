const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
let b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
 const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true}),errors=[];
 p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e);console.error(e)});
 async function drag22(b){
 await b.scrollIntoViewIfNeeded();await p.waitForTimeout(360);let r=await b.boundingBox();let a=await p.locator('#tray').boundingBox();
 await p.mouse.move(r.x+r.width*.5,r.y+r.height*.54);await p.mouse.down();await p.mouse.move(640,a.y-40,{steps:5});await p.mouse.up()
}
await p.goto(require('node:url').pathToFileURL(__dirname+'/assets/index.html').href);
 await p.click('#play');await p.click('#skipGuide');
 await p.click('#yardTab');await p.locator('#row .askItem').first().tap();await p.click('#ok');
 assert.equal(await p.evaluate(()=>parts.length),0);
 await p.click('#labTab');await drag22(p.locator('#row button').last());
 await p.click('#goKit');await p.selectOption('#disc','1');await p.click('#ok');
 await p.waitForFunction(()=>nowPlaying?.src.loop&&nowPlaying.src.buffer?.duration===8);
 await p.click('#goKit');
 let wav=Buffer.alloc(44144);
 wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
 wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(22050,24);wav.writeUInt32LE(44100,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
 for(let i=0;i<22050;i++)wav.writeInt16LE(4200*Math.sin(i*.15),44+2*i);
 await p.setInputFiles('#uploadSound',{name:'sample.wav',mimeType:'audio/wav',buffer:wav});
 await p.waitForFunction(()=>$('discStatus').textContent.includes('готова'));
 await p.click('#ok');await p.waitForFunction(()=>nowPlaying?.src.loop&&nowPlaying.src.buffer?.duration===1);
 await p.evaluate(()=>{let s=pack();openRoom(4);if(nowPlaying)throw Error('sound leak');lastTrack=lastClip=null;unpack(s)});
 await p.waitForFunction(()=>nowPlaying?.src.loop&&nowPlaying.src.buffer?.duration===1);
 await p.evaluate(()=>{focusOn(parts.find(o=>o.k===41))});await p.click('#goKit');await p.getByText('Остановить',{exact:true}).click();
 await p.waitForFunction(()=>!nowPlaying);
 console.log('Loop, WAV, restore, stop and help OK');
 console.log(await p.evaluate(()=>{
  playing=false;const result={};
  function check(k,value,details=true){if(!value)throw Error(k+' '+JSON.stringify(details));result[k]=details}
  const run=n=>{for(let i=0;i<n;i++)step(1/60)};
  openRoom(4);switchShower();tapOn=true;run(220);let hull1=placeKit(33,-1);placeKit(34);placeKit(36);placeKit(37);run(70);$('goKit').click();run(68);
  check('boat',hull1.modules.length===3&&hull1.x>-.92&&hull1.wet>0,[hull1.x,hull1.y,hull1.wet]);
  let save=pack();openRoom(5);unpack(save);check('saved boat',parts.some(o=>o.k===33&&o.modules.length===3)&&showerOn);
  openRoom(5);switchShower();run(90);switchShower();let n=beads.length;spawn(9);spawn(5,1.1);run(35);toggleDrain();run(250);
  check('flush',n>0&&!draining&&beads.length<12&&!parts.some(o=>o.k===9)&&parts.some(o=>o.k===5),[n,beads.length,parts.map(o=>o.k)]);
  for(let cfg of [{heat:-45},{spell:'509',stick:2.55,magnet:1.56,visc:1.55}]){
   openRoom(3);for(let i=0;i<24;i++)addBead(.21*(i%4),4.4+.22*Math.floor(i/4),0,aqua,{...properties(0),...cfg});
   run(130);check(cfg.spell?'vine':'ice',beads.length===24&&beads.every(p=>p.y>=lip&&p.y<3.6))
  }
  openRoom(0);spawn(5);let q=parts[0];q.r=.074;materialStep(q,1/60);
  check('dust',q.gone&&parts.some(o=>o.additive===29));
  openRoom(0);spawn(12);crushGel(parts[0],0,1,true);check('burst',parts[0].gone&&beads.length>0);
  config.chaos=true;chaosStep();check('chaos',beads.some(p=>p.chaosSpell));config.chaos=false;
  openRoom(0);run(10);check('quiet',!flowUntil&&!drainUntil);
  return result
 }));assert.deepEqual(errors,[])
}finally{await b.close()}
})()

