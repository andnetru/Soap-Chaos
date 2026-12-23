const {chromium}=require('playwright');
(async()=>{let b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});try{
let p=await b.newPage({viewport:{width:1100,height:540},hasTouch:true});p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
await p.goto('file:///'+__dirname.replaceAll('\\','/')+'/assets/index.html');
let snap=async n=>{await p.waitForTimeout(500);await p.screenshot({path:'work/'+n+'.png'})};
await p.click('#play');console.log(await p.evaluate(()=>{
playing=false;drawer(false);openRoom(3);let r={},run=n=>{for(let i=0;i<n;i++)step(1/60)};
for(let i=0;i<6;i++){
 seed();let j=placeDish(i,0);j.closed=false;spawn(0,0);run(99);
 r[j.name]=[j.y,j.h,j.volume,j.pattern.length,beads[0]?.y,!!beads[0]?.jar];
}
for(let k of [5,12,13]){
 seed();spawn(k);let p=parts[0];run(65);focusOn(p);held={item:p,ox:0,oy:0};p.ty=1;run(17);
 r['press'+k]=[parts.length,!!p.outline,p.squash,p.r,beads.length,p.gone];held=null;run(15);
 r['free'+k]=[parts.length,beads.length,Math.max(...parts.map(p=>Math.hypot(p.u,p.v,p.w)))];
}
seed();spawn(5);run(70);let p=parts[0];choose(5,.25);held={item:hand};hand.ty=lip+.015;run(25);for(let i=0;i<75;i++){hand.tx=.28+.38*cos(i*.15);run(1)}r.shave=[p.r,parts.map(p=>p.k).slice(0,6)];
held=null;seed();let a=useVessel(0,8.35);run(29);r.fall=[a.y,jars.length];run(46);r.out=[a.y,jars.length,beads.length];
openRoom(0);let q=particle(9,0,.54,0);parts.push(q);draining=true;let w=addBead(.2,.41,0,aqua,properties(0));run(14);r.drain1=[w.y,q.y,beads.length,parts.length];run(90);r.drain2=[beads.length,parts.length];
for(let moving of [false,true]){seed();for(let i=0;i<210;i++)addBead(Math.sin(i)*1,base+.14+.039*(i%33),Math.cos(i)*1,aqua,properties(0));run(100);spawn(5);let p=parts[0];p.r=.35;focusOn(p);held={item:p,ox:0,oy:0};p.ty=.72;for(let i=0;i<130;i++){p.tx=moving?.76*sin(i*.19):0;run(1)}r['washing'+moving]=[p.r,p.film,liquidProps.froth,parts.filter(p=>p.k===7).length];p.tx=4.5;p.ty=3;run(25);p.ty=2.44;run(45);r['trail'+moving]=[beads.filter(p=>p.trail).length,p.film];held=null}
return r
}));
}finally{await b.close()}})()


