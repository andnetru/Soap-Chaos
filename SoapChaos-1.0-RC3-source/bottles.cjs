const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:800,height:380},hasTouch:true}),errors=[];
 p.setDefaultTimeout(14000);p.on('pageerror',e=>{errors.push(e);console.error(e)});
 await p.goto(require('node:url').pathToFileURL(__dirname+'/assets/index.html').href);
await p.tap('#play');await p.tap('#skipGuide');
p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
console.log(await p.evaluate(()=>{
 playing=false;drawer(false);openRoom(3);config.detail=true;config.scale=100;renderScale=1;config.fineness=5;config.refraction=true;resize();
 const run=n=>{for(let i=0;i<n;i++)step(1/60);redraw()};
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 for(let [n,i] of [17,4,0,10,7,40].entries())useVessel(i,(n-2.5)*1.76);
 const start=jars.map(j=>j.volume);
 run(130);
 let widths=jars.map((j,i)=>{
  check(j.hasColumn23&&Math.abs(start[i]-j.volume)<.001,'fill '+j.name+' '+[j.hasColumn23,j.volume,start[i]]);
  let {pos,sides}=j.column23;
  let width=(pos.getX(14*sides)-pos.getX(14*sides+sides/2))/(2*j.r);
  check(width>.61,'width '+j.name+' '+width);
  return [j.name,+width.toFixed(2)]
 });
 let j=jars[0],mass=j.volume;
 check(j.column23.m.material.uniforms.prism.value===2,'rainbow shader');
 j.tx=j.x;j.ty=4.32;j.tz=0;j.ta=.43;j.guideUntil=clock+35;run(145);
 check(j.hasColumn23,'tilted fluid');
 const {pos,sides,top}=j.column23;
 let y=[];for(let i=0;i<sides;i++)y.push(new T.Vector3().fromBufferAttribute(pos,(top-1)*sides+i).applyQuaternion(j.g.quaternion).y);
 const delta=Math.max(...y)-Math.min(...y);
 check(delta<.019,'slope '+delta);
 j.ta=Math.PI;run(130);check(!j.hasColumn23&&!j.column23.m.visible&&Math.abs(j.volume-mass)<.001,'closed inversion '+j.volume);
 j.closed=false;run(210);check(j.volume<.05,'pour '+j.volume);
 return {widths,delta,left:j.volume}
}));
assert.deepEqual(errors,[])}finally{await b.close()}})()
