const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:800,height:380},hasTouch:true}),errors=[];
 p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e);console.error(e)});
 await p.goto(require('node:url').pathToFileURL(__dirname+'/assets/index.html').href);

await p.tap('#play');await p.tap('#skipGuide');
const differences=await p.evaluate(()=>{
 playing=false;drawer(false);openRoom(0);drawer(false);
 for(let y=.4;y<2.1;y+=.21)for(let x=-1.52;x<=1.52;x+=.21)for(let z=-.1;z<1.6;z+=.21){
  let d=addBead(x,y,z,aqua,properties(0));d.basin=true;d.r=.16
 }
 let j=placeDish(0,0);j.y=j.ty=1.09;j.a=.12;
 const gl=R.getContext(),stats=[];
 for(let i=0;i<3;i++){
  config.level=i;[config.scale,config.rate,config.refraction,config.detail]=presets[i];resize();
  function sample(visible){
   j.g.visible=visible;redraw();
   let w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
   const pixels=new Uint8Array(4*w*h);
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   if(gl.getError())throw Error('WebGL error '+i);
   return pixels
  }
  const a=sample(true),b=sample(false);let dif=0;
  let w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
  const pos=new T.Vector3(0,j.y,0).project(cam);
  const mid=Math.round(h*(1+pos.y)*.5);
  for(let y=mid-9;y<mid+9;y++)for(let x=Math.floor(w*.415);x<w*.585;x++){
   const off=4*(x+y*w);
   if(Math.abs(a[off]-b[off])+Math.abs(a[off+1]-b[off+1])+Math.abs(a[off+2]-b[off+2])>14)dif++
  }
  stats.push(dif)
 }
 return stats
});
console.log('Submerged glass, visible pixels',differences);
assert.ok(differences.every(v=>v>90));assert.deepEqual(errors,[]);
}finally{await b.close()}})()

