// Browser-only MP4 output. Capture the game's renderer and sound bus, never the desktop or microphone.
(()=>{
'use strict';
if(location.pathname.startsWith('/android_asset/')||/; wv\)/i.test(navigator.userAgent))return;
const button=$('recordGo'),note=$('recNote'),label=$('takeIndicator');
let session=null,preparing=false,songNode=null,prevURL=null,downloadOnly=typeof window.showSaveFilePicker!=='function';
$('betaOpt').hidden=false;
$('recordBeta').oninput=e=>{draft.recordBeta=e.target.checked};
button.innerHTML=svg('M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12')+'Записать MP4';
function info(s=''){note.textContent=s;note.hidden=!s}
function sync(){
 const enabled=!!config.recordBeta;
 button.hidden=!enabled;
 if(!enabled)note.hidden=true;else if(downloadOnly&&!note.textContent)info('Браузер скачает файл после показа.');
 button.disabled=!!session||preparing||audioPending;
 $('premiereGo').disabled=preparing||!!session||audioPending;
 $('closeReel').disabled=preparing||!!session;
 $('cinemaCard').querySelectorAll('button:not(#premiereGo,#closeReel,#recordGo),input').forEach(b=>b.disabled=preparing||!!session)
}
function state(){return !!session&&session.rec.state!=='inactive'}
function frame(){
 const s=session;
 if(!s||s.rec.state!=='recording')return;
 const now=performance.now();if(now-s.last<31)return;s.last=now;
 const {c,w,h}=s,src=R.domElement;
 c.fillStyle='#080a10';c.fillRect(0,0,w,h);
 // Fit the unmodified WebGL frame to a fixed even video size, including after a resize.
 const scale=Math.min(w/src.width,h/src.height),a=src.width*scale,b=src.height*scale;
 const x=(w-a)/2,y=(h-b)/2;
 c.drawImage(src,x,y,a,b);if(!fx18.hidden)c.drawImage(fx18,x,y,a,b);
 c.fillStyle=s.shade;c.fillRect(0,0,w,h);
 c.fillStyle='#080a10';c.fillRect(0,0,w,h*.074);
 c.fillStyle='#ffab79';c.font='bold '+Math.round(h*.03)+'px Arial';c.textAlign='center';c.textBaseline='middle';
 c.fillText(screen17.querySelector('header').textContent,w*.5,h*.037,w*.94);
 c.font='italic bold '+Math.round(h*.043)+'px Georgia';c.fillStyle='#fff0d6';
 c.fillText(screen17.querySelector('h2').textContent,w*.5,h*.947,w*.94);
 if(film.t<.26){c.fillStyle='rgba(0,0,0,'+clamp(1-film.t/.26,0,1)+')';c.fillRect(0,0,w,h)}
 s.frames++
}
function release(s){
 for(let tr of s.stream.getTracks())tr.stop();
 if(s.audio)try{soundBus.disconnect(s.audio)}catch{}
}
async function finalize(s){
 if(s.finished)return;s.finished=true;
 let success=false;
 try{
  await s.pending;
  if(s.error||!s.bytes||!s.frames)throw Error('encoding');
  if(s.writer){
   await s.writer.close();info('Фильм сохранён · '+s.name)
  }else{
   if(prevURL)URL.revokeObjectURL(prevURL);
   prevURL=URL.createObjectURL(new Blob(s.chunks,{type:'video/mp4'}));
   info('Готово. ');const a=document.createElement('a');a.href=prevURL;a.download=s.name;a.textContent='Скачать MP4';a.style.color='#ffe1aa';note.append(a);a.click()
  }
  success=true
 }catch{
  try{await s.writer?.abort()}catch{}
  info('Не удалось записать MP4. Проверь место на диске и поддержку кодека в браузере.')
 }finally{
  release(s);session=null;preparing=false;label.hidden=true;sync();
  if(!success&&film)endFilm(true)
 }
}
function stop(){
 const s=session;if(!s)return false;
 label.hidden=true;info('Сохраняю фильм…');
 if(s.rec.state!=='inactive')s.rec.stop();
 return true
}
function visibility(){
 if(!state())return;
 const r=session.rec;
 if(document.hidden&&r.state==='recording')r.pause();
 else if(!document.hidden&&r.state==='paused')r.resume()
}
function music(a){
 if(!session?.audio)return false;
 songNode=audioCtx.createMediaElementSource(a);a.volume=trackChoice.volume;songNode.connect(soundBus);return true
}
function releaseAudio(){if(songNode){songNode.disconnect();songNode=null}}
function supported(){
 if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)return '';
 return ['video/mp4;codecs=avc1.42001f,mp4a.40.2','video/mp4;codecs=avc1,mp4a.40.2','video/mp4;codecs=avc1.42001f,opus','video/mp4;codecs=vp9,opus','video/mp4'].find(m=>MediaRecorder.isTypeSupported(m))
}
button.onclick=async()=>{
 if(!config.recordBeta||session||preparing||audioPending)return;
 const mimeType=supported();
 if(!mimeType){info('Этот браузер не умеет записывать MP4. Попробуй открыть игру в Chrome или Edge на компьютере.');return}
 preparing=true;sync();info('');if(prevURL){URL.revokeObjectURL(prevURL);prevURL=null}
 let name='SoapChaos-'+new Date().toISOString().slice(0,19).replaceAll(':','-')+'.mp4';
 let writer=null,stream=null,audio=null;
 try{
  // Invoke the native picker in the original click event, before creating the first shot.
  const chooser=!downloadOnly&&typeof window.showSaveFilePicker==='function'?window.showSaveFilePicker({
   suggestedName:name,types:[{description:'Фильм MP4',accept:{'video/mp4':['.mp4']}}],excludeAcceptAllOption:true
  }):null;
  audioCtx??=new AudioContext();const ready=audioCtx.resume().catch(()=>{});
  if(chooser){const dest=await chooser;name=dest.name;writer=await dest.createWritable()}
  await ready;
  if(!audioReady())throw Error('audio');
  audioUpdate();
  const canvas=document.createElement('canvas'),ratio=innerWidth/innerHeight;
  const w=canvas.width=2*Math.round(Math.min(1280,720*ratio)/2),h=canvas.height=2*Math.round(Math.min(720,1280/ratio)/2);
  const c=canvas.getContext('2d',{alpha:false}),shade=c.createLinearGradient(0,0,0,h);
  shade.addColorStop(0,'#080a10');shade.addColorStop(.14,'transparent');shade.addColorStop(.77,'transparent');shade.addColorStop(.934,'#080a10');
  stream=canvas.captureStream(30);
  audio=audioCtx.createMediaStreamDestination();soundBus.connect(audio);stream.addTrack(audio.stream.getAudioTracks()[0]);
  const rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:4100000,audioBitsPerSecond:128000});
  const s={rec,stream,audio,c,w,h,shade,writer,name,bytes:0,frames:0,chunks:[],last:-100,pending:Promise.resolve()};
  rec.ondataavailable=({data})=>{
   if(!data.size||s.error)return;
   s.bytes+=data.size;
   if(!writer){s.chunks.push(data);return}
   s.pending=s.pending.then(()=>s.error?undefined:writer.write(data)).catch(e=>{s.error=e;if(rec.state!=='inactive')rec.stop()})
  };
  rec.onerror=e=>{s.error=e.error||true};
  rec.onstop=()=>finalize(s);
  rec.start(1000);session=s;preparing=false;label.hidden=false;
  newReel();redraw()
 }catch(err){
  if(session){session.error=err;stop();return}
  if(stream)release({stream,audio});
  try{await writer?.abort()}catch{}
  preparing=false;sync();
  if(!downloadOnly&&!writer&&['NotAllowedError','SecurityError','TypeError'].includes(err.name)){
   downloadOnly=true;info('Диалог сохранения недоступен. Нажми «Записать MP4» ещё раз, чтобы скачать файл после показа.')
  }else info(err.name==='AbortError'?'':'Не удалось начать запись. Проверь доступ к файлу и поддержку MP4.')
 }
};
window.addEventListener('beforeunload',event=>{
 if(session){event.preventDefault();event.returnValue=''}
});
videoKit={frame,sync,stop,music,releaseAudio,visibility,active:state,busy:()=>preparing||!!session&&!film};
sync()
})();

