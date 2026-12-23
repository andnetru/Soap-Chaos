const {chromium}=require('playwright');
(async()=>{let b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});try{
let p=await b.newPage({viewport:{width:1100,height:540},hasTouch:true});p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
await p.goto('file:///'+__dirname.replaceAll('\\','/')+'/assets/index.html');

let errors=[];p.on('pageerror',e=>errors.push(e.message));await p.click('#play');const results=await p.evaluate(()=>{
playing=false;drawer(false);seed();let results={},test=(name,ok,details)=>{results[name]=[!!ok,details]};let run=n=>{for(let i=0;i<n;i++)step(1/60)};
for(let i=0;i<4;i++){
 openRoom(i);let j=useVessel(1,4.35);spawn(0,j.x);run(112);test('drop'+i,j.volume>0&&beads.length===22&&Math.abs(j.volume*j.limit-.132)<1e-6&&!tapOn,[j.volume,beads[0]?.y,j.y]);
 for(let k=0;k<3;k++){spawn(0,j.x);run(14)}run(220);test('catch'+i,beads.every(p=>p.jar===j),[beads.length,beads.filter(p=>p.jar===j).length]);seed()
}
for(let i of [0,1,2,3,4,5,6,7,9,10,12]){
 let j=useVessel(i,4);let N=beads.length;
 run(90);if(j.pitcher){$('mode').click();$('mode').click();N=beads.length}
 j.guideUntil=clock+7;j.ty=5.1;j.ta=Math.PI;run(145);
 test('invert'+i,j.pitcher?j.volume<.01:N===beads.filter(p=>p.jar).length,[N,beads.filter(p=>p.jar).length,j.volume]);
 j.closed=false;run(180);test('empty'+i,j.volume<.025,j.volume);seed()
}
for(let id=0;id<2;id++){
 let a=useVessel(1,4);fillJar(a,.81);let b=placeLab(id,-4.5);placeLab(2,.35);rig.input=a;rig.output=b;rig.on=true;let n=beads.length;
 run(280);test('transfer'+id,b.volume>.8&&n===beads.length&&beads.every(p=>p.jar),[a.volume,b.volume,n,beads.length,beads.filter(p=>!p.jar).length]);seed()
}
openRoom(0);tapOn=true;run(475);tapOn=false;run(120);let start=volume;test('basin',Math.abs(volume-238*unit)<.002 && beads.filter(p=>p.basin).length>=238,[beads.length,level,volume]);spawn(12);run(35);test('impact',beads.some(p=>Math.abs(p.u)+Math.abs(p.w)>.41),level);
let data=pack(),before=JSON.parse(data).rooms[0].fluid;setSite(1);test('empty',beads.length===0);useVessel(0);setSite(0);test('same',beads.length===before.length,[before.length,beads.length]);unpack(data);test('restored',beads.length===before.length);
draining=true;run(750);test('drained',volume<.01,[volume,beads.length]);for(let l=0;l<=2;l++){
 seed();config.level=l;[config.scale,config.rate,config.refraction,config.detail]=presets[l];resize();spawn(0,5.25);run(65);redraw();
 test('liquid render '+l,l===0?dropBatch.count===22:beads.length===22&&(sheet.skin.visible||freeSamples.length===22));wipe();test('wipe '+l,!beads.length)
}
seed();let j=useVessel(1,4.16);$('mode').click();$('mode').click();let N=beads.length;serve();run(288);test('pour',!tapOn&&j.volume<.01&&Math.abs(beads.reduce((v,p)=>v+p.amount,0)-N*unit)<.00001,[j.volume,beads.length,N]);
seed();let t=useVessel(7,-4);let r=placeLab(2,4.5);rig.input=t;rig.output='sink';t.closed=false;rig.on=true;run(44);saveGame(1);openRoom(3);unpack(readSave(1));test('connections',rig.input===jars[0]&&rig.on&&rig.output==='sink'&&station()===jars[1]);
return results
});let failed=Object.entries(results).filter(([k,[ok]])=>!ok);console.log(Object.keys(results).length,'checks', JSON.stringify(failed), errors);if(failed.length||errors.length)throw Error('simulation failed')
}finally{await b.close()}})()







