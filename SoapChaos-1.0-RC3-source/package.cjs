// Release packaging. The bundled key is public to the local player. Never put secrets in these assets.
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),zlib=require('node:zlib');
process.chdir(__dirname);
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'');
const lib=fs.existsSync('terser21.js')?'terser21.js':'../terser21.js';
const code=read(lib);
if(crypto.createHash('sha256').update(code).digest('hex')!=='ac4c20a115313612e52b93153165861ec710d2ec0329f27b968110d53df9c116')throw Error('Use terser 5.39.0 dist/bundle.min.js, unmodified');
const ctx={};vm.runInNewContext(code,ctx);
const android=process.argv[2]==='apk';
const key=crypto.randomBytes(32),iv=crypto.randomBytes(12);
function seal(data){
 const c=crypto.createCipheriv('aes-256-gcm',key,iv);
 const sealed=Buffer.concat([iv,c.update(data),c.final(),c.getAuthTag()]);
 const d=crypto.createDecipheriv('aes-256-gcm',key,sealed.subarray(0,12));
 d.setAuthTag(sealed.subarray(-16));
 if(!Buffer.concat([d.update(sealed.subarray(12,-16)),d.final()]).equals(data))throw Error('Bundle mismatch');
 return sealed
}
(async()=>{
 fs.mkdirSync('build/release-assets',{recursive:true});
 let h=read('assets/index.html'),js=['room.js','audio.js','lab.js'].map(x=>read('assets/'+x)).join('\n;\n');
 h=h.replaceAll('extra22.webp','data:image/webp;base64,'+fs.readFileSync('assets/extra22.webp').toString('base64'));
 if(!android)js+='\n;\n'+read('recorder.js');
 const out=await ctx.Terser.minify("'use strict';\n"+js,{ecma:2020,compress:{passes:1},mangle:true,format:{comments:false,inline_script:true}});
 new vm.Script(out.code);
 h=h.slice(0,h.indexOf('<script src="room.js"'));
 const core=['three.min.js','models.js','wall.js','cannon.js'];
 if(android){
  for(const name of [...core,'items.webp','LICENSE-audio.txt','LICENSE-cannon.txt','LICENSE-three.txt'])fs.copyFileSync('assets/'+name,'build/release-assets/'+name);
  h+='<script>'+out.code+'</script></html>';
  const bytes=zlib.gzipSync(Buffer.from(h));
  fs.writeFileSync('build/release-assets/game.bin',seal(bytes));
  fs.writeFileSync('build/Lab.java',read('Lab.java').replace('KEY_TO_INSERT',key.toString('base64')));
 }else{
  for(const f of core)h=h.replace('<script src="'+f+'"></script>',()=>'<script>'+read('assets/'+f)+'</script>');
  h=h.replaceAll('items.webp','data:image/webp;base64,'+fs.readFileSync('assets/items.webp').toString('base64'));
  const payload=seal(Buffer.from(out.code));
  h=h.replace('id="menu"','id="menu" hidden');
  h+='<script>('+(async function boot(k,data){
   const el=document.getElementById('menu');
   try{
    const unpack=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0)),a=unpack(data);
    const key=await crypto.subtle.importKey('raw',unpack(k),'AES-GCM',false,['decrypt']);
    const source=await crypto.subtle.decrypt({name:'AES-GCM',iv:a.subarray(0,12)},key,a.subarray(12));
    const s=document.createElement('script');s.textContent=new TextDecoder().decode(source);document.body.appendChild(s);s.remove();
   }catch(e){document.getElementById('home').textContent='Soap & Chaos · Открой файл локально в Edge или Chrome с поддержкой Web Crypto.';console.error(e)}
   el.hidden=false
  }).toString()+')("'+key.toString('base64')+'","'+payload.toString('base64')+'")</script></html>';
  h+='<!--'+read('assets/LICENSE-audio.txt').replaceAll('--','  ')+read('assets/LICENSE-cannon.txt')+read('assets/LICENSE-three.txt')+'-->';
  fs.writeFileSync('build/SoapChaos-1.0-RC3.html',h)
 }
 console.log(android?'Android':'HTML','minified JS',Buffer.byteLength(out.code),'bytes')
})().catch(e=>{console.error(e);process.exitCode=1});




