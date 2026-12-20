import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {nodes,edges,courts,goal,grove,refuges} from './rules.js'
export const colors=[0xd23d39,0x297ccc,0xdf9a15,0x168663]
const pi=Math.PI,s=Math.sin,c=Math.cos,oak=0x66371e,brass=0xe6b55e,iron=0x384556,cream=0xffe6af,stone=0xbeb49a,roof=0x284970
let seed=915
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
function group(p,x=0,y=0,z=0){
  const g=new T.Group();p.add(g);g.position.set(x,y,z);return g
}
const mats=new Map()
function mesh(p,geo,color,x,y,z){
  if(typeof color==='number'){
    if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.72}))
    color=mats.get(color)
  }
  const m=new T.Mesh(geo,color);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;p.add(m);return m
}
const cube=new T.BoxGeometry(),rock=new T.DodecahedronGeometry(1)
function box(p,col,x,y,z,w,h,d){
  const a=mesh(p,cube,col,x,y,z);a.scale.set(w,h,d);return a
}
function lump(p,col,x,y,z,r,h=r){
  const a=mesh(p,rock,col,x,y,z);a.scale.set(r,h,r);return a
}
function cyl(p,col,x,y,z,r,h,b=r,n=16){
  return mesh(p,new T.CylinderGeometry(r,b,h,n),col,x,y,z)
}
function batch(g){
  g.updateWorldMatrix(true,true)
  const inv=g.matrixWorld.clone().invert(),geos=[],pieces=[]
  g.traverse(o=>{
    if(!o.isMesh||o.material.map)return
    const a=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
    a.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
    const rgb=new Float32Array(3*a.attributes.position.count)
    for(let i=0;i<rgb.length;i+=3)o.material.color.toArray(rgb,i)
    a.setAttribute('color',new T.BufferAttribute(rgb,3));geos.push(a);pieces.push(o)
  })
  for(const o of pieces)o.removeFromParent()
  mesh(g,mergeGeometries(geos),new T.MeshStandardMaterial({vertexColors:true,roughness:.74}),0,0,0)
  return g
}
function surface(draw){
  const cv=document.createElement('canvas');cv.width=2560;cv.height=1792
  const p=cv.getContext('2d');p.translate(1280,896);p.scale(116,116)
  draw(p)
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return new T.MeshStandardMaterial({map})
}
function terrain(p){
  const mat=surface(ctx=>{
    ctx.fillStyle='#809849';ctx.fillRect(-12,-9,24,18)
    for(let j=0;j<8000;j++){
      ctx.fillStyle=['#aace5830','#3a682820','#e6ce5820','#24583218'][j%4]
      ctx.beginPath();ctx.arc(rand()*22-11,rand()*16-8,.08+rand()*.45,0,2*pi);ctx.fill()
    }
    for(let i=0;i<47000;i++){
      ctx.fillStyle=i%2?'#f2df7952':'#12391b46';ctx.fillRect(rand()*22-11,rand()*16-8,.017,.03+rand()*.045)
    }
    function stroke(path,w,col){
      ctx.strokeStyle=col;ctx.lineWidth=w;ctx.lineCap='round';ctx.stroke(path)
    }
    const river=new Path2D()
    const wave=x=>.27*s(pi*x/3)+.085*s(3*x)
    for(let x=-12;x<12;x+=.05)river.lineTo(x,wave(x))
    for(const [w,col] of [[1.82,'#556e32'],[1.65,'#d0af70'],[1.46,'#96dcd3'],[1.34,'#49b6b5'],[1.12,'#218da5'],[.76,'#227c99']])stroke(river,w,col)
    for(let j=0;j<650;j++){
      const x=rand()*22-11,y=wave(x)+rand()*1.25-.625
      ctx.fillStyle='#c9fff974';ctx.fillRect(x,y,.06+rand()*.21,.014)
    }
    for(const [i,j] of edges){
      const a=nodes[i],b=nodes[j]
      if(a.z===0||b.z===0)continue
      const road=new Path2D();road.moveTo(a.x,a.z);road.lineTo(b.x,b.z)
      stroke(road,.52,'#79522e77');stroke(road,.41,'#cdab70');stroke(road,.31,'#ebcf92')
      for(let k=0;k<32;k++){
        const f=rand();ctx.fillStyle='#99643c66'
        ctx.fillRect(a.x+(b.x-a.x)*f+rand()*.28-.14,a.z+(b.z-a.z)*f+rand()*.28-.14,.027,.027)
      }
    }
  })
  mesh(p,new T.PlaneGeometry(22.07,15.45),mat,0,0,0).rotation.x=-pi/2
}
function flag(p,x,y,z,col){
  cyl(p,oak,x,y+.5,z,.028,1)
  lump(p,brass,x,y+1,z,.065)
  const g=group(p,x,y+.78,z)
  for(let i=0;i<10;i++)box(g,col,.034+i*.066,.055*s(i*.65),.058*s(i*.65),.074,.34-i*.014,.035)
}
function tower(p,x,z,h){
  cyl(p,stone,x,h/2,z,.49,h,.61,12)
  for(const t of [.18,h*.72,h-.14])cyl(p,0x968771,x,t,z,.59,.11)
  cyl(p,cream,x,h,z,.56,.16)
  for(let i=0;i<8;i++){
    const a=i*pi/4
    box(p,0x283241,x+.525*s(a),h*.67,z+.525*c(a),.11,.32,.065).rotation.y=a
    box(p,stone,x+.48*s(a),h+.12,z+.48*c(a),.19,.25,.16).rotation.y=a
  }
  cyl(p,roof,x,h+.68,z,.036,1.26,.62,8);lump(p,brass,x,h+1.32,z,.082)
}
function castle(p){
  const g=group(p,0,0,-6.76)
  box(g,stone,0,.68,0,3.8,1.36,.71)
  box(g,0x302623,0,.44,.364,.99,.88,.04)
  cyl(g,0x302623,0,.88,.367,.49,.041).rotation.x=pi/2
  for(let i=-3;i<=3;i++)box(g,cream,i*.49,1.47,0,.32,.31,.74)
  for(const k of [-1,1]){
    tower(g,k*1.63,.18,1.64);tower(g,k*.77,-.44,2.24)
    box(g,0xac292a,k*.79,.94,.4,.32,.77,.066)
    box(g,brass,k*.79,1,.44,.14,.14,.03).rotation.z=pi/4
  }
  tower(g,0,-.55,2.93);flag(g,0,4.2,-.55,0xd03129)
}
function cottage(p,x,z,q,a){
  const g=group(p,x,0,z);g.scale.setScalar(q);g.rotation.y=a
  box(g,0xffd692,0,.44,0,1.28,.88,1)
  for(const k of [-1,1]){
    box(g,oak,k*.58,.44,.51,.09,.92,.07)
    box(g,0x923622,k*.36,1.12,0,.98,.14,1.34).rotation.z=-k*.67
  }
  box(g,oak,0,.8,.514,1.33,.12,.08)
  box(g,oak,-.24,.32,.52,.33,.64,.06)
  box(g,0x403338,.29,.49,.52,.29,.33,.06)
  box(g,0xffb52c,.29,.49,.56,.2,.24,.02)
  box(g,stone,.42,1.22,-.21,.2,.78,.22)
  box(g,oak,.42,1.6,-.21,.27,.11,.29)
}
function woods(p,x,z,q){
  cyl(p,oak,x,.32*q,z,.095*q,.64*q)
  if(rand()<.68){
    for(let i=0;i<3;i++)cyl(p,[0x174f40,0x236749,0x398056][i],x,(.7+i*.36)*q,z,.016,.98*q,(.56-.09*i)*q,8)
  }else{
    const col=[0xca5723,0xda8b21,0x8eac32][Math.floor(rand()*3)]
    for(let i=0;i<4;i++)lump(p,col,x+.28*s(i*2)*q,(.88+i*.13)*q,z+.26*c(i*2)*q,.48*q)
  }
}
function landscape(scene){
  const g=group(scene)
  for(const [y,w,h,col] of [[-.58,22.94,.52,0x3c211a],[-.34,22.83,.08,brass],[-.22,22.72,.22,oak],[-.09,22.33,.08,brass],[-.04,22.2,.07,0x355328]]){
    mesh(g,new RoundedBoxGeometry(w,h,w-6.64,2,.13),col,0,y,0)
  }
  terrain(g);castle(g)
  for(const k of [-1,1]){
    for(let i=0;i<10;i++){
      const x=k*(4.16+rand()*5.45),z=-6.66+rand()*.66,h=.96+rand()*1.46
      cyl(g,0x79796a,x,h/2,z,.02,h,1.23,6)
      cyl(g,0xf2e5bf,x,h*.865,z,.025,h*.29,.37,6)
    }
    for(const [x,z,r] of [[8.9,-4.75,.95],[7.94,-3.48,.68],[9.78,-2.16,.94],[4.73,-5.6,.47],[9.51,2.46,.92],[9.8,4.41,.63],[5.13,3.05,.39],[6.22,-5.29,.49]]){
      for(let i=0;i<9;i++)woods(g,k*(x+(rand()-.5)*1.95*r),z+(rand()-.5)*1.61*r,r*(.58+rand()*.72))
    }
    for(const [x,z,q] of [[8.04,-1.88,.8],[9.09,-1.4,.64],[5,-2.63,.53],[1.42,3.03,.54],[3.89,2.98,.49],[9.98,5.58,.51]])cottage(g,k*x,z,q,k*.35)
    for(let i=0;i<65;i++){
      const x=rand()*10.8
      if(Math.abs(x-6)<.66||x<.66)continue
      lump(g,rand()<.5?0x918976:0xc2b286,k*x,.036,k*.27*s(pi*x/3)+(rand()<.5?1:-1)*.84,.045+rand()*.13)
    }
  }
  for(const x of [-6,0,6]){
    for(let j=-5;j<=5;j++)box(g,j%2?oak:0x9f6135,x,.034,j*.202,1.08,.085,.19)
    for(const k of [-1,1]){
      box(g,oak,x+k*.52,.24,0,.088,.085,2.29)
      for(let j=-1;j<=1;j++){
        box(g,oak,x+k*.52,.17,j*1.02,.13,.43,.13)
        lump(g,brass,x+k*.52,.39,j*1.02,.087)
      }
    }
  }
  for(const k of [-1,1]){
    const mill=group(g,k*6.37,0,3.05)
    cyl(mill,cream,0,.49,0,.29,.98,.44,10)
    cyl(mill,0x913520,0,1.22,0,.04,.56,.47,10)
    box(mill,oak,0,.25,.365,.21,.45,.06)
    const hub=group(mill,0,1,.43)
    hub.rotation.z=k*.61
    for(let i=0;i<4;i++){
      const blade=group(hub);blade.rotation.z=pi*i/2
      box(blade,oak,0,.45,0,.054,.91,.057)
      box(blade,0xffe6aa,.093,.56,-.01,.145,.59,.041)
    }
    lump(hub,brass,0,0,.05,.106)
    for(let j=0;j<7;j++){
      const r=rand()*.19+.08
      lump(g,0x727461,k*(6.6+rand()*2.2),.04,4.96+rand()*.29,r,.12)
    }
    const wall=group(g,k*3.59,0,-6.05)
    box(wall,stone,0,.35,0,3.26,.7,.33)
    for(let i=-5;i<=5;i++)box(wall,0xddcba4,i*.31,.79,0,.18,.18,.34)
    for(const j of [-1,1])cyl(wall,0xafa384,j*1.61,.56,0,.285,1.12,.33,8)
  }
  for(const [i,x] of courts.entries()){
    box(g,oak,x,.028,6.21,4.54,.12,1.65)
    box(g,brass,x,.099,6.21,4.42,.04,1.52)
    box(g,colors[i],x,.126,6.21,4.34,.04,1.43)
    flag(g,x-1.99,.16,5.68,colors[i])
  }
  batch(g)
  const desk=surface(ctx=>{
    ctx.fillStyle='#302123';ctx.fillRect(-12,-9,24,18)
    for(let i=0;i<7000;i++){
      const x=rand()*24-12,z=rand()*18-9
      ctx.fillStyle=i%2?'#10080b41':'#d783500e';ctx.fillRect(x,z,.1+rand()*6,.002+rand()*.012)
    }
    for(let j=-8;j<9;j++){ctx.fillStyle='#130d10';ctx.fillRect(-12,j,24,.024)}
  })
  mesh(scene,new T.PlaneGeometry(82,58),desk,0,-.9,0).rotation.x=-pi/2
}
function knight(scene,h){
  const g=group(scene),col=colors[h]
  cyl(g,0x231e21,0,.053,0,.31,.106,.34)
  cyl(g,brass,0,.122,0,.298,.05)
  cyl(g,col,0,.31,0,.18,.38,.284)
  cyl(g,brass,0,.49,0,.21,.057)
  cyl(g,0xc0c6c7,0,.654,0,.206,.28,.196)
  lump(g,0xe3e6df,0,.78,0,.21,.137)
  box(g,0x142232,0,.688,.18,.302,.073,.061)
  box(g,brass,0,.652,.218,.042,.192,.032)
  lump(g,col,.061,.975,0,.138,.153)
  lump(g,col,.193,1.015,0,.123,.093)
  for(const k of [-1,1])lump(g,iron,k*.21,.41,0,.102)
  box(g,col,-.11,.339,.244,.268,.256,.068)
  box(g,cream,-.11,.339,.287,.126,.126,.024).rotation.z=pi/4
  return batch(g)
}
function fence(scene){
  const g=group(scene)
  for(let i=-1;i<=1;i++){
    box(g,0x622816,i*.224,.379,0,.206,.69,.34)
    cyl(g,0xc08345,i*.224,.811,0,.006,.192,.165,4).rotation.y=pi/4
  }
  for(const k of [-1,1]){
    box(g,iron,0,.28+k*.18,0,.81,.11,.41)
    box(g,0xffcb63,0,.41,.23,.118,.788,.057).rotation.z=k*.85
  }
  cyl(g,0x992d21,0,.078,0,.443,.156)
  return batch(g)
}
export function world(canvas,onPick){
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,120)
  const sun=new T.DirectionalLight(0xffe4bd,2.38)
  sun.position.set(-8,18,8);sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:.1,far:55})
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.018;sun.shadow.bias=-.00013
  scene.add(sun,new T.HemisphereLight(0xfff9ee,0xc2bccb,1.71))
  landscape(scene)
  const tiles=nodes.map(({x,z},i)=>{
    const y=z===0?.077:0
    const base=group(scene,x,y,z)
    const r=i===goal?.56:.399
    cyl(base,oak,0,.062,0,r,.12,r+.03,32)
    cyl(base,brass,0,.14,0,r,.06,r,32)
    const top=cyl(base,i===goal?0xffbe37:0x33403b,0,.179,0,r-.066,.028,r-.066,32)
    const ring=mesh(base,new T.TorusGeometry(r+.055,.057,8,32),new T.MeshBasicMaterial({color:0xffe566}),0,.18,0)
    ring.rotation.x=pi/2;ring.visible=false
    box(base,i===goal?oak:0xffecb2,0,.202,0,i===goal?.34:.105,.015,i===goal?.34:.105).rotation.y=pi/4
    return {base,top,ring}
  })
  const men=colors.map((_,i)=>Array.from({length:5},()=>knight(scene,i)))
  const blocks=Array.from({length:11},()=>fence(scene))
  const draw=()=>renderer.render(scene,camera)
  let zoom=1,angle=0,tilt=.933,pan=new T.Vector3(),targets=[]
  function resize(){
    const w=innerWidth,h=innerHeight,ratio=w/h
    renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(w,h,false)
    const pad=w<650?176:142
    const height=Math.max((17.16+Math.abs(s(angle))*9)*h/Math.max(h*.58,h-pad),24/ratio)/zoom
    Object.assign(camera,{top:height/2,bottom:-height/2,left:-height*ratio/2,right:height*ratio/2})
    camera.position.set(40*s(angle)*c(tilt),40*s(tilt),40*c(angle)*c(tilt)).add(pan)
    camera.position.z-=1.06;camera.lookAt(pan.x,0,pan.z-1.06);camera.updateProjectionMatrix();draw()
  }
  function position(g,p){
    if(p.at<0)return new T.Vector3(courts[p.h]+(p.slot-(g.fast?1.5:2))*.78,.15,6.32)
    const {x,z}=nodes[p.at],a=new T.Vector3(x,z===0?.27:.2,z)
    if(p.at===grove&&g.fast)a.y+=g.men.filter(m=>m.at===grove).indexOf(p)*1.07
    return a
  }
  const toy=p=>men[p.h][p.slot]
  const safe=new T.MeshStandardMaterial({color:0x209bf1}),village=new T.MeshStandardMaterial({color:0xcf8132}),forest=new T.MeshStandardMaterial({color:0x62bd39})
  function sync(g,allowed,selectable,chosen){
    targets=[]
    for(const o of men.flat())o.visible=false
    for(const b of blocks)b.visible=false
    tiles.forEach(({base,top,ring},i)=>{
      const active=allowed.has(i)
      ring.visible=active
      top.material=g.fast&&refuges.has(i)?safe:g.fast&&i===grove?forest:g.fast&&nodes[i].zone==="village"?village:mats.get(i===goal?0xffbe37:0x33403b)
      if(active)targets.push([base,i])
    })
    for(const p of g.men){
      const o=toy(p)
      o.visible=true;o.position.copy(position(g,p))
      o.scale.setScalar(chosen===p?1.14:1)
      if(chosen===p)o.position.y+=.19
      if(selectable.includes(p)||allowed.has(p.at))targets.push([o,allowed.has(p.at)?p.at:p])
    }
    let j=0
    for(const k of g.blocks){
      const b=blocks[j++];b.visible=true;b.position.copy(tiles[k].base.position);b.position.y+=.2
      if(allowed.has(k))targets.push([b,k])
    }
    draw()
  }
  const ray=new T.Raycaster()
  function pick(e){
    ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera)
    let nearest=Infinity,result
    for(const [o,id] of targets){
      const d=ray.intersectObject(o,true)[0]?.distance
      if(d<nearest){nearest=d;result=id}
    }
    return result
  }
  let drag
  canvas.onpointerdown=e=>{drag={x:e.x,y:e.y,a:angle,b:tilt,p:pan.clone()};canvas.setPointerCapture(e.pointerId)}
  canvas.onpointermove=e=>{
    if(!drag){canvas.style.cursor=pick(e)!==undefined?'pointer':'grab';return}
    const dx=e.x-drag.x,dy=e.y-drag.y
    if(Math.hypot(dx,dy)<5)return
    drag.moved=true
    if(zoom>1){
      const k=(camera.top-camera.bottom)/innerHeight
      pan.set(drag.p.x-k*(dx*c(angle)+dy*s(angle)/s(tilt)),0,drag.p.z+k*(dx*s(angle)-dy*c(angle)/s(tilt)))
      pan.x=T.MathUtils.clamp(pan.x,-9,9);pan.z=T.MathUtils.clamp(pan.z,-6,6)
    }else{
      angle=drag.a-dx*.006;tilt=T.MathUtils.clamp(drag.b+dy*.005,.54,1.54)
    }
    resize()
  }
  canvas.onpointerup=e=>{if(drag&&!drag.moved)onPick(pick(e));drag=null}
  canvas.onpointercancel=()=>{drag=null}
  function magnify(step){zoom=T.MathUtils.clamp(zoom+step,1,3.8);if(zoom===1)pan.set(0,0,0);resize()}
  canvas.onwheel=e=>{e.preventDefault();magnify(-e.deltaY*.002)}
  addEventListener('resize',resize);resize()
  return {sync,magnify,home(){angle=0;tilt=.933;zoom=1;pan.set(0,0,0);resize()},
    async walk(g,p,path){
      if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
      const o=toy(p)
      for(const k of path){
        const from=o.position.clone(),to=position(g,{...p,at:k})
        to.y=nodes[k].z===0?.27:.2
        await new Promise(resolve=>{
          const start=performance.now()
          function step(now){
            const u=Math.min(1,(now-start)/183)
            o.position.lerpVectors(from,to,u);o.position.y+=.55*s(pi*u);draw()
            if(u<1)requestAnimationFrame(step);else resolve()
          }
          requestAnimationFrame(step)
        })
      }
    }}
}
