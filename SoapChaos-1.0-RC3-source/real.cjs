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
 await p.evaluate(()=>{
  playing=false;const check=(v,msg)=>{if(!v)throw Error(msg)};
  openRoom(5);let sealed=useVessel(silverID,-4.7);let total=beads.length;
  const j=useVessel(0,4.7);emptyJar(j);j.volume=0;j.infinite=true;
  for(let i=0;i<2210;i++)addBead((i%33)*.15-2.4,.95+Math.floor(i/825)*.14,(Math.floor(i/33)%25)*.15-1.6,aqua,properties(0));
  let n=beads.length;switchShower();showerStep();check(beads.length===n+4,'shower blocked');
  tapOn=true;flowTap(.016);check(beads.length===n+5,'tap blocked');
  const mass=()=>beads.reduce((a,b)=>a+b.amount,0);let before=mass();nextMerge=0;coarsen();
  check(Math.abs(mass()-before)<1e-8&&beads.length<n,'merge lost liquid');
  for(let i=0;i<1200;i++)addBead(6+(i%10)*.06,5+Math.floor(i/400)*.09,(i%40)*.065,aqua,properties(0));
  check(beads.length>2100,'low load');stepBeads(1/60);
  check(beads.some(p=>p.jar===j),'bottle blocked');
  check(beads.filter(p=>p.jar===sealed).length===total,'sealed loss');
  openRoom(0);useVessel(0,4.1);$('mode').click();saveGame();$('back').click();
 });
 const ordinary=await p.evaluate(()=>readSave('resume'));
 await p.tap('#quality');await p.check('#chaos');await p.check('#realistic');
 assert.equal(await p.isChecked('#chaos'),false);
 await p.tap('#save');assert.ok(await p.isDisabled('#resume'));
 await p.tap('#play');await p.locator('#tabs button').nth(2).tap();
 assert.equal(await p.locator('#row button').filter({hasText:'Волшебный'}).count(),0);
 await drag22(p.locator('.silverCard'));
 for(const id of ['erase','wipe','reset','refill','workshop','remove','book'])assert.equal(await p.isVisible('#'+id),false,id);
 await p.tap('#mode');assert.equal(await p.evaluate(()=>jars[0].infinite),false);
 assert.equal(await p.evaluate(()=>real.cash),325);
 await p.evaluate(()=>{playing=false;emptyJar(jars[0]);measure();sync()});
 assert.ok((await p.innerText('#pour')).includes('Купить'));await p.tap('#pour');
 assert.equal(await p.evaluate(()=>real.cash),175);
 await p.evaluate(()=>{
   let j=jars[0];if(!j.volume||!j.closed)throw Error('refill');
   if(buy(176))throw Error('overspending');saveGame();unpack(readSave('resume'));
   if(real.cash!==175||jars[0].shell.material!==platinum)throw Error('load');
   if($('tray').classList.contains('closed')===false)drawer(false);
   real.water=100;houseTick(houseTime+30);if(real.event)throw Error('early bill');
   tapOn=true;flowTap(1/60);houseTick(houseTime+50);if(real.event!=='water')throw Error('water');
   $('bill').querySelector('button').click();choose(DRYER);real.fan=59.9;houseTick(houseTime+115);
   if(real.event!=='power')throw Error('dryer');
   $('bill').querySelector('button').click();
   openRoom(3);for(let i=0;i<130;i++)spill(0,0,unit,aqua);measure();
   houseTick(houseTime+2300);if(!real.clean)throw Error('mother');
   real.clean.variant=0;real.clean.stains=[];washFrame(2);saveGame();unpack(readSave('resume'));if(real.clean.left!==118)throw Error('timer');
 });
 for(let i=0;i<2;i++){
  const point=await p.evaluate(()=>{let point;targets((p,k,n,x,y)=>point={x,y});return point});
  await p.mouse.move(point.x,point.y);await p.mouse.down();await p.mouse.move(722,252);
  await p.evaluate(()=>washFrame(.73));await p.mouse.up()
 }
 assert.equal(await p.evaluate(()=>real.event),'clean');
 await p.tap('#bill button');
 await p.evaluate(()=>{
  if(real.cash!==200||beads.length)throw Error('reward');
  startCleaningTest();function startCleaningTest(){spawn(5);startCleaning();washFrame(120.01)}
  if(real.event!=='timeout')throw Error('timeout');$('bill').querySelector('button').click();
  $('play').click();playing=false;choose(11);
  houseTick(houseTime+810);if(!fridgeModel.visible)throw Error('fridge');
  houseTick(houseTime+1050);if(real.event!=='slipper')throw Error('shoe');
  $('bill').querySelector('button').click();$('play').click();playing=false;choose(10);
  houseTick(houseTime+4930);if(real.event)throw Error('early fire');
  houseTick(houseTime+90);if(real.event!=='fire'||readSave('resume'))throw Error('fire');
  $('bill').querySelector('button').click();
  $('movie').click();trackChoice.length=scenes17.length;$('premiereGo').click();playing=false;
  if(!movieScore?.src.loop||new Set(film.order).size!==scenes17.length)throw Error('reel order');
  for(let n=0;n<scenes17.length;n++){
   if(film.n!==n||locationId!==scenes17[film.order[n]][0])throw Error('film cut');
   for(let i=0;i<33;i++){movieFrame(.205);step(1/60)}
   redraw();if(saveGame())throw Error('film saved');movieFrame(.32)
  }
  if(film||movieScore||!$('show').hidden)throw Error('film end')
 });
 
 await p.tap('#filmLength button:first-child');
 await p.setInputFiles('#movieSong',{name:'bad.wav',mimeType:'audio/wav',buffer:Buffer.from('bad')});
 await p.waitForFunction(()=>!$('premiereGo').disabled&&!trackChoice.useFile);
 let wav=Buffer.alloc(44144);
 wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
 wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(22050,24);wav.writeUInt32LE(44100,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
 for(let i=0;i<22050;i++)wav.writeInt16LE(4200*Math.sin(i*.15),44+2*i);
 await p.setInputFiles('#movieSong',{name:'sample.wav',mimeType:'audio/wav',buffer:wav});
 await p.waitForFunction(()=>trackChoice.useFile);
 await p.tap('#premiereGo');
 await p.waitForFunction(()=>moviePlayer?.currentTime>0&&moviePlayer.loop&&!moviePlayer.paused&&!movieScore);
 await p.tap('#nextShot');assert.ok(await p.evaluate(()=>film.n===1&&film.order.length===5&&moviePlayer?.loop));
 await p.tap('#endFilm');assert.ok(await p.evaluate(()=>!film&&!moviePlayer&&!movieScore));
 await p.tap('#movie');await p.tap('#builtin');await p.tap('#premiereGo');
 assert.ok(await p.evaluate(()=>movieScore?.src.loop&&!moviePlayer));
 await p.tap('#endFilm');
 await p.tap('#quality');await p.uncheck('#realistic');await p.tap('#save');
 assert.equal(await p.evaluate(()=>readSave('resume')),ordinary);
 await p.tap('#resume');assert.ok(await p.evaluate(()=>!real&&jars[0].infinite));
 assert.deepEqual(errors,[]);console.log('PASS sources, saved volume, wallet, tools, timer, towel, events, movie and isolated saves');
 }finally{await b.close()}
})()

