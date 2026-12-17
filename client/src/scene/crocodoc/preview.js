import { lionHead } from './lion.js';
import { bearHead } from './bear.js';
import { timber } from './timber.js';
import { cabin } from './cabin.js';
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MarchingCubes } from 'three/examples/jsm/objects/MarchingCubes.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const scene = new T.Scene(), camera = new T.PerspectiveCamera(37, 1, .05, 80);
const renderer = new T.WebGLRenderer({ antialias: true });
document.body.prepend(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate=false;
renderer.shadowMap.type = T.PCFSoftShadowMap;
scene.background = new T.Color(0x063251);
const pm = new T.PMREMGenerator(renderer), studio = new RoomEnvironment();
scene.environment = pm.fromScene(studio, .045).texture;
scene.environmentIntensity = .39;
pm.dispose();
studio.dispose();
const sun = new T.DirectionalLight(0xfff1dc, 1.31);
sun.position.set(-4, 8, 5);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {left:-5,right:5,bottom:-5,top:5,near:.1,far:22});
sun.shadow.mapSize.set(2048,2048);
sun.shadow.normalBias = .018;
sun.shadow.bias = -.00025;
scene.add(sun, new T.HemisphereLight(0xfff9ef,0xcbebcb,.33));
const rim = new T.DirectionalLight(0xdffaff, .93);
rim.position.set(3,5,-4);
scene.add(rim);

const plastic = (color, roughness=.315, metalness=0) => new T.MeshStandardMaterial({color, roughness, metalness});
const green=plastic(0x46c431), base=plastic(0x34a92d), red=plastic(0xb80616), tongue=plastic(0xdb1427),
  white=plastic(0xf3f1e9), black=plastic(0x09131a,.23), blue=plastic(0x49bfe2), steel=plastic(0x88857a,.35,.76);
function mesh(parent,geo,mat,x=0,y=0,z=0) {
  const part=new T.Mesh(geo,mat);
  part.position.set(x,y,z);
  part.castShadow=part.receiveShadow=true;
  parent.add(part);
  return part;
}
const sphere = new T.SphereGeometry(1,48,32);
function oval(parent,mat,x,y,z,w,h,d){
  const part=mesh(parent,sphere,mat,x,y,z);
  part.scale.set(w,h,d);
  return part;
}
const pi=Math.PI;
function wheel(parent,mat,x,y,z,r,h) {
  const part=mesh(parent,new T.CylinderGeometry(r,r,h,64),mat,x,y,z);
  part.rotation.z=pi/2;
  return part;
}

// Sample a continuous mould so the brows, cheeks and snout share a smooth surface.
const blend=(a,b,k)=>Math.min(a,b)-Math.max(k-Math.abs(a-b),0)**2/(4*k);
const egg=(x,y,z)=>Math.sqrt(x*x+y*y+z*z)-1;
function mould(parent,mat,field,n=88,originZ=0){
  const grid = new MarchingCubes(n,mat,false,false,105000);
  grid.isolation=0;
  let idx=0;
  for(let k=0;k<n;k++)for(let j=0;j<n;j++)for(let i=0;i<n;i++)
    grid.field[idx++]=-field((i/n-.5)*5.6,(j/n-.5)*3.6+1.45,(k/n-.5)*5.6+originZ);
  grid.update();
  const geo=new T.BufferGeometry();
  for(const key of ['position','normal'])
    geo.setAttribute(key,new T.BufferAttribute(grid.geometry.attributes[key].array.slice(0,grid.count*3),3));
  geo.scale(2.8,1.8,2.8);
  geo.translate(0,1.45,originZ);
  grid.geometry.dispose();
  return mesh(parent,geo,mat);
}
const animal=new URLSearchParams(location.search).get('animal');
const bear=animal==='bear', lion=!bear&&animal!=='croco', wide=bear||lion;
if(lion)base.color.setHex(0xf6a916);
if(bear)base.color.setHex(0x8b3d20);
const toy=new T.Group();
scene.add(toy);
toy.position.z=bear ? .12 : lion ? .55 : .86;
const hinge=new T.Group(), jaw=new T.Group();
toy.add(hinge);
hinge.position.set(0,.84,-1.23);
hinge.add(jaw);
jaw.position.copy(hinge.position).negate();
function footprint(x,z) {
  if(wide)return Math.pow((Math.abs(x)/1.945)**2.55+(Math.abs(z-.06)/2.34)**2.55,1/2.55)-1;
  return Math.pow(Math.pow(Math.abs(x)/1.62,3.15)+Math.pow(Math.abs(z-.06)/2.34,3.15),1/3.15)-1;
}
mould(toy,base,(x,y,z)=>-blend(-footprint(x,z),-(Math.abs(y-.284)-.276),.25));
mould(toy,red,(x,y,z)=>-blend(-footprint(x*1.024,z*1.017),-(Math.abs(y-.558)-.105),.085));
oval(toy,tongue,0,.643,.13,.95,.126,1.43);
oval(toy,red,0,.69,-1.29,1.32,.32,.61);
if(lion){
  lionHead({toy,jaw,plastic,mould,mesh,oval,wheel,egg,blend,footprint,base,white});
}else if(bear){
  bearHead({toy,jaw,plastic,mould,mesh,oval,wheel,egg,blend,footprint,base,white,steel});
}else{
const eyeTilt=.272;
mould(jaw,green,(x,y,z)=>{
  x=Math.abs(x);
  const lip=.996-.49*Math.exp(-((z+1.27)**2)/.26)+.09*Math.exp(-((z+.23)**2)/.41);
  const top=1.537+.49/(1+Math.exp((z-.06)*4));
  let f=-blend(-footprint(x,z),-Math.max(lip-y,y-top),.205);
  f=blend(f,egg((x-.608)/.731,(y-1.961)/.96,(z+.83)/.983)*.8,.207);
  // Match the angle of the sockets to the eyes and blend them into the skull.
  const dy=y-2.326, dz=z-.023;
  const ey=dy*Math.cos(eyeTilt)-dz*Math.sin(eyeTilt);
  const ez=dy*Math.sin(eyeTilt)+dz*Math.cos(eyeTilt);
  f=blend(f,egg((x-.602)/.628,ey/.69,(ez+.262)/.345)*.36,.137);
  f=blend(f,egg((x-1.255)/.478,(y-1.31)/.676,(z+.84)/1.065)*.52,.17);
  for(let j=0;j<3;j++)
    f=blend(f,egg(x/(1.345-.086*j),(y-1.608+.049*j)/.154,(z-.643-.36*j)/.217)*.175,.071);
  f=blend(f,egg((x-.793)/.326,(y-1.427)/.266,(z-1.926)/.298)*.265,.096);
  return f;
},116);
for(const s of [-1,1]){
  const eye=new T.Group();
  eye.position.set(.602*s,2.326,.023);
  eye.rotation.x=-eyeTilt;
  eye.rotation.y=.058*s;
  jaw.add(eye);
  oval(eye,white,0,0,0,.519,.597,.152);
  oval(eye,blue,-s*.039,-.026,.108,.303,.391,.089);
  oval(eye,black,-s*.049,-.045,.161,.225,.312,.067);
  oval(eye,white,-.112,.105,.215,.059,.069,.021);
  const brow=oval(eye,base,-s*.048,.343,.088,.412,.12,.143);
  brow.rotation.z=s*.275;
  oval(jaw,black,s*.793,1.53,2.159,.171,.089,.054).rotation.x=-.44;
  wheel(toy,base,s*1.562,.84,-1.23,.389,.286);
  wheel(toy,green,s*1.714,.84,-1.23,.313,.068);
  wheel(toy,steel,s*1.752,.84,-1.23,.088,.022);
  for(const a of [0,pi/2]) mesh(toy,new T.BoxGeometry(.012,.024,.114),black,s*1.765,.84,-1.23).rotation.x=a;
}
// Keep the torso and limbs separate so the leg contours remain visible.
const tailEnd=4.46;
function profile(z){
  return Math.max(.001, Math.min(1,(tailEnd+z)/2.34));
}
mould(toy,base,(x,y,z)=>{
  x=Math.abs(x);
  const t=profile(z);
  const w=.074+1.292*t**.82, h=.081+.719*t;
  const front=Math.max(0,z+2.12);
  let d=egg(x/w,(y-h-.016)/h,front/.887)*h;
  d=-blend(-d,-(Math.abs(z+2.846)-1.614),.069);
  return Math.max(d,.012-y);
},108,-2.36);

const legs=[
  {x:1.67,z:-1.87,angle:1.28,hipX:1.31,hipZ:-2.035,height:.49},
  {x:1.087,z:-2.992,angle:1.565,hipX:.871,hipZ:-3.025,height:.364},
];
// A swept oval connects each shoulder to its paw. Leave clearance around
// the circular pivot for every angle of the moving jaw.
mould(toy,green,(x,y,z)=>{
  x=Math.abs(x);
  let d=10;
  for(const leg of legs){
    const dx=leg.x-leg.hipX, dz=leg.z-leg.hipZ;
    const u=x-leg.hipX, v=z-leg.hipZ;
    const t=T.MathUtils.clamp((u*dx+v*dz)/(dx*dx+dz*dz),0,1);
    const width=.372-.069*t;
    const limb=egg((u-t*dx)/width,(y-leg.height+t*(leg.height-.231))/(.339-.101*t),(v-t*dz)/width)*width;
    const paw=egg((x-leg.x)/.429,(y-.268)/.317,(z-leg.z)/.407)*.31;
    const knee=egg((u-.021)/.418,(y-leg.height)/.393,v/.366)*.364;
    d=Math.min(d,blend(blend(limb,knee,.089),paw,.108));
  }
  const pivot=Math.hypot(y-.84,z+1.23)-.463;
  return Math.max(.012-y,-blend(-d,pivot,.085));
},104,-1.75);
const gold=plastic(0xffbb25,.29), scaleGreen=plastic(0x279c2e);
for(const s of [-1,1])for(const leg of legs){
  const foot=new T.Group();
  foot.position.set(s*leg.x,0,leg.z);
  foot.rotation.y=s*leg.angle;
  toy.add(foot);
  for(const k of [-1,0,1]){
    const z=k===0?.314:.235;
    oval(foot,base,k*.231,.192,z,.171,.187,.195);
    oval(foot,gold,k*.231,.147,z+.15,.126,.143,.186);
  }
}
// Low rounded dorsal plates follow the changing slope of the back.
for(let j=0;j<7;j++){
  const z=-2.56-j*.262, t=profile(z), w=.074+1.292*t**.82;
  for(const k of [-1,0,1]){
    if(j>4&&k)continue;
    const x=k*w*.339, y=(.081+.719*t)*(1+Math.sqrt(1-(x/w)**2));
    const plate=mesh(toy,new RoundedBoxGeometry(.078+.248*t,.119+.186*t,.253,3,.046),k?green:scaleGreen,x,y+.015,z);
    plate.rotation.set(-.55,0,-k*.21);
  }
}
}
// An inset ceiling lets both rows interlock without covering the buttons.
mould(jaw,red,(x,y,z)=>{
  const rim=footprint(x*1.117,(z-.12)*1.17);
  return -blend(-Math.max(rim,-z-(lion ? .69 : .31)),-(Math.abs(y-1.071)-.112),.082);
},82);
const upperGeo=new T.SphereGeometry(1,32,20);
const lowerGeo=new RoundedBoxGeometry(.354,.529,.298,6,.121);
const teeth=[];
for(let j=-6;j<=6;j++){
  const t=Math.abs(j),s=Math.sign(j);
  const x=(wide ? 1.146 : 1)*s*[0,.447,.847,1.137,1.273,1.303,1.303][t];
  const z=[2.059,2.013,1.862,1.567,1.163,.718,.271][t];
  const yaw=s*[0,.178,.527,.973,1.392,1.54,pi/2][t];
  const upper=mesh(jaw,upperGeo,white,x*(wide ? .794 : .735),1.039,z*.799);
  upper.rotation.y=yaw;
  upper.scale.set(wide ? .167 : .143,.244,.137);
  const tooth=mesh(toy,lowerGeo,white,x,.721,z);
  tooth.rotation.y=yaw;
  teeth.push(tooth);
}

// Walnut table with a stitched felt insert.
function felt(){
  const c=document.createElement('canvas');
  c.width=c.height=1024;
  const ctx=c.getContext('2d'), pixels=ctx.createImageData(1024,1024);
  for(let y=0;y<1024;y++)for(let x=0;x<1024;x++){
    const v=Math.random()*18-9;
    const i=4*(y*1024+x);
    pixels.data[i]=15+v;
    pixels.data[i+1]=98+v;
    pixels.data[i+2]=124+v;
    pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  const texture=new T.CanvasTexture(c);
  texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.repeat.set(3,3);
  return new T.MeshStandardMaterial({map:texture,roughness:.95});
}
const walnut=timber(), swim=cabin(scene,walnut);
mesh(scene,new T.CylinderGeometry(7.5,7.5,.45,128),walnut,0,-.254,0);
for(const r of [7.03,7.11]){
  mesh(scene,new T.TorusGeometry(r,.014,6,192),plastic(0xe4ac61,.37,.59),0,-.027,0).rotation.x=pi/2;
}
for(const y of [-.161,-.342]){
  mesh(scene,new T.TorusGeometry(7.49,.025,8,144),plastic(0xc58b45,.4,.59),0,y,0).rotation.x=pi/2;
}
mesh(scene,new T.TorusGeometry(7.428,.094,12,144),walnut,0,-.116,0).rotation.x=pi/2;
mesh(scene,new T.CylinderGeometry(4.16,4.16,.035,128),felt(),0,-.018,0);
for(const r of [3.98,4.055])
  mesh(scene,new T.TorusGeometry(r,.008,6,192),plastic(0xc69b58,.56,.25),0,.002,0).rotation.x=pi/2;
const shadowCanvas=document.createElement('canvas');
shadowCanvas.width=shadowCanvas.height=256;
const brush=shadowCanvas.getContext('2d');
const gradient=brush.createRadialGradient(128,128,45,128,128,128);
gradient.addColorStop(0,'#000b');
gradient.addColorStop(.64,'#0006');
gradient.addColorStop(1,'#0000');
brush.fillStyle=gradient;
brush.fillRect(0,0,256,256);
mesh(scene,new T.PlaneGeometry(5.65,8.52),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas), transparent:true, depthWrite:false}),0,.003,0).rotation.x=-pi/2;
// Small freehand ripples embroidered on the mat, clear of the teeth.
const rippleThread=plastic(0x67bed2,.83);
for(const s of [-1,1])for(const offset of [-1.25,1.3]){
  for(let j=0;j<2;j++){
    const points=[];
    for(let i=0;i<=30;i++){
      const u=i/30;
      points.push(new T.Vector3(s*(2.63+u*(j ? .47 : .77)+j*.16),.006,offset+j*.128+.042*Math.sin(u*pi*3)));
    }
    const ripple=mesh(scene,new T.TubeGeometry(new T.CatmullRomCurve3(points),32,.012,6,false),rippleThread);
    ripple.castShadow=false;
  }
}
const controls=new OrbitControls(camera,renderer.domElement);
controls.enablePan=false;
controls.maxPolarAngle=pi*.482;
controls.minDistance=5;
controls.maxDistance=14.85;
const params=new URLSearchParams(location.search);
const change=document.querySelector('#animal');
change.textContent=lion?'Löwe ⇄':bear?'Bär ⇄':'Krokodil ⇄';
change.title=lion?'Zum Bären wechseln':bear?'Zum Krokodil wechseln':'Zum Löwen wechseln';
change.setAttribute('aria-label',change.title);
change.onclick=()=>{
  const url=new URL(location.href);
  url.searchParams.set('animal',lion?'bear':bear?'croco':'lion');
  location.assign(url.href);
};
if(wide){
  document.title=(lion?'Löwendoc':'Bärendoc')+' · Tabletop';
  document.querySelector('.mascot').innerHTML=`<g stroke="#3b1b16" stroke-width="3" fill="#bb642e">
  <circle cx="20" cy="24" r="15"/><circle cx="80" cy="24" r="15"/>
  <path d="M9 49Q8 10 50 10Q92 10 91 49Q91 81 50 80Q9 81 9 49Z"/>
  <ellipse cx="50" cy="55" rx="26" ry="19" fill="#ffce88"/>
  <g fill="#321b19"><circle cx="32" cy="36" r="5"/><circle cx="68" cy="36" r="5"/><ellipse cx="50" cy="48" rx="9" ry="6"/></g>
  <path d="M50 52v7M38 59q6 8 12 0q6 8 12 0" fill="none"/></g>`;
  if(lion){
    const icon=document.querySelector('.mascot');
    icon.innerHTML=icon.innerHTML.replace('#bb642e','#ffbc25').replace('#ffce88','#ffdb62');
    icon.insertAdjacentHTML('afterbegin','<path fill="#863421" stroke="#481b10" stroke-width="3" d="M50 1L62 6 76 3 82 13 95 18 94 32 99 44 93 55 95 69 80 74 71 86 55 83 44 89 32 82 17 84 14 71 3 66 6 52 1 43 6 29 5 17 20 13 26 3 40 6Z"/>');
  }
  const rules=document.querySelector('#book');
  rules.innerHTML=rules.innerHTML.replace('das Krokodil',lion?'der Löwe':'der Bär');
}
if(params.has('clean'))document.body.classList.add('clean');
let overhead=false, dirty=true;
function home(top=false){
  overhead=top;
  const view=document.querySelector('#view'), label=top?'Schrägansicht':'Draufsicht';
  view.querySelector('span').textContent=label;
  view.setAttribute('aria-label',label);
  view.setAttribute('aria-pressed',String(top));
  view.title=label+' (T)';
  controls.target.set(0,top ? .7 : 1.54,top ? 0 : .18);
  const dist=(top ? 14.6 : bear ? 13.35 : lion ? 13.68 : 14.4)*Math.max(innerHeight<550?1.29:innerHeight<850?1.09:1,.88/camera.aspect);
  camera.fov=2*Math.atan(Math.tan(37*pi/360)*Math.max(1,dist/controls.maxDistance))*180/pi;
  camera.updateProjectionMatrix();
  camera.position.set(...(top?[0,1,.001]:[bear ? .268 : lion ? -.285 : .694,bear ? .627 : lion ? .675 : .365,1])).normalize().multiplyScalar(dist).add(controls.target);
  controls.update();
}
function resize(){
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.setSize(innerWidth,innerHeight);
  home(overhead);
  dirty=true;
}
addEventListener('resize',resize);
resize();
const player=document.querySelector('#player'), hint=document.querySelector('#hint');
const ray=new T.Raycaster(), mouse=new T.Vector2(), canvas=renderer.domElement;
let trap,turn,lost,clicked,down,hover;
// Lift the upper jaw farther when looking straight down so it cannot hide the buttons.
function openAngle(){
  const rest=wide ? .558 : .646;
  return -rest-(1.34-rest)*(1-T.MathUtils.smoothstep(controls.getPolarAngle(),0,.9));
}
const banner=document.querySelector('header'), book=document.querySelector('#book');
document.querySelector('#rules').onclick=()=>book.showModal();
addEventListener('keydown',e=>{
  if(!book.open&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()==='t')home(!overhead);
});
function status(){
  const left=teeth.filter(t=>!t.userData.used).length;
  document.querySelector('#remaining').textContent=left+(left===1?' Zahn übrig':' Zähne übrig');
  banner.dataset.lost=String(lost);
  banner.dataset.turn=String(turn);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    banner.animate([{scale:'.96 1.03'},{scale:'1.03 .97'},{scale:'1'}],{duration:270});
}
const hand=new T.Group();
scene.add(hand);
const glove=plastic(0xffcc54,.42), cuff=plastic(0x1085aa);
const index=mesh(hand,new T.CapsuleGeometry(.145,1.39,10,24),glove,0,.108,.72);
index.rotation.x=pi/2-.133;
oval(hand,glove,.24,.31,1.99,.64,.321,.789);
for(let i=0;i<3;i++)
  oval(hand,glove,.29+.235*i,.235,1.49+.122*i,.162,.245,.391);
oval(hand,glove,-.294,.245,1.81,.194,.198,.427).rotation.y=-.43;
mesh(hand,new RoundedBoxGeometry(1.11,.726,.518,5,.205),cuff,.237,.352,2.669);
mesh(hand,new RoundedBoxGeometry(.953,.622,9,5,.24),plastic(0x085570),.237,.351,7.29);
function pointAt(t,press=0,retract=0){
  hand.visible=!!t;
  if(!t)return;
  t.getWorldPosition(hand.position);
  hand.position.y+=.411+.085*(1-press)+.38*retract;
  hand.rotation.y=t.rotation.y*.87;
  hand.translateZ(3.2*retract-.165*press);
  hand.scale.setScalar(1-T.MathUtils.smoothstep(retract,.53,1));
}

function reset(){
  hand.visible=false;
  trap=teeth[Math.floor(Math.random()*teeth.length)];
  lost=false;
  clicked=null;
  turn=1;
  hover=null;
  canvas.style.cursor='grab';
  for(const t of teeth){t.material=white;t.userData.used=false;t.position.y=.721}
  hinge.rotation.x=openAngle();
  status();
  player.textContent='Spieler 1';
  hint.textContent='Drücke einen Zahn';
  dirty=true;
}
reset();
if(params.get('pose')==='closed'){hinge.rotation.x=0;lost=true}
if(params.get('pose')==='top')home(true);
if(params.get('pose')==='back'){
  camera.position.set(-8.5,7,-6.9);
  controls.update();
}
document.querySelector('#view').onclick=()=>home(!overhead);
document.querySelector('#home').onclick=()=>home(false);
document.querySelector('#again').onclick=reset;
controls.addEventListener('change',()=>{if(hover||hand.visible&&!clicked)highlight(null);dirty=true});
function pick(e){
  if(lost||clicked)return null;
  mouse.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);
  ray.setFromCamera(mouse,camera);
  const t=ray.intersectObjects(toy.children,true)[0]?.object;
  return teeth.includes(t)&&!t.userData.used?t:null;
}
canvas.onpointerdown=e=>{down=[e.clientX,e.clientY]};
const focus=plastic(0xffed91);
function highlight(t){
  if(hover)hover.material=white;
  hover=t;
  if(!clicked)pointAt(t);
  if(t)t.material=focus;
  canvas.style.cursor=t?'none':'grab';
  dirty=true;
}
const mouthPlane=new T.Plane(new T.Vector3(0,1,0),-.97);
const aim=new T.Vector3();
canvas.onpointermove=e=>{
  if(e.buttons||clicked||lost||e.pointerType==='touch')return;
  const tooth=pick(e);
  highlight(tooth);
  if(tooth||!ray.ray.intersectPlane(mouthPlane,aim))return;
  if(aim.z<1.03||aim.z>3.32||Math.abs(aim.x)>1.65||Math.hypot(aim.x,Math.max(0,aim.z-1.72))>1.72)return;
  hand.visible=true;
  hand.position.copy(aim);
  hand.position.y=1.22;
  hand.rotation.y=T.MathUtils.clamp(Math.atan2(aim.x,aim.z-1.15),-1.36,1.36);
  hand.scale.setScalar(1);
  canvas.style.cursor='none';
};
canvas.onpointerleave=()=>{if(!clicked)highlight(null)};
canvas.onpointerup=e=>{
  if(e.button!==0||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
  const tooth=pick(e);
  highlight(null);
  if(!tooth)return;
  tooth.userData.used=true;
  pointAt(tooth);
  canvas.style.cursor='none';
  clicked={tooth,time:performance.now(),angle:hinge.rotation.x};
};
const calm=matchMedia('(prefers-reduced-motion: reduce)');
let lastSwim=-100;
function frame(now){
  const updateShadow=dirty||!!clicked;
  if(!calm.matches&&now-lastSwim>=48){swim(now*.001);lastSwim=now;dirty=true}
  if(clicked){
    const {tooth,time}=clicked, dt=Math.max(0,now-time);
    const press=T.MathUtils.smoothstep(dt,40,205);
    tooth.position.y=.721-.193*press;
    const bite=tooth===trap;
    const retract=T.MathUtils.smoothstep(dt,bite?710:225,bite?940:400);
    pointAt(tooth,press,retract);
    if(retract>=1){hand.visible=false;canvas.style.cursor='grab'}
    if(tooth===trap){
      const f=T.MathUtils.clamp((dt-227)/172,0,1);
      const stop=-.048-.056*(1-tooth.position.z/2.06);
      hinge.rotation.x=T.MathUtils.lerp(clicked.angle,stop,f*f);
      if(dt>399)hinge.rotation.x=stop*(1-retract)-.025*Math.sin(pi*T.MathUtils.clamp((dt-399)/127,0,1));
      if(dt>=940){
        lost=true;
        status();
        clicked=null;
        player.textContent='Zugeschnappt!';
        hint.textContent='Spieler '+turn+' hat verloren';
      }
    }else if(dt>=400){
      turn=3-turn;
      status();
      player.textContent='Spieler '+turn;
      clicked=null;
    }
    dirty=true;
  }
  if(!lost&&!clicked&&updateShadow)hinge.rotation.x=openAngle();
  if(dirty){
    const r=Math.hypot(camera.position.x,camera.position.z);
    const limit=10.12+4.9*T.MathUtils.smoothstep(camera.position.y,4.27,6.1);
    if(r>limit){camera.position.x*=limit/r;camera.position.z*=limit/r;camera.lookAt(controls.target)}
    renderer.shadowMap.needsUpdate=updateShadow;renderer.render(scene,camera);dirty=false}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Optional, locally generated underwater ambience. Start only on user request.
const soundButton=document.querySelector('#sea');
let audio, enabled=false;
function startCabinAudio(){
  const ctx=new AudioContext();
  const buffer=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate);
  const samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  const water=ctx.createBufferSource(), low=ctx.createBiquadFilter(), volume=ctx.createGain();
  water.buffer=buffer;water.loop=true;
  low.frequency.value=245;volume.gain.value=.14;
  water.connect(low).connect(volume).connect(ctx.destination);water.start();
  let nextCreak=ctx.currentTime+9;
  setInterval(()=>{
    if(ctx.state!=='running')return;
    const t=ctx.currentTime, creak=t>nextCreak;
    if(creak)nextCreak=t+12+Math.random()*10;
    const osc=ctx.createOscillator(), gain=ctx.createGain();
    const pitch=creak?98:310+Math.random()*380;
    osc.type=creak?'triangle':'sine';
    osc.frequency.setValueAtTime(pitch,t);
    osc.frequency.exponentialRampToValueAtTime(pitch*(creak?1.32:1.75),t+(creak?.39:.085));
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(creak?.015:.009,t+(creak?.17:.009));
    gain.gain.exponentialRampToValueAtTime(.00001,t+(creak?.68:.16));
    osc.connect(gain).connect(ctx.destination);osc.start(t);osc.stop(t+.7);
  },2350);
  return ctx;
}
soundButton.onclick=()=>{
  audio??=startCabinAudio();
  enabled=!enabled;
  if(enabled)audio.resume();else audio.suspend();
  soundButton.setAttribute('aria-pressed',String(enabled));
  document.querySelector('#waves').setAttribute('d',enabled?'M16 8q4 4 0 8M19 5q7 7 0 14':'m16 9 6 6m0-6-6 6');
};
document.addEventListener('visibilitychange',()=>{
  if(enabled){if(document.hidden)audio.suspend();else audio.resume()}
});
