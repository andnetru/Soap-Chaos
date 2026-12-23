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

await p.tap('#quality');await p.tap('#prefTabs button:nth-child(4)');
for(let [width,height] of [[800,380],[667,320],[1180,560]]){
 await p.setViewportSize({width,height});
 const pos=await p.evaluate(()=>{let card=document.querySelector('#prefs .card'); return [card.clientWidth,card.scrollWidth,card.clientHeight,card.scrollHeight,$('bgChoose').getBoundingClientRect().right]});
 console.log(width,pos);assert.ok(pos[1]<=pos[0]+1&&pos[4]<width)
}
assert.ok(await p.isDisabled('#bgListen'));let wav=Buffer.alloc(44144);
 wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
 wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(22050,24);wav.writeUInt32LE(44100,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
 for(let i=0;i<22050;i++)wav.writeInt16LE(4200*Math.sin(i*.15),44+2*i);

await p.setInputFiles('#bgFile',{name:'lounge-test.wav',mimeType:'audio/wav',buffer:wav});
await p.waitForFunction(()=>lounge.source?.currentTime>.08);
await p.tap('#save');await p.tap('#play');await p.tap('#skipGuide');
await p.waitForFunction(()=>lounge.source?.currentTime>.08&&lounge.source.loop);
await p.tap('#settings');await p.uncheck('#bgOn');await p.tap('#save');
assert.ok(await p.evaluate(()=>!config.bgOn&&!lounge.bus&&!lounge.source));
await p.tap('#settings');await p.tap('#bgDefault');await p.tap('#save');
assert.ok(await p.evaluate(()=>!lounge.bus&&!lounge.source));
await p.tap('#back');await p.waitForFunction(()=>!lounge.bus&&!lounge.source);
console.log('PASS built-in audio, file, loop, mute, default, menu');assert.deepEqual(errors,[]);
}finally{await b.close()}})()

