import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MarchingCubes } from 'three/examples/jsm/objects/MarchingCubes.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const scene = new T.Scene(), camera = new T.PerspectiveCamera(33, 1, .05, 80);
const renderer = new T.WebGLRenderer({ antialias: true });
document.body.prepend(renderer.domElement);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
scene.background = new T.Color(0x182926);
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
const green=plastic(0x76bd10), base=plastic(0x65ac0b), red=plastic(0xb80616), tongue=plastic(0xdb1427),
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
function mould(parent,mat,field,n=88){
  const grid = new MarchingCubes(n,mat,false,false,105000);
  grid.isolation=0;
  let idx=0;
  for(let k=0;k<n;k++)for(let j=0;j<n;j++)for(let i=0;i<n;i++)
    grid.field[idx++]=-field((i/n-.5)*5.6,(j/n-.5)*3.6+1.45,(k/n-.5)*5.6);
  grid.update();
  const geo=new T.BufferGeometry();
  for(const key of ['position','normal'])
    geo.setAttribute(key,new T.BufferAttribute(grid.geometry.attributes[key].array.slice(0,grid.count*3),3));
  geo.scale(2.8,1.8,2.8);
  geo.translate(0,1.45,0);
  grid.geometry.dispose();
  return mesh(parent,geo,mat);
}
const toy=new T.Group();
scene.add(toy);
const hinge=new T.Group(), jaw=new T.Group();
toy.add(hinge);
hinge.position.set(0,.84,-1.23);
hinge.add(jaw);
jaw.position.copy(hinge.position).negate();
function footprint(x,z) {
  return Math.pow(Math.pow(Math.abs(x)/1.62,3.15)+Math.pow(Math.abs(z-.06)/2.34,3.15),1/3.15)-1;
}
mould(toy,base,(x,y,z)=>-blend(-footprint(x,z),-(Math.abs(y-.284)-.276),.25));
mould(toy,red,(x,y,z)=>-blend(-footprint(x*1.024,z*1.017),-(Math.abs(y-.558)-.105),.085));
oval(toy,tongue,0,.643,.13,.95,.126,1.43);
oval(toy,red,0,.69,-1.29,1.32,.32,.61);
mould(jaw,green,(x,y,z)=>{
  x=Math.abs(x);
  const lip=.996-.49*Math.exp(-((z+1.27)**2)/.26)+.09*Math.exp(-((z+.23)**2)/.41);
  const top=1.537+.49/(1+Math.exp((z-.06)*4));
  let f=-blend(-footprint(x,z),-Math.max(lip-y,y-top),.205);
  f=blend(f,egg((x-.608)/.731,(y-1.961)/.96,(z+.83)/.983)*.8,.207);
  f=blend(f,egg((x-1.255)/.478,(y-1.31)/.676,(z+.84)/1.065)*.52,.17);
  for(let j=0;j<3;j++)
    f=blend(f,egg(x/(1.345-.086*j),(y-1.608+.049*j)/.154,(z-.643-.36*j)/.217)*.175,.071);
  f=blend(f,egg((x-.793)/.326,(y-1.427)/.266,(z-1.926)/.298)*.265,.096);
  return f;
},116);
for(const s of [-1,1]){
  const eye=new T.Group();
  eye.position.set(.602*s,2.326,.023);
  eye.rotation.x=-.438;
  eye.rotation.y=.126*s;
  jaw.add(eye);
  oval(eye,white,0,0,0,.519,.597,.152);
  oval(eye,blue,-s*.039,-.026,.108,.303,.391,.089);
  oval(eye,black,-s*.049,-.045,.161,.225,.312,.067);
  oval(eye,white,-.112,.105,.215,.059,.069,.021);
  oval(jaw,black,s*.793,1.53,2.159,.171,.089,.054).rotation.x=-.44;
  wheel(toy,base,s*1.562,.84,-1.23,.389,.286);
  wheel(toy,green,s*1.714,.84,-1.23,.313,.068);
  wheel(toy,steel,s*1.752,.84,-1.23,.088,.022);
  for(const a of [0,pi/2]) mesh(toy,new T.BoxGeometry(.012,.024,.114),black,s*1.765,.84,-1.23).rotation.x=a;
  for(const z of [-1.76,-.665]){
    oval(toy,base,s*1.724,.284,z,.555,.284,.447);
    for(let k=-1;k<=1;k++) oval(toy,green,s*(2.092-.084*Math.abs(k)),.178,z+k*.269,.232,.178,.177);
  }
}
// Inner palate behind the teeth, recessed when the lid closes.
oval(jaw,red,0,1.036,.32,1.045,.136,1.359);
for(let k=0;k<3;k++)oval(jaw,tongue,0,.926+.014*k,.317+k*.264,.66-.087*k,.035,.056);
const teeth=[];
for(let j=-6;j<=6;j++){
  const t=Math.abs(j),s=Math.sign(j);
  const x=s*[0,.447,.847,1.137,1.273,1.303,1.303][t];
  const z=[2.059,2.013,1.862,1.567,1.163,.718,.271][t];
  const yaw=s*[0,.178,.527,.973,1.392,1.54,pi/2][t];
  mesh(toy,new RoundedBoxGeometry(.411,.066,.358,4,.032),plastic(0x910718),x,.657,z).rotation.y=yaw;
  const tooth=mesh(toy,new RoundedBoxGeometry(.367,.529,.305,6,.138),white,x,.721,z);
  tooth.rotation.y=yaw;
  teeth.push(tooth);
}

// Walnut table with a stitched felt insert.
function surface(wood){
  const c=document.createElement('canvas');
  c.width=c.height=1024;
  const ctx=c.getContext('2d'), pixels=ctx.createImageData(1024,1024);
  for(let y=0;y<1024;y++)for(let x=0;x<1024;x++){
    const u=y+4*Math.sin(x*.014+y*.032)+2*Math.cos(x*.023+y*.05);
    const v=wood?Math.sin(u*.32)*7+Math.sin(u*.8)*4+Math.sin(u*.061)*9+Math.random()*9:Math.random()*18-9;
    const i=4*(y*1024+x);
    pixels.data[i]=(wood?126:22)+v;
    pixels.data[i+1]=(wood?70:82)+v;
    pixels.data[i+2]=(wood?38:74)+v;
    pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  const texture=new T.CanvasTexture(c);
  texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.repeat.set(3,3);
  return new T.MeshStandardMaterial({map:texture,roughness:wood ? .54 : .95});
}
mesh(scene,new T.CylinderGeometry(11,11,.45,128),surface(true),0,-.254,0);
mesh(scene,new T.CylinderGeometry(3.69,3.69,.035,128),surface(false),0,-.018,0);
for(const r of [3.51,3.584])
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
mesh(scene,new T.PlaneGeometry(5.32,6.12),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas), transparent:true, depthWrite:false}),0,.003,0).rotation.x=-pi/2;
const controls=new OrbitControls(camera,renderer.domElement);
controls.enablePan=false;
controls.maxPolarAngle=pi*.482;
controls.minDistance=5;
controls.maxDistance=23;
const params=new URLSearchParams(location.search);
if(params.has('clean'))document.body.classList.add('clean');
let overhead=false;
function home(top=false){
  overhead=top;
  document.querySelector('#view').textContent=top?'Schrägansicht':'Draufsicht';
  controls.target.set(0,top ? .7 : 1.55,top ? -.26 : 0);
  const dist=(top ? 13.85 : 11.3)*Math.max(1,.88/camera.aspect);
  camera.position.set(...(top?[0,1,.001]:[.54,.59,1])).normalize().multiplyScalar(dist).add(controls.target);
  controls.update();
}
function resize(){
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.setSize(innerWidth,innerHeight);
  home(overhead);
}
addEventListener('resize',resize);
resize();
const player=document.querySelector('#player'), hint=document.querySelector('#hint');
const ray=new T.Raycaster(), mouse=new T.Vector2(), canvas=renderer.domElement;
let trap,turn,lost,clicked,down,hover,dirty=true;
// Lift the upper jaw farther when looking straight down so it cannot hide the buttons.
function openAngle(){
  return -.54-.8*(1-T.MathUtils.smoothstep(controls.getPolarAngle(),0,.9));
}
function reset(){
  trap=teeth[Math.floor(Math.random()*teeth.length)];
  lost=false;
  clicked=null;
  turn=1;
  for(const t of teeth){t.userData.used=false;t.position.y=.721}
  hinge.rotation.x=openAngle();
  player.textContent='Spieler 1';
  hint.textContent='Drücke einen Zahn';
  dirty=true;
}
reset();
if(params.get('pose')==='closed'){hinge.rotation.x=0;lost=true}
if(params.get('pose')==='top')home(true);
document.querySelector('#view').onclick=()=>home(!overhead);
document.querySelector('#home').onclick=()=>home(false);
document.querySelector('#again').onclick=reset;
controls.addEventListener('change',()=>dirty=true);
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
  if(t)t.material=focus;
  canvas.style.cursor=t?'pointer':'grab';
  dirty=true;
}
canvas.onpointermove=e=>{if(!e.buttons)highlight(pick(e))};
canvas.onpointerleave=()=>highlight(null);
canvas.onpointerup=e=>{
  if(e.button!==0||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
  const tooth=pick(e);
  highlight(null);
  if(!tooth)return;
  tooth.userData.used=true;
  clicked={tooth,time:performance.now(),angle:hinge.rotation.x};
};
function frame(now){
  if(clicked){
    const {tooth,time}=clicked, dt=Math.max(0,now-time);
    tooth.position.y=.721-.346*T.MathUtils.smoothstep(dt,0,148);
    if(tooth===trap){
      const f=T.MathUtils.clamp((dt-155)/176,0,1);
      hinge.rotation.x=clicked.angle*(1-f*f);
      if(dt>331)hinge.rotation.x=-.034*Math.sin(pi*T.MathUtils.clamp((dt-331)/101,0,1));
      if(dt>=431){
        lost=true;
        clicked=null;
        player.textContent='Zugeschnappt!';
        hint.textContent='Spieler '+turn+' hat verloren';
      }
    }else if(dt>=180){
      turn=3-turn;
      player.textContent='Spieler '+turn;
      clicked=null;
    }
    dirty=true;
  }
  if(!lost&&!clicked&&dirty)hinge.rotation.x=openAngle();
  if(dirty){renderer.render(scene,camera);dirty=false}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
