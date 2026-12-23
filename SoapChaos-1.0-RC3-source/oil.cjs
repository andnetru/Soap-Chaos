const {chromium}=require('playwright');
(async()=>{let b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});try{
let p=await b.newPage({viewport:{width:1100,height:540},hasTouch:true});p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
await p.goto('file:///'+__dirname.replaceAll('\\','/')+'/assets/index.html');
let snap=async n=>{await p.waitForTimeout(500);await p.screenshot({path:'work/'+n+'.png'})};
p.setDefaultTimeout(5000);await p.click('#play');await p.click('#skipGuide');
console.log(await p.evaluate(()=>{
playing=false;drawer(false);let tests=[];
for(let mix of [false,true]){
 openRoom(0);let run=n=>{for(let i=0;i<n;i++)step(1/60)};
 for(let i=0;i<164;i++)addBead(.8*cos(i*2.4),.6+.053*(i%20),.8*sin(i*2.4),colors[19],ingredientProps(19));
 run(116);
 for(let i=0;i<216;i++)addBead(.98*cos(i*2.4),.89+.064*(i%20),.98*sin(i*2.4),colors[mix?0:19],ingredientProps(mix?0:19));
 for(let d of [90,240,290]){
 run(d);let ys=beads.map(p=>p.y),dry=beads.filter(p=>p.props.oil>.5),wet=beads.filter(p=>p.props.water>.5);
 const avg=arr=>arr.reduce((s,p)=>s+p.y,0)/arr.length;
 tests.push({mix,d,n:ys.length,bottom:Math.min(...ys),top:Math.max(...ys),water:avg(wet),oil:avg(dry),under:ys.filter(y=>y<base+.18).length})}
}
redraw();if(!tests.every(t=>t.under>0)||tests.at(-1).oil<=tests.at(-1).water)throw Error('oil');return tests}));
}finally{await b.close()}})()


