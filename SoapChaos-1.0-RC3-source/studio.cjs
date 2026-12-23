const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:800,height:380},hasTouch:true}),errors=[];
 p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e);console.error(e)});
 await p.goto(require('node:url').pathToFileURL(__dirname+'/assets/index.html').href);

await p.tap('#play');await p.tap('#skipGuide');
let info=await p.evaluate(()=>{
playing=false;drawer(false);
const report={},run=n=>{for(let i=0;i<n;i++)step(1/60)};
function test(name,pass,details){if(!pass)throw Error(name+' '+JSON.stringify(details));report[name]=details??true}
for(let t of [0,1,2,3,6]){
 openRoom(3);inventory(t);
 const labels=Array.from($('row').children,b=>b.querySelector('span')?.textContent);
 const list=t===0?pigments:t===1?studioTools:t===6?tableware:t===2?series.slice(0,6):series.slice(6);
 for(let [name] of list)test('card '+name,labels.includes(name),labels.includes(name)||labels)
}
for(let i=40;i<52;i++){
 openRoom(3);const jar=useVessel(i,0),n=beads.length;run(75);
 test('fill '+i,jar.closed&&jar.volume>.74&&beads.every(p=>p.jar===jar),n);
 const data=pack();unpack(data);let j=jars[0];
 test('load '+i,beads.length===n&&j.name===vessels[i]&&j.index===i-19&&beads.every(p=>p.props.look===(j.props.look||0)));
 j.guideUntil=clock+7;j.ty=5.1;j.ta=Math.PI;run(120);
 test('seal '+i,beads.filter(p=>p.jar===j).length===n);
 j.closed=false;run(220);test('pour '+i,j.volume<.14,j.volume)
}
for(let i=7;i<13;i++){
 openRoom(3);const j=placeDish(i,0);j.closed=false;spawn(0,0);run(130);
 test('dish '+i,j.volume>0&&Number.isFinite(j.volume),[j.volume,j.limit]);redraw()
}
for(let i=72;i<80;i++){
 openRoom(0);if(i>=76){spawn(0,0);run(100)}spawn(i,0);run(140);
 test('finish '+i,beads.some(p=>p.props.look===1+(i-72)%4));redraw()
}
for(let i=17;i<=20;i++){
 openRoom(3);choose(i,1);hand.y=3;hand.a=0;let q=addBead(.69,3.27,0,aqua,properties(0));
 toolAction();studioStep();redraw();
 test('gear '+i,[beads.length>1,q.u>0,q.props.look===1,q.w<0][i-17]);
 let saved=pack();unpack(saved);test('gear save '+i,mode===i&&hand.setting===1);run(2);
}
test('WebGL',!R.getContext().getError());
return [Object.keys(report).length, Object.entries(report).filter(([k])=>k.startsWith('dish')||k.startsWith('pour'))]
});console.log(info);assert.deepEqual(errors,[]);
}finally{await b.close()}})()

