const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:800,height:380},hasTouch:true}),errors=[];
 p.setDefaultTimeout(14000);p.on('pageerror',e=>{errors.push(e);console.error(e)});
 await p.goto(require('node:url').pathToFileURL(__dirname+'/assets/index.html').href);
await p.tap('#play');await p.tap('#skipGuide');const curves=await p.evaluate(()=>{
 playing=false;drawer(false);openRoom(0);for(let n=0;n<840;n++)addBead((n%12-5.5)*.212,base+.14+Math.floor(n/144)*.223,(Math.floor(n/12)%12-5.5)*.212,aqua,properties(0));
 for(let i=0;i<40;i++)step(1/60);
 choose(7,0);hand.guideUntil=clock+10;hand.ty=base+.12;let m=[];
 for(let k=0;k<400;k++){
  if(k===109)for(let b of beads){b.u-=b.z*1.6;b.w+=b.x*1.6}if(k<110){hand.tx=cos(k*.119);hand.tz=sin(k*.119)}
  step(1/60);
  if(k%50===9){let all=beads.filter(p=>p.basin);m.push([k,...[all.reduce((a,p)=>a+p.x*p.w-p.z*p.u,0)/all.length,all.reduce((a,p)=>a+Math.hypot(p.u,p.w),0)/all.length,Math.hypot(hand.vx,hand.vz),energy].map(x=>+x.toFixed(4))])}
 }
 openRoom(3);topView=true;angle=.915;setCamera();for(let i=0;i<6;i++)spawn(0,0);for(let i=0;i<210;i++)step(1/60);redraw();return m
});console.log(curves);assert.ok(curves.at(-1)[2]<.052&&Math.abs(curves.at(-1)[1])<.03);
await p.evaluate(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)};
 real=houseStart();houseMode();
 for(let i=0;i<5;i++){
  openRoom(3);spawn(5,2);spill(0,0,unit,aqua);measure();startCleaning(i);
  const w=real.clean;check(nextChore22(w)===(i===1||i===2?i:0),'order');
  for(let turn=0;turn<6;turn++){
   const list=[];targets((p,k,n,x,y)=>list.push([x/innerWidth,y/innerHeight]));
   for(let xy of list)wipePath(w,...xy);
   for(let stain of w.stains)wipePath(w,...spot22(w,stain));
   scrubPointer=1;w.x=.905;w.y=.76;washFrame(.78);scrubPointer=null;
   if(!real.clean)break
  }
  check(real.event==='clean','failed variant '+i);$('bill').querySelector('button').click()
 }
});
console.log("All five chores completed")
assert.deepEqual(errors,[])}finally{await b.close()}})()

