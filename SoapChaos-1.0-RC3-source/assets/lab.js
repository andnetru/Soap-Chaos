'use strict';
const $=id=>document.getElementById(id),T=THREE,pi=Math.PI,TAU=2*pi,sin=Math.sin,cos=Math.cos,rand=Math.random,clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),mix=(a,b,t)=>a+(b-a)*t;
const R=new T.WebGLRenderer({canvas:$('world'),antialias:true,alpha:false}),scene=new T.Scene(),cam=new T.OrthographicCamera(-8,8,4,-4,.1,80);
const group=(root=scene)=>{const g=new T.Group();root.add(g);return g};
const paint=(color,o=1)=>new T.MeshPhongMaterial({color,shininess:54,specular:0x84808d,transparent:o<1,opacity:o,depthWrite:o===1});
const white=0xfff9e8,ink=0x304364,pink=0xff5677,gold=0xffb239,teal=0x02c4ba;
function mesh(p,geo,c,x=0,y=0,z=0){let m=new T.Mesh(geo,c.isMaterial?c:paint(c));p.add(m);m.position.set(x,y,z);return m}
function cyl(p,x,y,z,r,h,c,b=r){return mesh(p,new T.CylinderGeometry(r,b,h,36),c,x,y,z)}
const sphere=new T.SphereGeometry(1,24,16);
function ball(p,x,y,z,r,c,h=r,d=r){let m=mesh(p,sphere,c,x,y,z);m.scale.set(r,h,d);return m}
function ring(p,y,r,t,c){let m=mesh(p,new T.TorusGeometry(r,t,10,64),c,0,y);m.rotation.x=pi/2;return m}
function lathe(p,profile,c,n=56){return mesh(p,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),n),c)}
function canvasTex(w,h,fn){let a=document.createElement('canvas');a.width=w;a.height=h;fn(a.getContext('2d'),w,h);let t=new T.CanvasTexture(a);t.colorSpace=T.SRGBColorSpace;return t}
function decal(g,w,h,t,x,y,z){let m=mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}),x,y,z);m.renderOrder=6;return m}
const shadowTex=canvasTex(128,128,c=>{let gr=c.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'#233340a3');gr.addColorStop(.52,'#2b414951');gr.addColorStop(1,'#29324400');c.fillStyle=gr;c.fillRect(0,0,128,128)});
function shadow(x,z,r){let g=group();let m=decal(g,3.8*r,3.5*r,shadowTex,0,0,0);m.rotation.x=-pi/2;m.renderOrder=-2;g.position.set(x,2.201,z);return g}
let dirty=true,playing=false,topView=false,angle=.205,span=7.6,aim=2.19,clock=0,mode=0,spinning=false,custom=false;
const presets=[[60,30,false,false],[85,60,false,true],[100,60,true,true]];
let real=null,film=null,videoKit=null;
let config={lang:'ru',theme:'sea',surfaceScale:100,compact:false,sparks:true,budget:false,frameStats:false,bgOn:true,bgGain:30,realistic:false,chaos:false,gain:65,adapt:true,fineness:2,level:1,scale:85,rate:60,refraction:false,detail:true,sound:true};
try{Object.assign(config,JSON.parse(localStorage.getItem('sea-prefs')||'{}'))}catch{}
const room3=buildRoom(T,scene,canvasTex);scene.background=new T.Color(0x24414b);
scene.add(new T.HemisphereLight(0xe5faff,0xb5c2cc,1.42));
let sun=new T.DirectionalLight(0xfff3d9,1.71);sun.position.set(-5,9,5);scene.add(sun);
let rim=new T.DirectionalLight(0x9fe5ff,1.45);rim.position.set(6,4,-4);scene.add(rim);
const stickers=[];const capture=new T.WebGLRenderTarget(1,1),glassObjects=[];
const gu={screen:{value:capture.texture},size:{value:new T.Vector2()},ref:{value:false},wetLayer:{value:false},waterFront:{value:null},waterField:{value:null}};
const glass=new T.ShaderMaterial({uniforms:gu,transparent:true,depthWrite:false,vertexShader:`
varying vec3 N;void main(){N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
fragmentShader:`varying vec3 N;uniform sampler2D screen;uniform vec2 size;uniform bool ref,wetLayer;uniform sampler2D waterFront,waterField;
void main(){
 vec3 n=normalize(N);float edge=pow(1.-abs(n.z),2.);
 float glare=(1.-smoothstep(.0,.04,abs(n.x+.56)))*smoothstep(-.24,.15,n.y+.16)*.35;
 glare+=pow(max(0.,dot(n,normalize(vec3(-.69,.13,.73)))),78.)*.7+pow(max(0.,dot(n,normalize(vec3(.8,.22,.55)))),40.)*.49;
 vec3 tint=mix(vec3(.69,.99,1.),vec3(.11,.65,.82),edge);
 float a=min(.95,.12+edge*.65+glare);
 vec3 col=mix(tint,vec3(1.),min(1.,glare*3.));
 // Split glass by the depth of the moving front surface, then composite in depth order.
 vec2 uv=gl_FragCoord.xy/size;
 float wet=0.;
 if(wetLayer){
  vec4 field=texture2D(waterField,uv);
  float thickness=max(0.,gl_FragCoord.z-texture2D(waterFront,uv).r)*79.9;
  wet=smoothstep(.002,.059,thickness)*smoothstep(.039,.084,field.a);
  #ifdef UNDER_WATER
   if(wet<.001)discard;
   vec3 liquid=clamp(field.rgb/max(.001,field.a),0.,1.);
   float blur=1.-exp(-.85*thickness);
   col=mix(col,liquid,.16+.49*blur);
   a=wet*min(.87,(.14+.7*edge+.37*glare)*(1.-.41*blur));
  #endif
 }
 #ifndef UNDER_WATER
  if(wet>.999)discard;
  if(ref){
    // Refraction must taper at the silhouette. A fixed UV displacement consumed
    // nearly half a small bottle on wide screens.
    vec2 shift=n.xy*min(vec2(.003,.006),vec2(4.)/size)*(1.-edge)*(.55+.55*abs(n.z));
    col=mix(texture2D(screen,clamp(uv-shift,.001,.999)).rgb,col,a);a=1.;
  }
  a*=1.-wet;
 #endif
 gl_FragColor=vec4(col,a);
 #include <colorspace_fragment>
}`});
const underGlass=new T.ShaderMaterial({uniforms:gu,transparent:true,depthWrite:false,defines:{UNDER_WATER:1},vertexShader:glass.vertexShader,fragmentShader:glass.fragmentShader});
function glassBody(g,profile){let m=lathe(g,profile,glass);m.renderOrder=4;glassObjects.push(m);return m}
function setCamera(){
 let t=clamp((angle-.205)/(.915-.205),0,1);
 span=mix(Math.max(7.21,15.29*innerHeight/innerWidth),Math.max(7.9,15.67*innerHeight/innerWidth),t);
 let w=span*innerWidth/innerHeight;cam.left=-w/2;cam.right=w/2;cam.top=span/2;cam.bottom=-span/2;
 aim=locationId===5?mix(2.51,2.02,t):mix(2.85,2.28,t);
 cam.position.set(0,aim+22*sin(angle),22*cos(angle));cam.lookAt(0,aim,0);cam.updateProjectionMatrix();cam.updateMatrixWorld();
 frontBowl.visible=t>.51;updateLayout();projectJet();
}
let renderScale=1;function resize(){
 let scale=Math.min(devicePixelRatio,1792/innerWidth,2)*config.scale/100*renderScale;
 let w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale);
 if(R.domElement.width!==w||R.domElement.height!==h)R.setSize(w,h,false);capture.setSize(config.refraction?w:1,config.refraction?h:1);gu.size.value.set(w,h);gu.ref.value=config.refraction;setCamera();dirty=true
}
window.onresize=resize;window.addEventListener('focus',()=>dirty=true);document.addEventListener('visibilitychange',()=>dirty=true);$('world').addEventListener('webglcontextrestored',()=>{resize();wake(2)});
function render(){
 gu.wetLayer.value=!!screenFluid?.cover.visible;
 sheet.skin.material.uniforms.optics.value=false;if(screenFluid){screenFluid.uniforms.behind.value=null;screenFluid.uniforms.optical.value=false}
 for(let j of jars)if(j.wetShell)j.wetShell.visible=gu.wetLayer.value;
 if(config.refraction){
 gu.screen.value=null;
 for(let m of glassObjects)m.visible=false;for(let m of stickers){m.saved=m.visible;m.visible=false}
 sheet.skin.material.uniforms.screen.value=null;
 R.setRenderTarget(capture);R.render(scene,cam);R.setRenderTarget(null);
 gu.screen.value=capture.texture;sheet.skin.material.uniforms.screen.value=capture.texture;sheet.skin.material.uniforms.optics.value=true;if(screenFluid){screenFluid.uniforms.behind.value=capture.texture;screenFluid.uniforms.optical.value=true}
 
 for(let m of glassObjects)m.visible=!m.noGlass;for(let m of stickers)m.visible=m.saved;
 }
 R.render(scene,cam);if(film){drawTear();videoKit?.frame()}dirty=false
}
// Profiles in the vessel's own coordinate system. The fill line follows gravity.

// Hand-shaped lathed glass, engraved brass, glazed ceramic and cork.
const brass=new T.ShaderMaterial({vertexShader:`varying vec3 N;void main(){N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
fragmentShader:`varying vec3 N;
 void main(){
 vec3 n=normalize(N),r=reflect(vec3(0.,0.,-1.),n);float t=r.x*.8+r.y*.32;
 float b=.34+.32*n.y+.24*cos(7.*t)+.19*sin(15.*t)+.13*cos(r.y*11.);
 vec3 col=mix(vec3(.064,.109,.14),vec3(.66,.78,.85),clamp(b,0.,1.));
 col+=vec3(.88,.96,1.)*(smoothstep(.76,.97,cos(9.*t+.9))*.82+pow(max(0.,dot(n,normalize(vec3(-.4,.51,.73)))),32.));
 col+=.1*(1.-abs(n.z));gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`});
function ceramic(hue,kind){
 let t=canvasTex(512,256,(c,w,h)=>{
 c.fillStyle=hue;c.fillRect(0,0,w,h);
 let state=27;function roll(){state=state*16807%2147483647;return state/2147483647}
 for(let i=0;i<3200;i++){let x=roll()*w,y=roll()*h;
 c.fillStyle=roll()<.45?'#fff9ce30':'#4013242d';c.fillRect(x,y,kind?roll()*9+2:roll()*2,kind?roll()*5+1:roll()*2)}
 if(!kind){
 for(let j=0;j<20;j++){c.beginPath();c.strokeStyle='#c2fbf319';c.lineWidth=roll()*5;let y=roll()*256;for(let i=0;i<=512;i+=4)c.lineTo(i,y+6*sin(i*.08)+3*cos(i*.17));c.stroke()}
 }
 });
 return new T.MeshPhongMaterial({map:t,specular:kind?0x423325:0x94948c,shininess:kind?13:64})
}
const cork=ceramic('#c88044',true),jade=ceramic('#1e3844'),pearl=ceramic('#fff4d8'),amethyst=ceramic('#256273');

function band(g,y,r,t=.036){return ring(g,y,r,t,brass)}

const faucet=group(),lever=group(faucet);
faucet.position.set(-1.28,2.19,-2.62);
lathe(faucet,[[.001,0],[.408,.005],[.416,.059],[.39,.10],[.286,.155],[.246,.21],[.246,1.58],[.233,1.66],[0,1.66]],brass);
cyl(faucet,0,.85,0,.25,1.18,jade);band(faucet,.27,.25);band(faucet,1.44,.25);
const pipe=new T.CatmullRomCurve3([[0,1.57,0],[0,2.21,0],[.11,2.59,.25],[.5,2.72,1.19],[.97,2.73,2.22],[1.13,2.58,2.56],[1.16,2.28,2.62]].map(v=>new T.Vector3(...v)));
mesh(faucet,new T.TubeGeometry(pipe,48,.143,24,false),brass);
const nozzle=group(faucet);nozzle.position.set(1.16,2.27,2.62);
lathe(nozzle,[[.15,.095],[.178,.07],[.196,0],[.196,-.19],[.17,-.22],[.124,-.22]].reverse(),brass);ring(nozzle,-.221,.142,.009,brass);for(let n=0;n<8;n++)cyl(nozzle,.089*cos(pi*n/4),-.221,.089*sin(pi*n/4),.017,.006,0x80999d);
ring(nozzle,-.174,.196,.016,jade);cyl(nozzle,0,-.214,0,.16,.012,0x1e3740);
lever.position.set(-.394,1.25,0);
cyl(faucet,-.22,1.25,0,.156,.41,brass).rotation.z=pi/2;
cyl(lever,0,.31,0,.073,.68,brass);ball(lever,0,.655,0,.104,jade);ball(lever,0,0,0,.171,brass);
const faucetShadow=shadow(-1.28,-2.62,.49);
let tapSource={at:0},aqua=new T.Color('#259dce');
function toggleTap(){if((locationId===3||locationId===6))return;tapOn=!tapOn;sync();wake();tone(tapOn?240:440,.13,tapOn?550:225);say(tapOn?'Вода включена • коснись крана, чтобы закрыть':'Кран закрыт')}
function flowTap(dt){
 lever.rotation.z=mix(lever.rotation.z,tapOn?1.12:.17,.21);
 if(!tapOn)return;
 if(clock>=(tapSource.at||0)){
 let p=emit(tapSource,(locationId===4?-3.3:-.136)+rand()*.032,4.39,(rand()-.5)*.043,0,0,aqua,unit);
 flowSound();p.feed=clock+1;p.v=-8.55;tapSource.at=clock+(locationId===4?.016:.032)
 }
 wake(2)
}
const jars=[];let active=1,auto=null;
const bottles=['01_Oval','02_Waist','03_Dispenser','04_Cylinder','05_Curved'];
function sourceGeometry(name,scale,origin=[0,0,0]){
 const src=sourceMeshes[name],g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(src.p.map((q,i)=>(q-origin[i%3])*scale),3));
 g.setIndex(src.t);if(name.endsWith('_Plate')){let flat=g.toNonIndexed();flat.computeVertexNormals();g.dispose();return flat}g.computeVertexNormals();return g
}
function asParticle(name,size){
 let g=sourceGeometry(name,1);g.center();g.computeBoundingBox();let v=g.boundingBox.getSize(new T.Vector3()),s=size/Math.max(v.x,v.z);return g.scale(s,s,s)
}
function releaseModel(j){
 if(!j)return;
 closeColumn23(j);if(j.art&&j.shell.material!==glass)freePaint(j.shell.material);unbake(j);if(j.wrap){j.wrap.material.map.dispose();j.wrap.material.dispose()}
 j.badge.material.map.dispose();j.badge.material.dispose();j.shade.children[0].material.dispose();
 for(let o of [j.g,j.shade]){scene.remove(o);o.traverse(m=>{if(m.geometry&&m.geometry!==sphere)m.geometry.dispose()})}

 glassObjects.splice(glassObjects.indexOf(j.shell),1);
 stickers.splice(stickers.indexOf(j.badge),1)
}
function handleMounts(root,scale=1,dy=0){
 let g=group(root);g.scale.setScalar(scale);g.position.y=dy;
 for(let [x,y,a,l] of [[.779,1.098,.13,.489],[1.028,-.393,.194,.321]]){
 let pad=rounded(g,x,y,0,l,.144,.171,.071,paint(0xa6d7e5,.38));pad.rotation.z=a;pad.renderOrder=4
 }
}
// Inner profile in units of maximum radius and half-height.
const wares=[
 {name:'Чаша',h:.62,r:1.26,p:[[.4,-.92],[.65,-.75],[.83,-.35],[.944,.45],[.963,.94]]},
 {name:'Тарелка',h:.32,r:1.37,p:[[.46,-.75],[.6,-.62],[.78,-.31],[.92,.68],[.96,.97]]},
 {name:'Колба',h:1.24,r:.86,p:[[.78,-.95],[.94,-.79],[.94,-.6],[.33,.4],[.32,.93]]},
 {name:'Кружка',h:.81,r:.68,p:[[.75,-.91],[.91,-.76],[.932,.96]]},
 {name:'Баночка',h:.68,r:.77,lid:true,p:[[.82,-.93],[.925,-.73],[.925,.64],[.83,.77],[.83,.94]]},
 {name:'Бутыль',h:1.29,r:.72,lid:true,p:[[.78,-.95],[.886,-.918],[.929,-.87],[.94,-.81],[.94,.39],[.925,.44],[.875,.49],[.63,.62],[.55,.68],[.51,.76],[.51,.967]]},
 {name:'Куб',h:.89,r:.77,lid:true,p:[[.76,-.94],[.886,-.894],[.94,-.796],[.94,.73],[.78,.85],[.73,.95]]}
];
// The glass and the collision slices share a single profile. New IDs follow the 0.19 table.
const tableware=[
 ['Пиала',.53,1.04,[[.35,-.94],[.43,-.83],[.58,-.64],[.77,-.28],[.9,.26],[.97,.94]],'Глубокая пиала с широким краем. Здесь удобно взбивать пену.'],
 ['Графин',1.32,.81,[[.67,-.94],[.85,-.85],[.96,-.63],[.94,-.32],[.78,-.03],[.42,.27],[.33,.47],[.33,.83],[.48,.96]],'Широкое дно и узкое горлышко для тонкой струи.'],
 ['Креманка',.88,1.05,[[.22,-.48],[.42,-.42],[.67,-.24],[.85,.04],[.94,.37],[.96,.94]],'Чаша на ножке для цветных гелей и пены.'],
 ['Казанок',.73,1.16,[[.55,-.94],[.76,-.85],[.93,-.56],[.97,-.11],[.93,.51],[.83,.8],[.87,.96]],'Сними крышку и смешивай большие порции.'],
 ['Рюмка',.91,.54,[[.31,-.88],[.42,-.74],[.81,.22],[.96,.95]],'Высокий стакан с конусом для маленьких проб.'],
 ['Террариум',1.09,1.07,[[.55,-.94],[.74,-.81],[.91,-.56],[.98,-.19],[.97,.14],[.88,.43],[.69,.67],[.52,.79],[.52,.96]],'Круглый сосуд с крышкой. Насыпь люминофор и поставь на стол.']
];
for(const [i,[name,h,r,p,hint]] of tableware.entries())wares.push({name,h,r,p,hint,lid:i===3||i===5,style:i});
const series=[
 ['Лагуна','#06bec1',{visc:.15,water:.7,froth:1.55},'Текучий морской шампунь. Легко взбивается в высокую пену.',1.24,.57,[.72,.92,.99,.91,.7,.42],'M2 9Q7 4 12 9T22 9M2 15Q7 10 12 15T22 15'],
 ['Мёд','#e69a29',{visc:1.16,stick:1.49,syrup:.6,froth:.22},'Тянется за пальцем длинными медовыми нитями.',1.01,.71,[.71,.89,.98,.98,.75,.49],'M12 2L21 7V17L12 22L3 17V7ZM12 7V17M8 12H16'],
 ['Мусс','#fbd59b',{visc:.74,froth:1.92,water:.24},'Плотный шампунь для воздушной пены. Попробуй вспениватель.',1.36,.52,[.85,.96,.96,.77,.94,.55],'M9 19A5 5 0 1 1 9 9A5 5 0 1 1 18 11A4 4 0 1 1 15 19Z'],
 ['Бамбук','#77ca55',{visc:.46,stick:.29,bounce:.73,froth:.6},'Упругий гель. Взбей или добавь клей для опыта с желе.',1.4,.51,[.8,.94,.86,.92,.87,.61],'M6 22L16 2M10 14Q1 14 4 5Q11 7 10 14M12 11Q12 4 22 5Q19 12 12 11'],
 ['Опал','#b899ff',{visc:.65,oil:.46,water:.12,look:3},'Перламутровое масло-шампунь. Оставляет переливающиеся полосы.',1.12,.68,[.64,.8,.97,.88,.57,.34],'M12 2L21 10L12 22L3 10ZM3 10H21M12 2L8 10L12 22L16 10Z'],
 ['Неон','#18f5ce',{visc:.48,froth:1.14,look:1},'Светится в бутылке и после выливания. Меняй цвет в палитре.',1.28,.6,[.9,.97,.78,.72,.92,.39],'M14 2L4 14H11L9 22L20 9H13Z'],
 ['Маяк','#ffe64c',{visc:.22,look:1,spell:'415'},'Светящийся эликсир. После выливания выпускает большие пузыри.',.89,.71,[.68,.78,.98,.85,.39,.39],'M7 21L10 9H14L17 21ZM8 9V5L12 2L16 5V9ZM2 6H5M19 6H22'],
 ['Тушь','#609dfb',{visc:.83,look:2,stick:1.3},'Густые чернила с тёмной обводкой. Вытяни пальцем узор.',1.01,.62,[.82,.97,.96,.82,.34,.34],'M3 21L8 7L18 3L21 6L17 16ZM4 20L13 11M11 11A2 2 0 1 1 15 11A2 2 0 1 1 11 11'],
 ['Аврора','#4cf8fb',{visc:.34,look:3,spell:'016815'},'Цветные волны вращаются в чаше. Вылей и наблюдай сверху.',1.21,.59,[.43,.68,.94,.61,.41,.38],'M2 18L6 5L10 16L14 3L18 15L22 7'],
 ['Невесомость','#ff8142',{visc:.08,look:1,spell:'915'},'На свободе светящиеся капли поднимаются в воздух.',1.12,.64,[.46,.72,.91,.99,.44,.33],'M4 13L12 5L20 13M4 20L12 12L20 20'],
 ['Гравюра','#da76ef',{visc:.31,look:2,spell:'215'},'Копирует свои свойства в соседние капли после выливания.',.91,.8,[.8,.95,.97,.7,.48,.42],'M4 4H15V15H4ZM9 15V20H20V9H15'],
 ['Север','#56aaff',{visc:.26,look:4,spell:'615',water:.71},'После выливания постепенно застывает, сохраняя светлые грани.',1.29,.57,[.62,.92,.71,.95,.52,.45],'M12 1V23M2 6L22 18M2 18L22 6M8 4L12 8L16 4M8 20L12 16L16 20']
];
for(const [i,[name,col,props,hint,h,r,widths]] of series.entries()){
 const [a,b,c,d,e,f]=widths;
 const p=[[a,-.95],[b,-.88],[c,-.58],[d,.07],[e,.46],[f,.71],[f,.92],[f+.035,.96]];
 // Round the shoulder transitions on the lathe and in the fluid cavity together.
 const smooth=[p[0]];
 for(let n=1;n<p.length-1;n++){
  const prev=p[n-1],v=p[n],next=p[n+1],amount=n===1?.12:n>5?.16:.26;
  for(let f of [0,.33,.67,1])smooth.push(v.map((k,axis)=>k+amount*((prev[axis]-k)*(1-f)**2+(next[axis]-k)*f*f)))
 }
 smooth.push(p.at(-1));wares.push({name,h,r,p:smooth,control:p,hint,lid:true,series:i,col})
}
const studioInk=new T.MeshPhongMaterial({color:0x172842,shininess:47});
const studioGold=paint(0xe4ac52),studioBlue=paint(0x246794);
const trims=series.map(([,color,props])=>new T.MeshPhongMaterial({color,shininess:75,emissive:props.look===1?color:0,emissiveIntensity:.65}));
function finishGlass(g,d,profile){
 const h=d.h,r=d.r,k=d.style;
 if(d.series!=null){
  const n=d.series,trim=trims[n],pot=n>=6;
  profile=d.control.map(([w,y])=>[w*r,y*h]);const collar=profile.at(-2)[0]+.043;
  cyl(g,0,h*.81,0,collar,h*.15,pot?studioGold:studioInk);
  ring(g,h*.8,collar,.018,trim);
  const a=profile[0][0],b=profile[1][0];
  lathe(g,[[a*.83,-h],[a+.03,-h],[b+.05,-h*.88],[b+.041,-h*.85]],pot?studioInk:trim);
  ring(g,-h*.87,b+.05,.015,pot?studioGold:studioInk);
  if(n%3===0)ring(g,h*.46,profile[4][0]+.044,.023,trim);
  if(n===3||n===5||n===11)for(let y of [-.58,.07])ring(g,h*y,profile[y<0?2:3][0]+.044,.023,studioGold);
  return
 }
 if(k==null)return;
 const foot=profile[0][0];
 if(k===2){
  lathe(g,[[.001,-h],[.61,-h],[.62,-h+.055],[.41,-h+.09],[.135,-h+.17],[.09,-h*.62],[.27,-h*.47]],brass);
  ring(g,-h+.049,.61,.027,studioBlue)
 }else ring(g,-h+.037,foot,.034,k===0?studioBlue:jade);
 if(k===0||k===4)for(let t of [.72,.82]){let [x,y]=profile.at(-2),[u,v]=profile.at(-1);ring(g,h*t,x+(u-x)*(h*t-y)/(v-y)+.045,.017,k===0?studioBlue:studioGold)}
 if(k===1){
  rod(g,[[.262,.7,0],[.81,.63,0],[1,.31,0],[.91,-.13,0],[.69,-.34,0]],.064,brass);
  ring(g,h*.76,r*.33+.05,.042,jade)
 }
 if(k===3)for(let s of [-1,1])rod(g,[[1.04*s,.35,0],[1.39*s,.48,0],[1.47*s,.2,0],[1.13*s,.02,0]],.076,studioInk);
 if(k===5){ring(g,-h*.18,r*.98+.04,.023,brass);ring(g,h*.84,r*.52+.043,.067,cork)}
}
function studioLid(g,d,R){
 const i=d.series,trim=trims[i],metal=i>=6?studioGold:studioInk;
 const h=[.16,.19,.23,.17,.13,.2][i%6];
 lathe(g,[[0,-.045],[R-.02,-.045],[R,.01],[R,.05],[R*.91,h],[R*.82,h+.017],[0,h+.017]],metal);
 ring(g,.036,R,.015,trim);cyl(g,0,-.06,0,R-.084,.063,rubber);
 if(i>=6){
  const cut=new T.OctahedronGeometry(1,0),gem=mesh(g,cut,trim,0,h+.099);gem.scale.set(R*.72,.19+.035*(i%3),R*.72);gem.rotation.y=i*.38;
  ring(g,h+.027,R*.55,.021,studioInk)
 }else if(i%2===0)ball(g,0,h,0,R*.8,trim,.073,R*.8);
 else{cyl(g,0,h+.022,0,R*.78,.05,trim);wheel(g,0,.108,R*.994,.052,.018,trim)}
}
function wetLabel21(m){
 m.renderOrder=8;m.material.depthWrite=false;
 m.material.onBeforeCompile=shader=>{
  shader.uniforms.wetLabel=gu.wetLayer;shader.uniforms.labelField=gu.waterField;
  shader.uniforms.labelDepth=gu.waterFront;shader.uniforms.labelRes=gu.size;
  shader.fragmentShader='uniform bool wetLabel; uniform sampler2D labelField,labelDepth; uniform vec2 labelRes;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   if(wetLabel){
    vec2 uvLabel=gl_FragCoord.xy/labelRes;
    vec4 fLabel=texture2D(labelField,uvLabel);
    float amtLabel=smoothstep(.04,.11,fLabel.a)*smoothstep(.0001,.004,gl_FragCoord.z-texture2D(labelDepth,uvLabel).r);
    diffuseColor.a*=1.-.6*amtLabel;
    diffuseColor.rgb=mix(diffuseColor.rgb,clamp(fLabel.rgb/max(.001,fLabel.a),0.,1.),.43*amtLabel);
   }
  `)
 }
}
function studioLabel(j,i){
 const [name,color,,,,,,path]=series[i];
 const tex=canvasTex(256,256,(c,w,h)=>{
 c.translate(128,128);c.beginPath();
 if(i>=6)for(let n=0;n<6;n++)c.lineTo(117*sin(n*pi/3),-117*cos(n*pi/3));
 else c.arc(0,0,115,0,TAU);
 c.closePath();c.fillStyle='#132838';c.fill();c.strokeStyle=i>=6?'#edbe71':'#f9f2d9';c.lineWidth=8;c.stroke();
 c.save();c.scale(5,5);c.translate(-12,-15);c.strokeStyle=color;c.lineWidth=1.85;c.lineJoin=c.lineCap='round';c.stroke(new Path2D(path));c.restore();
 c.fillStyle='#fffaee';c.font='bold 20px Arial';c.textAlign='center';c.fillText(i>=6?'ELIXIR  0'+(i-5):'S & C   0'+(i+1),0,68)
 });
 let b=j.badge;b.material.map.dispose();b.material.map=tex;b.visible=true;
 const radius=j.r*(j.dish.control[2][0]+j.dish.control[3][0])*.5+.052;
 b.geometry.dispose();b.geometry=new T.CylinderGeometry(radius,radius,.58,32,12,true,-.32/radius,.64/radius);
 const pos=b.geometry.attributes.position;
 for(let n=0;n<pos.count;n++){
  let y=pos.getY(n)-j.h*.24,rr=.049+j.radii[Math.round((y/j.h+1)*63.5)*4]*j.r/255;
  pos.setX(n,pos.getX(n)*rr/radius);pos.setZ(n,pos.getZ(n)*rr/radius)
 }
 b.position.set(0,-.24*j.h,0);b.renderOrder=8
}

// Single optical surface. Separate inner and outer refracting faces produced a seam at the heel.
function makeDish(g,d,index,m){
 let r=d.r,h=d.h,profile=d.p.map(([x,y])=>[x*r,y*h]);
 let [a,b]=profile.at(-1),heel=profile[0][0];
 let baseY=d.style===2?-.52*h:-h;let outline=[[.001,baseY],[heel*.91,baseY],[heel,baseY+.018],...profile.map(([x,y])=>[x+.035,y-.02]),[a+.04,b+.016],[a+.022,b+.032],[a-.008,b+.02]];
 finishGlass(g,d,profile);let obj=lathe(g,outline,m,64);obj.rotation.y=pi;
 if(index===14){
  let pos=obj.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
   let x=pos.getX(i),z=pos.getZ(i),k=Math.hypot(x,z)/((x**8+z**8)**.125||1);
   pos.setX(i,x*k);pos.setZ(i,z*k)
  }
  obj.geometry.computeVertexNormals()
 }else ring(g,b+.028,a+.021,.016,index===10?warm:brass);
 if(index===11)rod(g,[[.62,.55,0],[1,.54,0],[1.13,.14,0],[1,-.28,0],[.64,-.39,0]],.08,pearl);
 if(index===10||index===13){
  let scale=canvasTex(128,256,(c,w,h)=>{
   c.font='bold 22px Arial';c.fillStyle='#175362';
   for(let i=0;i<9;i++){c.fillRect(6,16+i*28,i%2?25:49,4);if(i%2===0)c.fillText(500-i*50,63,26+i*28)}
  });
  let top=index===10?.05:.32,bot=index===10?-.57:-.71;
  let face=new T.CylinderGeometry(index===10?.58:.719,index===10?.90:.719,top-bot,32,1,true,-.32,.64);
  if(index===10){let pos=face.attributes.position;for(let i=0;i<pos.count;i++){
   let y=pos.getY(i)+(top+bot)*.5,A=profile[1],B=profile[2];if(y>B[1]-.02){A=B;B=profile[3]}
   let rr=.042+mix(A[0],B[0],(y+.02-A[1])/(B[1]-A[1])),k=rr/Math.hypot(pos.getX(i),pos.getZ(i));pos.setX(i,pos.getX(i)*k);pos.setZ(i,pos.getZ(i)*k)
  }}
  let marks=mesh(g,face,new T.MeshBasicMaterial({map:scale,transparent:true,depthWrite:false}),0,(top+bot)*.5,0);marks.renderOrder=8
 }
 return obj
}

function placeDish(i,x,z=0){
 let d=wares[i],pos=x===undefined?freePlace(-4.33,0,d.r):[x,z],j=bottle(pos[0],8+i,1,d.name);
 j.z=j.tz=pos[1];placeObject(j);j.volume=0;j.closed=!!d.lid;j.open=j.closed?0:1;j.original=properties(0);j.props={...j.original};focusOn(j);return j
}
function addIngredient(k,x,z,y,c){
 if(k===27){let p=particle(k,x,y,z,c);p.r=.37;p.safeUntil=clock+.67;parts.push(p);placeObject(p);focusOn(p);tone(460,.12,760);return}
 if(k===28){for(let i=0;i<49;i++)addBead(x+cos(i*2.4)*.26,y+i*.023,z+sin(i*2.4)*.26,c,{...properties(1),visc:1.35,stick:2.6,magnet:1.6});wake();return}
 if(k===18){
 let p=particle(18,x,y,z,c);p.r=.312;p.cold=1;parts.push(p);focusOn(p)
 }else if(k===24||k===25||k===26||k>=29&&k<=31){
 for(let i=0;i<18;i++){
 let a=i*2.4,p=particle(2,x+.071*Math.sqrt(i)*cos(a),y+.025*i,z+.071*Math.sqrt(i)*sin(a),c);
 p.additive=k;if(k===2)p.r*=.61;if(k===29)p.r=.049;parts.push(p)
 }
 }else{
 let props=ingredientProps(k);
 for(let i=0;i<17;i++)addBead(x+cos(i*2.4)*.105,y+.12*i,z+sin(i*2.4)*.105,c,props,unit,null,0,-1.7)
 }
 wake(2)
}


function bottle(x,index,k,name){
 const dish=wares[index-8];
 const lab=index>=5,device=index===7,thin=index===5;const id=jars.length,pitcher=k===0,stem=bottles[index],pump=index===2,srcName=pitcher?'LowPoly_Pitcher':stem+'_Body';
 let old=jars[id];releaseModel(old);
 let color=k===1?'#019d8c':k===0?'#29aade':'#e3890f';
 let h=dish?dish.h:lab?(device?.805:thin?1.07:1.10):pitcher?1.435:k===8?1.035:pump?1.35:1.41;
 let scale=h*2/[2050,1700,2200,1800,2050][index];if(pitcher)scale=h*2/2607;
 let r=dish?dish.r:lab?(device?1.06:thin?.252:.665):pitcher?.995:scale*[357,342,426,324,395][index],neck=pitcher?.61:.42;
 let g=group(),cap=group(g),col=new T.Color(color);
 let shell=dish?makeDish(g,dish,index,glass):device?group(g):lab?glassware(g,index,glass):mesh(g,sourceGeometry(srcName,scale),glass,0,-h);
 if(device){for(let child of g.children)child.visible=false;compressorModel(g);shell.noGlass=true}glassObjects.push(shell);shell.renderOrder=4;
 if(pitcher)handleMounts(g);
 let baseModel,hingeY=h,hingeZ=0,spoutX=pitcher?-.775:index===4?120*scale:0;
 if(lab&&!device&&(!dish||dish.lid)){
 if(dish){
  let R=dish.p.at(-1)[0]*r+.059;if(dish.series!=null)studioLid(cap,dish,R);
 else if(dish.style===3){
  lathe(cap,[[0,-.045],[R-.025,-.045],[R,.04],[R*.83,.119],[R*.47,.185],[.15,.202],[0,.204]],studioInk);
  ring(cap,.035,R,.022,studioGold);cyl(cap,0,.24,0,.09,.11,studioGold);ball(cap,0,.32,0,.195,cork,.112)
 }else if(dish.style===5){
  lathe(cap,[[0,-.096],[R-.08,-.096],[R-.054,.041],[R,.051],[R,.168],[R-.033,.197],[0,.197]],cork);
  ring(cap,.079,R,.016,studioGold);ring(cap,.146,R,.012,studioGold);
  let clip=ring(cap,.24,.125,.024,studioInk);clip.rotation.x=0
 }else{
  lathe(cap,[[0,-.045],[R-.025,-.045],[R,-.019],[R,.087],[R-.022,.11],[0,.11]],enamel);
  ring(cap,-.016,R,.012,brass);cyl(cap,0,-.06,0,R-.084,.063,rubber);
  for(let i=0;i<32;i++)rounded(cap,(R-.003)*cos(i*pi/16),.048,(R-.003)*sin(i*pi/16),.021,.067,.021,.009,jade)}
 }else{
 let anchor=cyl(g,r*.99,h-.043,0,r*.139,r*.46,brass);anchor.rotation.x=pi/2;
 cap.position.set(0,h,0);cyl(cap,0,.048,0,r*1.12,.162,thin?warm:enamel);ring(cap,.068,r*1.10,.026,brass);
 cyl(cap,0,-.078,0,r*.818,.138,rubber)}
 }else if(!pitcher&&!device&&!dish){
 let baseName=stem+(pump?'_Collar':'_CapBase'),lidName=stem+(pump?'_Pump':'_Lid'),pivot=sourceMeshes[lidName].pivot;
 baseModel=mesh(g,sourceGeometry(baseName,scale),jade,0,-h);
 hingeY=pivot[1]*scale-h;hingeZ=pivot[2]*scale;
 cap.position.set(pivot[0]*scale,hingeY,hingeZ);mesh(cap,sourceGeometry(lidName,scale,pivot),k===8?0xb65a20:0x127774)
 }
 const prof=dish?dish.p:lab?(thin?[[.002,-.725],[.52,-.675],[.749,-.59],[.824,-.48],[.824,.952]]:[[.005,-.903],[.878,-.894],[.903,-.836],[.903,.938]]):pitcher?[[.46,-.955],[.61,-.87],[.90,-.55],[.925,-.28],[.86,-.05],[.715,.19],[.532,.43],[.52,.67],[.609,.865],[.63,.93]]:
 [[.71,-.98],[.87,-.93],[.96,-.73],[index===1?.79:.985,-.03],[.96,.52],[.94,.69],[.80,.84],[.53,.975]];
 const aspect=lab||pitcher||index===3?1:.64;
 let profile=prof.map(([w,y])=>[w*r,y*h]);
 let radii=new Uint8Array(128*4);
 // Intersect the actual vessel triangles with horizontal slices to fit the fluid solver.
 const meshPos=shell.geometry?.attributes.position,topo=shell.geometry?.index.array;
 function slice(y){
 let lo=Infinity,hi=-Infinity,zr=0;
 for(let t=0;t<topo.length;t+=3)for(let k=0;k<3;k++){
 let a=topo[t+k],b=topo[t+(k+1)%3],ya=(meshPos.getY(a)-h)*.96,yb=(meshPos.getY(b)-h)*.96;
 if((ya>y)===(yb>y))continue;
 let f=(y-ya)/(yb-ya),x=mix(meshPos.getX(a),meshPos.getX(b),f)*.927;
 lo=Math.min(lo,x);hi=Math.max(hi,x);zr=Math.max(zr,Math.abs(mix(meshPos.getZ(a),meshPos.getZ(b),f)*.93))
 }
 return hi>=lo?[(hi-lo)/2,(lo+hi)/2,zr]:[0,0,0]
 }
 for(let j=0;j<128;j++){
 let y=(j/127*2-1)*h,i=1;while(i<profile.length-1&&profile[i][1]<y)i++;
 let [a,b]=profile[i-1],[u,v]=profile[i],rad=y<profile[0][1]||y>profile.at(-1)[1]?0:mix(a,u,(y-b)/(v-b||1));
 let off=index===4&&!pitcher?spoutX*((y/h+1)*.5)**2:0;
 let depth=rad*aspect;if(!pitcher&&!lab)[rad,off,depth]=slice(y);
 radii[j*4]=clamp(Math.round(255*rad/r),0,255);radii[j*4+1]=clamp(Math.round(off*255+128),0,255);radii[j*4+2]=clamp(Math.round(depth*255/r),0,255);
 }
 let label=canvasTex(256,512,c=>{
 c.strokeStyle='#f9ffff';c.fillStyle='#f9ffff';c.lineWidth=7;c.font='bold 48px Arial';
 for(let i=0;i<9;i++){c.beginPath();c.moveTo(32,40+i*54);c.lineTo(i%2?70:115,40+i*54);c.stroke();if(i%4===0)c.fillText(['750','500','250'][i/4],124,54+i*54)}
 });
 let badge=decal(g,.53,1.05,label,0,-.26*h,r*aspect+.015);
 wetLabel21(badge);badge.visible=pitcher||index===3;badge.raycast=()=>{};stickers.push(badge);
 let j={id,index,dish,device,lab,limit:thin?.205:index===6?.69:1,pitcher,pump,spoutX,hingeY,baseModel,shell,badge,g,cap,col,color,h,r,neck,k,name,shade:shadow(x,0,r),home:x,x,y:lip+h,a:0,tx:x,ty:lip+h,ta:0,closed:!pitcher,volume:0,infinite:!!old?.infinite,slosh:0,vx:0,vy:0,prev:0,open:0};
 Object.assign(j,{z:0,tz:0,props:properties(k)});if(!device){const twin=j.wetShell=new T.Mesh(shell.geometry,underGlass);twin.renderOrder=2;twin.raycast=()=>{};twin.visible=false;g.add(twin);twin.position.copy(shell.position);twin.quaternion.copy(shell.quaternion);twin.scale.copy(shell.scale)}
 j.radii=radii;if(dish?.series!=null)studioLabel(j,dish.series);cavity(j);jars[id]=j;return j
}


function updateJar(j){
 let {g,cap,x,y,a,h}=j;h/=j.art?.size||1;g.position.set(x,y,j.z);j.shade.position.z=j.z;g.quaternion.copy(pose21(j));if(j.device){j.shade.position.x=j.x;j.shade.visible=!overSink(j.x,j.z);j.shell.visible=j.badge.visible=j.cap.visible=false;return}
 cap.visible=!j.pitcher&&(!j.dish||!!j.dish.lid);if(j.dish?.lid){j.cap.position.y=h*(j.index===13?.993:.976)+j.open*.26;j.cap.rotation.y=j.open*4.8;j.cap.scale.setScalar(Math.min(1,(1-j.open)*5));j.cap.visible=j.open<.995}else if(j.lab){let t=j.open*1.94;cap.position.y=h+sin(t)*j.r/(j.art?.size||1);cap.position.x=j.r*(1-cos(t))/(j.art?.size||1);cap.rotation.z=-t}else if(!j.pitcher){if(j.pump){let f=j.unscrew||0;
 for(let m of [cap,j.baseModel]){m.rotation.y=f*6.28;m.position.y=(m===cap?j.hingeY-(j.pumping>0?j.open*.09:0):-h)+f*.48;m.visible=f<.997;m.scale.setScalar(Math.min(1,(1-f)*7));m.position.x=Math.max(0,f-.61)*1.32}
 }else cap.rotation.x=-j.open*1.98}
 j.shade.visible=!overSink(x,j.z);j.shade.position.x=x;j.shade.scale.setScalar((j.art?.size||1)*(1+.08*(y-j.h-lip)));j.shade.children[0].material.opacity=clamp(1.15-(y-h-lip)*.27,.15,1);

}
const basin={x:0,y:0,tx:0,ty:0,prev:0},bowl=group(),base=.29,lip=2.19,capacity=lip-base-.035;
const porcelain=new T.MeshPhongMaterial({color:0xe9f4f2,specular:0x98b5bf,shininess:63,side:T.DoubleSide});
const liner=new T.MeshPhongMaterial({color:0x416170,side:T.DoubleSide});
const path=[[.42,.235],[.61,.248],[1.16,.259],[1.415,.287],[1.56,.36],[1.72,.51],[1.89,.738],[2.12,1.19],[2.29,1.67],[2.39,2.025],[2.43,2.135],[2.51,lip+.024],[2.585,lip+.029],[2.62,lip+.009]];
const frontBowl=group(bowl);
function basinHalf(parent,front,points,material){
 let g=new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),64,front?-pi*.5:pi*.5,pi);
 return mesh(parent,g,material)
}
for(let front of [true,false]){
 let p=front?frontBowl:bowl;
 basinHalf(p,front,path,porcelain);
 basinHalf(p,front,[[2.435,lip-.012],[2.48,lip+.037],[2.531,lip+.055],[2.592,lip+.051],[2.631,lip+.024],[2.631,lip-.008]],porcelain);
 basinHalf(p,front,[[2.6,lip-.012],[2.57,2.07],[2.31,1.31],[2.01,.653],[1.71,.279],[1.44,.15],[.41,.11]],liner)
}
// Section faces and the actual circular opening surrounding the strainer.
const outline=new T.Shape();for(let [x,y] of [...path,[2.6,2.07],[2.31,1.31],[2.01,.653],[1.71,.279],[1.44,.15],[.41,.11]])outline.lineTo(x,y);
for(let f of [-1,1]){let m=mesh(bowl,new T.ShapeGeometry(outline),porcelain);m.scale.x=f}
const drain=group(bowl);drain.position.set(0,.263,0);drain.scale.set(1.13,1,1.13);
cyl(drain,0,-.17,0,.423,.22,0x0c1a21);
band(drain,.022,.425,.049);band(drain,.014,.335,.04);
const grate=group(drain);
cyl(grate,0,0,0,.342,.035,0x253741);
for(let i=-2;i<=2;i++){let b=mesh(grate,new T.BoxGeometry(.046,.036,Math.sqrt(.11-i*i*.014)*2),brass,i*.12,.02);b.rotation.y=.06}
const plug=cyl(drain,0,.033,0,.359,.066,brass);
// The steel sink, the moving surface and the counter cutout use the same superellipse.
const steelBasin=group(),frontSteel=group(steelBasin);
function steelShell(parent,front,profile,mat){
 let v=[],uv=[],idx=[],n=96;
 for(let j=0;j<profile.length;j++){
 let [w,y,exp]=profile[j];
 for(let i=0;i<=n;i++){
 let a=(front?-.5:.5)*pi+i*pi/n,x=sin(a),z=cos(a),scale=w/(Math.abs(x)**exp+Math.abs(z)**exp)**(1/exp);
 v.push(scale*x,y,scale*z);uv.push(i/n,j/(profile.length-1));
 if(i*j){let k=j*(n+1)+i;idx.push(k-n-2,k-1,k,k-n-2,k,k-n-1)}
 }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return mesh(parent,g,mat)
}
const brushed=canvasTex(512,256,(c,w,h)=>{
 c.fillStyle='#b9ccce';c.fillRect(0,0,w,h);
 for(let i=0;i<2100;i++){c.fillStyle=rand()<.5?'#61777e1a':'#ffffff21';c.fillRect(rand()*w,rand()*h,rand()*132,.56)}
});
const steelFinish=new T.MeshPhongMaterial({map:brushed,specular:0x889da7,shininess:42,side:T.DoubleSide});
const steelProfile=[[.42,.235,2],[.54,.259,2],[1.61,.269,6],[2.55,.283,12],[2.71,.313,12],[2.817,.413,12],[2.855,.58,12],[3.02,2.09,12],[3.046,2.168,12],[3.11,2.216,12],[3.195,2.216,12],[3.246,2.203,12]];
for(let f of [false,true]){
 let parent=f?frontSteel:steelBasin;
 steelShell(parent,f,steelProfile,steelFinish);
 steelShell(parent,f,[[3.041,2.184,12],[3.092,2.227,12],[3.19,2.235,12],[3.255,2.21,12],[3.258,2.179,12]],steelFinish);
 steelShell(parent,f,[[3.236,2.18,12],[3.15,2.03,12],[2.92,.39,12],[2.75,.15,12],[.42,.116,2]],liner)
}
for(let f of [-1,1]){
 let edge=new T.Shape();
 steelProfile.forEach(([x,y],i)=>{if(!i)edge.moveTo(x,y);else edge.lineTo(x,y)});
 for(let [x,y] of [[3.15,2.03],[2.92,.39],[2.75,.15],[.42,.116]])edge.lineTo(x,y);
 edge.closePath();mesh(steelBasin,new T.ShapeGeometry(edge),steelFinish).scale.x=f
}
function basinDist(x,z){
 if(locationId===5)return Math.hypot(x,z/wcDepth);if((locationId===3||locationId===6))return 1e4;if(locationId===4)return bathMetric(x,z);
 if(locationId!==1)return Math.hypot(x,z);
 return (x**12+z**12)**(1/12)
}
function overSink(x,z,padding=0){return basinDist(x,z)<(locationId===5?wcEdge:locationId===4?tubEdge:locationId===1?3.04:2.44)+padding}
function updateLayout(){
 let kitchen=locationId===1,flat=(locationId===3||locationId===6),above=angle>.555;
 let bathing=locationId===4;
 bath.visible=bathing;bathFront.visible=above;
 bowl.visible=locationId!==5&&!kitchen&&!flat&&!bathing;steelBasin.visible=kitchen;frontSteel.visible=above;
 let parent=bathing?bath:kitchen?steelBasin:bowl;
 if(drain.parent!==parent)parent.add(drain);
 room3.select(locationId===6?3:locationId===7?0:locationId,above);
 faucet.position.x=faucetShadow.position.x=bathing?-4.46:-1.28;
 updateShower();
 faucet.position.z=kitchen?-3.62:-2.62;faucet.scale.z=kitchen?3.62/2.62:1;
 faucetShadow.position.z=faucet.position.z;
 $('drain').hidden=flat||!$('tray').classList.contains('closed')
}

let draining=false;
function toggleDrain(){if(locationId===5)return flush();
 draining=!draining;wake();tone(draining?180:280,.14,draining?100:170);syncDrain()
}
function syncDrain(){plug.visible=!draining&&locationId!==5;grate.visible=!draining&&locationId!==5;plug.position.y=draining?-.24:-.055;grate.position.y=draining?-.028:.01;
 $('drain').innerHTML=svg(symbols.drain)+(locationId===5?(draining?'Смываем…':'Смыть'):draining?'Закрыть слив':'Открыть слив')
}
$('drain').onclick=toggleDrain;

// Shared construction methods for full-size tools and inventory turntables.
const enamel=new T.MeshPhongMaterial({color:0x16897f,specular:0x89aeaa,shininess:62});
const rubber=new T.MeshPhongMaterial({color:0x203744,specular:0x243844,shininess:16});
const warm=new T.MeshPhongMaterial({color:0xffb746,specular:0xd9b071,shininess:45});
const milk=new T.MeshPhongMaterial({color:0xf9eed1,specular:0xb8b8b8,shininess:58});
function rounded(p,x,y,z,w,h,d,r,m){
 r=Math.min(w*.49,h*.49,d*.49,r);
 let g=new T.BoxGeometry(w,h,d,6,6,6),a=g.attributes.position;
 const half=new T.Vector3(w/2-r,h/2-r,d/2-r),neg=half.clone().negate();
 for(let i=0;i<a.count;i++){let v=new T.Vector3().fromBufferAttribute(a,i),u=v.clone().clamp(neg,half);v.sub(u).setLength(r).add(u);a.setXYZ(i,v.x,v.y,v.z)}
 g.computeVertexNormals();return mesh(p,g,m,x,y,z)
}
function rod(p,points,r,m,loop=false,steps=24){
 const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)),loop);
 return mesh(p,new T.TubeGeometry(curve,steps,r,8,loop),m)
}
function wheel(p,x,y,z,r,h,m){let a=cyl(p,x,y,z,r,h,m);a.rotation.x=pi/2;return a}
function motorMixer(g){
 rounded(g,0,2.4,0,1.98,.96,1.01,.36,enamel);
 rounded(g,0,2.135,0,1.92,.47,1.01,.226,milk);
 rounded(g,0,2.332,0,1.954,.075,1.028,.037,rubber);
 rounded(g,.115,3.54,0,1.44,.282,.44,.138,enamel);
 rounded(g,.115,3.445,0,1.16,.124,.34,.058,rubber);
 for(let f of [-1,1]){
 let a=rounded(g,.114+f*.654,3.131,0,.277,.935,.435,.133,enamel);a.rotation.z=-f*.118
 }
 rounded(g,-.34,3.737,0,.382,.15,.265,.071,warm);
 rounded(g,.41,3.678,0,.283,.046,.15,.022,brass);
 for(let i=0;i<5;i++){
 let vent=rounded(g,.36+i*.104,2.586,.493,.045,.276,.054,.021,rubber);vent.rotation.z=-.19
 }
 wheel(g,-.53,2.593,.497,.151,.033,rubber);wheel(g,-.53,2.593,.521,.098,.035,warm);
 for(let f of [-1,1]){
 const root=group(g);root.name='beater';root.position.x=f*.402-.06;
 cyl(root,0,1.93,0,.178,.245,brass);cyl(root,0,1.778,0,.119,.097,rubber);
 cyl(root,0,1.42,0,.052,.75,brass);
 for(let k=0;k<2;k++){
 let a=k*pi/2,wire=rod(root,[[0,1.138,0],[-.256,1,0],[-.315,.73,0],[-.31,.267,0],[-.226,.099,0],[0,.057,0],[.226,.099,0],[.31,.267,0],[.315,.73,0],[.256,1,0],[0,1.138,0]],.033,brass);
 wire.rotation.y=a
 }
 cyl(root,0,1.101,0,.092,.166,brass);ball(root,0,.054,0,.067,brass,.05)
 }
}
function spinBeaters(g,v){let i=0;for(let m of g.children)if(m.name==='beater')m.rotation.y=(i++?-v+pi/4:v)}
function toolGrip(g,i){
 let m=[enamel,warm,rubber][i];
 lathe(g,[[0,1.92],[.156,1.92],[.209,2],[.213,2.14],[.173,2.73],[.213,3.35],[.225,3.56],[.188,3.71],[.125,3.762],[0,3.786]],m,40);
 cyl(g,0,2.047,0,.222,.122,brass);ring(g,2.15,.202,.024,rubber);
 for(let j=0;j<5;j++)ring(g,3.1+j*.088,.198+.004*j,.014,i===1?milk:brass);
 wheel(g,0,3.59,.189,.067,.041,rubber)
}
const tools=[];
for(let i=0;i<4;i++){
 let g=group();tools.push(g);
 if(i===3){motorMixer(g);continue}
 toolGrip(g,i);
 if(i===0){
 lathe(g,[[0,.003],[.15,.016],[.28,.059],[.375,.15],[.428,.29],[.422,.438],[.354,.64],[.242,.91],[.194,1.34],[.181,1.985],[0,2]],pearl);
 band(g,1.79,.187,.022)
 }else if(i===1){
 cyl(g,0,1.63,0,.092,.8,brass);
 for(let j=0;j<6;j++){
 let radius=.28+.035*j;
 let w=rod(g,[[0,1.41,0],[-radius*.51,1.17,0],[-radius,.63,0],[-radius*.858,.267,0],[0,.065+.016*j,0],[radius*.858,.267,0],[radius,.63,0],[radius*.51,1.17,0],[0,1.41,0]],.023,brass);
 w.rotation.y=j*pi/6
 }
 cyl(g,0,1.386,0,.16,.19,brass)
 }else{

 let bowl=lathe(g,[[0,.013],[.21,.046],[.38,.13],[.49,.284],[.5,.384],[.47,.391],[.437,.295],[.345,.174],[.2,.093],[0,.068]],brass);
 bowl.scale.z=.82;let edge=ring(g,.38,.49,.024,brass);edge.scale.y=.82;
 rod(g,[[0,.34,-.383],[0,.56,-.39],[0,1.19,-.16],[0,2.117,0]],.081,brass);
 for(let y of [.65,.73,.81]){let t=ring(g,y,.085,.014,warm);t.position.z=-.37+(y-.65)*.32;t.rotation.x=.25}
 }
}

function compressorModel(g){
 rounded(g,0,-.055,0,2.04,1.19,1.066,.18,enamel);
 rounded(g,0,-.5,0,2.09,.34,1.114,.133,rubber);
 for(let s of [-1,1]){
 rounded(g,s*.738,-.724,0,.426,.16,.878,.062,rubber);
 rounded(g,s*.724,.674,0,.147,.46,.25,.07,brass);
 rounded(g,s*.655,.084,.524,.479,.586,.09,.04,rubber);
 for(let i=0;i<4;i++)rounded(g,s*.655,-.103+i*.121,.573,.39,.042,.034,.016,brass);
 wheel(g,s*.691,-.419,.583,.174,.149,brass);wheel(g,s*.691,-.419,.694,.124,.083,s===1?warm:0x45d1ef);
 wheel(g,s*.691,-.419,.75,.062,.047,rubber)
 }
 rounded(g,0,.883,0,1.59,.2,.316,.095,rubber);
 wheel(g,0,.049,.551,.421,.13,rubber);wheel(g,0,.049,.625,.384,.075,brass);wheel(g,0,.049,.674,.328,.04,milk);
 for(let i=0;i<13;i++){
 let a=-2.145+i*.358;let m=rounded(g,.273*sin(a),.049+.273*cos(a),.698,.022,.071,.019,.009,i>9?0xdc5d3d:rubber);m.rotation.z=-a
 }
 let needle=group(g);needle.name='needle';needle.position.set(0,.049,.725);rounded(needle,0,.1,0,.029,.298,.019,.007,0xd6462b);needle.rotation.z=2.14;
 wheel(g,0,.049,.746,.055,.047,rubber);
 let light=wheel(g,0,-.478,.58,.082,.08,0xff8844);light.name='lamp'
}
function labProfile(idx){
 if(idx===5)return [[.003,-.87],[.096,-.854],[.191,-.792],[.238,-.692],[.252,-.58],[.252,.948],[.299,.973],[.309,1.032],[.258,1.064],[.217,1.04],[.213,-.53],[.186,-.663],[.12,-.755],[.002,-.79]];
 return [[.001,-1.099],[.54,-1.099],[.65,-1.04],[.665,-.97],[.665,.92],[.702,1.016],[.695,1.066],[.616,1.069],[.61,-.94],[.531,-1.012],[.001,-1.012]]
}
function glassware(g,i,material){
 let thin=i===5,h=thin?1.07:1.10,r=thin?.252:.665;
 let shell=lathe(g,labProfile(i),material,52);
 if(thin){
 lathe(g,[[0,-h],[.378,-h],[.393,-.998],[.297,-.922],[.255,-.717],[.212,-.73],[0,-.914]],rubber,40);
 ring(g,-.95,.329,.024,warm);
 }else{ring(g,-1.008,.658,.028,enamel);ring(g,.942,.668,.021,brass)}
 for(let j=0;j<8;j++)rounded(g,-r*.22,-.48+j*.177,r+.006,j%2?.103:.172,.02,.018,.006,milk);
 return shell
}

{
 let g=group();tools.push(g);
 lathe(g,[[0,0],[.7,0],[.78,.06],[.78,.18],[.69,.25],[.33,.33],[.24,.42],[.24,.55],[0,.55]],jade);
 ring(g,.135,.77,.038,white);cyl(g,0,1.58,0,.135,2.38,0xc0e2e8);cyl(g,0,2.37,0,.22,.85,brass);
 rounded(g,0,2.91,0,1.67,.43,.58,.202,rubber);rounded(g,0,3.027,0,1.52,.23,.55,.11,enamel);
 for(let f of [-1,1]){wheel(g,.57*f,2.9,.286,.055,.021,brass);for(let n=0;n<3;n++)ring(g,2.49-.094*n,.218,.019,rubber)}
 for(let i=0;i<12;i++){let a=i*pi/6;let x=.55*cos(a),z=.55*sin(a);cyl(g,x,.257,z,.054,.009,rubber)}ring(g,2.14,.22,.037,gold);
}
{
 let g=group();tools.push(g);
 for(let [name,material] of [['Plate',brass],['Handle',jade]]){
 let p=sourceGeometry('Alchemy_Grater_Flat_'+name,.00205,[0,70,1450]);
 p.rotateX(Math.PI*.5);mesh(g,p,material)
 }
}
// Tip origin is the same one used by the collision solver.
{
 let g=group();tools.push(g);
 lathe(g,[[0,0],[.041,.014],[.061,.48],[.155,.73],[.155,2.4],[.109,2.55],[0,2.56]],paint(0x9de4ec,.6));
 for(let i=0;i<10;i++)rounded(g,-.012,1+i*.142,.151,i%2?.089:.168,.02,.018,.006,rubber);
 ring(g,.76,.151,.014,brass);ring(g,2.46,.176,.045,warm);cyl(g,0,2.55,0,.194,.16,enamel);
 ball(g,0,2.976,0,.311,enamel,.509);for(let i=0;i<4;i++)ring(g,2.81+i*.084,.297,.018,rubber);band(g,2.43,.215);
}
{
 let g=group();tools.push(g);let mat=new T.MeshPhongMaterial({color:0xffc553,shininess:3});
 let pores=canvasTex(128,128,(c,w,h)=>{c.fillStyle='#ffedcd';c.fillRect(0,0,w,h);for(let i=0;i<890;i++){c.fillStyle='#90572b55';c.beginPath();c.arc(rand()*w,rand()*h,rand()*1.62,0,TAU);c.fill()}});
 mat.map=mat.bumpMap=pores;mat.bumpScale=.067;
 let m=mesh(g,new T.BoxGeometry(1.37,.48,.86,6,6,6),mat,0,.34);
 let b=mesh(g,new T.BoxGeometry(1.36,.137,.85,5,4,5),0x22615b,0,.081);
 for(let o of [m,b]){let geo=o.geometry,a=geo.attributes.position;geo.computeBoundingBox();let v=geo.boundingBox.max.clone().addScalar(-.062);
 for(let i=0;i<a.count;i++){let p=new T.Vector3().fromBufferAttribute(a,i),t=p.clone().clamp(v.clone().multiplyScalar(-1),v);p.sub(t).setLength(.062).add(t);a.setXYZ(i,p.x,p.y,p.z)}geo.computeVertexNormals()}
}
{
 let g=group();tools.push(g);
 let blade=new T.Shape();blade.moveTo(-.34,1.63);blade.lineTo(-.34,.4);blade.quadraticCurveTo(-.34,.025,.27,0);blade.lineTo(.27,1.63);blade.closePath();
 mesh(g,new T.ExtrudeGeometry(blade,{depth:.059,bevelThickness:.033,bevelSize:.038,bevelSegments:3}),brass,0,.06,-.03);
 rounded(g,0,2.36,0,.481,1.58,.336,.16,rubber);
 rounded(g,0,2.93,0,.496,.477,.351,.155,enamel);
 for(let y of [1.84,2.53])wheel(g,0,y,.172,.058,.022,brass);
 for(let j=0;j<4;j++)rounded(g,0,2.04+j*.083,.166,.337,.021,.022,.01,jade)
}
{
 let g=group();tools.push(g);
 lathe(g,[[0,.03],[.083,.062],[.186,.23],[.201,.43],[.176,.58],[0,.58]],0x25bda9,24);
 cyl(g,0,.747,0,.138,.552,brass,.19);
 for(let y of [.54,.62,.9])band(g,y,.176-(y-.54)*.084,.018);
 lathe(g,[[0,.972],[.149,.972],[.164,1.12],[.182,1.49],[.129,2.5],[.09,3.4],[.056,3.64],[0,3.67]],enamel,24);
 ring(g,1.13,.164,.022,warm)
}
// Programs are declarative triplets [effect, trigger, intensity]. No executable text.
// A cutaway tub with independent front and rear surfaces, scaled in X only outside the drain.
const bath=group(),bathFront=group(bath);
const tubRatio=2.14,tubEdge=2.47;
let showerOn=false,sprayAt=0;
function bathMetric(x,z){return ((x/tubRatio)**8+z**8)**.125}
function bathRadius(y){return 2.145+.30*clamp((y-base)/1.9,0,1)}
const bone=new T.MeshPhongMaterial({color:0xe6f8f6,specular:0x9edce4,shininess:85,side:T.DoubleSide});
const tubPath=[[.411,.263,2],[.62,.26,2],[1.16,.27,5],[1.96,.28,8],[2.075,.31,8],[2.15,.42,8],[2.23,.7,8],[2.394,1.98,8],[2.425,2.1,8],[2.476,2.172,8],[2.53,2.198,8],[2.619,2.195,8],[2.667,2.16,8],[2.68,2.09,8]];
for(let f of [false,true]){
 let root=f?bathFront:bath;
 for(let [path,material] of [[tubPath,bone],[[[2.68,2.09,8],[2.667,1.85,8],[2.41,.2,8],[2.32,.08,8],[2.24,.045,8],[.411,.041,2]],enamel],[[[2.69,2.078,8],[2.694,2.022,8]],brass]]){
  let panel=steelShell(root,f,path,material),g=panel.geometry,v=g.attributes.position;
  for(let i=0;i<v.count;i++)if(path!==tubPath||i>=v.count/path.length*2)v.setX(i,v.getX(i)*tubRatio);
  g.computeVertexNormals()
 }
}
for(let s of [-1,1]){
 let profile=new T.Shape();
 tubPath.forEach(([x,y],i)=>{let r=(i<2?x:x*tubRatio);if(i)profile.lineTo(r,y);else profile.moveTo(r,y)});
 for(let [x,y] of [[2.66,1.85],[2.41,.20],[2.32,.08],[2.24,.045]])profile.lineTo(x*tubRatio,y);
 profile.lineTo(.411,.041);profile.closePath();mesh(bath,new T.ShapeGeometry(profile),bone).scale.x=s;
 for(let n of [-1,1]){cyl(bath,s*4.31,-.079,n*1.78,.142,.68,brass,.235);ring(bath,-.33,.217,.024,brass).position.set(s*4.31,-.33,n*1.78)}
 rounded(bath,s*6.61,2.084,0,1.94,.214,6.37,.089,bone);
 for(let z of [-2.5,2.5])rod(bath,[[s*5.52,1.49,z],[s*6.09,1.55,z],[s*7.12,2.02,z]],.051,brass)
}
// Both wet rooms share a shower head. The hose follows the grip, the nozzle defines the jet.
const sprayRig=group(),rinser=group(sprayRig),hanger=group(sprayRig);
const showerAxis=new T.Vector3(0,-1,0),jetDir=new T.Vector3(),outlet=new T.Vector3(),joint=new T.Vector3();
const aimMarker=$('aimJet'),returnHead=$('returnHead');
let sprayPose=null,sprayGrab=false,jetPicked=false;
const gunDark=paint(0x133944),gunMint=paint(0x22b4a2),gunCream=paint(0xfaf7e7);
lathe(rinser,[[.001,-.15],[.4,-.15],[.43,-.124],[.425,-.041],[.383,.04],[.287,.124],[.19,.166],[.001,.17]],gunCream);
cyl(rinser,0,-.153,0,.393,.065,brass);cyl(rinser,0,-.195,0,.356,.025,gunDark);
for(let i=0;i<19;i++){let a=i*2.39996,r=.069*Math.sqrt(i);ball(rinser,r*cos(a),-.211,r*sin(a),.024,gunMint)}
rod(rinser,[[.18,.06,0],[.39,.14,0],[.634,.25,0],[1.29,.49,0]],.152,gunCream);
let grip=group(rinser);grip.position.set(.617,.245,0);grip.rotation.z=-1.213;
cyl(grip,0,.386,0,.171,.874,gunDark,.19);
for(let y of [-.04,.795])cyl(grip,0,y,0,.195,.081,brass);
rounded(grip,.165,.33,0,.09,.544,.197,.041,gunMint);
cyl(grip,0,.923,0,.108,.216,brass);
let sprayLamp=ball(grip,0,.285,.18,.065,paint(0xffbe55));
const hoseCurve=new T.CatmullRomCurve3(Array.from({length:5},()=>new T.Vector3()));
const hoseGeo=new T.BufferGeometry(),hosePos=new T.BufferAttribute(new Float32Array(33*9*3),3),hoseFaces=[];
for(let i=1;i<=32;i++)for(let j=0;j<8;j++){
 const k=i*9+j;hoseFaces.push(k-9,k-8,k,k,k-8,k+1)
}
hoseGeo.setIndex(hoseFaces);hoseGeo.setAttribute('position',hosePos);
const hose=mesh(sprayRig,hoseGeo,new T.MeshPhongMaterial({color:0x5a7982,specular:0xabbaaf,shininess:51,side:T.DoubleSide}));
hose.frustumCulled=false;
function setHose(){
 let [a,b,c,d,e]=hoseCurve.points;
 a.copy(hanger.position);a.y-=.03;
 b.copy(a);b.y-=.59;b.z+=.32;
 e.copy(joint);d.copy(e);d.x+=.59;d.y-=.45;d.z-=.115;
 c.lerpVectors(b,d,.49);c.y=Math.max(2.61,Math.min(3.13,c.y-.69));c.z-=.557;
 const path=hoseCurve.getPoints(32),v=new T.Vector3(),w=new T.Vector3(),dir=new T.Vector3(),norm=new T.Vector3(0,0,1);
 for(let i=0;i<=32;i++){
  dir.subVectors(path[Math.min(i+1,32)],path[Math.max(0,i-1)]).normalize();
  v.crossVectors(norm,dir).normalize();w.crossVectors(dir,v).normalize();norm.copy(w);
  for(let j=0;j<=8;j++){
   let f=TAU*j/8,x=.057*cos(f),y=.057*sin(f),p=path[i];
   hosePos.setXYZ(i*9+j,p.x+x*v.x+y*w.x,p.y+x*v.y+y*w.y,p.z+x*v.z+y*w.z)
  }
 }
 hosePos.needsUpdate=true;hoseGeo.computeVertexNormals()
}
wheel(hanger,0,0,-.09,.269,.148,brass);wheel(hanger,0,0,.02,.155,.254,gunDark);
function homePose(){
 return locationId===5?{x:2.33,y:4.10,z:0,yaw:-.536,depth:0}:{x:2.81,y:4.46,z:0,yaw:-.12,depth:0}
}
function setSprayer(){
 const p=sprayPose;
 if(!p||locationId!==4&&locationId!==5){sprayRig.visible=false;aimMarker.hidden=returnHead.hidden=true;return}
 sprayRig.visible=true;
 hanger.position.set(locationId===5?5.67:4.6,locationId===5?2.36:3.54,locationId===5?-5.04:-5.39);
 rinser.position.set(p.x,p.y,p.z);
 jetDir.set(sin(p.yaw)*cos(p.depth),-cos(p.yaw)*cos(p.depth),sin(p.depth));
 rinser.quaternion.setFromUnitVectors(showerAxis,jetDir);
 outlet.copy(rinser.position).addScaledVector(jetDir,.236);
 joint.set(1.575,.606,0).applyQuaternion(rinser.quaternion).add(rinser.position);
 setHose();projectJet();wake(.3)
}
function projectJet(){
 const active=sprayRig.visible&&jetPicked&&$('tray').classList.contains('closed')&&playing;
 aimMarker.hidden=returnHead.hidden=!active;
 if(!active)return;
 const q=outlet.clone().addScaledVector(jetDir,1.08).project(cam);
 const r=rinser.position.clone().project(cam);
 let x=(1+q.x)*innerWidth/2,y=(1-q.y)*innerHeight/2;
 let dx=x-(1+r.x)*innerWidth/2,dy=y-(1-r.y)*innerHeight/2;
 if(Math.hypot(dx,dy)<43){x=(1+r.x)*innerWidth/2+43;y=(1-r.y)*innerHeight/2;dx=43;dy=0}
 aimMarker.style.left=clamp(x,22,innerWidth-22)+'px';aimMarker.style.top=clamp(y,54,innerHeight-57)+'px';
 aimMarker.style.transform='translate(-50%,-50%) rotate('+Math.atan2(dy,dx)+'rad)'
}
function pointJet(e){
 const p=sprayPose;if(!p)return;
 if(topView){
  const pt=project(e,overSink(p.x,p.z)?base+.36:lip);
  let dy=Math.max(.3,p.y-(overSink(pt.x,pt.z)?base+.36:lip)),dx=pt.x-p.x,dz=pt.z-p.z;
  p.yaw=clamp(Math.atan2(dx,dy),-1.42,1.42);
  p.depth=clamp(Math.atan2(dz,Math.hypot(dx,dy)),-1.34,1.34)
 }else{
  let pt=project(e),dy=p.y-pt.y-p.z*Math.tan(angle),dx=pt.x-p.x;
  if(Math.hypot(dx,dy)<.12){setSprayer();return}
  // Use the low ballistic arc when the target is reachable from this height.
  const g=18.6,u2=7.8*7.8,disc=u2*u2+2*g*dy*u2-g*g*dx*dx;
  if(disc>=0&&Math.abs(dx)>.04)dy-=(u2+g*dy-Math.sqrt(disc))/g;
  p.yaw=clamp(Math.atan2(dx,dy),-2.85,2.85);p.depth=0
 }
 setSprayer()
}
function grabJet(e){
 const p=sprayPose,pt=project(e,p.y);
 held.offsetX=pt.x-p.x;held.offsetY=pt.y-p.y;held.offsetZ=pt.z-p.z
}
function moveJet(){
 let [a,b]=fingers.values(),p=sprayPose;if(!a||!p)return;
 if(b)moved=true;
 if(moved){
  const pt=project(a,p.y);p.x=clamp(pt.x-held.offsetX,-6.91,6.91);
  if(topView)p.z=clamp(pt.z-held.offsetZ,-3.14,3.14);
  else p.y=clamp(pt.y-held.offsetY,overSink(p.x,p.z)?.88:2.78,5.25);
  p.y=Math.max(p.y,overSink(p.x,p.z)?.88:2.78);
  sprayGrab=true;if(b)pointJet(b);else setSprayer()
 }
 updateShower()
}
function jetReady(){return showerOn||sprayGrab}
function switchShower(){
 if(locationId!==4&&locationId!==5)return;
 showerOn=!showerOn;jetPicked=true;tone(showerOn?430:715,.094,showerOn?730:350);updateShower();wake()
}
function updateShower(){
 $('shower').hidden=locationId!==4&&locationId!==5;$('shower').classList.toggle('on',jetReady());
 sprayLamp.material.color.setHex(jetReady()?0x4cebec:0xffbe55);
 projectJet()
}
function parkJet(){
 sprayPose=homePose();jetPicked=showerOn=sprayGrab=false;setSprayer();updateShower()
}
returnHead.innerHTML=svgJet()+'На место';function svgJet(){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M4 10Q6 3 14 5A8 8 0 1 1 6 18 M4 4V10H10"/></svg>'}
returnHead.onclick=()=>{parkJet();tone(423,.107,285)};
aimMarker.onpointerdown=e=>{
 e.stopPropagation();aimMarker.setPointerCapture(e.pointerId);sprayGrab=true;updateShower();wake()
};
aimMarker.onpointermove=e=>{if(aimMarker.hasPointerCapture(e.pointerId))pointJet(e)};
aimMarker.onlostpointercapture=()=>{sprayGrab=held?.type==='shower'&&moved;updateShower()};
function showerStep(){
 if(!sprayRig.visible||!jetReady())return;
 wake(.35);if(clock<sprayAt)return;sprayAt=clock+.031;if(real)real.water+=4*unit*.54;flowSound();
 const v=dropVelocity;
 for(let i=0;i<4;i++){
  const a=pi*.5*i+.021*sin(clock*4+i),r=.193+.004*cos(clock*7+i);
  v.set(r*cos(a),0,r*sin(a)).applyQuaternion(rinser.quaternion);
  const streamDrop=addBead(outlet.x+v.x,outlet.y+v.y,outlet.z+v.z,aqua,properties(0),unit*.54,null,
   jetDir.x*7.8+v.x*1.72,jetDir.y*7.8+v.y*1.72,jetDir.z*7.8+v.z*1.72);streamDrop.feed=streamDrop.jetUntil=clock+.84;streamDrop.jet=i
 }
}


const actions=['Полосы радуги','Смена цвета','Поглощение','Пена','Большие пузыри','Липкость','Охлаждение','Нагрев','Вихрь','Всплытие'];
const triggers=['Всегда','Вне сосуда','В воде','При встряске','При нагреве','На холоде'];
const example='004206304405';
const potions=[
 ['Призма','#e269ab','004',{}],['Мимик','#8534d4','206',{visc:.35}],['Пузыри','#1dacc9','414',{froth:.84}],
 ['Лиана','#56bc4e','509',{stick:2.55,visc:1.55,magnet:1.56}],['Иней','#66c8ff','618',{}],
 ['Искра','#ff693a','718',{}],['Ураган','#215bd3','815',{}],['Невесомость','#ae7ae8','915',{}],
 ['Хамелеон','#f0b52c','107',{}],['Мусс','#68dbbe','318',{froth:1,visc:.67}],
 ['Термохром','#407be1','148',{water:.8}],['Метель','#98e4fe','615816',{water:.4}],
 ['Поплавок','#f7a94b','953',{oil:.9,visc:.18}],['Фейерверк','#e96955','438137',{froth:.6}],
 ['Мармелад','#c03b76','557',{syrup:.6,bounce:.73}],['Прилив','#319cd6','824412',{water:.67,magnet:.38}]
];
const programs=new Map();
function stepsOf(s){
 let ops=programs.get(s);if(ops)return ops;
 ops=[];for(let i=0;i<s.length;i+=3)ops.push([+s[i],+s[i+1],+s[i+2]]);
 if(programs.size>128)programs.clear();programs.set(s,ops);return ops
}
let heatOn=false,slimeGrip=null,labTime=0;
function thermalTools(){
 for(let kind=0;kind<2;kind++){
  let g=group();tools.push(g);
  let hue=kind?0x37b9e8:0xee753c;
  lathe(g,[[0,.44],[.09,.44],[.16,.65],[.145,.89],[.28,1.08],[.31,1.31],[.22,1.44],[.23,2.4],[.33,2.47],[.33,3.04],[.25,3.19],[0,3.2]],brass);
  cyl(g,0,1.92,0,.252,1.05,jade);
  for(let i=0;i<6;i++)ring(g,1.53+i*.14,.25,.019,rubber);
  cyl(g,0,2.79,0,.34,.47,hue);ring(g,1.17,.302,.044,hue);
  wheel(g,0,2.71,.324,.19,.085,jade);wheel(g,0,2.71,.379,.148,.038,milk);
  rounded(g,.026,2.74,.407,.026,.13,.025,.009,rubber).rotation.z=-.42;
  rod(g,[[.17,2.9,0],[.54,2.6,0],[.5,1.8,0],[.18,1.57,0]],.056,hue);
  let jet=lathe(g,[[0,-.52],[.08,-.24],[.14,.11],[.067,.45]],new T.MeshBasicMaterial({color:kind?0x87edff:0xff9f30,side:T.DoubleSide,transparent:true,opacity:.77}));
  jet.name='jet';ball(jet,0,.24,0,.077,0xffffed,.27)
 }
}
thermalTools();
// The nozzle, airflow and collision boxes share a local frame at the bottom of the handle.
const DRYER=12,barrelTilt=.32,barrelY=1.567,tipLength=1.655;
const blower=group(),tube=group(blower),fan=group(tube);
tools.push(blower);
const housing=paint(0x108986),charcoal=paint(0x152f42),trim=paint(0xffb647);
tube.position.y=barrelY;tube.rotation.z=barrelTilt;
function drum(profile,material){
 const m=lathe(tube,profile,material,40);m.rotation.z=-pi/2;return m
}
rounded(blower,.038,.702,0,.416,1.312,.427,.151,housing).rotation.z=-.064;
rounded(blower,.05,.106,0,.566,.215,.578,.085,charcoal);
rounded(blower,.05,.205,0,.436,.061,.455,.027,trim);
rounded(blower,-.153,.885,0,.153,.379,.274,.061,charcoal);
rounded(blower,-.203,.932,0,.117,.181,.201,.05,trim);
drum([[.294,-.919],[.339,-.806],[.455,-.416],[.516,-.171],[.543,.048],[.525,.308],[.484,.494],[.441,.571]],housing);
drum([[.421,.513],[.479,.528],[.482,.564],[.475,.602],[.421,.609]],trim);
drum([[.428,.587],[.442,.625],[.416,.722],[.369,.762],[.343,.728],[.348,.655],[.001,.657]],charcoal);
drum([[.261,-1.01],[.318,-.978],[.326,-.852],[.291,-.825]],trim);
drum([[.25,-1.642],[.244,-1.484],[.246,-1.28],[.28,-1.12],[.294,-.968]],charcoal);
drum([[.211,-1.583],[.212,-1.647],[.239,-1.668],[.259,-1.633],[.256,-1.595]],brass);
drum([[.001,-1.56],[.219,-1.56]],0x071626);
for(let f of [-1,1]){
 wheel(tube,-.015,.026,.519*f,.182,.037,charcoal);
 wheel(tube,-.015,.026,.544*f,.134,.028,trim);
 for(let i=0;i<3;i++)rounded(tube,.295,(i-1)*.083,.511*f,.143,.029,.026,.012,charcoal)
}
for(let i=0;i<6;i++){
 let a=i*TAU/6;
 rounded(fan,.702,.208*cos(a),.208*sin(a),.039,.271,.112,.018,0x61999d).rotation.x=a+.38
}
for(let i=-3;i<=3;i++){
 let u=i*.082;rounded(tube,.753,0,u,.023,2*Math.sqrt(.121-u*u),.023,.01,brass)
}
const dryerLamp=ball(blower,.027,.598,.22,.059,paint(0x8beef5));
const wind=group(tube),windLines=[];wind.name='air';wind.visible=false;
for(let i=0;i<8;i++){
 const a=i*2.4,s=i%3*.081;
 const material=new T.MeshBasicMaterial({transparent:true,opacity:.46,depthWrite:false,color:0xb6fcff});
 const m=mesh(wind,new T.SphereGeometry(1,8,5),material);
 m.raycast=()=>{};windLines.push({m,a,s})
}
const hasDryer=()=>hand.enabled&&mode===DRYER;
const blowing=()=>hasDryer()&&hand.airSpeed>0;
function drawDryer(){
 blower.scale.x=hand.facing||1;wind.visible=blowing();
 dryerLamp.material.color.setHex(!wind.visible?0x233640:hand.warm?0xff7b23:0x9fffff);
 if(!wind.visible)return;
 fan.rotation.x=rotorAngle;
 for(let {m,a,s} of windLines){
  const u=(clock*(hand.airSpeed===3?3.23:hand.airSpeed===2?2.16:1.55)+a*.31)%1,d=u*(hand.airSpeed===3?6.92:hand.airSpeed===2?3.68:2.41);
  const r=.075+s+d*(.058+s*.49);
  m.position.set(-tipLength-.12-d,cos(a)*r,sin(a)*r);
  m.scale.set(.146+.25*u,.014,.017);m.rotation.z=-cos(a)*.14;
  m.material.color.setHex(hand.warm?0xffba57:0xa9faff);m.material.opacity=.74*sin(pi*u)
 }
}
function blowAir(dt){
 if(!blowing())return;
 wake(.18);rotorAngle+=dt*hand.airSpeed*21;
 const side=hand.facing||1;
 const dir=tiltV.set(-side*cos(barrelTilt),-sin(barrelTilt),0).applyQuaternion(pose21(hand)),dx=dir.x,dy=dir.y,dz=dir.z;
 const pivot=world21(hand,0,barrelY,0),x=pivot.x+dx*tipLength,y=pivot.y+dy*tipLength,z=pivot.z+dz*tipLength;
 const turbo=hand.airSpeed===3,strong=hand.airSpeed===2,reach=turbo?8.7:strong?5.7:4.14,power=turbo?4.7:strong?1.8:1;
 function force(bx,by,bz,pad=0){
  let X=bx-x,Y=by-y,Z=bz-z,d=X*dx+Y*dy+Z*dz;
  if(d<-.044||d>reach)return 0;
  let v=Math.max(0,X*X+Y*Y+Z*Z-d*d),r=.315+.215*d+pad;
  return power*(1-d/reach)*Math.max(0,1-v/(r*r))
 }
 // Add impulses to the simulated bodies. Keep the existing velocity, gravity, contacts and buoyancy.
 function push(o,f,leverage=0){
  const rec=bodies.get(o);if(!rec||rec.touch||o===held?.item||!f)return;
  const b=rec.b,area=clamp(o.r*o.r*5,.13,1.44),mass=Math.max(.08,b.mass);
  const accel=leverage?8.5:Math.min(33,8.3*area/mass);
  const relative=Math.max(0,1-(b.velocity.x*dx+b.velocity.y*dy+b.velocity.z*dz)/(turbo?13:7));
  const dv=Math.min(1.38,dt*accel*f*relative);
  if(dv<.001)return;
  b.wakeUp();b.applyImpulse(V(dx*dv*mass,dy*dv*mass,(dz+(o.z-z)*.14)*dv*mass),V(0,leverage||clamp(y-o.y,-.35,.35),0))
 }
 for(const j of jars)if(!j.device)push(j,force(j.x,j.y,j.z,j.r*.72));
 for(let p of parts){
  if(p.gone||p.downPipe||p===held?.item)continue;
  const sail=hull(p)&&p.modules.includes(34);
  let f=force(p.x,p.y+(sail?.94:0),p.z,sail?.77:p.r);
  if(!f)continue;
  if(hand.warm){
   if(isSoap(p.k)&&p.film)p.film=Math.max(0,p.film-f*dt*.93);
   if(p.k===18&&!p.art?.lock)p.cold=Math.max(.001,(p.cold??1)-dt*f*.266)
  }
  if(p.air){
   p.x+=dt*dx*f*5.7;p.y+=dt*dy*f*4.25;p.z+=dt*dz*f*5.7;
   if(hand.warm)p.expire-=dt*f*.8;
   continue
  }
  if(isSolid(p)){
   if(!hull(p)||!p.modules.includes(40))push(p,f,sail?.68:0)
  }else{
   let k=f*dt*(p.k===7?48:29);
   p.u+=dx*k;p.v+=dy*k;
   p.w+=(dz+(p.z-z)*.5)*k;
   if(hand.warm&&p.k===7&&p.expire)p.expire-=dt*f*1.65
  }
 }
 for(let i=beads.length-1;i>=0;i--){
  const p=beads[i];
  if(p.fall||p.downPipe||p.jar?.closed)continue;
  let f=force(p.x,p.y,p.z,p.r);
  if(!f)continue;
  if(p.jar){
   const j=p.jar,q=local21(j,p.x,p.y,p.z),X=q.x,Y=q.y,Z=q.z;
   const v=tiltV.set(dx,dy,dz).applyQuaternion(tiltInv);
   if(v.y>=-.05)continue;
   const travel=(j.rim-Y)/-v.y;
   if(travel<0||Math.hypot(X-v.x*travel,Z-v.z*travel)>j.r*.87)continue;
   if(j.asleep)unbake(j)
  }
  if(p.basin&&p.y<height(p.x,p.z)-.39)continue;
  if(hand.warm){
   p.warmedUntil=clock+.34;p.props.heat+=Math.max(0,34-p.props.heat)*Math.min(.23,f*dt*1.16);
   if(!p.jar&&!p.ice&&!p.basin&&p.props.water>.55&&p.y<lip+.315&&p.y>=lip){
    p.amount-=unit*dt*f*.91*p.props.water;
    if(p.amount<.000052){beads.splice(i,1);continue}
   }
  }
  if(!hand.warm&&p.props.heat>0)p.props.heat*=Math.max(0,1-f*dt*.94);
  if(p.ice)continue;
  const dv=f*dt*17/(1+2.6*p.props.visc+2*p.props.stick);
  p.u+=dx*dv;p.v+=dy*dv;p.w+=dz*dv;
  p.w+=(p.z-z)*.72*dv
 }
}
function dryerUI(visible){
 $('dryerHeat').hidden=$('dryerTurn').hidden=!visible;
 if(!visible)return;
 $('lid').innerHTML=svg('M3 8H12A3 3 0 1 0 9 5M3 12H18A3 3 0 1 0 15 9M3 16H13A3 3 0 1 1 10 19')+['Фен · выкл','Фен · 1','Фен · 2','Фен · МАКС'][hand.airSpeed];
 $('dryerHeat').innerHTML=svg('M10 14V5A2 2 0 0 1 14 5V14A5 5 0 1 1 10 14M12 17V10')+(hand.warm?'Тёплый':'Холодный');
 $('dryerHeat').classList.toggle('warm',hand.warm);
 $('dryerTurn').innerHTML=svg('M4 8H20L15 3M20 16H4L9 21')
}
$('dryerHeat').onclick=()=>{if(hasDryer()){hand.warm=!hand.warm;sync();wake()}};
$('dryerTurn').onclick=()=>{
 if(!hasDryer())return;
 hand.facing*=-1;let r=bodies.get(hand);
 if(r){world.removeBody(r.b);bodies.delete(hand)}
 hand.a=-hand.a;hand.ta=-hand.ta;
 wake();sync()
};


function castBubble(p,big,v){
 if(p.jar?.closed||parts.length>405||clock<(big?nextOrb:nextFroth))return;
 let j=p.jar,x=j?j.x-sin(j.a)*(j.rim+.13):p.x,z=j?j.z:p.z,y=j?j.y+cos(j.a)*(j.rim+.13):p.basin?Math.max(level,p.y)+.11:p.y+.13;
 if(big){
  nextOrb=clock+.98-v*.088;
  let b=particle(7,x,y,z,p.c);b.air=true;b.r=.15+v*.035;b.expire=clock+2.7;b.in=false;parts.push(b);tone(460+rand()*120,.115,935,.019)
 }else{nextFroth=clock+.193-v*.017;froth(x,y,z,p.c,1+Math.ceil(v/3))}
}
let nextOrb=0,nextFroth=0;
function animateFluid(p,dt){
 let v=p.props,j=p.jar,energy=v.heat||0;
 let hot=heatOn&&hand.enabled&&(mode===10||mode===11),script=config.chaos&&(p.chaosSpell||j?.borrowed)||v.spell;
 if(hot){
  let dx=hand.x-p.x,dy=hand.y-p.y-.32,dz=hand.z-p.z,falloff=1-(dx*dx+dy*dy+dz*dz)/1.8;
  if(falloff>0){energy+=dt*falloff*(mode===10?83:-82);if(j)unbake(j)}
 }
 p.eat=p.stripes=0;
 if(script){
  if(j?.asleep&&j.programCache!==script)unbake(j);
  wake(.18);
  let speed=Math.abs(p.u)+Math.abs(p.v)+Math.abs(p.w);
  for(let [op,when,b] of stepsOf(script)){
   if(when===1&&j||when===2&&v.water<.04&&!p.touched||when===3&&speed<1.6||when===4&&energy<15||when===5&&energy> -12)continue;
   switch(op){
    case 0:case 1:{
     p.stripes=op?0:b;let t=clock*(.055+b*.049);
     if(!op)t+=(p.y-(j?.y||0))*.65+p.x*.18+.1*sin(p.x*3-clock*2);
     p.c.setHSL(t-Math.floor(t),.95,.58,T.SRGBColorSpace);break
    }
    case 2:p.eat=b;break;
    case 3:case 4:castBubble(p,op===4,b);break;
    case 5:v.stick=Math.max(v.stick,b*.33);v.visc=Math.max(v.visc,b*.17);break;
    case 6:energy-=dt*b*4;break;
    case 7:energy+=dt*b*4;break;
    case 8:{let x=p.x-(j?.x||0),z=p.z-(j?.z||0),f=dt*b*1.52/(.5+Math.hypot(x,z));p.u-=f*z;p.w+=f*x;break}
    case 9:if(!j&&p.y<4.4)p.v+=dt*(18.6+.94*b);break
   }
  }
 }
 if(energy&&!hot)energy*=1-dt*.017;
 v.heat=clamp(energy,-55,90);
 if(locationId===7&&p.ice&&p.basin&&!hot&&!(p.warmedUntil>clock)&&v.heat< -20)v.heat=Math.min(-21,v.heat);
 let ice=v.heat< -20&&!p.fall&&!p.downPipe;
 if(ice!==!!p.ice){if(clock>iceSound){tone(ice?1410:690,.18,ice?2240:270,.027);iceSound=clock+.27}p.ice=ice}
 if(ice){if(!p.frost){p.frost=true;p.c.lerp(iceTint,.58)}}
 else if(p.frost){p.frost=false;p.links=null}
 if(v.heat>56){castBubble(p,true,2);p.v+=dt*3}
 if(slimeGrip&&canStretch(p)&&!ice){
  let dx=p.x-slimeGrip.x,dy=p.y-slimeGrip.y,dz=p.z-slimeGrip.z;
  if(dx*dx+dy*dy+dz*dz<1.66){
   p.u=clamp((slimeGrip.tx-p.x+dx*.74)*20,-8,8);p.v=clamp((slimeGrip.ty-p.y+dy*.74)*21,-10,7);p.w=clamp((slimeGrip.tz-p.z+dz*.74)*20,-8,8)
  }
 }
}
let iceSound=0;
const iceTint=new T.Color('#c7efff');
function canStretch(p){return !p.jar&&!p.downPipe&&!p.fall&&(p.props.stick>=1.15||p.ice)}
function contactSpell(p,q){
 if(p.props.water>.2)q.touched=true;if(q.props.water>.2)p.touched=true;
 if(p.eat&&!q.eat&&p.props.spell!==q.props.spell&&rand()<p.eat*.022){
  q.props={...p.props};q.c.copy(p.c)
 }else if(q.eat&&!p.eat&&p.props.spell!==q.props.spell&&rand()<q.eat*.022){
  p.props={...q.props};p.c.copy(q.c)
 }
}
function grabSlime(e){
 const ray=pickerRay.ray;let best=null,depth=Infinity;
 for(let p of beads)if(canStretch(p)){
  let pt=new T.Vector3(p.x,p.y,p.z),d=ray.origin.distanceToSquared(pt);
  if(d<depth&&ray.distanceSqToPoint(pt)<.235**2){best=p;depth=d}
 }
 if(!best)return;
 let {x,y,z}=best;slimeGrip={x,y,z,r:.12,tx:x,ty:y,tz:z};
 return {type:'slime',item:slimeGrip}
}
function moveSlime(){
 if(!slimeGrip)return;
 const s=slimeGrip,dx=clamp(s.tx-s.x,-.119,.119),dy=clamp(s.ty-s.y,-.119,.119),dz=clamp(s.tz-s.z,-.119,.119);
 for(let p of beads)if(canStretch(p)&&p.ice&&Math.hypot(p.x-s.x,p.y-s.y,p.z-s.z)<1.17){p.x+=dx;p.z+=dz;p.y+=dy;p.u=p.v=p.w=0}
 s.x+=dx*.62;s.y+=dy*.62;s.z+=dz*.62;wake(.3)
}


let sample=null,trailTime=0;
function insideOpen(o,j){
 if(j.closed||j.device)return false;
 let X=o.x-j.x,Y=o.y-j.y,Z=o.z-j.z;
 if(Math.abs(Z)>j.h+j.r||Math.abs(X)>j.h+j.r||Math.abs(Y)>j.h+j.r)return false;
 const t=local21(j,o.x,o.y,o.z);let y=t.y;Z=t.z;
 if(y<j.bottom||y>j.rim+.025)return false;
 let i=clamp(Math.round((y/j.h+1)*63.5),0,j.opening)*4;
 let x=t.x-(j.radii[i+1]-128)/255*(j.art?.size||1);
 return (x*255/Math.max(1,j.radii[i]))**2+(Z*255/Math.max(1,j.radii[i+2]))**2<j.r*j.r
}
// The ladle carries actual serialized parcels. Its local origin is the centre of the bowl.
const ladleLiquid=ball(tools[2],0,.25,0,.435,paint(0x36b8df,.94),.121,.353);
ladleLiquid.visible=false;
function ladlePoint(){
 const c=cos(hand.a),s=sin(hand.a);
 return world21(hand,0,.27,0).clone()
}
function tipLadle(){
 if(!hand.spoon?.length)return;
 const q=ladlePoint(),s=sin(hand.a);
 const target=jars.find(j=>!j.device&&!j.closed&&Math.hypot(j.x-sin(j.a)*j.rim-q.x,j.z-q.z)<j.r+.13&&q.y>=j.y+j.rim*cos(j.a)-.1&&q.y<j.y+j.h+.69);
 hand.spoon.forEach((a,i)=>{
  let p=readBead(a,null);
  p.x=(target?target.x-sin(target.a)*target.rim:q.x-Math.sign(s||1)*.52)+.051*sin(i*2.4);
  p.z=(target?target.z:q.z)+.05*cos(i*2.4);
  p.y=Math.max(target?target.y+target.rim*cos(target.a)+.13:0,q.y)+.22*i;p.v=-1.42;p.u=target?0:-s*.65;p.w=0;p.portion=clock+.9
 });
 hand.spoon=[];hand.scoopAfter=clock+.79;flowSound();wake();sync()
}
function scoopNow(){
 if(mode!==2||!hand.enabled)return;
 if(cos(hand.a)*cos(hand.pitch||0)<.53){tipLadle();return}
 if(hand.scoopAfter>clock)return;
 const q=ladlePoint(),list=hand.spoon??=[];
 if(list.length>=7)return;
 const before=list.length;
 for(let i=beads.length-1;i>=0&&list.length<7;i--){
  const p=beads[i];
  if(p.ice||p.fall||p.downPipe||p.trail||Math.abs(p.y-q.y)>.26||(p.x-q.x)**2+(p.z-q.z)**2>.224)continue;
  if(p.jar){if(!insideOpen(q,p.jar))continue;unbake(p.jar)}
  list.push(beadData(p));beads.splice(i,1)
 }
 if(before!==list.length){if(!before)textureSound('splash',.25);sync();wake()}
}
function showLadle(){
 const a=hand.spoon;
 if(!(ladleLiquid.visible=mode===2&&!!a?.length))return;
 let color=ladleLiquid.material.color;
 for(let i=0;i<a.length;i++)color.lerp(new T.Color(a[i][6]),1/(1+i));
 ladleLiquid.position.y=.148+.021*a.length;ladleLiquid.scale.x=.26+.028*a.length;ladleLiquid.scale.z=.22+.022*a.length
}
function sinkCurrent(p,dt,visc){
 const x=p.x,z=p.z,r=Math.max(.08,Math.hypot(x,z));
 const swirl=Math.min(6.7,4.6/(.46+r)),draw=Math.min(2.85,.56+1.12/(r+.16));
 const drag=1+visc*.65,f=1-Math.exp(-dt*12/drag);
 p.u+=((-z*swirl-x*draw/r)/drag-p.u)*f;
 p.w+=((x*swirl-z*draw/r)/drag-p.w)*f;
 p.v-=dt*5/(.24+r*r)
}
function scoopRim(p,j){
 if(p.jar||p.exit===j||!p.basin||j.closed||j.device||full22(j)>=.97||Math.abs(j.cs*cos(j.pitch||0))>.989)return;
 const dx=p.x-j.x,dy=p.y-j.y,dz=p.z-j.z;
 if(Math.abs(dz)>j.r+j.h||Math.abs(dx)>j.h+j.r+.32)return;
 const t=local21(j,p.x,p.y,p.z),ax=t.y-j.rim;
 if(ax<-.09||ax>.19)return;
 const i=j.opening*4,x=t.x-(j.radii[i+1]-128)/255*(j.art?.size||1);
 const rx=Math.max(.015,j.radii[i]*j.r/255),rz=Math.max(.015,j.radii[i+2]*j.r/255);
 if((x/rx)**2+(t.z/rz)**2>.96)return;
 unbake(j);p.jar=j;p.basin=false;
 const v=tiltV.set(0,-1,0).applyQuaternion(pose21(j));p.x+=(ax+.09)*v.x;p.y+=(ax+.09)*v.y;p.z+=(ax+.09)*v.z;
 p.u=v.x*.97;p.v=v.y*.97;p.w=v.z*.97;j.volume+=p.amount/j.limit
}

function pipette(){
 let vessel=jars.find(j=>insideOpen(hand,j));
 if(!sample){
 let src=vessel||'sink';
 let immersed=vessel?beads.some(p=>p.jar===vessel&&Math.hypot(p.x-hand.x,p.y-hand.y,p.z-hand.z)<.56):
  volume>.001&&basinDist(hand.x,hand.z)<=radius(level)&&hand.y<=level+.18;
 if(!immersed){say('Опусти кончик пипетки в смесь');return}
 let d=extract(src,.09);if(!d)return;sample={amount:d.amount,c:d.c.getHex(),props:d.props};measure();
 if(!vessel)ripple(hand.x,hand.z,.04);say('Проба набрана · перенеси пипетку')
 }else if(!sample.flow){
  sample.flow=true;sample.next=clock;tone(530,.11,310)
 }
 wake();sync()
}
function pipetteFlow(){
 if(!sample?.flow||!hand.enabled||mode!==6)return;
 wake(.24);if(clock<sample.next)return;
 let vessel=jars.find(j=>insideOpen(hand,j)),amount=Math.min(.004,sample.amount);
 let x=hand.x+.04*sin(hand.a),y=hand.y-.04*cos(hand.a);
 let p=addBead(x,y,hand.z,sample.c,sample.props,amount,vessel||null,0,-.58);
 p.tip=clock+.19;
 sample.amount-=amount;sample.next=clock+.05;
 if(sample.amount<1e-7){sample=null;sync();tone(385,.079,228)}
}

function artistStep(){
 if(!hand.enabled)return;
 let {x,y,z}=hand;
 if(mode===7){
 let n=pools.length;for(let i=n-1;i>=0;i--)if(Math.hypot(pools[i].x-x,pools[i].z-z)<.88&&y<lip+.33)pools[i].amount=0;
 for(let i=beads.length-1;i>=0;i--)if(!beads[i].amount)beads.splice(i,1);
 for(let p of parts)if(p.k===7&&Math.hypot(p.x-x,p.z-z)<.9&&Math.abs(p.y-y)<.6)p.gone=true
 }
 if(held?.item!==hand&&!hand.slider)return;
 if(mode===8){
 for(let p of parts)if(isSoap(p.k)&&Math.hypot(x-p.x,z-p.z)<.56&&Math.abs(y-p.y)<p.r+.25)fracture(p,x-p.x,y-p.y)
 }
 if(mode===9&&held?.item===hand&&clock>=trailTime&&drops.length<230){
 trailTime=clock+.052;let c=new T.Color($('color').value);
 emit({},x,y,z,0,1,c,.0055)
 }
}

const hand={a:-.415,ta:-.415,x:.43,y:.53,z:0,tx:.43,ty:.53,tz:0};
const types=['Вода','Шампунь','Соль','Кристаллы','Стружка','Мыло','Шарики','Пена','Сироп','Жемчуг','Звёзды','Блёстки','Желе','Хрупкое желе','Бомбочка','Овал','Глицерин','Диск','Лёд','Масло','Глицерин-желе','Краситель','Мыльная вода','Гель алоэ','Пигмент','Загуститель','Пудра пены'];
const colors=['#27c8ed','#019d8c','#fffbda','#a16bff','#ffbf47','#47e7b5','#ff725f','#fff8fe','#ff922b','#a1d1cf','#93d6e5','#edf584','#eb792b','#8738ed','#20a99f','#c98946','#dfaa52','#6ca9e0','#8cdbed','#e6ac2f','#ad83e5','#3159da','#41bbd7','#63d893','#da438d','#bd9ed3','#b4d7ed'];
types.push('Джусбол','Сверхслизь','Порошок мыла','Хладосоль','Искропыль');colors.push('#ff5c35','#3bd591','#d5fff3','#53c8f3','#ff9f3d');
const toolNotes=[
 'Подведи сито под струю порошка. Мелкие крупинки разлетятся веером и быстрее растворятся.',
 'Опусти пружину в жидкость. Кнопка на панели запускает и останавливает вращение. С сухим молоком пены будет больше.',
 'Окуни кольцо в мыльную воду, вытащи и нажми «Выдуть». Заряда хватает на три пуска.',
 'Опусти наконечник в жидкость. Температура рядом с кнопкой обновится автоматически.'
];
const extraHandle=paint(0x11596b),extraTrim=paint(0xe59a43);
function kitchenTool(m){
 const g=group();tools.push(g);
 cyl(g,0,2.38,0,m===14?.237:.148,1.27,extraHandle);
 cyl(g,0,1.75,0,.159,.112,extraTrim);
 const gripR=m===14?.24:.149;
 for(let i=0;i<5;i++)ring(g,2.59+i*.068,gripR,.012,rubber);
 ring(g,1.93,gripR,.022,warm);ring(g,2.99,gripR,.024,extraTrim);
 ball(g,0,3.025,0,m===14?.237:.148,extraHandle,.132);
 cyl(g,0,1.21,0,.048,1.19,brass);
 if(m===13){
  ring(g,.39,.66,.054,brass);ring(g,.163,.485,.033,brass);
  for(let i=-5;i<=5;i++){
   let x=i*.106,r=Math.sqrt(.412-x*x);
   for(let f of [true,false])rod(g,[[x,.37,-r],[x,.13+.4*x*x,0],[x,.37,r]].map(([x,y,z])=>f?[x,y,z]:[z,y,x]),.014,brass,false,8)
  }
  rod(g,[[0,.63,0],[0,.49,-.46],[0,.39,-.66]],.047,brass)
 }
 if(m===14){
  let spring=group(g);spring.name='coil';
  for(let i=0;i<32;i++){
   const a=TAU*i/32;let hoop=ring(spring,.255,.079,.014,brass);
   hoop.position.set(.298*cos(a),.255,.298*sin(a));hoop.rotation.set(0,-a,0)
  }
  ring(spring,.255,.297,.034,brass);rod(spring,[[0,.65,0],[.04,.36,0],[.284,.25,0]],.04,brass);
  ball(g,0,2.46,.221,.103,extraTrim,.144,.047)
 }
 if(m===15){
  const hoop=ring(g,.48,.442,.065,extraTrim);hoop.rotation.x=0;
  cyl(g,0,1.24,0,.082,.66,extraTrim);
  const lens=mesh(g,new T.CircleGeometry(.405,32),paint(0x8bf5f3,.36),0,.48);lens.name='film';lens.material.side=T.DoubleSide
 }
 if(m===16){
  cyl(g,0,.68,0,.084,1.18,brass);ball(g,0,.12,0,.128,0xdc4942);
  rounded(g,0,1.93,0,.59,1.74,.35,.17,0xf5ebd6);
  rounded(g,0,2.32,.19,.45,.45,.06,.04,extraHandle);
  for(let i=0;i<5;i++)roomBox(g,-.063,1.29+i*.14,.185,i%2?.13:.23,.026,.03,extraHandle);
  cyl(g,.17,1.61,.177,.034,.81,0xd94737)
 }
 return g
}
for(let i=13;i<=16;i++)kitchenTool(i);
let tempLast='',nextTemp=0;
function toolAction(){
 if(mode>=17){studioAction();return}
 if(mode===14){spinning=!spinning;sync();wake();return}
 if(mode!==15)return;
 if(!hand.charges){say('Опусти кольцо в мыльную воду');return}
 for(let i=0;i<4&&parts.length<456;i++){
  const p=particle(7,hand.x-sin(hand.a)*.48,hand.y+cos(hand.a)*.48,hand.z,hand.bubbleTint||0xb6eefe);
  p.air=true;p.r=.14+i*.062;p.x+=i*.38-.54;p.expire=clock+2.17+i*.45;parts.push(p)
 }
 hand.charges--;tone(480,.18,850);wake(4);sync()
}
function toolCaption(){
 if(mode>=17)return studioTools[mode-17][2][hand.setting||0]
 return mode===14?'Вспениватель · '+(spinning?'вкл':'выкл'):mode===15?'Выдуть · '+(hand.charges||0):mode===16?'Термометр · '+(tempLast||'—'):names[mode]
}
function kitchenToolStep(){
 if(!hand.enabled||mode<13)return;
 if(mode>=17){studioStep();return}
 const y=mode===15?.48:mode===13?.39:.18,pt=world21(hand,0,y,0),x=pt.x,z=pt.z,h=pt.y;
 if(mode===13){
  for(let p of parts)if(!p.sieved&&(p.k===2||p.k===4)&&Math.abs(p.y-h)<.21&&Math.hypot(p.x-x,p.z-z)<.7){
   p.sieved=true;p.u=(rand()-.5)*3;p.w=(rand()-.5)*2;p.v=-1.24;
   if(parts.length<448){
    p.r*=.7937;parts.push({...p,c:p.c.clone(),u:-p.u,w:-p.w,x:p.x+.064})
   }
  }
  return
 }
 if(mode===16&&clock<nextTemp)return;
 let temp=0,count=0,foamColor=null;
 for(let p of beads){
  const a=p.x-x,b=p.z-z,d=a*a+b*b+(p.y-h)**2;
  if(d>(mode===14?.94:mode===15?.34:.123)||p.downPipe)continue;
  temp+=p.props.heat||0;count++;
  if(p.props.froth>.008)foamColor=p.c;
  if(mode===14&&spinning&&!p.ice){
   p.u=clamp(p.u*.93-b*.46,-4.2,4.2);p.w=clamp(p.w*.93+a*.46,-4.2,4.2)
  }
 }
 if(mode===16){nextTemp=clock+.12;const s=count?Math.round(20+temp/count)+' °C':'—';if(s!==tempLast){tempLast=s;if(selected===hand)sync()}}
 if(mode===15&&foamColor&&hand.charges!==3){hand.charges=3;hand.bubbleTint=foamColor.getHex();if(selected===hand)sync()}
 if(mode===14&&spinning&&count&&clock>(hand.nextMilk||0)){
  hand.nextMilk=clock+.096;froth(x,h+.19,z,foamColor||new T.Color(0xe7fbff),foamColor?4:1);wake(.4)
 }
}

const names=['Пестик','Венчик','Ложка','Миксер','Пресс','Тёрка','Пипетка','Губка','Нож','Кисть','Горелка','Криопушка','Фен','Сито','Вспениватель','Рамка','Термометр'];
const liquid=k=>freshLiquid(k)||k>=72&&k<76||k===0||k===1||k===8||k>=19&&k<=23;
const studioTools=[
 ['Аэрограф','Включи распыление, выбери цвет и веди соплом над столом. Капли образуют светящийся след.',['Включить','Выключить']],
 ['Магнит','Поднеси к жидкости и выбери притяжение или отталкивание. Закрытые флаконы защищены.',['Притянуть','Оттолкнуть','Выключить']],
 ['Призма','Проведи кончиком по жидкости. Переключай свечение, контур, перламутр и грани. Последний режим убирает эффект.',['Свет','Контур','Перламутр','Грани','Снять эффект','Выключить']],
 ['Турбина','Погрузи в воду и запусти вихрь. Второе нажатие меняет направление.',['По часовой','Обратно','Выключить']]
];
for(const [i,[name,note]] of studioTools.entries()){
 const g=group(),trim=[enamel,warm,studioBlue,amethyst][i];
 g.visible=false;tools.push(g);names.push(name);toolNotes.push(note);
 lathe(g,[[0,1.34],[.12,1.34],[.185,1.47],[.197,1.68],[.155,2.1],[.201,2.79],[.18,2.96],[.12,3.04],[0,3.04]],trim);
 for(let y of [1.5,1.63,2.68,2.79])ring(g,y,.186,.018,studioGold);
 wheel(g,0,2.41,.174,.095,.044,studioInk);wheel(g,0,2.41,.207,.059,.03,milk);
 cyl(g,0,1.06,0,.066,.73,brass);
 if(i===0){
  lathe(g,[[.032,.04],[.06,.07],[.082,.27],[.21,.48],[.205,.79],[.101,.94],[.065,1.08]],brass);
  cyl(g,0,.63,0,.219,.23,studioInk);
  rod(g,[[0,.96,0],[.33,1.05,0],[.39,1.25,0]],.057,brass);
  lathe(g,[[.04,1.21],[.21,1.26],[.27,1.59],[.28,1.65]],trim).position.x=.39;
  cyl(g,.39,1.67,0,.293,.059,studioInk)
 }else if(i===1){
  rod(g,[[-.32,.19,0],[-.32,.62,0],[0,.86,0],[.32,.62,0],[.32,.19,0]],.137,studioInk);
  for(const s of [-1,1]){cyl(g,s*.32,.24,0,.146,.3,s>0?studioBlue:0xe75d49);cyl(g,s*.32,.064,0,.148,.085,brass)}
 }else if(i===2){
  let gem=mesh(g,new T.OctahedronGeometry(.34),new T.MeshPhongMaterial({color:0x9de7ff,emissive:0x6743d3,specular:0xffffff,flatShading:true,shininess:16}),0,.48);
  gem.scale.y=1.4;gem.rotation.y=.54;gem.name='rotor';
  for(let s of [-1,1])rod(g,[[0,.93,0],[.34*s,.75,0],[.39*s,.42,0],[.31*s,.25,0]],.036,studioGold)
 }else{
  let rotor=group(g);rotor.name='rotor';cyl(g,0,.63,0,.083,.9,brass);ball(g,0,.25,0,.149,studioGold);
  for(let j=0;j<4;j++){let vane=group(rotor);vane.rotation.y=j*pi/2;let blade=rounded(vane,.31,.29,0,.49,.087,.24,.036,trim);blade.rotation.x=.52}
  ring(g,.29,.585,.023,brass)
 }
}
const nozzleDye=new T.Color();
function studioAction(){
 const labels=studioTools[mode-17][2];
 hand.setting=((hand.setting||0)+1)%labels.length;
 hand.sprayAt=0;if(mode===21)tools[21].getObjectByName("bit").position.y=0;tone(360+hand.setting*96,.11,650);sync();wake(2)
}
function studioStep(){
 const state=hand.setting||0;if(!state)return;
 const s=sin(hand.a),c=cos(hand.a),pt=world21(hand,0,.27,0),x=pt.x,y=pt.y,z=pt.z;
 if(mode===17){
  if(clock<(hand.sprayAt||0)||beads.length>=1800)return;
  hand.sprayAt=clock+.048;const side=sin(clock*61)*.93;
  nozzleDye.set(custom?$('color').value:'#26fbd0');
  addBead(x+s*.24,y-c*.24,z,nozzleDye,{...properties(1),visc:.65,look:1},.0036,null,s*3+c*side,-c*3+s*side,.36*cos(clock*55));
  flowSound();return
 }
 if(mode===21){tools[21].getObjectByName("bit").position.y=.057*sin(clock*76);return}
 const head=tools[mode].getObjectByName('rotor');
 if(head)head.rotation.y=clock*(mode===19?2:state===1?-10:10);
 for(const p of beads){
  if(p.downPipe||p.fall||p.jar?.closed||p.ice)continue;
  const dx=x-p.x,dy=y-p.y,dz=z-p.z,d2=dx*dx+dy*dy+dz*dz;
  if(d2>(mode===19?.51:mode===18?6.25:3.24))continue;
  if(p.jar?.asleep)unbake(p.jar);
  if(mode===19){p.props.look=state===5?0:state;continue}
  const f=(state===1?1:-1)*.063/(.25+d2);
  if(mode===18){p.u+=dx*f;p.v+=dy*f*6;p.w+=dz*f}
  else{p.u+=dz*f*2;p.w-=dx*f*2;p.v+=.07*Math.min(1,d2)}
 }
}

// Eight-sided rounded cross sections keep gel corners out of contact until the mesh touches.
function softHull(o){
 const s=clamp(1-o.squash,.2,1.2),r=o.r,vs=[],faces=[],n=12;
 const soft=o.k===13,rows=soft?[[-.85,.29],[-.65,.69],[-.24,.98],[.16,.94],[.6,.68],[.85,.25]]:[[-.85,.58],[-.73,.81],[-.52,.88],[.5,.81],[.72,.69],[.85,.45]];
 for(let k=0;k<rows.length;k++){
  const [y,rad]=rows[k],offset=k*n;
  for(let i=0;i<n;i++){
   const a=TAU*i/n,scale=rad*r/Math.sqrt(s),f=soft?1:.52;
   const shape=v=>Math.sign(v)*Math.pow(Math.abs(v),f)*scale;
   vs.push(V(shape(cos(a)),r*y*s,shape(sin(a))));
   if(k){let j=offset+i,l=offset+(i+1)%n;faces.push([j-n,j,l,l-n])}
  }
 }
 faces.push(Array.from({length:n},(_,i)=>i),Array.from({length:n},(_,i)=>vs.length-1-i));
 return new C.ConvexPolyhedron({vertices:vs,faces})
}
function strength(p){return p.art?.lock?Infinity:p.art?.strength||1}
function withstand(p,power){
 if(p.art?.traits&&!p.art.traits.break)return true;const max=strength(p);
 if(max===1)return false;
 if(!Number.isFinite(max))return true;
 p.wear=(p.wear||0)+power;
 if(p.wear<max)return true;
 p.wear=0;return false
}
function breakable(p){if(p.art?.traits)return p.art.traits.break;return isSoap(p.k)||jelly(p)||p.k===27||p.k===3||p.k===18}
function powerContact(p){
 if(!hand.enabled||!breakable(p)||p.gone||strength(p)===Infinity||clock<(p.nextStrike||0)||clock<(p.hitAfter||0))return;
 const hammer=mode===21&&hand.setting,mix=mode===3&&spinning;
 if(!hammer&&!mix)return;
 const point=local21(hand,p.x,p.y,p.z),X=point.x,Y=point.y,z=point.z;
 let nearest=Infinity,nx,ny;
 // Swept volume of each rotating wire, in tool coordinates. The handle never cuts.
 const r=p.r,rel=(p.rot||0)-hand.a;
 for(let side of hammer?[0]:[-1,1]){
  const cx=hammer?0:side*.402-.06,cy=hammer?.057:clamp(Y,.16,.99);
  const a=cx-X,b=cy-Y,d=Math.hypot(a,b,z)||.001;
  let radius=r;
  if(isSoap(p.k)&&!p.outline){
   let size=soapSizes[p.k],lx=a*cos(rel)+b*sin(rel),ly=b*cos(rel)-a*sin(rel);
   radius=r*d/(Math.hypot(lx/size.x,ly/size.y,z/size.z)||.001)
  }else if(jelly(p))radius=r*.87;
  const gap=d-radius-(hammer?.169:.38-.21*Math.abs(cy-.57));
  if(gap<nearest){nearest=gap;const q=world21(hand,cx,cy,0);nx=q.x-p.x;ny=q.y-p.y}
 }
 if(nearest>.061)return;
 p.nextStrike=clock+(hammer?.083:.146);
 const hit=hammer?32:p.k===13?3:1;
 if(hammer){textureSound('snap',.27);tone(119,.045,48,.032)}
 if(withstand(p,hit))return;if(p.art?.traits&&!isSoap(p.k)&&!jelly(p)&&p.k!==27){breakCustom22(p);return}
 if(jelly(p)||p.k===27){crushGel(p,nx,ny,p.k===27,true);return}
 if(isSoap(p.k)){
  if(hammer)fracture(p,nx,ny,1.26,true);
  else{
   const before=p.r;p.r*=.968;p.recut=true;
   const chip=Math.cbrt((before**3-p.r**3)/3);
   for(let i=0;i<3&&parts.length<470;i++){
    const q=particle(4,p.x+nx*.65,p.y+ny*.65,p.z,p.c);q.r=chip;
    q.u=1.6*cos(i*2.1);q.w=1.6*sin(i*2.1);q.v=.9;parts.push(q)
   }
   textureSound('scrape',.27)
  }
  return
 }
 if(p.k===3){
  crushed=true;p.gone=true;
  for(let j=0;j<7&&parts.length<465;j++)parts.push(particle(2,p.x+.11*cos(j),p.y+.03*j,p.z+.11*sin(j),p.c))
 }else if(p.k===18&&hammer){p.cold=Math.max(0,(p.cold??1)-.25);spillIce(p)}
}
function jackModel(){
 const g=group();tools.push(g);g.visible=false;
 names.push('Отбойник');toolNotes.push('Включи удар и прижми наконечник к прочному предмету. Один удар снимает 32 единицы прочности.');
 studioTools.push(['Отбойник',toolNotes.at(-1),['Включить удар','Выключить']]);
 const bit=group(g);bit.name='bit';
 cyl(bit,0,.379,0,.081,.67,brass);cyl(bit,0,.09,0,.086,.18,steelFinish,.028);
 lathe(g,[[.09,.52],[.17,.54],[.176,.74],[.21,.82],[.216,1.25],[.28,1.43],[.29,1.88],[.19,2.1]],studioInk);
 for(let i=0;i<5;i++)ring(g,.81+i*.103,.213,.019,steelFinish);
 rounded(g,0,1.82,0,.69,1.06,.59,.146,warm);
 rounded(g,0,2.22,0,.75,.22,.61,.087,rubber);
 for(let i=-1;i<=1;i++)rounded(g,0,1.72+i*.102,.295,.401,.052,.025,.009,studioInk);
 for(let side of [-1,1]){
  rod(g,[[side*.18,2.16,0],[side*.48,2.4,0],[side*.52,2.7,0],[side*.15,2.74,0]],.071,warm);
  cyl(g,side*.524,2.538,0,.096,.313,studioInk)
 }
 cyl(g,0,2.51,0,.116,.48,rubber);rounded(g,0,2.757,0,.58,.13,.25,.053,warm);
 wheel(g,0,2.01,.285,.085,.061,studioInk);wheel(g,0,2.01,.326,.049,.043,enamel)
}
jackModel()

let volume=.79,gel=0,foam=0,level=1.08,slopeX=0,slopeZ=0,vx=0,vz=0,vortex=0,rotation=0;
const dye=new T.Color('#26b6e6'),swirl=new T.Color('#84ffff');
let contrast=.19,energy=0,impactX=0,impactZ=0,phase=0,stir=0;
function radius(y){if(locationId===5)return panRadius(y);if(locationId===4)return bathRadius(y);if(locationId===1)return 2.73+.16*clamp((y-base)*4,0,1)+.14*clamp((y-base)/1.9,0,1);let t=clamp((y-base)/1.9,0,1);return 1.53+1.53*t-.72*t*t}
// Local free-surface samples for floating bodies. No independent water mesh.
const wetSurface=new Float32Array(24*24);
let current=0;
function height(x,z){
 let i=Math.floor(x*(locationId===4?1.8:3)+12),j=Math.floor(z*3+12);
 if(i<1||j<1||i>=23||j>=23)return base;
 let h=0,n=0;
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
 let v=wetSurface[i+a+24*(j+b)];if(v){h+=v;n++}
 }
 return n?Math.min(lip,h/n):base
}
function starGeo(){
 let s=new T.Shape(),p=[];
 for(let i=0;i<10;i++){let a=pi*.5+i*pi/5,r=i%2?.56:1.04;p.push(new T.Vector2(cos(a)*r,sin(a)*r))}
 for(let i=0;i<10;i++){let a=p[i],b=a.clone().lerp(p[(i+9)%10],.24),c=a.clone().lerp(p[(i+1)%10],.24);
 if(!i)s.moveTo(b.x,b.y);else s.lineTo(b.x,b.y);s.quadraticCurveTo(a.x,a.y,c.x,c.y)}
 s.closePath();let g=new T.ExtrudeGeometry(s,{depth:.13,bevelSegments:3,steps:1,bevelSize:.038,bevelThickness:.063,curveSegments:4});g.center();return g
}
function castBar(){
 // Rounded corners and a shallow thumb recess in the top of the soap.
 let g=new T.BoxGeometry(2.8,1.08,1.82,22,10,16),a=g.attributes.position,n=g.attributes.normal;
 let size=new T.Vector3(1.09,.23,.60),neg=size.clone().negate();
 for(let i=0;i<a.count;i++){
 let v=new T.Vector3().fromBufferAttribute(a,i),u=v.clone().clamp(neg,size),normal=v.clone().sub(u).normalize();
 v.copy(u).addScaledVector(normal,.31);
 let t=(v.x/.78)**2+(v.z/.44)**2;
 if(v.y>.5&&t<1){
 v.y-=.088*(1-t)**2;normal.x-=.352*v.x*(1-t)/.6084;normal.z-=.352*v.z*(1-t)/.1936;normal.normalize()
 }
 a.setXYZ(i,v.x,v.y,v.z);n.setXYZ(i,normal.x,normal.y,normal.z)
 }
 return g
}
function crystal(){
 let g=new T.LatheGeometry([[.001,-1],[.71,-.63],[.755,.51],[.22,1.08],[.001,1.12]].map(v=>new T.Vector2(...v)),6).toNonIndexed();
 g.computeVertexNormals();return g
}
let shapes=[new T.SphereGeometry(1,18,12),new T.BoxGeometry(1.7,1.7,1.7),crystal(),asParticle('Alchemy_Shaving_03_CurlTall',3.3),castBar(),starGeo()];
let jellyGeo=new T.BoxGeometry(1.7,1.7,1.7,12,12,12),verts=jellyGeo.attributes.position;
for(let i=0;i<verts.count;i++){
 let v=new T.Vector3().fromBufferAttribute(verts,i),center=v.clone().clampScalar(-.5,.5);
 v.sub(center).setLength(.35).add(center);let f=(1-.096*v.y)*(1+.036*cos(Math.atan2(v.z,v.x)*12));verts.setXYZ(i,v.x*f,v.y,v.z*f)
}
jellyGeo.computeVertexNormals();shapes.push(jellyGeo,asParticle('Alchemy2_BathBomb_HalfHalf',1.98),asParticle('Alchemy_Soap_OvalSoft',2.65),asParticle('Alchemy_Soap_GlycerinBlock',2.5),asParticle('Alchemy_Soap_RoundDisc',2.42));
shapes.push(new T.SphereGeometry(1,14,10));
let blob=new T.SphereGeometry(1,32,20),attr=blob.attributes.position;
for(let i=0;i<attr.count;i++){
 let x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i),w=1+.09*sin(5*x+2*z)*cos(y*4)+.083*sin(6*z+4*y);
 attr.setXYZ(i,x*w*(1-y*.26),y*.86,z*w*(1-y*.26))
}
blob.computeVertexNormals();shapes.push(blob);
shapes.push(new T.SphereGeometry(1,36,26));
shapes.push(new T.IcosahedronGeometry(1,0),new T.SphereGeometry(1,10,7),new T.OctahedronGeometry(1),new T.CylinderGeometry(.76,.97,1.65,7));
shapes.push(sweetCrystal(false),sweetCrystal(true),petalGeo());
let batches=shapes.map(g=>{let m=new T.InstancedMesh(g,paint(white),640);scene.add(m);m.count=0;m.frustumCulled=false;return m});
// Soft soap, translucent gel and thin-film foam share instanced geometry.
for(let id of [4,8,9,10]){let m=batches[id].material;m.shininess=19;m.specular.setHex(0x474648)}
Object.assign(batches[6].material,{transparent:true,opacity:.81,shininess:104});batches[6].renderOrder=3;
batches[11].setColorAt(0,new T.Color(0xffffff));batches[11].material=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`
 varying vec3 N,C;
 void main(){N=normalMatrix*mat3(instanceMatrix)*normal;C=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}
`,fragmentShader:`
 varying vec3 N,C;
 void main(){
 vec3 n=normalize(N);float rim=pow(1.-abs(n.z),1.4);
 float shine=pow(max(0.,dot(n,normalize(vec3(-.4,.51,.73)))),49.);
 vec3 film=.56+.4*cos(11.*n.z+2.*n.y+vec3(0.,1.7,3.8));
 vec3 col=mix(C,film,.76)+shine+.17*rim;
 gl_FragColor=vec4(col,clamp(.105+rim*1.39+shine+n.y*.082,.075,1.));
 #include <colorspace_fragment>
 }
`});batches[11].renderOrder=5;
batches[6].material=new T.MeshPhongMaterial({color:0xffffff,specular:0xf4ffff,shininess:71,transparent:true,opacity:.81});batches[6].renderOrder=3;
batches[2].material=new T.MeshPhongMaterial({color:0xffffff,shininess:75,specular:0xbab9ec,flatShading:true});
batches[12].material=new T.MeshPhongMaterial({color:0xffffff,specular:0xeeeeff,shininess:91,transparent:true,opacity:.74});batches[12].renderOrder=3;
for(let i of [18,19]){Object.assign(batches[i].material,{transparent:true,opacity:i===18?.74:.84,flatShading:true,shininess:63,depthWrite:false});batches[i].material.specular.setHex(0xf4fcff);batches[i].renderOrder=4}
Object.assign(batches[20].material,{side:T.DoubleSide,vertexColors:true,shininess:14});batches[20].renderOrder=4;
for(let id of [6,12,18,19])batches[id].renderOrder=2;
// Small reusable material maps. A shared lookup keeps the cost independent of item count.
function surfaceMap(kind){
 const map=canvasTex(256,256,(c,w,h)=>{
 let state=334;function rng(){state=state*16807%2147483647;return state/2147483647}
 c.fillStyle='#f8fbff';c.fillRect(0,0,w,h);
 if(kind==='gel'){
  for(let i=0;i<62;i++){let x=rng()*w,y=rng()*h,r=1+rng()**4*5;
   c.beginPath();c.arc(x,y,r,0,TAU);c.strokeStyle='#5e639449';c.lineWidth=1.6;c.stroke();c.fillStyle='#8aa6be42';c.fill();
   c.beginPath();c.arc(x-r*.28,y-r*.41,r*.38,0,TAU);c.fillStyle='#fff';c.fill()
  }
 }else{
  for(let i=0;i<4200;i++){c.fillStyle=rng()>.57?'#38466918':'#fff9';c.fillRect(rng()*w,rng()*h,rng()*2,rng()*1.7)}
  for(let i=0;i<6;i++){let y=rng()*h;c.beginPath();c.moveTo(0,y);c.bezierCurveTo(64,y-65,192,y+65,w,y);c.strokeStyle='#49768f12';c.lineWidth=13*rng();c.stroke()}
 }
 });
 map.wrapS=map.wrapT=T.RepeatWrapping;return map
}
const soapMap=surfaceMap('silk'),gelMap=surfaceMap('gel');
for(let id of [4,8,9,10,7,6,12,13,5]){
 let mat=batches[id].material,g=shapes[id],a=g.attributes.position;
 let uv=new T.BufferAttribute(new Float32Array(a.count*2),2);
 for(let i=0;i<a.count;i++)uv.setXY(i,.5+a.getX(i)*.35+a.getZ(i)*.12,.5+a.getZ(i)*.28+a.getY(i)*.4);
 g.setAttribute('uv',uv);mat.map=id===6||id===12||id===13?gelMap:soapMap;
 mat.bumpMap=mat.map;mat.bumpScale=mat.map===gelMap?.016:.007;
 if(id===9){mat.transparent=true;mat.opacity=.86;mat.shininess=81;mat.specular.setHex(0x909cac)}
 if(mat.map===gelMap){mat.transparent=true;mat.opacity=.84;mat.shininess=48;mat.specular.setHex(0xa6c0cd);mat.renderOrder=3}
}
batches[0].material=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.27,clearcoat:.6,iridescence:.74,iridescenceIOR:1.39});
batches[5].material.specular.setHex(0xabb7c1);batches[5].material.shininess=32;


const isSoap=k=>k===5||k>=15&&k<=17;
const soapSizes={};
for(let [k,i] of [[5,4],[15,8],[16,9],[17,10]]){
 let g=shapes[i];g.computeBoundingBox();let size=g.boundingBox.getSize(new T.Vector3()).multiplyScalar(.49);soapSizes[k]=size
}
function froth(x,y,z,c,n){
 for(let i=0;i<n&&parts.length<426;i++){
 let a=i*2.39+rand(),r=.035+rand()*.32,p=particle(7,x+cos(a)*r,y+.02,z+sin(a)*r,c);
 p.r=.032+rand()**2*.116;p.c.lerp(new T.Color('#fcffff'),.64);p.expire=clock+2+rand()*5;p.in=overSink(p.x,p.z);parts.push(p)
 }
}
// Side-view convex sections. A fracture clips one piece from the contact side.
// Both the renderer and Cannon receive the same cut edges.
const shards=new Map();
const jelly=p=>p.k===12||p.k===13;
function sectionOf(p){
 if(p.outline)return p.outline.map(([x,y])=>[x*p.r,y*p.r]);
 let size=soapSizes[p.k],rx=p.r*(size?.x||.91),ry=p.r*(size?.y||.86);
 return Array.from({length:12},(_,i)=>{
 let a=TAU*i/12,c=cos(a),s=sin(a),f=p.k===13?.78:.41;
 return [rx*Math.sign(c)*Math.abs(c)**f,ry*Math.sign(s)*Math.abs(s)**f]})
}
function clipSection(poly,x,y,d){
 let out=[];
 for(let i=0;i<poly.length;i++){
 let a=poly[i],b=poly[(i+1)%poly.length],u=a[0]*x+a[1]*y-d,v=b[0]*x+b[1]*y-d;
 if(u<=0)out.push(a);
 if((u<0&&v>0)||(u>0&&v<0))out.push([mix(a[0],b[0],u/(u-v)),mix(a[1],b[1],u/(u-v))])
 }
 return out
}
function areaOf(poly){
 let area=0;for(let i=0;i<poly.length;i++){let a=poly[i],b=poly[(i+1)%poly.length];area+=a[0]*b[1]-a[1]*b[0]}
 return Math.abs(area)*.5
}
function releaseShard(p){
 let m=shards.get(p);if(!m)return;
 scene.remove(m);m.geometry.dispose();freePaint(m.material);shards.delete(p)
}
// Intersect the actual surface triangles in their original UV frame. Store only planes in saves.
function cutSurface(p){
 const source=shapes[({5:4,15:8,16:9,17:10,12:6,13:12})[p.k]];
 let {position:P,normal:N,uv:U}=source.attributes,idx=source.index?.array;
 let vertices=Array.from({length:P.count},(_,i)=>[P.getX(i),P.getY(i),P.getZ(i),N.getX(i),N.getY(i),N.getZ(i),U.getX(i),U.getY(i)]);
 let tris=idx?Array.from(idx,i=>vertices[i]):vertices;
 for(let [x,y,d] of p.cuts){
  let next=[],rim=[];
  for(let i=0;i<tris.length;i+=3){
   let poly=[],hits=[];
   for(let j=0;j<3;j++){
    let a=tris[i+j],b=tris[i+(j+1)%3],u=x*a[0]+y*a[1]-d,v=x*b[0]+y*b[1]-d;
    if(u<=0)poly.push(a);
    if((u<=0)!==(v<=0)){
     let e=a.map((val,k)=>mix(val,b[k],u/(u-v)));poly.push(e);
     hits.push([e[0],e[1],e[2],x,y,0,.5+(-y*e[0]+x*e[1])*.34,.5+e[2]*.42])
    }
   }
   for(let k=2;k<poly.length;k++)next.push(poly[0],poly[k-1],poly[k]);
   if(hits.length===2)rim.push(...hits)
  }
  if(rim.length){
   let c=Array(8).fill(0);for(let a of rim)for(let k=0;k<8;k++)c[k]+=a[k]/rim.length;
   for(let i=0;i<rim.length;i+=2){
    let a=rim[i],b=rim[i+1],det=(a[6]-c[6])*(b[7]-c[7])-(a[7]-c[7])*(b[6]-c[6]);
    if(Math.abs(det)>1e-10)next.push(c,det>0?a:b,det>0?b:a)
   }
  }
  tris=next
 }
 let g=new T.BufferGeometry(),pos=[],norm=[],uv=[],[s,x,y]=p.frame;
 for(let v of tris){pos.push(v[0]*s+x,v[1]*s+y,v[2]*s);norm.push(v[3],v[4],v[5]);uv.push(v[6],v[7])}
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return g
}
function keepSurface(p,source,planes){
 let [s,x,y]=source.frame||[1,0,0],r=source.r;
 p.cuts=[...(source.cuts||[]),...planes.map(([a,b,d])=>[a,b,(d/r-a*x-b*y)/s])];
 p.frame=[s*r,x*r,y*r]
}

function shapePiece(p,poly,depth,rot){
 let cx=0,cy=0;
 for(let a of poly){cx+=a[0]/poly.length;cy+=a[1]/poly.length}
 let x=cx*cos(rot)-cy*sin(rot),y=cx*sin(rot)+cy*cos(rot);
 p.x+=x;p.y+=y;
 if(held?.item===p){held.ox-=x;held.oy-=y;p.tx+=x;p.ty+=y}
 p.r=Math.cbrt(areaOf(poly)*depth*.66);
 if(p.frame){let [s,u,v]=p.frame;p.frame=[s/p.r,(u-cx)/p.r,(v-cy)/p.r]}
 p.thick=depth/p.r;p.outline=poly.map(([a,b])=>[(a-cx)/p.r,(b-cy)/p.r]);
 p.rot=rot;p.recut=true;p.hitAfter=clock+.28;p.impact=0;p.stress=0;
 releaseShard(p)
}
function chipShape(p){
 let vs=[],fs=[],n=p.outline.length,depth=p.thick*p.r;
 for(let sign of [-1,1])for(let [x,y] of p.outline)vs.push(V(x*p.r,y*p.r,sign*depth));
 fs.push(Array.from({length:n},(_,i)=>n-1-i),Array.from({length:n},(_,i)=>n+i));
 for(let i=0;i<n;i++){let j=(i+1)%n;fs.push([i,j,j+n,i+n])}
 return new C.ConvexPolyhedron({vertices:vs,faces:fs})
}
function drawPiece(p){
 let m=shards.get(p);
 if(!m){
 let geo;
 if(p.cuts)geo=cutSurface(p);
 else{let shape=new T.Shape(p.outline.map(([x,y])=>new T.Vector2(x,y)));
 geo=new T.ExtrudeGeometry(shape,{depth:p.thick*2,steps:1,bevelSize:.023,bevelThickness:.026,bevelSegments:2});geo.translate(0,0,-p.thick)}
 let mat=batches[({5:4,15:8,16:9,17:10,12:6,13:12})[p.k]].material.clone();mat.color.copy(p.c);

 m=mesh(scene,geo,mat);if(p.art)paintMaterial(m,p.art);shards.set(p,m)
 }
 m.position.set(p.x,p.y,p.z);m.quaternion.copy(pose21(p));
 let h=jelly(p)?clamp(1-p.squash,.4,1.12):1;
 m.scale.set(p.r/Math.sqrt(h),p.r*h,p.r/Math.sqrt(h));m.material.shininess=28+65*(p.film||0)
}
function soapDust(p){
 if(p.gone)return;
 p.gone=true;
 if(held?.item===p){held=null;fingers.clear();resetTransfer()}
 let n=clamp(Math.ceil((p.r/.045)**3),3,18);
 for(let i=0;i<n&&parts.length<510;i++){
  let a=i*2.4,q=particle(2,p.x+.06*cos(a),p.y+.019*i,p.z+.078*sin(a),p.c);
  q.r=p.r/Math.cbrt(n);q.additive=29;q.u=.25*cos(a);q.w=.25*sin(a);
  parts.push(q)
 }
 textureSound('scrape',.47);wake()
}


function fracture(p,nx=.75,ny=.65,force=1,paid=false){
 if(p.gone||clock<(p.hitAfter||0)||!paid&&withstand(p,Math.max(1,force)))return false;
 if(p.r<=.144||p.cuts?.length>=6){soapDust(p);return true}
 if(parts.length>=475)return false;
 let a=p.rot||0,angle=Math.atan2(ny,nx)-a+(rand()-.5)*.8,x=cos(angle),y=sin(angle),poly=sectionOf(p);
 let vals=poly.map(v=>v[0]*x+v[1]*y),lo=Math.min(...vals),hi=Math.max(...vals),d=hi-(hi-lo)*(.21+rand()*.125);
 let rem=clipSection(poly,x,y,d-.003),piece=clipSection(poly,-x,-y,-d-.003);
 if(areaOf(piece)<.0017||areaOf(rem)<.009){soapDust(p);return true}
 let depth=(p.thick||soapSizes[p.k]?.z||.78)*p.r;
 let chunks=[piece],splitPlanes=[];
 if(areaOf(piece)>.016&&force>.94){
 let q=piece.reduce((v,t)=>v+(t[1]*x-t[0]*y)/piece.length,0);
 let one=clipSection(piece,-y,x,q-.004),two=clipSection(piece,y,-x,-q-.004);
 if(areaOf(one)>.002&&areaOf(two)>.002){chunks=[one,two];splitPlanes=[[-y,x,q-.004],[y,-x,-q-.004]]}
 }
 for(let poly of chunks){
 let f=particle(p.k,p.x,p.y,p.z,p.c);if(p.art)f.art={...p.art};keepSurface(f,p,[[-x,-y,-d-.003],...(splitPlanes.length?[splitPlanes[chunks.indexOf(poly)]]:[])]);shapePiece(f,poly,depth,a);f.chip=true;f.film=p.film||0;
 f.u=clamp(p.u*.27+cos(angle+a)*.14,-1,1);f.v=clamp(p.v*.16,-.6,.24);f.w=clamp(p.w*.17+(rand()-.5)*.22,-.6,.6);
 if(f.r<.095)soapDust(f);else parts.push(f)
 }
 keepSurface(p,p,[[x,y,d-.003]]);shapePiece(p,rem,depth,a);if(p.r<.095)soapDust(p);
 textureSound('snap',.9);tone(226,.067,132,.023);wake();return true
}
function crushGel(p,x,y,burst=false,paid=false){
 if(p.gone||!burst&&clock<(p.hitAfter||0)||!paid&&withstand(p,burst?3:1))return;
 let a=p.rot||0,t=Math.atan2(y,x)-a,nx=cos(t),ny=sin(t),poly=sectionOf(p);
 const heights=poly.map(v=>v[0]*nx+v[1]*ny),hi=Math.max(...heights),lo=Math.min(...heights);
 let cut=hi-(hi-lo)*(p.k===13?.35:.23);
 const rem=clipSection(poly,nx,ny,cut),piece=clipSection(poly,-nx,-ny,-cut);
 let depth=(p.thick||.74)*p.r,whole=burst||p.k===27||areaOf(rem)<.018||p.r<.149||p.cuts?.length>=6;
 const lost=whole?poly:piece;
 let amount=p.k===27?(p.juice||.088):Math.max(.001,areaOf(lost)*depth*.69);
 let n=Math.max(1,Math.min(360,Math.ceil(amount/unit))),c=cos(a),s=sin(a);
 for(let i=0;i<n;i++){
  let [u,v]=lost[i%lost.length],X=p.x+u*c-v*s,Y=p.y+u*s+v*c;
  let q=addBead(X,Math.max((overSink(X,p.z)?base:lip)+.055,Y),p.z+depth*1.6*((i+.5)/n-.5),p.c,
    p.k===27?{...properties(0),visc:.15}:{...properties(8),visc:p.k===13?.67:1.04,stick:.68},amount/n);
  q.u=clamp(p.u*.15,-.6,.6)+cos(i*2.4)*.26;q.w=sin(i*2.4)*.32
 }
 tone(p.k===27?810:485,.124,102,.065);textureSound('splash',.44);
 if(whole){p.gone=true;if(held?.item===p){held=null;fingers.clear();resetTransfer()}}
 else{keepSurface(p,p,[[nx,ny,cut]]);shapePiece(p,rem,depth,a);p.squash*=.23;p.bounce=0}
 wake()
}

function pressure(p,dt,impact){
 if(p.gone)return;
 let pressDepth=0,soft=jelly(p),limit=soft?(p.k===13?3.7:11.2):8.3;
 let x=p.hx??.57,y=p.hy??-.9,load=0,heldNow=held?.item===p;
 if(heldNow&&p.contact){
 let dx=p.tx-p.x,dy=p.ty-p.y;
 load=clamp((dx*x+dy*y-.065)*3.2,0,1.5);
 if(Math.hypot(dx,dy)>.08){x=dx;y=dy}
 }
 if(hand.enabled&&(held?.item===hand||hand.slider)&&(mode===0||mode===4||mode===8)){
 let dx=hand.x-p.x;
 if(Math.abs(dx)<p.r+(mode===4?.73:.38)&&Math.abs(hand.z-p.z)<p.r+.42&&hand.y>p.y-.18&&hand.y<p.y+p.r+.21&&hand.ty<p.y+p.r){
 pressDepth=p.y+p.r-hand.ty;x=dx;y=.6;load=Math.max(load,clamp((p.y+p.r-hand.ty)*3.3,0,1.5))
 }
 }
 p.stress=Math.max(0,(p.stress||0)+dt*(load>.07?load:-2.7));
 if(soft){
 if(clock>=(p.testAfter||0)&&(impact>limit*1.72||pressDepth>p.r*(p.k===13?.93:1.41)&&p.contact||heldNow&&p.contact&&Math.hypot(p.tx-p.x,p.ty-p.y)>p.r*2.52&&load>1.3)){p.testAfter=clock+.12;p.stress=0;crushGel(p,x,y,true);return}
 let compression=clamp(load*.48,0,.76);
 if(impact>1.3)p.bounce=Math.min(.18,impact*.026);
 p.bounce=(p.bounce+(compression-p.squash)*.2)*.75;
 p.squash=clamp(p.squash+p.bounce,-.19,.79)
 }
 if(p.k===27){if(impact>5.9||p.stress>.078){crushGel(p,x,y);p.stress=0}return}
 let delay=soft?(p.k===13?.09:.31):.18;
 if(clock>=(p.hitAfter||0)&&(impact>limit||p.stress>delay)){
 p.stress=0;if(soft)crushGel(p,x,y);
 else fracture(p,x,y,impact/limit+load)
 }
}
function spillIce(p){
 let a=rand()*TAU;addBead(p.x+.31*cos(a),p.y,p.z+.31*sin(a),aqua,properties(0),.004)
}
// Coarse x index for material contact, rebuilt once after the liquid pass.
const wetBins=Array.from({length:48},()=>[]);
function indexWater(){
 for(const bin of wetBins)bin.length=0;
 for(const p of beads)if(!p.trail&&!p.downPipe&&p.props.water>=.018)wetBins[clamp(Math.floor(p.x*2)+24,0,47)].push(p)
}
function soapFilm(p,dt){
 if(p.art?.lock)return;
 const tr=p.art?.traits;let soap=tr?tr.foam:isSoap(p.k),h=height(p.x,p.z),near=p.in&&p.y<h+p.r+.09;
 let film=p.moist;p.moist=null;
 let touch=[],total=0,speed=0;
 if(tr||film||near||p.y<lip+p.r+.25||jars.length){
 let range=p.r*(soap?1.32:1)+(p.additive>=42&&p.in?.32:.226);
 const end=clamp(Math.floor((p.x+range)*2)+24,0,47);
 for(let idx=clamp(Math.floor((p.x-range)*2)+24,0,47);idx<=end;idx++)for(let b of wetBins[idx]){
 if(Math.abs(b.x-p.x)>range)continue;
 let x=b.x-p.x,y=b.y-p.y,z=b.z-p.z;
 if(x*x+y*y+z*z>range*range)continue;
 if(b.jar){if(!insideOpen(p,b.jar))continue;if(b.jar.asleep)unbake(b.jar)}
 touch.push(b);total+=b.props.water;
 speed+=Math.abs(p.u-b.u)+Math.abs(p.v-b.v)+Math.abs(p.w-b.w)
 }
 }
 let count=touch.length;
 if(count){
 if(p.additive===71){wetPetal(p,touch,dt);return}
 let agitation=clamp(speed/count*.24,0,2.4),wet=Math.min(1,total/(soap?4:1));
 let rate=tr?(tr.sol?tr.speed*.0014:0):p.additive===84?.073:p.additive>=76?.086:p.additive>=42?pantry[p.additive-42][4]:p.additive===29?.182:soap?.0036*clamp(.36/p.r,1,5):p.k===2?.058:.061;
 let dr=dt*rate*wet/strength(p)*(1+agitation*2.7);
 let orig=p.r;p.r=Math.max(.001,p.r-dr);
 if(p.r<(p.additive===84?.005:p.additive===29?.006:p.k===2?.013:.037))p.r=0;
 let mass=(orig**3-p.r**3)*1.8;
 if(tr&&!tr.foam){for(const q of touch)q.c.lerp(p.c,Math.min(.3,mass*85))}else if(!tr&&p.additive&&p.additive!==29){
 for(let q of touch){
 let f=Math.min(.18,mass*24);
 if(p.additive===84){q.c.lerp(p.c,Math.min(.33,mass*3200));q.props.food=(q.props.food||0)|(1<<29)}else if(p.additive>=76)dissolvePigment(p,q,mass);else if(p.additive>=42)dissolveFood(p,q,mass);
 if(p.additive===30)q.props.heat=Math.max(-48,q.props.heat-mass*46000);
 if(p.additive===31){q.props.heat=Math.min(84,q.props.heat+mass*53000);q.c.lerp(p.c,f*2)}
 if(p.additive===24)q.c.lerp(p.c,f*2);
 if(p.additive===25){q.props.visc=Math.min(.98,q.props.visc+f);q.props.stick=Math.min(.6,q.props.stick+f*.42)}
 if(p.additive===26)q.props.froth=Math.min(1,q.props.froth+f*2)
 }
 }else if(tr?.foam||p.k!==2||p.additive===29){
 for(let q of touch){
 let f=clamp(mass/(q.amount*count+mass),0,.22);
 q.c.lerp(p.c,f);q.props.water*=1-f;q.props.froth=clamp(q.props.froth+3*f+(tr?.foam?dt*.18:0),0,1);q.props.visc=clamp(q.props.visc+.25*f,0,1)
 }
 if(p.additive===29&&p.r===0)froth(p.x,p.y+.09,p.z,p.c,1);
 if(soap){
 p.film=Math.min(1,(p.film||0)+dt*(1.9+agitation));
 if((agitation>.21||tr?.foam&&wet>0)&&clock>=(p.suds||0)){
 froth(p.x,Math.max(p.y,near?h:lip)+.022,p.z,p.c,Math.ceil(1+agitation*2.3));p.suds=clock+.23/(1+agitation)
 }
 }
 }
 if(!p.r){p.gone=true;if(held?.item===p){held=null;fingers.clear();resetTransfer()}}
 wake(.23)
 }else if(p.film){
 p.film=Math.max(0,p.film-dt*.043);
 if(!p.in&&p.y<=lip+p.r*1.26&&p.film>.08&&Math.hypot(p.u,p.w)>.23&&clock>=(p.trail||0)&&beads.length<2000){
 let r=.028+detailScale()*.044;
 let q=addBead(p.x-p.u*.044,lip+r*.46,p.z-p.w*.044,aqua.clone().lerp(p.c,.25),{...properties(0),froth:.14},unit*(r/.228)**3);
 q.trail=true;p.trail=clock+.089;p.film*=.957
 }
 if(p.film)wake(.12)
 }
}
function materialStep(p,dt){
 if(p.art?.traits){if(!p.art.lock)traitStep22(p,dt,p.art.traits);return}
 if(p.art?.lock&&!jelly(p))return;
 if(isSoap(p.k)&&p.r<.088){soapDust(p);return}
 if(p.k===18){
 let rate=dt/strength(p)*(heatOn&&mode===10&&Math.hypot(hand.x-p.x,hand.y-p.y,hand.z-p.z)<1.4?.68:p.wet>.04?.046:.016);p.cold=(p.cold??1)-rate;
 p.r=(p.art?.size||1)*.314*Math.cbrt(Math.max(.001,p.cold));
 if((p.lastMelt??1)-p.cold>.085){p.lastMelt=p.cold;spillIce(p)}
 if(p.cold<=0){p.gone=true;if(held?.item===p){held=null;fingers.clear();resetTransfer()}}
 wake(.3);return
 }
 let impact=p.impact||0;p.impact=0;
 if(p.wet&&liquidProps.bounce>.05&&impact>1.3){let rec=bodies.get(p);if(rec)rec.b.velocity.y=clamp(impact*liquidProps.bounce,1,7)}
 if(p.k===6&&impact>2){let rec=bodies.get(p);if(rec)rec.b.velocity.y=Math.min(8,impact*.61)}
 if(isSoap(p.k)||jelly(p)||p.k===27)pressure(p,dt,p.safeUntil>clock?0:impact);
 if(!p.gone&&(isSoap(p.k)||p.k===4||p.k===2))soapFilm(p,dt)
}



const yard=['Корпус','Катамаран','Парус','Рубка','Мотор','Флаг','Поплавки','Груз','Якорь'];
types.push(...yard,'Проигрыватель');
colors.push('#147da6','#ed6c39','#ff7352','#f9c14b','#385273','#ed4f3c','#e58230','#b88349','#365369','#117b79');
// Name, color, radius, hint, dissolution rate, dye strength, batch, optional effects
const pantry=[
 ['Сахар','#fff8dd',.045,'Быстро тает в воде. Смесь становится гуще.',0.118,0.13,1],
 ['Корица','#ad562b',.058,'Медленно окрашивает воду в рыжий цвет.',0.046,0.77,17],
 ['Какао','#623128',.063,'Даёт густую коричневую взвесь.',0.069,0.93,14],
 ['Крахмал','#e8f4ff',.061,'Загущает смесь и усиливает сцепление.',0.061,0.36,15],
 ['Кофе','#412625',.082,'Окрашивает воду и придаёт ей тёмный оттенок.',0.079,0.95,15],
 ['Сухое молоко','#fff0bc',.07,'Осветляет смесь и помогает взбить пену.',0.095,0.8,14],
 ['Кокос','#fffdf3',.087,'Лёгкая стружка оставляет на воде масляный след.',0.028,0.42,17,{"float":1}],
 ['Мята','#3baf65',.091,'Зелёные хлопья медленно окрашивают смесь.',0.032,0.65,16,{"float":1}],
 ['Куркума','#ee9c19',.056,'Насыщенный жёлтый краситель.',0.066,1.52,14],
 ['Ягодная пудра','#d53d76',.061,'Окрашивает жидкость в малиновый цвет.',0.081,1.16,15],
 ["Матча","#80aa30",0.061,"Окрашивает воду в зелёный, хорошо пенится при взбивании.",0.088,1.56,14,{"froth":1.04}],
 ["Ваниль","#fff1d2",0.058,"Светлые крупинки смягчают цвет и делают пену плотнее.",0.104,0.64,15,{"froth":0.52,"visc":0.18}],
 ["Гибискус","#ac1548",0.091,"Лепестки плавают и постепенно отдают рубиновый цвет.",0.028,1.55,16,{"float":1}],
 ["Цедра","#ffac18",0.085,"Тонкая апельсиновая стружка оставляет масляные разводы.",0.034,0.9,17,{"oil":0.71,"float":1}],
 ["Овсянка","#dbc18e",0.093,"Лёгкие хлопья разбухают и сгущают воду.",0.038,0.55,15,{"visc":1.33,"float":1}],
 ["Банан","#ffdb62",0.079,"Сладкая крошка делает смесь тягучей.",0.079,0.8,17,{"visc":0.74,"stick":0.48}],
 ["Чиа","#372b40",0.059,"Мелкие семена постепенно превращают воду в гель.",0.022,0.51,15,{"visc":2.1,"stick":1.23}],
 ["Манго","#ff891d",0.077,"Яркая фруктовая крошка даёт липкий оранжевый сироп.",0.088,1.21,1,{"syrup":0.91,"stick":0.54}],
 ["Лаванда","#9873df",0.074,"Плавающие бутоны придают смеси лиловый оттенок.",0.031,0.86,15,{"float":1,"froth":0.31}],
 ["Черника","#4631a1",0.084,"Тёмные гранулы оставляют насыщенные синие разводы.",0.071,1.67,14,{"visc":0.32}],
 ["Мука","#fffae9",0.059,"Быстро замутняет воду и образует вязкую смесь.",0.093,0.78,14,{"visc":1.6,"stick":0.87}],
 ["Мак","#293445",0.052,"Тёмные зёрнышки долго остаются видимыми в смеси.",0.014,0.29,15,{"oil":0.54}],
 ["Имбирь","#eaa257",0.069,"Золотистый порошок окрашивает смесь в тёплый цвет.",0.062,0.85,14,{"visc":0.16}],
 ["Лимон","#ffed31",0.074,"Жёлтые кристаллы уменьшают липкость смеси.",0.13,1.1,2,{"stick":-1,"visc":-0.48}],
 ["Свёкла","#9e104a",0.062,"Сильный бордовый краситель. Начни с щепотки.",0.091,1.97,17,{}],
 ["Йогурт","#ffede7",0.071,"Сухие гранулы дают густую светлую пену.",0.082,0.77,14,{"froth":0.86,"visc":0.81}],
 ["Фисташка","#b0c954",0.079,"Зелёные кусочки придают воде лёгкий масляный блеск.",0.037,0.84,14,{"oil":0.74}],
 ["Шоколад","#582419",0.073,"Тонкая тёмная стружка медленно тает на поверхности.",0.042,1.03,1,{"visc":0.68,"float":1}],
 ["Рис","#faf9dd",0.079,"Светлые зёрна оседают и понемногу загущают воду.",0.024,0.41,15,{"visc":0.81}],
 ["Лепестки сакуры","#ffc3df",0.107,"Плавают и слегка подкрашивают воду. После 60 секунд в воде распадаются на розовую пудру. На суше время замирает.",0.025,1.21,16,{"float":1,"froth":0.72}]
];
for(let [n,color] of pantry){types.push(n);colors.push(color)}
// Four pouring media, four soluble pigments. Preserve the old pantry IDs.
const pigments=[
 ['Светогель','#56ffaf',{look:1,visc:.82,stick:1.55,water:.19},'Светится и тянется за пальцем. Собери из него световую дорожку.'],
 ['Комикс','#ff5e39',{look:2,visc:.49,water:.22},'Цветная краска с тёмным контуром. Капай на стол разными цветами.'],
 ['Голограмма','#ad8aff',{look:3,visc:.39,water:.13},'Переливы цвета движутся по поверхности жидкости.'],
 ['Витраж','#39cded',{look:4,visc:.91,stick:.63},'Густая краска с узором из цветных граней.'],
 ['Люминофор','#beff46',{look:1},'Кристаллы придают свечение той части воды, где растворились.',2,.083],
 ['Графит','#42465a',{look:2},'Рассыпь по воде для тёмной обводки.',14,.073],
 ['Перламутр','#dcbeff',{look:3},'Раствори в воде для радужных переливов.',16,.091],
 ['Мозаика','#ffa53b',{look:4},'Придаёт воде узор из светлых и тёмных граней.',1,.069]
];
for(const [name,col] of pigments){types.push(name);colors.push(col)}
// IDs 80–87 stay outside the legacy pantry bitmask.
const fresh=[
 ['Молоко','#fff7e2',{visc:.136,froth:.81,water:.88,food:32},'Жидкое молоко. Взбей с какао или кофе, чтобы получить густую пену.'],
 ['Сливки','#ffe7b0',{visc:.67,froth:1.28,water:.53,oil:.17,food:32},'Гуще молока. Попробуй вспениватель.'],
 ['Вишнёвый сок','#b22148',{visc:.088,water:.96,syrup:.19},'Смешай со сливками для вишнёвой пенки.'],
 ['Лаймонад','#bcf278',{visc:.035,water:.95,froth:.53},'Текучий лимонад. Взбей венчиком.'],
 ['Пудра сакуры','#ff83b1',null,'Растворяется сразу и окрашивает воду в розовый цвет.'],
 ['Кефир','#fffce9',{visc:.49,water:.75,froth:.62,food:32},'Вязкий и пенистый. Хорошо смешивается с соком.'],
 ['Карамель','#d87129',{visc:1.1,water:.21,syrup:1,stick:1.33},'Липкая струя тянется за ложкой.'],
 ['Чёрный чай','#9d451e',{visc:.041,water:.98},'Добавь немного молока, чтобы получить янтарный оттенок.']
];
for(const [name,col] of fresh){types.push(name);colors.push(col)}
const freshLiquid=k=>k>=80&&k<=87&&k!==84;
function sweetCrystal(sugar){
 const g=new T.DodecahedronGeometry(1,0),a=g.attributes.position;
 for(let i=0;i<a.count;i++){
  const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
  a.setXYZ(i,x*(.81+y*.15),y*(sugar?1.16:.79)+z*.11,z*(.73-x*.19)+x*.19)
 }
 g.computeVertexNormals();return g
}
function petalGeo(){
 let s=new T.Shape();s.moveTo(0,-1);s.bezierCurveTo(-.22,-.9,-1.03,.22,-.55,.8);s.quadraticCurveTo(-.2,1.18,0,.76);s.quadraticCurveTo(.36,1.16,.63,.64);s.bezierCurveTo(.93,.15,.47,-.74,0,-1);
 let g=new T.ShapeGeometry(s,6),a=g.attributes.position,cols=[];
 for(let i=0;i<a.count;i++){
  let x=a.getX(i),y=a.getY(i);a.setXYZ(i,x,.31*x*x+.14*y*y,y);
  cols.push(1,.46+.25*y,.64+.21*y)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.computeVertexNormals();return g
}
function scatterPink(p){
 p.gone=true;
 const n=Math.min(config.budget?2:4,Math.max(1,432-parts.length));
 for(let i=0;i<n&&parts.length<480;i++){
  const t=i*2.4+p.a,q=particle(2,p.x+.06*cos(t),p.y+.027,p.z+.06*sin(t),p.c);
  Object.assign(q,{additive:84,r:.031,u:.44*cos(t),w:.44*sin(t),v:.42+rand()*.32});parts.push(q)
 }
 wake(.38)
}
function wetPetal(p,touch,dt){
 p.wetAge=(p.wetAge||0)+dt;
 let q=touch[Math.floor((p.wetAge*12)%touch.length)];
 q.c.lerp(p.c,.019*dt);q.props.food=(q.props.food||0)|(1<<29);
 p.u=mix(p.u,q.u,.13);p.w=mix(p.w,q.w,.13);
 if(p.wetAge>=60-1e-6)scatterPink(p);
 wake(.25)
}

function dissolvePigment(p,q,mass){
 const i=p.additive-72;q.props.look=pigments[i][2].look;
 q.c.lerp(p.c,Math.min(.33,mass*185))
}
const lightTex=canvasTex(64,64,c=>{
 const gr=c.createRadialGradient(32,32,1,32,32,32);
 gr.addColorStop(0,'#ffffff95');gr.addColorStop(.38,'#ffffff42');gr.addColorStop(1,'#ffffff00');
 c.fillStyle=gr;c.fillRect(0,0,64,64)
});
const halos=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:lightTex,transparent:true,opacity:.39,blending:T.AdditiveBlending,depthWrite:false}),360);
halos.count=0;halos.frustumCulled=false;halos.renderOrder=5;scene.add(halos);
const glowPose=new T.Object3D(),glowInk=new T.Color();
function glowLayer(){
 halos.count=0;if(!config.sparks)return;let seq=0;
 function add(x,y,z,r,c){
  if(halos.count>=360)return;
  glowPose.position.set(x,y,z);glowPose.quaternion.copy(cam.quaternion);glowPose.scale.setScalar(r);
  glowPose.updateMatrix();halos.setMatrixAt(halos.count,glowPose.matrix);
  halos.setColorAt(halos.count++,glowInk.copy(c).lerp(glowWhite,.105))
 }
 for(const list of [parts,jars])for(const p of list)if(p.art){
  if(p.art.motion)wake(.12);
  if(p.art.glow)add(p.x,p.y,p.z,p.r*4.8,glowInk.set(p.art.one))
 }
 for(const p of parts)if(p.additive===76&&!p.gone)add(p.x,p.y,p.z,p.r*8,p.c);
 for(const j of jars)if(j.dish?.series!=null&&j.original?.look===1&&j.closed)add(j.x-sin(j.a)*(j.h+.22),j.y+cos(j.a)*(j.h+.22),j.z,.89,j.col);
 for(const p of beads){
  if(!p.props.look||p.downPipe)continue;
  if(p.props.look===3&&!p.jar&&config.detail)wake(.12);
  if(p.props.look===1&&(seq++%(config.detail?3:6)===0))add(p.x,p.y,p.z,Math.max(.39,p.r*(p.jar?5:7)),p.c)
 }
 if(halos.count)halos.instanceColor.needsUpdate=halos.instanceMatrix.needsUpdate=true
}
const glowWhite=new T.Color(0xffffff);

function dissolveFood(p,q,mass){
 const i=p.additive-42,t=clamp(mass*210,0,.27),v=q.props;
 v.food=(v.food||0)|(1<<i);
 q.c.lerp(p.c,t*pantry[i][5]);
 if(i>=10){
  const spec=pantry[i][7];
  if(spec.visc)v.visc=clamp(v.visc+t*spec.visc,0,1.32);
  if(spec.froth)v.froth=clamp(v.froth+t*spec.froth,0,1.37);
  if(spec.stick)v.stick=clamp(v.stick+t*spec.stick,0,1.62);
  if(spec.oil)v.oil=clamp(v.oil+t*spec.oil,0,1);
  if(spec.syrup)v.syrup=clamp(v.syrup+t*spec.syrup,0,1);
  return
 }
 if(i===0){v.syrup=Math.min(1,v.syrup+t);v.visc=Math.min(.91,v.visc+t*.54)}
 if(i===2||i===3){v.visc=Math.min(1.16,v.visc+t*(i===3?2.45:.61));v.stick=Math.min(.91,v.stick+t*(i===3?1.52:.28))}
 if(i===5||i===4)v.froth=Math.min(1.37,v.froth+t*(i===5?1.36:.31));
 if(i===6)v.oil=Math.min(.95,v.oil+t*.94);
 if(i===7&&!real)v.heat=Math.max(-17,v.heat-t*16)
}
const extraPotions=[
 ['Зефир','#ea8fb8','315416',{visc:.52,froth:1.32},'После открытия создаёт пену и пускает крупные пузыри.','M4 13Q1 8 8 7Q13 1 17 8Q24 9 20 15Q20 21 12 19Q3 22 4 13Z'],
 ['Комета','#ff8a36','814715',{visc:.23},'После выливания нагревается и раскручивает смесь.','M5 5L12 12M4 10L10 16A5 5 0 1 0 16 10L10 4'],
 ['Акварель','#41cbaa','113214',{water:.48},'Меняет оттенок и передаёт этот эффект соседним каплям.','M12 2Q3 12 5 17Q12 26 19 17Q21 12 12 2M8 16L11 19'],
 ['Спутник','#9070f8','914815',{visc:.13},'Раскручивает и поднимает капли после выливания.','M3 16Q12 20 21 8M7 12A5 5 0 1 0 17 12A5 5 0 1 0 7 12'],
 ['Сосулька','#6bcdff','614513',{water:.65,stick:.24},'Слипается и замерзает после выливания.','M5 4L12 21L19 4ZM5 4L12 9L19 4'],
 ['Карнавал','#fa4789','015415813',{water:.3},'Закручивает радужные полоски и выпускает пузыри.','M4 18L9 6L18 15ZM15 3L15 7M18 10L22 8M9 17L10 12']
];

const fleet=new Map(),hull=p=>p?.k===32||p?.k===33,fit=p=>p?.k>=34&&p.k<=40;
function buildKit(p){
 const g=new T.Group(),co=p.c||new T.Color(colors[p.k]),navy=0x203c54,cream=0xfff0cc,red=0xe9502d;
 function plank(x,y,z,w,h,d,m,r=.036){return rounded(g,x,y,z,w,h,d,r,m)}
 function patch(points,z,m){
  let s=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  return mesh(g,new T.ExtrudeGeometry(s,{depth:.026,bevelEnabled:false}),m,0,0,z)
 }
 if(p.k===41){
  plank(0,0,0,1.48,.93,.6,co,.14);
  plank(0,.485,0,1.18,.076,.51,cream);
  cyl(g,-.16,.551,0,.238,.042,navy);cyl(g,-.16,.58,0,.08,.019,red);
  wheel(g,-.296,0,.298,.36,.065,cream);wheel(g,-.296,0,.336,.316,.04,navy);
  wheel(g,-.296,0,.36,.197,.025,0x537283);wheel(g,-.296,0,.38,.119,.037,navy);
  for(let i=0;i<2;i++)wheel(g,.275+.255*i,.173,.317,.093,.092,i?red:cream);
  for(let i=0;i<4;i++)plank(.391,.004-.068*i,.301,.44,.037,.034,navy);
  g.userData.lamp=wheel(g,.51,-.323,.319,.048,.045,0xffaf49);return g
 }
 if(hull(p)){
  function shell(z,d){
   for(let [a,b,y,m] of [[-.19,.135,.01,co],[.135,.19,.075,cream],[-.215,-.16,-.02,navy]]){
    patch([[-.9-a*.44,a],[.76+a*1.6,a],[.76+b*1.6,b],[-.9-b*.44,b]],z-d/2,m).scale.z=d/.026
   }
  }
  if(p.k===32)shell(0,.858);else{shell(-.37,.267);shell(.37,.267)}
  plank(.03,.188,0,1.96,.084,.935,cream);
  for(let i=0;i<5;i++)plank(.03,.228,(i-2)*.164,1.81,.035,.15,0xc68a4d,.014);
  for(let i=-1;i<2;i++)wheel(g,i*.35,-.001,p.k===32?.431:.504,.067,.034,cream)
 }
 function mount(k){
  let o=group(g),sea=hull(p);
  switch(k){
   case 34:
    cyl(o,0,.06,0,.034,1.65,navy);
    for(let i of [1,-1]){
     let a=i>0?.89:-.589;
     let sail=new T.Shape();sail.moveTo(i*.049,-.487);sail.lineTo(a,-.485);sail.quadraticCurveTo(a*.24,.15,i*.049,i>0?.805:.59);sail.closePath();
     mesh(o,new T.ExtrudeGeometry(sail,{depth:.033,bevelEnabled:false}),i>0?red:cream);
    }
    if(sea)o.position.set(-.049,1.002,-.19);break;
   case 35:
    rounded(o,0,0,0,.69,.48,.536,.059,cream);rounded(o,0,.236,0,.802,.107,.63,.039,red);
    for(let i of [-1,1])rounded(o,i*.15,.028,.269,.216,.213,.027,.02,navy);
    if(sea)o.position.set(-.511,.472,.083);break;
   case 36:
    rounded(o,0,.106,0,.34,.335,.47,.074,navy);rounded(o,0,.159,0,.349,.075,.479,.03,red);
    cyl(o,0,-.116,0,.054,.308,navy);wheel(o,0,-.24,0,.114,.19,0xf3ab2c);
    if(sea)o.position.set(-1.019,.087,0);break;
   case 37:
    cyl(o,-.218,0,0,.024,1.03,navy);
    let flag=new T.Shape([new T.Vector2(-.21,.48),new T.Vector2(.351,.48),new T.Vector2(.174,.333),new T.Vector2(.351,.18),new T.Vector2(-.21,.18)]);
    mesh(o,new T.ExtrudeGeometry(flag,{depth:.031,bevelEnabled:false}),red);
    if(sea)o.position.set(-.66,.745,-.327);break;
   case 38:
    for(let i of [-1,1])rounded(o,0,0,i*(sea?.631:.17),sea?1.32:.76,.27,.249,.12,0xffa02e);
    rounded(o,0,.06,0,.079,.062,sea?1.38:.44,.02,navy);break;
   case 39:
    rounded(o,0,0,0,.524,.426,.47,.039,0xb06832);
    for(let i of [-1,1])rounded(o,i*.161,0,0,.059,.443,.486,.023,cream);
    if(sea)o.position.set(.523,.459,.164);break;
   case 40:
    cyl(o,0,0,0,.043,.487,navy);rod(o,[[-.24,-.05,0],[0,-.223,0],[.24,-.05,0]],.04,navy);
    let loop=ring(o,.245,.076,.032,navy);loop.rotation.x=0;
    if(sea)o.position.set(.836,.004,.538);break
  }
  if(!sea)o.scale.setScalar(k===34?.68:1)
 }
 if(fit(p))mount(p.k);else for(let k of p.modules||[])mount(k);
 return g
}
function showFleet(){
 for(let [p,g] of fleet)if(p.gone||!parts.includes(p)||g.userData.plan!==p.modules?.join()){
  scene.remove(g);g.traverse(m=>{if(m.geometry&&m.geometry!==sphere)m.geometry.dispose();m.material?.dispose()});fleet.delete(p)
 }
 for(let p of parts)if(p.k>=32&&!p.gone){
  let g=fleet.get(p);
  if(!g){g=buildKit(p);g.userData.plan=p.modules?.join();fleet.set(p,g);scene.add(g)}
  g.position.set(p.x,p.y,p.z);g.quaternion.copy(pose21(p));
  if(g.userData.lamp)g.userData.lamp.material.color.setHex(p.powered?0x85ff8c:0xffaf49)
 }
}
function connectPart(k,x,z,y,p){
 const boats=parts.filter(b=>hull(b)&&!b.gone&&!b.modules.includes(k));
 const dist=b=>x==null?(b===selected?0:1):Math.hypot(x-b.x,z-b.z,y==null?0:y-b.y);
 const b=boats.sort((a,b)=>dist(a)-dist(b))[0];if(!b||dist(b)>1.65)return false;
 b.modules.push(k);if(p)p.gone=true;b.recut=true;focusOn(b);tone(387,.17,784);return true
}
function placeKit(k,x,z=0,loose=false){
 if(!loose&&k>=34&&k<=40&&connectPart(k,x,z))return;
 let p=particle(k,x??(k===41?-5.74:0),lip+.92,z,custom?$('color').value:colors[k]);
 p.r=k===41?.47:hull(p)?.316:k===34?.51:.32;p.rot=p.a=0;
 if(hull(p)){p.modules=[];p.dir=1}
 placeObject(p);parts.push(p);focusOn(p);tone(305,.086,505);return p
}
function kitUI(){
 let b=selected,boat=hull(b),deck=b?.k===41;
 $('goKit').hidden=!(boat||deck);$('unKit').hidden=!boat||!b.modules.length;
 if(boat||deck)$('goKit').textContent=deck?(b.powered?'Звук · вкл':'Проигрыватель'):b.modules.includes(40)?'Поднять якорь':b.powered?'Стоп':'В путь'
}
$('unKit').onclick=()=>{
 let b=selected;if(!hull(b))return;
 let k=b.modules.pop();b.recut=true;if(k)placeKit(k,clamp(b.x+(b.x>0?-1.65:1.65),-6.7,6.7),b.z,true);focusOn(b)
};
$('goKit').onclick=()=>{
 let b=selected;if(b?.k===41)return soundPanel(b);
 if(!hull(b))return;
 if(b.modules.includes(40)){b.modules.splice(b.modules.indexOf(40),1);placeKit(40,b.x+1.23,b.z,true);focusOn(b)}
 else{b.powered=!b.powered;wake();kitUI();tone(292,.15,b.powered?550:153)}
};
function sail(p,b,v,dt,wet){
 let m=p.modules;
 b.angularVelocity.z+=(-sin(p.rot||0)*22-b.angularVelocity.z*4)*dt;
 if(m.includes(40)){v.x*=.8;v.z*=.8;return}
 if(!p.powered||wet<.08)return;
 let limit=locationId===4?3.53:locationId===1?1.71:1.08;
 if(p.x*p.dir>limit)p.dir*=-1;
 let speed=m.includes(36)?2.63:m.includes(34)?1.49:.54;
 v.x+=(p.dir*speed-v.x)*dt*3.4;b.wakeUp();wake(.3)
}


const parts=[],pools=[],drops=[],mat=new T.Object3D();
function particle(k,x,y,z,c=colors[k]){
 let r=[.1,.12,.066,.235,.097,.34,.19,.132,.11,.14,.208,.056,.43,.365,.36,.33,.33,.34,.31][k]*(.79+rand()*.36);
 if(k===27)r=.37;return {x,y,z,k,r,squash:0,bounce:0,c:new T.Color(c),u:0,v:0,w:0,a:rand()*TAU,in:overSink(x,z)}
}
function displayParts(){paintClock.value=clock;for(const [p] of painted)if(p.gone||p.outline||!parts.includes(p))clearPaint(p);showFleet();
 for(let [p] of shards)if(p.gone||!parts.includes(p))releaseShard(p);
 for(let m of batches){m.count=0;m.items=[]}
 for(let p of viewParts()){
 if(p.k>=32||p.gone)continue;
 if(p.outline){drawPiece(p);continue}
 let m=p.additive===71?batches[20]:p.additive===42?batches[19]:p.additive===84?batches[14]:p.k===2&&!p.additive?batches[18]:p.additive>=76?batches[pigments[p.additive-72][4]]:p.additive>=42?batches[pantry[p.additive-42][6]]:p.k===27?batches[13]:batches[[0,0,1,2,3,4,0,11,0,0,5,5,6,12,7,8,9,10,6][p.k]];
 if(m.count>=m.instanceMatrix.count)continue;if(!p.art)m.items.push(p);mat.position.set(p.x+(p.in?basin.x:0),p.y+(p.in?basin.y:0),p.z);mat.rotation.set(p.k===10||p.k===11?-.83:.12,p.k===10||p.k===11?0:p.a,p.k===10||p.k===11?p.a:.17);mat.scale.setScalar(p.r);
 if(p.k===12||p.k===13){let h=clamp(1-p.squash,.2,1.2);mat.scale.set(p.r/Math.sqrt(h),p.r*h,p.r/Math.sqrt(h));mat.rotation.set(0,0,p.rot||0)}
 if(isSoap(p.k)||p.model)mat.rotation.set(0,0,0);if(p.k===13){let wobble=clamp(Math.abs(p.bounce)*5+Math.hypot(p.u,p.w)*.081,.015,.29);
 mat.scale.x*=1+wobble*sin(clock*12+p.x);mat.scale.z*=1+wobble*cos(clock*13+p.y);mat.position.y-=p.r*.115}
 if(p.additive>=42){
  const n=p.additive-42;mat.rotation.set(p.a*1.6,p.a*.7,p.a);
  if(n===29){mat.scale.setScalar(p.r*1.41);mat.rotation.set(.16*sin(p.a+clock*1.35),p.a,.28*cos(p.a))}
  else if(n===6||n===7||n===12)mat.scale.set(p.r*1.63,p.r*.22,p.r*.76);
  else if(n===13||n===27)mat.scale.set(p.r*1.68,p.r*.29,p.r*.49);
  else if(n===14)mat.scale.set(p.r*1.15,p.r*.44,p.r*.81);
  else if(n===18||n===28)mat.scale.set(p.r*.63,p.r*1.48,p.r*.57);
  else if(n===16||n===21)mat.scale.set(p.r*.82,p.r*1.14,p.r*.57);
  else if(n===1||n===4)mat.scale.set(p.r*.76,p.r*1.42,p.r*.68)
 }
 if(p.rot&&p.k!==12&&p.k!==13)mat.rotateZ(p.rot);if(p.pitch||p.spinY)mat.quaternion.copy(pose21(p));if(p.art){drawPaint(p,m);continue}mat.updateMatrix();m.setMatrixAt(m.count,mat.matrix);m.setColorAt(m.count++,p.c)
 }
 for(let m of batches)if(m.count){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;if(m.items)m.boundingSphere=null}
}
const properties=k=>({visc:k===8?.91:k===1?.59:0,stick:k===8?.52:k===1?.13:0,magnet:0,froth:k===1?.78:0,bounce:0,water:k===0?1:0,syrup:k===8?1:0,oil:0,heat:0});
let liquidProps=properties(0),tableDirty=true;
function blendProps(a,b,f){for(let k of keysFluid)a[k]=mix(a[k]||0,b[k]||0,f)}

// Every liquid sample has exactly one owner. Only a crossing of an open rim changes it.
const beads=[],unit=.006,keysFluid=Object.keys(properties(0));
// Treat an unmoving vessel as a rigid frame until its angle, acceleration,
// liquid count or contacts change. Bake the same scalar surface only once.
const detailScale=()=>1/clamp(Number(config.fineness)||2,1,10);
function unbake(j){
 if(!j)return;
 if(j.frozenMesh){if(j.frozenMesh.userData.animated)j.frozenMesh.material.dispose();j.g.remove(j.frozenMesh);j.frozenMesh.geometry.dispose();j.frozenMesh=null}
 j.asleep=false;j.quiet=0;j.programCache=null
}
function localClip(j,x,y,z){
 let pt=local21(j,x,y,z),X=pt.x,Y=clamp(pt.y,j.bottom-j.spacing*.43,j.rim-(j.closed?.026:0)),Z=pt.z;
 let n=clamp((Y/j.h+1)*63.5,0,j.opening),a=Math.floor(n)*4,b=Math.min(j.opening*4,a+4),k=n%1,arr=j.radii;
 let cx=(mix(arr[a+1],arr[b+1],k)-128)/255*(j.art?.size||1),rx=Math.max(.006,j.r*mix(arr[a],arr[b],k)/255-.008),rz=Math.max(.006,j.r*mix(arr[a+2],arr[b+2],k)/255-.008);
 let d=Math.max(1,j.index===14?(((X-cx)/rx)**8+(Z/rz)**8)**.125:Math.hypot((X-cx)/rx,Z/rz));
 X=cx+(X-cx)/d;Z/=d;
 return world21(j,X,Y,Z).toArray()
}
// A resting column in a thin bottle is only 2–3 particles deep. Reconstruct the
// connected surface from parcel volume, using the same wall samples as collision.
// Detached drops, solids, agitated liquid and pours keep their particle isosurface.
function shapedBottle23(j){return !j.pitcher&&(!j.lab||j.dish?.series!=null||j.index===13||j.index===14)}
function bottleProfile23(j){
 const a=j.radii,s=j.art?.size||1;
 let lo=0;while(lo<63&&a[lo*4]<55)lo++;
 const area=new Float32Array(128),rx=new Float32Array(128),rz=new Float32Array(128),cx=new Float32Array(128);
 for(let i=lo;i<=j.opening;i++){
  cx[i]=(a[4*i+1]-128)/255;
  rx[i]=Math.max(.006,a[4*i]*j.r/s/255-.006);
  rz[i]=Math.max(.006,a[4*i+2]*j.r/s/255-.006);
  if(i>lo)area[i]=area[i-1]+(rx[i]*rz[i]+rx[i-1]*rz[i-1])*.5
 }
 return {lo,hi:j.opening,area,rx,rz,cx,h:j.h/s}
}
function newColumn23(j){
 const sides=32,rows=32,top=rows+3,verts=(top+1)*sides;
 const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(verts*3),3),rgb=new T.BufferAttribute(new Float32Array(verts*3),3);
 geo.setAttribute('position',pos);geo.setAttribute('color',rgb);
 geo.setAttribute('finishId',new T.BufferAttribute(new Float32Array(verts),1));
 const idx=[];
 for(let k=0;k<top;k++)for(let i=0;i<sides;i++){
  const a=k*sides+i,b=k*sides+(i+1)%sides;
  idx.push(a,a+sides,b,b,a+sides,b+sides)
 }
 for(let i=1;i<sides-1;i++)idx.push(0,i,i+1);
 geo.setIndex(idx);
 const source=sheet.skin.material,material=source.clone();
 material.uniforms={...source.uniforms,prism:{value:0},bandRate:{value:0}};
 material.vertexShader='varying vec3 localPos;'+source.vertexShader.replace('C=color;','localPos=position;C=color;');
 material.fragmentShader='varying vec3 localPos;uniform float prism,bandRate;'+source.fragmentShader.replace('vec3 n=normalize(N);',`
 vec3 n=normalize(N);
 vec3 dye23=C;
 if(prism>.5){
   float hue=tick20*bandRate;
   if(prism>1.5)hue+=localPos.y*.91+localPos.x*.19+.071*sin(localPos.x*3.-tick20*2.);
   vec3 wave=clamp(abs(fract(hue+vec3(0.,.666667,.333333))*6.-3.)-1.,0.,1.);
   dye23=.028+.972*wave*wave;
 }
 `);
 material.fragmentShader=material.fragmentShader.replace('vec3 col=C*','vec3 col=dye23*').replace('vec3(1.),C,.38','vec3(1.),dye23,.38').replace('1.-C.b','1.-dye23.b');
 const m=mesh(j.g,geo,material);m.frustumCulled=false;m.renderOrder=1;
 return {m,geo,pos,rgb,sides,rows,top,colors:new Float32Array(48),key:'',profile:bottleProfile23(j)}
}
function closeColumn23(j){
 const c=j.column23;if(c){j.g.remove(c.m);c.geo.dispose();c.m.material.dispose();j.column23=null}
}
function column23(j,items){
 if(!config.detail||!shapedBottle23(j)||j.volume<.085||items.length<4||j.pumping>0||j.contentsSolid?.length||j.cargo?.length||j.maxFlow>3.7||items.some(p=>p.ice||p.props.spell==='509'||p.props.heat>56))return false;
 const up=tiltV.set(0,1,0).applyQuaternion(tiltInv.copy(pose21(j)).invert());
 if(up.y<.59)return false;
 const c=j.column23??=newColumn23(j),{m,geo,pos,rgb,sides,rows,top,colors,profile}=c;
 const {lo,hi,area,rx,rz,cx,h}=profile;
 const sx=up.x/up.y+(j.waveX23||0),sz=up.z/up.y+(j.waveZ23||0);
 let level=lo+1,target=area[hi]*j.volume;
 while(level<hi&&area[level]<target)level++;
 let line=level-1+clamp((target-area[level-1])/(area[level]-area[level-1]||1),0,1);
 const unitY=h/63.5,y0=(lo-63.5)*unitY,y1=(hi-63.5)*unitY;
 let plane=(line-63.5)*unitY+cx[level]*sx;
 const span=i=>j.index===14?Math.abs(sx*rx[i])+Math.abs(sz*rz[i]):Math.hypot(sx*rx[i],sz*rz[i]);
 if(plane-y0<span(lo)+.016||(!j.closed&&y1-plane<span(hi)+.01))return false;
 const script=items[0].props.spell,uniform=script&&items.every(b=>b.props.spell===script);
 const fx=uniform&&stepsOf(script).filter(([op,gate])=>op<=1&&!gate).at(-1);
 m.material.uniforms.prism.value=fx?fx[0]?1:2:0;
 m.material.uniforms.bandRate.value=fx ? .055+.049*fx[2] : 0;
 if(j.asleep&&uniform&&stepsOf(script).every(([op,gate])=>gate<=1&&(gate===1||op<=5)))j.programCache=script;
 const key=[Math.round(sx*450),Math.round(sz*450),Math.round(line*50),items[0].props.look||0].join('/');
 const shape=key!==c.key;
 if(shape){
  c.key=key;
  for(let i=0;i<sides;i++){
   let u=cos(i*TAU/sides),v=sin(i*TAU/sides);
   if(j.index===14){const d=(u**8+v**8)**.125;u/=d;v/=d}
   // Find where the gravity-aligned free surface meets this meridian.
   let l=lo,r=hi;
   for(let n=0;n<11;n++){
    const t=(l+r)*.5,a=Math.floor(t),b=Math.min(hi,a+1),f=t-a;
    if((t-63.5)*unitY+sx*(mix(cx[a],cx[b],f)+u*mix(rx[a],rx[b],f))+sz*v*mix(rz[a],rz[b],f)>plane)r=t;else l=t
   }
   for(let k=0;k<=rows;k++){
    const t=lo+(l-lo)*k/rows,a=Math.floor(t),b=Math.min(hi,a+1),f=t-a;
    const x=mix(cx[a],cx[b],f)+u*mix(rx[a],rx[b],f),z=v*mix(rz[a],rz[b],f);
    pos.setXYZ(k*sides+i,x,(t-63.5)*unitY,z);
    if(k===rows){
     for(let q=1;q<=3;q++){
      const factor=q===1?.96:q===2?.86:0,px=mix(cx[level],x,factor),pz=z*factor;
      pos.setXYZ((k+q)*sides+i,px,Math.min(y1,plane-px*sx-pz*sz-(q===1?.009:.016)),pz)
     }
    }
   }
  }
  pos.needsUpdate=true;geo.attributes.finishId.array.fill(items[0].props.look||0);geo.attributes.finishId.needsUpdate=true;
  geo.computeVertexNormals()
 }
 if(shape||!c.ready||!fx&&!j.asleep){
  // Keep the actual colour layers when different liquids share a bottle.
  colors.fill(0);let min=Infinity,max=-Infinity;
  for(const p of items){min=Math.min(min,p.y);max=Math.max(max,p.y)}
  for(const p of items){
   const b=4*Math.min(11,Math.floor((p.y-min)*12/(max-min||1)));
   colors[b]+=p.c.r*p.amount;colors[b+1]+=p.c.g*p.amount;colors[b+2]+=p.c.b*p.amount;colors[b+3]+=p.amount
  }
  for(let k=0;k<=top;k++){
   let bin=Math.min(11,Math.floor(k/rows*12)),b=4*bin;
   for(let d=1;!colors[b+3]&&d<12;d++){
    if(bin>=d&&colors[4*(bin-d)+3])b=4*(bin-d);else if(bin+d<12&&colors[4*(bin+d)+3])b=4*(bin+d)
   }
   const w=colors[b+3]||1;
   for(let i=0;i<sides;i++)rgb.setXYZ(k*sides+i,colors[b]/w,colors[b+1]/w,colors[b+2]/w)
  }
  rgb.needsUpdate=true;c.ready=true
 }
 return true
}
function drawColumns23(){
 for(const j of jars){
  j.hasColumn23=false;
  if(j.column23)j.column23.m.visible=false;
  if(shapedBottle23(j))(j.parcels23??=[]).length=0
 }
 if(!config.detail)return;
 for(const p of beads)if(p.jar?.parcels23)p.jar.parcels23.push(p);
 for(const j of jars)if(j.parcels23){
  j.hasColumn23=column23(j,j.parcels23);
  if(j.column23)j.column23.m.visible=j.hasColumn23;
  if(j.frozenMesh)j.frozenMesh.visible=!j.hasColumn23
 }
}

function bakeVessel(j,items){
 sheet.build(items);
 const src=sheet.skin.geometry,n=src.drawRange.count;
 if(!sheet.skin.visible||!n)return;
 let geo=new T.BufferGeometry(),idx=src.index.array.slice(0,n),len=0;
 for(let a of idx)len=Math.max(len,a+1);
 geo.setIndex(new T.BufferAttribute(idx,1));
 for(let k of ['position','normal','color','finishId']){const a=src.attributes[k];geo.setAttribute(k,new T.BufferAttribute(a.array.slice(0,len*a.itemSize),a.itemSize))}
 geo.translate(-j.x,-j.y,-j.z);geo.applyQuaternion(pose21(j).invert());if(j.art?.size&&j.art.size!==1){const f=1/j.art.size;geo.scale(f,f,f)}
 let m=j.frozenMesh=mesh(j.g,geo,sheet.skin.material);m.renderOrder=1;
 const script=items[0].props.spell;
 if(script&&items.every(b=>b.props.spell===script)&&stepsOf(script).every(([op,gate])=>gate<=1&&(gate===1||op<=5))){
  j.programCache=script;
  let effect=stepsOf(script).filter(([op,gate])=>op<=1&&!gate).at(-1);
  if(effect){
   let [op,,amount]=effect;
   const source=sheet.skin.material;
   m.material=source.clone();
   m.material.uniforms={...source.uniforms,timer:{value:clock},rate:{value:.055+.049*amount},bands:{value:op?0:1}};
   m.material.vertexShader='uniform float timer,rate,bands;'+source.vertexShader.replace('C=color;',"float t=timer*rate+bands*(position.y*.91+position.x*.19+.071*sin(position.x*3.-timer*2.));vec3 wave=clamp(abs(fract(t+vec3(0.,.666667,.333333))*6.-3.)-1.,0.,1.);C=.02+.98*wave*wave;");
   m.userData.animated=true
  }
 }

}
function fluidFrame(j){
 let old=j.prevPose;
 if(shapedBottle23(j)){
  // Damped motion of the meniscus from real container acceleration.
  const drag=.87-.14*clamp(j.props.visc,0,1);
  const local=tiltV.set(j.vx-old.u,0,(j.vz||0)-old.w).applyQuaternion(tiltInv.copy(pose21(j)).invert());
  j.swX23=drag*(j.swX23||0)+clamp(local.x*.024,-.062,.062)-.112*(j.waveX23||0);
  j.swZ23=drag*(j.swZ23||0)+clamp(local.z*.024,-.062,.062)-.112*(j.waveZ23||0);
  j.waveX23=clamp((j.waveX23||0)+j.swX23,-.33,.33);
  j.waveZ23=clamp((j.waveZ23||0)+j.swZ23,-.33,.33)
 }
 let active=j.contentsSolid.length>0||j.device||!j.volume||!config.detail||j.pumping>0||j.infinite&&j.volume<.77||rig.on&&(rig.input===j||rig.output===j)||
 auto?.j===j||Math.abs(j.a-old.a)>.0009||Math.abs(j.vx-old.u)+Math.abs(j.vy-old.v)+Math.abs((j.vz||0)-old.w)>.048||
 hand.enabled&&Math.abs(hand.x-j.x)<j.r+1.6&&Math.abs(hand.z-j.z)<j.r+.86||j.closed!==old.closed;
 if(active)unbake(j);
 else if(!j.asleep&&++j.quiet>40)j.asleep=true;
 old.closed=j.closed;j.maxFlow=0
}
function microSplash(p){
 let gain=detailScale();
 if(gain>=.96||p.amount<unit*.62||beads.length>2000||p.props.visc>.78)return;
 let n=gain<.3?5:2,a=unit*gain**3*.49;
 for(let i=0;i<n;i++){
 let ang=rand()*TAU,d=.16+rand()*.07;
 if(p.amount<a*3)break;
 p.amount-=a;
 let q=addBead(p.x+cos(ang)*d,p.y+.065,p.z+sin(ang)*d,p.c,p.props,a,null,p.u*.45+cos(ang)*1.6,.47+rand()*1.23,p.w*.45+sin(ang)*1.6);
 q.r=.175*gain
 }
}


function addBead(x,y,z,c,props,amount=unit,jar=null,u=0,v=0,w=0){
 if(jar)unbake(jar);const p={x,y,z,u,v,w,c:new T.Color(c),props:{...props},amount,jar,r:.2,basin:false};
 beads.push(p);return p
}
function emit(src,x,y,z,u,k,c,v){
 if(real&&k===0)real.water+=v;
 let p=addBead(x,y,z,c,src.props||properties(k),v,null,u,-.8,0);drops.push(p);return p
}
function spill(x,z,amount,c,k=0,u=0,w=0,props=properties(k)){
 addBead(x,lip+.22,z,c,props,amount,null,u,0,w)
}
function receive(x,z,v,c,k,props=properties(k)){
 let n=Math.ceil(v/unit);
 for(let i=0;i<n;i++)addBead(x+.34*cos(i*2.4),level+.22+i*.035,z+.34*sin(i*2.4),c,props,v/n)
}
function wipe(){if(real)return;
 for(let i=beads.length-1;i>=0;i--){let p=beads[i];if(!p.jar&&!overSink(p.x,p.z))beads.splice(i,1)}
 for(let p of parts)p.moist=null;measure();wake();say('Стол вытерт')
}
function ripple(x,z,strength,ink=0){
 for(let p of beads)if(p.basin){
 let d=(p.x-x)**2+(p.z-z)**2;if(d<1.6){p.v+=strength*(1-d*.625)*3;if(ink)p.c.lerp(dye,ink)}
 }
}
function spray(x,z,speed,r){textureSound('splash',.78);
 for(let p of beads)if(p.basin){
 let a=p.x-x,b=p.z-z,d=Math.hypot(a,b)||.01;
 if(d<r+.51){let s=Math.min(3.2,speed*.54)*(1-p.props.visc*.62);p.u+=a/d*s;p.w+=b/d*s;p.v+=s*(.55+rand())}
 }
}
function beadData(p){return [p.x,p.y,p.z,p.u,p.v,p.w,p.c.getHex(),p.amount,p.jar?.id??-1,...keysFluid.map(k=>p.props[k]||0)].map(v=>Math.round(v*1000000)/1000000).concat(p.props.spell||'',p.props.food||0,p.props.look||0,p.props.kind??-1)}
function readBead(a,j){
 let props={kind:a[12+keysFluid.length]??-1,look:a[11+keysFluid.length]||0,food:a[10+keysFluid.length]||0,spell:a[9+keysFluid.length]||""};keysFluid.forEach((k,i)=>props[k]=a[i+9]||0);
 return addBead(a[0],a[1],a[2],a[6],props,a[7],j,a[3],a[4],a[5])
}
function fluidState(){return beads.map(beadData)}
function restoreFluid(data){
 if(data.fluid)for(let a of data.fluid)readBead(a,jars[a[8]]||null);
 else{
 for(let j of jars)fillJar(j,j.volume);
 if(data.volume)receive(0,0,data.volume,dye,0,liquidProps);
 for(let p of data.pools||[])spill(p.x,p.z,p.v,p.c,p.k,0,0,p.props)
 }
 measure()
}
function contents(j){
 return beads.filter(p=>p.jar===j).map(p=>{
 let a=beadData(p),x=p.x-j.x,y=p.y-j.y;
 const v=local21(j,p.x,p.y,p.z);a[0]=v.x;a[1]=v.y;a[2]=v.z;
 a[3]=a[4]=a[5]=0;return a})
}
function restoreContents(j,list){
 if(!list){fillJar(j,j.volume);return}
 for(let a of list){let p=readBead(a,j);p.x+=j.x;p.y+=j.y;p.z+=j.z}
 measure()
}
function emptyJar(j){unbake(j);for(let i=beads.length-1;i>=0;i--)if(beads[i].jar===j)beads.splice(i,1)}
function localDrop(j,x,y,z,c,props,amount){
 const v=world21(j,x,y,z);return addBead(v.x,v.y,v.z,c,props,amount,j)
}
// Build a close-packed fill pattern once from the measured inner mesh profile.
function cavity(j){
 let map=j.radii,lo=0,hi=127;
 while(lo<64&&map[lo*4]<55)lo++;
 while(hi>64&&map[hi*4]<55)hi--;
 const thin=j.index===5,s=thin?.185:j.pitcher||j.lab?.268:.215;
 j.spacing=thin?.193:s*(j.dish?.series!=null?1.06:j.lab?.965:j.pitcher?1.09:1.215);j.bottom=(lo/63.5-1)*j.h+s*.51;j.rim=(hi/63.5-1)*j.h;
 j.opening=hi;j.pattern=[];
 for(let y=j.bottom;y<=j.rim-s*.53;y+=s*.91){
 let i=Math.min(hi,Math.round((y/j.h+1)*63.5))*4,rx=Math.max(.04,map[i]*j.r/255-s*.5),rz=Math.max(.04,map[i+2]*j.r/255-s*.5);
 for(let z=-Math.floor(rz/s);z<=rz/s;z++)for(let x=-Math.floor(rx/s);x<=rx/s;x++)
 if(j.index===14?(x*s/rx)**8+(z*s/rz)**8<=1:(x*s/rx)**2+(z*s/rz)**2<=1)j.pattern.push([x*s+(map[i+1]-128)/255*(j.art?.size||1),y,z*s])
 }
 j.limit=Math.max(1,j.pattern.length)*unit;
 if(!j.lab&&!j.pitcher&&j.pattern.length){
  // Volume per parcel changes with the aspect ratio of a real bottle.
  let capacity=0;
  for(let i=lo;i<=hi;i++)capacity+=pi*(map[i*4]*j.r/255)*(map[i*4+2]*j.r/255)*(j.h/63.5);
  j.spacing=clamp(Math.cbrt(capacity/j.pattern.length)*1.044,.261,.335)
 }
}
function fillJar(j,f){
 emptyJar(j);if(j.device)return;
 let n=Math.min(Math.round(clamp(f,0,1)*j.pattern.length),Math.max(0,Math.floor((j.limit-load22(j)+1e-8)/unit)));
 for(let i=0;i<n;i++)localDrop(j,...j.pattern[i],j.col,j.props,unit);
 j.volume=n*unit/j.limit
}
function extract(from,amount){
 let dose={amount:0,c:new T.Color(0),props:properties(0)};
 for(let i=beads.length-1;i>=0&&amount>1e-8;i--){
 let p=beads[i];if(from==='sink'?!p.basin:p.jar!==from)continue;
 let a=Math.min(amount,p.amount);dose.amount+=a;amount-=a;
 if(dose.amount===a)dose.props.kind=p.props.kind;dose.c.lerp(p.c,a/dose.amount);blendProps(dose.props,p.props,a/dose.amount);if(p.props.spell)dose.props.spell=p.props.spell;if(p.props.look)dose.props.look=p.props.look;if(p.props.food)dose.props.food=(dose.props.food||0)|p.props.food;
 if(!from.infinite){unbake(p.jar);p.amount-=a;if(p.amount<1e-8)beads.splice(i,1)}
 }
 return dose.amount?dose:null
}
function inject(to,d){
 if(to==='sink')addBead(.84,Math.max(level+.18,.56),.15,d.c,d.props,d.amount,null,1.3,-1.7,.45);
 else {
 // The hose ends just inside the rim. Avoid adding two particles at the same spot.
 let best=0,x=0,z=0;
 for(let i=0;i<(to.index===5?1:10);i++){
 let a=i*2.4,r=i?to.r*.53:0,dx=r*cos(a),dz=r*sin(a),d=2;
 let X=to.x+dx*cos(to.a)-(to.rim-.11)*sin(to.a),Y=to.y+dx*sin(to.a)+(to.rim-.11)*cos(to.a);
 for(let q of beads)if(q.jar===to)d=Math.min(d,(q.x-X)**2+(q.y-Y)**2+(q.z-to.z-dz)**2);
 if(d>best){best=d;x=dx;z=dz}
 }
 let p=localDrop(to,x,to.rim-.111,z,d.c,d.props,d.amount);p.v=to.index===5?-2.68:-1.12
 }
}
function measure(){
 wetSurface.fill(0);drops.length=pools.length=0;volume=0;let sy=0,n=0;
 for(let j of jars)j.volume=0;
 for(let p of beads){
 let j=p.jar;p.basin=!p.downPipe&&!j&&p.y<lip+.11&&overSink(p.x,p.z);
 if(j){let a=p.amount/j.limit;if(!j.volume)j.props.spell="";if(p.props.spell)j.props.spell=p.props.spell;j.volume+=a;j.col.lerp(p.c,a/j.volume);blendProps(j.props,p.props,a/j.volume)}
 else if(p.basin){
 volume+=p.amount;dye.lerp(p.c,p.amount/volume);blendProps(liquidProps,p.props,p.amount/volume);
 if(p.v> -2){sy+=p.y;n++;let i=Math.floor(p.x*(locationId===4?1.8:3)+12)+24*Math.floor(p.z*3+12);wetSurface[i]=Math.max(wetSurface[i],p.y+.13)}
 }else if(p.y<lip+.23&&!overSink(p.x,p.z))pools.push(p);
 else drops.push(p)
 }
 for(let j of jars)j.volume=Math.min(1,j.volume);
 if(!volume){level=base;gel=0;recipeTotals.fill(0);return}
 gel=liquidProps.visc;level=Math.min(lip,base+Math.max(.18,(sy/(n||1)-base)*(locationId===4?1.94:locationId===1?1.87:1.72)));
 recipeTotals[0]=volume*liquidProps.water;recipeTotals[2]=volume*liquidProps.syrup;
 recipeTotals[1]=Math.max(0,volume-recipeTotals[0]-recipeTotals[2])
}
function vesselWall(p,j,owned){
 let X=p.x-j.x,Y=p.y-j.y,z=p.z-j.z;
 if(!owned&&(Math.abs(z)>(j.pitch?j.r+j.h:j.r)+.22||Math.abs(X)>j.h+j.r+.32||Math.abs(Y)>j.h+j.r+.32))return;
 let c=j.cs,s=j.sn,x=X*c+Y*s,y=Y*c-X*s,R=j.spacing*.47;
 if(j.spatial){const t=tiltV.set(X,Y,z).applyQuaternion(j.inverse);x=t.x;y=t.y;z=t.z}
 let map=j.radii,i=clamp(Math.round((y/j.h+1)*63.5),0,j.opening)*4;
 let off=(map[i+1]-128)/255*(j.art?.size||1),rx=Math.max(R,map[i]*j.r/255),rz=Math.max(R,map[i+2]*j.r/255);
 let dx=x-off;
 if(!owned){
 if(y>j.rim+.18||y<j.bottom-.35)return;
 let old=j.prevPose;
 let prior=j.spatial?tiltV.set(p.X-old.x,p.Y-old.y,p.Z-old.z).applyQuaternion(j.oldInv).y:(p.Y-old.y)*cos(old.a)-(p.X-old.x)*sin(old.a);
 if(!j.closed&&!j.device&&p.exit!==j&&(dx/rx)**2+(z/rz)**2<1&&prior>j.rim-.008&&y<=j.rim&&y<prior){
 unbake(j);p.jar=j;p.basin=false;owned=true;
 if(p.feed>clock||p.portion>clock){p.feed=0;p.portion=0;p.jetUntil=0;p.landed=true;p.settleUntil=clock+.31;p.v=Math.max(-4.4,p.v);p.u*=.61;p.w*=.61}
 }else{
 if(j.device){rx=1;rz=.75}
 let d=Math.hypot(dx/(rx+.15),z/(rz+.15))||.001;
 if(d>=1)return;
 if(y>j.rim-.13){
 if(!j.closed&&!j.device)return;
 y=j.rim+.16
 }else if(y<j.bottom-.09)y=j.bottom-.35;
 else{x=off+dx/d;z/=d}
 }
 }
 if(owned){
 if(!j.closed&&y>j.rim+.035){
 // Cross the actual opening, including during a fast spin or a large positional correction.
 let ux=Math.max(.006,rx-R*.83),uz=Math.max(.006,rz-R*.83),d=Math.max(1,Math.hypot(dx/ux,z/uz));
 x=off+dx/d;z/=d;y=Math.min(y,j.rim+.17);
 if(j.spatial){const q=tiltV.set(x,y,z).applyQuaternion(j.rotQ);p.x=j.x+q.x;p.y=j.y+q.y;p.z=j.z+q.z}else{p.x=j.x+x*c-y*s;p.y=j.y+x*s+y*c;p.z=j.z+z};
 p.jar=null;p.exit=j;p.delay=5;flowSound();
 if(auto?.j===j)auto.dose+=p.amount;
 return
 }
 y=clamp(y,j.bottom,j.rim-(j.closed?R:-.036));
 let d=j.index===5?Math.hypot(dx,z)/.034:j.index===14?((dx/Math.max(.008,rx-R))**8+(z/Math.max(.008,rz-R))**8)**.125:Math.hypot(dx/Math.max(.008,rx-R),z/Math.max(.008,rz-R));
 if(d>1){x=off+dx/d;z/=d}
 }
 if(j.spatial){const q=tiltV.set(x,y,z).applyQuaternion(j.rotQ);p.x=j.x+q.x;p.y=j.y+q.y;p.z=j.z+q.z}else{p.x=j.x+x*c-y*s;p.y=j.y+x*s+y*c;p.z=j.z+z}
}
function repel(p,x,y,z,r,o){
 let a=p.x-x,b=p.y-y,c=p.z-z,d=a*a+b*b+c*c;
 if(d>=r*r)return;
 d=Math.sqrt(d)||.001;let f=(r-d)/d;
 p.x+=a*f;p.y+=b*f;p.z+=c*f;
 if(o&&isSoap(o.k)&&!p.trail)o.moist=p
}
function constrain(p){
 if(p.downPipe||p.fall)return;
 
 if(p.jar){
 if(hand.enabled&&mode!==2&&mode!==6&&mode<10){
 let h=hand;
 repel(p,h.x,h.y+.17,h.z,mode===4?.84:.245);
 if(mode===3&&spinning){
 let x=p.x-h.x,z=p.z-h.z;
 if(x*x+z*z<.9&&Math.abs(p.y-h.y)<1){p.x-=z*.01;p.z+=x*.01}
 }
 }
 for(let o of p.jar.contentsSolid)repel(p,o.x,o.y,o.z,o.r*(jelly(o)?.855:1)+.077,o);
 vesselWall(p,p.jar,true);return
 }
 for(let j of jars){vesselWall(p,j,false);if(p.jar)return}
 if(!p.trail)for(let o of blockers){if(draining&&p.basin&&locationId!==5&&p.y<base+.46&&p.x*p.x+p.z*p.z<.49)continue;if(hull(o)){let dx=clamp(p.x-o.x,-.82,.82);repel(p,o.x+dx,o.y,o.z,.335,o)}else if(Math.abs(o.x-p.x)<o.r+.18)repel(p,o.x,o.y,o.z,o.r*(jelly(o)?.855:1)+.094,o)}
 if(hand.enabled&&mode!==2&&mode!==6&&mode<10){
 let h=hand;repel(p,h.x,h.y+.17,h.z,mode===4?.84:.365);
 if(spinning&&mode===3){
 let x=p.x-h.x,z=p.z-h.z;
 if(x*x+z*z<1.43&&Math.abs(p.y-h.y)<.96){p.x-=z*.012;p.z+=x*.012;p.y+=.0012}
 }
 }
 let d=basinDist(p.x,p.z),edge=locationId===5?wcEdge:locationId===4?tubEdge:locationId===1?3.04:2.44;
 if(Math.abs(p.x)>7.55||Math.abs(p.z)>4.35){p.fall=true;return}
 if(locationId===5){
  if(d<edge||p.basin&&p.y<lip){
   if(draining&&p.basin&&!p.ice&&p.y>2.044){p.y=2.044;p.v=Math.min(p.v,0)}
   p.y=Math.max(base+Math.min(.127,p.r*.56),p.y);
   if(p.y<lip){const pad=Math.min(.108,p.r*.59),r=panRadius(p.y)-pad;
    if(d>r){
     // Slide along the porcelain. The wall supports the water as centrifugal pressure builds.
     let slope=(panRadius(p.y+.025)-panRadius(p.y-.025))*20;
     let correction=(d-r)/(1+slope*slope);
     p.y+=correction*slope;let q=Math.max(0,1-correction/d);p.x*=q;p.z*=q
    }}
  }else if(onShelf(p.x,p.z))p.y=Math.max(lip+p.r*.6,p.y);
  else if(d<2.64&&p.y<2.51){p.x*=2.21/d;p.z*=2.21/d;p.y=Math.max(2.245,p.y)}
  else if(p.y<lip)p.fall=true;
  return
 }
 if(locationId===4&&d>=edge&&Math.abs(p.x)<5.74&&(!p.basin||p.y>=lip)){
  if(d<2.69){p.x*=2.43/d;p.z*=2.43/d;d=2.43}else{p.fall=true;return}
 }
 if(d<edge||p.basin&&p.y<lip){
 p.y=Math.max(base+Math.min(.133,p.r*.63),p.y);
 if(p.y<lip){
 let r=radius(p.y)-Math.min(.118,p.r*.64);
 if(d>r){
  if(locationId===4){
   // Project along the wall normal. Radial correction on a long tub sends all water toward its centre.
   let nx=(p.x/(tubRatio*d))**7/tubRatio,nz=(p.z/d)**7,t=(d-r)/(nx*nx+nz*nz);
   p.x-=t*nx;p.z-=t*nz
  }else{p.x*=r/d;p.z*=r/d}
 }
 }
 }else p.y=Math.max(lip+Math.min(.119,p.r*.62),p.y)
}
const blockers=[],nearBins=new Int32Array(64*64*32),nearOffset=[];
for(let z=-1;z<=1;z++)for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)nearOffset.push(x+64*y+4096*z)
// Collect local pairs once per fixed step, then reuse the buffer for pressure passes.
const pairA=new Uint16Array(68000),pairB=new Uint16Array(68000),usedCells=new Uint32Array(nearBins.length);
let pairCount=0;
nearBins.fill(-1);
function findPairs(){
 pairCount=0;let count=0;
 for(let i=0;i<beads.length;i++){
 let p=beads[i];if(p.jar?.asleep||p.downPipe||p.fall)continue;
 let cell=Math.floor(p.x*2+32)+64*Math.floor(p.y*2+8)+4096*Math.floor(p.z*2+16);
 if(cell<=4161||cell>=nearBins.length-4161)continue;
 let cap=0;
 neighbors:for(let k=0;k<27;k++)for(let l=nearBins[cell+nearOffset[k]];l>=0;l=beads[l].next){
 let q=beads[l];if(q.jar!==p.jar)continue;
 let x=p.x-q.x,y=p.y-q.y,z=p.z-q.z;
 if(x*x+y*y+z*z>.24)continue;
 if(pairCount===pairA.length||cap++>36)break neighbors;
 pairA[pairCount]=i;pairB[pairCount++]=l
 }
 p.next=nearBins[cell];if(p.next<0)usedCells[count++]=cell;
 nearBins[cell]=i
 }
 for(let k=0;k<count;k++)nearBins[usedCells[k]]=-1
}
// Preserve local shape across frames. Links are weak references so discarded particles can be collected.
function solidLink(p,q,x,y,z,d,gap){
 if(p.jar||q.jar||p.fall||q.fall)return false;
 const ice=p.ice&&q.ice,gel=p.props.spell==='509'&&q.props.spell==='509';
 if(!ice&&!gel){p.links?.delete(q);return false}
 let link=p.links?.get(q);
 if(!link||link.ice!==ice){
  if(d>gap*1.46)return false;
  p.links??=new WeakMap();
  let r=clamp(d,gap*.88,gap*1.34)/d;
  link={ice,x:x*r,y:y*r,z:z*r};p.links.set(q,link)
 }
 const k=ice?.257:.118;
 let dx=(x-link.x)*k,dy=(y-link.y)*k,dz=(z-link.z)*k;
 p.x-=dx;p.y-=dy;p.z-=dz;q.x+=dx;q.y+=dy;q.z+=dz;
 return true
}


function relax(pass){
 for(let k=0;k<pairCount;k++){
 let i=pairA[k],p=beads[i],q=beads[pairB[k]];
 if(p.jar!==q.jar)continue;
 let x=p.x-q.x,y=p.y-q.y,z=p.z-q.z,d=x*x+y*y+z*z;
 if(d>.205)continue;
 if(Math.abs(z)<.00001&&d<.075){z=.0015*((i%3)-.87);d+=z*z}
 if(d<1e-10){x=.0001;d=1e-8}d=Math.sqrt(d);let gap=(p.size+q.size)*.5;
 let visc=(p.props.visc+q.props.visc)*.5;
 const bonded=(p.ice||p.props.spell==="509")&&solidLink(p,q,x,y,z,d,gap);
 let f=bonded?0:d<gap?(gap-d)*.408:-(.45-d)*(.00033+visc*.008+(p.props.stick+q.props.stick)*.007+(p.props.magnet+q.props.magnet)*.013);
 if(!pouringTouch?.flow&&!bonded&&!p.jar&&!p.basin&&!q.basin&&!p.fall&&!q.fall&&p.y<lip+.148&&q.y<lip+.148&&d>gap){
 // Surface tension along the table. Cap the attraction near contact.
 f-=Math.min(.0016,(d-gap)*.026,(.453-d)*.011)
 }
 let share=2*p.amount/(p.amount+q.amount);
 f/=d;let aPush=f*(2-share),bPush=f*share;
 p.x+=x*aPush;p.y+=y*aPush;p.z+=z*aPush;q.x-=x*bPush;q.y-=y*bPush;q.z-=z*bPush;
 if(pass===0&&d<gap*1.35){
 // Exchange buoyancy only across a local water/oil interface. Pure oil is affected by gravity alone.
 let separation=p.props.oil*q.props.water-q.props.oil*p.props.water;
 if(Math.abs(separation)>.04&&!p.ice&&!q.ice){
  // Exchange parcels in an inverted column rather than lifting a layer into air.
  if(y*separation<-.046&&Math.abs(x)+Math.abs(z)<gap*1.25&&Math.abs(p.amount-q.amount)<1e-7&&rand()<.026){
   let props=p.props,col=p.c;p.props=q.props;p.c=q.c;q.props=props;q.c=col;
   separation=-separation
  }
  let lift=separation*.0075*(1-d/(gap*1.35));
  if(y*separation>0)lift*=.12;
  p.y+=lift*(2-share);q.y-=lift*share
 }
 let t=bonded?.164:Math.min(.18,.015+visc*.081+(p.basin&&q.basin?.064*settle22:0));
 let du=(q.u-p.u)*t,dv=(q.v-p.v)*t,dw=(q.w-p.w)*t;
 p.u+=du;p.v+=dv;p.w+=dw;q.u-=du;q.v-=dv;q.w-=dw;
 if(p.props.spell||q.props.spell)contactSpell(p,q);
 if(p.props.heat!==q.props.heat||!p.c.equals(q.c)||p.props.water!==q.props.water||p.props.visc!==q.props.visc){
 let mixRate=(spinning?.13:p.basin&&q.basin?.027*(1-.98*settle22):.027)*(Math.abs((p.props.oil||0)-(q.props.oil||0))>.35?0:1),ratio=p.amount/(p.amount+q.amount);
 let a=mixRate*(1-ratio),b=mixRate*ratio/(1-a);
 p.c.lerp(q.c,a);q.c.lerp(p.c,b);blendProps(p.props,q.props,a);blendProps(q.props,p.props,b)
 }
 }
 }
 for(let p of beads)if(!p.jar?.asleep)constrain(p)
}
// The nozzle must not depend on the number of samples in other containers.
// Coarsen only nearby, slow, compatible free liquid. Preserve mass and momentum.
let nextMerge=0;
function coarsen(){
 const mergeAt=config.compact?820:1560;if(beads.length<mergeAt||clock<nextMerge)return;
 nextMerge=clock+.25;
 let loose=0;
 for(let p of beads)if(!p.jar&&!p.downPipe&&!p.fall)loose++;
 if(loose<mergeAt)return;
 const cells=new Map(),urgent=loose>mergeAt+320;
 let n=0;
 for(let p of beads){
  if(loose>mergeAt-140&&!p.jar&&!p.exit&&!p.fall&&!p.downPipe&&!p.trail&&!p.ice&&!p.chaosSpell&&p.y<lip+.46&&
   Math.abs(p.u)+Math.abs(p.v)+Math.abs(p.w)<(urgent?4:1.55)){
   let k=Math.floor(p.x*2)+64*Math.floor(p.z*2)+4096*Math.floor(p.y*2),q=cells.get(k);
   if(q&&q.props.kind===p.props.kind&&q.basin===p.basin&&q.props.spell===p.props.spell&&Math.abs(q.props.oil-p.props.oil)<.12&&
      (urgent||q.amount+p.amount<unit*2.08)&&Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<.43){
    q.amount+=p.amount;const t=p.amount/q.amount;
    for(let a of ['x','y','z','u','v','w'])q[a]=mix(q[a],p[a],t);
    q.c.lerp(p.c,t);blendProps(q.props,p.props,t);if(p.props.look)q.props.look=p.props.look;if(p.props.food)q.props.food=(q.props.food||0)|p.props.food;
    cells.delete(k);loose--;continue
   }
   cells.set(k,p);
  }
  beads[n++]=p
 }
 beads.length=n;
 // Spill excess surface water towards the two open ends of the worktop.
 if(urgent)for(let p of beads)if(!p.jar&&!p.downPipe&&!p.basin&&!p.ice&&p.y<lip+.25)p.u+=Math.sign(p.x||1)*.52;
}

let calm22=0,settle22=0;
function stepBeads(dt){
 const moving=(o)=>Math.abs(o.vx||0)+Math.abs(o.vy||0)+Math.abs(o.vz||0)>.19;
 const activeWater=draining||tapOn||showerOn||spinning||heatOn||blowing()||rig.on||slimeGrip||
 (hand.enabled&&moving(hand))||jars.some(moving)||parts.some(p=>p.in&&isSolid(p)&&Math.abs(p.u)+Math.abs(p.v)+Math.abs(p.w)>.33);
 calm22=activeWater?0:Math.min(3,calm22+dt);
 settle22=clamp((calm22-.32)/1.15,0,1);

 scoopNow();
 coarsen();
 blockers.length=0;for(let o of parts)if(!o.gone&&!o.downPipe&&(isSolid(o)||o.r>.19&&o.k!==7))blockers.push(o);
 for(let j of jars){
 j.cs=cos(j.a);j.sn=sin(j.a);
 j.prevPose??={x:j.x,y:j.y,z:j.z,a:j.a,pitch:j.pitch,spinY:j.spinY,u:0,v:0,w:0};
 j.contentsSolid??=[];j.contentsSolid.length=0;
 if(j.dish&&!j.closed)for(let o of blockers)if(insideOpen(o,j))j.contentsSolid.push(o);
 const prev=j.prevPose;
 j.spatial=!!(j.pitch||j.spinY||prev.pitch||prev.spinY);
 if(j.spatial){
  (j.rotQ??=new T.Quaternion()).copy(pose21(j));(j.inverse??=new T.Quaternion()).copy(j.rotQ).invert();
  (j.oldInv??=new T.Quaternion()).copy(pose21(prev,prev.a)).invert();
  (j.delta??=new T.Quaternion()).multiplyQuaternions(j.rotQ,j.oldInv);
  if(prev.pitch!==j.pitch||prev.spinY!==j.spinY)unbake(j)
 }
 let da=j.a-j.prevPose.a;j.dc=cos(da);j.ds=sin(da);j.quiet??=0;fluidFrame(j)
 }
 for(let p of beads){
 if(p.delay>0&&!--p.delay)p.exit=null;if(p.trail)p.time=(p.time||0)+dt;
 if(!p.jar&&p.basin&&!p.ice)for(const jar of jars)scoopRim(p,jar);
 let j=p.jar;
 if(locationId===7&&!j&&p.basin&&!p.downPipe&&p.props.water>.2&&!p.ice&&!draining&&!(p.warmedUntil>clock)){
  p.props.heat=Math.max(-27,(p.props.heat||0)-dt*3.6);wake(.19)
 }
 if(j?.asleep&&j.programCache&&!heatOn){
  if(j.pulsed!==clock){j.pulsed=clock;animateFluid(p,dt)}
 }else if(config.chaos&&p.chaosSpell||p.props.spell||p.props.heat||heatOn||slimeGrip||p.ice)animateFluid(p,dt);
 if(j){
 let o=j.prevPose,x=p.x-o.x,y=p.y-o.y;
 let inertia=Math.max(.012,.19-.13*p.props.visc);
 p.u+=clamp((o.u-j.vx)*inertia,-1.23,1.23);
 p.v+=clamp((o.v-j.vy)*inertia,-1.23,1.23);
 p.w+=clamp((o.w-(j.vz||0))*inertia,-1.23,1.23);
 if(j.spatial){let t=tiltV.set(x,y,p.z-o.z).applyQuaternion(j.delta);p.x=j.x+t.x;p.y=j.y+t.y;p.z=j.z+t.z}else{p.x=j.x+x*j.dc-y*j.ds;p.y=j.y+y*j.dc+x*j.ds;p.z+=j.z-o.z;}if(j.asleep){p.u=p.v=p.w=0;continue}
 }
 p.size=(j?j.spacing:locationId===5&&p.basin?.257:locationId===4&&overSink(p.x,p.z)?.226+.134*clamp((lip+.38-p.y)/.89,0,1):.226)*clamp(Math.cbrt(p.amount/unit),.068,1.25);
 p.r=p.size*(j?.index===5?1.03:j?.dish?.series!=null?.81:j?.689:.682);p.X=p.x;p.Y=p.y;p.Z=p.z;
 let drag=.999-p.props.visc*.048;
 if(!j&&p.y<lip+.124&&!p.basin)drag-=.014+p.props.visc*.117+p.props.stick*.117;
 drag=clamp(drag,.32,1);p.u*=drag;p.w*=drag;p.v=p.v*(p.ice||p.props.spell==="509"?.993:drag)-dt*(gravity22()*1.09412);
 if(p.basin&&draining&&locationId===5){if(!p.ice&&!p.downPipe)swirlVelocity(p,dt)}else if(p.basin&&draining&&!p.ice&&!p.downPipe){sinkCurrent(p,dt,p.props.visc);wake(.32)}
 p.x+=p.u*dt;p.y+=p.v*dt;p.z+=p.w*dt
 }
 findPairs();
 let passes=config.budget&&beads.length>380&&!real?2:real&&beads.length<780?(config.refraction?5:4):beads.length>780&&config.adapt?2:config.refraction?4:config.detail?3:2;
 for(let it=0;it<passes;it++)relax(it);
 for(let i=beads.length-1;i>=0;i--){
 let p=beads[i];
 if(p.jar?.asleep)continue;
 if(locationId===5)drainFlow(p,dt);
if(draining&&(locationId!==5||flushLeft<3.01)&&!p.ice&&!p.jar&&!p.downPipe&&locationId!==3&&locationId!==6&&p.y<base+(locationId===5?.23:.335)&&p.x*p.x+p.z*p.z<(locationId===5?.127:.164)){
 drainUntil=performance.now()+145;p.downPipe=true;p.x*=.45;p.z*=.45;p.v=-2.56;p.u=-p.x*3;p.w=-p.z*3
 }
 if(p.downPipe){p.x=locationId===5?-.98*clamp(.24-p.y,0,1):p.x*.84;p.z*=.84;wake(.2)}
 if(p.time>7||(!p.jar&&outside(p.x,p.y,p.z))||!Number.isFinite(p.x+p.y+p.z)){beads.splice(i,1);continue}
 let damp=(p.jar||p.basin) ? .986-.061*p.props.visc : .993;
 p.u=clamp(((p.x-p.X)/dt*.73+.27*p.u)*damp,-8,8);p.w=clamp(((p.z-p.Z)/dt*.73+.27*p.w)*damp,-8,8);p.v=clamp(((p.y-p.Y)/dt*.73+.27*p.v)*damp,-12,6);
 if((p.feed>clock||p.portion>clock)&&!p.jar&&!p.ice){
  // Arrest the normal component on first contact. The remaining impulse flows sideways.
  if(p.lastFall>3.1&&p.v> -2.75||p.y<=(overSink(p.x,p.z)?base:lip)+.147){
   p.v=Math.min(p.v,.32);let roll=clock*71.56,radial=.72*clamp(1-p.props.visc,0,1);p.u=clamp(p.u*.46+cos(roll)*radial,-1.38,1.38);p.w=clamp(p.w*.46+sin(roll)*radial,-1.38,1.38);p.jetUntil=0;p.feed=0;p.portion=0;p.landed=true
  }
 }
 if(p.jar)p.jar.maxFlow=Math.max(p.jar.maxFlow,Math.abs(p.u)+Math.abs(p.v)+Math.abs(p.w));
 if(p.delay===5){p.u+=clamp(p.exit.vx*.48,-3,3);p.v+=clamp(p.exit.vy*.35,-2,2)}
 if(config.sparks&&!p.landed&&!p.feed&&locationId!==5&&!p.jar&&p.Y>p.y&&p.v>-2.2&&p.Y-p.y<.048&&p.lastFall>5&&i%4===0)microSplash(p);
 if(!p.jar&&!p.downPipe&&!p.ice&&!draining&&p.y<(p.basin?base+.137:lip+.127)&&p.v<=.3){
  let drag=p.basin?.884:pouringTouch?.flow?.947:.892;p.u*=drag;p.w*=drag
 }
 if(settle22&&p.basin&&!p.ice&&!p.props.spell&&!p.downPipe&&p.v>-.75&&p.v<.43){
  const k=settle22*clamp(1.05-.46*(Math.abs(p.u)+Math.abs(p.w)),0,1);
  p.u*=1-.32*k;p.w*=1-.32*k;
  // Suppress solver chatter below a fraction of a pixel, while leaving large impulses intact.
  if(k>.95&&Math.abs(p.u)+Math.abs(p.w)<.125&&Math.abs(p.y-p.Y)<.0026){
   p.u=p.w=0;p.x=p.X;p.z=p.Z;
   if(Math.abs(p.y-p.Y)<.0008){p.y=p.Y;p.v=0}
  }
 }
 if(p.settleUntil>clock&&p.jar&&p.y<p.jar.y&&p.v>0)p.v*=.78;
 p.lastFall=-p.v;
 if(Math.abs(p.u)+Math.abs(p.v)+Math.abs(p.w)>.82)wake(.36)
 }
 measure();
 for(let j of jars){
 if(j.maxFlow>1.17&&(!j.closed||j.maxFlow>4))j.quiet=0;
 Object.assign(j.prevPose,{pitch:j.pitch,spinY:j.spinY,x:j.x,y:j.y,z:j.z,a:j.a,u:j.vx,v:j.vy,w:j.vz||0});
 if(!real&&j.infinite&&full22(j)<.775){
 let missing=Math.ceil((.78-full22(j))*j.limit/unit);
 for(let i=0;i<Math.min(4,missing);i++){
 let pt=j.pattern[(j.supply||0)%Math.max(1,Math.floor(j.pattern.length*.22))];j.supply=(j.supply||0)+1;
 if(pt)localDrop(j,...pt,j.col,j.props,unit)
 }
 }
 }
}

const dropBatch=new T.InstancedMesh(new T.SphereGeometry(1,12,8),paint(white,.87),5000);dropBatch.renderOrder=1;dropBatch.count=0;dropBatch.frustumCulled=false;scene.add(dropBatch);
// Sparse 3D density field for the jets. One dual vertex per intersected cell.
function screenCap(){return R.capabilities.isWebGL2?24000:46000}
function metaballs(table=false){
 const max=screenCap(),geo=new T.BufferGeometry(),indices=new T.BufferAttribute(new Uint16Array(max*9),1);
 const pos=new T.BufferAttribute(new Float32Array(max*3),3),rgb=new T.BufferAttribute(new Float32Array(max*3),3);
 geo.setAttribute('normal',new T.BufferAttribute(new Float32Array(max*3),3));geo.setAttribute('position',pos);geo.setAttribute('color',rgb);geo.setIndex(indices);
 const finishAttr=new T.BufferAttribute(new Float32Array(max),1);geo.setAttribute('finishId',finishAttr);
 const skin=mesh(scene,geo,new T.MeshPhongMaterial({vertexColors:true,transparent:true,opacity:.87,depthWrite:true,shininess:85,specular:0xc9f6ff,side:T.DoubleSide}));
 skin.renderOrder=1;skin.frustumCulled=false;skin.visible=false;
 // Flat typed indices with sparse clearing, shared across frames.
 const dx=1,dy=160,dz=160*96,iso=.286,corner=[0,dx,dy,dx+dy,dz,dz+dx,dy+dz,dz+dx+dy],h=new Float32Array(8);
 const mass=new Float32Array(205000),sources=new Array(205000),field=new Int32Array(dz*96),vertices=new Int32Array(dz*96);
 const ids=new Uint32Array(mass.length),active=new Uint32Array(mass.length),surfaceIds=new Uint32Array(max);
 const stripes=new Float32Array(max),owners=new Array(max),sm=new Float32Array(max*3),weights=new Float32Array(max);
 function smooth(count,n){
 const arr=indices.array,v=pos.array;
 sm.fill(0,0,count*3);weights.fill(0,0,count);
 for(let i=0;i<n;i+=3){
 let a=arr[i]*3,b=arr[i+1]*3,c=arr[i+2]*3;
 weights[a/3]++;weights[b/3]++;weights[c/3]++;
 for(let k=0;k<3;k++){
 sm[a+k]+=v[b+k]+v[c+k];sm[b+k]+=v[a+k]+v[c+k];sm[c+k]+=v[a+k]+v[b+k]
 }
 }
 for(let i=0;i<count;i++)if(weights[i]){
 let w=.252/weights[i];for(let k=i*3;k<i*3+3;k++)v[k]=.496*v[k]+sm[k]*w
 }
 }
 function build(samples){
 let count=0,n=0,f=0,used=0;
 const step=config.refraction?(samples.length>780?.148:.118):samples.length<340?.133:.154;
 for(let p of samples){
 let x=p.x/step+80,y=p.y/step+13,z=p.z/step+48;
 let r=Math.max(1.69,p.r*(p.jar&&!p.jar.lab&&!p.jar.pitcher?2.12:p.jar?.dish?.series!=null?1.96:1.76)/step),rr=1/(r*r);
 for(let k=Math.ceil(z-r);k<=z+r;k++)for(let j=Math.ceil(y-r);j<=y+r;j++)for(let i=Math.ceil(x-r);i<=x+r;i++){
 if(i<2||j<2||k<2||i>157||j>93||k>93)continue;
 let t=1-((x-i)**2+(y-j)**2+(z-k)**2)*rr;if(t<=0)continue;
 let id=i+dy*j+dz*k,l=field[id];
 if(!l){if(f+1===mass.length)continue;l=++f;ids[l]=id;field[id]=l;mass[l]=0;sources[l]=p}
 mass[l]+=t*t*t
 }
 }
 for(let l=1;l<=f;l++)if(mass[l]>iso)for(let k=0;k<8;k++){
 let id=ids[l]-corner[k];if(!vertices[id]&&used<active.length){active[used++]=id;vertices[id]=-1}
 }
 for(let m0=0;m0<used;m0++){
 let id=active[m0],mask=0,col;
 for(let i=0;i<8;i++){let l=field[id+corner[i]];h[i]=mass[l];if(h[i]>iso){mask|=1<<i;col=sources[l]}}
 if(!mask||mask===255)continue;
 let a=0,b=0,c=0,m=0;
 for(let i=0;i<7;i++)for(let d=1;d<=4;d*=2){
 if(i&d)continue;let j=i+d;if((h[i]>iso)===(h[j]>iso))continue;
 let u=(iso-h[i])/(h[j]-h[i]);m++;a+=(i&1)+(d===1?u:0);b+=((i>>1)&1)+(d===2?u:0);c+=(i>>2)+(d===4?u:0)
 }
 if(!m)continue;
 pos.setXYZ(count,(id%dy-80+a/m)*step,(Math.floor(id/dy)%96-13+b/m)*step,(Math.floor(id/dz)-48+c/m)*step);
 finishAttr.setX(count,col.props?.look||0);stripes[count]=col.stripes||0;owners[count]=col.jar;rgb.setXYZ(count,col.c.r,col.c.g,col.c.b);surfaceIds[count]=id;vertices[id]=++count;if(count>=max)break
 }
 for(let a=0;a<count;a++){
 let id=surfaceIds[a],inside=mass[field[id]]>iso;
 for(let d=0;d<3;d++){
 let t=field[id+corner[1<<d]];if(inside===(mass[t]>iso))continue;
 let u=corner[1<<((d+1)%3)],v=corner[1<<((d+2)%3)];
 let b=vertices[id-u]-1,c=vertices[id-u-v]-1,e=vertices[id-v]-1;
 if(b<0||e<0||c<0||n+6>indices.count)continue;
 let arr=indices.array;arr[n++]=a;arr[n++]=inside?b:e;arr[n++]=c;arr[n++]=c;arr[n++]=inside?e:b;arr[n++]=a
 }
 }
 for(let i=1;i<=f;i++)field[ids[i]]=0;
 for(let i=0;i<used;i++)vertices[active[i]]=0;
 skin.visible=n>0;
 if(n){geo.setDrawRange(0,n);indices.count=n;pos.count=rgb.count=count;
 if(geo.attributes.normal)geo.attributes.normal.count=count;
 smooth(count,n);if(config.refraction||config.fineness>=3)smooth(count,n);
 if(config.fineness>=6)smooth(count,n);
 for(let i=0;i<count;i++)if(owners[i]){
 let xyz=localClip(owners[i],pos.getX(i),pos.getY(i),pos.getZ(i));pos.setXYZ(i,...xyz)
 }
 let hue=new T.Color();
 for(let i=0;i<count;i++)if(stripes[i]){
  let x=pos.getX(i),y=pos.getY(i);
  hue.setHSL(clock*(.055+stripes[i]*.049)+(y-(owners[i]?.y||0))*.91+x*.19+.071*sin(x*3-clock*2),1,.59,T.SRGBColorSpace);
  rgb.setXYZ(i,hue.r,hue.g,hue.b)
 }
 geo.computeVertexNormals();
 for(let a of [indices,pos,rgb,geo.attributes.normal]){a.clearUpdateRanges?.();a.addUpdateRange?.(0,a===indices?n:count*3)}
 finishAttr.clearUpdateRanges?.();finishAttr.addUpdateRange?.(0,count);finishAttr.needsUpdate=pos.needsUpdate=rgb.needsUpdate=indices.needsUpdate=true;
 indices.count=indices.array.length;pos.count=rgb.count=max}
 }
 if(table){
  
 skin.material.dispose();
 skin.material=new T.ShaderMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.FrontSide,uniforms:{screen:{value:null},size:gu.size,tick20:{value:0},optics:{value:false}},
 vertexShader:`attribute float finishId;varying float surface;varying vec3 N,C;varying float H;
 void main(){N=normalMatrix*normal;C=color;surface=finishId;H=.25;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:`varying float surface;uniform float tick20;varying vec3 N,C;varying float H;uniform vec2 size;uniform sampler2D screen;uniform bool optics;
 void main(){
 vec3 n=normalize(N);
 float f=pow(max(0.,1.-abs(n.z)),2.6);
 float depth=smoothstep(.00,.38,H);
 vec3 col=C*(.51+.33*depth-.26*n.x+.22*n.y);
 if(optics){
 vec2 uv=gl_FragCoord.xy/size;
 vec3 bg=texture2D(screen,clamp(uv-.015*n.xy,.001,.999)).rgb;
 col=mix(bg*mix(vec3(1.),C,.38),col,.35+.44*depth);
 }
 vec3 rv=reflect(vec3(0.,0.,-1.),n);
 col=mix(col,vec3(.39,.75,.85),f*.36);
 col+=.42*pow(max(0.,dot(n,normalize(vec3(-.34,.72,.72)))),44.);
 col+=.53*pow(max(0.,dot(n,normalize(vec3(.12,.98,.17)))),72.);
 col+=smoothstep(.963,1.,cos(11.*rv.x+3.*rv.z))*(.063+.25*f);
 col+=.31*pow(1.-abs(n.z),7.);
 if(surface>.5){
   if(surface<1.5)col=mix(col,C,.61)+.1+.48*f;
   else if(surface<2.5)col=mix(C,vec3(.012,.024,.044),smoothstep(.055,.34,f));
   else if(surface<3.5)col=mix(col,.5+.48*cos(vec3(0.,2.094,4.188)+gl_FragCoord.y*.087+n.x*1.6-tick20*1.74),.48);
   else{vec2 g=gl_FragCoord.xy*.066;col=C*(.52+.34*step(fract(g.x),fract(g.y))+.18*sin(floor(g.y)));}
 }
 gl_FragColor=vec4(col,clamp(.65+.2*f+.22*(1.-C.b),.61,.91));
 #include <colorspace_fragment>
 }`});

 }
 return {skin,build}
}
const sheet=metaballs(true);

// Screen-space fluid for free drops, streams and puddles. No readback.
// Two instanced passes accumulate the density and find the nearest depth.
function createScreenFluid(){
 if(!R.capabilities.isWebGL2)return null;
 let field=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:R.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType}),front=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
 front.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
 let cloud=new T.Scene(),g=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(2,2);
 g.index=quad.index;g.setAttribute('position',quad.getAttribute('position'));
 let centers=new T.InstancedBufferAttribute(new Float32Array(4096*4),4).setUsage(T.DynamicDrawUsage);
 let rgb=new T.InstancedBufferAttribute(new Float32Array(4096*3),3).setUsage(T.DynamicDrawUsage);
 let shape=new T.InstancedBufferAttribute(new Float32Array(4096*4),4).setUsage(T.DynamicDrawUsage);
 const look=new T.InstancedBufferAttribute(new Float32Array(4096),1).setUsage(T.DynamicDrawUsage);
 g.setAttribute('finishId',look);g.setAttribute('stretch',shape);
 g.setAttribute('centerRadius',centers);g.setAttribute('tint',rgb);
 const vs=`attribute float finishId;varying float fx;attribute vec4 stretch;attribute vec4 centerRadius;attribute vec3 tint;varying vec2 delta;varying vec3 C;varying float r;
 void main(){
 vec4 p=modelViewMatrix*vec4(centerRadius.xyz,1.);
 fx=finishId;delta=position.xy;C=tint;r=centerRadius.w;
 p.xy+=mat2(stretch.z,stretch.w,-stretch.w,stretch.z)*(delta*stretch.xy)*r*1.72;
 gl_Position=projectionMatrix*p;
 }`;
 const density=new T.ShaderMaterial({vertexShader:vs,depthWrite:false,depthTest:false,transparent:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendEquation:T.AddEquation,
 fragmentShader:`varying vec2 delta;varying vec3 C;
 void main(){
 float a=max(0.,1.-dot(delta,delta));a=a*a*(.73*a+.27)*.156;
 gl_FragColor=vec4(C*a,a);
 }`});
 const closest=new T.ShaderMaterial({vertexShader:vs,fragmentShader:`varying float fx;varying vec2 delta;varying float r;
 void main(){
 float h=dot(delta,delta);if(h>.68)discard;
 gl_FragDepth=gl_FragCoord.z-sqrt(max(.0,.44-h))*1.72*r/79.9;gl_FragColor=vec4(fx*.2,0.,0.,1.);
 }`});
 let batch=mesh(cloud,g,density);batch.frustumCulled=false;
 let uniforms={styleMap:{value:front.texture},tick20:{value:0},behind:{value:null},optical:{value:false},field:{value:field.texture},depth:{value:front.depthTexture},texel:{value:new T.Vector2()},fine:{value:.5}};
 gu.waterFront.value=front.depthTexture;gu.waterField.value=field.texture;
 let shader=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,vertexShader:`varying vec2 st;
 void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`uniform sampler2D field,depth,behind,styleMap;uniform float tick20;uniform bool optical;uniform vec2 texel;uniform float fine;varying vec2 st;
 float F(vec2 p){return texture2D(field,p).a;}
 void main(){
 vec4 f=texture2D(field,st);
 if(f.a<.039)discard;
 float z=texture2D(depth,st).r;if(z>.99)discard;gl_FragDepth=z;
 vec2 dx=vec2(texel.x,0.)*(1.9+fine),dy=vec2(0.,texel.y)*(1.9+fine);
 vec2 slope=vec2(F(st-dx)-F(st+dx),F(st-dy)-F(st+dy));
 vec2 tilt=vec2(0.);
 float zx=texture2D(depth,st+dx).r-texture2D(depth,st-dx).r;
 float zy=texture2D(depth,st+dy).r-texture2D(depth,st-dy).r;
 tilt=clamp(vec2(zx,zy)*138.,vec2(-.66),vec2(.66));
 vec3 n=normalize(vec3(slope/(.142+1.23*f.a)+tilt*.085,1.));
 vec3 col=clamp(f.rgb/max(.001,f.a),0.,1.);
 float rim=1.-smoothstep(.055,.185,f.a),shine=max(0.,dot(n,normalize(vec3(-.44,.55,.72))));
 float clearWater=smoothstep(.22,.62,col.b-col.r)*smoothstep(.15,.43,col.g);
 col=col*(.74+.21*n.y-.18*n.x+.23*rim);
 if(optical){
  vec3 bg=texture2D(behind,clamp(st-.011*n.xy,vec2(.001),vec2(.999))).rgb;
  vec3 through=bg*mix(vec3(1.),col,.21);
  col=mix(col,through,.22+.55*clearWater);
 }else col=mix(col,vec3(.34,.62,.75),clearWater*.54);

 col=mix(col,vec3(.64,.94,1.),.13*rim+.055);
 col+=.69*pow(shine,38.)+.28*rim*max(.0,n.y-.25*n.x);
 col+=.125*pow(max(0.,dot(n,normalize(vec3(.17,.43,.89)))),36.);
 float alpha=mix(clamp(.47+.25*f.a+.21*rim+.25*(1.-col.b),.46,.86),optical?.8:.45,clearWater)*smoothstep(.039,.086,f.a);
 col+=rim*.18*vec3(.61,.85,1.);
 float fx=floor(texture2D(styleMap,st).r*5.+.5);
 if(fx>.5){
   vec3 base=clamp(f.rgb/max(.001,f.a),0.,1.);
   if(fx<1.5){
    col=mix(col,base,.65)+.17*base+.42*rim+.075;
   }else if(fx<2.5){
    col=mix(mix(base,vec3(1.),.14*step(.67,n.y)),vec3(.014,.025,.054),smoothstep(.21,.62,rim));
   }else if(fx<3.5){
    float band=st.x*13.+st.y*9.+n.y*.28+.37*sin(18.*st.y+tick20)-tick20*.46;
    col=mix(col,.51+.45*cos(6.283*band+vec3(0.,2.094,4.188)),.53)+.25*rim;
   }else{
    vec2 grid=st*vec2(54.,28.);vec2 id=floor(grid);
    float face=step(fract(grid.x),fract(grid.y));
    col=base*(.53+.42*fract(sin(dot(id,vec2(34.15,71.3)))*1531.)+.25*face)+.28*rim+.06;
   }
   alpha=max(alpha,.91*smoothstep(.039,.072,f.a));
 }
 gl_FragColor=vec4(col,alpha);
 #include <colorspace_fragment>
 }`});
 let cover=mesh(scene,quad,shader);cover.frustumCulled=false;cover.renderOrder=3;cover.visible=false;
 let lastColor=new T.Color();
 function draw(list){
 let count=Math.min(list.length,4096);cover.visible=count>0;if(!count)return;
 let w=Math.max(96,Math.round(gu.size.value.x*(config.refraction?.91:.64)*(config.surfaceScale/100))),h=Math.max(64,Math.round(gu.size.value.y*(config.refraction?.91:.64)*(config.surfaceScale/100)));
 if(field.width!==w||field.height!==h){field.setSize(w,h);front.setSize(w,h);uniforms.texel.value.set(1/w,1/h)}
 uniforms.fine.value=1-detailScale();uniforms.tick20.value=clock;
 for(let i=0;i<count;i++){
 look.setX(i,list[i].props.look||0);let p=list[i],water=p.props.water,flat=!(locationId===5&&!onShelf(p.x,p.z))&&p.y<=lip+.16&&!p.basin&&!p.fall&&!overSink(p.x,p.z),jet=p.v< -1.65&&!flat&&!p.jar&&p.y>base+.19;
 let fine=config.level===2?.35:.18;
 let feed=p.feed>clock&&!p.jar&&!p.ice&&!flat&&(p.v< -3||p.jetUntil>clock);
 let width=feed?.64:jet?1-water*fine:flat?1.52:1;
 let height=feed?clamp(-p.v*.242,1.48,2.77):jet?1+Math.min(1.23,-p.v*.128):flat?Math.hypot(1.52*sin(angle),(.51-.21*water)*cos(angle)):1;
 if(feed){
  const dy=p.v*cos(angle)-p.w*sin(angle),speed=Math.hypot(p.u,dy)||.001;
  width=p.jetUntil>clock?.43:.61;
  height=clamp(speed*.024/Math.max(.05,p.r),.77,3.2);
  shape.setXYZW(i,width,height,-dy/speed,p.u/speed)
 }else shape.setXYZW(i,width,height,1,0);
 let front=p.basin?Math.max(0,p.z)*clamp((.55-angle)/.345,0,1):0;
 centers.setXYZW(i,p.x,flat?lip+(p.y-lip)*(.51-.23*water):p.y,p.z-front*.12,p.r*(locationId===4&&jet&&!feed?.69:1));rgb.setXYZ(i,p.c.r,p.c.g,p.c.b)
 }
 g.instanceCount=count;
 for(let a of [centers,rgb,shape,look]){a.clearUpdateRanges?.();a.addUpdateRange?.(0,count*a.itemSize);a.needsUpdate=true}
 R.getClearColor(lastColor);let alpha=R.getClearAlpha();R.setClearColor(0,0);
 batch.material=density;R.setRenderTarget(field);R.render(cloud,cam);
 batch.material=closest;R.setRenderTarget(front);R.render(cloud,cam);
 R.setRenderTarget(null);R.setClearColor(lastColor,alpha)
 }
 return {draw,cover,uniforms}
}
const screenFluid=createScreenFluid(),freeSamples=[];


const dynamicSamples=[];
const jetDrops=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshPhongMaterial({color:0x72c8f2,specular:0xd9fbff,shininess:95,opacity:.69,transparent:true,depthWrite:false}),192);
const dropVelocity=new T.Vector3(),dropDir=new T.Vector3(0,1,0);
jetDrops.count=0;jetDrops.frustumCulled=false;jetDrops.renderOrder=3;scene.add(jetDrops);
function drawDrops(){
 sheet.skin.material.uniforms.tick20.value=clock;jetDrops.count=0;dropBatch.count=0;sheet.skin.visible=false;dynamicSamples.length=freeSamples.length=0;
 drawColumns23();
 if(config.detail)for(let j of jars)if(!j.hasColumn23&&j.asleep&&!j.frozenMesh){
 let items=beads.filter(p=>p.jar===j&&p.r>=.087);
 if(items.length)bakeVessel(j,items)
 }
 for(let j of jars)if(j.frozenMesh?.userData.animated)j.frozenMesh.material.uniforms.timer.value=clock;
 sheet.skin.visible=false;
 for(let p of beads){
 if(p.jar?.hasColumn23)continue;
 if(p.jetUntil>clock&&!p.jar&&!p.ice&&(!p.basin||p.v< -3&&p.y>base+.28&&!draining)&&jetDrops.count<192){
  const speed=dropVelocity.set(p.u,p.v,p.w).length();
  if(speed>3.1&&!config.detail){
   mat.position.set(p.x,p.y,p.z);mat.quaternion.setFromUnitVectors(dropDir,dropVelocity.normalize());
   mat.scale.set(.046,clamp(speed*.025,.077,.32),.046);mat.updateMatrix();
   jetDrops.setMatrixAt(jetDrops.count++,mat.matrix);continue
  }
  if(speed<=3.1)p.jetUntil=0
 }
 if(locationId===5&&p.downPipe)continue;
 if(config.detail&&p.r>=.087&&p.y>-.79&&Math.abs(p.x)<8.71){
 if(locationId===5&&funnel.visible&&p.basin&&!p.ice&&foamUniforms.strength.value>.85&&p.y<2.12)continue;
 if(!p.jar&&screenFluid&&(beads.length>8||p.props.look||p.feed>clock||p.y<lip+.16)&&freeSamples.length<4096)freeSamples.push(p);else if(!p.jar?.frozenMesh)dynamicSamples.push(p);
 continue
 }
 if(dropBatch.count>=5000)continue;let i=dropBatch.count++;mat.position.set(p.x,p.y,p.z);
 let r=p.r*.82;mat.quaternion.identity();mat.scale.set(r,p.y<=lip+r&&!p.jar&&!p.basin?r*.63:r,r);mat.updateMatrix();
 dropBatch.setMatrixAt(i,mat.matrix);dropBatch.setColorAt(i,p.c);
 }
 if(dynamicSamples.length)sheet.build(dynamicSamples);screenFluid?.draw(freeSamples);
 if(jetDrops.count)jetDrops.instanceMatrix.needsUpdate=true;
 if(dropBatch.count)dropBatch.instanceMatrix.needsUpdate=dropBatch.instanceColor.needsUpdate=true
}

let awake=0,audioCtx,noiseTime=0;
function wake(t=2.6){awake=Math.max(awake,t);dirty=true}
// Short procedural foley plus one shared, filtered loop for continuously flowing water.
let soundBus,noiseBuf,streamGain,motorGain,fanGain,fanFilter,soundNext=0;
// Original loop library. Only the selected eight-second recording is synthesized.
const records=['Стеклянный сад','Гавань','Под водой','Часовая шкатулка','Летний дождь','Пузыри'];
let nowPlaying=null,audioRequest=0,lastTrack=null,lastClip=null;
function compose(id){
 const hz=24000,n=hz*8,buf=audioCtx.createBuffer(1,n,hz),out=buf.getChannelData(0);
 let seed=4141+id,rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function note(at,pitch,vol,decay,bend=0){
  let phase=0;
  for(let i=0;i<hz*decay*7;i++){
   let t=i/hz;phase+=TAU*pitch*(1+bend*(1-Math.exp(-t*14)))/hz;
   out[(i+Math.round(at*hz))%n]+=vol*(1-Math.exp(-t*165))*Math.exp(-t/decay)*(sin(phase)+.23*sin(phase*2.002)+.085*sin(phase*3.01))
  }
 }
 if(id===1||id===4){
  let low=0,slow=0;
  for(let i=0;i<n;i++){
   low+=((rnd()-.5)-low)*(id===1?.108:.41);slow+=(low-slow)*.023;
   out[i]=(low-slow)*(.157+(id===1?.104:.026)*cos(i*TAU*2/n))
  }
  for(let i=0;i<(id===4?130:14);i++)note(rnd()*8,375+rnd()*720,.009+rnd()*.012,.025,.42)
 }else if(id===5){
  for(let i=0;i<30;i++)note(rnd()*8,176+rnd()*390,.042+rnd()*.05,.039+rnd()*.045,1.32)
 }else{
  let score=[[0,7,14,16,19,14,7,4,-3,4,9,12,16,14,9,4],[],[-7,0,3,7,12,7,3,0,-5,2,7,10,14,10,7,2],[12,7,4,7,14,9,5,9,16,12,7,4,11,7,2,7]][id];
  score.forEach((v,i)=>{
   let f=(id===2?110:220)*2**(v/12);
   note(i*.5,f,.076,id===3?.168:.393);note(i*.5+.308,f,.017,.24);
   if(i%4===0)note(i*.5,f*(id===3?.25:.5),.055,.61)
  })
 }
 return buf
}
function trackStore(id,file){
 return new Promise((ok,no)=>{
  let open=indexedDB.open('sc-records',1);open.onupgradeneeded=()=>open.result.createObjectStore('audio');
  open.onerror=()=>no(open.error);open.onsuccess=()=>{
   let db=open.result,t=db.transaction('audio',file?'readwrite':'readonly'),s=t.objectStore('audio');
   let q=file?s.put(file,id):s.get(id);t.oncomplete=()=>{db.close();ok(q.result)};t.onabort=()=>{db.close();no(t.error)}
  }
 })
}
function stopDisc(){
 audioRequest++;let playing=nowPlaying;nowPlaying=null;
 if(!playing)return;
 let t=audioCtx.currentTime;playing.gain.gain.setTargetAtTime(0,t,.009);if(playing.src.buffer)playing.src.stop(t+.055)
}
function updateDisc(live){
 const b=live&&config.sound&&parts.find(p=>p.k===41&&p.powered&&!p.gone);
 if(!b){if(nowPlaying)stopDisc();return}
 if(b===nowPlaying?.b)return;
 stopDisc();let key=b.track??0,id=audioRequest;
 let src=audioCtx.createBufferSource(),gain=audioCtx.createGain();
 gain.gain.value=(b.loudness??60)*.01;src.connect(gain);gain.connect(soundBus);nowPlaying={b,src,gain};
 const play=buf=>{if(id!==audioRequest)return;lastTrack=key;lastClip=buf;src.buffer=buf;src.loop=true;src.start()};
 if(lastTrack===key)play(lastClip);
 else if(typeof key==='number')play(compose(key));
 else trackStore(key).then(d=>audioCtx.decodeAudioData(d)).then(play).catch(()=>{
  if(id===audioRequest){nowPlaying=null;b.powered=false;kitUI();say('Добавь аудиофайл ещё раз')}
 })
}
function soundPanel(b){
 dialog(false);$('title').textContent='Проигрыватель';
 $('copy').innerHTML='<div class="tracks"><label>Запись для повтора<select id="disc"></select></label><label>Свой звук до 8 МБ и 90 секунд<input id="uploadSound" type="file" accept="audio/*"></label><small id="discStatus">Файл останется на этом устройстве.</small><label class="tune">Громкость<input id="discGain" type="range" min="0" max="100"></label></div>';
 const list=$('disc'),status=$('discStatus'),toggle=$('ok');
 records.forEach((r,i)=>list.add(new Option(r,i)));
 if(typeof b.track==='string')list.add(new Option(b.trackName,b.track));
 list.value=b.track??0;$('discGain').value=b.loudness??60;
 toggle.textContent='Включить повтор';$('cancel').hidden=false;
 if(b.powered){let stop=document.createElement('button');stop.textContent='Остановить';stop.onclick=()=>{b.powered=false;stopDisc();$('modal').hidden=true;sync();wake()};status.after(stop)}
 $('uploadSound').onchange=async e=>{
  let f=e.target.files[0];if(!f)return;
  toggle.disabled=true;status.textContent='Проверяю запись…';
  let url=URL.createObjectURL(f);
  try{
   if(f.size>8388608)throw Error();
   let probe=new Audio();
   await new Promise((ok,no)=>{probe.onloadedmetadata=ok;probe.onerror=no;probe.preload='metadata';probe.src=url});
   if(!(probe.duration>0&&probe.duration<=90))throw Error();
   let data=await f.arrayBuffer(),buf=await audioCtx.decodeAudioData(data.slice(0));
   let key='local-'+Date.now();await trackStore(key,data);
   lastTrack=key;lastClip=buf;list.add(new Option(f.name,key));list.value=key;status.textContent='Запись готова · '+Math.ceil(buf.duration)+' с'
  }catch{status.textContent='Не удалось открыть. Попробуй короткий MP3 или WAV.'}
  finally{URL.revokeObjectURL(url);toggle.disabled=false}
 };
 toggle.onclick=()=>{
  if(!config.sound){status.textContent='Сначала включи звуки в настройках.';return}
  for(let p of parts)if(p.k===41)p.powered=false;
  b.track=list.value.startsWith('local-')?list.value:Number(list.value);b.trackName=list.selectedOptions[0].text;
  b.loudness=+$('discGain').value;b.powered=true;audioCtx.resume();stopDisc();$('modal').hidden=true;audioUpdate();sync();wake()
 }
}


const clipCache22=new Map(),lastClip22={},nextClip22={};
function play22(k,volume=.25){
 if(!config.sound||!audioReady()||document.hidden||windowInactive)return;
 const a=audioCtx,now=a.currentTime;if(nextClip22[k]>now)return;
 nextClip22[k]=now+(k==='click'?.06:.11);
 const n=lastClip22[k]=((lastClip22[k]??0)+1+(rand()<.5?1:0))%3,id=k+n;
 if(!clipCache22.has(id)){
  const bytes=Uint8Array.from(atob(samples22[k][n]),c=>c.charCodeAt(0));
  clipCache22.set(id,a.decodeAudioData(bytes.buffer).catch(()=>null))
 }
 clipCache22.get(id).then(buffer=>{
  if(!buffer||audioCtx!==a||a.currentTime-now>.33||!config.sound||document.hidden||windowInactive)return;
  const src=a.createBufferSource(),gain=a.createGain();src.buffer=buffer;src.playbackRate.value=.965+rand()*.07;
  gain.gain.value=volume;src.connect(gain);gain.connect(soundBus);src.onended=()=>{src.disconnect();gain.disconnect()};src.start()
 })
}
document.addEventListener('click',e=>{if(e.target.closest?.('button'))play22(['lid','mode','power'].includes(e.target.id)?'switch':'click',.13)},true);

function audioReady(){
 if(!audioCtx||audioCtx.state!=='running')return false;
 let a=audioCtx;
 if(!soundBus){
 soundBus=a.createGain();soundBus.connect(a.destination);
 noiseBuf=a.createBuffer(1,a.sampleRate*1.6|0,a.sampleRate);
 let data=noiseBuf.getChannelData(0);
 for(let i=0;i<data.length;i++)data[i]=(rand()*2-1)*(.78+.14*sin(i*.00041)+.075*sin(i*.00066));
 let src=a.createBufferSource(),f=a.createBiquadFilter();src.buffer=noiseBuf;src.loop=true;f.type='bandpass';f.frequency.value=1130;f.Q.value=.74;
 streamGain=a.createGain();streamGain.gain.value=0;src.connect(f);f.connect(streamGain);streamGain.connect(soundBus);src.start();
 let motor=a.createOscillator(),mf=a.createBiquadFilter();motor.type='sawtooth';motor.frequency.value=91;mf.frequency.value=390;
 motorGain=a.createGain();motorGain.gain.value=0;motor.connect(mf);mf.connect(motorGain);motorGain.connect(soundBus);motor.start();
 const air=a.createBufferSource();air.buffer=noiseBuf;air.loop=true;
 fanFilter=a.createBiquadFilter();fanFilter.type='lowpass';fanFilter.frequency.value=1040;
 fanGain=a.createGain();fanGain.gain.value=0;air.connect(fanFilter);fanFilter.connect(fanGain);fanGain.connect(soundBus);air.start()
 }
 return true
}
let busState='',flowUntil=0,drainUntil=0,windowInactive=false;
let nextRippleSound=0;
function flowSound(){
 if(flowUntil<performance.now())play22("pour",.23);flowUntil=performance.now()+155;
 if(clock>nextRippleSound&&config.sound){nextRippleSound=clock+.26+rand()*.52;let f=136+rand()*224;tone(f,.081+rand()*.069,f*(1.56+rand()),.008+rand()*.008)}
}
function silenceLoops(){stopDisc();
 flowUntil=drainUntil=0;busState='';
 if(!audioCtx)return;
 for(let node of [streamGain,motorGain,fanGain])if(node){
  node.gain.cancelScheduledValues(audioCtx.currentTime);
  node.gain.setTargetAtTime(0,audioCtx.currentTime,.009)
 }
}
function audioUpdate(){
 if(!audioReady())return;
 let live=playing&&!windowInactive&&!document.hidden&&!document.querySelector('.veil:not([hidden])');
 updateDisc(live);let now=performance.now(),water=live?(now<flowUntil?.076:now<drainUntil?.048:0):0;
 let motor=live?(spinning?.026:rig.on||heatOn?.014:0):0;
 let gain=config.sound?config.gain*.01:0,fanSpeed=live&&config.sound&&blowing()?hand.airSpeed:0,key=[water,motor,gain,fanSpeed].join();
 let t=audioCtx.currentTime;
 if(key!==busState){
  fanGain.gain.setTargetAtTime(fanSpeed*.064,t,.054);fanFilter.frequency.setTargetAtTime(615+fanSpeed*448,t,.073);
  busState=key;motorGain.gain.setTargetAtTime(motor,t,.045);soundBus.gain.setTargetAtTime(gain,t,.024)
 }
 // Each pulse expires on the audio clock even if the next animation frame never arrives.
 if(water||streamGain.gain.value>.0001){
  let g=streamGain.gain;
  if(water){g.cancelScheduledValues(t);g.setTargetAtTime(water,t,.036);g.setTargetAtTime(0,t+.155,.026)}
 }
}
window.addEventListener('focus',()=>{windowInactive=false});
window.addEventListener('pagehide',silenceLoops);
document.addEventListener('visibilitychange',()=>{if(document.hidden){abortGrab();silenceLoops()}});


// Short resonances mixed with a separate attack. No source used here is looped.
function contactSound(o,speed,tool,jar){
 const k=hull(o)||fit(o)?'wood':jar&&!o.device?'glass':tool||o.k===18||o.k===3||o.k===9?'metal':jelly(o)||o.k===27||o.k===6?'pop':o.film>.08?'pour':'land';play22(k,.41*clamp(speed/8,.29,1))
}
function textureSound(kind,strength=.5){
 if(!config.sound||!audioReady())return;
 let a=audioCtx,t=a.currentTime;if(t<soundNext)return;soundNext=t+.065;play22(kind==='splash'?'pour':kind==='snap'?'snap':'cloth',.38*strength);
 let [freq,q,length,vol]=kind==='scrape'?[3050,1.7,.17,.13]:kind==='snap'?[1840,.73,.079,.18]:[995,.78,.28,.13];
 let src=a.createBufferSource(),filter=a.createBiquadFilter(),amp=a.createGain();
 freq*=.74+rand()*.4;length*=.79+rand()*.45;vol*=.77;
 if(kind==='splash'){let pitch=157+rand()*184;tone(pitch,.122,pitch*2.14,strength*.049)}
 if(kind==='snap')tone(239+rand()*96,.088,89,.021);
 src.buffer=noiseBuf;filter.type='bandpass';filter.frequency.setValueAtTime(freq,t);filter.frequency.exponentialRampToValueAtTime(freq*.44,t+length);filter.Q.value=q;
 amp.gain.setValueAtTime(.0001,t);amp.gain.linearRampToValueAtTime(vol*strength,t+.008);amp.gain.exponentialRampToValueAtTime(.0001,t+length);
 src.connect(filter);filter.connect(amp);amp.connect(soundBus);src.start(t,rand()*.65,length)
}
function tone(hz=560,dur=.085,end=750,amp=.045){
 if(!config.sound||!audioReady())return;
 audioUpdate();let a=audioCtx,t=a.currentTime;
 let variation=.945+rand()*.108;hz*=variation;end*=variation;dur*=.94+rand()*.22;amp*=.77;
 for(let f of [1,2.004]){
 let g=a.createGain(),o=a.createOscillator(),d=dur/(f===1?1:1.75);
 o.connect(g);g.connect(soundBus);o.frequency.setValueAtTime(hz*f,t);o.frequency.exponentialRampToValueAtTime(end*f,t+d);
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(amp*(f===1?1:.21),t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.start();o.stop(t+d)
 }
}
document.addEventListener('visibilitychange',audioUpdate);


const C=CANNON,V=(x=0,y=0,z=0)=>new C.Vec3(x,y,z),bodies=new Map();
let world,displacement=0,selected=null,erase=false,locationId=0;
function resetWorld(){
 bodies.clear();displacement=0;world=new C.World({gravity:V(0,-gravity22(),0),allowSleep:true});
 world.broadphase=new C.SAPBroadphase(world);world.solver.iterations=real?17:11;
 Object.assign(world.defaultContactMaterial,{friction:.71,restitution:.042,contactEquationStiffness:1e6,contactEquationRelaxation:4});
 const floorMaterial=new C.Material({friction:.98,restitution:.03});const slab=(x,y,z,w,h,d,az=0,ax=0)=>{
 let b=new C.Body({material:floorMaterial,mass:0,position:V(x,y,z),shape:new C.Box(V(w,h,d))});
 b.quaternion.setFromEuler(ax,az,0,'YXZ');world.addBody(b)
 };
 if(locationId===5)return toiletColliders(slab);
 if(locationId===4){
  slab(0,.134,0,4.47,.138,1.96);
  for(let f of [-1,1]){
   slab(f*6.395,lip-.16,0,1.16,.16,3.24);
   slab(f*5.01,1.246,0,2.29,.99,.124,pi/2,.27*f);
   slab(0,1.246,2.34*f,4.95,1,.125,0,.135*f);
   for(let h of [-1,1])slab(f*4.83,1.25,h*1.97,.74,1,.137,h*f*.63,.12*h)
  }
  slab(-4.46,lip+.91,-2.62,.24,.91,.24);return
 }
 if((locationId===3||locationId===6)){slab(0,lip-.16,0,7.56,.16,4.35);return}
 if(locationId===1){
 slab(0,.134,0,3.04,.138,3.04);
 for(let f of [-1,1]){
 slab(5.3*f,lip-.15,0,2.26,.15,4.35);
 slab(0,lip-.15,3.7*f,3.05,.15,.66);
 slab(3.043*f,1.226,0,3.055,.97,.131,pi/2,.091*f);
 slab(0,1.226,3.043*f,3.055,.97,.131,0,.091*f)
 }
 slab(-1.28,lip+.91,-3.62,.24,.91,.24);return
 }
 for(let i of [-1,1]){
 slab(i*5.045,lip-.16,0,2.52,.16,4.35);
 slab(0,lip-.16,i*3.436,2.54,.16,.915)
 }
 slab(0,.1,0,1.42,.155,1.42);
 for(let i=0;i<20;i++){
 let a=i*TAU/20,x=sin(a),z=cos(a);
 slab(x*3.02,lip-.156,z*3.02,.58,.155,.559,a);
 for(let [[r,h],[r1,h1]] of [[[1.22,.25],[1.75,.52]],[[1.75,.52],[2.12,1.19]],[[2.12,1.19],[2.46,2.18]]]){
 let slope=Math.atan2(h1-h,r1-r),dist=(r+r1)*.5+.11*sin(slope);
 slab(x*dist,(h+h1)*.5-.11*cos(slope),z*dist,r1*.166,.11,Math.hypot(h1-h,r1-r)*.51,a,-slope)
 }
 }
 slab(-1.28,lip+.91,-2.62,.24,.91,.24);
}
function isSolid(o){return o.k===3||o.k===5||o.k===6||o.k===9||o.k>=12}
function attach(o){
 const tool=o===hand,jar=o.id!==undefined,r=o.r,h=o.h,a=tool||jar?o.a:o.rot||0,off=tool?(mode===7?.3:mode>=4?1.39:1.75):0;
 let b=new C.Body({mass:tool?1.05:jar?(o.pitcher?2.16:1.12):Math.max(.069,6*r*r*r),position:V(o.x-sin(a)*off,o.y+cos(a)*off,o.z||0),linearDamping:.28,angularDamping:.77,sleepSpeedLimit:.103,sleepTimeLimit:.45});
 b.quaternion.copy(pose21(o,a));if(off&&o.pitch){let p=world21(o,0,off,0);b.position.set(p.x,p.y,p.z)}b.angularFactor.set(0,0,1);
 function box(x,y,w,h,d,z=0){b.addShape(new C.Box(V(w,h,d)),V(x,y-off,z))}
 function sphere(x,y,r){b.addShape(new C.Sphere(r),V(x,y-off,0))}
 if(tool){
 if(mode===3){box(0,2.4,.954,.479,.48);box(.105,3.239,.782,.435,.219);for(let f of [-1,1]){box(.402*f-.06,.58,.263,.485,.26);box(.4*f-.06,1.52,.083,.46,.083)}}
 else if(mode===2){box(0,.19,.427,.155,.33);box(0,1.23,.09,.9,.09,-.21);box(0,2.855,.195,.916,.19)}
 else if(mode===6){box(0,1.53,.125,1.03,.125);sphere(0,2.88,.34);box(0,.26,.05,.255,.05)}
 else if(mode===DRYER){box(.03,.615,.212,.609,.212);box(.055,1.58,.587,.492,.492);box(-.884*o.facing,1.276,.61,.258,.28)}
 else if(mode===21){box(0,1.83,.34,.56,.295);box(0,.93,.184,.41,.186);box(0,.28,.076,.26,.076);box(0,2.53,.54,.2,.13)}
 else if(mode>=13){box(0,1.9,.18,1.23,.17);sphere(0,.35,[.38,.29,.26,.12,.17,.34,.29,.39][mode-13])}
 else if(mode>=10){box(0,2.1,.29,1.08,.29);box(0,.68,.14,.24,.14)}
 else if(mode===7)box(0,.29,.68,.29,.42)
 else if(mode===8){box(0,.88,.327,.83,.082);box(0,2.36,.215,.7,.21)}
 else if(mode===9){sphere(0,.24,.231);box(0,1.71,.132,1.37,.13)}
 else if(mode===4){box(0,.14,.735,.138,.72);box(0,1.58,.15,1.3,.15);box(0,2.9,.75,.21,.3)}
 else if(mode===5){box(0,1.17,.54,1.16,.094);box(0,2.86,.24,.56,.14)}
 else{
 {sphere(0,.415,mode===2?.35:.415);if(mode===1)sphere(0,.89,.417)}
 box(0,1.38,mode===0?.19:.097,.83,.15);
 box(0,2.876,mode===3?.34:.229,.916,.227)
 }
 }else if(jar){
 let f=o.pitcher||o.lab?1:o.index===3?1:.66;
 if(o.index===14){box(0,-h*.925,r,.075,r);for(let n of [-1,1]){box(r*.94*n,0,.045,h,r);box(0,0,r,h,.045,r*.94*n)}}else if(o.dish){
 let openR=o.dish.p.at(-1)[0]*r,baseR=o.dish.p[0][0]*r;
 box(0,-.91*h,.81*baseR,.09*h,.81*baseR);
 for(let i=0;i<10;i++){
 let t=TAU*i/10,rad=(openR+baseR)*.5;
 let q=new C.Quaternion();q.setFromEuler(-Math.atan2(openR-baseR,1.8*h),t,0,'YXZ');
 b.addShape(new C.Box(V(.327*rad,Math.hypot(.914*h,(openR-baseR)*.5),.041)),V(rad*sin(t),0,rad*cos(t)),q)
 }
 if(o.index===11)box(.879,0,.225,.45,.12)}else if(o.device){box(0,-.078,1.014,.72,.54);box(0,.729,.77,.24,.167)}
 else if(o.lab){box(0,0,r,.997*h,r);if(o.index===5)box(0,-.996,.375,.073,.355)}
 else{
 box(0,-.17*h,.93*r,.738*h,.91*r*f);box(0,-.94*h,.68*r,.06*h,.67*r*f);
 box(0,.762*h,(o.pitcher?.56:.4)*r,.22*h,r*f*.56);
 if(o.pitcher){box(1.035,1.09,.432,.098,.13);box(1.64,.456,.133,.62,.12);box(1.17,-.364,.247,.094,.125);box(-.654,1.309,.21,.09,.13)}}
 }else{
 if(o.art?.form22==='bar')box(0,0,r*1.35,r*.41,r*.82);else if(o.model&&myShapes.has(o.model)){const [x,y,z]=myShapes.get(o.model).half;box(0,0,x*r,y*r,z*r)}else if(hull(o))box(0,0,.963,.223,o.modules.includes(38)?.719:.46);else if(o.k===41)box(0,0,.74,.47,.3);else if(o.outline)b.addShape(chipShape(o));else if(jelly(o))b.addShape(softHull(o));else if(o.k===18)box(0,0,r*.84,r*.84,r*.84)
 else if(isSoap(o.k)){let size=soapSizes[o.k];box(0,0,r*size.x,r*size.y,r*size.z)}
 else sphere(0,0,r);
 b.velocity.set(o.u||0,o.v||0,o.w||0)
 }
 b.updateMassProperties();world.addBody(b);
 if(isSoap(o.k)&&!jar)b.material=new C.Material({friction:.71,restitution:.03});
 o.recut=false;b.owner=o;
 const rec={b,tool,jar,r,off,mode,touch:false,squash:o.squash,wet:o.wet||0};bodies.set(o,rec);
 b.addEventListener('collide',e=>{
 let speed=Math.abs(e.contact.getImpactVelocityAlongNormal());
 if(!jar&&!tool&&speed>3.1&&speed>(o.impact||0)){
 o.impact=speed;let f=e.contact.bi===b?1:-1;o.hx=f*e.contact.ni.x;o.hy=f*e.contact.ni.y
 }
 if(speed>2.65&&clock-noiseTime>.14){noiseTime=clock;contactSound(o,speed,tool,jar)}
 });
 return rec
}
function clampJar(j){j.tx=clamp(j.tx,-11,11);j.ty=clamp(j.ty,.22,6.85)}
function discard(o){
 if(!o)return;tone(248,.116,98,.018);
 if(padHold?.o===o)padHold=null;if(held?.item===o){held=null;fingers.clear();resetTransfer()}
 if(auto?.j===o)stopAuto();detachRig(o);
 if(o===hand){heatOn=false;hand.enabled=false;spinning=false;hand.slider=false;hand.x=hand.tx=40}
 else if(o.id!==undefined){
 emptyJar(o);releaseModel(o);jars.splice(jars.indexOf(o),1);jars.forEach((v,i)=>v.id=i)
 }else o.gone=true;
 if(selected===o)selected=null;
 active=selected?.id??-1;sync();wake()
}
function outside(x,y,z){return y< -3.1||y>11.2}

function stopAuto(){
 if(!auto)return;let j=auto.j;if(j.pump){j.closed=true;j.recapping=true;tone(365,.14,265)}auto=null;sync();wake()
}
function serve(){
 tone(290,.12,520,.023);
 if(auto){stopAuto();return}
 let j=jars[active];if(!j||j.device)return;if(!j.cargo?.length&&j.volume<(real?.002:.0000001)&&!j.infinite){if((!j.lab||j.dish?.series!=null||j.name===vessels[7])&&!j.pitcher)refill();else say(real?'Пусто · подставь под кран':'Пусто · добавь жидкость или включи безлимит');return}
 flat21(j);if(j.pump){j.recapping=false;j.pumping=0;tone(286,.2,690)}j.closed=!!j.pump;auto={j,time:0,dose:0,side:Math.sign(j.x)||1,start:j.x,origin:{x:j.x,y:j.y,z:j.z}};sync();wake(4)
}
function guide(dt){
 if(!auto)return;
 const {j,side,start}=auto;
 if(j.pump){if((j.unscrew||0)<1){j.unscrew=Math.min(1,(j.unscrew||0)+dt*1.65);return}j.closed=false}
 const t=auto.time+=dt;j.tz=0;

 if(auto.back!==undefined){
 const u=t-auto.back,o=auto.origin;
 j.ta=0;j.ty=u<.3?Math.max(4.85,j.y):u<1.46?Math.max(4.9,o.y):o.y;
 j.tx=u<.31?side*1.14:o.x;j.tz=u<.31?0:o.z;
 if(u>2.25||u>1.59&&Math.hypot(j.x-o.x,j.z-o.z,j.y-o.y)<.06)stopAuto();return
 }
 j.ty=4.55;j.tx=t<.36?start:side*(j.pitcher?1.18:1.21);j.ta=side*(j.pump?1.92:2.55)*clamp((t-.75)/.57,0,1);
 if((!j.cargo?.length&&j.volume<.0000001&&!j.infinite)||j.infinite&&t>1.91||t>(j.cargo?.length?10:3.7))auto.back=t
}
function mechanics(dt){
 guide(dt);
 const live=new Set(jars);if(hand.enabled)live.add(hand);for(let p of parts){
 if(draining&&p.in&&p!==held?.item&&p.r<(isSoap(p.k)?.175:.306)&&p.y<base+.44&&p.x*p.x+p.z*p.z<.132)p.downPipe=true;
 if(p.downPipe){p.v=Math.min(-1.3,p.v-17*dt);p.x=locationId===5?-.98*clamp(.24-p.y,0,1):p.x*.86;p.z*=.86;p.y+=p.v*dt;p.gone=p.y< -3.1;wake(.25)}
 else if(isSolid(p)&&!p.gone)live.add(p)
 }
 for(let [o,r] of bodies)if(!live.has(o)||(r.tool&&r.mode!==mode)||(!r.jar&&!r.tool&&(o.recut||Math.abs(o.r-r.r)>.035||Math.abs(o.squash-r.squash)>.062))){
 world.removeBody(r.b);bodies.delete(o)
 }
 let displaced=0;
 for(let o of live){
 let rec=bodies.get(o)||attach(o),{b,tool,jar,off}=rec,v=b.velocity,p=b.position;
 o.contact=false;if(!jar&&!tool&&isSoap(o.k)){b.material.friction=mix(.75,.053,o.film||0);b.linearDamping=mix(.32,.095,o.film||0)}
 let touch=padHold?.o===o||held?.item===o||auto?.j===o||o.guideUntil>clock||(tool&&topView&&hand.slider);
 if(touch!==rec.touch){
 b.wakeUp();b.fixedRotation=touch;b.updateMassProperties();rec.touch=touch;
 if(!touch){v.scale(.7,v);b.angularVelocity.z=0;if(!jar&&!tool){o.impact=0;o.stress=0}}
 }
 let rad=tool?.38:hull(o)?.238:o.r,cen=o.y+(tool?.28:0),z=o.z||0;
 let wet=0;
 if(volume>.003&&basinDist(o.x,z)<radius(level)){
  let surface=height(o.x,z);
  if(hull(o)){
   // Read the water line on either side of the hull, outside the displaced volume.
   let waterLine=(height(o.x,z-.65)+height(o.x,z+.65))*.5;
   rec.line=mix(rec.line??waterLine,waterLine,.2);
   surface=Math.max(surface,rec.line+.035)
  }
  wet=clamp((surface-cen+rad)/(rad*2),0,1)
 }
 displaced+=wet*rad*rad*(jar?.121:rad*.29);
 let change=wet-rec.wet,spd=Math.hypot(v.x,v.z);
 if(Math.abs(change)>.012||wet>.02&&spd>.29){
 let impact=clamp(change*rad*.72+spd*wet*rad*.012,-.15,.22);
 ripple(o.x,z,impact);ripple(o.x-v.x*.047,z-v.z*.047,-impact*.47);
 vx+=v.x*wet*rad*.007;vz+=v.z*wet*rad*.007;energy=Math.min(1,energy+Math.abs(impact)*2.7);wake(.65)
 }
 if(wet>.09&&rec.wet<=.09&&v.y< -1.35){textureSound("splash",clamp(-v.y*.1,.18,.79));spray(o.x,z,-v.y,rad);tone(126,.094,282,.021)}
 rec.wet=o.wet=wet;
 if(touch){
 b.wakeUp();let a=tool||jar?o.a:o.rot||0,da=Math.atan2(sin(o.ta-a),cos(o.ta-a));
 let w=clamp(da*22,-9,9),na=a+w*dt;
 b.angularVelocity.set(0,0,w);
 const dv=tiltV.set(0,off,0).applyQuaternion(pose21(o,na));let ux=(o.tx-p.x+dv.x)*23,uy=(o.ty-p.y+dv.y)*23,uz=((o.tz??z)-z+dv.z)*23;
 let s=Math.min(1,13/(Math.hypot(ux,uy,uz)||1));
 v.set(ux*s,uy*s+.14,uz*s);
 if(Math.abs(da)>.001||Math.hypot(ux,uy,uz)>.11)wake(.12)
 }else{
 if(hull(o))sail(o,b,v,dt,wet);
 let buoy=hull(o)?(o.k===33?2.96:2.37)+(o.modules.includes(38)?.85:0)-(o.modules.includes(39)?.91:0):jar?.31:tool?.34:[5,9,15,16,17].includes(o.k)?1.7:o.k===3?.43:.77;
 if(!jar&&o.art?.traits)buoy=o.art.traits.float?1.95:.34;
 if(real&&jar&&!o.device){
  // Air trapped by a cap displaces water. Filling a flask makes it sink.
  let density=1-.12*(liquidProps.oil||0)+.29*(liquidProps.syrup||0);
  buoy=clamp(density*(.28+o.limit*(o.closed?1:o.volume*.52))/(b.mass||1),.18,2.4)
 }
 if(wet){
 if(Math.abs(change)>.02||energy>.19)b.wakeUp();
 let pull=liquidProps.magnet*.15;
 b.force.set((-current*z*32-o.x*pull*6)*wet*b.mass,17*wet*buoy*b.mass,(current*o.x*32-z*pull*6)*wet*b.mass);
 v.scale(Math.exp(-dt*wet*(2.5+gel*5+liquidProps.stick*5)),v)
 }
 b.angularDamping=wet>.09?.97:.82;
 if(v.lengthSquared()>.025||Math.abs(b.angularVelocity.z)>.1)wake(.35)
 }
 }
 // Mutual attraction is applied only to pairs in contact with a magnetic mixture.
 if(liquidProps.magnet>.02){
 let group=[...bodies.values()].filter(r=>r.wet>.15&&!r.jar&&!r.tool);
 for(let i=1;i<group.length;i++)for(let j=0;j<i;j++){
 let a=group[i],b=group[j],d=a.b.position.vsub(b.b.position),len=d.length();
 if(len>=3.65||len<a.r+b.r+.018)continue;
 let force=liquidProps.magnet*.39*dt/(len*(.35+len*len));
 for(let sign of [1,-1]){
 let t=sign===1?b:a;if(t.touch)continue;
 t.b.wakeUp();t.b.velocity.x+=d.x*sign*force*32;t.b.velocity.z+=d.z*sign*force*32
 }
 }
 }
 if(real)for(let j of jars){
  const b=bodies.get(j)?.b;if(!b||!b.mass)continue;
  const weight=(j.pitcher?2.16:j.lab?1.12:.34)+j.volume*j.limit*(1-.12*(j.props.oil||0)+.29*(j.props.syrup||0));
  if(Math.abs(b.mass-weight)>.012){b.mass=weight;b.updateMassProperties()}
 }
 let n=!real&&config.budget&&bodies.size>24?1:real?(config.level===0?2:config.level===2?4:3):config.level===0?1:config.level===2?3:2;
 for(let i=0;i<n;i++){
 if(i)for(let {b,wet,touch,tool,jar} of bodies.values())if(wet&&!touch)b.force.y=17*b.mass*b.lift;
 if(!i)for(let {b} of bodies.values())b.lift=b.force.y/(17*b.mass||1);
 world.step(dt/n);
 for(let c of world.contacts){
 for(let f of [-1,1]){
 let b=f===1?c.bi:c.bj,o=b.owner;
 if(!o||o.id!==undefined||o===hand)continue;
 if(!o.impact&&(!o.contact||Math.abs(c.ni.y)>Math.abs(o.hy||0))){o.hx=c.ni.x*f;o.hy=c.ni.y*f}
 o.contact=true
 }
 }
 }
 for(let [o,{b,tool,jar,touch,off}] of bodies){
 let v=b.velocity,p=b.position,q=b.quaternion,a=2*Math.atan2(q.z,q.w);
 if(o.pitch||o.spinY){const t=tiltQ.copy(q).multiply(tiltInv.setFromEuler(tiltEuler.set(o.pitch||0,o.spinY||0,0,'ZXY')).invert());a=2*Math.atan2(t.z,t.w)}
 b.angularVelocity.x=b.angularVelocity.y=0;b.angularVelocity.z=clamp(b.angularVelocity.z,-10,10);
 q.copy(pose21(o,a));let dv=tiltV.set(0,off,0).applyQuaternion(tiltQ);
 o.x=p.x-dv.x;o.y=p.y-dv.y;o.z=p.z-dv.z;
 if(tool||jar){o.a=a;o.vx=v.x;o.vy=v.y;o.vz=v.z}
 else {o.u=v.x;o.v=v.y;o.w=v.z;o.rot=a;o.in=overSink(o.x,o.z)}
 if(!touch&&outside(o.x,o.y,o.z))discard(o);
 if(!touch&&(Math.abs(o.x)>7.54||Math.abs(o.z)>4.37)&&o.y<lip+.5)wake(.45);
 }
 displacement=mix(displacement,displaced,.19);
 
}

function updateJars(dt){
 for(let j of jars){
 if(j.device)continue;
 if(j.pump&&j.recapping){j.unscrew=Math.max(0,(j.unscrew||0)-dt*1.9);if(!j.unscrew)j.recapping=false;wake(.17)}
 j.open=mix(j.open,j.closed?0:1,.24);
 
 

 if(j.pumping>0){
 j.pumping=Math.max(0,j.pumping-dt);j.open=sin(j.pumping/.46*pi);
 if(j.pumping>0&&clock>=(j.nextPump||0)){
 j.nextPump=clock+.039;let d=extract(j,unit);
 if(d){flowSound();const a=world21(j,.42,j.h*1.15,0),drop=emit(d,a.x,a.y,a.z,0,1,d.c,d.amount),v=tiltV.set(3.9,-.8,0).applyQuaternion(pose21(j));drop.u=v.x;drop.v=v.y;drop.w=v.z}
 }
 }
 }
}

let motionClock=0,rotorAngle=0;
function step(dt){
 motionClock+=dt*energy;if(spinning)rotorAngle+=dt*22;clock+=dt;awake=Math.max(0,awake-dt);
 let lastX=hand.x,lastY=hand.y,lastZ=hand.z;
 if(!real&&!film)chaosStep();moveSlime();if(heatOn)wake(.2);mechanics(dt);artistStep();pipetteFlow();updateJars(dt);flowTap(dt);showerStep();wash(dt);pourFinger();processRig(dt);blowAir(dt);kitchenToolStep();stepBeads(dt);cargoStep(dt);if(parts.length)indexWater();
 let dx=hand.x-lastX,dz=hand.z-lastZ,dy=hand.y-lastY;
 let hx=hand.x-basin.x,hy=hand.y-basin.y;
 let speed=hand.enabled?clamp((Math.hypot(dx,dz,dy)-.002)*7,0,1):0,wet=hy<height(hx,hand.z)+.05&&overSink(hx,hand.z)&&volume>.001;
 let mixer=(mode===3||mode===14)&&spinning,force=wet?(mixer?1:speed):0;
 
 if(force>.035){
 if(clock>(hand.sfx||0)){hand.sfx=clock+.29;textureSound("splash",.31)}
 let rate=mixer?.14:clamp((hx*dz-hand.z*dx)*.5,-.17,.17)+speed*.031;
 rotation=(rotation+rate)%TAU;contrast*=1-force*.014;vortex=Math.min(1,vortex+force*.043);
 vx+=dx*.13;vz+=dz*.13;energy=Math.min(.99,energy+force*.095);impactX=hx;impactZ=hand.z;
 if((mode===1||mixer||speed>.5)&&liquidProps.froth>.018&&parts.length<480&&clock-foam>.063){
 froth(hx,level,hand.z,dye,3);foam=clock;tone(490+rand()*260,.065,920,.015)
 }
 }
 if(!film)kitchenReactions(force);if(!real&&!film)resolveMagic(force*dt);magicTime=Math.max(0,magicTime-dt);
 let drag=Math.exp(-dt*(3.25+gel*2));
 vx=(vx-slopeX*83*dt)*drag;vz=(vz-slopeZ*83*dt)*drag;
 slopeX=clamp(slopeX+vx*dt,-.14,.14);slopeZ=clamp(slopeZ+vz*dt,-.14,.14);
 current*=Math.exp(-dt*2.7);if(Math.abs(current)<.00005)current=0;vortex*=.96;energy*=.956;phase+=dt*11;
 let count=parts.length;
 for(let i=0;i<count;i++){
 let p=parts[i];if(p.air){
  p.y+=dt*(1.15+p.r);p.x+=dt*.44*sin(clock*2+p.a);p.r+=dt*.018;wake(.18);
  if(clock>=p.expire||p.y>6.58){p.gone=true;play22('pop',.24)}continue
 }
 if(p.downPipe||captureGrain(p))continue;powerContact(p);if(p.gone)continue;shave(p,dt);materialStep(p,dt);if(p.gone||held?.item===p)continue;let x=p.x-(p.in?hx:hand.x),z=p.z-hand.z,d=Math.hypot(x,z)||.001;
 let float=p.in&&volume>.0001&&(p.art?.traits?p.art.traits.float:[4,5,7,9,10,11,15,16,17].includes(p.k)||p.additive>=42&&pantry[p.additive-42]?.[7]?.float);
 let floor=(Math.abs(p.x)>7.55||Math.abs(p.z)>4.35?-9:p.in?base:lip)+p.r;
 if(p.k===14&&!p.art?.traits&&!p.art?.lock&&p.in&&volume>.04&&p.y<level+p.r*.74){
 p.life=(p.life??3.7)-dt/strength(p);p.r=Math.max(.001,.365*(p.art?.size||1)*p.life/3.7);wake(2);
 if((p.nextFizz??0)<clock){
 p.nextFizz=clock+.049;
 let a=rand()*TAU,r=.63*rand();
 if(parts.length<430){
 let f=particle(7,p.x+r*cos(a),level+.04,p.z+r*sin(a),rand()<.67?'#f8fffb':p.c);
 f.in=true;f.u=cos(a)*2.7;f.w=sin(a)*2.7;f.v=1.2+rand();f.r*=.43+rand()*.45;f.expire=clock+4+rand()*2;parts.push(f)
 }
 dye.lerp(p.c,.032);swirl.copy(p.c);ripple(p.x,p.z,.026,.29);
 if(rand()<.4)tone(535+rand()*290,.079,990,.012)
 }
 if(p.life<=0){p.gone=true;continue}
 }
 if(p.expire){if(clock>=p.expire){if(p.k===7&&rand()<.085)tone(870,.032,450,.009);p.gone=true;continue}wake(.3);if(p.expire-clock<.55)p.r*=.92}
 if(draining&&p.in&&p.r<.15&&p.y<level+.4){if(locationId!==5)sinkCurrent(p,dt,.13);if(Math.hypot(p.x,p.z)<.36&&p.y<base+.45)p.downPipe=true}
 if(float)floor=Math.max(floor,height(p.x,p.z)+p.r*(p.k===7?.49:.1));

 if(mode===0&&held?.item===hand&&d<.69&&p.k===3&&hy<p.y+p.r+.16&&p.y<(p.in?base:lip)+.55){
 if(withstand(p,1))continue;crushed=true;p.k=2;p.r=.093;tone(260,.16,93);
 for(let j=0;j<4&&parts.length<480;j++)parts.push(particle(2,p.x+rand()*.41-.21,p.y+.13,p.z+rand()*.41-.21,p.c))
 }
 if(hand.enabled&&mode!==DRYER&&p.y<lip&&d<1.6&&Math.abs(p.y-(p.in?hy:hand.y)-.21)<.95){
 let s=(1.61-d)*.61,spin=mixer?.35:speed*.13;
 p.u+=s*(dx*5-z*spin);p.w+=s*(dz*5+x*spin);
 if(d<.38+p.r&&speed>.04&&mode!==4){p.u+=x*.46;p.w+=z*.46}
 }
 if(bodies.has(p))continue;
 let resist=p.y<level&&p.in?.89:.987;
 const topSpeed=blowing()&&hand.airSpeed===3?10:4;p.u=clamp(p.u*resist,-topSpeed,topSpeed);p.w=clamp(p.w*resist,-topSpeed,topSpeed);p.v=clamp(p.v,-14,9);
 p.v-=gravity22()*dt;if(!draining&&p.in&&p.y<level+.26){p.u-=current*p.z*.55;p.w+=current*p.x*.55}if(p.in&&p.y<level)p.v*=p.k===6?.98:.89;
 p.x+=dt*p.u;p.y+=dt*p.v;p.z+=dt*p.w;
 if(locationId===5&&!p.in&&!onShelf(p.x,p.z))floor=-8;
 if(p.y<=floor){p.y=floor;p.v=p.k===6&&p.v<-.9?-p.v*.76:0;p.u*=.88;p.w*=.88}
 if(!p.in&&overSink(p.x,p.z)&&p.y>=lip)p.in=true;
 if(p.in&&!overSink(p.x,p.z)){p.in=false;p.x+=basin.x;p.y+=basin.y}
 }
 // Spatial bins limit contact work to adjacent cells.
 cells.fill(-1);
 for(let i=0;i<count;i++){
 let p=parts[i];if(p.gone||p.air||p.downPipe||held?.item===p||bodies.has(p))continue;if(i>=links.length)continue;let key=cellId(p);if(key<0||key>=cells.length)continue;
 for(let n=0;n<27;n++)for(let qid=cells[key+offsets[n]];qid>=0;qid=links[qid]){
 let q=parts[qid],x=p.x-q.x,y=p.y-q.y,z=p.z-q.z,r=p.r+q.r,d=x*x+y*y+z*z;
 if(d>=r*r||d<1e-10||q.in!==p.in)continue;
 let a=(r/Math.sqrt(d)-1)*.44;
 p.x+=x*a;p.z+=z*a;q.x-=x*a;q.z-=z*a;
 if(y>.01)p.y+=y*a;else if(y<-.01)q.y-=y*a
 }
 links[i]=cells[key];cells[key]=i;
 if(p.y<lip&&p.in){
 let bx=p.in?0:basin.x,h=basinDist(p.x-bx,p.z)||.0001,limit=p.in?radius(p.y)-p.r:radius(p.y)+p.r+.14;
 if(p.in?h>limit:h<limit){p.x=bx+(p.x-bx)*limit/h;p.z*=limit/h}
 }
 if(outside(p.x,p.y,p.z))p.gone=true;
 }
 for(let i=count-1;i>=0;i--)if(parts[i].gone){if(parts[i]===selected)focusOn(null);parts.splice(i,1)}if(auto)wake(2.4);
 if(awake<=0&&!spinning){current=0;slopeX=slopeZ=vx=vz=energy=vortex=0}
}
const cells=new Int16Array(32*16*16),links=new Int16Array(640),offsets=[];
for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)offsets.push(i+32*j+512*k);
function cellId(p){return Math.floor(p.x/.82+16)+32*Math.floor(p.z/.82+8)+512*Math.floor(p.y/.82+2)}
function redraw(){if(locationId===5)drawWash();
 if(locationId===2)report();
 faucet.visible=faucetShadow.visible=locationId!==3&&locationId!==6&&locationId!==5&&angle<1.38;drain.rotation.x=.22*cos(angle);
 bowl.position.set(basin.x,basin.y,0);
 for(let j of jars)updateJar(j);drawRig();
 tools.forEach((g,i)=>{g.visible=hand.enabled&&mode===i;g.position.set(hand.x,hand.y,hand.z);g.quaternion.copy(pose21(hand));if(i===3)spinBeaters(g,rotorAngle);if(i===14&&g.visible)g.getObjectByName('coil').rotation.y=rotorAngle;if(i===15)g.getObjectByName('film').visible=hand.charges>0;if(i===DRYER&&g.visible)drawDryer();if(i===10||i===11){let jet=g.getObjectByName("jet");jet.visible=heatOn;jet.scale.y=.98+.052*sin(clock*34)}});
 showLadle();displayParts();drawDrops();glowLayer();drawMagic();refreshMeter();render()
}
const recipes=[
 ['Перламутровое облако','Добавь шампунь в воду. Взбей венчиком или миксером до пены.','#f984bd'],
 ['Золотой вихрь','Соедини сироп с блёстками. Сделай несколько кругов ложкой.','#ffab26'],
 ['Лунный свет','Добавь в воду звёзды и кристаллы. Разотри кристалл пестиком на дне.','#8878ff'],
 ['Магнитный рой','Смешай воду и эликсир «Магнит». Брось в смесь шарики.','#4c8ddc'],
 ['Пружинный гель','Смешай эликсиры «Пружина» и «Клей», чтобы получить упругое желе.','#62cca1'],
 ['Снежная шапка','Добавь в воду эликсир «Облако», затем горсть соли.','#80cbe3']
];
recipes.push(
 ['Радужный вихрь','Вылей «Призму» и «Ураган» в раковину. Проведи ложкой по смеси. Вся смесь начнёт вращаться и переливаться полосами.','#6dcadf'],
 ['Пенная лента','Взбей «Пузыри» и «Мусс» венчиком или миксером. Появятся радужная пена и крупные пузыри.','#84e6ec'],
 ['Тянучка','Добавь сироп к «Лиане» и перемешай ложкой. Смесь можно тянуть пальцем.','#48ddac'],
 ['Холодный жемчуг','Охлади воду криопушкой или «Инеем» ниже 0°. Добавь жемчуг. Смесь застынет вокруг него.','#94d5fb'],
 ['Тёплый гейзер','Добавь шампунь в воду и нагрей горелкой или «Искрой» выше 45°. Из смеси начнут подниматься пузыри.','#ff974e'],
 ['Фруктовые сферы','Размешай ложкой сироп и «Пружину». Часть смеси соберётся в джусболы.','#ff795d'],
 ['Парящие капли','Соедини «Невесомость» и «Хамелеон» в раковине. Появятся разноцветные взлетающие капли.','#bd87f4'],
 ['Живая краска','Влей «Мимик» в «Призму» и взбей венчиком. Новая жидкость будет подхватывать радужные полосы при контакте.','#856ace']
);
recipes.push(
 ['Северное сияние','Размешай «Метель» и «Призму» венчиком. Появятся холодные радужные полосы.','#abdafa'],
 ['Карамель','Охлади «Мармелад» хладосолью до 8° или ниже. Из смеси получится хрупкое желе.','#dc4297'],
 ['Тёплый фонтан','В «Термохром» добавь искропыль и нагрей выше 35°. Струйки начнут менять цвет и взлетать.','#fb8a42'],
 ['Морская пена','Соедини «Прилив» с мыльным порошком и взбей венчиком. Смесь поднимет шапку пузырей.','#67d3e2'],
 ['Ледяная крошка','Охлади воду ниже нуля и размешай ложкой. Появятся кусочки льда.','#99ccfe'],
 ['Праздничный вихрь','Взбей миксером «Фейерверк» с «Ураганом». Получится воронка из разноцветных пузырей.','#d499ff']
);
function experiments(force){
 if(!volume)return;
 let flags=0,extra=0;
 for(let p of beads)if(p.basin&&p.props.spell){
  let s=p.props.spell;extra|=s==="148"?1:s==="615816"?2:s==="438137"?4:s==="557"?8:s==="824412"?16:0;
  for(let op of stepsOf(p.props.spell))flags|=1<<op[0]
 }
 const spoon=mode===2&&force>.00001,whip=(mode===1||mode===3)&&force>.00001;
 function react(i,s,changes={}){
  if(roundDone[i])return;discover(i);
  for(let p of beads)if(p.basin){Object.assign(p.props,changes);if(s)p.props.spell=s}
 }
 if(extra&2&&flags&1&&whip)react(14,'007612',{heat:-17});
 if(extra&8&&!roundDone[15]&&volume>.04&&liquidProps.heat<=-12){discover(15);extract('sink',.04);parts.push(particle(13,.25,level+.4,0,dye));measure()}
 if(extra&1&&liquidProps.heat>15)react(16,'147945');
 if(extra&16&&liquidProps.froth>.008&&whip)react(17,'308407');
 if(!roundDone[18]&&spoon&&liquidProps.water>.35&&liquidProps.heat<=-20&&volume>.035){discover(18);extract('sink',.035);addIngredient(18,0,0,level+.35,iceTint);measure()}
 if(extra&4&&flags&256&&mode===3&&whip)react(19,'817107417');
 if((flags&257)===257&&spoon)react(6,'005806');
 if((flags&24)===24&&whip)react(7,'305408004',{froth:1.55});
 if(flags&32&&liquidProps.syrup>.035&&spoon)react(8,'509',{stick:2.86,visc:1.8,magnet:1.34});
 if(liquidProps.heat< -20&&liquidProps.water>.08&&parts.some(p=>p.k===9&&p.in&&p.y<level+.4))react(9,'',{heat:-41});
 if(liquidProps.heat>25&&liquidProps.water>.04&&liquidProps.froth>.12)react(10,'446345');
 if(!roundDone[11]&&liquidProps.syrup>.085&&liquidProps.bounce>.06&&spoon&&volume>.09){
  discover(11);
  for(let i=0;i<2&&volume>.045;i++){
   let dose=extract('sink',.044);if(!dose)break;
   let b=particle(27,i-.5,level+.36,0,dose.c);b.r=.295;b.safeUntil=clock+1.1;b.juice=dose.amount;parts.push(b);measure()
  }
 }
 if((flags&514)===514)react(12,'105914');
 if((flags&5)===5&&whip)react(13,'005209');
}


recipes.push(
 ['Пряный сироп','Раствори в воде сахар и корицу. Размешай ложкой.','#cc7c39'],
 ['Шоколадная пена','Добавь в воду какао и сухое молоко. Взбей венчиком или вспенивателем.','#925345'],
 ['Ягодный кисель','Размешай крахмал и ягодную пудру ложкой в воде.','#df487b'],
 ['Латте','Взбей кофе и сухое молоко в воде.','#c6926b'],
 ['Мятное облако','Смешай кокос и мяту в воде. Взбей до пузырьков.','#82eac4'],
 ['Янтарь','Размешай в воде корицу и куркуму ложкой.','#ffab27'],
 ['Туманность','Взбей «Спутник» и «Зефир». Появятся парящие пузырьки.','#b289ff'],
 ['Полярная комета','Соедини «Комету» и «Сосульку», размешай ложкой для ледяного вихря.','#5cd6f4']
);
// Each adjacent pair starting with matcha has a recipe. Preserve earlier recipe IDs in saves.
const pantryPairs=[
 ["Матча-крем","Взбей матча с ванилью в воде.","#a9dc78",1,{"visc":0.49,"froth":1.27}],
 ["Рубиновый настой","Размешай гибискус и цедру ложкой в воде.","#ec3757",0,{"visc":0.11,"oil":0.35}],
 ["Банановый мусс","Взбей овсянку с бананом в воде.","#ffdb83",1,{"visc":0.94,"froth":0.93,"stick":0.34}],
 ["Манговый гель","Добавь в воду чиа и манго, размешай ложкой.","#ff9734",0,{"visc":1.27,"stick":1.14,"syrup":0.83}],
 ["Лиловое облако","Взбей в воде лаванду с черникой.","#9277ff",1,{"froth":1.35,"visc":0.36}],
 ["Маковая паста","Смешай муку и мак в воде ложкой.","#c2b9ae",0,{"visc":1.32,"stick":1.62}],
 ["Имбирный лимонад","Взбей имбирь с лимоном в воде.","#ffe460",1,{"visc":0.04,"stick":0,"froth":0.95}],
 ["Розовый крем","Взбей свёклу с йогуртом в воде.","#fa7594",1,{"visc":0.79,"froth":1.25,"stick":0.19}],
 ["Ореховое пралине","Размешай в воде фисташку с шоколадом ложкой.","#af7c4c",0,{"visc":0.83,"oil":0.69,"stick":0.63}],
 ["Рисовый пудинг","Соедини в воде рис с сакурой, размешай ложкой.","#ffc4d4",0,{"visc":1.08,"stick":0.67,"froth":0.42}]
];
for(const [title,how,color] of pantryPairs)recipes.push([title,how,color]);
function kitchenReactions(force){
 if(!volume||!hand.enabled)return;
 const mixTool=mode===2&&force>0,whisk=(mode===1||mode===3||mode===14&&spinning)&&force>0;
 if(!mixTool&&!whisk)return;
 let flags=0,magicFlags=0;
 for(let p of beads)if(p.basin){
  flags|=p.props.food||0;
  if(p.props.spell)magicFlags|=({'914815':1,'315416':2,'814715':4,'614513':8})[p.props.spell]||0
 }
 const masks=[3,36,520,48,192,258];
 for(let i=0;i<8+pantryPairs.length;i++){
  const id=20+i,pair=pantryPairs[i-8];
  if(roundDone[id]||((pair?pair[3]:[1,3,4,6].includes(i))?!whisk:!mixTool))continue;
  if(pair){
   const needed=3<<(10+(i-8)*2);
   if((flags&needed)!==needed)continue
  }else if(i<6?(flags&masks[i])!==masks[i]:real||(i===6?(magicFlags&3)!==3:(magicFlags&12)!==12))continue;
  if(!real)discover(id);else roundDone[id]=true;
  const color=new T.Color(recipes[id][2]);
  for(let p of beads)if(p.basin){
   p.c.lerp(color,.78);
   const v=p.props;
   if(i===0){v.visc=.67;v.syrup=.56;v.stick=.26}
   if([1,3,4].includes(i)){v.froth=1.1;v.visc=i===1?.59:.27}
   if(i===2){v.visc=1.18;v.stick=.94}
   if(i===5){v.visc=.36;v.stick=.22}
   if(pair)Object.assign(v,pair[4]);else if(!real&&i>=4)v.spell=['414','112','914416015','816614'][i-4]
  }
  if(whisk)froth(0,level+.02,0,color,28);
  wake(3)
 }
}

let known=recipes.map(()=>false),roundDone=[],magic=-1,magicTime=0,strokes=0,whips=0,crushed=false;
const recipeTotals=[0,0,0];
try{let stored=JSON.parse(localStorage.getItem('sea-magic'));if(Array.isArray(stored))known=recipes.map((_,i)=>!!stored[i])}catch{}
function cleanMix(w=0){
 roundDone=[];magic=-1;magicTime=strokes=whips=0;crushed=false;
 recipeTotals[0]=w;recipeTotals[1]=recipeTotals[2]=0;$('readout').hidden=true
}
function discover(i){
 if(roundDone[i])return;
 known[i]=roundDone[i]=true;magic=i;magicTime=4.5;
 try{localStorage.setItem('sea-magic',JSON.stringify(known))}catch{}
 
 dye.lerp(new T.Color(recipes[i][2]),.57);swirl.set(recipes[i][2]);ripple(0,0,.052,.85);
 for(let n=0;n<3;n++)setTimeout(()=>tone([525,660,792][n],.33,[525,660,792][n],.045),n*125);
 if(i===1||i===2)for(let p of beads)if(p.basin)p.props.spell=i===1?'804':'104';
 if(i===0)for(let k=0;k<32&&parts.length<420;k++){
 let a=rand()*TAU,r=rand()*1.55;froth(cos(a)*r,level+.1,sin(a)*r,'#e9ffff',1)
 }
 wake(5)
}
function resolveMagic(step){
 if(!volume)return;experiments(step);
 if(!roundDone[3]&&liquidProps.magnet>.09&&recipeTotals[0]>.04&&parts.some(p=>p.k===6&&p.wet>.1)){discover(3);current=.09}
 if(!roundDone[4]&&liquidProps.bounce>.18&&liquidProps.stick>.32&&volume>.13){
 discover(4);let q=particle(12,.18,level+.44,-.45,dye);q.r=.43;parts.push(q);
 extract('sink',.115);measure()
 }
 if(!roundDone[5]&&liquidProps.froth>.15&&recipeTotals[0]>.04&&parts.some(p=>p.in&&p.k===2&&!p.additive&&p.y<level+.12)){
 discover(5);for(let n=0;n<12;n++)froth(cos(n*2.4)*1.13,level,sin(n*2.4)*1.13,dye,7)
 }
 if(!roundDone[0]&&recipeTotals[0]>.05&&recipeTotals[1]>.05&&(mode===1||mode===3)){
 whips+=step;if(whips>.34)discover(0)
 }
 if(!roundDone[1]&&mode===2&&recipeTotals[2]>.05&&parts.some(p=>p.k===11&&p.in)){
 strokes+=step;if(strokes>.43)discover(1)
 }
 if(!roundDone[2]&&crushed&&recipeTotals[0]>.05&&parts.some(p=>p.k===10&&p.in))discover(2)
}
const glints=new T.InstancedMesh(starGeo(),new T.MeshBasicMaterial({color:0xbce9fa}),32);glints.frustumCulled=false;scene.add(glints);
function drawMagic(){glints.count=0}
$('book').onclick=()=>{
 $('journal').hidden=false;
 $('score').textContent=known.filter(Boolean).length+' / '+recipes.length;
 $('recipes').innerHTML=recipes.map(([name,desc],i)=>'<article><em>'+(known[i]?'Открыто':'Опыт '+(i+1))+'</em>'+name+'<div>'+desc+'</div></article>').join('')
};
$('done').onclick=()=>$('journal').hidden=true;


let tapOn=false; function seed(){padHold=null;closeRegion();toggleWand(false);delete hand.borrowed;hand.setting=0;hand.sprayAt=0;nextChaos=0;
 abortGrab();silenceLoops();resetTransfer();resetRig();heatOn=false;slimeGrip=null;nextFroth=nextOrb=0;stopStream();
 fingers.clear();held=selected=auto=null;erase=hand.enabled=hand.slider=false;hand.spoon=[];hand.scoopAfter=0;hand.pitch=hand.spinY=0;active=-1;spinning=draining=tapOn=showerOn=false;parkJet();sprayAt=0;flushKey.position.y=5.174;mode=0;
 for(let j of jars)releaseModel(j);beads.length=jars.length=parts.length=drops.length=pools.length=0;
 flushLeft=0;resetWorld();sample=null;tapSource.at=0;wetSurface.fill(0);cleanMix(0);calm22=settle22=current=0;tableDirty=true;
 Object.assign(hand,{a:0,ta:0,x:40,y:1,z:0,tx:40,ty:1,tz:0,guideUntil:0});
 liquidProps=properties(0);gel=volume=0;level=base;dye.set('#38b7d7');swirl.copy(dye);
 rotation=slopeX=slopeZ=vx=vz=energy=vortex=0;
 syncDrain();sync();wake(1)
}

const svg=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
const iconsUI={book:'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21 M6 10H8 M16 10H18',back:'M3 11 12 3 21 11 M5 10V21H10V15H14V21H19V10',settings:'M4 7H8 M12 7H20 M4 17H13 M17 17H20 M8 4H12V10H8Z M13 14H17V20H13Z',reset:'M4 10A8.3 8.3 0 1 1 5 17 M4 4V10H10',tilt:'M19 11A7 7 0 1 0 12 19M15 8L19 12L23 8 M9 10L13 14',refill:'M12 3V21M3 12H21',pour:'M12 2Q5 11 5 14A7 7 0 0 0 19 14Q19 11 12 2 M9 14Q9 17 12 17',top:'M3 12A9 6 0 1 1 21 12A9 6 0 1 1 3 12 M10 12A2 2 0 1 1 14 12A2 2 0 1 1 10 12',side:'M2 8H22L18 17Q12 20 6 17Z',pull:'M3 9H21V20H3Z M8 8V5H16V8 M3 13H21 M11 13V15H13V13'};
for(let id in iconsUI)$(id).innerHTML=svg(iconsUI[id])+$(id).textContent;
let timer,tab=0;

function say(msg){
 if(!msg||!/^(Ты сам|Пусто|Опусти ложку|Не |Нет |Опусти кольцо|Опусти кончик пипетки|Здесь уже|В хранилище|Источник|Приёмник|Выбери другой)/.test(msg))return;
 $('hint').textContent=msg.split(' · ')[0];$('hint').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('hint').hidden=true,1350)
}
$('mode').onclick=()=>{
 let j=jars[active];if(real){say('Ты сам выбрал реалистичный режим');return}if(!j||j.device)return;tone(485,.09,710);j.infinite=!j.infinite;if(j.infinite&&j.volume<.04)fillJar(j,.78);
 sync();wake();say(j.name+' • '+(j.infinite?'запас не убывает':'расход по объёму'))
};
let meter='';

function refreshMeter(){
 let j=jars[active];if(!j||j.device)return;
 let now=j.infinite?'Безлимит':'Запас · '+(j.volume>0&&j.volume<.005?'&lt;1':Math.round(j.volume*100))+'%';
 if(j.cargo?.length)now=Math.round(full22(j)*100)+'% · '+j.cargo.length+' шт.';
 if(meter!==now){meter=now;$('mode').innerHTML=svg(j.infinite?'M12 12C-1 -5 -1 29 12 12C25 -5 25 29 12 12':iconsUI.pour)+now;
 $('pour').innerHTML=svg(iconsUI.pour)+(auto?'Стоп':j.cargo?.length?'Высыпать':j.volume<.002&&!j.infinite&&(!j.lab||j.dish?.series!=null||j.name===vessels[7])&&!j.pitcher?(real?'Купить · '+reorder(j)+' $':'Наполнить'):'Налить')}
}
function sync(){pumpUI();kitUI();
 const j=jars[active],tool=selected===hand&&hand.enabled;
 $('erase').classList.toggle('on',erase);
 $('side').classList.toggle('on',!topView);$('top').classList.toggle('on',topView);
 $('axis21').hidden=!topView||!selected||selected.device;
 $('depth').hidden=!topView||!selected||selected.k===7;
 $('lift').value=((selected?.ty??selected?.y??1)-base)*20;
 for(let id of ['mode','refill','pour','tilt'])$(id).hidden=!j;
 $('lid').hidden=!(j||tool);
 $('remove').hidden=!selected;
 $('split').hidden=!(selected&&isSoap(selected.k)&&breakable(selected)&&!selected.art?.lock);
 if(tool&&mode>=13){$('lid').innerHTML=svg(iconsUI.lid)+toolCaption();$('lid').disabled=mode===13||mode===16}else $('lid').disabled=false;
 if(tool&&mode!==DRYER&&mode<13)$("lid").innerHTML=svg(iconsUI.lid)+names[mode]+(mode>=10?(heatOn?" · вкл":" · выкл"):"")+(mode===3?(spinning?' · вкл':' · выкл'):mode===6?(sample?' · вылить':' · набрать'):'');
 dryerUI(tool&&mode===DRYER);
 if(tool&&mode===2)$('lid').innerHTML=svg(iconsUI.pour)+(hand.spoon?.length?'Вылить · '+Math.round(hand.spoon.reduce((s,a)=>s+a[7],0)*1000)+' мл':'Зачерпнуть');
 if(j?.device){for(let id of ['lid','mode','tilt','pour','refill'])$(id).hidden=true;return}
 if(!j)return;
 if(j.lab&&j.dish?.series==null&&j.name!==vessels[7]||j.pitcher)$('refill').hidden=true;if(j.pitcher||j.dish&&!j.dish.lid)$('lid').hidden=true;
 meter='';refreshMeter();$('mode').classList.toggle('on',j.infinite);
 $('lid').innerHTML='<span id="dot" style="background:#'+j.col.getHexString()+'"></span>'+(j.pump?'Нажать':(j.closed?'Открыть':'Закрыть'))
}
// Z rotation in the side plane, X tilt and axial Y spin in volume view.
const tiltEuler=new T.Euler(0,0,0,'ZXY'),tiltQ=new T.Quaternion(),tiltV=new T.Vector3(),tiltInv=new T.Quaternion();
function pose21(o,a){return tiltQ.setFromEuler(tiltEuler.set(o.pitch||0,o.spinY||0,a??(o===hand||o.id!=null?o.a:o.rot||0),'ZXY'))}
function local21(j,x,y,z){return tiltV.set(x-j.x,y-j.y,z-j.z).applyQuaternion(tiltInv.copy(pose21(j)).invert())}
function world21(j,x,y,z){return tiltV.set(x,y,z).applyQuaternion(pose21(j)).add(j)}
function tiltRecord(o){
 const rec=bodies.get(o);if(rec){
  const b=rec.b,off=rec.off,v=world21(o,0,off,0);
  b.position.set(v.x,v.y,v.z);b.quaternion.copy(pose21(o));b.aabbNeedsUpdate=true;b.wakeUp()
 }
 if(o.id!=null)unbake(o);wake()
}
function flat21(o){if(!o||!o.pitch&&!o.spinY)return;o.pitch=o.spinY=0;tiltRecord(o)}
function turn21(o,dx,dy){
 o.pitch=(o.pitch||0)+dy;o.spinY=(o.spinY||0)+dx;
 o.tx=o.x;o.ty=o.y;o.tz=o.z;o.ta=o===hand||o.id!=null?o.a:o.rot||0;
 o.guideUntil=clock+.28;tiltRecord(o)
}
let padHold=null;
const pad=$('turn21');
pad.onpointerdown=e=>{
 if(!selected||!topView)return;
 if(auto)stopAuto();
 padHold={o:selected,x:e.clientX,y:e.clientY,id:e.pointerId};
 pad.setPointerCapture(e.pointerId);wake()
};
pad.onpointermove=e=>{
 const a=padHold;if(!a||e.pointerId!==a.id)return;
 turn21(a.o,(e.clientX-a.x)*7/innerHeight,(e.clientY-a.y)*7/innerHeight);
 a.x=e.clientX;a.y=e.clientY
};
pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=()=>{padHold=null};
$('flat21').onclick=()=>flat21(selected);

function setView(top){
 padHold=null;if(!top){for(let o of [...parts,...jars,hand])flat21(o)}
 if(top&&auto)stopAuto();
 hand.slider=false;topView=top;wake();drawer(false);sync();dirty=true;
 if(top)say('Веди по столу · раздвинь пальцы, чтобы поднять')
}
$('side').onclick=()=>setView(false);$('top').onclick=()=>setView(true);
function focusOn(o){toggleWand(false);
 if(selected===hand&&o!==hand)hand.slider=false;
 selected=o;active=o?.id??-1;erase=false;
 if(o){o.ty=o.y;o.tx=o.x;o.tz=o.z;o.ta=o.id!==undefined||o===hand?o.a:o.rot||0}
 sync();wake()
}
$('lift').oninput=e=>{
 let o=selected;if(!o)return;
 o.tx=o.x;o.tz=o.z;o.ty=base+e.target.value/20;
 if(o===hand)hand.slider=true;else o.guideUntil=clock+1.6;
 wake()
};
function choose(i,x,z=0){
 if(i>=names.length)return;
 if(hand.enabled&&mode===2)tipLadle();hand.spoon=[];hand.scoopAfter=0;hand.pitch=hand.spinY=0;
 if(real&&i===11){if(real.fire!=null)return;real.fridge=1.65;houseTime=performance.now();makeFridge();lockHouse();return}
 if(real&&i===10&&real.fire==null){real.fire=5;houseTime=performance.now()}
 tone(320+i*14,.082,460+i*18,.026);
 let r=bodies.get(hand);if(r){world.removeBody(r.b);bodies.delete(hand)}
 mode=i;hand.setting=0;hand.sprayAt=0;hand.charges=0;tempLast='';nextTemp=0;spinning=i===3||i===14;heatOn=i===10||i===11;
 if(i===DRYER){
  if(x===undefined)x=locationId===4?6.45:locationId===5?4.98:3.85;
  Object.assign(hand,{airSpeed:1,warm:false,facing:x<0?-1:1})
 }
 x??=.28;Object.assign(hand,{enabled:true,slider:false,x,y:overSink(x,z)?1.48:lip+.35,z,a:i===DRYER?0:i===4||i===7?0:-.32,guideUntil:clock+.45});
 placeObject(hand);focusOn(hand);
 say(['Прижми кристаллы ко дну','Взбей шампунь круговыми движениями','Веди ложкой по кругу','Миксер включён','Надави на желе','Проведи тёркой по мылу','Опусти кончик и нажми «Набрать»','Проведи губкой по луже или пене','Проведи лезвием по мылу','Выбери цвет и рисуй каплями'][i])
}
function toggle(){if(auto)stopAuto();let j=jars[active];if(!j||j.device)return;if(j.pitcher||j.dish&&!j.dish.lid)return;if(j.pump){if(j.recapping)return;j.closed=true;j.pumping=.46;tone(170,.13,320);wake();return}j.closed=!j.closed;sync();tone(320,.11,740);wake()}
$('lid').onclick=()=>{if(selected===hand){if(mode===DRYER){hand.airSpeed=(hand.airSpeed+1)%4;sync();wake();audioUpdate();return}if(mode>=13){toolAction();return}if(mode>=10){heatOn=!heatOn;tone(heatOn?420:716,.16,heatOn?850:244);sync();wake();return}if(mode===2){if(hand.spoon?.length)tipLadle();else{scoopNow();if(!hand.spoon?.length)say('Опусти ложку в смесь')}return}if(mode===6){pipette();return}if(mode===3){spinning=!spinning;sync();wake()}else{inventory(1);drawer(true)}}else toggle()};
$('tilt').onclick=()=>{stopAuto();let j=jars[active];j.tx=j.x;j.ty=Math.max(j.y,lip+j.h+.29);j.ta=j.a+(Math.sign(j.home)||1)*pi/4;j.guideUntil=clock+.48;clampJar(j);wake()};
function refill(){
 stopAuto();let j=jars[active];if(!j)return;
 if((j.lab&&j.dish?.series==null&&j.name!==vessels[7])||j.pitcher)return;
 if(real&&(j.volume>=.002||!buy(reorder(j))))return;j.noticed=false;
 j.volume=.92;j.closed=true;j.col.set(j.color);j.props={...j.original};fillJar(j,.92);tone(340,.17,970);sync();wake();say(j.name+' · наполнено')
}
$('refill').onclick=refill;$('pour').onclick=serve;
for(let id of ['mode','lid','refill','split']){
 const b=$(id),act=b.onclick;if(!act)continue;
 b.onpointerdown=e=>{
  b.skipPointer=null;
  if(!held?.item||fingers.has(e.pointerId))return;
  e.stopPropagation();e.preventDefault();b.skipPointer=e.pointerId;b.skipUntil=performance.now()+640;act()
 };
 b.onclick=e=>{if(e?.detail&&performance.now()<b.skipUntil&&b.skipPointer!=null){b.skipPointer=null;return}act()}
}

let placeHeight=null,pouringTouch=null;
function grabPoint(e){
 let p=project(e,lip+.45),x=clamp(p.x,-7.42,7.42),z=topView?clamp(p.z,-4.18,4.18):0;
 if(!topView&&locationId===5&&Math.abs(x)>2.48&&p.y>lip+.36)z=-3.13;
 let y=topView?(overSink(x,z)?lip+.4:lip+.75):clamp(p.y,.34,7.35);
 return {x,y,z}
}
function waterPoint(e,k){
 let pt=grabPoint(e);
 if(!pouringTouch){
  pouringTouch={k,color:new T.Color(custom?$('color').value:colors[k]),start:performance.now(),at:0,flow:false};
  $('preview').classList.add('charging');$('preview').style.setProperty('--fill','0%')
 }
 Object.assign(pouringTouch,pt);wake(.4)
}
function stopStream(){
 pouringTouch=null;$('preview').classList.remove('charging','flowing');$('preview').hidden=true
}
// Older saves may contain the remainder of an unfinished portion.
function liquidPortion(k,x,z,c,y,count=22){
 let src={props:ingredientProps(k)},start=y??2.63;
 for(let j of jars)if(Math.hypot(j.x-x,j.z-z)<j.r+.18)start=Math.max(start,j.y+j.h+.28);
 // Keep rapid taps from spawning inside an earlier falling portion.
 const pitch=.234,rows=Math.ceil(Math.min(22,count)/2);
 const originY=start,top=start+pitch*rows;
 for(const p of beads)if(!p.jar&&p.portion>clock&&Math.abs(p.x-x)<.4&&Math.abs(p.z-z)<.31&&p.y<top+pitch)start=Math.max(start,p.y+pitch);
 if(start>top-.04||start>10.94-pitch*(rows-1)){
  // Offset a new column in depth when the previous one reaches the ceiling.
  const occupied=new Set();
  for(const p of beads)if(!p.jar&&p.portion>clock&&Math.abs(p.x-x)<.4)occupied.add(Math.round((p.z-z)/.36));
  for(let n=1;n<14;n++){let dz=Math.ceil(n/2)*(n%2?1:-1);if(!occupied.has(dz)&&Math.abs(z+dz*.36)<4.1){z+=dz*.36;start=originY;break}}
 }
 start=Math.min(start,10.94-pitch*(rows-1));
 for(let i=0;i<count;i++){
  const side=(i%2-.5)*pitch,row=Math.floor(i%22/2);
  const p=emit(src,x+side,start+pitch*row+.006*(i%2),z+.071*sin(i*2.4)+pitch*Math.floor(i/22),0,k,c,unit);
  p.v=-2.35;p.portion=clock+1.4
 }
 wake(3)
}
function outletPoint(q){
 const p={x:q.x,z:q.z,y:Math.max(q.y,(overSink(q.x,q.z)?base:lip)+.55)};
 for(let j of jars){
  const rim=world21(j,0,j.rim,0),u=rim.x,v=rim.y;
  if(!j.closed&&!j.device&&Math.hypot(p.x-u,p.z-rim.z)<Math.min(.5,j.r*.72)&&p.y<v+.37&&cos(j.a)*cos(j.pitch||0)>.72){
   p.x=u;p.z=rim.z;p.y=v+.37
  }else if(Math.hypot(p.x-j.x,p.z-j.z)<j.r+.14&&p.y<j.y+j.h+.32){
   p.y=j.y+Math.abs(cos(j.a))*j.h+Math.abs(sin(j.a))*j.r+.34
  }
 }
 return p
}
function nozzleDrop(q,k,color){
 let {x,y,z}=outletPoint(q),props=ingredientProps(k);
 // Lift a submerged spout to the local free surface. A stationary finger must not
 // repeatedly generate a pressure impulse inside an existing parcel.
 for(let p of beads)if(!p.jar&&!p.downPipe&&p.v> -2.2&&p.y<y+.5&&p.y>y-.43&&(p.x-x)**2+(p.z-z)**2<.093)y=Math.min(8.7,p.y+.44);
 const speed=k===0?6.94:Math.max(3,6.6-props.visc*2.35);
 const drift=.009;
 let p=addBead(x+drift*cos(clock*71),y,z+drift*sin(clock*71),color,props,unit,null,0,-speed,0);p.feed=clock+1.05;
 if(real&&k===0)real.water+=unit;
 flowSound()
}
function pouringGrains(k){return k===84|| [2,3,4,6,9,10,11,24,25,26,29,30,31].includes(k)||k>=42&&k<42+pantry.length||k>=76&&k<=79}
function grain(k,x,y,z,c,index,stream){
 let shape=k>=24?2:k,p=particle(shape,x,y,z,c);
 if(k>=24)p.additive=k;
 if(k===2)p.r*=.61;if(k===29)p.r=.049;
 if(k===84)p.r=.028+.012*rand();else if(k>=76){p.r=pigments[k-72][5]*(.88+.24*rand())}else if(k>=42){
  p.r=pantry[k-42][2]*(.82+.36*rand());p.c.multiplyScalar(.84+.27*rand())
 }
 const radius=stream?Math.min(.13,p.r*1.04):Math.sqrt(index)*p.r*.94;
 p.x+=radius*cos(index*2.4);p.z+=radius*sin(index*2.4);p.y+=stream?0:Math.floor(index/6)*p.r*1.72;
 p.u=(rand()-.5)*.51;p.w=(rand()-.5)*.51;p.v=stream?-3.24:-.47;
 if(parts.length>=468){
  // Recycle a resting grain, never a tool, a vessel, soap or something being held.
  const n=parts.findIndex(v=>!v.art?.lock&&v!==held?.item&&!v.gone&&v!==selected&&[2,3,4,6,9,10,11].includes(v.k)&&Math.abs(v.v)<.48);
  if(n<0)return;parts.splice(n,1)
 }
 parts.push(p)
}
function pourFinger(){
 let q=pouringTouch;if(!q)return;wake(.3);
 if(!q.flow){
  const progress=Math.min(1,(performance.now()-q.start)/2000);
  $('preview').style.setProperty('--fill',progress*100+'%');
  if(progress<1)return;
  q.flow=true;$('preview').classList.replace('charging','flowing');tone(490,.08,735)
 }
 if(clock<q.at||q.dry)return;
 const k=q.k;
 if(pouringGrains(k)){
  q.grains??=0;
  if(real&&q.grains%grainDose(k)===0&&!buy(cost(0,k))){q.dry=true;return}
  let {x,y,z}=outletPoint(q);
  grain(k,x,y,z,q.color,q.grains++,true);
  if(q.grains%6===1)textureSound('scrape',.18);
  q.at=clock+([3,6,9,10].includes(k)?.081:.031);
  return
 }
 nozzleDrop(q,k,q.color);
 q.at=clock+(k===0?.032:.041+ingredientProps(k).visc*.029)
}
function grainDose(k){return ({2:31,3:5,4:16,6:7,9:9,10:5,11:24})[k]||18}


function ingredientProps(k){return {...baseIngredient(k),kind:k}}
function baseIngredient(k){
 if(freshLiquid(k))return {...properties(0),...fresh[k-80][2]};
 if(k>=72&&k<76)return {...properties(1),...pigments[k-72][2]};
 if(k===28)return {...properties(1),visc:1.35,stick:2.6,magnet:1.6};
 return k<19?properties(k):Object.assign(properties(1),[
 {oil:1,visc:.34,froth:0,stick:.08},{visc:.89,stick:.6,froth:.08},{water:.96,visc:.08,froth:0},{visc:.41,froth:1,water:.52},{visc:.72,stick:.26,froth:.35,water:.45}
 ][k-19])
}

function placeObject(o){
 if(placeHeight===null)return;
 let half=o===hand?.06:o.h||(isSoap(o.k)?o.r*soapSizes[o.k].y:o.r)||.06;
 let floor=overSink(o.x,o.z)?base:lip;
 o.y=o.ty=Math.max(floor+half+.025,placeHeight);
 
}
function shave(p,dt){
 if(!isSoap(p.k)||!hand.enabled||mode!==5||p.gone||p.r<.08)return;
 let pt=local21(hand,p.x,p.y,p.z),along=pt.y,side=pt.x,z=pt.z;
 if(along<-.24||along>2.58||Math.abs(side)>.59+p.r*1.48||Math.abs(z)>.17+p.r*1.18)return;
 let speed=Math.hypot((hand.vx||0)-p.u,(hand.vy||0)-p.v,(hand.vz||0)-p.w);
 if(held?.item===hand||held?.item===p)speed=Math.max(speed,Math.abs((held.item.ty??held.item.y)-held.item.y)*9);
 if(speed<.22||clock<(p.shaved||0))return;
 p.shaved=clock+.098;if(withstand(p,1))return;let old=p.r;
 p.r=Math.max(.069,p.r-.0115);p.recut=true;
 let radius=Math.cbrt((old**3-p.r**3)/3.2);
 for(let n=0;n<3&&parts.length<475;n++){
 let q=particle(4,p.x+rand()*.36-.18,p.y+.13,p.z+(rand()-.5)*.51,p.c);q.u=rand()-.5;q.r=radius;parts.push(q)
 }
 textureSound('scrape',.44);wake()
}


function spawn(k,x,z=0){

 x??=0;
 let c=new T.Color(custom?$('color').value:colors[k]);
 if(pouringGrains(k)){
  let y=placeHeight??lip+.93;
  for(let i=0;i<grainDose(k);i++)grain(k,x,Math.max(y,(overSink(x,z)?base:lip)+.22),z,c,i,false);
  textureSound('scrape',.27);wake(3);return
 }
 if(freshLiquid(k)||k>=72&&k<76){liquidPortion(k,x,z,c,placeHeight);tone(412,.12,760);return}
 if(k>=18){tone(305,.086,505);addIngredient(k,x,z,placeHeight??lip+.89,c);return}
 if(liquid(k)){
 liquidPortion(k,x,z,c,placeHeight);
 if(k===0)tone(215,.08,421);else tone(190,.16,480);return
 }
 let n=[0,0,31,5,16,1,7,24,0,9,5,24,1,1,1,1,1,1][k];
 if(parts.length+n>420){
 let remaining=n;
 for(let phase=0;phase<2&&remaining;phase++)for(let i=0;i<parts.length&&remaining;i++){
 let o=parts[i];if(o.art?.lock||o===selected||o===held?.item||phase===0&&isSolid(o))continue;
 parts.splice(i--,1);remaining--
 }
 }
 if(k===7){froth(x,overSink(x,z)?level:lip,z,c,28);wake();return}
 for(let i=0;i<n;i++){
 let a=i*2.4,r=n===1?0:.19*Math.sqrt(i);
 let p=particle(k,x+cos(a)*r,placeHeight!==null?Math.max(placeHeight+.04*(i%4),overSink(x,z)?base+.12:lip+.14):k===13?(overSink(x,z)?base:lip)+.55:lip+.74+rand()*.32,z+sin(a)*r,c);
 if(isSoap(k)&&placeHeight===null)p.safeUntil=clock+.78;if(n!==1){p.u=rand()-.5;p.w=rand()-.5}
 parts.push(p);if(n===1){placeObject(p);focusOn(p)}
 }
 tone(430,.08,250);wake(3)
}
function freePlace(origin,z,r){
 for(let depth of (locationId===5?[-3.14]:[z,z+1.94,z-1.94]))for(let x of [origin,-5.61,-3.66,3.98,5.95,6.6,-6.76]){
 if(locationId===5&&!onShelf(x,depth)||overSink(x,depth,r+.065)||jars.some(j=>Math.hypot(j.x-x,j.z-depth)<r+j.r+(j.pitcher?.85:.37)))continue;
 return [x,depth]
 }
 return [origin,z]
}
function useVessel(i,x,z=0){
 stopAuto();
 let k=i===1?0:i===2?8:1,idx=i===7&&magicConfig.shape?(magicConfig.shape===1?14:13):(vesselIndex[i]??3);
 let pos=x===undefined?freePlace(k===0?3.96:k===8?-5.73:-3.67,0,k===0?1:.56):[x,z];
 let j=bottle(pos[0],idx,k,vessels[i]);j.z=j.tz=pos[1];j.y+=.078;placeObject(j);j.volume=0;j.infinite=false;
 j.props=properties(k);
 if(k===1){
 let preset=blends[i]||magicConfig;
 j.props={...j.props,...preset,kind:i===0?1:100+i};j.color=i!==7&&custom?$('color').value:preset.color;delete j.props.color;delete j.props.shape;
 }else if(custom)j.color=$('color').value;
 if(i===7&&!magicConfig.shape&&magicImage)wrapBottle(j,magicImage);if(i===silverID)foil(j);else if(i>=8&&i<=12||i>=17&&i<40)markElixir(j,i);
 if(i===7&&magicConfig.shape===1&&j.props.spell){j.closed=false;j.open=1}
 j.original={...j.props};j.col.set(j.color);fillJar(j,j.pitcher?0:.85);focusOn(j);return j
}

function drawer(show){
 if(show&&wandMode)toggleWand(false);
 if(playing&&show!==!$('tray').classList.contains('closed'))tone(show?288:419,.092,show?419:288,.012);
 cancelTake();
 let tray=$('tray');tray.classList.remove('dragging');tray.style.transform='';
 $('ui').classList.toggle('browsing',show);tray.classList.toggle('closed',!show);$('dock').hidden=$('drain').hidden=show;$('drain').hidden=show||(locationId===3||locationId===6);$('mode').hidden=show||!jars[active]||jars[active].device;$('edge').hidden=show;$('hint').hidden=true;
 projectJet();if(show){if(tab===5||tab===9)inventory(tab);else if(real)for(let b of $('row').children)if(b.dataset.price)b.style.opacity=+b.dataset.price>real.cash?'.67':'1';scrollButtons()}
}
let slide=null;
function slideStart(e){
 if(slide)return;
 let el=e.currentTarget,open=!$('tray').classList.contains('closed');
 el.setPointerCapture(e.pointerId);
 slide={id:e.pointerId,start:e.clientY,open,f:open?1:0};
 $('tray').classList.add('dragging');$('hint').hidden=true
}
function slideMove(e){
 if(!slide||slide.id!==e.pointerId)return;
 slide.f=clamp(+slide.open+(slide.start-e.clientY)/$('tray').offsetHeight,0,1);
 $('tray').style.transform='translateY('+((1-slide.f)*100)+'%)';$('dock').hidden=slide.f>.08
}
function slideEnd(e){
 if(!slide||slide.id!==e.pointerId)return;
 let d=slide.start-e.clientY;let target=Math.abs(d)<6?!slide.open:d>0?slide.f>.15:slide.f>.81;
 slide=null;drawer(target)
}
for(let id of ['pull','edge']){
 let el=$(id);el.onpointerdown=slideStart;el.onpointermove=slideMove;el.onpointerup=el.onpointercancel=slideEnd
}


const tabs=$('tabs').querySelectorAll('button');
const vessels=['Шампунь','Кувшин','Сироп','Пенный','Дозатор','Густой','Шёлк','Волшебный','Магнит','Пружина','Клей','Облако','Капля','Крем-гель','Пена для ванн','Гель алоэ','Масло'];
const vesselIndex=[1,0,3,0,2,3,4,0,3,1,4,0,1,1,2,4,3];
const blends={13:{visc:.86,stick:.29,froth:.43,color:'#b78bea'},14:{visc:.19,froth:1,water:.41,color:'#2da9fc'},15:{visc:.7,stick:.27,froth:.35,color:'#67c991'},16:{oil:1,visc:.34,stick:.08,froth:0,color:'#e4ae36'},
 0:{visc:.58,color:'#169d89'},3:{froth:1,visc:.34,color:'#49b8cd'},4:{visc:.53,color:'#d18c32'},5:{stick:.75,visc:.97,color:'#9058c6'},6:{visc:.18,stick:.01,color:'#5685da'},
 8:{magnet:1,color:'#9658db'},9:{bounce:1,color:'#fc7b46'},10:{stick:1,visc:.93,color:'#e6ab3f'},11:{froth:1,visc:.25,color:'#70cee7'},12:{visc:.01,stick:0,color:'#4dd8b3'}
};
for(let [n,[name,color,spell,props]] of potions.entries()){vessels.push(name);vesselIndex.push([3,1,4,0][n%4]);blends[n+17]={color,spell,...props}}
const silverName='тот самый дорогой шампунь за который вас ругали когда вы добавили его в зелье';
const silverID=vessels.length;
vessels.push(silverName);vesselIndex.push(3);
blends[silverID]={color:'#d2e3fa',visc:.73,froth:1.55,stick:.28,water:.26};
for(let [name,color,spell,props] of extraPotions){
 const id=vessels.length;vessels.push(name);vesselIndex.push([1,4,0,3][id%4]);blends[id]={color,spell,...props}
}
for(const [n,[name,color,props]] of series.entries()){
 const idx=vessels.length;vessels.push(name);vesselIndex.push(21+n);blends[idx]={color,...props}
}
const platinum=new T.MeshPhongMaterial({color:0xd9e4f6,specular:0xffffff,shininess:103});
platinum.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
  vec3 rSilver=reflect(-normalize(vViewPosition),normal);
  float sSilver=.50+.24*sin(6.6*rSilver.x+1.6*rSilver.y)+.08*cos(14.*rSilver.x)+.33*pow(abs(cos(4.4*rSilver.x+1.1*rSilver.y)),15.);
  float grainSilver=fract(sin(dot(floor(gl_FragCoord.xy*vec2(.13,1.)),vec2(1.7,7.33)))*4326.);
  outgoingLight=outgoingLight*.21+vec3(.69,.81,.94)*sSilver*sSilver*(.95+.09*grainSilver);
  #include <opaque_fragment>`)
};
const graphite=paint(0x132239);
function foil(j){
 j.shell.material=platinum;j.shell.renderOrder=0;
 j.cap.traverse(o=>{if(o.isMesh)o.material=graphite});
 let band=ring(j.cap,0,j.neck*.9,.026,platinum);
 let label=canvasTex(256,512,c=>{
  c.fillStyle='#132239';c.fillRect(0,0,256,512);c.strokeStyle='#d5efff';c.lineWidth=3;c.strokeRect(10,10,236,492);
  c.textAlign='center';c.fillStyle='#e6f4ff';c.font='bold 31px Arial';c.fillText('S  /  C',128,67);
  for(let i=0;i<7;i++){c.beginPath();c.ellipse(128,176,35,78,i*.26,0,TAU);c.stroke()}
  c.font='bold 50px Georgia';c.fillText('ARGENT',128,327,211);c.font='bold 21px Arial';c.fillText('ТОТ САМЫЙ',128,375);
  c.fillText('№  01',128,462)
 });
 let b=j.badge;b.material.map.dispose();b.material.map=label;b.visible=true;
 b.geometry.dispose();b.geometry=new T.PlaneGeometry(.715,1.43);b.position.set(0,-.12,j.r+.018);b.renderOrder=9
}

let magicConfig={visc:.46,stick:.22,magnet:0,froth:.55,bounce:.18,color:'#4596e3'},magicImage='';

function scrollButtons(){let e=$('row');$('left').hidden=e.scrollLeft<2;$('right').hidden=e.scrollLeft+e.clientWidth>=e.scrollWidth-2}
$('row').onscroll=scrollButtons;
for(let id of ['left','right'])$(id).onclick=()=>{let e=$('row');e.scrollBy({left:(id==='left'?-1:1)*e.clientWidth*.68,behavior:'smooth'})};
const labNames=['Пробирка','Мерный стакан','Компрессор','Шланги','Проигрыватель'];
// 8 x 8 offline renders from portraits.cjs. Only commands use line icons.
function portrait(c,t,i,card){
 if(card){
  const n=[...orbits22,...extraFood22,...metals22,...gems22].findIndex(x=>x[0]===card.data?.design);
  if(n>=0){const tile=document.createElement('i');tile.className='extra22';tile.style.backgroundPosition=(n%6*20)+'% '+(Math.floor(n/6)*100/3)+'%';c.append(tile);return}
  if(card.kind==='tool'){t=1;i=card.mode}
  else if(card.kind==='part'){t=0;i=card.data.additive??card.data.k}
  else if(card.data.index>=21){t=2;i=vessels.indexOf(card.data.name)}
  else if(card.data.index>=5){let idx=card.data.index;t=idx===7?4:6;i=idx===7?2:idx===5?1:idx===6?2:idx-5}
  else{t=2;i=vessels.indexOf(card.data.name)}
  let tint=card.data?.tint??card.data?.c;
  if(tint!=null&&!card.data.device){
   const dot=document.createElement('i');dot.className='swatch';dot.style.backgroundColor='#'+new T.Color(tint).getHexString();c.append(dot)
  }
 }
 if(t===1&&i>=names.length){c.innerHTML=svg(i===names.length?symbols.wipe:iconsUI.reset);return}
 let slot=t===0&&i>=80?171+i-80:t===6&&i>=10?140+i-10:(t===2||t===3)&&i>=40?146+i-40:t===0&&i>=72?158+i-72:t===1&&i>=17?166+i-17:t===0&&i>=52?120+i-52:t===0&&i>=42?100+i-42:t===3&&i>=34||t===2&&i>=34?110+i-34:t===1&&i>=13?116+i-13:t===2&&i===silverID?99:t===1&&i===DRYER?98:t===7?88+i:t===4&&i===4?97:t===0&&i>=32?i+56:t===0&&i>=29?i+50:(t===2||t===3)&&i>=27?i+55:t===0&&i>=27?i+37:t===1&&i>=10?i+56:t===6&&i===9?68:(t===2||t===3)&&i>=17?i+52:t===0?i:t===1?27+i:t===4?54+i:t===6?(i===0?38:i<=2?53+i:55+i):t===2&&(i===8||i===9)?54+i:37+i;
 const tile=document.createElement('i');tile.className='portrait';
 tile.style.backgroundPosition=(slot%10*100/9)+'% '+(Math.floor(slot/10)*100/17)+'%';c.append(tile)
}


let cardDrag=null;
function abortGrab(){
 if(cardDrag){cardDrag.b.dragged=Date.now();cardDrag=null}
 stopStream();$('ui').classList.remove('placing')
}
function bindGrab(b,c,t,i,put,card){
 const row=$('row');
 b.onpointerdown=e=>{
  if(cardDrag||e.button!==0||e.target.closest('.askItem,.adjust'))return;
  cardDrag={b,id:e.pointerId,x:e.clientX,y:e.clientY,begin:performance.now(),scroll:row.scrollLeft,edge:$('tray').getBoundingClientRect().top,state:'wait'};
  b.setPointerCapture(e.pointerId)
 };
 function track(e){
  let a=cardDrag;if(a?.b!==b||a.id!==e.pointerId)return;
  const dx=e.clientX-a.x;
  if(a.state!=='grab'){
   if(e.clientY>=a.edge||e.clientY>=a.y){
    if(Math.abs(dx)>4||a.state==='scroll'){row.scrollLeft=a.scroll-dx;a.state='scroll'}
    return
   }
   a.state='grab';play22('page',.24)
  }
  const img=$('preview');
  if(img.hidden){
   cancelTake();img.innerHTML=c.innerHTML;img.hidden=false;drawer(false);$('ui').classList.add('placing');
   tone(350,.048,540,.015)
  }
  img.style.left=e.clientX+'px';img.style.top=e.clientY+'px';
  if(t===0&&(pouringGrains(i)||i===0||!real&&(liquid(i)||i===28)))waterPoint(e,i)
 }
 b.onpointermove=track;
 b.onlostpointercapture=b.onpointercancel=e=>{if(cardDrag?.id===e.pointerId&&cardDrag.b===b)abortGrab()};
 b.onpointerup=e=>{
  const a=cardDrag;if(a?.b!==b||a.id!==e.pointerId)return;
  track(e);const flowed=pouringTouch?.flow;
  abortGrab();
  if(a.state==='scroll')return;
  if(a.state==='wait'){if(card)chooseSaved(card);return}
  if(e.clientY>innerHeight-7||flowed)return;
  const pt=grabPoint(e);placeHeight=pt.y;
  try{put(pt.x,pt.z)}finally{placeHeight=null}
 }
}


const almanac=[
 'Магнитная смесь сближает погружённые предметы. Брось в чашу шарики.',
 'Добавляет упругость. Урони в смесь шарик или кусочек мыла.',
 'Делает смесь липкой и густой. Попробуй вытянуть её ложкой.',
 'Помогает взбить пену венчиком или миксером.',
 'Разбавляет густую смесь, чтобы она легче текла.',
 'По жидкости бегут радужные полоски.',
 'При контакте постепенно превращает соседнюю жидкость в такую же.',
 'Вылей из флакона. На поверхности начнут расти большие пузыри.',
 'Тянется за пальцем и сцепляется в упругий комок. Вылей и потяни.',
 'Охлаждает капли после выливания. Лёд можно передвинуть или растопить горелкой.',
 'Нагревается после выливания и пускает пузыри.',
 'После выливания закручивает капли вокруг центра чаши.',
 'Освободи из бутылки, чтобы капли поднялись в воздух.',
 'Плавно меняет цвет, даже внутри флакона.',
 'Пенится после выливания. Для густой пены взбей миксером.',
 'Нагрей горелкой выше 35 градусов, чтобы смесь начала переливаться.',
 'Вылей в чашу. Поток закручивается и замерзает.',
 'Смешай с водой и охлади криопушкой. В холоде масляные капли поднимаются.',
 'Встряхни или перелей. Быстрые капли меняют цвет и пускают пузыри.',
 'Охлади криопушкой. На холоде становится липким и тягучим.',
 'При контакте с водой поднимает вихрь. Вне бутылки выпускает пузыри.'
];
function itemHelp(b,t,i,name){
 const hint=t===0&&i>=80?fresh[i-80][3]:t===1&&i===2?'Опусти ложку в смесь. Подними за ручку и наклони или нажми «Вылить».':t===6&&i>=10?tableware[i-10][4]:(t===2||t===3)&&i>=40?series[i-40][3]:t===0&&i>=72?pigments[i-72][3]:t===0&&i>=42?pantry[i-42][3]+' Коснись для порции или вытяни и подержи две секунды, чтобы сыпать непрерывно.':t===0&&pouringGrains(i)&&i<12?'Коснись для порции. Вытяни карточку на стол и подержи две секунды для непрерывной струи.':t===1&&i>=13&&i<names.length?toolNotes[i-13]:t===3&&i>=34?extraPotions[i-34][4]:name===silverName?'Серебряная серия № 01. Густой шампунь с двойной пеной. Взбей венчиком в воде.'+(real?' Если опустошить флакон, мама заметит.':''):t===1&&i===DRYER?'Направь сопло на пену, капли или парус. Кнопка «Фен» переключает три скорости и выключает обдув. Стрелки разворачивают фен. Тёплым потоком можно сушить мокрое мыло, испарять воду на столе и растапливать лёд.':t===3?almanac[i<13?i-8:i-12]:t===7?[
 'Выбери корпус и коснись карточки детали или положи её на кораблик. Нажми «В путь».',
 'Два поплавка лучше держат груз. Добавляй детали касанием и снимай в обратном порядке.',
 'Добавляет скорость. Поставь на корпус или катамаран.',
 'Каюта для капитана. Её можно совместить с парусом и флагом.',
 'Самый быстрый ход на воде. Нажми «В путь» на собранном кораблике.',
 'Сигнальный флажок крепится на корме.',
 'Увеличивают плавучесть. Попробуй добавить груз до и после установки.',
 'Погружает корпус глубже в воду. Проверь, как изменится осадка.',
 'Тормозит кораблик. Чтобы снова плыть, выбери «Поднять якорь».'
 ][i]:t===4?['Набирай небольшие пробы пипеткой.','Перелей смесь сюда для опыта.','Выбери, откуда и куда перекачать жидкость, затем включи насос.','Настрой соединение через компрессор.','Поставь на стол и нажми «Проигрыватель». Выбери запись или свой файл. Повтор действует в этой комнате.'][i]:
 t===0?({0:'Коснись для порции воды 132 мл. Для струи вытяни карточку вверх и удерживай две секунды.',5:'Откалывай кусочки и растворяй в воде. Чем мельче, тем быстрее.',12:'Надави прессом на край. От сильного давления лопнет целиком.',13:'Разрушается легче обычного желе. Попробуй прижать самый край.',18:'Тает в воде. Горелка ускоряет таяние.',24:'Добавь в воду и размешай для окраски.',25:'Увеличивает вязкость воды.',26:'Помогает вспенить воду. Взбей венчиком.',27:'Лопается от удара или при сдавливании.',28:'Вытягивай пальцем липкие нити.',29:'Быстро растворяется в воде. Взбей, чтобы получить пену.',30:'Охлаждает воду. Для заморозки добавь ещё.',31:'Нагревает и окрашивает воду.'})[i]:null;
 if(!hint)return;
 let q=document.createElement('div');q.className='askItem';q.textContent='?';q.role='button';q.tabIndex=0;q.setAttribute('aria-label','О предмете «'+name+'»');
 q.onclick=e=>{e.stopPropagation();dialog(false);$('title').textContent=name;$('copy').textContent=hint};
 q.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();q.click()}};
 b.append(q)
}
let nextChaos=0;
function chaosStep(){
 if(!config.chaos||clock<nextChaos)return;
 nextChaos=clock+1.6;
 const subjects=parts.filter(p=>!p.gone&&!p.downPipe&&p.k!==7).concat(jars);
 if(hand.enabled)subjects.push(hand);
 let scripts=potions.map(row=>row[2]);
 if(magicConfig.spell)scripts.push(magicConfig.spell);
 for(let o of subjects)if(o.props?.spell||o.borrowed)scripts.push(o.props?.spell||o.borrowed);
 for(let p of beads)if(p.props.spell&&!scripts.includes(p.props.spell)&&scripts.length<48)scripts.push(p.props.spell);
 let random=a=>a[Math.floor(rand()*a.length)],channel=random(['r','g','b']);
 let recipient=random(subjects),spell=random(scripts),ref=random(beads);
 if(recipient){
  recipient.borrowed=spell;
  if(recipient.c){recipient.c[channel]=1-recipient.c[channel];if(recipient.k>=32&&fleet.has(recipient))fleet.get(recipient).userData.plan='reset'}
  if(recipient.id!=null)unbake(recipient);
  let body=bodies.get(recipient)?.b;
  if(body&&recipient!==held?.item){body.wakeUp();body.velocity.y+=spell.includes('915')?5:1.75}
  if(spell[0]==='3'||spell[0]==='4')froth(recipient.x,recipient.y+.33,recipient.z,recipient.c||aqua,4)
 }
 for(let p of beads){
  let near=recipient&&(p.jar===recipient||Math.hypot(recipient.x-p.x,recipient.y-p.y,recipient.z-p.z)<1.14);
  if(!near&&!(p.jar===ref.jar&&Math.hypot(ref.x-p.x,ref.y-p.y,ref.z-p.z)<.88))continue;
  if(p.jar&&p.jar.chaosAt!==clock){unbake(p.jar);p.jar.chaosAt=clock}
  p.c[channel]=1-p.c[channel];p.chaosSpell=spell
 }
 wake()
}


let lastCategory=0,usedRecently=[];
try{let data=JSON.parse(localStorage.getItem('sea-recent'));if(Array.isArray(data))usedRecently=data.slice(0,12)}catch{}
const cleanWords=s=>s.toLowerCase().replaceAll('ё','е').trim();
function rememberItem(id){
 usedRecently=[id,...usedRecently.filter(v=>v!==id)].slice(0,12);
 try{localStorage.setItem('sea-recent',JSON.stringify(usedRecently))}catch{}
}
$('findItem').onclick=()=>{$('itemQuery').value='';inventory(9);$('itemQuery').focus()};
$('itemQuery').oninput=()=>inventory(9);
$('itemQuery').onkeydown=e=>{if(e.key==='Enter')e.target.blur();if(e.key==='Escape'){e.stopPropagation();inventory(lastCategory)}};
$('closeQuery').onclick=()=>inventory(lastCategory);
function inventory(t){if(real&&t===3)t=2;if(real&&t===10)t=0;$('mineTab').classList.toggle('on',t===10);
 if(t!==9)lastCategory=t;
 $('tabs').hidden=t===9;$('finder').hidden=t!==9;
 if(cardDrag)abortGrab();if(playing&&tab!==t)tone(460+t*24,.049,590,.013);
 cancelTake();

 $('row').scrollLeft=0;requestAnimationFrame(scrollButtons);
 tab=t;for(let i=0;i<9;i++)tabs[i].classList.toggle('on',t===i);
 $('row').replaceChildren();
 $('sky22').classList.toggle('on',t===11);if(t===11){if(!real)showSky22();return}if(t===10){showMine();return}
 if(t===5&&!savedShelf.length){
 $('row').innerHTML='<div class="emptyShelf">Подержи предмет на стрелке инвентаря 1 секунду.<br>'+(real?'Взятый предмет переносится один раз.':'Двойное касание закрепляет его для повторного использования.')+'</div>';return
 }
 let lists=[[...types.slice(0,32),...types.slice(72,80)],[...names,'Убрать лужи','Очистить'],[...vessels.slice(0,8),'Баночка','Бутыль',...vessels.slice(13,17),silverName,...vessels.slice(40,46)],[...vessels.slice(8,13),...vessels.slice(17,silverID),...vessels.slice(silverID+1,40),...vessels.slice(46)],labNames,savedShelf.map(c=>c.name),['Кувшин','Пробирка','Мерный стакан',...wares.slice(0,13).map(d=>d.name)],yard,[...types.slice(42,42+pantry.length),...types.slice(80,88)]];
 const query=cleanWords($('itemQuery').value),search=t===9;
 let items=[];
 const categories=['вещества','инструменты','банки шампуни флаконы','эликсиры','техника','сохранённые','посуда','верфь','продукты'];
 for(const category of search?[0,1,2,3,4,6,7,8]:[t]){
  lists[category].forEach((name,i)=>{
   let id=category+'-'+i;if(search){
    if(category===1&&i>=names.length)return;
    const words=cleanWords(name+' '+tr21(name)+' '+tr21(categories[category][0].toUpperCase()+categories[category].slice(1))+' '+categories[category]+(name==='Отбойник'?' молоток мини-отбойный':name==='Тот самый'?' дорогой':''));
    if(query&&!query.split(/\s+/).every(w=>words.includes(w)))return;
    if(!query&&usedRecently.length&&!usedRecently.includes(id))return
   }
   items.push({name,i,category,id})
  })
 }
 if(search&&!query&&usedRecently.length)items.sort((a,b)=>usedRecently.indexOf(a.id)-usedRecently.indexOf(b.id));
 items.forEach(({name,i,category,id})=>{
 let t=category;if(t===0&&i>=32)i+=40;if(t===8){t=0;i+=i<30?42:50}
 let card=t===5?savedShelf[i]:null;if(t===3){i+=i<5?8:12;if(i>=silverID)i++;if(i>=40)i+=6}if(t===2&&i===1)return;if(t===2&&i>=15)i+=25;else if(t===2&&i===14)i=silverID;else if(t===2&&i>=10)i+=3;
 if(real&&(t===3||t===2&&i===7||t===0&&([28,30,31].includes(i)||i>=72&&i<80)||t===1&&i>=17&&i<21||t===2&&i>=44||t===1&&(i===7||i>=names.length)))return;
 let b=document.createElement('button'),c=document.createElement('div');c.className='art';let label=document.createElement('span');b.dataset.category=t;if(card?.data?.design)label.dataset.literal='1';label.textContent=name===silverName?'Тот самый':name;b.append(c,label);
 if(name===silverName){b.title=name;b.classList.add('silverCard')}
 if(!search&&t===2&&(i===7||i===silverID))$('row').prepend(b);else $('row').append(b);
 if(card){
 b.classList.add('savedCard');if(card.pinned)b.classList.add('pinned');b.title=real?'Перенести предмет':'Двойное касание — закрепить или открепить';
 let pin=document.createElement('span');pin.className='pinMark';pin.innerHTML=svg(card.pinned?symbols.pin:symbols.resume);b.append(pin);
 if(card.kind==='jar'&&!card.data.device){let badge=document.createElement('small');badge.textContent=card.data.cargo?.length?'× '+card.data.cargo.length:card.data.infinite?'∞':Math.round(100*card.data.volume)+'%';b.append(badge)}
 }
 if(real&&!card){
 const price=document.createElement('small');price.className='cost';price.textContent=cost(t,i)+' $';b.append(price);
 b.dataset.price=cost(t,i);if(cost(t,i)>real.cash)b.style.opacity='.67'
 }
 if(t===3)b.style.boxShadow='inset 0 -3px '+blends[i].color;
 if(t===2&&i===7){let span=document.createElement('div');span.className='adjust';span.innerHTML=svg(iconsUI.settings);b.append(span)}
 portrait(c,t,i,card);itemHelp(b,t,i,name);
 function put(x,z){
 if(card){takeItem(card,x,z);return}
 if(real&&t===4&&i===3&&!station()){drawer(false);say('Нет компрессора');return}if(real&&t===4&&i===2&&station()){drawer(false);say('Здесь уже есть компрессор');return}if(real&&!buy(cost(t,i))){drawer(false);say('Не хватает денег');return}
 if(t!==1||i<names.length)rememberItem(id);if(search)$('itemQuery').blur();drawer(false);
 if(t===0)spawn(i,x,z);
 if(real&&t===1&&hand.enabled&&i!==11){savedShelf.push(recordItem(hand));sample=null;discard(hand);updateCount()}
 if(t===1){if(i<names.length)choose(i,x,z);else if(i===names.length)wipe();else dialog(true)}
 if(t===2&&(i===8||i===9))placeDish(i-4,x,z);else if(t===2&&i===7&&x===undefined)tuneMagic();else if(t===2||t===3)useVessel(i,x,z);
 if(t===7)placeKit(i+32,x,z);if(t===4)i===4?placeKit(41,x,z):placeLab(i,x,z);if(t===6){if(!i)useVessel(1,x,z);else if(i<=2)placeLab(i-1,x,z);else placeDish(i-3,x,z)}
 }
 if(t!==1||i<names.length)bindGrab(b,c,t,i,put,card);
 b.onclick=e=>{if(!e.target.closest('.adjust')&&(t!==1||i<names.length))return;if(Date.now()-b.dragged<350)return;if(card)chooseSaved(card);else put()}
 })
 moreCards22(t);
 if(search){
  const n=$('row').childElementCount;
  $('matchCount').textContent=(query?'Найдено':usedRecently.length?'Недавние':'Все')+' · '+n;
  if(!n)$('row').innerHTML='<div class="emptyShelf">Нет совпадений. Попробуй другое название.</div>'
 }
}
for(let i=0;i<9;i++)tabs[i].onclick=()=>inventory(i);

let draft;
// Sandbox soundtrack. The movie and the in-room record player have separate audio paths.
const lounge={file:null,draftFile:null,source:null,bus:null,preview:false,request:0,stamp:null};

function stopLounge(){
 const b=lounge.bus;
 if(b){
  clearInterval(b.interval);let t=audioCtx.currentTime;
  b.node.gain.setTargetAtTime(0,t,.019);setTimeout(()=>b.node.disconnect(),165);lounge.bus=null
 }
 if(lounge.source){
  let a=lounge.source;lounge.source=null;a.onerror=null;a.pause();const url=a.src;a.removeAttribute('src');a.load();URL.revokeObjectURL(url)
 }
 lounge.stamp=null
}
function syncLounge(){
 const pref=!$('prefs').hidden,settings=pref?draft:config,file=pref?lounge.draftFile:lounge.file;
 const active=!!file&&!document.hidden&&!windowInactive&&!film&&!real?.terminal&&settings?.bgOn&&settings.bgGain>0&&(pref?lounge.preview:playing);
 if(!active){if(lounge.stamp)stopLounge();return}
 const stamp=file;
 if(lounge.stamp!==stamp){
  stopLounge();
  if(!audioCtx)return;
  lounge.stamp=stamp;
  if(file){
   const a=lounge.source=new Audio(URL.createObjectURL(file));a.loop=true;
   a.onerror=()=>{
    if(a!==lounge.source)return;
    if(file===lounge.draftFile)lounge.draftFile=null;
    if(file===lounge.file)lounge.file=null;
    stopLounge();syncLounge();$('bgLabel').textContent='Не удалось проиграть файл'
   };
   a.volume=settings.bgGain*.01;a.play().catch(e=>{if(e.name!=='AbortError')a.onerror?.()})
  }
 }
 if(lounge.source&&lounge.source.volume!==settings.bgGain*.01)lounge.source.volume=settings.bgGain*.01;
 if(lounge.bus&&lounge.bus.volume!==settings.bgGain){
  lounge.bus.volume=settings.bgGain;lounge.bus.node.gain.setTargetAtTime(.005*settings.bgGain,audioCtx.currentTime,.034)
 }
}
function musicControls(){
 $('bgOn').checked=draft.bgOn;$('bgGain').value=draft.bgGain;$('bgLevel').textContent=draft.bgGain+'%';
 $('bgListen').disabled=!lounge.draftFile;$('bgListen').textContent=lounge.preview?'Стоп':'Слушать';
 $('bgDefault').classList.toggle('on',!lounge.draftFile);
 $('bgLabel').textContent=lounge.draftFile?lounge.draftFile.name+' · на этот сеанс':'Выбери свою музыку';
 syncLounge()
}
function startLoungePreview(){
 try{audioCtx??=new AudioContext();audioCtx.resume()}catch{}
 lounge.preview=draft.bgOn=true;if(!draft.bgGain)draft.bgGain=25;musicControls()
}
$('bgListen').onclick=()=>{if(!lounge.preview)startLoungePreview();else{lounge.preview=false;musicControls()}};
$('bgOn').oninput=e=>{draft.bgOn=e.target.checked;if(!draft.bgOn)lounge.preview=false;musicControls()};
$('bgGain').oninput=e=>{draft.bgGain=+e.target.value;musicControls()};
$('bgDefault').onclick=()=>{lounge.request++;lounge.draftFile=null;lounge.preview=false;musicControls()};
$('bgChoose').onclick=()=>{$('bgFile').value='';$('bgFile').click()};
$('bgFile').onchange=async e=>{
 const file=e.target.files?.[0];if(!file)return;
 const token=++lounge.request,url=URL.createObjectURL(file),probe=new Audio();
 try{
  $('bgLabel').textContent='Проверяю запись…';
  await new Promise((ok,no)=>{probe.onloadedmetadata=ok;probe.onerror=no;probe.preload='metadata';probe.src=url});
  if(token!==lounge.request||$('prefs').hidden)return;
  if(!(probe.duration>0))throw Error();
  lounge.draftFile=file;startLoungePreview()
 }catch{if(token===lounge.request)$('bgLabel').textContent='Не удалось открыть. Попробуй MP3 или WAV.'}
 finally{probe.removeAttribute('src');probe.load();URL.revokeObjectURL(url)}
};
window.addEventListener('pagehide',stopLounge);
window.addEventListener('blur',stopLounge);
document.addEventListener('visibilitychange',syncLounge);

$('fine').oninput=e=>{draft.fineness=Number(e.target.value);paintOptions()};
$('gain').oninput=e=>{draft.gain=+e.target.value;paintOptions()};
function paintOptions(){perfUI();if(videoKit)$('recordBeta').checked=!!draft.recordBeta;
 $('gain').value=draft.gain;$('loud').textContent=draft.gain+'%';
 $('fine').value=draft.fineness;$('fineLabel').textContent=draft.fineness===1?'1×':'1/'+draft.fineness;
 [...$('levels').children].forEach((b,i)=>b.classList.toggle('on',draft.level===i));
 $('percent').textContent=draft.scale+'%';$('scale').value=draft.scale;$('rate').innerHTML=svg('M3 19V12M9 19V8M15 19V5M21 19V3')+draft.rate;
 for(let k of ['realistic','chaos','sound','adapt','refraction','detail'])$(k).checked=draft[k]
}
$('quality').onclick=$('settings').onclick=()=>{draft={...config};prefs22();paintOptions();$('prefs').hidden=false;lounge.preview=playing&&draft.bgOn;lounge.draftFile=lounge.file;lounge.request++;musicControls()};
[...$('levels').children].forEach((b,i)=>b.onclick=()=>{
 draft.level=i;if(i<3)[draft.scale,draft.rate,draft.refraction,draft.detail]=presets[i];paintOptions()
});
$('rate').onclick=()=>{draft.rate=draft.rate===60?30:60;draft.level=3;paintOptions()};
for(let k of ['realistic','chaos','sound','adapt','refraction','detail','scale'])$(k).oninput=e=>{draft[k]=k==='scale'?+e.target.value:e.target.checked;if(draft[k]&&k==='realistic')draft.chaos=false;if(draft[k]&&k==='chaos')draft.realistic=false;if(!['realistic','sound','chaos'].includes(k))draft.level=3;paintOptions()};
$('save').onclick=()=>{let swap=!!draft.realistic!==!!config.realistic;if(swap&&playing)$('back').click();if(signal22.mode==='full')signal22.maps=$('bonus22').checked;else if(['declined','retro'].includes(signal22.mode))signal22.mode=$('bonus22').checked?'retro':'declined';store22('orbit',signal22);prefs22();if(tab===11||tab===3)inventory(signal22.mode==='declined'?0:tab);config=draft;document.body.dataset.theme=config.theme;applyLang21();lounge.file=lounge.draftFile;lounge.preview=false;homeLabel();if(!config.chaos){for(let p of beads)delete p.chaosSpell;for(let p of parts.concat(jars,hand))delete p.borrowed}renderScale=1;for(let j of jars)unbake(j);wake();try{localStorage.setItem('sea-prefs',JSON.stringify(config))}catch{}$('prefs').hidden=true;syncLounge();resize();tone()};
function paintSwatch(){
 let c=new T.Color().setHSL(+$('hue').value/360,+$('sat').value/100,+$('lum').value/100,T.SRGBColorSpace);
 return $('swatch').style.backgroundColor='#'+c.getHexString()
}
for(let col of ['#ff4a79','#feb523','#69d470','#0ccdd3','#2077ff','#9244ea','#fffafa']){
 let b=document.createElement('button');b.style.background=col;b.className='round small';$('chips').append(b);b.onclick=()=>{let h=new T.Color(col).getHSL({},T.SRGBColorSpace);$('hue').value=h.h*360;$('sat').value=h.s*100;$('lum').value=h.l*100;paintSwatch()}
}
$('natural').onclick=()=>{custom=false;$('natural').classList.add('on')};
$('color').onclick=()=>{$('picker').hidden=false;paintSwatch()};
$('picker').oninput=paintSwatch;
$('apply').onclick=()=>{if(pickingTone&&paintDraft){paintDraft[pickingTone]=paintSwatch();$('picker').hidden=true;pickingTone=null;updateArt();return}$('color').style.backgroundColor=$('color').value=paintSwatch();custom=true;$('natural').classList.remove('on');$('picker').hidden=true};
function dialog(reset){if(real&&reset)return;$('ok').disabled=false;
 $('modal').hidden=false;$('cancel').hidden=!reset;
 $('title').textContent=reset?'Очистить стол?':'Как играть';
 $('copy').innerHTML=reset?'<p>Очистится только эта комната. Три ручных сохранения останутся.</p>':guide21.map(([t])=>'<p>'+t+'</p>').join('');
 $('ok').innerHTML=svg(symbols.yes)+(reset?'Очистить':'Понятно');
$('ok').onclick=()=>{if(reset){seed();drawer(false)}$('modal').hidden=true}
}
$('help').onclick=$('how').onclick=()=>real?houseHelp():dialog(false);$('reset').onclick=()=>dialog(true);$('cancel').onclick=()=>$('modal').hidden=true;
$('play').onclick=()=>{try{audioCtx??=new AudioContext();audioCtx.resume()}catch{}tone();playing=true;syncLounge();$('ui').hidden=false;$('menu').hidden=true;wake();sync()};
$('back').onclick=()=>{playing=false;$('ui').hidden=true;$('menu').hidden=false;drawer(false);$('play').textContent='Продолжить'};
function goBack(){if(demo22){endDemo22();return}if(!$('mail22').hidden)return;if(!$('maps22').hidden){$('maps22').hidden=true;return}if(!$('region21').hidden){closeRegion();return}if(!$('maker21').hidden){$('maker21').hidden=true;return}if(!$('picker').hidden){pickingTone=null;$('picker').hidden=true;return}if(subject){closeArt();return}if(!$('director').hidden){$('leaveCut').click();return}if(videoKit?.busy())return;if(!$('premiere').hidden){$('premiere').hidden=true;return}if(film){endFilm();return}if(real?.clean||real?.event||real?.fridge)return;for(let k of ["analysis",'portChoice','slots','sites','magicBox','journal','prefs','modal','picker'])if(!$(k).hidden){$(k).hidden=true;if(k==='prefs'){document.body.dataset.theme=config.theme;lounge.preview=false;lounge.draftFile=lounge.file;syncLounge()}return}if(!$('tray').classList.contains('closed'))drawer(false);else if(playing)$('back').click();else return 'exit'}
window.onkeydown=e=>{if(e.key==='Escape')goBack()};


// Screen-space gestures retain the initial grab offset and a single target for the entire gesture.
const fingers=new Map(),ui=$('ui'),pickerRay=new T.Raycaster();
let held=null,downX=0,downY=0,moved=false,twist=0,pinch=0;
function project(e,h=0){
 const x=(e.clientX-innerWidth*.5)*span/innerHeight,v=(innerHeight*.5-e.clientY)*span/innerHeight;
 return {x,y:aim+v/Math.max(.01,cos(angle)),z:((h-aim)*cos(angle)-v)/Math.max(.01,sin(angle))}
}
function gesture(){
 let [a,b]=fingers.values(),x=a.clientX-b.clientX,y=a.clientY-b.clientY;return [Math.hypot(x,y),Math.atan2(y,x)]
}
function pick(e){
 let ray=pickerRay;
 scene.updateMatrixWorld(true);
 ray.setFromCamera(new T.Vector2(e.clientX*2/innerWidth-1,1-e.clientY*2/innerHeight),cam);
 let targets=[],check=(obj,type,item)=>{
 let hit=ray.intersectObject(obj,true).find(h=>{let m=h.object;while(m){if(!m.visible)return false;m=m.parent}return true});
 if(hit)targets.push({type,item,d:hit.distance})
 };
 for(let [p,m] of painted)if(!p.gone)check(m,'solid',p);for(let [p,g] of fleet)if(!p.gone)check(g,'solid',p);check(tools[mode],'tool',hand);for(let [p,m] of shards)if(!p.gone)check(m,'solid',p);
 for(let j of jars){check(j.g,'jar',j);if(!j.pitcher)check(j.cap,'cap',j)}
 for(let m of batches)if(m.count&&m!==batches[11]){
 let hit=ray.intersectObject(m,false)[0];if(hit&&m.items[hit.instanceId])targets.push({type:m.items[hit.instanceId].owner?'jar':'solid',item:m.items[hit.instanceId].owner||m.items[hit.instanceId],d:hit.distance})
 }
 if(faucet.visible)check(faucet,'tap',null);if(locationId===5)check(cistern,'drain',null);
 if(sprayRig.visible){
  check(rinser,'shower',null);
  if(!targets.length){
   let a=rinser.position,b=joint;
   const hit=.26+Math.min(.17,70/innerHeight);
   if(ray.ray.distanceSqToSegment(a,b)<hit*hit||ray.ray.distanceSqToPoint(a)<.52**2)return {type:'shower',item:null}
  }
 }
 let p=project(e,base);if(hand.enabled&&!targets.length){
 // Slightly widen the grip, never the entire background.
 let origin=tools[mode].localToWorld(new T.Vector3()),end=tools[mode].localToWorld(new T.Vector3(0,mode===7?.56:mode===4?3:mode===DRYER?1.64:3.74,0));
 if(ray.ray.distanceSqToSegment(origin,end)<.29**2)return {type:'tool',item:hand};
 }
 if(!targets.length){let grip=grabSlime(e);if(grip)return grip}
 let target=targets.sort((a,b)=>a.d-b.d)[0];
 if(target){
 if(target.type==='jar'&&targets.some(t=>t.type==='cap'&&t.item===target.item))target.type='cap';
 return target
 }
 if(locationId!==3&&locationId!==6&&locationId!==5&&Math.hypot(p.x,topView?p.z:0)<.58&&(topView||Math.abs(p.y-.29)<.25))return {type:'drain',item:null};
 return null
}
function anchor(e){if(held?.type==="shower"){grabJet(e);return}
 if(!held||!held.item)return;
 let {type,item:o}=held;
 let x=o.x,y=o.y,z=o.z||0;
 if(type==='solid'&&o.in){x+=basin.x;y+=basin.y}
 let p=project(e,y);
 Object.assign(held,{ox:p.x-x,oy:p.y-y,oz:p.z-z,plane:y})
}
function move(e){
 if(!fingers.has(e.pointerId)||!held)return;
 fingers.set(e.pointerId,e);
 if(Math.hypot(downX-e.clientX,downY-e.clientY)>3)moved=true;
 let {type,item:o}=held;if(type==="shower"){moveJet();return}if(!o)return;
 let part=type==='solid'&&!isSolid(o);
 let first=fingers.values().next().value;if(type!=="slime"&&hoverTransfer(first))return;
 if(fingers.size>1){
 let [g,t]=gesture(),da=Math.atan2(sin(t-twist),cos(t-twist));
 if(topView){
 if(part)o.rot=(o.rot||0)-da;else o.ta-=da;
 held.lift=true;held.plane=clamp(held.plane+(g-pinch)*7/innerHeight,.18,6.45);
 if(part)o.y=held.plane;else o.ty=held.plane;
 $('lift').value=(held.plane-base)*20
 }else{
 if(part)o.rot=(o.rot||0)-da;else o.ta-=da;
 let ax=held.ox*cos(da)+held.oy*sin(da),ay=-held.ox*sin(da)+held.oy*cos(da);
 held.ox=ax;held.oy=ay
 }
 pinch=g;twist=t;moved=true;
 if(topView){wake();return}
 }
 if(!moved)return;
 let p=project(first,held.plane),x=p.x-held.ox,y=p.y-held.oy,z=p.z-held.oz;
 if(topView){
 y=held.plane;z=clamp(z,-5.7,5.7);
 let r=o===hand?.085:o.h?Math.abs(cos(o.a))*o.h+Math.abs(sin(o.a))*o.r:isSoap(o.k)?o.r*soapSizes[o.k].y:o.r;
 let edge=overSink(x,z,-Math.min(.91,r*.52));
 let floor=edge?base:lip;
 if(edge&&o===hand){let d=basinDist(x,z);floor+=clamp((d-(locationId===1?2.54:1.41))/.96,0,1)*1.89}
 y=Math.max(y,floor+r+.046);
 if(o===hand&&y>held.plane)hand.slider=false;
 }else z=o.z;
 y=clamp(y,.21,7.25);
 if(part){Object.assign(o,{x,y,z,u:0,w:0,v:0,in:overSink(x,z)})}
 else{Object.assign(o,{tx:x,ty:y,tz:z})}
 if(type==="slime"){wake();return}
 held.toss=false;held.off=Math.abs(x)>7.54||first.clientX<=4||first.clientX>=innerWidth-4||topView&&Math.abs(z)>4.42;
 if(held.off&&Math.abs(x)>6.4){
 let ax=Math.sign(x)*(7.68+(o.r||.36));if(part)o.x=ax;else o.tx=ax
 }
 $('bin').classList.toggle('armed',held.toss);wake()
}
ui.onpointerdown=e=>{
 if(e.target!==ui||fingers.size>=2)return;
 if(!$('tray').classList.contains('closed')){drawer(false);return}
 if(!fingers.size){
 held=pick(e);if(wandMode){const o=held?.item;held=slimeGrip=null;openArt(o);return}jetPicked=held?.type==="shower";projectJet();if(!held)return;
 if(jetPicked)focusOn(null);
 downX=e.clientX;downY=e.clientY;moved=false;
 if(erase&&held.type==="slime"){for(let p of beads)if(canStretch(p)&&Math.hypot(p.x-slimeGrip.x,p.y-slimeGrip.y,p.z-slimeGrip.z)<1.3)p.time=8;slimeGrip=held=null;wake();return}
 if(erase&&held.item){discard(held.item);held=null;return}
 if(held.type==="slime")focusOn(null);else if(held.item){let o=held.item;if(auto)stopAuto();if(o===hand)hand.slider=false;focusOn(o);o.guideUntil=0}
 anchor(e)
 }
 fingers.set(e.pointerId,e);ui.setPointerCapture(e.pointerId);
 if(fingers.size===2){if(held.type==="shower")moveJet();held.toss=false;resetTransfer();[pinch,twist]=gesture()}
};
ui.onpointermove=move;
function release(e){
 if(!fingers.has(e.pointerId))return;
 resetTransfer();
 if(!fingers.delete(e.pointerId)||!held)return;
 if(fingers.size){anchor([...fingers.values()][0]);return}
 let {item:o,type,toss,off}=held;held=null;slimeGrip=null;$('edge').classList.remove('throw');
 if(toss&&moved&&o&&e.type==='pointerup'){discard(o);return}
 if(off&&moved&&o&&e.type==='pointerup'){
 let b=bodies.get(o)?.b;
 if(b){b.wakeUp();if(Math.abs(o.x)>6.35)b.velocity.x=Math.sign(o.x)*5.35;else b.velocity.z=Math.sign(o.z)*3.2}
 else if(Math.abs(o.x)>6.35)o.u=Math.sign(o.x)*3;
 }
 if(type==='jar'||type==='cap'){
 if(!moved&&e.type==='pointerup'){
 if(type==='cap')toggle();else if(!o.device)say(o.name+' • '+Math.round(o.volume*100)+'%')
 }
 }
 
 if(fit(o)&&moved&&!off&&e.type==='pointerup')connectPart(o.k,o.x,o.z,o.y,o);
 if(type==='shower'){sprayGrab=false;if(!moved&&e.type==='pointerup')switchShower();else updateShower()}if(type==='tap'&&!moved)toggleTap();if(type==='drain'&&!moved)toggleDrain();
 wake()
}
ui.onpointerup=ui.onpointercancel=ui.onlostpointercapture=release;
ui.onwheel=e=>{if(jetPicked&&e.target===ui){sprayPose.yaw=clamp(sprayPose.yaw+Math.sign(e.deltaY)*.12,-2.85,2.85);setSprayer();return}if(topView&&e.target===ui){hand.slider=true;hand.tx=hand.x;hand.ta=hand.a;hand.ty=clamp(hand.ty-e.deltaY*.004,base+basin.y,3.51+basin.y);sync();wake()}};
window.onblur=()=>{windowInactive=true;stopLounge();sprayGrab=false;updateShower();silenceLoops();slimeGrip=null;abortGrab();resetTransfer();fingers.clear();held=null;basin.ty=0;wake()};

let old=0,elapsed=0,frames=0;
let budgetMs=0,budgetFrames=0,lastResize=0;function tick(now){
 requestAnimationFrame(tick);
 if(document.hidden)return;
 if(now-old<1000/config.rate-1.6)return;
 let raw=now-old,dt=clamp(raw/1000,0,.0667);old=now;
 syncLounge();audioUpdate();hud21(now);signalTick22(raw*.001);
 if(playing&&$('region21').hidden&&$('maker21').hidden&&houseTick(now))return;
 if(playing&&config.adapt&&awake>0&&raw<220&&now-lastResize>2100){
 budgetMs+=raw;budgetFrames++;
 if(budgetFrames>=28){
 let ms=budgetMs/budgetFrames,target=1000/config.rate;
 let scale=clamp(renderScale+(ms>target*1.36?-.14:ms<target*1.06?.06:0),.58,1);
 if(Math.abs(scale-renderScale)>.03){renderScale=scale;lastResize=now;resize()}
 budgetMs=budgetFrames=0
 }
 }
 if(!$('mail22').hidden||!$('maps22').hidden||!$('region21').hidden||!$('maker21').hidden||subject||!$('analysis').hidden||!$('portChoice').hidden||!$('slots').hidden||!$('sites').hidden||!$('magicBox').hidden||!$('journal').hidden||!$('prefs').hidden||!$('modal').hidden||!$('picker').hidden){if(dirty&&playing){redraw();dirty=false}return}
 let target=locationId===5?(topView?1.083:.623):topView?.915:.205;
 if(target!==angle){angle=mix(angle,target,1-Math.exp(-dt*12));if(Math.abs(target-angle)<.001)angle=target;setCamera();dirty=true}
 if(playing&&(awake>0||spinning||hand.enabled&&mode>=17&&hand.setting||config.chaos||film)){
 elapsed=Math.min(elapsed+dt,(config.adapt&&beads.length>720?2:3)/60);let count=0;while(elapsed>=1/60&&count++<3){step(1/60);elapsed-=1/60}dirty=true
 }
 if(dirty){redraw();frames++}
 
}
const symbols={saved:'M4 8H20V21H4ZM3 3H21V8H3ZM9 12H15',pin:'M7 3H17L15 6V12L19 15H5L9 12V6ZM12 15V22',
 play:'M12 5V19M5 12H19',resume:'M7 4L20 12 7 20Z',how:'M6 4Q12 2 12 6Q12 2 19 4V20Q12 18 12 21Q12 18 5 20V4ZM12 6V20',quality:iconsUI.settings,slotsBtn:'M4 3H17L21 7V21H3V3ZM8 3V10H16V3M8 21V15H16V21',site:'M3 9L12 3 21 9 12 15ZM3 14L12 20 21 14',erase:'M3 15L14 4Q15 3 16 4L21 9 10 20H7ZM9 9L16 16M10 20H21',wipe:'M4 14L8 6H21L17 14ZM4 14V19H17V14M17 19L21 10V6',split:'M13 2L5 14H11L9 22 19 9H13Z',remove:'M3 6H21M9 6V3H15V6M5 6L7 21H17L19 6M10 10V17M14 10V17',drain:'M12 3V14M7 10L12 15 17 10M4 16V20H20V16',lid:'M12 3V21M3 12H21',close:'M5 5L19 19M19 5L5 19',yes:'M4 12L9 17 20 6',pickTexture:'M3 4H21V20H3ZM3 17L9 10 13 14 16 11 21 16M15 8H16',help:'M8 8A4 4 0 1 1 14 11Q12 12 12 15M12 19V20M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12'
};
Object.assign(iconsUI,symbols);$('bin').innerHTML=svg(symbols.remove)+'Удалить';
for(let id of ['play','resume','how','quality','slotsBtn','site','erase','wipe','split','remove','help','pickTexture','closeSites','dismissMagic','clearTexture','makeMagic','leaveSlots','done','save','apply','cancel','natural']){
 let el=$(id);if(!el)continue;
 el.innerHTML=svg(symbols[id]||(['save','apply','makeMagic','done','natural'].includes(id)?symbols.yes:symbols.close))+(id==='help'?'':el.textContent)
}
[...$('levels').children].forEach((el,i)=>el.innerHTML=svg([symbols.site,'M3 19V12M9 19V8M15 19V5','M3 19V12M9 19V8M15 19V5M21 19V3',iconsUI.settings][i])+el.textContent);
for(let i=0;i<4;i++)tabs[i].innerHTML=svg([iconsUI.pour,iconsUI.settings,'M9 3H15V8L18 11V21H6V11L9 8ZM9 6H15','M8 3H16M10 3V10L4 19Q3 21 6 21H18Q21 21 20 19L14 10V3M8 15H16'][i])+tabs[i].textContent;
$('right').innerHTML=svg('M8 4L16 12 8 20');$('left').innerHTML=svg('M16 4L8 12 16 20');
let wandMode=false,subject=null,paintDraft=null,pickingTone=null;
const painted=new Map(),paintClock={value:0};
function paintMaterial(m,art,jar=false){
 const geo=m.geometry;geo.computeBoundingBox();
 const box=geo.boundingBox,ext=box.getSize(new T.Vector3()),min=box.min.clone();
 let mat=m.material;
 const uniforms={artMin:{value:min},artScale:{value:new T.Vector3(1/(ext.x||1),1/(ext.y||1),1/(ext.z||1))},artA:{value:new T.Color(art.one)},artB:{value:new T.Color(art.two)},clockArt:paintClock,
 styleArt:{value:new T.Vector4(art.pattern,art.motion,art.speed,art.glow?1:0)},inkMap:{value:null}};
 if(art.pattern===6&&art.image){
  const tex=new T.TextureLoader().load(art.image,()=>{dirty=true});tex.colorSpace=T.SRGBColorSpace;uniforms.inkMap.value=tex;mat.userData.customMap=tex
 }
 mat.customProgramCacheKey=()=>jar?'wandGlass20':'wandSolid20';
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader='varying vec3 artP;uniform vec3 artMin,artScale;\n'+shader.vertexShader.replace(/void main\s*\(\s*\)\s*\{/,'$& artP=(position-artMin)*artScale;');
  const code=`varying vec3 artP;
  uniform vec3 artA,artB;uniform float clockArt;uniform vec4 styleArt;uniform sampler2D inkMap;
  vec3 artColor(){
   vec2 p=artP.xy;float mode=styleArt.x,t=clockArt*(.32+styleArt.z*.31),k=0.;
   if(mode>5.5)return texture2D(inkMap,p).rgb;
   if(mode>.5)k=p.y;
   if(mode>1.5)k=smoothstep(-.12,.12,sin(35.*(p.y+.39*p.x)));
   if(mode>2.5)k=1.-smoothstep(.2,.25,length(fract(p*6.)-.5));
   if(mode>3.5)k=mod(floor(7.*p.x)+floor(7.*p.y),2.);
   if(mode>4.5)k=smoothstep(-.12,.12,sin(p.y*27.+2.*sin(p.x*11.)));
   if(styleArt.y>1.5)k=.5+.5*sin(t+k*3.14);
   else if(styleArt.y>.5)return .45+.44*cos(t+vec3(0.,2.094,4.188)+k*3.5);
   return mix(artA,artB,k);
  }\n`;
  shader.fragmentShader=code+(jar?shader.fragmentShader.replace('gl_FragColor=vec4(col,a);','gl_FragColor=vec4(mix(col,artColor(),.52),max(a,.46));'):shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb=artColor();').replace('#include <opaque_fragment>', 'outgoingLight+=artColor()*styleArt.w*.5;\n#include <opaque_fragment>'))
 };
 mat.needsUpdate=true
}
function freePaint(m){m.userData.customMap?.dispose();m.dispose()}
function clearPaint(p){
 const m=painted.get(p);if(!m)return;
 m.removeFromParent();freePaint(m.material);painted.delete(p)
}
function drawPaint(p,batch){
 let m=painted.get(p);
 if(!m){
  m=mesh(scene,solids22[p.art.form22]||(p.model?geometry21(p.model):batch.geometry),batch.material.clone());if(p.model)m.material.side=T.DoubleSide;m.material.color.setHex(0xffffff);m.renderOrder=batch.renderOrder;
  paintMaterial(m,p.art);painted.set(p,m)
 }
 m.position.copy(mat.position);m.scale.copy(mat.scale);m.quaternion.copy(mat.quaternion)
}
function artJar(j,art,loading=false){closeColumn23(j);
 const ratio=(art?.size||1)/(j.art?.size||1),oldY=j.y;
 if(!loading)unbake(j);
 j.h*=ratio;j.r*=ratio;j.spoutX*=ratio;
 if(!loading)j.y=j.ty=Math.max(j.y,(overSink(j.x,j.z)?base:lip)+j.h*Math.abs(cos(j.a))+j.r*Math.abs(sin(j.a))+.013);
 j.g.scale.setScalar(art?.size||1);
 if(j.shell.material!==glass)freePaint(j.shell.material);
 j.shell.material=glass;
 if(art){
  const material=glass.clone();material.uniforms=gu;j.shell.material=material;paintMaterial(j.shell,art,true)
 }
 j.art=art;cavity(j);
 if(loading)return;
 let contents=beads.filter(p=>p.jar===j);
 if(ratio!==1){
  for(const p of contents){p.x=j.x+(p.x-j.x)*ratio;p.y=j.y+(p.y-oldY)*ratio;p.z=j.z+(p.z-j.z)*ratio}
  for(let n=j.pattern.length;n<contents.length;n++){
   const p=contents[n];p.jar=null;p.x=j.x+sin(n*2.4)*.1;p.z=j.z+cos(n*2.4)*.1;p.y=j.y+j.h+.22+.125*(n%28);p.v=0
  }
 }
 measure()
}
function styleObject(o,art){
 const rec=bodies.get(o);if(rec){world.removeBody(rec.b);bodies.delete(o)}
 if(o.id!=null){artJar(o,art);meter='';sync()}
 else{
  const prev=o.art?.size||1,ratio=(art?.size||1)/prev;
  o.r*=ratio;o.art=art;o.wear=0;o.recut=true;
  if(ratio!==1)o.y=Math.max(o.y,(overSink(o.x,o.z)?base:lip)+o.r*(isSoap(o.k)?soapSizes[o.k].y:jelly(o)?.86:1)+.012);
  releaseShard(o);clearPaint(o);
  if(art)o.c.set(art.one)
 }
 wake(2);dirty=true
}
function toggleWand(state){
 wandMode=!!state&&!real;$('wand').classList.toggle('on',wandMode);
 if(wandMode){erase=false;drawer(false);sync()}
}
function closeArt(){makingObject=null;$('artApply').textContent='Готово';
 subject=null;pickingTone=null;paintDraft=null;$('magicTouch').hidden=true
}
const traitNames22=['sol','foam','break','float','bounce','speed'];
function trait22(k){
 return {sol:isSoap(k)||k===4||k===2,foam:isSoap(k)||k===4,break:isSoap(k)||[3,12,13,18,27].includes(k),float:isSoap(k)||[4,9,10,11].includes(k),bounce:k===6?62:k===12?36:4,speed:isSoap(k)?4:k===4?66:76}
}
function displayTraits22(t){
 for(const key of traitNames22){
  const el=$(key+'22');if(el.type==='checkbox')el.checked=!!t[key];else el.value=t[key]
 }
 $('speed22').disabled=!t.sol;
}
$('copy22').onchange=()=>{
 const id=$('copy22').value;
 if(id!=='custom')displayTraits22(trait22(id?+id:subject.k));
 if(id)$('artLock').checked=false;
 updateArt()
};
for(const key of traitNames22)$(key+'22').oninput=()=>{$('copy22').value='custom';$('speed22').disabled=!$('sol22').checked};
function readTraits22(){
 const id=$('copy22').value;if(!id||subject.id!=null)return null;
 const t={id};for(const k of traitNames22){let el=$(k+'22');t[k]=el.type==='checkbox'?el.checked:+el.value}return t
}
function breakCustom22(p){
 if(p.gone||p.r<.018||p.hitAfter>clock)return;
 p.hitAfter=clock+.34;textureSound('snap',.53);
 if(p.r<.095){
  p.gone=true;
  if(held?.item===p){held=null;fingers.clear();resetTransfer()}
  for(let n=0;n<4&&parts.length<470;n++){let q=particle(2,p.x+.05*cos(n*1.6),p.y,p.z+.05*sin(n*1.6),p.c);q.r=p.r*.58;q.v=.8;parts.push(q)}
 }else if(parts.length<470){
  p.r*=.794;p.recut=true;
  const q=restorePart(partData(p));q.hitAfter=p.hitAfter;q.x+=p.r*1.74;q.u=1.6;q.v=.7;p.u=-1.1;
 }
 wake()
}
function traitStep22(p,dt,t){
 let hit=p.impact||0;p.impact=0;
 if(hit>2&&t.bounce&&bodies.has(p)&&held?.item!==p)bodies.get(p).b.velocity.y=Math.min(9,hit*t.bounce/100);
 if(t.break&&!(p.safeUntil>clock)){
  if(isSoap(p.k)||jelly(p)||p.k===27)pressure(p,dt,hit);
  else if((hit>(t.id==='13'?3.4:7.6)||mode===4&&hand.enabled&&Math.hypot(hand.x-p.x,hand.z-p.z)<p.r+.45&&hand.y>p.y&&hand.y<p.y+p.r+.25)&&!(p.hitAfter>clock)&&!withstand(p,1))breakCustom22(p)
 }
 if(!p.gone&&(t.sol||t.foam))soapFilm(p,dt)
}

function defaultArt(o){
 const color=o.art?.base||'#'+(o.c||o.col).getHexString();
 return {one:color,base:color,two:'#753cff',size:1,speed:4,pattern:0,motion:0,strength:1,glow:false,lock:false}
}
function openArt(o){
 if(!o||o===hand||o.device||o.k>=32||o.k===7){say('Выбери другой предмет · касайся мыла, желе или посуды');return}
 if(auto)stopAuto();
 toggleWand(false);subject=o;paintDraft={...(o.art||defaultArt(o))};
 $('touchTitle').textContent=o.design||(o.name===silverName?'Тот самый':o.name)||types[o.additive||o.k];
 const jar=o.id!=null;$('matter22').hidden=jar;$('matter22').open=!!paintDraft.traits;
 $('artScale').min=jar?70:40;$('artScale').max=jar?155:250;
 $('hardRow').hidden=$('safeRow').hidden=jar;
 $('touchInfo').textContent=jar?'При уменьшении лишняя жидкость выльется.':'';
 $('magicTouch').hidden=false;paintForm()
}
function paintForm(){
 const v=paintDraft;
 $('copy22').value=v.traits?.id||'';displayTraits22(v.traits||trait22(subject.k));
 $('artScale').value=Math.round(v.size*100);$('artHard').value=v.strength;$('artPace').value=v.speed;
 $('artPattern').options[6].disabled=!v.image;$('artPattern').selectedIndex=v.pattern;$('artMotion').selectedIndex=v.motion;
 $('artLock').checked=v.lock;$('artGlow').checked=v.glow;updateArt()
}
function updateArt(){
 const a=paintDraft;if(!a)return;
 a.pattern=$('artPattern').selectedIndex;a.motion=$('artMotion').selectedIndex;a.speed=+$('artPace').value;
 a.lock=$('artLock').checked;a.glow=$('artGlow').checked;a.strength=clamp(Math.round(+$('artHard').value)||1,1,500);
 a.size=+$('artScale').value/100;
 a.traits=readTraits22();
 if(subject.id==null){
 const r=makingObject?.radius??subject.r/(subject.art?.size||1);
 const height=2*r*(myShapes.get(subject.model||makingObject?.model)?.half[1]??(a.form22==='bar'?.41:a.form22==='gem'?1.32:soapSizes[subject.k]?.y||1))*a.size;
 $('touchInfo').textContent='Высота ≈ '+Math.round(height/2.2*100)+'% мерного стакана'
 }
 $('artPercent').textContent=$('artScale').value+'%';$('paceRow').hidden=!a.motion;$('artHard').disabled=a.lock;
 $('toneOne').style.background=a.one;$('toneTwo').style.background=a.two;
 const x=a.one,y=a.two;
 const css=[x,'linear-gradient('+y+','+x+')','repeating-linear-gradient(45deg,'+x+' 0 11px,'+y+' 11px 22px)','radial-gradient('+y+' 29%,'+x+' 31%) 0 0/19px 19px','repeating-conic-gradient('+x+' 0 25%,'+y+' 0 50%) 0 0/28px 28px','repeating-radial-gradient(ellipse at 30% 130%,'+x+' 0 9px,'+y+' 10px 19px)','url("'+(a.image||'')+'") center/cover'];
 $('artChip').style.background=a.motion===1?'linear-gradient(125deg,#fe704c,#ffe054,#50fca1,#35d1ff,#9d55fa)':a.motion===2?'linear-gradient(125deg,'+x+','+y+')':css[a.pattern];
 $('artChip').style.maskImage=makingObject?.thumb?'url('+makingObject.thumb+')':'none';$('artChip').style.maskSize='contain';$('artChip').style.maskPosition='center';$('artChip').style.maskRepeat='no-repeat';
 $('artChip').style.filter=a.glow?'drop-shadow(0 0 6px '+x+')':'none'
}
$('magicTouch').oninput=updateArt;
$('findItem').innerHTML=svg('M17 17L22 22M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10');$('closeQuery').innerHTML=svg(symbols.close);
$('wand').innerHTML=svg('M3 19L16 6L19 9L6 22ZM12 10L15 13M5 2V8M2 5H8M19 14V20M16 17H22M18 1V5M16 3H20');
$('wand').onclick=()=>toggleWand(!wandMode);
$('touchClose').innerHTML=svg(symbols.close);$('touchClose').onclick=closeArt;
$('flipTone').innerHTML=svg('M3 8H21L16 3M21 16H3L8 21');
$('flipTone').onclick=()=>{const v=paintDraft;[v.one,v.two]=[v.two,v.one];updateArt()};
for(let k of ['one','two'])$(k==='one'?'toneOne':'toneTwo').onclick=()=>{
 pickingTone=k;let h=new T.Color(paintDraft[k]).getHSL({},T.SRGBColorSpace);
 $('hue').value=h.h*360;$('sat').value=h.s*100;$('lum').value=h.l*100;$('picker').hidden=false;paintSwatch()
};
$('artReset').onclick=()=>{paintDraft=defaultArt(subject);paintForm();paintDraft.reset=true};
$('artApply').onclick=()=>{
 const v=paintDraft,o=subject;updateArt();
 const orig=defaultArt(o);
 if(makingObject){const d={...makingObject,art:{...v}};commitDesign(d).then(ok=>{if(ok)closeArt()});return}
 if(v.reset&&!v.traits&&Object.keys(orig).every(k=>orig[k]===v[k])){if(o.c)o.c.set(v.base);styleObject(o,o.model?orig:null)}
 else{delete v.reset;if(v.pattern!==6)delete v.image;styleObject(o,v)}
 closeArt();tone(410,.19,920)
};
$('artLoad').onclick=()=>{$('artFile').value='';$('artFile').click()};
$('artFile').onchange=async e=>{
 const f=e.target.files[0],v=paintDraft;if(!f||!v)return;
 const url=URL.createObjectURL(f);
 try{
  if(!['image/png','image/jpeg','image/webp'].includes(f.type))throw Error();
  const img=new Image();img.src=url;await img.decode();if(v!==paintDraft)return;
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d');ctx.fillStyle=v.one;ctx.fillRect(0,0,256,256);
  const s=Math.min(256/img.width,256/img.height);
  ctx.drawImage(img,(256-img.width*s)/2,(256-img.height*s)/2,img.width*s,img.height*s);
  v.image=c.toDataURL('image/jpeg',.84);v.pattern=6;v.motion=0;paintForm()
 }catch{$('touchInfo').textContent='Выбери PNG, JPEG или WebP.'}
 finally{URL.revokeObjectURL(url)}
};

$('erase').onclick=()=>{toggleWand(false);erase=!erase;sync();say(erase?'Коснись предмета, чтобы убрать его':'Ластик выключен')};
$('wipe').onclick=wipe;
$('remove').onclick=()=>discard(selected);
$('split').onclick=()=>{if(selected&&isSoap(selected.k)){fracture(selected);sync()}};
function markElixir(j,i){
 let t=canvasTex(180,180,c=>{c.fillStyle='#103a47';c.strokeStyle='#ebf5ed';c.lineWidth=7;c.beginPath();c.arc(90,90,84,0,TAU);c.fill();c.stroke();c.lineWidth=2;c.scale(5,5);c.translate(6,6);
 if(i>=34){c.strokeStyle=blends[i].color;c.stroke(new Path2D(extraPotions[i-34][5]));return}if(i>=17){c.strokeStyle=blends[i].color;c.lineWidth=2.1;let pict=['M4 18L12 4 20 18ZM3 12H21','M4 5L12 13 20 5V18L12 12 4 18Z','M9 10A5 5 0 1 1 8 10M16 3A3 3 0 1 1 15 3','M4 19Q2 3 20 4Q20 21 4 19L16 8','M3 7L21 17M3 17L21 7M12 2V22','M13 2L5 14H12L10 22 20 9H13Z','M4 5H15Q26 10 16 17Q6 23 5 14Q6 8 13 11','M5 10L12 3 19 10M12 4V21','M4 16L12 4 20 16M5 19H19','M5 16Q1 8 9 9Q13 1 17 10Q25 12 19 16Z'];c.stroke(new Path2D(pict[i-17]||['M10 15V4Q12 1 14 4V15A4 4 0 1 1 10 15Z','M5 6H14Q21 3 19 9H4M6 13H18L13 19','M12 2V18M6 9L12 3 18 9M3 19H21','M12 3V9M4 5L8 10M20 5L16 10M6 17L11 12L19 19','M4 8L12 4 20 8V17L12 21 4 17ZM4 8L12 12 20 8M12 12V21','M3 9Q14 2 21 9M3 15Q14 8 21 15M3 21Q14 14 21 21'][i-27]));return}
 c.stroke(new Path2D(['M4 3V14A8 8 0 0 0 20 14V3H15V14A3 3 0 0 1 9 14V3ZM4 8H9M15 8H20','M4 4L20 7 4 11 20 15 4 19','M8 5L4 13A5 5 0 0 0 12 19L19 12A5 5 0 0 0 12 5L6 12','M6 17A4 4 0 0 1 6 9A6 6 0 0 1 18 10A4 4 0 0 1 18 18H6',iconsUI.pour][i-8]))});
 j.badge.material.map.dispose();j.badge.material.map=t;j.badge.visible=true;j.badge.geometry.dispose();j.badge.geometry=new T.PlaneGeometry(.61,.61);j.badge.renderOrder=8
}
function wrapBottle(j,image){
 if(!image)return;
 j.image=image;
 let map=new T.TextureLoader().load(image,()=>{dirty=true});map.colorSpace=T.SRGBColorSpace;
 let g=new T.CylinderGeometry(j.r*.986,j.r*.983,j.h*.87,56,28,true,-pi,TAU);
 const pos=g.attributes.position,mapData=j.radii;
 for(let i=0;i<pos.count;i++){
 let row=clamp(Math.round(((pos.getY(i)-j.h*.151)/j.h+1)*63.5),0,127)*4;
 pos.setX(i,pos.getX(i)*(mapData[row]/255)*1.108+(mapData[row+1]-128)/255);pos.setZ(i,pos.getZ(i)*(mapData[row+2]/255)*1.118/.64)
 }
 g.computeVertexNormals();
 let label=mesh(j.g,g,new T.MeshPhongMaterial({map,transparent:true,side:T.DoubleSide,shininess:25}),0,-j.h*.151,0);
 label.scale.z=.64;wetLabel21(label);j.wrap=label
}
let tentative='';
const sliders={visc:'Густота',stick:'Липкость',magnet:'Притяжение',froth:'Пена',bounce:'Упругость'};
function showTexture(s){tentative=s;$('imageSample').hidden=!s;$('imageSample').src=s||wallMap}
let draftBlocks=[];
const makerTabs=[...document.querySelectorAll('.makerTabs button')],makerPages=[...document.querySelectorAll('.makerPage')];
function showPage(i){
 makerTabs.forEach((b,k)=>{b.classList.toggle('on',i===k);makerPages[k].hidden=i!==k});
 if(i===2){$('codeNote').textContent='';$('codeBox').value=codeFor()}
}
makerTabs.forEach((b,i)=>b.onclick=()=>showPage(i));
function values(){
 let v={color:$('magicColor').value,shape:$('bottleShape').selectedIndex,spell:draftBlocks.map(a=>a.join('')).join('')};
 for(let k in sliders)v[k]=clamp(Math.round(Number($('num'+k).value)||0),0,300)/100;
 return v
}
function codeFor(){
 let v=values();
 return ['SC13',v.shape,v.color.slice(1),...Object.keys(sliders).map(k=>Math.round(v[k]*100)),v.spell||'0'].join('-')
}
function parseCode(s){
 let a=s.trim().split('-');
 if(a.length!==9||a[0]!=='SC13'||!/^[012]$/.test(a[1])||!(/^[0-9a-f]{6}$/i.test(a[2]))||!(/^(0|(?:[0-9][0-5][1-9]){1,10})$/.test(a[8])))return;
 let obj={shape:+a[1],color:'#'+a[2],spell:a[8]==='0'?'':a[8]};
 for(let [i,k] of Object.keys(sliders).entries()){
  let num=a[i+3];if(!/^\d{1,3}$/.test(num)||Number(num)>300)return;
  obj[k]=Number(num)/100
 }
 return obj
}
function makerSummary(){
 $('summary').textContent=$('bottleShape').selectedOptions[0].text+'  ·  Блоков '+draftBlocks.length+' / 10';
 let customShape=$('bottleShape').selectedIndex!==0;
 $('pickTexture').hidden=$('clearTexture').hidden=customShape;$('imageSample').hidden=customShape||!tentative;
}
$('bottleShape').onchange=makerSummary;
function fillEditor(v){
 $('knobs').replaceChildren();
 for(let [k,name] of Object.entries(sliders)){
  let l=document.createElement('label');
  l.innerHTML='<span>'+name+'</span><input aria-label="'+name+'" type="range" min="0" max="100" id="knob'+k+'"><input aria-label="'+name+' в процентах" type="number" inputmode="numeric" min="0" max="300" id="num'+k+'">%';
  $('knobs').append(l);let bar=$('knob'+k),n=$('num'+k);
  n.value=bar.value=Math.round(v[k]*100);bar.oninput=()=>n.value=bar.value;
  n.oninput=()=>bar.value=clamp(+n.value,0,100);n.onchange=()=>n.value=clamp(Math.round(+n.value),0,300)
 }
 $('magicColor').value=v.color;$('bottleShape').selectedIndex=v.shape||0;
 draftBlocks=stepsOf(v.spell||'').map(a=>a.slice());
 renderBlocks()
}
function blockColor(index){return ['#7448ad','#90429a','#1669a4','#027568','#096e86','#257343','#206490','#b34826','#554bb3','#886026'][index]}
const xPath='M6 6L18 18M6 18L18 6';
function renderBlocks(){
 makerSummary();let list=$('program');list.replaceChildren();
 $('scriptNote').textContent=draftBlocks.length?'Потяни за ручку слева, чтобы изменить порядок.':'Выбери действие слева. Оно будет повторяться в игре.';
 for(let [i,item] of draftBlocks.entries()){
  let [op,when,b]=item,row=document.createElement('div');row.className='block';row.style.setProperty('--tone',blockColor(op));
  row.innerHTML='<button class="handle" aria-label="Переместить">'+svg('M6 7H18M6 12H18M6 17H18')+'</button><span>'+actions[op]+'</span><select aria-label="Условие"></select><select class="power" aria-label="Сила"></select><button aria-label="Убрать">'+svg(xPath)+'</button>';
  let [cond,power]=row.querySelectorAll('select');
  triggers.forEach((s,j)=>cond.add(new Option(s,j,false,j===when)));
  for(let n=1;n<10;n++)power.add(new Option(n,n,false,n===b));
  cond.onchange=()=>item[1]=+cond.value;power.onchange=()=>item[2]=+power.value;
  let handle=row.firstElementChild;
  row.lastElementChild.onclick=()=>{draftBlocks.splice(i,1);renderBlocks()};
  let dest=i;
  handle.onpointerdown=e=>{handle.setPointerCapture(e.pointerId);dest=i};
  handle.onpointermove=e=>{if(!handle.hasPointerCapture(e.pointerId))return;
   let y=e.clientY,box=$('stack').getBoundingClientRect();
   if(y<box.top+18)$('stack').scrollTop-=10;if(y>box.bottom-18)$('stack').scrollTop+=10;
   [...list.children].forEach((el,k)=>{let r=el.getBoundingClientRect();if(y>=r.top&&y<=r.bottom)dest=k});
   [...list.children].forEach((el,k)=>el.classList.toggle('mark',k===dest))
  };
  handle.onpointerup=()=>{draftBlocks.splice(i,1);draftBlocks.splice(dest,0,item);renderBlocks()};
  handle.onpointercancel=renderBlocks;
  handle.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){dest=clamp(i+(e.key==='ArrowDown'?1:-1),0,draftBlocks.length-1);handle.onpointerup();list.children[dest].firstChild.focus()}};
  list.append(row)
 }
}
actions.forEach((name,i)=>{
 let btn=document.createElement('button');btn.style.setProperty('--tone',blockColor(i));btn.innerHTML=svg(symbols.play)+name;
 btn.onclick=()=>{if(draftBlocks.length>=10){$('scriptNote').textContent='Все 10 мест заняты';return}
 draftBlocks.push([i,0,4]);tone(405,.085,690);renderBlocks();$('stack').scrollTop=$('stack').scrollHeight};
 $('partsBin').append(btn)
});
$('rainDemo').onclick=()=>{fillEditor({shape:1,color:'#795be2',visc:.65,stick:.24,magnet:0,froth:.8,bounce:.18,spell:example});showPage(1)};
$('exportCode').onclick=()=>{$('codeBox').value=codeFor();$('codeNote').textContent='Код текущего зелья'};
$('copyCode').onclick=async()=>{
 let box=$('codeBox');box.focus();box.select();
 try{if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(box.value);else if(!document.execCommand('copy'))throw Error();$('codeNote').textContent='Скопировано'}
 catch{$('codeNote').textContent=document.execCommand('copy')?'Скопировано':'Выдели текст и выбери «Копировать»'}
};
$('importCode').onclick=()=>{
 let obj=parseCode($('codeBox').value);
 if(!obj){$('codeNote').textContent='Проверь код. Он должен начинаться с SC13 и содержать все поля.';return}
 showTexture('');fillEditor(obj);showPage(1);tone(415,.15,820)
};
function tuneMagic(){if(real)return;editing21=null;$('fluidTitle').value='';$('forgetFluid').hidden=true;
 $('magicBox').hidden=false;showTexture(magicImage);fillEditor(magicConfig);showPage(0)
}
$('workshop').innerHTML=svg('M9 3H15M10 3V10L4 19Q3 21 6 21H18Q21 21 20 19L14 10V3M8 15H16M17 7H22M19.5 4.5V9.5');
$('workshop').onclick=()=>{drawer(false);tuneMagic()};


$('pickTexture').onclick=()=>$('textureFile').click();
$('textureFile').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
 const img=await createImageBitmap(file),c=document.createElement('canvas');c.width=448;c.height=224;
 let ctx=c.getContext('2d');ctx.drawImage(img,0,0,448,224);img.close();showTexture(c.toDataURL('image/webp',.85))
 }catch{say('Не удалось открыть картинку')}
 e.target.value=''
};
$('clearTexture').onclick=()=>showTexture('');
$('dismissMagic').onclick=()=>$('magicBox').hidden=true;
$('makeMagic').onclick=()=>{
 magicConfig=values();magicImage=magicConfig.shape?'':tentative;$('magicBox').hidden=true;drawer(false);useVessel(7);tone(475,.19,945)
};
// Local library. OBJ is data only. No material files, URIs or executable syntax.
const myItems=[],myShapes=new Map(),myGeo=new Map();
let libraryDB,editing21=null,newShape=null;
function putLibrary(row){
 if(!libraryDB)return Promise.reject(Error('Storage'));
 return new Promise((ok,no)=>{
  const tx=libraryDB.transaction('rows','readwrite');tx.objectStore('rows').put(row);
  tx.oncomplete=()=>ok(row);tx.onabort=tx.onerror=()=>no(Error('Storage'))
 })
}
function restoreLibrary(){
 try{
 const req=indexedDB.open('soap-designs',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('rows',{keyPath:'id'});
 req.onsuccess=()=>{
  libraryDB=req.result;
  const get=libraryDB.transaction('rows').objectStore('rows').getAll();
  get.onsuccess=()=>{
   for(const r of get.result){
    if(r.shapeData)myShapes.set(r.id,r.shapeData);
    else if(!r.deleted&&!myItems.some(a=>a.id===r.id))myItems.push(r)
   }
   for(let p of parts)if(p.model){clearPaint(p);p.recut=true}
   if(tab===10)inventory(10);wake()
  }
 }
 }catch{}
}
function readOBJ(text){
 let v=[],f=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 function fail(){throw Error('Нужен OBJ с вершинами и гранями')}
 function limit(){throw Error('Лимит модели превышен')}
 if(text.length>4194304)limit();
 for(let line of text.split(/\r?\n/)){
  line=line.split('#',1)[0].trim();if(!line)continue;
  if(line.length>65536)limit();
  const [op,...a]=line.split(/\s+/);
  if(op==='v'){
   if(a.length<3||a.length>8||!a.every(t=>Number.isFinite(Number(t))))fail();
   if(v.length>=60000)limit();
   for(let i=0;i<3;i++){let x=Number(a[i]);if(!Number.isFinite(x)||Math.abs(x)>1e8)fail();v.push(x);lo[i]=Math.min(lo[i],x);hi[i]=Math.max(hi[i],x)}
  }else if(op==='f'){
   if(a.length<3)fail();if(f.length+(a.length-2)*3>60000)limit();
   let face=a.map(t=>{
    if(!/^-?\d+(?:\/-?\d*)?(?:\/-?\d+)?$/.test(t))fail();
    let n=+t.split('/')[0];if(!n)fail();n=n<0?v.length/3+n:n-1;if(n<0||n>=v.length/3)fail();return n
   });
   for(let i=2;i<face.length;i++)f.push(face[0],face[i-1],face[i])
  }else if(!['o','g','vt','vn','s','mtllib','usemtl','l','vp'].includes(op))fail()
 }
 if(!f.length)fail();
 const dim=hi.map((x,i)=>x-lo[i]),size=Math.max(...dim);
 if(size<1e-8||dim.filter(n=>n>1e-8).length<2)fail();
 const pos=Float32Array.from(v,(x,i)=>(2*x-hi[i%3]-lo[i%3])/size);
 return {pos,faces:Uint16Array.from(f),half:dim.map(n=>Math.max(.055,n/size))}
}
function geometry21(id){
 if(myGeo.has(id))return myGeo.get(id);
 const d=myShapes.get(id);if(!d)return shapes[0];
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(d.pos,3));g.setIndex(new T.BufferAttribute(d.faces,1));g.computeVertexNormals();myGeo.set(id,g);return g
}
function thumbnail21(d){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=144;
 const c=canvas.getContext('2d'),v=d.pos,f=d.faces,points=[],faces=[];
 for(let i=0;i<v.length;i+=3){
  let x=.87*v[i]+.5*v[i+2],z=.87*v[i+2]-.5*v[i];
  points.push([72+46*x,72-46*(v[i+1]*.94-z*.34),z*.94+v[i+1]*.34])
 }
 for(let i=0;i<f.length;i+=3){
  let a=points[f[i]],b=points[f[i+1]],p=points[f[i+2]];faces.push([a,b,p,a[2]+b[2]+p[2]])
 }
 for(let [a,b,p] of faces.sort((a,b)=>a[3]-b[3])){
  const n=((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/1800;
  c.fillStyle=c.strokeStyle='hsl(184 48% '+clamp(50+17*a[2]+n*28,26,82)+'%)';
  c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineTo(...p);c.closePath();c.fill();c.stroke()
 }
 return canvas.toDataURL()
}
function own21(r,x,z=0){
 if(real)return;
 if(r.fluid){
  const [cfg,img]=[magicConfig,magicImage];
  try{magicConfig=r.fluid;magicImage=r.image||'';const j=useVessel(7,x,z);j.design=r.name;return j}
  finally{magicConfig=cfg;magicImage=img}
 }
 if(parts.length>=460){say('Нет места');return}
 const p=particle(r.k,x??0,placeHeight??lip+1.05,z,r.art.one);
 p.model=r.model;p.r=r.radius;p.design=r.name;p.safeUntil=clock+.68;
 parts.push(p);styleObject(p,{...r.art});placeObject(p);focusOn(p);drawer(false);return p
}
function showMine(){
 const row=$('row');
 function card(label,run){
  const b=document.createElement('button'),c=document.createElement('div'),l=document.createElement('span');
  c.className='art';l.textContent=label;b.append(c,l);row.append(b);
  if(run){c.innerHTML=svg(symbols.play);b.onclick=run}
  return [b,c]
 }
 card('Жидкость',()=>{drawer(false);tuneMagic()});
 card('Предмет',()=>startMaker());
 for(const r of myItems){
  const [b,c]=card(r.name);b.firstElementChild.nextElementSibling.dataset.literal='1';
  if(r.thumb){let m=document.createElement('img');m.src=r.thumb;m.style.height='100%';c.append(m)}
  else portrait(c,r.fluid?2:0,r.fluid?7:r.k);
  b.style.boxShadow='inset 0 -4px '+(r.fluid?.color||r.art.one);
  let edit=document.createElement('div');edit.className='adjust';edit.innerHTML=svg(iconsUI.settings);
  edit.onclick=e=>{e.stopPropagation();if(r.fluid){drawer(false);tuneMagic();editing21=r;showTexture(r.image);fillEditor(r.fluid);$('fluidTitle').value=r.name;$('forgetFluid').hidden=false}else startMaker(r)};
  b.append(edit);bindGrab(b,c,10,0,(x,z)=>{drawer(false);own21(r,x,z)})
 }
}
function startMaker(r){
 drawer(false);editing21=r||null;newShape=null;
 $('maker21').hidden=false;$('objectTitle').value=r?.name||'';
 $('body21').value=r?.model?'obj':String(r?.k||6);
 $('forgetSolid').hidden=!r;
 $('objInfo').textContent=r?.model?'Модель загружена':'';
 $('objFile').value='';$('body21').onchange()
}
$('body21').onchange=()=>{$('objLoad').hidden=$('body21').value!=='obj'};
$('objLoad').onclick=()=>$('objFile').click();
$('objFile').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 $('toArt').disabled=true;newShape=null;
 try{
  if(!/\.obj$/i.test(file.name)||file.size>4194304)throw Error('Нужен OBJ до 4 МБ');
  newShape=readOBJ(await file.text());
  $('objInfo').textContent='V '+newShape.pos.length/3+'  /  △ '+newShape.faces.length/3
 }catch(err){$('objInfo').textContent=err.message}
 finally{$('toArt').disabled=false;e.target.value=''}
};
const unique21=()=>String(Date.now())+'-'+Math.floor(rand()*1e8);
let makingObject=null;
$('toArt').onclick=async()=>{
 const tag=$('body21').value,isModel=tag==='obj',k=isModel?6:+tag;
 let model=isModel?editing21?.model:null,thumb=isModel?editing21?.thumb:null;
 if(isModel&&newShape){
  model=unique21();
  try{await putLibrary({id:model,shapeData:newShape})}catch{$('objInfo').textContent='Нет места для сохранения';return}
  myShapes.set(model,newShape);thumb=thumbnail21(newShape)
 }
 if(isModel&&!model){$('objInfo').textContent='Выбери модель';return}
 const o=particle(k,0,3,0);o.r=model?.43:k===6?.35:k===12?.43:.34;o.name=$('objectTitle').value.trim()||'Объект '+(myItems.length+1);
 o.art=editing21?.art?{...editing21.art}:defaultArt(o);
 makingObject={id:editing21?.id||unique21(),name:o.name,k,model,thumb,radius:o.r};
 $('maker21').hidden=true;openArt(o);$('artApply').textContent='Сохранить в «Мои»'
};
$('cancelMaker').onclick=()=>$('maker21').hidden=true;
async function commitDesign(r){
 try{await putLibrary(r)}catch{dialog(false);$('title').textContent='Нет места для сохранения';$('copy').textContent='Проверь доступ к хранилищу.';return false}
 let i=myItems.findIndex(x=>x.id===r.id);if(i>=0)myItems.splice(i,1);
 if(!r.deleted)myItems.unshift(r);
 inventory(10);drawer(true);return true
}
$('keepFluid').onclick=async()=>{
 const r={id:editing21?.id||unique21(),name:$('fluidTitle').value.trim()||'Смесь '+(myItems.length+1),fluid:values(),image:$('bottleShape').selectedIndex===0?tentative:''};
 if(await commitDesign(r))$('magicBox').hidden=true
};
for(const id of ['forgetFluid','forgetSolid']){
 const btn=$(id);btn.onclick=async()=>{
  if(!editing21)return;
  if(btn.dataset.armed!==editing21.id){btn.dataset.armed=editing21.id;btn.textContent='Ещё раз';setTimeout(()=>{btn.dataset.armed='';btn.textContent='Удалить'},2200);return}
  if(await commitDesign({id:editing21.id,deleted:true}))$('magicBox').hidden=$('maker21').hidden=true
 }
}
$('mineTab').onclick=()=>inventory(10);restoreLibrary();

let rig={input:null,output:null,on:false,power:1},portSide='';
const station=()=>jars.find(o=>o.device);
const rigPort=x=>x?.id??x;
function rigState(){return {...rig,input:rigPort(rig.input),output:rigPort(rig.output)}}
function restoreRig(r){
 if(!r)return;
 let from=v=>typeof v==='number'?jars[v]||null:v;
 rig={...r,input:from(r.input),output:from(r.output)};pumpUI()
}
function resetRig(){rig={input:null,output:null,on:false,power:1};portSide='';for(let h of hoses)h.root.visible=false}
function detachRig(o){
 if(o.device)resetRig();
 for(let side of ['input','output'])if(rig[side]===o){rig.on=false;rig[side]=null}
}
function placeLab(i,x,z=0){
 if(i===3){let o=station()||placeLab(2);focusOn(o);choosePort(!rig.input?'input':'output');return}
 if(i===2&&station()){focusOn(station());say('Выбери вход и выход');return station()}
 const r=[.39,.7,1.08][i],pos=x===undefined?freePlace(i===2?((locationId===3||locationId===6)?0:-5.22):i===1?4.71:-4.21,z,r):[x,z];
 let j=bottle(pos[0],5+i,1,labNames[i]);j.z=j.tz=pos[1];j.y+=.055;placeObject(j);j.volume=0;j.closed=j.device;j.open=j.closed?0:1;j.infinite=false;
 j.original={...properties(0)};j.props={...j.original};focusOn(j);
 if(j.device)say('Подключи шланги кнопками «Вход» и «Выход»');
 return j
}
function portName(p){return !p?'Выбор':p==='sink'?'Раковина':p==='air'?'Воздух':p.name+' '+(p.id+1)}
function pumpUI(){
 const show=!!selected?.device;
 $('plumbing').hidden=!show;ui.classList.toggle('routing',show);
 if(!show)return;
 $('intake').textContent='Вход · '+portName(rig.input);
 $('outlet').textContent='Выход · '+portName(rig.output);
 $('power').innerHTML=svg('M3 19V14M10 19V9M17 19V4')+['Тихо','Средне','Сильно'][rig.power];
 $('runPump').classList.toggle('on',rig.on);$('runPump').innerHTML=svg(rig.on?'M5 5H19V19H5Z':symbols.resume)+(rig.on?'Стоп':'Пуск')
}
function choosePort(which){
 portSide=which;let input=which==='input';
 $('portChoice').hidden=false;
 $('portTitle').textContent=input?'Откуда качать?':'Куда подать?';let list=$('portList');list.replaceChildren();
 let choices=[...(input?['air']:[]),...((locationId===3||locationId===6)?[]:['sink']),...jars.filter(j=>!j.device),null];
 for(let dest of choices){
 let b=document.createElement('button');b.className=dest===rig[which]?'on':'';
 const jar=dest?.id!==undefined;
 b.innerHTML='<i style="background:'+(jar?'#'+dest.col.getHexString():input?'#3eaace':'#f2a441')+'"></i>'+(dest?portName(dest):'Отсоединить')+(jar?'<small>'+Math.round(dest.volume*100)+'%</small>':'');
 if(dest&&dest===rig[input?'output':'input'])b.disabled=true;
 b.onclick=()=>{
 rig[which]=dest;rig.on=false;
 if(jar)dest.closed=false;
 $('portChoice').hidden=true;pumpUI();wake();
 if(input&&dest&&!rig.output)choosePort('output')
 };
 list.append(b)
 }
}
$('intake').onclick=()=>choosePort('input');$('outlet').onclick=()=>choosePort('output');
$('portDone').onclick=()=>$('portChoice').hidden=true;
$('power').onclick=()=>{rig.power=(rig.power+1)%3;pumpUI();wake()};
$('runPump').onclick=()=>{
 if(!rig.input||!rig.output){choosePort(!rig.input?'input':'output');return}
 rig.on=!rig.on;pumpUI();wake()
};
function haltPump(text){rig.on=false;pumpUI();if(text)say(text)}
function processRig(dt){
 if(!rig.on||!station())return;
 let a=rig.input,b=rig.output,speed=[.055,.126,.26][rig.power];
 if(!a||!b||a===b||a.closed||b.closed){haltPump('Проверь шланги и крышки');return}
 wake(.38);
 if(a==='air'){
 if(b==='sink'&&volume>.002){
 ripple(.84,.15,.02+speed*.16);energy=clamp(energy+speed*.35,0,1);
 if(rand()<speed*1.52)froth(.84,level,.15,dye,1+Math.round(liquidProps.froth*5))
 }else if(b!=='sink'&&b.volume>0){
 
 let inside=beads.filter(p=>p.jar===b);if(inside.length){let q=inside[Math.floor(rand()*inside.length)];q.v+=speed*12;q.props.froth=Math.min(1,q.props.froth+speed*.22)}
 }
 return
 }
 const available=a==='sink'?volume:a.volume*a.limit,space=b==='sink'?Infinity:(1-full22(b))*b.limit;
 if(space<.0001||available<.0001){haltPump(space<.0001?'Приёмник наполнен':'Источник пуст');return}
 rig.credit=(rig.credit||0)+speed*dt/(1+.87*(a==='sink'?gel:a.props.visc));
 if(rig.credit<unit)return;rig.credit-=unit;let rate=unit;
 if(b.index===5){
 let c=cos(b.a),s=sin(b.a);
 if(beads.some(p=>p.jar===b&&(p.y-b.y)*c-(p.x-b.x)*s>b.rim-.33))return
 }
 let dose=extract(a,Math.min(available,space,rate));if(!dose){haltPump();return}
 inject(b,dose)
}
function makeHose(f){
 const root=group(),mat=new T.MeshPhongMaterial({color:f<0?0x2887a0:0xea8439,shininess:85,specular:0x9facb5,transparent:true,opacity:.88});
 const points=Array.from({length:6},()=>new T.Vector3()),curve=new T.CatmullRomCurve3(points);
 const tube=mesh(root,new T.TubeGeometry(curve,40,.063,9,false),mat);
 const end=group(root);cyl(end,0,.03,0,.106,.24,brass);cyl(end,0,.136,0,.118,.098,mat);
 const signal=Array.from({length:5},()=>ball(root,0,0,0,.076,new T.MeshBasicMaterial({color:0xffffff})));
 root.visible=false;return {root,tube,points,curve,signal,end,prev:'',f}
}
const hoses=[makeHose(-1),makeHose(1)];
function drawRig(){
 let machine=station();
 for(let hose of hoses){
 let {root,tube,points:p,curve,signal,end,f}=hose,dest=f===-1?rig.input:rig.output;
 root.visible=!!(machine&&dest&&dest!=='air');if(!root.visible)continue;
 let a=machine.g.localToWorld(new T.Vector3(.691*f,-.419,.767));
 let b=dest==='sink'?new T.Vector3(f*.84,Math.max(level,.42),.15):dest.g.localToWorld(new T.Vector3(0,dest.h*.97,0));
 if(a.distanceToSquared(p[0])+b.distanceToSquared(p[5])>.0001){
 p[0].copy(a);p[1].copy(a).add(new T.Vector3(f*.35,.25,.35));p[5].copy(b);p[4].copy(b);p[4].y+=.69;
 let h=Math.max(a.y+1,b.y+.83,lip+.91);
 for(let i=2;i<=3;i++){p[i].lerpVectors(a,b,i===2?.26:.76);p[i].y=h+(i===2?.16:0);p[i].z+=f<0?.3:.64}
 curve.updateArcLengths();end.position.copy(b);
 let geom=new T.TubeGeometry(curve,40,.063,9,false);
 for(let key of ['position','normal']){let attr=tube.geometry.attributes[key];attr.copyArray(geom.attributes[key].array);attr.needsUpdate=true}
 tube.geometry.computeBoundingSphere();geom.dispose()
 }
 for(let i=0;i<signal.length;i++){
 let mark=signal[i];mark.visible=rig.on;if(!mark.visible)continue;
 let t=(clock*(.25+.13*rig.power)+i/5)%1;mark.position.copy(curve.getPointAt(f<0?1-t:t));
 mark.material.color.copy(rig.input==='air'?aqua:rig.input==='sink'?dye:rig.input?.col||aqua)
 }
 }
 if(machine){
 machine.g.getObjectByName('needle').rotation.z=rig.on?1.15-rig.power*1.42+.062*sin(clock*22):2.14;
 machine.g.getObjectByName('lamp').material.color.setHex(rig.on?0x3bffa3:0xff7844)
 }
}

let rooms={},savedShelf=[],savingHover=null,pendingTake=null;
function resetTransfer(){
 $('ui').classList.remove('carry');$('bin').classList.remove('armed');
 if(savingHover)clearTimeout(savingHover.timer);savingHover=null;
 $('pull').classList.remove('ready','charging');$('pull').innerHTML=svg('M4 13L12 5 20 13M4 20L12 12 20 20')+'Инвентарь';
 $('edge').classList.remove('throw')
}
function hoverTransfer(e){
 if(!held?.item||!moved||fingers.size!==1){resetTransfer();return false}
 let el=$('pull');if(!el.classList.contains('ready')){el.innerHTML=svg(symbols.saved)+'В сохранённые';el.classList.add('ready')}
 $('ui').classList.add('carry');
 let dest=$('bin'),area=dest.getBoundingClientRect();
 held.bin=!real&&e.clientX>=area.left&&e.clientX<=area.right&&e.clientY>=area.top&&e.clientY<=area.bottom;
 dest.classList.toggle('armed',held.bin);
 if(held.bin){if(savingHover){clearTimeout(savingHover.timer);savingHover=null;el.classList.remove('charging')}held.toss=true;return true}
 let r=el.getBoundingClientRect(),inside=e.clientX>=r.left-7&&e.clientX<=r.right+7&&e.clientY>=r.top-8&&e.clientY<=innerHeight+6;
 if(!inside){
 if(savingHover){clearTimeout(savingHover.timer);savingHover=null;el.classList.remove('charging')}
 return false
 }
 if(savingHover)return true;
 const o=held.item;held.toss=false;$('edge').classList.remove('throw');
 let token=savingHover={o,start:performance.now()};
 el.innerHTML=svg(symbols.saved)+'В сохранённые';el.style.setProperty('--filled','0%');el.classList.add('charging');
 function fill(){
 if(savingHover!==token)return;
 el.style.setProperty('--filled',Math.min(100,(performance.now()-token.start)/10)+'%');requestAnimationFrame(fill)
 }
 fill();
 token.timer=setTimeout(()=>{
 if(savingHover!==token||held?.item!==o||fingers.size!==1||document.hidden)return;
 let record=recordItem(o);
 // Capture the held object's last projected position for the transfer feedback.
 let from=new T.Vector3(o.x,o.y+(o===hand?1.1:0),o.z).project(cam);
 let box=el.getBoundingClientRect(),badge=document.createElement('div');
 badge.className='flight';badge.innerHTML=svg(symbols.saved);document.body.appendChild(badge);
 let dx=(from.x+1)*innerWidth/2-box.x-box.width/2,dy=(1-from.y)*innerHeight/2-box.y-box.height/2;
 badge.style.left=(box.x+box.width/2)+'px';badge.style.top=(box.y+box.height/2)+'px';
 badge.animate([{transform:'translate('+dx+'px,'+dy+'px) scale(1.25)',opacity:1},{transform:'translate(0,0) scale(.5)',opacity:.15}],{duration:380,easing:'ease-in'}).onfinish=()=>badge.remove();
 savedShelf.push(record);if(o===hand)sample=null;
 discard(o);resetTransfer();tone(620,.18,967);say('Сохранено · '+record.name);updateCount();saveGame()
 },1000);
 return true
}
function updateCount(){$('savedTab').innerHTML=svg(symbols.saved)+'Сохранённые'+(savedShelf.length?' · '+savedShelf.length:'')}
const recordKeys=(o,keys)=>Object.fromEntries(keys.split(' ').map(k=>[k,o[k]]));
// Stored solids keep compact records, with no active rigid bodies in closed jars.
function grainVolume22(p){return unit*Math.max(.015,(p.r/.145)**3*(p.additive===71?.23:p.k===4?.36:1))}
function load22(j){let v=0;if(j.cargo)for(const r of j.cargo)v+=grainVolume22(r);return v}
function full22(j){return Math.min(1,j.volume+load22(j)/j.limit)}
function cargoStep(dt){
 for(const j of jars){
  const a=j.cargo;if(!a?.length)continue;
  const c=cos(j.a),s=sin(j.a),wet=j.volume>.001&&j.props.water>.02;
  if(wet){
   let q=null;
   for(let i=a.length-1;i>=0;i--){
    const r=a[i],traits=r.art?.traits;if(r.art?.lock||(traits?!traits.foam&&!traits.sol:r.k!==2&&r.k!==4))continue;
    q??=beads.find(p=>p.jar===j&&p.props.water>.02);
    if(!q)break;
    wake(.21);
    if(r.additive===71){
     r.wetAge=(r.wetAge||0)+dt;
     q.props.food=(q.props.food||0)|(1<<29);
     q.c.lerp(new T.Color(r.c),dt*.018);
     if(r.wetAge>=60-1e-6){r.additive=84;r.r=.042;unbake(j)}
     continue
    }
    const add=r.additive,rad=r.r;
    r.r-=dt*(traits?(traits.sol?traits.speed*.0014:0):(pantry[add-42]?.[4]||.065));
    if(r.r<.01)r.r=0;
    const mass=(rad**3-r.r**3)*1.8,p={additive:add,c:new T.Color(r.c)};
    if(traits){if(traits.foam)q.props.froth=Math.min(1.3,q.props.froth+dt*.11);q.c.lerp(p.c,Math.min(.23,mass*41))}else if(add>=42&&add<=71)dissolveFood(p,q,mass);
    else if(add>=76&&add<=79)dissolvePigment(p,q,mass);
    else if(add===84)q.c.lerp(p.c,Math.min(.33,mass*3400));
    else if(r.k===4||add===26||add===29)q.props.froth=Math.min(1.3,q.props.froth+mass*307);
    else if(add===24)q.c.lerp(p.c,mass*60);
    else if(add===25)q.props.visc=Math.min(1,q.props.visc+mass*89);
    else if(add===30||add===31)q.props.heat=clamp(q.props.heat+(add===30?-1:1)*mass*49000,-48,84);
    if(!r.r){unbake(j);a.splice(i,1)}
   }
  }
  if(j.closed||c*cos(j.pitch||0)>-.045||!a.length)continue;
  wake(.28);
  const rate=Math.min(6,Math.max(3,Math.ceil(a.length/65)));
  if(parts.length>=620&&auto?.j===j){say('Освободи место на столе · остаток в сосуде');auto.back??=auto.time}
  for(let n=0;n<rate&&a.length&&parts.length<620;n++){
   const p=restorePart(a.shift()),t=j.rim+.16+p.r,dx=(n-(rate-1)/2)*.049;
   let pos=world21(j,dx,t,(rand()-.5)*.084);Object.assign(p,{x:pos.x,y:pos.y,z:pos.z,u:(pos.x-j.x)*1.5,v:(pos.y-j.y)*1.5-.31,w:(pos.z-j.z)*1.5,gone:false,downPipe:false,safeUntil:clock+.45,freeUntil:clock+.75});
   p.in=overSink(p.x,p.z)
  }
 }
}
const cargoViews=[];
function viewParts(){
 let n=0;
 for(const j of jars){
  let a=j.cargo;if(!a?.length)continue;
  const stride=Math.max(1,a.length/(config.budget?100:440));
  let fill=0;
  for(let i=0;i<a.length&&n<590;i++){
   const r=a[i],slot=fill;fill+=grainVolume22(r)/unit;
   if(i&&Math.floor(i/stride)===Math.floor((i-1)/stride))continue;
   const start=r.additive===71?j.pattern.length*j.volume*.88:0,
    level=Math.min(j.pattern.length-1,Math.floor(start+slot)),pt=j.pattern[level]||[0,0,0],
    angle=i*2.39996,rad=Math.min(.119,.155-r.r*.46)*Math.sqrt(((i*73)%97)/97);
   const p=cargoViews[n]??={c:new T.Color()};
   const y=pt[1]+.045*sin(angle)+.035*(slot%1),x=pt[0]+rad*cos(angle);
   const pos=world21(j,x,y,pt[2]+rad*sin(angle));
   Object.assign(p,{...pos,a:r.a,k:r.k,additive:r.additive,r:Math.min(r.r*Math.cbrt(stride),j.r*.8),squash:0,bounce:0,u:0,w:0,owner:j});

   p.c.setHex(r.c);n++
  }
 }
 cargoViews.length=n;
 return n?parts.concat(cargoViews):parts
}
function captureGrain(p){
 if(p.freeUntil>clock||p.gone||p.art?.lock||p.v>0||![2,4,10,11].includes(p.k))return false;
 for(const j of jars){
  if(j.device||j.closed||j.cs<.4||!insideOpen(p,j)||j.cargo?.length>=560||load22(j)+grainVolume22(p)>j.limit*(1-j.volume)+1e-8)continue;
  const y=local21(j,p.x,p.y,p.z).y;
  if(y<j.rim-.37)continue;
  (j.cargo??=[]).push(partData(p));p.gone=true;return true
 }
 return false
}
function medium(p){
 if(!p.props)return p.additive??p.k;
 if(p.props.kind>=0)return p.props.kind;
 if(p.props.look)return 71+p.props.look;
 if(p.props.oil>.55)return 19;
 return p.props.water>.5?0:p.props.syrup>.5?8:1
}
function gatherItems(){
 return [...parts.filter(p=>!p.air&&!p.gone&&!p.downPipe&&p.k<32&&p.k!==7),...beads.filter(p=>!p.jar&&!p.downPipe&&!p.fall)]
}
function relocate(list,j){
 if(!j||j.device||real)return 0;
 let count=0,left=j.limit*(1-j.volume)-load22(j),i=Math.floor(j.pattern.length*j.volume);
 const gone=new Set();
 for(const p of list){
  if(p.props){
   if(p.jar||left+1e-8<p.amount||!j.pattern.length)continue;
   const [x,y,z]=j.pattern[Math.min(i++,j.pattern.length-1)],c=cos(j.a),s=sin(j.a);
   let pos=world21(j,x,y,z);Object.assign(p,{jar:j,x:pos.x,y:pos.y,z:pos.z,u:0,v:0,w:0,exit:null,basin:false,trail:false,time:0,feed:0,portion:0,settleUntil:clock+.45});
   left-=p.amount
  }else{
   if(p.gone||j.cargo?.length>=560||left+1e-8<grainVolume22(p))continue;left-=grainVolume22(p);
   (j.cargo??=[]).push(partData(p));gone.add(p)
  }
  count++
 }
 if(gone.size)for(let i=parts.length-1;i>=0;i--)if(gone.has(parts[i])){parts[i].gone=true;parts.splice(i,1)}
 if(count){j.infinite=false;if(!j.pitcher&&(!j.dish||j.dish.lid))j.closed=true;unbake(j);measure();focusOn(j);wake()}
 return count
}
let area=null,marked=[],areaStart=null;
function setRegion(x,y,w,h){
 area={x,y,w,h};Object.assign($('outline21').style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
 $('outline21').hidden=false
}
function previewRegion(refresh){
 const all=gatherItems(),v=new T.Vector3(),global=$('scope21').value==='all';
 const hits=global?all:area?all.filter(p=>{
  v.set(p.x,p.y,p.z).project(cam);const x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2;
  return x>=area.x&&x<=area.x+area.w&&y>=area.y&&y<=area.y+area.h
 }):[];
 if(refresh){
  const opts=$('material21'),last=opts.value;opts.replaceChildren(new Option(tr21('Все материалы'),'-1'));
  for(const k of new Set(hits.map(medium)))opts.add(new Option(tr21(k>=100?vessels[k-100]||'Смесь':types[k]||'Смесь'),String(k)));
  if([...opts.options].some(o=>o.value===last))opts.value=last
 }
 $('outline21').hidden=global||!area;
 const id=+$('material21').value;
 marked=id<0?hits:hits.filter(p=>medium(p)===id);
 let ml=0,n=0;for(let p of marked)if(p.props)ml+=p.amount;else n++;
 $('amount21').textContent=!global&&!area?'Обведи материалы пальцем':!marked.length?'Здесь пусто':n+' '+tr21('шт.')+' · '+Math.round(ml*1000)+' '+tr21('мл');
 $('send21').disabled=!marked.length
}
function closeRegion(){
 area=areaStart=null;marked=[];$('region21').hidden=true
}
function startRegion(){
 if(real||held||film)return;dirty=true;
 if(auto)stopAuto();focusOn(null);drawer(false);$('region21').hidden=false;
 $('scope21').value='zone';$('material21').replaceChildren();
 const choices=$('destination21');choices.replaceChildren();
 for(const j of jars)if(!j.device)choices.add(new Option((j.id+1)+' · '+tr21(j.name)+'  '+Math.round(full22(j)*100)+'%',j.id));
 choices.add(new Option(tr21('+ Новая банка'),'-1'));previewRegion(true)
}
$('collect21').onclick=startRegion;$('exit21').onclick=closeRegion;
$('scope21').onchange=()=>previewRegion(true);$('material21').onchange=()=>previewRegion(false);
$('send21').onclick=()=>{
 if(!marked.length)return;
 const i=+$('destination21').value,j=i<0?placeDish(4):jars[i],n=relocate(marked,j);
 if(n<marked.length){redraw();previewRegion(true);$('amount21').textContent='Внутри '+Math.round(full22(j)*100)+'% · осталось '+marked.length;return}
 closeRegion();textureSound('scrape',.38)
};
const region=$('region21');
region.onpointerdown=e=>{
 if(e.target!==region||areaStart)return;
 $('scope21').value='zone';areaStart=e;region.setPointerCapture(e.pointerId);setRegion(e.clientX,e.clientY,1,1)
};
region.onpointermove=e=>{
 const a=areaStart;if(!a||e.pointerId!==a.pointerId)return;
 setRegion(Math.min(e.clientX,a.clientX),Math.min(e.clientY,a.clientY),Math.abs(e.clientX-a.clientX),Math.abs(e.clientY-a.clientY))
};
region.onpointerup=e=>{
 if(!areaStart||areaStart.pointerId!==e.pointerId)return;
 region.onpointermove(e);areaStart=null;
 if(area.w<9&&area.h<9)setRegion(e.clientX-48,e.clientY-48,96,96);
 previewRegion(true)
};
region.onpointercancel=()=>{areaStart=null};
window.addEventListener('resize',closeRegion);

function jarData(j){return {...recordKeys(j,'x y z a pitch spinY art design cargo home name index device k volume noticed closed infinite props original color image limit'),tint:j.col.getHex()}}
function partData(p){return {...recordKeys(p,'x y z pitch spinY art design model wear a rot k r u v w in life chip squash outline thick cuts frame film cold additive wetAge downPipe air juice modules dir powered track trackName loudness'),c:p.c.getHex(),age:p.expire?Math.max(.05,p.expire-clock):0}}
function recordItem(o){
 if(o===hand)return {kind:'tool',spoon:mode===2?(hand.spoon||[]).map(d=>d.slice()):null,name:names[mode],mode,setting:hand.setting,dryer:mode===DRYER?recordKeys(hand,'warm facing airSpeed'):null,charges:hand.charges,bubbleTint:hand.bubbleTint,sample:mode===6?sample:null};
 if(o.id!==undefined)return {kind:'jar',name:o.design||o.name,data:jarData(o),beads:contents(o)};
 return {kind:'part',name:o.design||types[o.additive??o.k],data:partData(o)}
}
function restoreBottle(r){
 let j=bottle(r.home,r.index,r.k,r.name);if(r.art)artJar(j,r.art,true);let limit=j.limit;Object.assign(j,r,{limit,tx:r.x,ty:r.y,tz:r.z,ta:r.a});
 if(j.pump)j.closed=true;j.col.setHex(r.tint);if(r.image)wrapBottle(j,r.image);let vi=vessels.indexOf(j.name);if(real)j.infinite=false;if(vi===silverID)foil(j);else if(vi>=8&&vi<=12||vi>=17&&vi<40)markElixir(j,vi);
 const idx=orbits22.findIndex(a=>a[0]===j.design);if(idx>=0&&j.badge&&j.props.spell)markElixir(j,idx+34);j.open=j.closed?0:1;return j
}
function restorePart(r){
 let p={...particle(r.k,r.x,r.y,r.z),...r,c:new T.Color(r.c),expire:r.age?clock+r.age:0};parts.push(p);return p
}
function takeItem(card,x,z=0){
 if(!savedShelf.includes(card))return;
 let r=JSON.parse(JSON.stringify(card)),o;
 if(r.kind==='jar'){
 if(r.data.device&&station()){say('Здесь уже есть компрессор');return}
 let pos=x===undefined?freePlace(r.data.home||-4.45,z,r.data.device?1.09:r.data.k===0?1:.6):[x,z];
 o=restoreBottle(r.data);o.pitch=o.spinY=0;
 Object.assign(o,{x:pos[0],z:pos[1],home:pos[0]||3.9,a:0,ta:0,tx:pos[0],tz:pos[1],ty:lip+o.h+.09,y:lip+o.h+.09});
 placeObject(o);restoreContents(o,r.beads);focusOn(o)
 }else if(r.kind==='part'){
 o=restorePart(r.data);Object.assign(o,{pitch:0,spinY:0,x:x??0,y:lip+.56,z,in:overSink(x??0,z),u:0,v:0,w:0});placeObject(o);focusOn(o)
 }else{
 if(hand.enabled){savedShelf.push(recordItem(hand));discard(hand)}
 choose(r.mode,x??.42,z);hand.setting=r.setting||0;if(r.mode===2)hand.spoon=r.spoon||[];if(r.mode===DRYER&&r.dryer)Object.assign(hand,r.dryer);if(r.mode===6)sample=r.sample;if(r.mode===15){hand.charges=r.charges;hand.bubbleTint=r.bubbleTint}
 }
 if(real||!card.pinned)savedShelf.splice(savedShelf.indexOf(card),1);
 updateCount();drawer(false);sync();wake();saveGame()
}
function cancelTake(){if(pendingTake)clearTimeout(pendingTake.timer);pendingTake=null}
function chooseSaved(card){if(real)return;
 if(pendingTake?.card===card){
 cancelTake();card.pinned=!card.pinned;inventory(5);saveGame();tone(480,.14,card.pinned?840:280);return
 }
 cancelTake();
 pendingTake={card,timer:setTimeout(()=>{pendingTake=null},355)}
}
function snapshot(){
 return {time:Date.now(),locationId,topView,volume,gel,liquidProps:{...liquidProps},dye:dye.getHex(),recipeTotals:[...recipeTotals],roundDone:[...roundDone],sample,draining,tapOn,showerOn,sprayPose:{...sprayPose},flushLeft,mode,spinning,heatOn,
 hand:hand.enabled?recordKeys(hand,'x y z a pitch spinY spoon warm facing airSpeed charges bubbleTint setting'):null,jars:jars.map(jarData),parts:parts.filter(p=>!p.gone).map(partData),
 fluid:fluidState(),rig:rigState(),progress:{strokes,whips,crushed}}
}
function pack(){
 return JSON.stringify({format:11,real,time:Date.now(),locationId,map:activeMap22,rooms:{...rooms,[mapId22()]:snapshot()},savedShelf,magicImage,magicConfig})
}
function openRoom(i,data,map=null){activeMap22=map;
 cancelTake();resetTransfer();drawer(false);locationId=i;seed();applySite(i);decorate22(map);
 if(data){
 topView=data.topView;volume=data.volume;level=volume+base;gel=data.gel;liquidProps=data.liquidProps;dye.setHex(data.dye);swirl.copy(dye);
 Object.assign(recipeTotals,data.recipeTotals);roundDone=data.roundDone||[];sample=data.sample;
 if(data.sprayPose){Object.assign(sprayPose,data.sprayPose);setSprayer()}flushLeft=i===5?data.flushLeft||0:0;showerOn=(i===4||i===5)&&!!data.showerOn;updateShower();draining=i!==3&&i!==6&&data.draining;tapOn=i!==3&&i!==6&&data.tapOn;syncDrain();
 if(data.hand){heatOn=!!data.heatOn;mode=data.mode;spinning=data.spinning;Object.assign(hand,data.hand,{enabled:true,tx:data.hand.x,ty:data.hand.y,tz:data.hand.z,ta:data.hand.a})}
 for(let r of data.jars)restoreBottle(r);
 for(let p of data.parts)restorePart(p);
 if(data.progress)({strokes,whips,crushed}=data.progress);
 restoreFluid(data);restoreRig(data.rig);for(let d of data.doses||[])liquidPortion(0,d.x,d.z,d.tint,d.y,d.left)
 }
 angle=locationId===5?(topView?1.083:.623):topView?.915:.205;setCamera();sync();updateCount();if(tab===5)inventory(5);wake()
}
function unpack(s){
 let data=JSON.parse(s);real=config.realistic?data.real||houseStart():null;houseMode();rooms=data.rooms||{};savedShelf=data.savedShelf||[];magicConfig=data.magicConfig||magicConfig;magicImage=data.magicImage||'';
 openRoom(data.locationId,data.rooms?rooms[data.map?.id??data.locationId]:data,data.map||null);inventory(0);restoreHouse()
}
function setSite(i){
 $('sites').hidden=true;if(i===locationId&&!activeMap22)return;
 rooms[mapId22()]=JSON.parse(JSON.stringify(snapshot()));openRoom(i,rooms[i]);saveGame()
}


const storagePrefix=()=>config.realistic?'soap-real-':'soap10-';
function readSave(i){try{return localStorage.getItem(storagePrefix()+i)}catch{return null}}
function saveGame(i='resume'){
 if(film||demo22||!!real!==!!config.realistic||real?.terminal)return false;
 try{localStorage.setItem(storagePrefix()+i,pack());$('resume').disabled=false;return true}
 catch{if(i!=='resume')say('В хранилище не хватает места');return false}
}
function showSlots(){
 drawer(false);$('slots').hidden=false;$('slotRows').replaceChildren();
 for(let i=1;i<=3;i++){
 let data=readSave(i),title='Свободно';
 if(data){let info=JSON.parse(data);title=siteNames[info.locationId]+' · '+new Date(info.time).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}
 let row=document.createElement('div');row.className='slot';
 row.innerHTML='<strong>Слот '+i+'<small>'+title+'</small></strong><button>'+svg(symbols.slotsBtn)+'Записать</button><button>'+svg(symbols.resume)+'Загрузить</button>';
 let [save,load]=row.querySelectorAll('button');load.disabled=!data;
 save.onclick=()=>{if(data&&!save.armed){save.armed=true;save.textContent='Заменить?';return}if(saveGame(i))showSlots();else save.textContent='Нет места'};
 load.onclick=()=>{unpack(data);$('slots').hidden=true;saveGame()};
 $('slotRows').append(row)
 }
}
$('slotsBtn').onclick=showSlots;$('leaveSlots').onclick=()=>$('slots').hidden=true;
$('resume').disabled=!readSave('resume');
const enter=$('play').onclick;
$('play').onclick=()=>{real=config.realistic?houseStart():null;houseMode();rooms={};savedShelf=[];topView=false;openRoom(0);enter();inventory(0);drawer(true);if(!real)intro();else saveGame()};
$('resume').onclick=()=>{let data=readSave('resume');if(data){unpack(data);enter()}};
$('back').onclick=()=>{saveGame();leaveHouse()};
document.addEventListener('visibilitychange',()=>{if(playing&&document.hidden)saveGame()});
window.addEventListener('pagehide',()=>{if(playing)saveGame()});
let changed=false;ui.addEventListener('pointerup',()=>changed=true,true);
setInterval(()=>{if(playing&&!document.hidden&&!held&&(changed||awake>0)){saveGame();changed=false}},9000);

const siteNames=['Ванная комната','Кухня','Класс','Мастерская','Ванна','Туалет','Орбитальная лаборатория','Ледник'];
const stage=[null,group(),group(),group(),group(),group(),group(),group()];
function roomBox(p,x,y,z,w,h,d,c){return mesh(p,new T.BoxGeometry(w,h,d),c,x,y,z)}
const woods=canvasTex(768,384,(c,w,h)=>{
 c.fillStyle='#be8758';c.fillRect(0,0,w,h);
 for(let i=0;i<6200;i++){let x=rand()*w,y=rand()*h;c.fillStyle=rand()<.5?'#5c240b15':'#f9e3b91a';c.fillRect(x,y,rand()*155,rand()*1.7)}
 for(let i=0;i<5;i++){c.fillStyle='#381d164f';c.fillRect(0,i*h/4,w,1.5)}
});
woods.wrapS=woods.wrapT=T.RepeatWrapping;
{
 let g=stage[1];
 roomBox(g,0,6,-6.07,30,10,.21,0xb7d2c8);
 for(let i=-5;i<=5;i++){
 let x=i*2.35;roomBox(g,x,6.51,-5.62,2.32,4,.65,0x32526a);
 roomBox(g,x,6.58,-5.26,2.03,3.55,.09,0x456880);
 roomBox(g,x,4.91,-5.11,.76,.072,.15,brass);
 }
 roomBox(g,0,4.35,-5.5,26,.1,.76,0xf5c583);
 for(let i=-8;i<=8;i++)for(let j=0;j<2;j++)roomBox(g,i*1.14,2.71+j*1.08,-5.85,1.12,1.064,.1,(i+j)%2?0xf9ead0:0xe9dac1)
}
{
 let g=stage[2];
 roomBox(g,0,5,-6.08,30,10,.22,0x354968);
 roomBox(g,3.89,3.42,-5.87,6.91,2.31,.2,0xa47648);
 let slate=g.userData.slate=canvasTex(1152,384,()=>{});slate.generateMipmaps=false;slate.minFilter=T.LinearFilter;
 mesh(g,new T.PlaneGeometry(6.74,2.16),new T.MeshBasicMaterial({map:slate}),3.89,3.42,-5.74);

 roomBox(g,3.89,2.26,-5.61,7.04,.098,.42,0xba8d54);
}
{
 const g=stage[3];
 let mat=canvasTex(768,384,(c,w,h)=>{
 c.fillStyle='#153540';c.fillRect(0,0,w,h);
 for(let i=0;i<48;i++)for(let j=0;j<24;j++){
 c.beginPath();c.arc(i*16+8,j*16+8,2,0,TAU);c.fillStyle='#091f29';c.fill();
 c.fillStyle='#46707d';c.fillRect(i*16+7,j*16+10,2,1)
 }
 });
 mat.wrapS=T.RepeatWrapping;mat.repeat.x=2;
 mesh(g,new T.PlaneGeometry(34,9),new T.MeshBasicMaterial({map:mat}),0,6.35,-5.43);
 for(let i=-3;i<=3;i++)roomBox(g,i*4.5,5,-5.32,.081,6,.12,0x44606c);
 roomBox(g,0,2.38,-5.25,28,.26,.25,rubber);
 roomBox(g,0,2.57,-5.25,28,.082,.24,warm);
 let grid=canvasTex(768,384,(c,w,h)=>{
 c.fillStyle='#46706d';c.fillRect(0,0,w,h);
 for(let i=0;i<=48;i++){c.fillStyle=i%6?'#ccffec32':'#ccffec85';c.fillRect(i*16,0,1,h);c.fillRect(0,i*16,w,1)}
 });grid.wrapS=grid.wrapT=T.RepeatWrapping;g.userData.grid=grid
}
// Props on the rear wall stay clear of the playable surface.
{
 const g=stage[2];
 const poster=canvasTex(560,400,c=>{
  c.fillStyle='#ffefd5';c.fillRect(0,0,560,400);
  c.fillStyle='#29465b';c.font='bold 34px system-ui';c.fillText('H₂O',38,61);c.font='bold 21px system-ui';c.fillText('104,5°',415,64);
  c.strokeStyle='#7fa0ab';c.lineWidth=24;c.beginPath();c.moveTo(132,279);c.lineTo(280,155);c.lineTo(428,279);c.stroke();
  for(let [x,y,r,k,col] of [[132,279,63,'H','#3bbcaf'],[428,279,63,'H','#3bbcaf'],[280,155,86,'O','#ec704b']]){
   const h=c.createRadialGradient(x-.32*r,y-.38*r,2,x,y,r);h.addColorStop(0,'#fffae9');h.addColorStop(.46,col);h.addColorStop(1,'#243445');c.fillStyle=h;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
   c.fillStyle='white';c.font='bold 48px system-ui';c.fillText(k,x-18,y+19)
  }
 });
 const card=mesh(g,new T.PlaneGeometry(2.36,1.71),new T.MeshBasicMaterial({map:poster}),-3.54,3.54,-5.7);card.rotation.z=.049;
 for(let a of [-1,1])ball(g,-3.54+a,4.29+.05*a,-5.64,.053,0xe3724f);
 roomBox(g,-5.68,2.38,-5.45,3.31,.119,.84,0x966841);
 for(let i=0;i<8;i++){
  const h=.71+.048*(i*7%8),x=-6.93+i*.235;
  rounded(g,x,2.44+h/2,-5.37,.22,h,.52,.028,[0x27aca0,0xd18c3c,0x345164,0xcd614b][i%4]);
  roomBox(g,x,2.63,-5.09,.135,.052,.025,0xf6d8a1)
 }
 for(let i=0;i<4;i++)roomBox(g,1.38+i*.48,2.352,-5.48,.33,.079,.08,[0xfffefe,0x85e9ad,0xf9bd93,0xfffcfa][i]);
}
{
 const rack=stage[3];
 for(const s of [-1,1]){
  const x=s*5.82;
  rounded(rack,x,4.52,-5.13,2.54,.12,.17,.041,graphite);
  for(let n=0;n<4;n++){
   const k=x-.9+n*.6,h=.93+.18*(n%3);
   cyl(rack,k,4.09,-5.03,.047,.92,platinum);
   if(s===-1){
    rounded(rack,k,4.26,-4.95,.32,.71,.29,.135,n%2?0x37a59e:0xf9ad45);
    rounded(rack,k,4.28,-4.79,.154,.45,.041,.019,0x23475b);
    rod(rack,[[k,3.74,-5.02],[k,4.4-h,-5.02]],.034,brass,false,6);
    roomBox(rack,k,4.38-h,-5.04,.116,.15,.058,platinum)
   }else{
    const arc=mesh(rack,new T.TorusGeometry(.181,.059,10,26,pi*1.49),platinum,k,4.29,-4.89);arc.rotation.z=pi*.78;
    rounded(rack,k,4.2-h/2,-4.91,.121,h,.112,.049,platinum);
    {mesh(rack,new T.TorusGeometry(.112,.044,10,24),platinum,k,4.15-h,-4.91)}
   }
  }
 }
 const rule=canvasTex(1024,84,c=>{
  c.fillStyle='#df9945';c.fillRect(0,0,1024,84);c.fillStyle='#382a22';c.font='bold 26px system-ui';
  for(let i=0;i<101;i++){c.fillRect(12+10*i,0,2,i%5?18:34);if(i%10===0)c.fillText(i/10,6+10*i,68)}
 });
 mesh(rack,new T.PlaneGeometry(5.42,.447),new T.MeshBasicMaterial({map:rule}),0,3.86,-5.18);
}

function metrics(){
 let count=0,frozen=0,magic=0,speed=0,foamCount=0;
 for(let p of beads)if(p.basin){count++;if(p.ice)frozen++;if(p.props.spell)magic++;speed+=Math.hypot(p.u,p.v,p.w)}
 for(let p of parts)if(p.k===7&&p.in)foamCount++;
 let pct=x=>Math.round(x*100)+'%',v=liquidProps;
 return [
 ['Объём',Math.round(volume*1000)+' мл'],['Температура',Math.round(20+(v.heat||0))+' °C'],
 ['Вода',pct(v.water)],['Сироп',pct(v.syrup)],['Масло',pct(v.oil||0)],['Густота',pct(v.visc)],
 ['Липкость',pct(v.stick)],['Притяжение',pct(v.magnet)],['Упругость',pct(v.bounce)],['Вспенивание',pct(v.froth)],
 ['Лёд',pct(frozen/(count||1))],['Магия',pct(magic/(count||1))],['Пена',foamCount+' шт.'],
 ['Скорость',(speed/(count||1)).toFixed(2)],['Цвет','#'+dye.getHexString().toUpperCase()],['Частицы',count]
 ].map(([k,val])=>[k,!volume&&k!=='Объём'?'—':val])
}
let lastReport='';
function report(){
 if(clock<labTime)return;
 labTime=clock+.28;
 let list=metrics(),key=JSON.stringify(list);if(key===lastReport)return;lastReport=key;
 let t=stage[2].userData.slate,c=t.image.getContext('2d');
 c.fillStyle='#153e40';c.fillRect(0,0,1152,384);
 for(let [i,[k,v]] of list.entries()){
  let x=18+Math.floor(i/6)*379,y=45+i%6*62;
  c.font='32px Arial';c.textAlign='left';c.fillStyle='#b8e3dc';c.fillText(k,x,y,205);
  c.textAlign='right';c.font='bold 34px Arial';c.fillStyle='#fff7e2';c.fillText(v,x+339,y,132)
 }

 c.textAlign='left';t.needsUpdate=true
}
$('analyse').onclick=()=>{$('analysisGrid').replaceChildren();for(let [k,v] of metrics()){
 let line=document.createElement('div'),b=document.createElement('b');line.textContent=k;b.textContent=v;line.append(b);$('analysisGrid').append(line)
}$('analysis').hidden=false};
$('analysisClose').onclick=()=>$('analysis').hidden=true;
const guideSteps=['Тяни карточку вверх за край панели. Вбок — листать.','Держи жидкость 2 секунды для струи.','Двумя пальцами поверни сосуд.','Открой колбу вверху для своих зелий.'];
let pageGuide=0;
function guidePage(i){
 pageGuide=i;let g=$('guide');g.hidden=i>=guideSteps.length;
 if(g.hidden){try{localStorage.setItem('sc-intro','done')}catch{}return}
 g.querySelector('b').textContent=(i+1)+' / 4';g.querySelector('span').textContent=guideSteps[i];$('guideNext').textContent=i===3?'Готово':'Далее'
}
$('skipGuide').innerHTML=svg(xPath);$('skipGuide').onclick=()=>guidePage(4);$('guideNext').onclick=()=>guidePage(pageGuide+1);
function intro(){try{if(localStorage.getItem('sc-intro'))return}catch{}guidePage(0)}


{
 const g=stage[4];
 const tiles=canvasTex(768,384,(c,w,h)=>{
 c.fillStyle='#77999a';c.fillRect(0,0,w,h);
 for(let i=0;i<6;i++)for(let j=0;j<3;j++){
  let x=i*128,y=j*128,k=(i*17+j*71)%8;
  c.fillStyle='hsl('+(179+k)+' 35% '+(42+k)+'%)';
  c.beginPath();c.roundRect(x+1,y+1,125,125,7);c.fill();
  c.strokeStyle='#e3ffff56';c.lineWidth=2;c.strokeRect(x+4,y+4,118,117);
  let r=c.createLinearGradient(x,y,x+127,y+125);r.addColorStop(0,'#eaffff46');r.addColorStop(.6,'#a4edef00');r.addColorStop(1,'#0d43533f');
  c.fillStyle=r;c.fillRect(x+4,y+4,119,118)
 }
 });
 tiles.wrapS=tiles.wrapT=T.RepeatWrapping;tiles.repeat.set(3.35,2.4);
 mesh(g,new T.PlaneGeometry(24,8.6),new T.MeshBasicMaterial({map:tiles}),0,4.59,-5.7);
 roomBox(g,0,-1.34,-5.55,25,3.54,.18,0x0d3344);
 for(let i=-9;i<=9;i++)roomBox(g,i*.93,-1.4,-5.43,.908,3.43,.1,0x20506a);
 for(let y of [.28,.42])roomBox(g,0,y,-5.37,20,.08,.2,brass);
 roomBox(g,0,-.55,0,22,.24,10,jade);
 const view=canvasTex(400,400,(c,w,h)=>{
  let gradient=c.createLinearGradient(0,0,0,400);gradient.addColorStop(0,'#4ba2d2');gradient.addColorStop(.63,'#ffecb8');gradient.addColorStop(.631,'#2ea0b3');gradient.addColorStop(1,'#185d75');c.fillStyle=gradient;c.fillRect(0,0,w,h);
  c.fillStyle='#fff7c0';c.beginPath();c.arc(138,170,41,0,TAU);c.fill();
  for(let i=0;i<36;i++){c.fillStyle='#f8edd682';c.fillRect((i*57)%338,258+(i*31)%126,15+i,2)}
  c.fillStyle='#2e596a';c.beginPath();c.moveTo(163,257);c.lineTo(236,228);c.lineTo(325,209);c.lineTo(409,264);c.fill();
  for(let i=0;i<4;i++){c.fillStyle=i%2?'#e56d44':'#fff7dd';c.fillRect(246+i,214-18*i,32-2*i,18)}
  c.fillStyle='#183d4e';c.fillRect(242,148,40,9);c.fillRect(248,128,28,21);c.fillStyle='#fcdc75';c.fillRect(253,132,18,14);
  c.fillStyle='#ca4635';c.beginPath();c.moveTo(239,128);c.lineTo(262,108);c.lineTo(284,128);c.fill()
 });
 let w=group(g);w.position.set(.03,3.42,-5.36);mesh(w,new T.CircleGeometry(1.047,64),new T.MeshBasicMaterial({map:view}));
 for(let [r,d,m] of [[1.14,.137,jade],[1.028,.043,brass],[1.284,.033,brass]])mesh(w,new T.TorusGeometry(r,d,14,64),m);
 for(let i=0;i<10;i++)ball(w,1.15*cos(i*.628),1.15*sin(i*.628),.137,.042,warm)
}


const wc=stage[5],cistern=group(wc),flushKey=group(cistern);
const wcDepth=.773,wcEdge=2.26,deckLeft=-4.44,deckRight=3.63;
const wcInside=[[.418,.09],[.46,.298],[.61,.426],[.94,.546],[1.22,.667],[1.51,.85],[1.77,1.108],[1.996,1.436],[2.143,1.712],[2.226,1.977],[2.24,2.139],[2.246,2.175]];
function panRadius(y){
 for(let i=1;i<wcInside.length;i++){
  const [a,h]=wcInside[i-1],[b,k]=wcInside[i];
  if(y<=k)return mix(a,b,clamp((y-h)/(k-h),0,1))
 }
 return wcEdge
}
function onShelf(x,z){return Math.abs(x)<7.52&&z< -1.99&&z> -4.32}
function panFloor(d){
 for(let i=1;i<wcInside.length;i++){
  let [a,h]=wcInside[i-1],[b,k]=wcInside[i];
  if(d<=b)return Math.max(base,mix(h,k,clamp((d-a)/(b-a),0,1)))
 }
 return lip
}
let flushLeft=0;
{
 const tile=canvasTex(768,512,(c,w,h)=>{
  c.fillStyle='#849eaa';c.fillRect(0,0,w,h);
  for(let i=-1;i<4;i++)for(let j=0;j<4;j++){
   let x=i*192+96*(j%2),y=j*128;
   let a=c.createLinearGradient(x,y,x+178,y+118);
   a.addColorStop(0,'#79a8b2');a.addColorStop(.95,'#608898');
   c.fillStyle=a;c.beginPath();c.roundRect(x+1.3,y+1.3,189.4,125.4,6);c.fill();
   c.strokeStyle='#e2ffff65';c.lineWidth=1.6;c.stroke();
   c.fillStyle='#e2ffff24';c.fillRect(x+6,y+4,178,2)
  }
 });
 tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.repeat.set(3.43,3.54);
 mesh(wc,new T.PlaneGeometry(24,15),new T.MeshBasicMaterial({map:tile}),0,3,-5.24);
 roomBox(wc,0,-1.13,0,24,.24,16,0x374f61);
 for(let i=-10;i<=10;i++)roomBox(wc,i*1.14,-.99,0,1.124,.043,15,i%2?0x527b88:0x577d87);
 roomBox(wc,0,-.741,-5.12,23,.46,.12,0x234854);
 roomBox(wc,0,-.476,-5.09,23,.06,.15,0xc0e1dc);
 const plank=rounded(wc,0,lip-.13,-3.15,15.04,.26,2.32,.08,new T.MeshPhongMaterial({map:woods,color:0xffe6c1,specular:0x26373e,shininess:27}));
 rounded(wc,0,lip-.26,-3.14,15,.065,2.28,.03,0x966340);
 for(let x of [-6.4,-2,2,6.4])rod(wc,[[x,1.96,-2.25],[x,1.25,-4.05],[x,1.95,-4.05]],.059,graphite);

 const glaze=new T.MeshPhongMaterial({color:0xf8f8f3,shininess:69,specular:0x8db5cb,side:T.DoubleSide});
 const inner=new T.MeshPhongMaterial({color:0xbcdade,specular:0x7f9aaf,shininess:43,side:T.DoubleSide});
 const seat=new T.MeshPhongMaterial({color:0x184253,shininess:48,specular:0x8b9fad,side:T.DoubleSide});
 const accent=paint(0xffb452);
 function oval(profile,mat,parent=wc){
  let p=lathe(parent,profile,mat,88);p.scale.z=wcDepth;return p
 }
 // A continuous vitreous china bowl, a separate seat with hinges and a skirted pedestal.
 oval(wcInside,inner);
 oval([[2.246,2.175],[2.262,2.217],[2.345,2.236],[2.56,2.236],[2.623,2.19],[2.633,2.097],[2.61,1.964],[2.568,1.904],[2.54,1.886],[2.485,1.526],[2.39,1.26],[2.217,.936],[1.92,.642],[1.555,.444],[1.146,.315],[.59,.152],[.417,.09]],glaze);
 oval([[2.54,1.888],[2.566,1.901],[2.559,1.87],[2.536,1.855]],inner);
 oval([[2.139,2.284],[2.117,2.315],[2.134,2.398],[2.199,2.448],[2.468,2.454],[2.548,2.417],[2.58,2.352],[2.55,2.277],[2.475,2.26],[2.187,2.264],[2.139,2.284]],seat);
 oval([[2.578,2.372],[2.583,2.352],[2.578,2.335]],0x409995);
 oval([[.42,.133],[.426,.095],[.43,-.45],[.001,-.48]],new T.MeshBasicMaterial({color:0x173844,side:T.DoubleSide}));
 let porcelainBase=lathe(wc,[[.001,-.955],[1.56,-.955],[1.68,-.92],[1.7,-.81],[1.66,-.739],[1.5,-.681],[1.398,-.45],[1.285,-.058],[1.337,.302],[1.372,.458]],glaze);
 porcelainBase.position.x=-.63;porcelainBase.scale.z=.694;
 rounded(wc,-2.869,.61,0,1.518,2.647,1.62,.36,glaze);
 rounded(wc,-3.212,1.942,0,1.763,.501,2.513,.191,glaze);
 rounded(cistern,-3.43,3.578,0,1.368,2.957,2.859,.272,glaze);
 rounded(cistern,-3.43,4.952,0,1.404,.104,2.894,.049,inner);
 rounded(cistern,-3.43,5.057,0,1.505,.201,3.009,.095,glaze);
 flushKey.position.set(-3.43,5.174,.42);
 cyl(flushKey,0,.005,0,.337,.09,brass);cyl(flushKey,0,.078,0,.271,.104,accent);
 wheel(cistern,-3.46,4.543,1.414,.204,.137,brass);
 rounded(cistern,-3.209,4.539,1.555,.742,.138,.152,.057,accent);
 const lid=group(wc);
 lid.position.set(-2.401,2.405,0);lid.rotation.z=.116;
 let panel=lathe(lid,[[.001,-.104],[1.17,-.102],[1.326,-.077],[1.393,0],[1.34,.101],[1.184,.138],[.001,.141]],glaze,72);
 panel.rotation.z=pi/2;panel.scale.x=1.12;panel.scale.z=1.217;panel.position.y=1.541;
 for(let f of [-1,1]){
  wheel(wc,-2.455,2.375,1.031*f,.139,.455,brass);
  rounded(wc,-2.464,2.309,f*1.03,.336,.202,.364,.062,seat);
  ball(lid,.102,2.383,.722*f,.071,inner,.117,.091)
 }
 const shade=decal(wc,6.8,4.95,shadowTex,-.668,-.955,0);shade.rotation.x=-pi/2;
}
function toiletColliders(slab){
 slab(0,lip-.13,-3.15,7.52,.13,1.16);
 slab(-3.43,3.588,0,.707,1.548,1.45);
 slab(-2.599,3.845,0,.147,1.53,1.52);
 slab(-3.17,2,0,.914,.21,1.254);
 slab(0,base-.125,0,.72,.125,.578);
 const profile=[[.37,.262],[1.22,.667],[1.77,1.108],[2.143,1.712],[2.244,2.207]];
 // Approximate the elliptical contact surface with strips tangent to each ring.
 for(let i=0;i<20;i++){
  let a=TAU*i/20,x=sin(a),z=cos(a),n=Math.hypot(x,z/wcDepth);
  let az=Math.atan2(x,z/wcDepth),nx=sin(az),nz=cos(az);
  slab(x*2.365,2.332,z*2.365*wcDepth,.415,.114,.216,az);
  for(let j=1;j<profile.length;j++){
   let [r0,h0]=profile[j-1],[r1,h1]=profile[j],r=(r0+r1)*.5;
   let run=(r1-r0)/n,slope=Math.atan2(h1-h0,run),pad=.102;
   slab(x*r+nx*pad*sin(slope),(h0+h1)*.5-pad*cos(slope),z*r*wcDepth+nz*pad*sin(slope),.179*r1,pad,.534*Math.hypot(h1-h0,run),az,-slope)
  }
 }
}

const flushTime=3.66;
function flush(){
 if(flushLeft>0)return;
 draining=true;flushLeft=flushTime;wake(4);syncDrain();textureSound('splash',.9);
 tone(226,.27,112,.043)
}
function wash(dt){
 if(locationId!==5||flushLeft<=0)return;
 wake(.35);flushLeft=Math.max(0,flushLeft-dt);
 flushKey.position.y=5.174-.077*clamp(flushLeft*8,0,1);
 if(!flushLeft){draining=false;syncDrain();return}
 const t=flushTime-flushLeft;
 // Ports feed the bowl tangentially. Leave a small buffer for other active emitters.
 if(t<2.2&&volume<3.86){
  flowSound();
  for(let i=0;i<(t<1.18?7:4);i++){
   let a=i*TAU/(t<1.18?7:4)-t*9.39,x=cos(a),z=sin(a);
   let q=addBead(x*1.958,1.929,z*1.958*wcDepth,aqua,properties(0),unit,null,-x*1.03-z*6.38,-1.7,(-z*1.03+x*6.38)*wcDepth);
   q.basin=true;if(real)real.water+=unit
  }
 }
 for(let p of parts)if(p.in&&!p.downPipe&&p.r<(isSoap(p.k)?.175:.306)&&p.y<lip&&held?.item!==p){
  let b=bodies.get(p)?.b,dx=p.x,dz=p.z/wcDepth,r=Math.max(.31,Math.hypot(dx,dz));
  let pull=t<1.5?.96:4.7,spin=t<1.84?4.7/r:2.7;
  let u=-dx*pull-dz*spin,w=(-dz*pull+dx*spin)*wcDepth;
  if(b){b.wakeUp();b.velocity.x=u;b.velocity.z=w;b.velocity.y=Math.min(0,b.velocity.y)}
  else{p.u=u;p.w=w;p.v=Math.min(p.v,-1)}
 }
}
// External water velocities only. Container contents, frozen matter and falling droplets are independent.
function swirlVelocity(p,dt){
 let x=p.x,z=p.z/wcDepth,d=Math.max(.11,Math.hypot(x,z)),t=flushTime-flushLeft;
 let strength=clamp(t*4.5,0,1)*clamp(flushLeft*1.4,0,1);
 const omega=strength*Math.min(7.5,6.37/(.38+d));
 let inflow=t<2.07?-.23:Math.min(7,(t-2.07)*6);
 let k=clamp(dt*(18+inflow*4)/(1+.46*p.props.visc),.1,.94);
 p.u=mix(p.u,-z*omega-x*inflow,k);
 p.w=mix(p.w,(x*omega-z*inflow)*wcDepth,k);
 p.v-=dt*(6/(.32+d*d)+inflow*.8);
}
function drainFlow(p,dt){
 if(locationId!==5||!draining||p.jar||p.fall||p.ice||p.downPipe||!p.basin)return;
 // Central pressure drop increases as the siphon primes. The rim stays wet longer.
 let x=p.x,z=p.z/wcDepth,d=Math.max(.001,Math.hypot(x,z));
 let f=clamp((1.60-flushLeft)*1.25,0,1),k=dt*f*(1.12+7.86*f);
 p.x-=k*x;p.z-=k*p.z;
 let floor=panFloor(d*(1-k));
 if(f<.21&&d<.94&&p.y>base+.15){let relief=clamp((.94-d)*.046,0,.07);p.y-=relief;p.v=Math.min(p.v,-.12)}
 if(f>0)p.y=Math.max(floor,p.y-(p.y-floor)*k-dt*f*1.2/(.45+d));
}
// Fit water rings to the highest moving samples, and advect foam at the measured angular velocity.
// No surface is shown over a dry ring. The shader does not move the water.
const swirlRings=19,swirlSlices=56;
const swirlH=new Float32Array(swirlRings),swirlN=new Uint16Array(swirlRings);
const spiralGeo=new T.BufferGeometry(),spiralVertices=new T.BufferAttribute(new Float32Array(swirlRings*(swirlSlices+1)*3),3);
const foamCoords=new T.BufferAttribute(new Float32Array(swirlRings*(swirlSlices+1)*3),3);
const triangles=[];
for(let i=1;i<swirlRings;i++)for(let j=0;j<swirlSlices;j++){
 let n=i*(swirlSlices+1)+j;
 triangles.push(n-swirlSlices-1,n-swirlSlices,n,n,n-swirlSlices,n+1)
}
spiralGeo.setIndex(triangles);spiralGeo.setAttribute('position',spiralVertices);spiralGeo.setAttribute('foam',foamCoords);
const foamUniforms={spin:{value:0},strength:{value:0},tint:{value:new T.Color()}};
const funnel=mesh(wc,spiralGeo,new T.ShaderMaterial({
 side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:foamUniforms,
 vertexShader:`attribute vec3 foam;
 varying vec3 f;
 void main(){f=foam;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 f;
 uniform float spin,strength;
 uniform vec3 tint;
 void main(){
  float a=f.x-spin,r=f.y;
  float spiral=a+3.25*log(.38+r);
  float broken=.5+.5*cos(a*3.+r*5.+sin(a*4.+spin*.29));
  float wave=.5+.5*cos(spiral*3.+.24*sin(a*5.-r*14.));
  float strand=pow(wave,17.)*(.44+.56*broken);
  float silk=.5+.5*cos(spiral*8.+r*.8+sin(a*4.-spin*.43));
  float flecks=pow(silk,27.)*broken;
  float edge=smoothstep(.86,1.,r);
  float brightness=.39+.66*smoothstep(.08,.88,r);
  vec3 water=mix(tint,vec3(.08,.51,.73),.38)*brightness;
  water+=vec3(.12,.19,.2)*wave;
  water=mix(water,vec3(.9,1.,1.),min(1.,.96*strand+.49*flecks+.26*edge));
  gl_FragColor=vec4(water,strength*clamp(f.z,0.,1.)*(.83+.17*strand));
  #include <colorspace_fragment>
 }`
}));
funnel.renderOrder=2;funnel.frustumCulled=false;funnel.visible=false;
let lastSwirlClock=0;
function drawWash(){
 funnel.visible=false;
 if(!flushLeft||!config.detail)return;
 swirlH.fill(0);swirlN.fill(0);
 let count=0,spin=0;
 for(let p of beads){
  if(!p.basin||p.ice||p.fall||p.downPipe)continue;
  const z=p.z/wcDepth,d=Math.hypot(p.x,z),i=Math.min(swirlRings-1,Math.round(d/.12));
  swirlH[i]=Math.max(swirlH[i],p.y+p.r);swirlN[i]++;
  spin+=(p.x*p.w/wcDepth-z*p.u)/Math.max(.16,d*d);
  count++
 }
 if(count<58)return;
 funnel.visible=true;
 const dt=clamp(clock-lastSwirlClock,0,.1);lastSwirlClock=clock;
 foamUniforms.spin.value+=clamp(spin/count,0,6)*dt;
 foamUniforms.tint.value.copy(dye);
 foamUniforms.strength.value=clamp((count-58)/167,0,1)*clamp(spin/count*.55,0,1);
 for(let i=0;i<swirlRings;i++){
  const r=i*.12,k=Math.max(0,i-1),l=Math.min(i+1,swirlRings-1);
  let num=swirlN[k]+swirlN[i]+swirlN[l],h=(swirlH[Math.max(i-2,0)]+3*swirlH[k]+4*swirlH[i]+3*swirlH[l]+swirlH[Math.min(swirlRings-1,i+2)])/12;
  h=Math.min(2.19,Math.max(panFloor(r)+.051,h+.086));
  for(let j=0;j<=swirlSlices;j++){
   let a=j*TAU/swirlSlices,n=i*(swirlSlices+1)+j;
   let y=h+.011*sin(a*4-foamUniforms.spin.value*3+r*5);
   spiralVertices.setXYZ(n,r*cos(a),y,r*sin(a)*wcDepth);
   foamCoords.setXYZ(n,a,r/2.16,clamp(num/6,0,1))
  }
 }
 spiralVertices.needsUpdate=foamCoords.needsUpdate=true
}


function observatory(i){
 const g=stage[i],night=i===6,bg=canvasTex(1536,640,(c,w,h)=>{
  let state=241;const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  let sky=c.createLinearGradient(0,0,0,h);
  for(const [k,col] of (night?[[0,'#030e25'],[.56,'#122955'],[1,'#482877']]:[[0,'#417eb3'],[.61,'#a1e2ea'],[1,'#fff5db']]))sky.addColorStop(k,col);
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  if(night){
   for(let j=0;j<1050;j++){
    const x=rnd()*w,y=rnd()*h,r=.4+rnd()**6*1.6;
    c.fillStyle=rnd()>.84?'#ffcc7b':'#e0f6ff';c.globalAlpha=.21+rnd()*.79;
    c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
    if(r>1.8){c.fillRect(x-4,y-.5,8,1);c.fillRect(x-.5,y-4,1,8)}
   }
   c.globalAlpha=1;
   let glow=c.createRadialGradient(1080,415,88,1080,415,182);
   glow.addColorStop(0,'#6874e580');glow.addColorStop(1,'#677bec00');c.fillStyle=glow;c.fillRect(880,180,395,441);
   c.translate(1080,415);c.rotate(-.27);
   function orbit(a,b){
    for(let n=0;n<19;n++){c.lineWidth=n===6?4:1.6;c.strokeStyle=n%4===0?'#abccfb':'#8497cb91';c.beginPath();c.ellipse(0,0,144+2*n,29+n*.7,0,a,b);c.stroke()}
   }
   orbit(pi,TAU);c.save();c.beginPath();c.arc(0,0,97,0,TAU);c.clip();c.fillStyle='#ffbc74';c.fillRect(-97,-97,194,194);
   for(let y=-98;y<98;y+=2){
    c.globalAlpha=.07+.17*rnd();c.strokeStyle=sin(y*.17)>.42?'#fdf8c9':'#8c2756';c.lineWidth=7*rnd()+1;
    c.beginPath();c.moveTo(-100,y);c.quadraticCurveTo(11,y+21,100,y-5);c.stroke()
   }
   c.globalAlpha=1;let shadow=c.createRadialGradient(-56,-55,19,-64,-43,159);
   shadow.addColorStop(0,'#fff9c540');shadow.addColorStop(.52,'#ba537844');shadow.addColorStop(.86,'#292657ea');shadow.addColorStop(1,'#141739');
   c.fillStyle=shadow;c.fillRect(-97,-97,194,194);c.restore();orbit(0,pi)
  }else{
   let sun=c.createRadialGradient(475,362,14,475,362,165);sun.addColorStop(0,'#fff8d5');sun.addColorStop(1,'#fffdf000');c.fillStyle=sun;c.fillRect(225,136,500,450);
   c.beginPath();c.arc(475,362,38,0,TAU);c.fillStyle='#fffdeb';c.fill();
   const poly=(color,...pts)=>{c.fillStyle=color;c.beginPath();for(let [x,y] of pts)c.lineTo(x,y);c.closePath();c.fill()};
   for(let n=0;n<3;n++)for(let x=-90;x<w+120;x+=128+rnd()*146){
    let y=345+n*88+rnd()*83,r=155+rnd()*160;
    const A=[x,y],B=[x-r,y+r*.91],C=[x+r,y+r*.91],D=[x-r*.17,y+r*.91];
    poly(['#cadfea','#a8ccdd','#669fbd'][n],A,B,D);
    poly(['#95b8d7','#6197c4','#306791'][n],A,D,C);
    poly('#f2ffff',[x-r*.42,y+r*.38],A,[x+r*.34,y+r*.31],[x+r*.11,y+r*.19],[x-.03*r,y+r*.33],[x-.1*r,y+.21*r]);
    poly('#d5eaf7',A,[x+.34*r,y+.31*r],[x+.11*r,y+.19*r],[x-.026*r,y+.33*r])
   }
   for(let i=0;i<300;i++){c.fillStyle='#ffffff91';c.beginPath();c.arc(rnd()*w,rnd()*h,.45+rnd()*1.85,0,TAU);c.fill()}
  }
 });
 mesh(g,new T.PlaneGeometry(23,9.58),new T.MeshBasicMaterial({map:bg}),0,5.25,-6.8);
 const trim=night?studioInk:studioBlue,strip=new T.MeshBasicMaterial({color:night?0x4fe9f8:0xe9ffff});
 for(let s of [-1,1]){
  const x=s*6.66;
  rounded(g,x,4.4,-5.7,.58,9,.56,.14,trim);
  roomBox(g,x-s*.18,4.4,-5.4,.039,8,.042,strip);
  for(let n=0;n<4;n++)wheel(g,x,2.52+n*.91,-5.37,.061,.045,brass);
  if(night){
   let a=roomBox(g,x-s*.69,5.38,-5.55,.47,3.8,.4,trim);a.rotation.z=s*.82;
   for(let j=0;j<4;j++)roomBox(g,s*(5.2+.22*j),2.52,-5.32,.128,.17,.1,j===2?warm:strip)
  }else{
   roomBox(g,x*.53,4.7,-5.75,.109,7,.14,milk)
  }
 }
 roomBox(g,0,2.16,-5.46,21,.46,.91,trim);roomBox(g,0,2.37,-4.98,19,.044,.032,strip);
 if(night){
  let map=canvasTex(512,512,c=>{
   c.fillStyle='#24345b';c.fillRect(0,0,512,512);
   c.strokeStyle='#5e99b355';c.lineWidth=2;
   for(let y=0;y<590;y+=55)for(let x=0;x<600;x+=64){
    c.beginPath();for(let k=0;k<6;k++)c.lineTo(x+((y/55)%2)*32+36*sin(k*pi/3),y+36*cos(k*pi/3));c.closePath();c.stroke()
   }
  });map.wrapS=map.wrapT=T.RepeatWrapping;g.userData.grid=map
 }
}
observatory(6);observatory(7);

function applySite(i){
 setSprayer();
 $('analyse').hidden=i!==2;labTime=0;
 stage.forEach((s,j)=>{if(s)s.visible=i===j});
 room3.wall.visible=i===0;room3.uniforms.stone.value=i===1?woods:i===3||i===6?stage[i].userData.grid:room3.stone;room3.uniforms.tint.value.setHex([0xffffff,0xffefd2,0x6a8499,0xffffff,0xffffff,0xffffff,0xffffff,0xb0f2ff][i]);
 $('site').innerHTML=svg(symbols.site)+siteNames[i];$('sites').hidden=true;$('readout').hidden=i!==2;
 updateLayout();wake()
}
$('site').onclick=()=>{
 $('sites').hidden=false;drawer(false);
 [...$('choices').children].forEach((el,i)=>el.classList.toggle('on',i===locationId))
};
$('site').addEventListener('pointerup',e=>{if(e.pointerType==='touch'&&!held&&$('sites').hidden)$('site').onclick()});
$('closeSites').onclick=()=>$('sites').hidden=true;
siteNames.forEach((s,i)=>{let b=document.createElement('button');b.innerHTML='<span>'+svg([iconsUI.pour,symbols.site,iconsUI.book,iconsUI.settings,iconsUI.pour,symbols.drain,'M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12M4 13Q-3 28 16 14Q28 4 18 5','M1 20L10 4L15 12L18 8L23 20ZM6 13L10 10L13 13'][i])+' '+s+'</span><small>'+['Круглая раковина','Большая квадратная чаша','Анализ смесей','Сплошной стол','Душ и кораблики','Гигиенический душ и смыв','Слабая гравитация','Ледяная чаша'][i]+'</small>';b.onclick=()=>setSite(i);$('choices').append(b)});
$('shower').onclick=switchShower;$('shower').innerHTML=svg('M4 13Q4 5 12 5Q20 5 20 13ZM12 5V2M6 17V19M12 17V22M18 17V19')+'Душ';
tabs[7].innerHTML=svg('M3 15H21L18 20H6ZM11 3L4 12H11ZM14 4V12H20Z')+'Верфь';tabs[6].innerHTML=svg('M6 3H17L15 7V11L19 17Q21 21 17 21H6Q2 21 4 17L8 11V7ZM7 13H16')+'Посуда';$('labTab').innerHTML=svg(iconsUI.settings)+'Техника';
// Household mode uses a separate wallet, counters, rooms and save namespace.
let houseTime=0,fridgeModel=null,statsKey='',scrubPointer=null,movieScore=null;
const rag=$('cleanup'),screen17=$('show'),surprise=$('surprise');
function houseStart(){return {cash:500,water:0,fan:0,dirt:0,alarm:0,waterBill:false,fanBill:false,fridge:0,fire:null,clean:null,event:'',terminal:false}}
function homeLabel(){
 $('resume').disabled=!readSave('resume');
 $('play').classList.toggle('house',!!config.realistic);
 $('play').innerHTML=svg(symbols.play)+(config.realistic?'Новая игра · Реализм':'Новая игра');
 $('home').firstElementChild.textContent=(config.realistic?'ДОМА ОДИН · 500 $':'МАСТЕРСКАЯ АЛХИМИКА')+' · 1.0 RC3'
}
function houseMode(){prefs22();
 houseTime=performance.now();statsKey='';ui.classList.toggle('real',!!real);ui.classList.remove('locked','cinema');
 $('mode').title=real?'Ты сам выбрал реалистичный режим':'Переключить запас';
 $('guide').hidden=rag.hidden=surprise.hidden=true;tabs[3].hidden=!!real;
 if(fridgeModel){fridgeModel.visible=false;fridgeModel.rotation.set(0,0,0);fridgeModel.scale.setScalar(1)}
 if(real)ledger()
}
function restoreHouse(){
 scrubPointer=null;if(real?.event)showEvent(real.event);
 else if(real?.fridge){makeFridge();lockHouse()}
 else if(real?.clean){lockHouse();rag.hidden=false;redraw();washFrame(0)}
}
function leaveHouse(){
 playing=false;silenceLoops();drawer(false);$('menu').hidden=false;ui.hidden=true;
 real=null;film=null;houseMode();homeLabel();openRoom(0);dirty=true
}
function lockHouse(){
 abortGrab();cancelTake();resetTransfer();fingers.clear();held=null;slimeGrip=null;
 if(auto)stopAuto();drawer(false);ui.classList.add('locked');$('guide').hidden=true;
 for(let v of document.querySelectorAll('.veil'))v.hidden=true;
 silenceLoops()
}
function cost(t,i){
 if(t===0)return i===0?0:[5,12,13,14,15,17].includes(i)?8:3;
 if(t===1)return [12,8,4,36,22,12,5,4,10,7,30,65,42,7,18,6,9,24,16,24,27,42][i]||0;
 if(t===2)return i===silverID?175:i===8||i===9?7:16;
 return t===4?[4,6,40,0,24][i]:t===6?8:t===7?10:0
}
function reorder(j){return j.name===silverName?150:12}
function buy(n){
 if(!real)return true;if(real.cash<n){say('Не хватает денег');tone(160,.22,86);return false}
 real.cash-=n;ledger();return true
}
function ledger(){
 const key=[real.cash,real.water.toFixed(1),Math.floor(real.fan),Math.round(real.dirt*100)].join('/');
 if(statsKey===key)return;statsKey=key;
 $('ledger').innerHTML='<b>'+real.cash+' $</b><span>'+real.water.toFixed(1)+' л</span>'+(real.fan>0?'<span>Фен '+Math.floor(real.fan)+' с</span>':'')+'<i><em style="width:'+Math.min(100,real.dirt*100)+'%"></em></i>'
}
function houseHelp(){
 dialog(false);$('title').textContent='Дома один · Реализм';
 $('copy').innerHTML='<p>На все комнаты у тебя 500 игровых долларов. Цены есть на карточках. Когда флакон опустеет, можно купить новую порцию. Переноси покупки через «Сохранённые».</p><p>Полоска рядом с расходом воды показывает беспорядок. Большая лужа, гора пены, разбросанные вещи или пустой серебряный флакон привлекут маму. Веди полотенцем по меткам. Для отжима задержи его над ведром. За уборку за 120 секунд получишь 25 $.</p><p>После 100 л воды или минуты работы фена жди счёт. Горелка завершит игру за пять секунд. У криопушки тоже есть сюрприз.</p>'
}
$('ledger').onclick=houseHelp;
let fridgeBody22;function makeFridge(){
 if(!fridgeModel){
  let g=fridgeModel=group();
  rounded(g,0,0,0,3.8,6.45,2.1,.22,0x839bb0);
  for(let [y,h] of [[1.05,4.16],[-2.08,1.98]]){
   rounded(g,0,y,1.14,3.78,h,.37,.16,0xe3edf4);
   rounded(g,-1.47,y,1.49,.14,h*.61,.21,.067,platinum)
  }
  rounded(g,.7,1.95,1.36,1.39,.67,.085,.04,graphite);
  for(let i=0;i<4;i++)roomBox(g,.31+i*.25,1.96,1.414,.12,.19,.015,i===3?0xff8041:0x85ecff);
  for(let i of [-1,1])cyl(g,i*1.41,-3.22,.55,.18,.23,graphite)
 }
 if(!film){
  fridgeBody22=new C.Body({mass:54,shape:new C.Box(V(1.9,3.23,1.14)),position:V(-1.61,8.48,.46),angularDamping:.28});
  const b=fridgeBody22;b.quaternion.setFromEuler(.09,-.24,-.39);b.angularVelocity.z=-.66;b.velocity.set(1.17,-2.61,.12);
  b.addEventListener('collide',e=>{if(Math.abs(e.contact.getImpactVelocityAlongNormal())>1.3)play22('metal',.62)});world.addBody(b)
 }
 fridgeModel.visible=true;fridgeModel.position.set(-1.61,8.48,.46);fridgeModel.rotation.y=-.31;dirty=true;tone(108,.72,51,.1)
}
function houseTick(now){
 if(!film&&!real)return false;
 const dt=Math.max(0,(now-houseTime)*.001);houseTime=now;
 if(document.hidden)return true;
 if(film){movieFrame(dt);return !film}
 if(real.event)return true;
 if(real.fire!=null){if((real.fire-=dt)<=0){showEvent('fire');return true}return false}
 if(real.fridge>0){
  real.fridge=Math.max(0,real.fridge-dt);
  if(!fridgeBody22)makeFridge();
  let todo=Math.min(.25,dt);while(todo>.00001){const t=Math.min(1/60,todo);mechanics(t);stepBeads(t);todo-=t}
  fridgeModel.position.copy(fridgeBody22.position);fridgeModel.quaternion.copy(fridgeBody22.quaternion);redraw();
  if(!real.fridge){world.removeBody(fridgeBody22);fridgeBody22=null;fridgeModel.visible=false;showEvent('slipper')}
  return true
 }
 if(real.clean){if(dirty)redraw();washFrame(dt);return true}
 if(document.querySelector('.veil:not([hidden])'))return false;
 if(blowing())real.fan+=dt;
 if(!real.waterBill&&real.water>100+1e-9){real.waterBill=true;showEvent('water');return true}
 if(!real.fanBill&&real.fan>=60){real.fanBill=true;showEvent('power');return true}
 let mess=0;
 for(let p of pools)if(!p.downPipe&&!p.fall&&p.y>lip-.1)mess+=p.amount;
 for(let p of parts)if(!p.gone&&!p.downPipe)mess+=p.k===7?.007:p.r>.17?.052:.009;
 real.dirt=clamp(mess/.72+Math.max(0,jars.length-3)*.17,0,1);
 let empty=jars.find(j=>j.name===silverName&&j.volume<.002&&!j.noticed);
 if(empty)real.dirt=1;
 real.alarm=real.dirt>=1?real.alarm+dt:0;ledger();
 if(real.alarm>2.25&&real.fire==null){startCleaning();return true}
 return false
}
document.addEventListener('visibilitychange',()=>{houseTime=performance.now();pauseScore()});
function boo(){
 if(!config.sound||!audioReady())return;
 // Short voiced vowel with a soft stop consonant, sent through the game's master gain.
 let a=audioCtx,hz=22050,b=a.createBuffer(1,Math.floor(hz*.73),hz),v=b.getChannelData(0),phase=0;
 for(let i=0;i<v.length;i++){
  let t=i/hz,u=Math.max(0,t-.047),f=108+68*Math.exp(-4*u)+5*sin(u*16);
  phase+=TAU*f/hz;
  let env=Math.min(1,u*34)*Math.min(1,(.73-t)*5);
  v[i]=t<.047?(.055*sin(phase)+.055*(rand()-.5))*sin(t/.047*pi):env*(.096*sin(phase)+.093*sin(2*phase)+.061*sin(3*phase)+.035*sin(5*phase)+.018*sin(6*phase))
 }
 const s=a.createBufferSource();s.buffer=b;s.connect(soundBus);s.start()
}
function summerSlide22(root){
 const g=group(root),sole=new T.Shape();
 sole.moveTo(-.64,-.42);sole.bezierCurveTo(-.76,-1.23,-.52,-1.47,.05,-1.47);
 sole.bezierCurveTo(.68,-1.44,.78,-1.08,.72,-.63);
 sole.bezierCurveTo(.65,.12,.55,.44,.55,.96);sole.bezierCurveTo(.52,1.66,-.55,1.66,-.56,.96);
 sole.bezierCurveTo(-.53,.39,-.6,.02,-.64,-.42);
 for(const [h,scale,d,color] of [[-.12,1,.106,0x243849],[.02,.985,.074,0xf5ebca],[.127,.94,.06,0x086665]]){
  const base=mesh(g,new T.ExtrudeGeometry(sole,{depth:d,bevelSize:.034,bevelThickness:.028,bevelSegments:3}),color,0,h,0);
  base.rotation.x=-pi/2;base.scale.set(scale,scale,1)
 }
 for(let i=0;i<11;i++)rod(g,[[-.386,.205,-1.15+.094*i],[-.04,.216,-1.18+.094*i],[.416,.206,-1.14+.094*i]],.012,0x28a399,false,9);
 let geo=new T.PlaneGeometry(1,1,32,14),a=geo.attributes.position;
 for(let i=0;i<a.count;i++){let t=(a.getX(i)+.5)*pi,z=a.getY(i);a.setXYZ(i,cos(t)*(.682+.045*z),.084+.84*sin(t)**.83,.56+z*.91+.062*sin(t*2))}
 geo.computeVertexNormals();
 let mat=new T.MeshPhongMaterial({side:T.DoubleSide,color:0xef6038,shininess:24,specular:0x502526});mesh(g,geo,mat);
 for(let z of [-.5,.13,.24,.5])rod(g,Array.from({length:19},(_,i)=>{let t=pi*i/18;return [cos(t)*(.694+.045*z),.099+.84*sin(t)**.83,.56+.91*z+.062*sin(t*2)]}),.033,Math.abs(z)===.5?0x9a2c2d:0xffe6a8,false,34);
 return g
}
let eventViews22={};
function eventView22(kind){
 const a=eventViews22[kind]??={};
 if(!a.scene){
  const s=a.scene=new T.Scene(),fire=kind==='fire';s.background=new T.Color(fire?0x391922:0x112f40);
  s.add(new T.HemisphereLight(0xfff5dc,0xa0bdd5,1.82));const key=new T.DirectionalLight(0xffe4b7,2.4);key.position.set(-4,7,5);s.add(key);
  if(!fire){const shoe=summerSlide22(s);shoe.rotation.set(1.05,.48,.41);shoe.scale.setScalar(1.31)}
  else{
   let h=group(s);h.position.y=-.79;h.rotation.set(.16,-.35,0);
   roomBox(h,0,0,0,2.5,1.6,1.9,0xc96b44);
   for(let f of [-1,1]){
    let roof=roomBox(h,f*.73,1.17,0,1.91,.198,2.32,0x342c3c);roof.rotation.z=-f*.56;
    for(let n of [-1,1]){roomBox(h,f*.8,.15+n*.16,.985,.51,.27,.12,0xffcb58);roomBox(h,f*.8,.16,1.052,.049,.65,.056,0x632625)}
   }
   roomBox(h,0,-.27,.986,.51,1.11,.1,0x553239);roomBox(h,.95,1.39,-.22,.39,1.41,.4,0x965351);
   for(let i=0;i<17;i++){let x=i*.208-1.6,y=.56+.47*cos(i*7),z=i%3?.14:1.04;
    let flame=lathe(h,[[.01,0],[.27,.29],[.21,.69],[.09,.92],[0,1.34+.42*sin(i*8)]],new T.MeshBasicMaterial({color:[0xff8030,0xff5221,0xffbc36][i%3]}),12);
    flame.position.set(x,y,z);flame.rotation.z=.21*sin(i*.9)
   }
   const glow=new T.PointLight(0xff740a,9,5);glow.position.set(0,1.1,1.37);s.add(glow)
  }
  for(let i=0;i<64;i++){let t=i*2.4,d=1.6+(i%11)*.19;let ray=roomBox(s,d*cos(t),d*sin(t),-1.7,.03,.19+(i%5)*.24,.03,i%3?fire?0xd84725:0x237382:0xffc662);ray.rotation.z=t-pi/2}
  a.camera=new T.OrthographicCamera(-2.44,2.44,2,-2,.1,24);a.camera.position.z=8;
  a.buffer=new T.WebGLRenderTarget(440,360)
 }
 const prev=R.getRenderTarget();R.setRenderTarget(a.buffer);R.render(a.scene,a.camera);
 const bytes=new Uint8Array(440*360*4);R.readRenderTargetPixels(a.buffer,0,0,440,360,bytes);R.setRenderTarget(prev);
 const canvas=document.createElement('canvas');canvas.width=440;canvas.height=360;
 const ctx=canvas.getContext('2d'),im=ctx.createImageData(440,360);
 for(let i=0;i<360;i++)im.data.set(bytes.subarray((359-i)*1760,(360-i)*1760),i*1760);
 for(let i=0;i<bytes.length;i+=4)for(let k=0;k<3;k++)im.data[i+k]=255*(im.data[i+k]/255)**.455;
 ctx.putImageData(im,0,0);canvas.style.cssText='height:37vh;max-width:80vw;border-radius:22%;mask-image:radial-gradient(ellipse,#000 58%,transparent 73%)';return canvas
}

function showEvent(kind){
 real.event=kind;lockHouse();rag.hidden=true;surprise.hidden=false;
 const paper=kind==='water'||kind==='power',win=kind==='clean',terminal=['fire','timeout','slipper'].includes(kind);
 const labels={
 water:['ВОДОКАНАЛ   /   БУ!','Счёт за воду','99999999999999999999999999999999999$'],
 power:['ЭНЕРГОСБЫТ   /   БУ!','Счёт за электричество','5416738941873461238461359481463478$'],
 fire:['ИГРА ОКОНЧЕНА','ЧТОБЫ ВОЗРОДИТЬСЯ...\nВОЗРОДИТЬСЯ НЕВОЗМОЖНО!!!'],
 slipper:['МАМА УЖЕ ЗДЕСЬ','КАК ТЫ ВООБЩЕ ПРИТАЩИЛ(А) ХОЛОДИЛЬНИК В ВАННУЮ??? ТЫ НАКАЗАН(А)!!!'],
 timeout:['120 СЕКУНД ПРОШЛИ','Мама нашла лужу.\nИгра окончена!'],
 clean:['КАРМАННЫЕ ДЕНЬГИ   /   +25 $','Чисто! Мама ничего не заметила.']
 };
 const [tag,line,digits]=labels[kind],bill=$('bill');
 bill.className=paper?'paper':'';
 bill.innerHTML='<small>'+tag+'</small><h2>'+line+'</h2>'+(paper?'<strong>'+digits+'</strong>':'')+'<button>'+(terminal?'В меню':paper?'Ой… Продолжить':'Продолжить')+'</button>';
 if(kind==='fire'||kind==='slipper')bill.prepend(eventView22(kind));
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)bill.animate([{scale:'.24',opacity:.1},{scale:'1.08',opacity:1,offset:.7},{scale:'1'}],{duration:340,easing:'ease-out'});
 if(win)tone(587,.48,988);else boo();
 real.terminal=terminal;
 if(terminal){try{localStorage.removeItem(storagePrefix()+'resume')}catch{}}else saveGame();
 bill.querySelector('button').onclick=()=>{
  if(terminal){leaveHouse();return}
  real.event='';ui.classList.remove('locked');surprise.hidden=true;houseTime=performance.now();sync();ledger();wake();saveGame()
 }
}

const chore22=['Собери вещи и вытри капли','Сначала убери предметы','Сначала вытри воду','Засохшие пятна · протри дважды','Поймай убегающую пену'];
function startCleaning(variant=Math.floor(rand()*5)){
 
 lockHouse();sprayGrab=tapOn=showerOn=spinning=heatOn=draining=rig.on=false;
 hand.airSpeed=0;flushLeft=0;updateShower();syncDrain();sync();
 real.clean={variant,left:120,wet:0,x:.27,y:.44,press:0,count:0,
 stains:variant>=3?Array.from({length:variant===3?6:9},(_,i)=>({x:.12+.128*(i%6),y:.29+.095*((i*3)%5),hp:variant===3?2:1,hit:0})):[]};
 real.alarm=0;scrubPointer=null;houseTime=performance.now();rag.hidden=false;
 redraw();washFrame(0);tone(720,.28,334);saveGame()
}
function ragPoint(e){
 const w=real?.clean;if(!w||scrubPointer!==e.pointerId)return;
 const x=clamp(e.clientX/innerWidth,0,1),y=clamp(e.clientY/innerHeight,0,1);
 w.sway=clamp((x-w.x)*3.2,-.37,.37);w.bend=clamp((w.y-y)*.51,-.036,.036);
 w.x=x;w.y=y;
 if(atBucket(w)){w.px=w.py=null}
 if(!atBucket(w)&&w.wet<1)wipePath(w,x,y);
}
rag.onpointerdown=e=>{
 if(scrubPointer!=null)return;
 scrubPointer=e.pointerId;rag.setPointerCapture(e.pointerId);
 if(real?.clean){real.clean.px=null;real.clean.py=null;ragPoint(e)}
};
rag.onpointermove=ragPoint;
rag.onpointerup=rag.onlostpointercapture=rag.onpointercancel=e=>{if(scrubPointer===e.pointerId)scrubPointer=null};
function atBucket(w){return Math.abs(w.x-.905)*innerWidth<innerHeight*.136&&w.y>.58&&w.y<.94}
const scrubVec=new T.Vector3();
function targets(fn){
 const W=innerWidth,H=innerHeight;
 function visit(p,kind,n){
  scrubVec.set(p.x,p.y+(p===hand?1:0),p.z||0).project(cam);
  const x=clamp((scrubVec.x+1)*W/2,.055*H,W-.055*H),y=clamp((1-scrubVec.y)*H/2,.19*H,.91*H);
  fn(p,kind,n,Math.abs(x-.905*W)<H*.15&&y>.56*H?.905*W-H*.185:x,y)
 }
 for(let i=beads.length-1;i>=0;i--)if(!beads[i].jar)visit(beads[i],0,i);
 for(let i=parts.length-1;i>=0;i--)if(!parts[i].gone)visit(parts[i],1,i);
 for(let i=jars.length-1;i>=0;i--)visit(jars[i],2,i);
 if(hand.enabled)visit(hand,3,0)
}
function nextChore22(w){
 if(w.variant===1&&(hand.enabled||jars.length||parts.some(p=>!p.gone)))return 1;
 if(w.variant===2&&beads.some(p=>!p.jar))return 2;
 return 0
}
function spot22(w,s){return w.variant===3?[s.x,s.y]:[s.x+.066*sin(w.left*1.6+s.y*7),s.y+.085*cos(w.left*1.92+s.x*12)]}
function wipePath(w,x,y){
 let X=x*innerWidth,Y=y*innerHeight,dx=((w.px??x)-x)*innerWidth,dy=((w.py??y)-y)*innerHeight,rr=innerHeight**2*.011;
 w.px=x;w.py=y;
 let changed=false,task=nextChore22(w);
 for(const s of w.stains||[]){
  if(!s.hp||s.hit&&s.hit-w.left<.28||w.wet>=1)continue;
  const [a,b]=spot22(w,s);
  if(Math.hypot((a-x)*innerWidth,(b-y)*innerHeight)<innerHeight*.112){
   s.hp--;s.hit=w.left;w.wet=Math.min(1,w.wet+.093);play22(w.variant===4?'pop':'cloth',.43)
  }
 }
 targets((p,k,n,u,v)=>{
  if(task===1&&!k||task===2&&k)return;
  if(w.wet>=1)return;
  let t=clamp(((u-X)*dx+(v-Y)*dy)/(dx*dx+dy*dy||1),0,1);
  if((X+dx*t-u)**2+(Y+dy*t-v)**2>rr)return;
  if(!k){w.wet+=p.amount/.59;beads.splice(n,1)}
  else if(k===1&&(p.k===7||p.r<.15||p.downPipe)){w.wet+=.009;parts.splice(n,1)}
  else{
   let card=recordItem(p);if(k===2&&p.name===silverName&&p.volume<.002)card.data.noticed=true;
   savedShelf.push(card);if(p===hand)sample=null;discard(p);w.wet+=.047
  }
  w.wet=Math.min(1,w.wet);changed=true
 });
 if(changed){play22('cloth',.43);for(let i=parts.length-1;i>=0;i--)if(parts[i].gone)parts.splice(i,1);measure();dirty=true;updateCount()}
}
function washFrame(dt){
 const w=real.clean;
 if((w.left-=dt)<=0){showEvent('timeout');return}
 if(scrubPointer!==null&&atBucket(w)&&w.wet>0){
  w.press+=dt;
  if(w.press>=.68){w.count++;w.wet=w.press=0;textureSound('splash',.44);w.px=w.py=null}
 }else w.press=0;
 const W=innerWidth,H=innerHeight,r=Math.min(2,devicePixelRatio);
 if(rag.width!==Math.round(W*r)||rag.height!==Math.round(H*r)){rag.width=Math.round(W*r);rag.height=Math.round(H*r)}
 const c=rag.getContext('2d');c.setTransform(r,0,0,r,0,0);c.clearRect(0,0,W,H);
 c.fillStyle='#061d3440';c.fillRect(0,0,W,H);
 function box(x,y,a,b,r,color){c.beginPath();if(c.roundRect)c.roundRect(x,y,a,b,r);else c.rect(x,y,a,b);c.fillStyle=color;c.fill()}
 function textAt(msg,x,y,s,col='#fff'){c.font='bold '+s+'px system-ui';c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.fillText(msg,x,y)}
 function oval(x,y,a,b,col){c.beginPath();c.ellipse(x,y,a,b,0,0,TAU);c.fillStyle=col;c.fill()}
 const dots=new Set();let remaining=0,task=nextChore22(w);
 for(const s of w.stains||[])if(s.hp){
  remaining++;const [a,b]=spot22(w,s),x=a*W,y=b*H;
  if(w.variant===4){oval(x,y,H*.045,H*.045,'#92ecffdf');oval(x-H*.012,y-H*.011,H*.013,H*.01,'white');oval(x+H*.027,y+H*.026,H*.026,H*.026,'#e1ffffde')}
  else{oval(x,y,H*.066,H*.043,s.hp===2?'#a9532ae5':'#e39856b0');textAt(String(s.hp),x,y,H*.041)}
 }
 targets((p,k,n,x,y)=>{
  remaining++;if(task===1&&!k||task===2&&k)return;const key=Math.round(x/H*10)+Math.round(y/H*10)*100;
  if(dots.has(key))return;dots.add(key);
  oval(x,y,H*.027,H*.027,'#143a4a88');oval(x,y,H*.016,H*.016,'#fff');oval(x,y,H*.011,H*.011,k>1?'#ee8a28':'#18b8b8')
 });
 if(!remaining&&!w.wet){
  real.clean=null;real.dirt=0;real.cash+=25;updateCount();inventory(5);redraw();showEvent('clean');return
 }
 const L=Math.ceil(w.left),bX=W*.905;
 box(.018*W,.022*H,.964*W,.115*H,H*.034,'#102634f5');
 textAt(Math.floor(L/60)+':'+String(L%60).padStart(2,'0'),W*.083,H*.078,H*.054,L<20?'#ff8b67':'#ffce82');
 textAt(w.wet>=1||!remaining?'Задержи полотенце над ведром':task?chore22[task]:w.stains?.some(s=>s.hp)?chore22[w.variant]:chore22[0],W*.478,H*.078,Math.min(H*.037,W*.022));
 textAt('Влага '+Math.round(w.wet*100)+'%',W*.875,H*.059,H*.029);
 box(W*.79,H*.087,W*.17,H*.016,3,'#476070');box(W*.79,H*.087,W*.17*w.wet,H*.016,3,w.wet>=1?'#ff996a':'#59e8da');
 c.save();c.translate(bX,H*.76);c.scale(H,H);
 oval(0,.176,.129,.03,'#08213670');
 let grad=c.createLinearGradient(-.12,0,.12,0);['#394a62','#b0cad6','#e5f7ff','#7598a5','#394963'].forEach((a,i)=>grad.addColorStop(i/4,a));
 c.fillStyle=grad;c.beginPath();c.moveTo(-.121,0);c.lineTo(-.087,.165);c.quadraticCurveTo(0,.198,.087,.165);c.lineTo(.121,0);c.fill();
 oval(0,0,.13,.048,w.wet>=1||w.press?'#ffca73':'#e0f2f4');oval(0,0,.119,.039,'#14374b');oval(0,.012,.1,.025,'#3dbfd1');
 c.strokeStyle='#263a4d';c.lineWidth=.008;c.beginPath();c.arc(0,.009,.114,0,pi);c.stroke();
 c.restore();
 textAt('Отжать',bX,H*.966,H*.032);
 const scale=1-w.press*.65;
 w.sway=mix(w.sway||0,0,Math.min(1,dt*6.8));w.bend=mix(w.bend||0,0,Math.min(1,dt*4));
 c.save();c.translate(w.x*W,w.y*H);c.rotate(-.07+w.sway+sin(w.press*12)*.23);c.scale(H*scale,H);
 const edge=(x,i)=>.006*sin(x*51+i*.72)+w.bend*(x*x*57-.37);
 const stripe=(t,width,color)=>{
  c.beginPath();
  for(let i=0;i<2;i++)for(let n=0;n<29;n++){
   const x=(i?14-n:n-14)*.0086,y=t+i*width;
   c.lineTo(x+.004*sin(y*79),y+edge(x,y*16))
  }
  c.closePath();c.fillStyle=color;c.fill()
 };
 let shade=c.createLinearGradient(-.12,-.05,.11,.08);
 ['#cf855c','#ffdaa0','#fff2c6','#dda36e','#ffe7aa','#c77c52'].forEach((col,i)=>shade.addColorStop(i/5,col));
 c.shadowColor='#12202b91';c.shadowBlur=H*.02;c.shadowOffsetY=H*.017;
 stripe(-.075,.15,shade);c.shadowColor='transparent';
 stripe(-.075,.15,'rgba(28,114,151,'+w.wet*.77+')');
 for(let i=0;i<27;i++)stripe(-.074+i*.00555,.0017,i%2?'#ffffff4d':'#57281915');
 for(let y of [-.066,.048]){stripe(y,.009,'#b84428');stripe(y+.013,.003,'#c95930')}
 for(let f of [-1,1])for(let n=0;n<23;n++)box(-.116+n*.0102,f*.073+edge(-.116+n*.0102,f*1.13),.003,f*.012,.001,'#fff2c8');
 c.restore();

 if(w.press>0)for(let i=-1;i<2;i++)oval(W*w.x+H*i*.026,H*(w.y+.069+((w.press*3+i*.3+1)%1)*.067),.006*H,.013*H,'#5ae1f7')
}

// In-engine short film. It owns a disposable set and never writes a play slot.
const scenes17=[
 [1,'Я только одну тарелку поставлю.'],
 [5,'У миксера нашлась третья скорость.'],
 [4,'Ванна вышла из берегов. Флот готов.'],
 [3,'Кто оставил фен включённым?'],
 [0,'Мам, а шампунь точно был полный?']
];
scenes17.push(
 [3,'Я проверял, сколько выдержит нижняя кружка.'],
 [0,'Кажется, я нащупал кнопку «ещё пены».'],
 [2,'Домашнее задание заняло весь класс.'],
 [5,'У капитана осталось три секунды.'],
 [4,'Душ прошёл курс фигурного катания.'],
 [1,'Рецепт требовал щепотку блёсток.'],
 [3,'Желе попросило пощады.'],
 [2,'Эксперимент с гравитацией вышел из-под контроля.'],
 [0,'Кувшины договорились встретиться посередине.'],
 [1,'Кто положил лёд в сироп?'],
 [4,'Я думал, бомбочки продают по одной.'],
 [5,'Стирка на тысяче оборотов.'],
 [3,'Завод джусболов смену не закончил.'],
 [2,'Кто разморозит кабинет к первому уроку?'],
 [1,'Посудомойка у нас теперь ручная.'],
 [0,'Жемчуг вернём. Как только найдём.'],
 [4,'Волна пошла в обход маяка.'],
 [2,'В журнале я написал «две капли».'],
 [3,'Шампунь сыграл в домино.'],
 [5,'Душ работает. Пол тоже чистый.'],
 [0,'Мам, а холодильник всегда здесь стоял?']
);
// Titles and search terms follow the stable scene indices used in saved cuts.
const shotData=[
 ['Башня из тарелок','посуда стопка'],
 ['Миксер в унитазе','жёлтая вода брызги'],
 ['Адмирал пены','корабли флот бомбочки'],
 ['Фен забыт','вентилятор блёстки'],
 ['Тот самый шампунь','дорогой серебро венчик'],
 ['Кружка на дне','башня посуда чашка'],
 ['Пенная лавина','пена миксер'],
 ['Урок алхимии','эликсиры венчик магия'],
 ['Капитан смывается','смыв корабль унитаз'],
 ['Танцующий душ','лейка кораблик'],
 ['Щепотка блёсток','ложка звёзды'],
 ['Допрос желе','пресс хрупкое'],
 ['Сбой гравитации','невесомость эликсир'],
 ['Встреча кувшинов','вода дуэль'],
 ['Сироп со льдом','лёд ложка'],
 ['Бомбочки оптом','бомбочка для ванны'],
 ['Стирка в унитазе','мыло венчик смыв'],
 ['Фабрика джусболов','пресс шары'],
 ['Класс во льдах','криопушка лёд заморозка'],
 ['Ручная посудомойка','тарелки ложка'],
 ['Жемчужный ливень','жемчуг чаша'],
 ['Встречная волна','фен корабль парус'],
 ['Две капли','пипетка пробирки радуга'],
 ['Домино из шампуней','флаконы'],
 ['Душ мимо цели','лейка унитаз бомбочка'],
 ['Холодильник приехал','лёд мама']
];
const premiereShots=[
 [1,'Летающие тарелки','посуда фрисби','Доставка ужина. Лови!'],
 [3,'Боулинг кувшином','кегли шампунь','Страйк! А где теперь ручка?'],
 [5,'Унитаз на взлёте','смыв фонтан жёлтая вода','Диспетчер, разрешите смыв.'],
 [0,'Шампунь в блендере','миксер флаконы','На этикетке написано «встряхнуть».'],
 [2,'Портал в контрольной','пробирки телепорт глюк','Я списывал у себя из будущего.'],
 [4,'Регата по воздуху','корабль парус прыжок','Кажется, мы перепрыгнули море.'],
 [3,'Желе против пресса','батут кубики','Теперь желе давит на пресс.'],
 [0,'Фен ураганной силы','буря мыло','Нашлась скорость после второй.'],
 [1,'Посудный торнадо','кружки тарелки вихрь','Всё ещё мою по часовой стрелке.'],
 [5,'Круговорот тапка','тапок мама унитаз','Мама, он сам туда прыгнул!'],
 [2,'Сломанная перемотка','глюк реверс лёд','Звонок зациклился. Урок тоже.'],
 [4,'Душ с отдачей','лейка бомбочка','Держите его за шланг!'],
 [3,'Холодильник-пинбол','холодильник кегли','Из кухни он выкатился сам.'],
 [1,'Катапульта из ложки','джусболы черпак','Открой рот. Лучше закрой окно.'],
 [0,'Побег флаконов','шампунь ракета','Обратный отсчёт никто не заказывал.'],
 [2,'Ошибка 404. Пол','глюк гравитация мыло','Верните пол до прихода учителя.'],
 [4,'Пираты на миксере','корабли шторм','Течение встречное. И вертикальное.'],
 [5,'Баскетбол в унитазе','мяч джусбол смыв','Три очка и минус один мяч.'],
 [3,'Сбой копирования','ложка кружки клоны глюк','Я нажал «вставить» один раз.'],
 [0,'Мыльный пинг-понг','мыло ракетка','Стена пока выигрывает.'],
 [1,'Кувшинный залп','кувшины вода','Наполнять стакан было необязательно.'],
 [4,'Стиральная машина','вихрь пена лодка','У ванны включился отжим.'],
 [2,'Радужный перегруз','радуга пробирки глюк','А теперь контрольный выброс цвета.'],
 [3,'Всё и сразу','холодильник фен тарелки финал','Мам, я почти убрался.']
];
for(let [room,title,terms,line] of premiereShots){shotData.push([title,terms]);scenes17.push([room,line])}
const cutKey='sc-film-cuts-18',allShots=shotData.map((_,i)=>i);
let cut=[],pendingCut=[],undoPlan=null,useCut=false;
try{const a=JSON.parse(localStorage.getItem(cutKey));if(Array.isArray(a))cut=a.filter(i=>allShots.includes(i)).slice(0,100)}catch{}
const shotTime=n=>Math.floor(n*7/60)+':'+String(n*7%60).padStart(2,'0');
const normalizeShot=s=>s.toLowerCase().replaceAll('ё','е').replace(/[^а-яa-z0-9]+/g,' ').trim();
const searchTerms=shotData.map(([title,terms],i)=>normalizeShot([i+1,title,terms,scenes17[i][1],siteNames[scenes17[i][0]],i>=26?'новые новинки':''].join(' ')));
function filterShots(){
 let q=normalizeShot($('shotSearch').value).split(' '),room=$('shotRoom').value;
 return allShots.filter(i=>(room===''||room==='fresh'&&i>=26||+room===scenes17[i][0])&&q.every(t=>searchTerms[i].includes(t)))
}
function renderCut(){
 const result=filterShots(),list=$('catalogShots'),plan=$('planShots'),scroll=list.scrollTop,top=plan.scrollTop;
 $('planTitle').textContent='Мой фильм · '+pendingCut.length;
 $('cutTime').textContent='Длительность  '+shotTime(pendingCut.length)+(pendingCut.length===100?'  ·  Лимит 100 сцен':'');
 $('acceptCut').disabled=$('emptyPlan').disabled=!pendingCut.length;
 $('undoCut').hidden=!undoPlan;
 $('foundShots').textContent='Найдено · '+result.length;
 $('addMatches').disabled=pendingCut.length>=100||result.every(i=>pendingCut.includes(i));
 list.replaceChildren();plan.replaceChildren();
 function row(i,parent,button){
  let r=document.createElement(button?'button':'div');r.className='shotInfo';parent.append(r);
  r.innerHTML='<i>'+String(i+1).padStart(2,'0')+'</i><span>'+shotData[i][0]+'<small>'+siteNames[scenes17[i][0]]+'</small></span>';
  return r
 }
 for(let i of result){
  const r=row(i,list,true),count=pendingCut.filter(x=>x===i).length;
  r.disabled=pendingCut.length===100;
  if(count){r.classList.add('selected');r.insertAdjacentHTML('beforeend','<b>×'+count+'</b>')}
  else if(i>=26)r.insertAdjacentHTML('beforeend','<strong>НОВОЕ</strong>');
  r.insertAdjacentHTML('beforeend',svg(symbols.play));r.setAttribute('aria-label','Добавить '+shotData[i][0]);r.title=scenes17[i][1];
  r.onclick=()=>{pendingCut.push(i);renderCut();plan.scrollTop=plan.scrollHeight}
 }
 pendingCut.forEach((i,n)=>{
  const r=row(i,plan,false);r.firstChild.textContent=String(n+1).padStart(2,'0');
  for(let [d,icon,word] of [[-1,'M6 15L12 9L18 15','Выше'],[1,'M6 9L12 15L18 9','Ниже'],[0,'M6 6L18 18M6 18L18 6','Удалить']]){
   const b=document.createElement('button');b.innerHTML=svg(icon);b.setAttribute('aria-label',word+' · '+shotData[i][0]);r.append(b);
   b.disabled=n+d<0||n+d>=pendingCut.length;
   b.onclick=()=>{
    if(!d)pendingCut.splice(n,1);
    else [pendingCut[n],pendingCut[n+d]]=[pendingCut[n+d],pendingCut[n]];
    renderCut();if(d)plan.children[n+d].scrollIntoView({block:'nearest'})
   }
  }
 });
 if(!pendingCut.length)plan.innerHTML='<p>Коснись сцены в каталоге.<br>Повторное касание добавит её ещё раз.</p>';
 if(!result.length)list.innerHTML='<p>Попробуй другое слово или локацию.</p>';
 list.scrollTop=scroll;plan.scrollTop=top
}
$('shotRoom').add(new Option('Новинки · 24','fresh'));
siteNames.slice(0,6).forEach((name,i)=>$('shotRoom').add(new Option(name,i)));
$('shotSearch').oninput=$('shotRoom').onchange=()=>{renderCut();$('catalogShots').scrollTop=0};
$('editFilm').onclick=()=>{
 $('director').hidden=false;pendingCut=[...cut];undoPlan=null;$('shotSearch').value=$('shotRoom').value='';renderCut();
 $('catalogShots').scrollTop=$('planShots').scrollTop=0
};
$('leaveCut').innerHTML=svg('M6 6L18 18M6 18L18 6');
$('leaveCut').onclick=()=>$('director').hidden=true;
$('addMatches').onclick=()=>{pendingCut.push(...filterShots().filter(i=>!pendingCut.includes(i)).slice(0,100-pendingCut.length));renderCut()};
$('emptyPlan').onclick=()=>{undoPlan=pendingCut;pendingCut=[];renderCut()};
$('undoCut').onclick=()=>{pendingCut=undoPlan;undoPlan=null;renderCut()};
$('acceptCut').onclick=()=>{
 cut=[...pendingCut];useCut=!!cut.length;try{localStorage.setItem(cutKey,JSON.stringify(cut))}catch{}
 $('director').hidden=true;updateReel()
};

// Stage-only stunts. Every real rigid body still belongs to the current temporary room.
let flyingShoe;
const fx18=$('tearFX'),gentle18=matchMedia('(prefers-reduced-motion: reduce)');
function resetStunts(){
 if(flyingShoe)flyingShoe.visible=false;
 fx18.hidden=true
}
function stageStunts(m,k){
 m.finale=false;m.beat=0;m.strike=-1;m.fx=0;m.volley=0;
 if(k<26)return;
 if([28,35,43].includes(k))filmPool(238,k===28?0xffbe24:0x26b9d1);
 if([31,37,42,47].includes(k))filmPool(423,0x1d94c1);
 if([29,42].includes(k))choose(3);
 if(k===27||k===38)for(let i=0;i<5;i++)placeLab(0,-2.62+1.31*i);
 if(k===29)filmPool(186,m.color,properties(1));
 if(k===30||k===48)for(let i=-3;i<=3;i++)placeLab(0,1.52*i);
 if(k===31||k===42||k===47)for(let i=-1;i<=1;i++)filmBoat(i*2.48,m.sign);
 if(k===32)choose(4);
 if(k===33||k===49){choose(DRYER,4.7);hand.airSpeed=2}
 if(k===34)for(let i=0;i<9;i++)placeDish(i%3?3:1,5.7*cos(i*2.4));
 if(k===35){
  if(!flyingShoe){
   flyingShoe=summerSlide22(scene)
  }
  flyingShoe.visible=true;flyingShoe.position.set(0,5,0)
 }
 if(k===37)switchShower();
 if(k===38||k===49)makeFridge();
 if(k===39)choose(2);
 if(k===44)placeDish(3,0);
 if(k===45)choose(1);
 if(k===48)choose(6)
}
function stuntFrame(m,k,t){
 const beat=Math.floor(t*3.2),wave=sin(t*3.12)*m.sign,side=(beat%2?1:-1)*m.sign,change=beat!==m.beat;
 m.beat=beat;
 function kick(){
  m.strike=t;m.fx=gentle18.matches?0:.118;
  if(clock>(m.lastThud||0)){tone(95,.085,53,.037);m.lastThud=clock+.35}
 }
 function burst(gap,fn){
  if(t<m.next)return;
  m.next=t+gap;let i=m.volley++;fn(i,(i%2?1:-1)*m.sign)
 }
 function fling(o,y,vx,vy,spin,z=0){
  if(!o)return;
  let dy=y-o.y,dz=z-o.z;
  if(o.id!==undefined){
   for(let p of beads)if(p.jar===o){p.y+=dy;p.z+=dz}
   o.prevPose=null
  }
  o.y=y;o.z=z;o.guideUntil=0;
  let b=(bodies.get(o)||attach(o)).b;b.wakeUp();b.position.set(o.x,y,z);b.velocity.set(vx,vy,0);b.angularVelocity.set(0,0,spin);b.aabbNeedsUpdate=true
 }
 function ballShot(id,x,y,dx,dy){
  let p=particle(id,x,y,rand()*.28,colors[id]);p.u=dx;p.v=dy;p.w=0;
  if(id===18)p.cold=1;
  if(id===27)p.juice=.08;
  parts.push(p);return p
 }
 function mist(x,y,dx,dy,n,color,goo=false){
  if(beads.length>975)return;
  for(let i=0;i<n;i++)addBead(x+rand()*.18,y+.12*rand(),.35*rand(),color,properties(goo?1:0),unit,null,dx+(rand()-.5)*4,dy+rand()*2,rand()*3-1.5);
  flowSound()
 }
 function sweep(x,y,angle){hand.tx=x;hand.ty=y;hand.ta=angle;hand.tz=.16;hand.guideUntil=clock+.42}
 function shake(v=9){
  for(let [o,{b}] of bodies)if(o!==hand){b.wakeUp();b.velocity.set(side*(rand()-.5)*20,v*rand()+2,0);b.angularVelocity.z=side*10}
  kick()
 }
 if(k===26)burst(.255,(i,s)=>{
  if(jars.length<15)fling(placeDish(i%5===4?0:1,-s*7),3.7+rand()*1.4,19*s,2.5+rand()*2,10*s,i%3*.38);
  if(i%3===0)kick()
 });
 if(k===27)burst(.82,(i,s)=>{
  fling(useVessel(1,-s*6.4),3.42,s*18,1.18,7*s);if(i%2&&jars.length<12)placeLab(1,s*3.2);kick()
 });
 if(k===28){
  if(t>1.1&&!m.done){flush();m.done=true}
  burst(.16,i=>{mist(.61*sin(i),1.75,4*sin(i*1.6),10,16,0xffcb29);if(i%5===0){kick();ballShot(5,0,2,side*3,11)}})
 }
 if(k===29){
  sweep(1.65*side,1.1+Math.abs(sin(t*6)),1.28*side);
  burst(.85,(i,s)=>{let j=useVessel(i%2?13:14,-s*6);j.closed=false;fling(j,4.84,14*s,1.3,9*s);kick()})
 }
 if(k===30){
  for(let [i,j] of jars.entries()){
   j.guideUntil=clock+.37;j.tx=5.32*sin(i*2.87+t*2.13);j.ty=3.62+1.61*cos(i*2.35+t*2.13);j.ta=t*2.67+i
  }
  if(change&&beat%3===0){mist(-4*side,4.31,9*side,3,18,m.color);kick()}
 }
 if(k===31||k===42||k===47){
  if(k===42)sweep(2.36*sin(t*9),1.26,side*1.07);
  if(k===47)for(let p of beads)if(!p.jar&&p.basin){p.u+=.135*p.z;p.w-=.09*p.x}
  burst(k===47?.19:.69,(i,s)=>{
   if(!parts.some(p=>hull(p)&&!p.gone))filmBoat(0);
   for(let p of parts)if(hull(p)){
    let b=bodies.get(p)?.b;if(!b)continue;b.wakeUp();
    b.velocity.set(-p.x*2.02+s*4,k===31?10.7:k===42?6.6:2,0);b.angularVelocity.z=s*9
   }
   if(k===47)froth(3*cos(i),lip,0,new T.Color(0xe4fdff),18);
   if(k!==31)mist(s*3,1.5,-s*6,7,13,0x35bbf1);if(k!==47||i%4===0)kick()
  })
 }
 if(k===32){
  sweep(2.34*sin(t*3),3.58+1.32*wave,.37*wave);
  burst(.28,i=>{
   ballShot(i%2?12:13,-3.3+6.6*rand(),5.7,side*4,-4.8);
   for(let p of parts)if(jelly(p)&&!p.gone&&p.y<lip+.59&&Math.abs(p.x-hand.x)<1.17){crushGel(p,0,1,true);kick()}
   if(i%4===3)shake(8)
  })
 }
 if(k===33||k===49){
  sweep(wave*4.4,2.61+cos(t*3),wave*.53);hand.facing=Math.sign(wave)||1;
  burst(.23,(i,s)=>{
   for(let j=0;j<3&&parts.length<410;j++)ballShot([5,15,17,18][(i+j)%4],s*6,3.8+rand(),-s*(12+j*3),3+j);
   froth(3.2*s,3.6,0,new T.Color(m.color),11);
   if(i%4===0)kick()
  })
 }
 if(k===34||k===44){
  if(k===44)burst(.33,(i,s)=>{if(jars.length<16)fling(placeDish(3,s*1.2),4.32,-s*9,4.2,s*10);if(i%4===0)kick()});
  jars.forEach((j,i)=>{
   let a=t*(k===34?4.7:2.7)+i*2.39;
   j.guideUntil=clock+.32;j.tx=k===34?cos(a)*5.5:((i%7)-3)*1.76*wave;
   j.ty=k===34?3.9+1.48*sin(a):3.22+1.41*(i%2);j.ta=a*2.9
  });
  if(k===34&&change&&beat%4===0)kick()
 }
 if(k===35){
  flyingShoe.position.set(2.44*sin(t*2.61),1.61+3.07*cos(t*2.07)**2,.43);
  flyingShoe.rotation.set(1.29+.48*sin(t*3),.62*cos(t*2.42),t*2.5);if(t>2&&!m.done){flush();m.done=true}
  burst(.78,i=>{kick();mist(0,2.24,side*5,7.36,26,0x28bff5)})
 }
 if(k===36||k===41){
  burst(.24,(i,s)=>ballShot(k===36?18:[5,15,17][i%3],s*4.6,k===36?5.4:3.26,-s*6,3));
  if(change&&beat%3===0){
   for(let p of parts){
    const b=bodies.get(p)?.b;if(!b)continue;b.wakeUp();b.velocity.set(-p.x*2+side*2,k===36?side*8.6:side*12,0);b.angularVelocity.z=9*side
   }kick()
  }
 }
 if(k===37){
  Object.assign(sprayPose,{x:3.7*wave,y:4.5+.54*sin(t*3),z:.4,yaw:-wave*1.08,depth:.11});setSprayer();
  burst(.34,(i,s)=>{ballShot(14,-s*5,4.1,s*13,1);if(i%2===0)kick()})
 }
 if(k===38||k===49){
  let a=t*(k===38?4.28:5.52);
  fridgeModel.position.set(4.79*sin(a),3.47+Math.abs(sin(a*2))*.73,-.68);
  fridgeModel.rotation.set(.16*sin(a),.3*cos(a),1.06*sin(a*1.69));fridgeModel.scale.setScalar(.78);
  if(change&&beat%3===1){
   if(jars.length<11)fling(placeDish(k===49?1:3,-side*5.87),4.4,side*13,1,7*side);
   shake(7)
  }
 }
 if(k===39){
  sweep(-3.85+1.26*sin(t*11),2.79+.95*cos(t*11),side*1.37);
  burst(.125,i=>{ballShot(27,hand.x,hand.y+1,8+rand()*7,4.59);if(i%5===0)kick()})
 }
 if(k===40)burst(.7,(i,s)=>{
  let j=useVessel([0,5,6,14][i%4],s*(2.61+rand()*3));j.closed=false;
  fling(j,2.56,-s*4,11.3,s*10);mist(j.x,2.8,-s*4,8.7,14,j.col,true);kick()
 });
 if(k===43){
  burst(.23,(i,s)=>{ballShot(i%3?27:6,6.6*s,5.2,-s*10.36,.78);if(i%4===0)kick()});
  if(t>3.18&&!m.done){flush();m.done=true}
 }
 if(k===45){
  sweep(wave*5.05,3.28+sin(t*3),wave*1.51);
  burst(.58,(i,s)=>{
   ballShot(5,-s*5.61,4.5,s*17.81,3.46);
   for(let [p,{b}] of bodies)if(isSoap(p.k)){b.wakeUp();b.velocity.set(-Math.sign(p.x||1)*17,3.12,0);b.angularVelocity.z=s*10}
   kick()
  })
 }
 if(k===46)burst(.92,(i,s)=>{
  let j=useVessel(1,-s*6.2);j.col.set(i%2?m.color:0x4abde3);fillJar(j,.54);
  fling(j,4.36,12.88*s,4.1,10*s);kick()
 });
 if(k===48){
  sweep(4.74*side,4.25,.84*side);
  burst(.095,(i,s)=>{
   let color=new T.Color().setHSL((i*.065)%1,.98,.55);
   mist(4*sin(i),3.69,7*s,4.2,12,color);if(i%6===0)shake(5)
  })
 }
 if(t>5.85&&!m.finale&&[26,27,29,32,33,36,39,41,43,45,46].includes(k)){m.finale=true;shake(9)}
}
function drawTear(){if(!fx18.hidden)fx18.hidden=true}

const trackChoice={file:null,useFile:false,length:8,volume:.75};
let moviePlayer=null,lastSequence='',filmBag=[],songTicket=0,audioPending=false;
const pickOne=a=>a[Math.floor(rand()*a.length)];
function shuffled(a){
 let q=[...a];for(let i=q.length-1;i>0;i--){let j=Math.floor(rand()*(i+1));[q[j],q[i]]=[q[i],q[j]]}return q
}
function reelOrder(count){
 // Draw the supporting acts without replacement across screenings.
 const pool=scenes17.map((_,i)=>i).filter(i=>i>1);
 let ids=[0,1];
 while(ids.length<count){
  if(!filmBag.length)filmBag=shuffled(pool);
  let i=filmBag.findIndex(n=>!ids.includes(n));
  if(i<0){filmBag=shuffled(pool);continue}
  ids.push(...filmBag.splice(i,1))
 }
 for(let attempt=0;attempt<80;attempt++){
  let rest=shuffled(ids),list=[];
  while(rest.length){
   const i=rest.findIndex(q=>!list.length||scenes17[q][0]!==scenes17[list[list.length-1]][0]);
   if(i<0)break;
   list.push(...rest.splice(i,1))
  }
  if(list.length===count&&list.join()!==lastSequence){lastSequence=list.join();return list}
 }
 return shuffled(ids)
}
function updateReel(){
 videoKit?.sync();
 const q=trackChoice,n=q.length;
 $('reelMeta').textContent='Новый сюжет каждый раз   ·   '+n+' из '+scenes17.length+' сцен   ·   '+Math.floor(n*7/60)+':'+String(n*7%60).padStart(2,'0');
 for(let b of $('filmLength').children)b.classList.toggle('on',!useCut&&b.value==n);
 $('editFilm').classList.toggle('on',useCut);
 $('editFilm').innerHTML=svg('M3 5H21V19H3ZM3 10H21M6 5L10 10M13 5L17 10')+(cut.length?'Мой фильм · '+cut.length+' / '+shotTime(cut.length):'Свой фильм · выбрать сцены')+svg('M9 5L16 12L9 19');
 if(useCut)$('reelMeta').textContent='Мой порядок   ·   '+shotTime(cut.length)+'   ·   '+cut.length+' / 100';
 $('builtin').classList.toggle('on',!q.useFile);$('chooseSong').classList.toggle('on',q.useFile);
 $('songLabel').textContent=(!config.sound||!config.gain?'В настройках звук выключен. ':'')+(q.useFile?q.file.name+' · повтор':'Тревожные струны и сердцебиение');
 $('chooseSong').innerHTML=svg('M9 18V5L20 3V16M9 8L20 6M9 18a3 3 0 1 1-3-3H9M20 16a3 3 0 1 1-3-3H20')+(q.useFile?'Сменить файл':'Свой файл')
}
$('closeReel').innerHTML=svg('M6 6L18 18M6 18L18 6');
$('closeReel').onclick=()=>$('premiere').hidden=true;
[...$('filmLength').children].forEach((b,i)=>{
 b.value=[5,8,12,scenes17.length][i];b.onclick=()=>{useCut=false;trackChoice.length=+b.value;updateReel()}
});
$('builtin').onclick=()=>{songTicket++;audioPending=false;trackChoice.useFile=false;trackChoice.file=null;$('premiereGo').disabled=false;updateReel()};
$('chooseSong').onclick=()=>$('movieSong').click();
$('mixScore').oninput=e=>trackChoice.volume=+e.target.value/100;
$('movieSong').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;e.target.value='';
 const id=++songTicket,probe=new Audio(),url=URL.createObjectURL(file);
 audioPending=true;videoKit?.sync();$('premiereGo').disabled=true;$('songLabel').textContent='Проверяю запись…';
 let timeout;
 try{
  await new Promise((ok,no)=>{timeout=setTimeout(no,8000);probe.onloadedmetadata=ok;probe.onerror=no;probe.preload='metadata';probe.src=url});
  if(id!==songTicket)return;
  trackChoice.file=file;trackChoice.useFile=true;updateReel()
 }catch{
  if(id===songTicket){trackChoice.useFile=false;trackChoice.file=null;updateReel();$('songLabel').textContent='Не удалось открыть. Попробуй MP3 или WAV. Пока играет встроенная музыка.'}
 }finally{
  clearTimeout(timeout);probe.onloadedmetadata=probe.onerror=null;probe.removeAttribute('src');probe.load();URL.revokeObjectURL(url);
  if(id===songTicket){audioPending=false;$('premiereGo').disabled=false;videoKit?.sync()}
 }
};
function releaseMusic(){
 videoKit?.releaseAudio();
 if(!moviePlayer)return;
 let a=moviePlayer;moviePlayer=null;a.onerror=null;a.pause();let u=a.src;a.removeAttribute('src');a.load();URL.revokeObjectURL(u)
}
function startMusic(){
 if(!config.sound||!config.gain||!trackChoice.volume)return;
 if(!trackChoice.useFile){score17();return}
 const a=moviePlayer=new Audio(URL.createObjectURL(trackChoice.file));
 a.loop=true;if(!videoKit?.music(a))a.volume=trackChoice.volume*config.gain*.01;
 a.onerror=()=>{
  if(a!==moviePlayer||!film)return;
  releaseMusic();score17();$('movieError').hidden=false;$('movieError').textContent='Не удалось воспроизвести файл. Включена встроенная музыка.'
 };
 a.play().catch(()=>a.onerror?.())
}
function pauseScore(){
 videoKit?.visibility();
 if(movieScore)movieScore.gain.gain.value=document.hidden||windowInactive&&!videoKit?.active()?0:trackChoice.volume;
 const a=moviePlayer;if(!a)return;
 if(document.hidden||windowInactive&&!videoKit?.active())a.pause();else a.play().catch(()=>a.onerror?.())
}
window.addEventListener('blur',pauseScore);window.addEventListener('focus',pauseScore);
function newReel(){
 film={custom,order:useCut&&cut.length?[...cut]:reelOrder(trackChoice.length)};custom=false;real=null;houseMode();
 $('premiere').hidden=true;rooms={};savedShelf=[];enter();ui.classList.add('cinema');screen17.hidden=false;
 startMusic();movieCut(0);houseTime=performance.now()
}
$('nextShot').onclick=()=>{if(film){movieCut(film.n+1);houseTime=performance.now()}};
$('premiereGo').innerHTML=svg(symbols.resume)+'Смотреть';
$('premiereGo').onclick=newReel;
function filmPool(n,color,props=properties(0)){
 for(let i=0;i<n;i++){
  const a=i*2.4,r=Math.sqrt((i%73)/73)*1.46;
  addBead(cos(a)*r*(locationId===4?2.45:1),base+.27+.235*Math.floor(i/73),r*sin(a),color,props)
 }
 measure()
}
function filmBoat(x,dir=1){
 let p=placeKit(pickOne([32,33]),x,0,true);p.modules=[34,37,36];p.powered=true;p.dir=dir;return p
}
function stageAct(m,k){
 m.sign=rand()>.5?1:-1;m.speed=.83+rand()*.36;m.take=Math.floor(rand()*3);
 m.color=pickOne([0xec4e7a,0x2497f7,0xf5ab33,0x794ddb,0x1edbab]);
 m.extra=pickOne([9,10,11,6]);m.cam=rand()*.08;m.star=null;m.done=false;
 if(k===5)placeDish(1,0);
 if(k===6){filmPool(265,m.color,properties(1));choose(3);tapOn=true}
 if(k===7){choose(1);filmPool(144,m.color);for(let i of [-1,1])useVessel(pickOne([17,19,23,26,30]),i*3.1)}
 if(k===8){filmPool(260,0x49a2ce);filmBoat(0)}
 if(k===9||k===24){switchShower();if(k===9)filmBoat(0);else placeDish(3,-4)}
 if(k===10){filmPool(264,0x4abde3);choose(2)}
 if(k===11){choose(4);for(let i=-1;i<=1;i++)spawn(i?13:12,i*1.22)}
 if(k===12){filmPool(184,m.color,{...properties(1),spell:'915'});useVessel(24,-3.6)}
 if(k===13)for(let i of [-1,1]){let j=useVessel(1,i*4.3);j.col.set(i===1?m.color:0x56b5fb);fillJar(j,.84)}
 if(k===14){filmPool(289,0xc96a21,properties(8));choose(2)}
 if(k===15){filmPool(530,0x26b4c6);tapOn=true}
 if(k===16){filmPool(202,m.color,properties(1));choose(1)}
 if(k===17)choose(4);
 if(k===18){filmPool(341,0x3c97bd);choose(11)}
 if(k===19){tapOn=true;choose(2)}
 if(k===20){tapOn=true;filmPool(138,0x31a6ec);placeDish(0,-4.7)}
 if(k===21){filmPool(665,0x2188bc);choose(DRYER,5.55);hand.airSpeed=2;filmBoat(-2);filmBoat(.87,-1)}
 if(k===22){for(let i=-2;i<=2;i++)placeLab(0,1.63*i);choose(6)}
 if(k===23)for(let i=0;i<10;i++)useVessel(pickOne([0,5,6,13,14,15]),(i-4.5)*1.31);
 if(k===25){makeFridge();fridgeModel.position.y=12;tapOn=true}
}
function actFrame(m,k,t){
 const u=t*m.speed,h=m.sign;
 function every(delay,max,action){
  if(m.count<max&&t>=m.next){m.next=t+delay;action(m.count++)}
 }
 function fall(i,x,y=6,z=0){
  const before=parts.length;spawn(i,x,z);
  for(let n=before;n<parts.length;n++){let p=parts[n];p.y=y+rand()*.26;p.u=sin(u*3)*.65;p.v=-1.5}
 }
 function jet(x,y,color,v,n,props=properties(0)){
  for(let i=0;i<n;i++)addBead(x+rand()*.07,y,(rand()-.5)*.11,color,props,unit,null,v,-3.1,rand()-.5);
  flowSound()
 }
 function pour(j,x,a){
  j.ty=4.83;j.tx=x;j.ta=a;j.guideUntil=clock+.3;j.closed=t<1.38
 }
 if(k===5)every(.39,16,i=>{let j=placeDish(i%4===2?0:3,.31*sin(i)*h);j.y=j.ty=5.81;j.a=j.ta=.19*cos(i);contactSound(j,4,false,true)});
 if(k===6)every(.15,44,i=>{
  froth(sin(u*5)*1.65,level+t*.48,0,new T.Color(m.color),11);
  const p=particle(7,cos(i)*1.47,level+.42,0,m.color);p.air=true;p.r=.22+.4*rand();p.expire=clock+4;parts.push(p)
 });
 if(k===7||k===13)jars.forEach((j,i)=>pour(j,(i?1:-1)*(3.95-2.33*clamp(t/2,0,1)),(i?1:-1)*clamp(t/2,0,1)*(2.55+.45*sin(u*3))));
 if(k===8||k===16){
  if(t>2.65&&!m.done){flush();m.done=true}
  every(.29,17,i=>fall(k===8?11:[15,5,17][i%3],sin(u*3)*1.5,4.32))
 }
 if(k===9||k===24){
  Object.assign(sprayPose,{x:2.5*sin(2*u),y:4.48+.38*cos(3*u),z:.4,yaw:h*.89*cos(4*u),depth:.09*sin(u)});setSprayer();
  every(.52,13,i=>fall(k===9?m.extra:14,k===9?3*sin(i):sin(i),4))
 }
 if(k===10)every(.18,31,i=>fall(i%4===1?10:11,h*1.75*sin(u*2.1)));
 if(k===11||k===17){
  hand.tx=k===11?1.18*sin(u*3):0;hand.ty=lip+.14+Math.abs(sin(4*u))*2.35;hand.ta=.06*sin(2*u);
  every(k===11?.69:.29,22,i=>fall(k===11?(i%2?12:13):27,k===11?hand.tx:sin(i*.7)*.65,4.22));
  if(hand.ty<lip+.84)for(let p of parts)if((jelly(p)||p.k===27)&&Math.abs(p.x-hand.tx)<1&&p.y<lip+1.39&&!p.gone)crushGel(p,0,1,k===17||t>5)
 }
 if(k===12)every(.13,52,i=>jet(sin(u*2),3.21,m.color,cos(u)*3,5,{...properties(1),spell:'915'}));
 if(k===14||k===18)every(.24,26,i=>fall(18,1.63*sin(i*1.8),5.74));
 if(k===15)every(.38,15,i=>fall(14,3.98*sin(i*2.39)));
 if(k===19)every(.51,12,i=>{let j=placeDish(pickOne([1,0,3]),3.55*h*sin(2.4*i));j.y=j.ty=5;j.a=h*i*.52});
 if(k===20)every(.135,50,i=>fall(9,-2.36+2.6*sin(u*2)));
 if(k===21){hand.ty=lip+.11;hand.ta=-.41;every(.47,12,i=>fall(14,3.98*cos(u)))}
 if(k===22){
  hand.tx=3.12*sin(2*u);hand.ty=3.5+.45*cos(u*3);
  every(.084,85,i=>jet(hand.x,hand.y,new T.Color().setHSL((t*.27)%1,.86,.54),sin(u),6))
 }
 if(k===23)jars.forEach((j,i)=>{
  let w=clamp((t-.53-(h>0?i:9-i)*.32)*1.22,0,1);
  j.ta=-h*w*1.79;j.ty=lip+j.h-.85*w;j.guideUntil=clock+.3;j.closed=w<.45
 });
 if(k===25){
  fridgeModel.position.y=3.19+Math.max(0,2.38-t)**2*2.4+.12*Math.abs(sin(u*7));
  fridgeModel.rotation.y=-.29+.34*sin(3*u);
  if(t>2.22)every(.32,15,i=>fall([18,27,5][i%3],(i%2?1:-1)*(2.37+rand()*2.9)))
 }
}

function score17(){
 if(!config.sound||!audioReady())return;
 const hz=22050,s=audioCtx.createBuffer(1,hz*28,hz),m=s.getChannelData(0);
 const theme=pickOne([[293.66,311.13,220,207.65,293.66,440,415.3,146.83],[146.83,220,233.08,311.13,440,415.3,220,293.66],[196,293.66,311.13,392,369.99,293.66,196,185]]);
 const beat=a=>a<0?0:Math.exp(-a*19)*sin(TAU*(69*a-18*a*a));
 // Bowed low strings, detuned glass and a double heartbeat in seven beats.
 for(let i=0;i<m.length;i++){
  const t=i/hz,x=t%1.75,y=t%.875,f=t<14?theme[Math.floor(t/1.75)]:theme[15-Math.floor(t/1.75)]*.75;
  m[i]=(.046*sin(TAU*73*t+.53*sin(pi*t))+.04*sin(TAU*74*t)+.024*sin(TAU*110*t)+.018*sin(TAU*147*t))*(.67+.27*sin(TAU*t/7))+
   .091*(beat(y)+.65*beat(y-.207))+
   .032*(sin(TAU*f*x)+.38*sin(TAU*2.013*f*x)+.17*sin(TAU*4.28*f*x))*Math.min(1,x*42,(1.75-x)*24)*Math.exp(-x*3.1)
 }
 const src=audioCtx.createBufferSource(),gain=audioCtx.createGain();gain.gain.value=trackChoice.volume;src.buffer=s;src.loop=true;src.connect(gain);gain.connect(soundBus);src.start();movieScore={src,gain}
}
function endFilm(again=false){
 if(videoKit?.stop())again=true;
 resetStunts();
 releaseMusic();cam.zoom=1;cam.updateProjectionMatrix();
 if(movieScore){movieScore.src.stop();movieScore.gain.disconnect();movieScore=null}
 screen17.hidden=true;custom=film?.custom??false;leaveHouse();if(again===true)$('movie').click()
}
function movieCut(n){
 resetStunts();
 if(fridgeModel){fridgeModel.visible=false;fridgeModel.rotation.set(0,0,0);fridgeModel.scale.setScalar(1)}
 if(n>=film.order.length){endFilm(true);return}
 let k=film.order[n];film.act=k;
 $('nextShot').textContent=n+1===film.order.length?'В кинозал':'Дальше';$('movieError').hidden=true;
 film.n=n;film.t=film.next=film.count=0;topView=false;openRoom(scenes17[k][0]);stageAct(film,k);stageStunts(film,k);
 screen17.querySelector('header').textContent=String(n+1).padStart(2,'0')+' / '+film.order.length+'   ·   '+shotData[k][0].toUpperCase();
 const alternate={
  0:['Нижняя тарелка пока держится.','Идеально ровно. Если не дышать.'],
  1:['Я добавил каплю пены. Одну.','Капитан, это не тот водоём!'],
  2:['Каждому кораблю по бомбочке!','Море вышло в коридор.'],
  3:['Метель в мастерской. Видимость нулевая.','Блёстки сами залетели в фен.'],
  4:['Хорошая новость. Мыло больше не нужно.','На этикетке написано «нанести дважды».']
 };
 screen17.querySelector('h2').textContent=alternate[k]?.[film.take-1]||scenes17[k][1];
 screen17.classList.remove('cut');void screen17.offsetWidth;screen17.classList.add('cut');
 if(k===1||k===2){
  const count=k===1?408:600;
  for(let i=0;i<count;i++){
   let a=i*2.4,r=Math.sqrt((i%73)/73)*1.46;
   addBead(cos(a)*r*(k===1?1:2.4),base+.27+.235*Math.floor(i/73),r*sin(a),k===1?0xffbe15:0x24b6ce,properties(0))
  }
  measure();
  if(k===1){
   if(film.take===1)for(let p of beads)p.props.froth=1;
   if(film.take===2)filmBoat(1.13);
   choose(3,0)
  }
  else for(let i=-1;i<2;i++){let p=placeKit(32,i*2.38,0,true);p.modules=[34,37];p.powered=true;p.dir=-1}
 }
 if(k===3){choose(DRYER,5.25);hand.airSpeed=2;for(let i=0;i<4;i++)froth(.3+i*.63,lip+.45,0,new T.Color(0xdbfffe),28)}
 if(k===4){film.star=useVessel(silverID,-3.9);choose(1,0);tapOn=true}
 focusOn(null);wake(8)
}
function movieFrame(dt){
 const m=film;
 if((m.t+=dt)>=7){movieCut(m.n+1);return}
 let t=m.t,k=m.act;
 if(cam.zoom!==1){cam.zoom=1;cam.updateProjectionMatrix()}
 screen17.querySelector('i').style.width=((m.n+t/7)*100/m.order.length)+'%';
 if(k===0){
  if(t>m.next&&m.count<18){
   let i=m.count++,j=placeDish(i%6===5&&m.sign===1?0:1,i%2?4.7:-4.7,0);j.y=j.ty=5.56;j.ta=0;
   m.next+=.29;tone(720+14*i,.21,718+14*i,.026)
  }
  jars.forEach((j,i)=>{
   j.guideUntil=clock+.2;j.ty=lip+.35+.436*Math.floor(i/2);
   j.tx=(i%2?1:-1)*4.7+sin(t*3+i*.19)*i*.023;j.ta=.026*sin(t*3+i*.19);
   if(t>5.4){
    let u=t-5.4;
    if(m.take===1){j.tx+=u*1.65*sin(i*.88)*i*.097;j.ta+=u*i*.093}
    else if(m.take===2){j.tx*=1-u*.58;j.ty+=1.17*sin(u*4+i*.83);j.ta=u*2.7*m.sign}
    else{j.tx*=Math.max(0,1-u*i*.062);j.ta*=18}
   }
  })
 }
 if(hand.enabled){
  hand.guideUntil=clock+.34;hand.ta=k===3?-.24:.43*cos(3*t*m.speed);hand.tx=k===3?5.3:sin(4*t*m.speed)*.81*m.sign;hand.ty=k===3?lip+.01:1.04+.36*cos(3*t);hand.tz=.3*sin(t*2)
 }
 if(k===1&&t>m.next&&t>1){
  m.next=t+.065;
  for(let i=0;i<6;i++){
   let a=m.sign*t*7*m.speed+i*.26;addBead(.95*cos(a),lip-.23,.95*sin(a),0xffbd16,properties(0),unit,null,6.6*cos(a),4.8+rand()*2.9,6.6*sin(a))
  }
  flowSound()
 }
 if(k===2&&t>m.next){m.next=t+.35;spawn(14,3.8*sin(t*5));froth(3.2*cos(t*4),lip-.16,0,new T.Color(0xffdbec),18)}
 if(k>=26)stuntFrame(m,k,t);else if(k>=5)actFrame(m,k,t);
 if(k===3&&t>m.next){m.next=t+.34;spawn(m.take===1?10:11,2.4);froth(2,lip+.34,0,new T.Color(0xfdfafa),15)}
 if(k===4){
  const j=m.star;j.guideUntil=clock+.3;j.tx=-3.9+Math.min(1,t/2)*2.8;j.ty=4.17;j.ta=-Math.min(1,t/2.5)*2.87;j.closed=t<1.38;
  if(t>3.1&&t>m.next){m.next=t+.115;froth(sin(5*t)*1.23,lip+.5*(t-3),0,new T.Color(0xffffff),15)}
 }
}
$('movie').innerHTML=svg('M3 5H21V19H3ZM7 5V19M17 5V19M3 10H7M3 14H7M17 10H21M17 14H21')+'Хоррор-фильм для мамы';
$('movie').onclick=()=>{updateReel();$('premiere').hidden=false};
$('endFilm').onclick=endFilm;
homeLabel();


applySite(0);resetTransfer();updateCount();

const sections21=['general21','options','perf21','audio21'];
for(let [id,list] of [['general21',['realistic','chaos','recordBeta']],['perf21',['adapt']],['audio21',['sound','gain']]]){
 for(let key of list)$(id).append($(key).closest('label'))
}
$('perf21').insertBefore($('adapt').closest('label'),$('eco21'));
function prefView(i){
 sections21.forEach((id,n)=>{$(id).hidden=i!==n;$('prefTabs').children[n].classList.toggle('on',n===i)});
 $('levels').hidden=i!==1;$('musicPanel').hidden=i!==3
}
Array.from($('prefTabs').children).forEach((b,i)=>b.onclick=()=>prefView(i));
prefView(0);
const perfKeys=['compact','budget','sparks','frameStats'];
function perfUI(){
 for(let k of perfKeys)$(k).checked=draft[k];
 $('lang21').value=draft.lang;$('theme21').value=draft.theme;$('surfaceScale').value=draft.surfaceScale;$('fine21').textContent=draft.surfaceScale+'%'
}
for(let k of perfKeys)$(k).oninput=e=>draft[k]=e.target.checked;
$('surfaceScale').oninput=e=>{draft.surfaceScale=+e.target.value;perfUI()};
$('lang21').onchange=e=>draft.lang=e.target.value;
$('theme21').onchange=e=>{draft.theme=e.target.value;document.body.dataset.theme=draft.theme};
function speed21(eco){
 Object.assign(draft,{surfaceScale:eco?60:100,compact:eco,budget:eco,sparks:!eco,adapt:true,scale:eco?65:85,refraction:false,detail:true,rate:eco?30:60,level:eco?3:1});paintOptions()
}
$('eco21').onclick=()=>speed21(true);$('restore21').onclick=()=>speed21(false);
let nextStats=0,startFrames=0;
function hud21(now){
 const f=$('fps21');f.hidden=!playing||film||!config.frameStats;if(f.hidden||now<nextStats)return;
 const ms=Math.max(1,now-(nextStats-1000));nextStats=now+1000;
 f.textContent=(awake>0?Math.round((frames-startFrames)*1000/ms)+' FPS':'— FPS')+' · '+(beads.length+parts.length)+' '+tr21('частиц');startFrames=frames
}
$('turn21').innerHTML=svg('M12 2V22M2 12H22M8 6L12 2L16 6M8 18L12 22L16 18M6 8L2 12L6 16M18 8L22 12L18 16')+'Вращать';
$('collect21').innerHTML=svg('M3 9V3H9M15 3H21V9M3 15V21H9M15 21H21V15M8 12H16M12 8V16')+'Собрать';
$('exit21').innerHTML=svg(symbols.close);
for(let [id,text] of [['wand','Изменить'],['erase','Стереть предмет'],['wipe','Убрать лужи'],['reset','Сброс']]){
 $(id).append(document.createTextNode(text));$(id).title=text;$(id).setAttribute('aria-label',text)
}
$('wipe').innerHTML=svg('M12 3Q6 10 6 13a6 6 0 0 0 12 0Q18 10 12 3M3 21H21M3 3L21 21')+'Убрать лужи';
document.body.dataset.theme=config.theme;
const words21=new Map();
function pair21(ru,en,es){
 const a=en.split('|'),b=es.split('|');
 if(ru.length!==a.length||ru.length!==b.length)throw Error('Dictionary '+ru[0]+': '+[ru.length,a.length,b.length]);
 ru.forEach((s,i)=>words21.set(s,[a[i],b[i]]))
}
pair21(types,'Water|Shampoo|Salt|Crystals|Shavings|Soap|Balls|Foam|Syrup|Pearls|Stars|Glitter|Jelly|Fragile jelly|Bath bomb|Oval|Glycerin|Disc|Ice|Oil|Glycerin gel|Dye|Soapy water|Aloe gel|Pigment|Thickener|Foam powder|Juice ball|Super slime|Soap powder|Frost salt|Spark dust|Hull|Catamaran|Sail|Cabin|Motor|Flag|Floats|Cargo|Anchor|Player|Sugar|Cinnamon|Cocoa|Starch|Coffee|Milk powder|Coconut|Mint|Turmeric|Berry dust|Matcha|Vanilla|Hibiscus|Orange peel|Oats|Banana|Chia|Mango|Lavender|Blueberry|Flour|Poppy seeds|Ginger|Lemon|Beetroot|Yogurt|Pistachio|Chocolate|Rice|Cherry petals|Glow gel|Comic|Hologram|Stained glass|Glow dust|Graphite|Nacre|Mosaic|Milk|Cream|Cherry juice|Lime soda|Cherry dust|Kefir|Caramel|Black tea','Agua|Champú|Sal|Cristales|Virutas|Jabón|Bolas|Espuma|Sirope|Perlas|Estrellas|Purpurina|Gelatina|Gelatina frágil|Bomba de baño|Óvalo|Glicerina|Disco|Hielo|Aceite|Gel de glicerina|Tinte|Agua jabonosa|Gel de aloe|Pigmento|Espesante|Polvo espumoso|Bola de zumo|Superbaba|Jabón en polvo|Sal helada|Chispas|Casco|Catamarán|Vela|Cabina|Motor|Bandera|Flotadores|Carga|Ancla|Reproductor|Azúcar|Canela|Cacao|Almidón|Café|Leche en polvo|Coco|Menta|Cúrcuma|Frutos rojos|Matcha|Vainilla|Hibisco|Ralladura|Avena|Plátano|Chía|Mango|Lavanda|Arándano|Harina|Amapola|Jengibre|Limón|Remolacha|Yogur|Pistacho|Chocolate|Arroz|Flor de cerezo|Gel luminoso|Cómic|Holograma|Vitral|Polvo de luz|Grafito|Nácar|Mosaico|Leche|Crema|Zumo de cereza|Lima|Polvo rosa|Kéfir|Caramelo|Té negro');
pair21(names,'Pestle|Whisk|Spoon|Mixer|Press|Grater|Pipette|Sponge|Knife|Brush|Torch|Cryo gun|Dryer|Sieve|Frother|Bubble wand|Thermometer|Airbrush|Magnet|Prism|Turbine|Jackhammer','Maja|Batidor|Cuchara|Batidora|Prensa|Rallador|Pipeta|Esponja|Cuchillo|Pincel|Soplete|Rayo frío|Secador|Tamiz|Espumador|Aro|Termómetro|Aerógrafo|Imán|Prisma|Turbina|Martillo');
pair21(vessels,'Shampoo|Pitcher|Syrup|Foamy|Pump|Thick|Silk|Magic|Magnet|Spring|Glue|Cloud|Drop|Cream gel|Bubble bath|Aloe gel|Oil|Prism|Mimic|Bubbles|Vine|Frost|Spark|Hurricane|Zero gravity|Chameleon|Mousse|Thermo|Blizzard|Float|Fireworks|Gummy|Tide|That fancy shampoo|Marshmallow|Comet|Watercolor|Satellite|Icicle|Carnival|Lagoon|Honey|Mousse|Bamboo|Opal|Neon|Beacon|Ink|Aurora|Zero gravity|Etching|North','Champú|Jarra|Sirope|Espumoso|Dosificador|Denso|Seda|Mágico|Imán|Resorte|Pegamento|Nube|Gota|Gel crema|Baño de espuma|Gel de aloe|Aceite|Prisma|Copia|Burbujas|Liana|Escarcha|Chispa|Huracán|Sin gravedad|Camaleón|Mousse|Térmico|Ventisca|Flotador|Fuegos|Gominola|Marea|Ese champú caro|Malvavisco|Cometa|Acuarela|Satélite|Carámbano|Carnaval|Laguna|Miel|Mousse|Bambú|Ópalo|Neón|Faro|Tinta|Aurora|Sin gravedad|Grabado|Norte');
pair21(wares.slice(0,13).map(o=>o.name).concat(labNames),'Bowl|Plate|Flask|Mug|Jar|Bottle|Cube|Small bowl|Carafe|Sundae cup|Pot|Shot glass|Terrarium|Test tube|Beaker|Compressor|Hoses|Player','Cuenco|Plato|Matraz|Taza|Tarro|Botella|Cubo|Tazón|Garrafa|Copa|Olla|Vasito|Terrario|Tubo de ensayo|Vaso medidor|Compresor|Mangueras|Reproductor');
pair21(siteNames,'Bathroom|Kitchen|Classroom|Workshop|Bathtub|Toilet|Orbital lab|Glacier','Cuarto de baño|Cocina|Aula|Taller|Bañera|Inodoro|Laboratorio orbital|Glaciar');
pair21(actions.concat(triggers),'Rainbow stripes|Color cycle|Absorb|Foam|Big bubbles|Stickiness|Cooling|Heating|Swirl|Float|Always|Outside|In water|On shake|When hot|When cold','Rayas arcoíris|Cambiar color|Absorber|Espuma|Burbujas grandes|Adherencia|Enfriar|Calentar|Remolino|Flotar|Siempre|Fuera|En agua|Al agitar|Con calor|Con frío');
pair21(guideSteps,'Drag a card to the table.|Hold a liquid for 2 seconds to pour.|Twist a vessel with two fingers.|Open the flask above to create a potion.','Arrastra una tarjeta a la mesa.|Mantén el líquido 2 segundos para verter.|Gira con dos dedos.|Abre el matraz de arriba para crear pociones.');
for(const row of `МАСТЕРСКАЯ АЛХИМИКА|ALCHEMY LAB|TALLER DE ALQUIMIA
ДОМА ОДИН|HOME ALONE|SOLO EN CASA
Сделано andnetru|Made by andnetru|Creado por andnetru
Новая игра|New game|Nueva partida
Реализм|Realistic|Realismo
Продолжить|Continue|Continuar
Как играть|How to play|Cómo jugar
Настройки|Settings|Ajustes
Хоррор-фильм для мамы|A horror film for Mom|Terror para mamá
Игра|Game|Juego
Графика|Graphics|Gráficos
Оптимизация|Performance|Rendimiento
Звук|Audio|Sonido
Язык|Language|Idioma
Тема|Theme|Tema
Сумерки|Dusk|Atardecer
Мандарин|Tangerine|Mandarina
Играть реалистично|Realistic mode|Modo realista
500 $ на покупки, уборка на время и шуточные скримеры со звуком. Отдельные сохранения.|$500 for supplies, timed cleanup and jump scares with sound. Separate saves.|500 $ para compras, limpieza contrarreloj y sustos con sonido. Partidas separadas.
Играть в хаос (бета)|Chaos mode (beta)|Modo caos (beta)
Запись фильма в MP4|Record MP4|Grabar en MP4
БЕТА|BETA|BETA
Картошка|Potato|Bajo
Обычный|Normal|Normal
Ультра|Ultra|Ultra
Свой|Custom|Personalizado
Разрешение|Resolution|Resolución
Метасферы капель|Droplet size|Tamaño de gotas
Кадров в секунду|Frame rate|FPS
Преломление воды и стекла|Refraction|Refracción
Поверхность жидкости|Fluid surfaces|Superficie líquida
Автонастройка FPS|Adaptive resolution|Resolución adaptable
Чёткость жидкости|Fluid resolution|Resolución de líquidos
Объединять спокойные капли раньше|Merge still drops earlier|Unir gotas en reposo antes
Меньше расчётов в сложных сценах|Simplify busy scenes|Simplificar escenas complejas
Мелкие брызги и свечение|Fine spray and glow|Salpicaduras y brillo
Счётчик FPS и частиц|FPS and particle count|FPS y partículas
Экономить заряд|Battery saver|Ahorrar batería
По умолчанию|Defaults|Restablecer
Звуки|Sound effects|Efectos
Громкость|Volume|Volumen
Фоновая музыка|Background music|Música de fondo
Слушать|Listen|Escuchar
Встроенная|Built-in|Original
Свой файл|Choose file|Elegir archivo
Далее|Next|Siguiente
Дальше|Next|Siguiente
Готово|Done|Listo
Закрыть|Close|Cerrar
Назад|Back|Atrás
Меню|Menu|Menú
Инвентарь|Inventory|Inventario
Посуда|Vessels|Vajilla
Вещества|Materials|Materiales
Инструменты|Tools|Útiles
Банки и флаконы|Bottles|Frascos
Эликсиры|Elixirs|Elixires
Техника|Devices|Equipos
Сохранённые|Saved|Guardado
Верфь|Boats|Barcos
Продукты|Food|Comida
Мои|Mine|Mis cosas
Автоцвет|Auto|Auto
Свой цвет|Color|Color
Найти предмет|Find item|Buscar objeto
Поиск по названию или разделу|Search items or categories|Buscar por nombre o categoría
Все|All|Todo
Найдено|Results|Resultados
Недавние|Recent|Recientes
Нет совпадений. Попробуй другое название.|No matches. Try another name.|Sin resultados. Prueba otro nombre.
Тот самый|The fancy one|El caro
Сбоку|Side|Lateral
Объём|3D|3D
Понятно|OK|Entendido
Отмена|Cancel|Cancelar
Выше|Up|Subir
Ниже|Down|Bajar
Собрать|Collect|Recoger
Изменить|Edit|Editar
Стереть предмет|Erase object|Borrar objeto
Убрать лужи|Wipe spills|Secar charcos
Открыть слив|Drain|Desaguar
Закрыть слив|Plug drain|Tapar
Сброс|Reset|Reiniciar
Очистить|Clear|Limpiar
Очистить стол?|Clear this room?|¿Vaciar la sala?
Очистится только эта комната. Три ручных сохранения останутся.|Only this room will be cleared. Your three manual saves will stay.|Solo se vaciará esta sala. Se conservarán tus tres partidas.
Душ|Shower|Ducha
Смыть|Flush|Descargar
На место|Return|Volver
Вращать|Rotate|Girar
Ровно|Align|Alinear
Открыть|Open|Abrir
Вылить|Pour out|Verter
Налить|Pour|Verter
Наполнить|Refill|Rellenar
Нажать|Press|Pulsar
Отколоть|Chip|Partir
Зачерпнуть|Scoop|Recoger
Стоп|Stop|Parar
Запас|Supply|Reserva
Безлимит|Unlimited|Ilimitado
Высыпать|Tip out|Vaciar
Удалить|Delete|Eliminar
В рамке|In frame|En el marco
Вся сцена|Whole scene|Toda la escena
Все материалы|All materials|Todo
Обведи материалы пальцем|Drag around materials|Rodea los materiales
+ Новая банка|+ New jar|+ Tarro nuevo
Перенести|Transfer|Transferir
Здесь пусто|Nothing here|Vacío
Не всё поместилось|Some did not fit|Falta espacio
Жидкость|Liquid|Líquido
Предмет|Object|Objeto
Свой предмет|Custom object|Objeto propio
Название|Name|Nombre
Мой предмет|My object|Mi objeto
Основа|Base|Base
Мяч|Ball|Pelota
Выбрать OBJ|Load OBJ|Abrir OBJ
OBJ до 4 МБ. До 20 000 вершин и 20 000 треугольников. Только форма, без скриптов и внешних файлов.|OBJ up to 4 MB, 20,000 vertices and 20,000 triangles. Geometry only. No scripts or linked files.|OBJ de hasta 4 MB, 20 000 vértices y 20 000 triángulos. Solo geometría, sin scripts ni archivos externos.
Оформить|Customize|Personalizar
Мастерская зелий|Potion lab|Pociones
Состав|Formula|Fórmula
Блоки|Blocks|Bloques
Обмен|Share|Compartir
Инструкция|Guide|Guía
Густота|Viscosity|Viscosidad
Притяжение|Attraction|Atracción
Упругость|Bounce|Rebote
Сосуд|Container|Recipiente
Флакон|Flask|Frasco
Цвет|Color|Color
Свой рисунок|Texture|Textura
Пример|Example|Ejemplo
Радужный куб|Rainbow cube|Cubo arcoíris
Создать|Create|Crear
В «Мои»|Save to Mine|Guardar
Сохранить в «Мои»|Save to Mine|Guardar
ВОЛШЕБНАЯ ПАЛОЧКА|MAGIC WAND|VARITA
Узор|Pattern|Patrón
Без узора|Solid|Liso
Градиент|Gradient|Gradiente
Полосы|Stripes|Rayas
Горошек|Dots|Lunares
Шахматный|Checks|Cuadros
Волны|Waves|Ondas
Перелив|Cycle|Ciclo
Нет|None|Ninguno
Радуга|Rainbow|Arcoíris
Два цвета|Two colors|Dos colores
Скорость|Speed|Velocidad
Размер|Size|Tamaño
Прочность ×|Strength ×|Resistencia ×
Не ломается|Unbreakable|Irrompible
Светится|Glow|Brillo
Сбросить|Reset|Reiniciar
Локации|Locations|Lugares
В каждой комнате свой опыт. Переноси предметы через «Сохранённые».|Each room keeps its contents. Use Saved to move items.|Cada sala conserva su contenido. Usa Guardado para trasladar objetos.
Круглая раковина|Round sink|Lavabo redondo
Большая квадратная чаша|Large square sink|Fregadero grande
Анализ смесей|Analyze mixtures|Analizar mezclas
Сплошной стол|Work surface|Mesa
Душ и кораблики|Shower and boats|Ducha y barcos
Гигиенический душ и смыв|Sprayer and flush|Ducha y descarga
Слабая гравитация|Low gravity|Gravedad baja
Ледяная чаша|Frozen bowl|Cuenco helado
Сохранения|Saved games|Partidas
Слот|Slot|Ranura
Свободно|Empty|Vacío
Записать|Save|Guardar
Загрузить|Load|Cargar
Заменить?|Overwrite?|¿Reemplazar?
Книга алхимика|Recipe book|Recetas
К опыту|Back to lab|Volver
Состав смеси|Mixture|Mezcla
Купить|Buy|Comprar
вкл|on|sí
выкл|off|no
ДОМАШНИЙ КИНОЗАЛ|HOME THEATER|CINE EN CASA
Сцен|Scenes|Escenas
Свой фильм|Custom film|Película propia
Музыка|Music|Música
Громкость музыки|Music volume|Volumen de música
Смотреть|Watch|Ver
Записать MP4|Record MP4|Grabar MP4
Выбери сцены|Choose scenes|Elige escenas
Добавить все|Add all|Añadir todo
шт.|pcs|uds
мл|ml|ml
частиц|particles|partículas`.split('\n')){
 const [s,en,es]=row.split('|');words21.set(s,[en,es])
}
const guide21=[
 ['Вытяни карточку на стол или коснись её для одной порции. Держи жидкость или сыпучее над столом две секунды для непрерывной подачи.','Drag a card onto the table or tap once for a portion. Hold liquids or grains over the table for two seconds to pour continuously.','Arrastra una tarjeta a la mesa o tócala para una porción. Mantén un líquido o granos sobre la mesa dos segundos para verter sin parar.'],
 ['В «Объёме» веди предмет по столу. Раздвинь пальцы для подъёма, сведи для спуска. Крути двумя пальцами или тяни «Вращать» влево и вверх. «Сбоку» возвращает поворот в плоскость.','In 3D, drag across the table and pinch to lower or spread to lift. Twist with two fingers or drag Rotate horizontally and vertically. Side view resets the extra axes.','En 3D, arrastra por la mesa. Separa los dedos para subir y júntalos para bajar. Gira con dos dedos o arrastra Girar. La vista lateral restablece los otros ejes.'],
 ['«Собрать» ставит опыт на паузу. Обведи область или выбери всю сцену, укажи материал и сосуд. «Стереть предмет» удаляет касанием. «Убрать лужи» вытирает стол.','Collect pauses the experiment. Draw a box or choose the whole scene, then a material and a container. Erase object removes the item you tap. Wipe spills clears the table surface.','Recoger pausa el experimento. Dibuja un marco o elige toda la escena, el material y un recipiente. Borrar objeto elimina lo que toques. Secar charcos limpia la mesa.'],
 ['Опусти ложку в смесь. Подними за ручку и наклони или нажми «Вылить».','Dip the spoon, lift it by the handle, then tilt or tap Pour out.','Sumerge la cuchara, levántala por el mango e inclínala o pulsa Verter.'],
 ['«Мои» хранит твои предметы и зелья. Создай форму, настрой узор или собери жидкость из блоков. Данные хранятся на устройстве.','Mine holds your own objects and potions. Pick a shape, customize its finish or design a liquid with blocks. Designs stay on this device.','Mis cosas guarda objetos y pociones. Elige una forma, cambia su diseño o crea líquidos con bloques. Se guardan en este dispositivo.'],
 ['Для переноса между комнатами подержи предмет на стрелке инвентаря секунду. Двойное касание в «Сохранённых» закрепляет его. Значок дискеты открывает три слота игры.','Hold an item over the inventory arrow for one second to move it between rooms. Double-tap it in Saved to pin it. The disk opens three game slots.','Mantén el objeto un segundo sobre la flecha para moverlo entre salas. Tócalo dos veces en Guardado para fijarlo. El disquete abre tres partidas.']
];
for(const [s,en,es] of guide21)words21.set(s,[en,es]);
pair21(fresh.map(a=>a[3]),'Whisk milk with cocoa or coffee for a thick foam.|Thicker than milk. Try a frother.|Mix with cream for cherry foam.|Light and fizzy. Try whisking it.|Dissolves quickly and turns water pink.|Thick and foamy. Mix with juice.|A sticky stream. Try pulling it with a spoon.|Add a splash of milk for an amber color.','Bate leche con cacao o café para una espuma espesa.|Más espesa que la leche. Usa el espumador.|Mezcla con crema para obtener espuma de cereza.|Ligera y espumosa. Prueba el batidor.|Se disuelve y tiñe el agua de rosa.|Espeso y espumoso. Mezcla con zumo.|Un hilo pegajoso que sigue la cuchara.|Añade leche para un color ámbar.');
pair21(pantry.map(a=>a[3]+' Коснись для порции или вытяни и подержи две секунды, чтобы сыпать непрерывно.'),'Dissolves quickly and thickens water.|Adds a warm copper tint.|Makes a thick brown suspension.|Thickens and adds stickiness.|Adds a deep coffee color.|Lightens and helps whip foam.|Floats and leaves an oily trail.|Green flakes slowly tint water.|A vivid yellow dye.|Turns liquids raspberry pink.|Green and easy to froth.|Thickens foam.|Floating ruby petals.|Leaves an oily swirl.|Swells and thickens.|Makes sticky syrup.|Turns water into gel.|Adds a fruity syrup.|Floating purple buds.|Deep blue streaks.|Cloudy and thick.|Slow-dissolving seeds.|A warm golden color.|Reduces stickiness.|Strong red dye.|Light, dense foam.|Adds a slight sheen.|Melts slowly.|Settles and thickens.|Floats and tints water. Turns to pink dust after 60 seconds in water. Dry time does not count.','Se disuelve rápido y espesa.|Da un tono cobrizo.|Mezcla marrón y espesa.|Aumenta la viscosidad.|Color café intenso.|Aclara y facilita la espuma.|Flota y deja aceite.|Copos de color verde.|Tinte amarillo intenso.|Tiñe de rosa.|Verde y espumoso.|Espesa la espuma.|Pétalos color rubí.|Deja aceite.|Se hincha y espesa.|Crea un sirope pegajoso.|Convierte agua en gel.|Sirope de fruta.|Flores violetas flotantes.|Vetas azules.|Enturbia y espesa.|Semillas de disolución lenta.|Un tono dorado.|Reduce la adherencia.|Tinte rojo intenso.|Espuma clara y densa.|Añade un poco de brillo.|Se derrite lentamente.|Se deposita y espesa.|Flota y tiñe el agua. Se convierte en polvo rosa tras 60 segundos en agua. El tiempo en seco no cuenta.');
pair21(almanac,'Pulls submerged objects together.|Adds bounce.|Thick sticky fluid.|Makes whipping easier.|Thins a mixture.|Flowing rainbow stripes.|Copies itself on contact.|Blows large bubbles.|Drag to stretch.|Freezes after pouring.|Heats and bubbles.|Creates a vortex.|Floating drops.|Cycles colors.|Froths when poured.|Heat above 35 degrees for color.|Swirls and freezes.|Chill in water to lift oil.|Shake for colors and bubbles.|Gets sticky when cold.|Swirls in water and blows bubbles.','Atrae objetos sumergidos.|Aumenta el rebote.|Líquido espeso y pegajoso.|Facilita el batido.|Diluye la mezcla.|Rayas de arcoíris.|Se copia al contacto.|Crea burbujas grandes.|Arrastra para estirar.|Se congela al verter.|Calienta y burbujea.|Crea un remolino.|Gotas flotantes.|Cambia de color.|Hace espuma al verter.|Calienta a más de 35 grados.|Gira y se congela.|Enfría para levantar el aceite.|Agita para colores y burbujas.|Pega con el frío.|Gira en agua y burbujea.');
for(const row of `В сохранённые|To Saved|Guardar
Подержи предмет на стрелке инвентаря 1 секунду.|Hold an item on the inventory arrow for 1 second.|Mantén un objeto sobre la flecha durante 1 segundo.
Двойное касание закрепляет его для повторного использования.|Double-tap to keep it for reuse.|Toca dos veces para conservarlo.
Коснись для порции. Вытяни карточку на стол и подержи две секунды для непрерывной струи.|Tap for a portion or hold above the table for two seconds to keep pouring.|Toca para una porción o mantén dos segundos sobre la mesa para seguir vertiendo.
Коснись для порции воды 132 мл. Для струи вытяни карточку вверх и удерживай две секунды.|Tap for 132 ml. Hold above the table for two seconds for a stream.|Toca para 132 ml. Mantén dos segundos para verter un chorro.
Ползунок до 100%. В поле можно ввести до 300%.|Slider up to 100%. Type up to 300%.|Control hasta 100 %. Escribe hasta 300 %.
Снять|Remove|Quitar
Блоков|Blocks|Bloques
Выбери действие слева. Оно будет повторяться в игре.|Choose an action on the left. It repeats during play.|Elige una acción a la izquierda. Se repetirá al jugar.
Потяни за ручку слева, чтобы изменить порядок.|Drag the handle to reorder.|Arrastra el asa para reordenar.
Как собрать своё зелье|Create a potion|Crear una poción
Мой код|My code|Mi código
Копировать|Copy|Copiar
Применить код|Apply code|Aplicar código
Код хранит форму, цвет, свойства и блоки. Личный рисунок остаётся на устройстве.|Codes include shape, color, properties and blocks. Textures stay local.|El código guarda forma, color, propiedades y bloques. La textura queda en el dispositivo.
Тёплый|Warm|Caliente
Холодный|Cold|Frío
МАКС|MAX|MÁX
Чаша|Bowl|Cuenco
Открыто|Discovered|Descubierto
Опыт|Experiment|Experimento
Модель загружена|Model loaded|Modelo cargado
Выбери модель|Select a model|Elige un modelo
Нет места для сохранения|Storage full|Sin espacio
Лимит модели превышен|Model limit exceeded|Se superó el límite
Нужен OBJ до 4 МБ|Choose an OBJ up to 4 MB|Elige un OBJ de hasta 4 MB
Нужен OBJ с вершинами и гранями|OBJ vertices and faces required|El OBJ necesita vértices y caras
Ещё раз|Confirm|Confirmar
Вылить|Pour out|Verter
Долить|Refill|Rellenar
Наклонить|Tilt|Inclinar
Переключить запас|Toggle supply|Cambiar reserva
Волшебная палочка|Magic wand|Varita
Поиск и недавние|Search and recent|Búsqueda y recientes
Выбрать цвет|Pick a color|Elegir color
Оттенок|Hue|Tono
Насыщенность|Saturation|Saturación
Яркость|Brightness|Brillo
Применить|Apply|Aplicar`.split('\n')){const [s,en,es]=row.split('|');words21.set(s,[en,es])}
pair21([...document.querySelectorAll('#manual p')].map(p=>p.textContent),'1. Pick a container, a color and properties in Formula. Try Rainbow cube.|2. Add an effect in Blocks. Select its trigger and strength (1–9). Drag the handle to rearrange or tap × to delete.|3. Blocks repeat from the top. The last active color wins. Heating and cooling combine. Absorb copies your blocks on contact.|4. Always works inside a bottle. Outside starts after pouring. Water, shaking, heat and cold can trigger actions.|5. Tap Create or save to Mine. Use Share to get a code. Paste a code and tap Apply code, then Create.','1. Elige recipiente, color y propiedades en Fórmula. Prueba Cubo arcoíris.|2. Añade efectos en Bloques. Elige condición e intensidad (1–9). Arrastra para reordenar o pulsa × para borrar.|3. Se repiten de arriba abajo. Gana el último color activo. El calor y el frío se suman. Absorber copia bloques al contacto.|4. Siempre funciona en la botella. Fuera se activa al verter. El agua, el movimiento, el calor y el frío activan efectos.|5. Pulsa Crear o Guardar. Usa Compartir para copiar un código. Pega el código, pulsa Aplicar código y luego Crear.');


const localized21=new WeakMap(),attrs21=new WeakMap();
function tr21(s){
 if(config.lang==='ru'||!s)return s;
 const idx=config.lang==='es'?1:0;
 if(words21.has(s))return words21.get(s)[idx];
 return s.split(/(\s*·\s*|\s+\d+.*$)/).map(w=>words21.get(w)?.[idx]||w).join('')
}
function translate21(n){
 const parent=n.parentElement;if(!parent||parent.closest('script,style,svg,[data-literal]'))return;
 const prev=localized21.get(n),raw=prev&&n.data===prev.last?prev.raw:n.data;
 if(!/[А-Яа-яЁё]/.test(raw))return;
 let last=raw.replace(raw.trim(),()=>tr21(raw.trim()));
 localized21.set(n,{raw,last});if(n.data!==last)n.data=last
}
function translateTree(root){
 if(root.nodeType===3){translate21(root);return}
 if(root.nodeType!==1||root.closest('script,style,svg,[data-literal]'))return;
 let it=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),n;
 while(n=it.nextNode())translate21(n)
}
const translateObs=new MutationObserver(changes=>{
 for(const change of changes)if(change.type==='characterData')translate21(change.target);else for(let n of change.addedNodes)translateTree(n)
});
function applyLang21(){
 translateObs.disconnect();document.documentElement.lang=config.lang;
 translateTree(document.body);
 for(let el of document.querySelectorAll('[title],[placeholder],[aria-label]')){
  let d=attrs21.get(el)||{};attrs21.set(el,d);
  for(let key of ['title','placeholder','aria-label'])if(el.hasAttribute(key)){d[key]??=el.getAttribute(key);el.setAttribute(key,tr21(d[key]))}
 }
 if(config.lang!=='ru')translateObs.observe(document.body,{subtree:true,childList:true,characterData:true})
}
applyLang21()



// The signal runs on active play time only. Demonstrations use a temporary room.
const orbits22=[
 ['Полярное сияние','#4cfac8','006415',{visc:.34,look:3},'В открытой смеси появляются радужные полоски и большие пузыри.'],
 ['Марсианский шторм','#ff7850','818713',{visc:.12,heat:23},'После выливания разогревается и закручивает капли в вихрь.'],
 ['Лунный лёд','#64c6fa','619515',{water:.78,stick:.36},'Забирает тепло и сцепляет капли в кристаллы.'],
 ['Туманность','#c78bff','315916',{froth:1.2,visc:.43},'Пенится и поднимается над столом.'],
 ['Солнечная вспышка','#ffd15f','115414',{bounce:1,visc:.17,look:1},'Светится, меняет оттенок и заставляет мяч подпрыгивать.']
];
const lessons22=[...orbits22.map(a=>[a[0],a[4]]),['Проверка связи','Космонавт тоже моет посуду. Коснись крана, чтобы набрать воду, и урони в неё желе.'],['Невесомость в санузле','У бачка есть кнопка смыва. Посмотри, как закручивается вода, когда в ней плавает целая горсть жемчуга.'],['Контейнер прибыл','Воду в раковине можно взбить миксером. А теперь главное. Прими посылку, чтобы получить пять эликсиров, коллекцию элементов, слитки, камни и редактор карт. При отказе останется только ретрокопия набора в настройках.']];
const stash22=(k,d)=>{try{return JSON.parse(localStorage.getItem('sc22-'+k))??d}catch{return d}};
function store22(k,v){try{localStorage.setItem('sc22-'+k,JSON.stringify(v));return true}catch{say('Не удалось сохранить · проверь свободное место');return false}}
let signal22=stash22('orbit',{mode:'new',index:0,delay:0}),demo22=null,nextSave22=0,activeMap22=null;
const chart22=stash22('maps',[]),gravity22=()=>activeMap22?.gravity??(locationId===6&&!real?4.1:17);
const unlocked22=()=>['full','retro'].includes(signal22.mode);
function first22(){
 if(signal22.mode==='new'){
  Object.assign(signal22,{mode:'pending',delay:16,index:0});store22('orbit',signal22)
 }
 say('Образцы ещё на орбите. Ждём сигнал со станции.')
}
function cosmicBottle22(i,x,z){
 if(!unlocked22()){first22();return}
 const [name,color,spell,prop]=orbits22[i],retro=signal22.mode==='retro';
 const j=own21({name,fluid:{...properties(1),color,shape:retro?1:i%2?2:0,...(retro?{visc:.97,stick:.69,froth:.15}:{...prop,spell})}},x,z);
 if(j){j.design=name;if(!retro&&j.badge)markElixir(j,i+34);play22('confirm',.28)}return j
}
function showMail22(){
 const i=signal22.index,[title,msg]=lessons22[i],last=i===lessons22.length-1;
 $('mail22').hidden=false;$('seq22').textContent='ОРБИТАЛЬНАЯ ПОЧТА';
 $('title22').textContent=title;$('desc22').textContent=msg;
 $('yes22').textContent=last?'Принять подарок':'Принять · опыт';
 $('no22').textContent=last?'Отклонить подарок':'Отклонить';
 $('mail22').querySelector('.card').scrollTop=0;play22('confirm',.24);silenceLoops()
}
function answer22(ok){
 if($('mail22').hidden)return;
 $('mail22').hidden=true;const i=signal22.index;
 if(i===lessons22.length-1){
  signal22.mode=ok?'full':'declined';signal22.maps=false;store22('orbit',signal22);prefs22();inventory(ok?11:0);drawer(true);return
 }
 signal22.index++;signal22.delay=15+rand()*5;store22('orbit',signal22);
 if(!ok)return;
 demo22={snap:pack(),left:6};lockHouse();openRoom(i===6?5:0);$('endDemo22').hidden=false;
 if(i<5){
  const [name,color,spell,pr]=orbits22[i];
  const j=own21({name,fluid:{...properties(1),...pr,color,spell,shape:i%2?2:0}},4,0);focusOn(j);serve();
  for(let n=0;n<35;n++)addBead(.22*((n%7)-3),.64+.24*Math.floor(n/7),.1,aqua,properties(0))
 }else if(i===5){tapOn=true;spawn(12,0)}else{filmPool(170,0x24bdef);spawn(9,0);flush()}
 wake(7)
}
function endDemo22(){
 const d=demo22;if(!d)return;demo22=null;$('endDemo22').hidden=true;unpack(d.snap);wake()
}
function signalTick22(dt){
 if(demo22){demo22.left-=dt;if(demo22.left<=0)endDemo22();return}
 if(signal22.mode!=='pending'||!playing||real||film||!$('guide').hidden||held||auto||cardDrag||!$('tray').classList.contains('closed')||document.querySelector('.veil:not([hidden])')||!$('region21').hidden)return;
 signal22.delay-=Math.min(dt,.25);
 if(signal22.delay<=0)showMail22();
 if((nextSave22-=dt)<0){nextSave22=4;store22('orbit',signal22)}
}
function prefs22(){
 const full=signal22.mode==='full';
 $('signalPref22').hidden=!full&&signal22.mode!=='declined'&&signal22.mode!=='retro';
 $('bonusText22').textContent=full?'Редактор своих карт':'Вернуть космический набор';
 $('bonusHelp22').textContent=full?'Открой «Локации» и выбери «Мои карты».':'Ретроверсия · простые квадратные флаконы с густой смесью без заклинаний.';
 $('bonus22').checked=full?!!signal22.maps:signal22.mode==='retro';
 $('mapBtn22').hidden=real||!full||!signal22.maps;
 $('sky22').hidden=!!real||signal22.mode==='declined'
}
$('yes22').onclick=()=>answer22(true);$('no22').onclick=()=>answer22(false);
$('endDemo22').onclick=endDemo22;$('sky22').onclick=()=>inventory(11);
const metals22=[['Медь','#d27b50'],['Сталь','#9eb9cd'],['Золото','#efb832'],['Серебро','#cbd9ee'],['Титан','#837795'],['Бронза','#b68e4c']];
const gems22=[['Аметист','#af76ff'],['Рубин','#ff3961'],['Изумруд','#25de9b'],['Сапфир','#456aff'],['Цитрин','#ffb43d'],['Опал','#8de7fd']];
const elements22='H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');
const solids22={bar:new T.CylinderGeometry(.76,1,.82,4,1,false,pi/4),gem:new T.OctahedronGeometry(1),sample:new T.DodecahedronGeometry(1)};
solids22.bar.scale(1.95,1,1.19);solids22.gem.scale(.79,1.32,.83);
function mineral22(form,i,x,z){
 if(parts.length>=475)return;
 const [name,col]=form==='bar'?metals22[i]:form==='gem'?gems22[i]:[elements22[i]+' · '+(i+1),'#'+new T.Color().setHSL((i*.618)%1,.64,.59,T.SRGBColorSpace).getHexString()];
 const r=particle(form==='gem'?3:6,x,placeHeight??lip+1,z,col);r.r=form==='bar'?.36:.238;r.design=name;
 const art={...defaultArt(r),form22:form,traits:{...trait22(form==='gem'?3:6),break:form==='gem',float:form==='sample'&&i%5===1,bounce:form==='sample'?i%8*10:2,id:'custom'},glow:form==='gem',strength:form==='gem'?3:1};
 if(form==='sample'){art.motion=+(i%11===0);art.pattern=i%3;art.speed=1+i%8}
 r.safeUntil=clock+.65;parts.push(r);styleObject(r,art);placeObject(r);focusOn(r)
}
const extraFood22=[['Кленовый сироп','#cb6b2b',{syrup:1,visc:.91,stick:.92}],['Черничный мусс','#8657be',{visc:.78,froth:1.2}],['Лимонад','#ffde57',{water:.81,froth:.67}],['Мятное желе','#41ca99',{visc:1.16,bounce:.87,stick:.49}],['Кокосовый крем','#fff1d2',{visc:1,oil:.72}]];
function localTool22(action,x,z){
 const range=2.2;
 let hits=0;
 for(const p of beads)if(!p.jar&&!p.downPipe&&Math.hypot(p.x-x,p.z-z)<range){
  if(action===0){p.props.heat=-36;p.warmedUntil=0}
  if(action===1){p.props.heat=32;p.warmedUntil=clock+4}
  if(action===2){p.u-=3*(p.z-z);p.w+=3*(p.x-x)}
  if(action===3){p.c.setHSL((Math.atan2(p.z-z,p.x-x)/TAU+1)%1,.9,.51,T.SRGBColorSpace);p.props.look=3}
  hits++
 }
 if(!hits)say('Перетащи инструмент на жидкость');else{play22('pop',.3);wake(4)}
}
function newCard22(label,face,color,fn){
 const b=document.createElement('button'),c=document.createElement('div'),l=document.createElement('span');
 c.className='art';l.textContent=label;b.append(c,l);$('row').append(b);
 if(typeof face==='number'){
  const tile=document.createElement('i');tile.className='extra22';tile.style.backgroundPosition=(face%6*20)+'% '+(Math.floor(face/6)*100/3)+'%';c.append(tile)
 }
 else{const a=document.createElement('strong');a.textContent=face;a.style.setProperty('--sw22',color);a.className='medal22';c.append(a)}
 b.style.boxShadow='inset 0 -4px '+color;
 bindGrab(b,c,11,0,(x,z)=>{drawer(false);fn(x,z)});return [b,c]
}
function potionCards22(){
 if(real||signal22.mode==='declined')return;
 orbits22.forEach(([name,color,spell,pr,hint],i)=>{
  let [b,c]=newCard22(name,i,color,(x,z)=>cosmicBottle22(i,x,z));b.title=hint;
  const help=document.createElement('div');help.className='askItem';help.textContent='?';help.onclick=e=>{e.stopPropagation();say(unlocked22()?hint:'Потяни флакон вверх, чтобы связаться со станцией')};b.append(help)
 })
}
function moreCards22(t){
 if(real)return;
 if(t===3)potionCards22();
 if(t===8)extraFood22.forEach(([name,color,spec],i)=>newCard22(name,5+i,color,(x,z)=>own21({name,fluid:{...properties(1),...spec,color}},x,z)));
 if(t===1)['Заморозить','Разморозить','Вихрь','Спектр'].forEach((name,i)=>newCard22(name,['−°','+°','↻','RGB'][i],['#94e6fa','#ffab54','#5fc1ae','#c8abf8'][i],(x,z)=>localTool22(i,x,z)))
}
let category22=0;
function showSky22(){
 if(!unlocked22()){potionCards22();return}
 let pick=document.createElement('select');pick.id='sub22';
 for(const key of ['Эликсиры','Слитки','Драгоценности','Элементы 1–30','Элементы 31–60','Элементы 61–90','Элементы 91–118'])pick.add(new Option(key));
 pick.selectedIndex=category22;pick.onchange=()=>{category22=pick.selectedIndex;inventory(11)};$('row').append(pick);
 if(!category22){potionCards22();return}
 if(category22<=2){
  const bar=category22===1;
  (bar?metals22:gems22).forEach(([name,col],i)=>newCard22(name,(bar?10:16)+i,col,(x,z)=>mineral22(bar?'bar':'gem',i,x,z)))
 }else for(let i=(category22-3)*30;i<Math.min(118,(category22-2)*30);i++)newCard22('№ '+(i+1),elements22[i],'hsl('+Math.floor(i*222.49%360)+' 65% 70%)',(x,z)=>mineral22('sample',i,x,z))
}

const mapWall22=mesh(scene,new T.PlaneGeometry(24,16),new T.MeshBasicMaterial(),0,4.35,-4.91);mapWall22.visible=false;
function decorate22(map){
 mapWall22.visible=!!map;
 if(!map)return;
 const m=mapWall22.material;m.map?.dispose();
 const mapTex=canvasTex(768,512,(c,w,h)=>{
 c.fillStyle=map.wall;c.fillRect(0,0,w,h);
 const wash=c.createLinearGradient(0,0,0,h);wash.addColorStop(0,'#0008276b');wash.addColorStop(.51,'#ffffff14');wash.addColorStop(1,'#000f2c99');c.fillStyle=wash;c.fillRect(0,0,w,h);
 for(let i=0;i<12;i++)for(let j=0;j<9;j++){
  const x=i*72,y=j*64;c.beginPath();c.lineWidth=2;c.strokeStyle='#0820346b';
  if(map.pattern===3){
   c.fillStyle='rgba(255,244,215,'+(.65+.26*sin(i*412+j*7))+')';c.arc(x+26*sin(i*7+j),y+23*cos(i*27+j),1.6+sin(i*j+1),0,TAU);c.fill();continue
  }
  if(map.pattern===2){for(let n=0;n<6;n++)c.lineTo(x+(j%2)*36+41*sin(n*pi/3),y+41*cos(n*pi/3));c.closePath()}
  else if(map.pattern===1)c.roundRect(x,y*2,69,125,5);
  else c.roundRect(x+(j%2)*36-36,y,70,62,7);
  const a=c.createLinearGradient(x,y,x+64,y+87);a.addColorStop(0,'#e1ffff26');a.addColorStop(1,'#0007282c');c.fillStyle=a;c.fill();c.stroke()
 }
 });mapTex.wrapS=T.RepeatWrapping;mapTex.repeat.set(2,1);m.map=mapTex;m.needsUpdate=true;
 room3.uniforms.tint.value.set(map.table);
 $('site').replaceChildren();$('site').textContent=map.name;
}
function mapId22(){return activeMap22?.id??locationId}
function switchMap22(map){
 $('sites').hidden=$('maps22').hidden=true;
 rooms[mapId22()]=JSON.parse(JSON.stringify(snapshot()));openRoom(map.base,rooms[map.id],map);saveGame()
}
$('mapBtn22').onclick=()=>{
 $('maps22').hidden=false;const el=$('myMaps22');el.replaceChildren();
 for(const map of chart22){const b=document.createElement('button');b.textContent=map.name;b.style.borderBottom='4px solid '+map.wall;b.onclick=()=>switchMap22(map);el.append(b)}
};
$('mapClose22').onclick=()=>$('maps22').hidden=true;
$('gravity22').oninput=()=>$('gValue22').textContent=(+$('gravity22').value/100)+' ×';
$('mapSave22').onclick=()=>{
 const map={id:'map'+Date.now(),base:+$('mapBase22').value,name:$('mapName22').value.trim()||'Моя карта '+(chart22.length+1),gravity:.17*+$('gravity22').value,wall:$('wall22').value,table:$('table22').value,pattern:$('pattern22').selectedIndex};
 if(!store22('maps',[...chart22,map]))return;
 chart22.push(map);switchMap22(map)
};
prefs22();

seed();resize();inventory(0);requestAnimationFrame(tick);












