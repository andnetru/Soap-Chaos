const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:800,height:380},hasTouch:true}),errors=[];
 p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e);console.error(e)});
 await p.goto(require('node:url').pathToFileURL(__dirname+'/build/SoapChaos-1.0-RC3.html').href);

 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-300))});
 const pic=async n=>p.screenshot({path:__dirname+'/'+n+'.png'});
 await p.tap('#movie');assert.ok(await p.isHidden('#recordGo'));await p.tap('#closeReel');
 await p.tap('#quality');await p.check('#recordBeta');await pic('prefs18');await p.tap('#save');
 await p.reload();await p.tap('#movie');await pic('browser18');
 await p.tap('#editFilm');await p.fill('#shotSearch','смыв');await p.selectOption('#shotRoom','5');
 await p.locator('#catalogShots button').filter({hasText:'Унитаз на взлёте'}).tap();
 await p.fill('#shotSearch','тапок');await p.locator('#catalogShots button').first().tap();await p.locator('#planShots .shotInfo').first().locator('button').nth(1).tap();await p.tap('#acceptCut');
 assert.deepEqual(await p.evaluate(()=>cut),[35,28]);
 await p.evaluate(()=>{window.showSaveFilePicker=async opt=>{if(film||!opt.suggestedName.endsWith('.mp4'))throw Error('order');throw new DOMException('cancel','AbortError')}});
 await p.tap('#recordGo');assert.ok(await p.evaluate(()=>!film&&!videoKit.active()&&!$('recordGo').disabled));
 await p.evaluate(()=>{window.showSaveFilePicker=undefined});
 const dl=p.waitForEvent('download',{timeout:24000});
 await p.tap('#recordGo');await p.waitForTimeout(2080);await pic('rec18');
 console.log('status',await p.evaluate(()=>[film?.act,videoKit.active(),$('recNote').textContent]));
 let down=await dl;await down.saveAs(__dirname+'/test18.mp4');
 const result=await p.evaluate(async()=>{
  let v=document.createElement('video');v.src=$('recNote').querySelector('a').href;
  await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(Error(v.error?.message))});
  v.muted=true;await v.play();await new Promise(r=>setTimeout(r,1050));v.pause();
  let c=document.createElement('canvas');c.width=128;c.height=72;let ctx=c.getContext('2d');ctx.drawImage(v,0,0,128,72);
  let frame=ctx.getImageData(0,0,128,72).data;
  return {w:v.videoWidth,h:v.videoHeight,duration:v.duration,audio:v.webkitAudioDecodedByteCount,colors:new Set(frame).size,t:v.currentTime,bytes:(await (await fetch(v.src)).blob()).size,ready:!$('recordGo').disabled}
 });
 console.log(result);assert.ok(result.colors>65&&result.bytes>50000&&result.ready&&result.t>.1);assert.deepEqual(errors,[]);
 }finally{await b.close()}
})()



