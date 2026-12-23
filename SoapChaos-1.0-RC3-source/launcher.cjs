const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:800,height:380},hasTouch:true}),errors=[];
 p.setDefaultTimeout(14000);p.on('pageerror',e=>{errors.push(e);console.error(e)});
 await p.goto(require('node:url').pathToFileURL(__dirname+'/assets/index.html').href);
await p.tap('#play');if(await p.isVisible('#skipGuide'))await p.tap('#skipGuide');await p.setViewportSize({width:1024,height:1024});await p.waitForTimeout(380);
for(let adaptive of [false,true]){const data=await p.evaluate(adaptive=>{
 playing=false;drawer(false);openRoom(0);config.detail=true;config.scale=100;config.refraction=false;config.level=2;renderScale=1;config.surfaceScale=100;resize();R.setSize(1024,1024,false);
 angle=.205;setCamera();cam.left=cam.bottom=adaptive?-4.095:-2.73;cam.top=cam.right=adaptive?4.095:2.73;cam.position.set(-.04,3.08+22*sin(angle),22*cos(angle));cam.lookAt(-.04,3.08,0);cam.updateProjectionMatrix();cam.updateMatrixWorld();
 choose(7,1,-2.97);Object.assign(hand,{a:-.025,x:1.04,z:-2.95,y:lip+.02});tools[7].scale.setScalar(1.13);
 faucet.position.x=-1.16;faucet.scale.setScalar(.91);
 let c=new T.Color('#0098dd');for(let y=.4;y<2.1;y+=.225)for(let x=-2.26;x<2.26;x+=.221)for(let z=-2.26;z<2.26;z+=.221)if(Math.hypot(x,z)<radius(y)-.15){let b=addBead(x,y+.027*sin(3*x+z*2),z,c,properties(0));b.size=.235;b.r=.164;b.basin=true}
 const bead=paint(0x61d8ff,.8);ball(scene,-.1,3.71,-.25,.102,bead,.15,.105);ball(scene,-.132,3.78,-.18,.023,0xffffff);
 for(let [x,y,z,s] of [[.49,2.2,-1,.16],[.73,2.17,-.87,.087],[.31,2.14,-.94,.075],[-.8,2.26,-1.25,.198],[-.58,2.155,-1.19,.079],[1.41,2.31,-.88,.25],[-1.38,2.17,-.7,.1],[.92,2.93,0,.098],[-.64,2.76,.09,.13]]){
  ball(scene,x,y,z,s,paint(0xcdffff,.58));ball(scene,x-.36*s,y+.49*s,z+.83*s,s*.26,0xffffff)
 }
 measure();redraw();const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');ctx.filter='saturate(132%) contrast(107%)';ctx.drawImage(R.domElement,0,0,512,512);const tiny=document.createElement("canvas");tiny.width=160;tiny.height=80;let tx=tiny.getContext("2d");tx.drawImage(canvas,0,0,64,64);tx.beginPath();tx.arc(113,32,32,0,2*pi);tx.clip();tx.drawImage(canvas,81,0,64,64);return [canvas.toDataURL(),tiny.toDataURL()]
},adaptive);require('fs').writeFileSync(__dirname+(adaptive?'/res/drawable-nodpi/soap_scene.png':'/res/drawable-nodpi/soap_basin.png'),Buffer.from(data[0].split(',')[1],'base64'));}
assert.deepEqual(errors,[])}finally{await b.close()}})()

