const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:800,height:380},hasTouch:true}),errors=[];
 p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e);console.error(e)});
 await p.goto(require('node:url').pathToFileURL(__dirname+'/assets/index.html').href);
 await p.click('#play');await p.click('#skipGuide');
 await p.locator('#tabs button').nth(1).tap();
 const card=p.locator('#row button').filter({hasText:'Фен'});await card.scrollIntoViewIfNeeded();
 await card.locator('.askItem').tap();await p.click('#ok');await card.tap();
 await p.waitForFunction(()=>blowing()&&fanGain?.gain.value>.01);
 await p.locator('#dryerHeat').tap();await p.locator('#dryerTurn').tap();await p.locator('#lid').tap();
 assert.deepEqual(await p.evaluate(()=>[mode,hand.airSpeed,hand.warm,hand.facing]),[12,2,true,-1]);
 await p.locator('#lid').tap();assert.equal(await p.evaluate(()=>hand.airSpeed),3);await p.locator('#lid').tap();await p.waitForFunction(()=>!blowing()&&fanGain.gain.value<.001);
 console.log('Touch and audio OK');
 console.log(await p.evaluate(()=>{
  playing=false;const log={};
  function check(k,v,detail=true){if(!v)throw Error(k+' '+JSON.stringify(detail));log[k]=detail}
  openRoom(3);choose(12,3);hand.airSpeed=2;hand.warm=true;hand.y=lip;
  const pt=d=>[hand.x-d*cos(barrelTilt),hand.y+barrelY-d*sin(barrelTilt),0];
  const soap=particle(5,...pt(3.35));soap.film=1;parts.push(soap);
  let foam=particle(7,...pt(2.4));parts.push(foam);
  const a=addBead(...pt(4.58),aqua,properties(0)),q=addBead(...pt(2.66),aqua,properties(0)),ice=particle(18,...pt(2.9));ice.cold=1;parts.push(ice);
  const outside=addBead(6,lip+.06,0,aqua,properties(0));
  const inside=addBead(...pt(2.66),aqua,properties(0));inside.jar={closed:true};
  blowAir(1/60);
  check('foam',foam.u<-.5,foam.u);check('dry',soap.film<1,soap.film);check('evaporate',a.amount<unit,a.amount);check('ice',ice.cold<1);check('water',q.u<0&&q.props.heat>0);
  check('sealed',inside.u===0&&inside.amount===unit&&!inside.props.heat);
  check('direction',outside.u===0&&!outside.props.heat);
  let boat=placeKit(32,0);boat.modules=[34];boat.y=pt(3)[1]-.94;boat.wet=.5;let body=attach(boat).b;blowAir(1/60);
  check('sail',body.velocity.x<0,body.velocity.x);boat.modules.push(40);body.velocity.x=0;blowAir(1/60);check('anchor',body.velocity.x===0);
  beads.length=0;parts.length=0;
  let save=pack();openRoom(4);check('leave',!blowing());unpack(save);
  check('restore',blowing()&&hand.warm&&hand.airSpeed===2);
  let c=recordItem(hand);discard(hand);savedShelf.push(c);takeItem(c,4);check('transfer',blowing()&&hand.warm&&hand.airSpeed===2);
  choose(11);check('cryo',heatOn&&!blowing());redraw();
  choose(12);discard(hand);check('stop',!blowing()&&!heatOn);
  return log
 }));assert.deepEqual(errors,[])
 }finally{await b.close()}
})()

