const {chromium}=require('playwright');
(async()=>{let b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});try{
let p=await b.newPage({viewport:{width:1100,height:540},hasTouch:true});p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
await p.goto('file:///'+__dirname.replaceAll('\\','/')+'/assets/index.html');
const assert=require('node:assert/strict');
await p.setViewportSize({width:800,height:380});
await p.click('#play');
let r=await p.evaluate(async asset=>{
 playing=false;
 const positions=new Set();let art=0,more=0;
 for(let t of [0,1,2,3,4,6,7,8]){
  inventory(t);more+=document.querySelectorAll('#row .extra22').length;
  for(let m of document.querySelectorAll('#row .portrait')){
   let card=m.closest("button").getBoundingClientRect(),box=m.getBoundingClientRect();if(Math.abs(card.height-card.width)>.5||Math.abs(box.height-box.width)>.5)throw Error("Not square "+t+" "+JSON.stringify([card,box]));positions.add(m.style.backgroundPosition);art++
  }
 }
 if(more!==10)throw Error('Missing extra portraits '+more);const tag=document.querySelector('#row .portrait'),url=getComputedStyle(tag).backgroundImage;
 const sheetImage=new Image();sheetImage.src=url.includes("data:image/")?url.slice(5,-2):asset;await sheetImage.decode();
 const canvas=document.createElement('canvas');canvas.width=canvas.height=160;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 for(let i=0;i<179;i++){
  ctx.clearRect(0,0,160,160);ctx.drawImage(sheetImage,(i%10)*160,Math.floor(i/10)*160,160,160,0,0,160,160);
  let count=0,a=ctx.getImageData(0,0,160,160).data;for(let j=3;j<a.length;j+=4)if(a[j]>20)count++;
  if(count<150)throw Error('Missing picture '+i)
 }
 drawer(false);openRoom(3);let j=placeDish(0,-2),other=placeDish(0,2);fillJar(j,.53);
 for(let i=0;i<55;i++)step(1/60);
 let mass=()=>beads.reduce((s,p)=>s+p.amount,0),start=mass();
 choose(6,j.x);let d=beads.find(q=>q.jar===j&&insideOpen(q,j));
 Object.assign(hand,{x:d.x,y:d.y,z:d.z});pipette();let dose=sample?.amount;
 Object.assign(hand,{x:other.x,y:other.y,z:other.z});pipette();
 for(let i=0;i<110;i++){clock+=1/60;pipetteFlow()}return {unique:positions.size,art,width:sheetImage.width,dose,delivered:beads.some(q=>q.jar===other),massChange:Math.abs(start-mass())}
}, "data:image/webp;base64,"+require("fs").readFileSync(__dirname+"/assets/items.webp").toString("base64"));console.log(r);assert.equal(r.unique,179);assert.equal(r.art,183);assert.equal(r.width,1600);assert.ok(r.dose>0&&r.delivered&&r.massChange<1e-6);
}finally{await b.close()}})()




