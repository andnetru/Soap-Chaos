const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:800,height:380},hasTouch:true}),errors=[];
 p.setDefaultTimeout(7500);p.on('pageerror',e=>{errors.push(e);console.error(e)});
 const game=__dirname+'/build/SoapChaos-1.0-RC3.html';
 await p.route('http://localhost/soap.html',r=>r.fulfill({path:game,contentType:'text/html; charset=UTF-8'}));await p.goto('http://localhost/soap.html');

 await p.tap('#quality');await p.check('#recordBeta');await p.tap('#save');await p.tap('#movie');await p.tap('#editFilm');
 await p.fill('#shotSearch','сбой копирования');await p.locator('#catalogShots button').first().tap();await p.tap('#acceptCut');
 let wav=Buffer.alloc(44144);
 wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
 wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(22050,24);wav.writeUInt32LE(44100,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
 for(let i=0;i<22050;i++)wav.writeInt16LE(4200*Math.sin(i*.15),44+2*i);
 await p.setInputFiles('#movieSong',{name:'sample.wav',mimeType:'audio/wav',buffer:wav});
 await p.waitForFunction(()=>trackChoice.useFile);
 

 await p.evaluate(()=>{window.showSaveFilePicker=async options=>{
   if(film||!options.suggestedName.endsWith('.mp4'))throw Error('wrong order');
   const dir=await navigator.storage.getDirectory();
   window.testHandle=await dir.getFileHandle('file18.mp4',{create:true});return testHandle
 }});
 await p.tap('#recordGo');
 await p.waitForTimeout(1000);console.log(await p.evaluate(()=>[!!moviePlayer,!!movieScore,film?.act,$('recNote').textContent,videoKit.active()]));
 await p.waitForFunction(()=>!videoKit.active()&&$('recNote').textContent.includes('сохранён'),null,{timeout:16000});
 let check=await p.evaluate(async()=>{
  let file=await testHandle.getFile(),v=document.createElement('video');v.src=URL.createObjectURL(file);
  await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(Error(v.error?.message))});
  let d=audioCtx.createMediaElementSource(v),a=audioCtx.createAnalyser(),buf=new Float32Array(4096);
  d.connect(a);a.connect(audioCtx.destination);await v.play();let max=0,peak=-Infinity;for(let i=0;i<36;i++){await new Promise(r=>setTimeout(r,100));a.getFloatTimeDomainData(buf);max=Math.max(max,...buf);a.getFloatFrequencyData(buf);const bin=Math.round(526*a.fftSize/audioCtx.sampleRate);peak=Math.max(peak,...buf.slice(bin-1,bin+2))}
  v.pause();return [file.name,file.size,v.duration,max,peak,v.webkitAudioDecodedByteCount,$('recNote').textContent]
 });console.log(check);assert.ok(check[3]>.01&&check[4]>-48);
 assert.deepEqual(errors,[]);
 }finally{await b.close()}
})()



