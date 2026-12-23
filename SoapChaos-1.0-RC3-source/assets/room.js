// Static geometry in world space. Texture maps and vertex colours are generated locally.
function buildRoom(T,scene,tex){
 let seed=807;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const tiles=new T.TextureLoader().load(wallMap,()=>{dirty=true});
 tiles.colorSpace=T.SRGBColorSpace;
 const wall=new T.Mesh(new T.PlaneGeometry(25,15),new T.MeshBasicMaterial({map:tiles}));
 wall.position.set(0,9.67,-6.22);scene.add(wall); const stone=tex(1024,512,(c,w,h)=>{
 c.fillStyle='#d3cbc0';c.fillRect(0,0,w,h);
 for(let i=0;i<41000;i++){c.fillStyle=rand()<.62?'#6f695c20':'#ffffff53';c.fillRect(rand()*w,rand()*h,rand()*2,rand()*1.7)}
 for(let i=0;i<1700;i++){let x=rand()*w,y=rand()*h,d=.3+rand()*1.8;c.fillStyle=['#534a3a43','#74757253','#ffffffe2','#b6906b8a'][i%4];c.beginPath();c.moveTo(x,y);c.lineTo(x+d*2,y+d);c.lineTo(x+d*.4,y+d*1.6);c.fill()}
 });
 stone.wrapS=stone.wrapT=T.RepeatWrapping;
 const top=new T.Mesh(new T.PlaneGeometry(52,30),new T.ShaderMaterial({uniforms:{stone:{value:stone},tint:{value:new T.Color(0xffffff)}},
 vertexShader:`varying vec3 P;void main(){P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
 fragmentShader:`uniform sampler2D stone;uniform vec3 tint;varying vec3 P;void main(){
 vec3 c=texture2D(stone,P.xz*vec2(.09,.18)).rgb;float x=P.x-.48*P.z;
 float sun=smoothstep(-6.,-5.,x)*(1.-smoothstep(-.4,.4,x))*.42;
 sun*=.55+.45*smoothstep(-.09,.09,abs(x+2.7)-.16);
 vec3 light=mix(vec3(.33,.46,.54),vec3(.93,1.,1.),smoothstep(-6.,-1.,P.z));
 gl_FragColor=vec4(c*tint*(light+vec3(1.,.89,.57)*sun),1.);
 #include <colorspace_fragment>
 }`}));
 

 const stoneMat=top.material,front=new T.Group(),lower=new T.Group(),round=new T.Group(),square=new T.Group(),flat=new T.Group();
 scene.add(round,square,flat,lower,front);
 function block(parent,x,y,z,w,h,d,c){
 const m=new T.Mesh(new T.BoxGeometry(w,h,d),c.isMaterial?c:new T.MeshPhongMaterial({color:c}));m.position.set(x,y,z);parent.add(m);return m
 }
 function counter(root,w,scale){
 const face=new T.Group();root.add(face);root.face=face;
 for(let sign of [1,-1]){
 let outline=new T.Shape();outline.moveTo(-7.56,0);
 for(let i=96;i>=0;i--){
 let a=i*Math.PI/96,x=Math.cos(a),z=Math.sin(a),s=w/scale(x,z);
 outline.lineTo(s*x,sign*s*z)
 }
 outline.lineTo(7.56,0);outline.lineTo(7.56,sign*4.35);outline.lineTo(-7.56,sign*4.35);outline.closePath();
 let slab=new T.ExtrudeGeometry(outline,{depth:.195,bevelEnabled:false});
 let m=new T.Mesh(slab,stoneMat);m.rotation.x=-Math.PI/2;m.position.y=1.995;(sign===1?root:face).add(m)
 }
 const cut=new T.Group();root.add(cut);root.cut=cut;
 for(let f of [-1,1]){
 block(cut,f*(7.56+w)/2,2.0925,2.175,(7.56-w),.195,4.35,stoneMat);
 block(cut,f*(7.56+w)/2,-1.05,1.96,7.56-w,6.04,3.92,0x284452);
 for(let i=0;i<6;i++)block(cut,f*(w+(.5+i)*(7.56-w)/6),-.99,2.025,(7.56-w)/6-.026,5.91,4.05,i%2?0x345665:0x325263);
 }
 }
 counter(round,2.575,()=>1);counter(square,3.17,(x,z)=>(x**12+z**12)**(1/12));
 block(flat,0,2.0925,0,15.12,.195,8.7,stoneMat);
 block(flat,0,-1.05,0,15.12,6.03,7.98,0x153747);
 for(let j=0;j<16;j++)block(flat,-7.0875+j*.945,-.99,2.04,.92,5.91,4.08,0x284654);
 block(lower,0,-2.36,-4.71,15.12,8,.35,0x193240);
 block(lower,0,-1.66,-.28,.75,3.6,.19,0x15313e);
 const trims=new T.Group();scene.add(trims);
 for(let f of [-1,1]){block(lower,f*.373,-1.66,0,.061,3.6,.32,0x75939b);
 block(trims,f*7.523,2.181,0,.069,.042,8.7,0xb4a48b)}
 block(scene,0,-1,-5.61,46,6,.1,0x1e3540);
 block(lower,0,-.12,-.23,.87,.19,.16,0x293740);
 function select(i,above){
 trims.visible=i!==5;front.visible=lower.visible=false;flat.visible=i===3;square.visible=i===1;round.visible=i===0||i===2;lower.visible=i!==4&&i!==5&&!flat.visible&&!above;
 for(let m of [square,round]){m.face.visible=above;m.cut.visible=!above}
 }
 return {front,lower,wall,stone,select,uniforms:stoneMat.uniforms}
}
