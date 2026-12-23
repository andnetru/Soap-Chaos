const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:800,height:380},hasTouch:true}),errors=[];
 p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e);console.error(e)});
 await p.goto(require('node:url').pathToFileURL(__dirname+'/assets/index.html').href);

p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))});
await p.tap('#play');await p.tap('#skipGuide');
let point=await p.evaluate(()=>{playing=false;drawer(false);openRoom(3);spawn(12,-2);const gel=parts[0];gel.r=.51;gel.y=lip+.48;
let j=useVessel(45,2);redraw();let v=new T.Vector3(gel.x,gel.y,0).project(cam);return [innerWidth*(1+v.x)/2,innerHeight*(1-v.y)/2]});
await p.tap('#wand');await p.touchscreen.tap(...point);
await p.selectOption('#artPattern',{index:2});await p.selectOption('#artMotion',{index:2});await p.fill('#artHard','500');
await p.locator('#artScale').evaluate(e=>{e.value=185;e.dispatchEvent(new Event('input',{bubbles:true}))});
await p.check('#artGlow');await p.screenshot({path:__dirname+'/../wand20.png'});await p.tap('#artApply');
console.log(await p.evaluate(()=>{
 let g=parts[0];let j=jars[0];styleObject(j,{...defaultArt(j),one:'#1266cc',two:'#ee4a17',pattern:3,size:1.2});
 for(let i=0;i<80;i++)step(1/60);
 redraw();return [g.r,g.art,bodies.get(g)?.b.shapes[0].boundingSphereRadius,j.r,j.limit,beads.length,R.getContext().getError()]
}));await p.screenshot({path:__dirname+'/../paint20.png'});
console.log(await p.evaluate(()=>{unpack(pack());redraw();let g=parts[0],j=jars[0];if(strength(g)!==500||j.art.size!==1.2||g.art.pattern!==2)throw Error('art lost');
let r=g.r;crushGel(g,0,1,true);if(g.gone||g.r!==r)throw Error('weak');g.art.lock=true;for(let i=0;i<505;i++)crushGel(g,0,1,true);if(g.gone)throw Error('lock');
let out=[];for(let [tool,k] of [[3,12],[3,13],[3,5],[3,27],[21,12],[21,5]]){
 openRoom(3);choose(tool,0);hand.a=0;hand.y=3;let x=tool===3?.342:0;
 const p=particle(k,x,2.77,0);parts.push(p);let before=p.r;
 spinning=false;powerContact(p);if(p.outline||p.r!==before||p.gone)throw Error('off');
 if(tool===3)spinning=true;else{hand.setting=1;p.art={...defaultArt(p),strength:500}}
 for(let i=0;i<(tool===3?1:16);i++){clock+=.11;powerContact(p)}
 if(!p.outline&&p.r===before&&!p.gone)throw Error('strike '+k+' '+tool+' '+p.wear);
 out.push([k,tool,!!p.outline,p.gone||false]);redraw()
}return out}));console.log(errors);assert.deepEqual(errors,[]);
}finally{await b.close()}})()

