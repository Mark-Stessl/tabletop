import {paintShield} from './arms.js'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {entries,nodes,edges,courts,goal,grove,refuges} from './rules.js'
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
  const base=z<0?1.595:0
  cyl(p,stone,x,(h+base)/2,z,.49,h-base,.61,12)
  for(const t of (base?[h-.14]:[.18,h*.72,h-.14]))cyl(p,0x968771,x,t,z,.59,.11)
  cyl(p,cream,x,h,z,.56,.16)
  for(let i=0;i<8;i++){
    const a=i*pi/4
    box(p,0x283241,x+.525*s(a),(base?base+(h-base)*.46:h*.67),z+.525*c(a),.11,base?.21:.32,.065).rotation.y=a
    box(p,stone,x+.48*s(a),h+.12,z+.48*c(a),.19,.25,.16).rotation.y=a
  }
  cyl(p,roof,x,h+.86,z,.036,1.26,.62,8);lump(p,brass,x,h+1.5,z,.082)
}
const ashlar=[0xb6a789,0xd3c2a1,0xc0ad90,0xcab99b,0xb7ac98]
function curtain(p,x,z,w,rows){
  const g=group(p,x,0,z),h=rows*.2
  box(g,0x776b5e,0,h/2,0,w,h,.35)
  for(let row=0;row<rows;row++){
    const step=w/Math.round(w/.44)
    let a=-w/2
    while(a<w/2-.001){
      const b=Math.min(w/2,a+step*(row%2&&a===-w/2?.5:1))
      box(g,ashlar[Math.floor(rand()*5)],(a+b)/2,.1+row*.2,0,b-a-.013,.187,.39+rand()*.026)
      a=b
    }
  }
  box(g,0x998365,0,.07,0,w+.025,.14,.475)
  box(g,0x92816d,0,h+.035,0,w+.03,.07,.45)
  box(g,0xe3cc9d,0,h+.11,0,w+.07,.084,.51)
  const n=Math.round(w/.44)
  for(let j=0;j<n;j++){
    const u=w*((j+.5)/n-.5)
    box(g,stone,u,h+.29,0,.24,.28,.39)
    box(g,0xe3cfaa,u,h+.45,0,.27,.059,.42)
  }
}
function castle(p){
  const g=group(p,0,0,-7.03)
  curtain(g,0,0,4.76,8)
  // Recessed gate with individual oak boards, iron straps and arch stones.
  for(let j=-5;j<=5;j++){
    const x=j*.089,h=.879+Math.sqrt(.49**2-x*x)
    box(g,0x402620,x,h/2,.235,.085,h,.05)
  }
  for(const k of [-1,1]){
    for(let i=0;i<5;i++)box(g,ashlar[i],k*.579,.09+.18*i,.279,.188,.17,.148)
    for(const y of [.23,.7,.98]){
      box(g,0x2a292c,k*.251,y,.28,.396,.063,.029)
      for(const x of [.113,.401])lump(g,brass,k*x,y,.3,.022)
    }
    mesh(g,new T.TorusGeometry(.065,.017,6,12),brass,k*.105,.49,.307)
    tower(g,k*2.39,.5,1.64);tower(g,k*1.275,-.07,2.14)
    box(g,0xa31f2a,k*1.04,1.04,.268,.42,.89,.064)
    box(g,brass,k*1.04,1.48,.31,.52,.056,.067)
    box(g,brass,k*1.04,1.09,.31,.17,.17,.029).rotation.z=pi/4
    box(g,brass,k*1.04,.64,.31,.42,.035,.028)
    for(let j=0;j<2;j++)box(g,0x393232,k*(1.46+j*.285),1.01,.22,.076,.36,.04)
    const wing=group(p,k*4.23,0,-6.27)
    curtain(wing,0,0,3.04,4)
    for(const u of [-.79,.23,1.03]){
      box(wing,0x9d8c74,k*u,.411,.22,.18,.822,.179)
      box(wing,0xdec89e,k*u,.842,.22,.23,.087,.194)
    }
    for(const u of [-.29,.64])box(wing,0x352f28,k*u,.495,.21,.062,.27,.019)
    cyl(wing,stone,k*1.51,.61,0,.354,1.22,.42,12)
    cyl(wing,0x837762,k*1.51,1.16,0,.422,.093)
    cyl(wing,cream,k*1.51,1.25,0,.438,.098)
    for(let j=0;j<8;j++){
      const a=j*pi/4
      box(wing,stone,k*1.51+.35*s(a),1.395,.35*c(a),.154,.2,.16).rotation.y=a
    }
  }
  for(let i=-5;i<=5;i++){
    const a=pi*i/11
    box(g,i?ashlar[(i+5)%5]:cream,.58*s(a),.89+.58*c(a),.274,.154,i?.195:.274,.17).rotation.z=-a
  }
  tower(g,0,-.07,2.74);flag(g,0,4.2,-.07,0xd03129)
}
function ridge(g,k){
  // Connected ridgeline. Keep the foothills behind the rear face of the parapet.
  const rockColors=[0x696b69,0x777e81,0x8e8a7b,0x6a737c,0x949790]
  for(let i=0;i<10;i++){
    const x=3.38+i*.764,z=-7.155+.068*rand()
    const height=[1.36,2.06,1.59,2.44,1.82,2.17,1.31,2.22,1.62,1.18][i]*(.88+.21*rand())
    const r=.68+rand()*.15
    const peak=group(g,k*x,0,z)
    peak.scale.z=.59
    const geo=new T.ConeGeometry(r,height,7,3)
    const pos=geo.attributes.position
    for(let j=0;j<pos.count;j++){
      const f=pos.getY(j)/height+.5
      pos.setX(j,pos.getX(j)+k*.144*f*f)
    }
    geo.computeVertexNormals()
    mesh(peak,geo,rockColors[i%5],0,height/2,0)
    if(height>1.45){
      const cone=cyl(peak,0xeee9d9,k*.12,height*.885,0,.005,height*.26,r*.263,7)
      cone.rotation.z=-k*.105
    }
    if(i>3){
      const foot=cyl(g,rockColors[(i+2)%5],k*(x+.24),.4,-6.47,.11,.8,.54,7)
      foot.rotation.y=i
    }
  }
}
function forestEdge(g,k){
  // Sample the groves with minimum spacing, reserving clearings for buildings and paths.
  const trees=[]
  for(const [x,z,w,d] of [[8.9,-4.47,3.66,2.58],[9.62,3.01,2.12,2.88],[4.42,-5.56,1.8,.43],[5.06,3.11,1.11,.7],[1.84,3.17,.71,.64],[10.23,-2.36,.62,.94]]){
    for(let i=0;i<170;i++){
      const a=x+(rand()-.5)*w,b=z+(rand()-.5)*d
      const q=(i<16?.66+rand()*.32:.28+rand()*.34)*Math.min(1,d*.94)
      if(a+.7*q>10.98||b-.7*q< -5.95||b+.7*q>4.77)continue
      if(nodes.some(n=>Math.hypot(n.x-k*a,n.z-b)<.68+.72*q))continue
      if(trees.some(t=>Math.hypot(t.a-a,t.b-b)<.69*(q+t.q)))continue
      if([[8.14,-1.86,.86],[9.4,-1.59,.68],[4.27,-2.64,.52],[3.86,3.04,.52],[6.37,3.05,.72]].some(([u,v,r])=>Math.hypot(u-a,v-b)<r+.71*q))continue
      trees.push({a,b,q})
      woods(g,k*a,b,q)
    }
  }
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
    ridge(g,k);forestEdge(g,k)
    for(const [x,z,q] of [[8.14,-1.86,.75],[9.4,-1.59,.61],[4.27,-2.64,.42],[3.86,3.04,.47],[10.22,5.08,.56]])cottage(g,k*x,z,q,k*.23)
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
    const mill=group(g,k*6.37,0,3.05);mill.scale.setScalar(.71)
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
      lump(g,0x727461,k*(8.28+rand()*.91),.04,4.96+rand()*.29,r,.12)
    }
  }
  for(const [i,x] of courts.entries()){
    box(g,oak,x,.028,6.21,4.54,.12,1.65)
    box(g,brass,x,.099,6.21,4.42,.04,1.52)
    box(g,colors[i],x,.126,6.21,4.34,.04,1.43)
    flag(g,x-2.04,.16,5.63,colors[i])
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
const arms=[]
function heraldry(g,h,w,x,y,z,flat=false){
  if(!arms[h]){
    const cv=document.createElement('canvas');cv.width=256;cv.height=312
    paintShield(cv.getContext('2d'),h)
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
    arms[h]=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
  }
  const o=mesh(g,new T.PlaneGeometry(w,w*1.22),arms[h],x,y,z)
  o.castShadow=false
  if(flat)o.rotation.x=-pi/2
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
  heraldry(g,h,.36,-.09,.375,.286)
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
    const h=entries.indexOf(i)
    const r=i===goal?.515:h>=0?.495:.399
    cyl(base,oak,0,.062,0,r,.12,r+.03,32)
    cyl(base,brass,0,.14,0,r,.06,r,32)
    const top=cyl(base,i===goal?0xffbe37:0x33403b,0,.179,0,r-.066,.028,r-.066,32)
    const ring=mesh(base,new T.TorusGeometry(r+.055,.057,8,32),new T.MeshBasicMaterial({color:0xffe566}),0,.18,0)
    ring.rotation.x=pi/2;ring.visible=false
    if(h>=0){
      heraldry(base,h,.57,0,.203,0,true)
      const chevron=group(scene,x,.048,z+.79)
      for(const side of [-1,1])box(chevron,colors[h],side*.118,0,0,.37,.056,.127).rotation.y=-side*.73
    }else box(base,i===goal?oak:0xffecb2,0,.202,0,i===goal?.34:.105,.015,i===goal?.34:.105).rotation.y=pi/4
    return {base,top,ring,h}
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
    if(p.at===grove&&g.fast)a.y+=g.men.filter(m=>m.at===grove).indexOf(p)*1.17
    return a
  }
  const toy=p=>men[p.h][p.slot]
  const safe=new T.MeshStandardMaterial({color:0x209bf1}),village=new T.MeshStandardMaterial({color:0xcf8132}),forest=new T.MeshStandardMaterial({color:0x62bd39})
  function sync(g,allowed,selectable,chosen){
    targets=[]
    for(const o of men.flat())o.visible=false
    for(const b of blocks)b.visible=false
    tiles.forEach(({base,top,ring,h},i)=>{
      const active=allowed.has(i)
      ring.visible=active
      top.material=h>=0?mats.get(colors[h]):g.fast&&refuges.has(i)?safe:g.fast&&i===grove?forest:g.fast&&nodes[i].zone==="village"?village:mats.get(i===goal?0xffbe37:0x33403b)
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
      const b=blocks[j++];b.userData.key=k;b.scale.setScalar(1);b.rotation.set(0,0,0);b.visible=true;b.position.copy(tiles[k].base.position);b.position.y+=.2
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
  const blade=group(scene)
  box(blade,0x382119,0,-.08,0,.088,.43,.09)
  box(blade,brass,0,.09,0,.52,.085,.12)
  box(blade,0xdbefff,0,.57,0,.143,.88,.072)
  box(blade,0x71879f,0,.57,.038,.03,.87,.01)
  cyl(blade,0xf5ffff,0,1.12,0,0,.23,.102,4).rotation.y=pi/4
  lump(blade,brass,0,-.29,0,.087)
  blade.visible=false
  const glint=new T.MeshBasicMaterial({color:0xffe17a})
  const bits=Array.from({length:18},(_,j)=>box(scene,j%3===0?glint:j%2?oak:brass,0,0,0,.1,.1,.1))
  bits.forEach(b=>b.visible=false)
  const ease=t=>t*t*(3-2*t)
  const clamp=t=>Math.max(0,Math.min(1,t))
  function animate(ms,fn){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){fn(1);return Promise.resolve()}
    return new Promise(resolve=>{
      const start=performance.now()
      function step(now){
        const t=clamp((now-start)/ms)
        fn(t);draw()
        if(t<1)requestAnimationFrame(step);else resolve()
      }
      requestAnimationFrame(step)
    })
  }
  function debris(p,t,wood){
    bits.forEach((b,j)=>{
      b.visible=t>0&&t<1
      if(!b.visible)return
      const a=j*2.4,r=(.52+.19*(j%5))*t
      b.position.set(p.x+s(a)*r,p.y+.41*(1-t)+(.51+.16*(j%4))*4*t*(1-t),p.z+c(a)*r)
      b.rotation.set(a+t*7,a+t*4,a)
      b.scale.set(wood?.11:.045,wood?.28:.19,wood?.078:.045).multiplyScalar(1-t*t)
    })
  }
  function target(k){
    return tiles[k].base.position.clone().add(new T.Vector3(0,.2,0))
  }
  async function strike(g,p,k,barrier,victim){
    const attacker=toy(p),other=barrier||toy(victim)
    const end=target(k),begin=attacker.position.clone()
    const dir=end.clone().sub(begin);dir.y=0;dir.normalize()
    const heading=Math.atan2(dir.x,dir.z)
    const contact=end.clone().addScaledVector(dir,barrier?-.61:-.78)
    const hit=end.clone().addScaledVector(dir,-.27)
    const home=victim?position(g,{...victim,at:-1}):null
    if(victim&&g.fast&&nodes[k].zone==='village'){
      home.copy(target(grove))
      home.y+=g.men.filter(m=>m!==p&&m.at===grove).length*1.17
    }
    await animate(barrier?790:1000,t=>{
      const approach=ease(clamp(t/.4)),after=clamp((t-.4)/.6)
      const advance=barrier?approach**2:approach
      attacker.position.lerpVectors(begin,contact,advance)
      attacker.position.y+=.16*s(pi*approach)
      attacker.rotation.y=heading*s(pi*Math.min(1,t*1.12))
      if(barrier){
        attacker.rotation.x=.32*s(pi*approach)-.19*s(pi*after)
        other.rotation.x=dir.z*after*1.5
        other.rotation.z=-dir.x*after*1.5
        other.position.copy(end).addScaledVector(dir,.4*after)
        other.scale.setScalar(1-ease(clamp(after*2.3)))
      }else{
        const sweep=ease(clamp((t-.15)/.41))
        blade.visible=t<.63
        blade.position.copy(attacker.position).addScaledVector(dir,.18)
        blade.position.y+=.68
        blade.rotation.set(0,heading,0)
        blade.rotateX(-.93+2.86*sweep)
        blade.rotateZ(-.46+.82*sweep)
        blade.scale.setScalar(Math.min(clamp(t*9),clamp((.63-t)*8)))
        other.position.lerpVectors(end,home,ease(after))
        other.position.y+=2.8*4*after*(1-after)
        other.rotation.z=2*pi*ease(after)
        other.scale.setScalar(1-.27*s(pi*after))
      }
      debris(hit,clamp(after*1.35),!!barrier)
      if(after>0){
        const u=ease(clamp((after-.3)/.7))
        attacker.position.lerpVectors(contact,end,u)
        attacker.position.y+=.22*s(pi*u)
      }
    })
    attacker.rotation.set(0,0,0);other.rotation.set(0,0,0)
    if(barrier)other.visible=false
  }
  return {sync,magnify,home(){angle=0;tilt=.933;zoom=1;pan.set(0,0,0);resize()},
    async place(k){
      const o=blocks.find(b=>!b.visible),end=target(k)
      o.visible=true;o.scale.setScalar(1);o.rotation.set(0,0,0)
      await animate(610,t=>{
        const fall=clamp(t/.69),bounce=clamp((t-.69)/.31)
        o.position.copy(end)
        o.position.y+=1.85*(1-fall*fall)+.145*s(pi*bounce)
        o.rotation.y=.56*(1-fall)
        o.scale.setScalar(.2+.8*ease(clamp(fall*1.6)))
        o.scale.y*=1-.14*s(pi*bounce)
        debris(end,bounce,true)
      })
    },
    async walk(g,p,path){
      const o=toy(p)
      o.scale.setScalar(1)
      for(const k of path){
        const victim=g.men.find(m=>m.at===k)
        const barrier=blocks.find(b=>b.visible&&b.userData.key===k)
        if(k===path.at(-1)&&(barrier||victim)){
          await strike(g,p,k,barrier,victim)
          return
        }
        const from=o.position.clone(),to=target(k)
        const stack=g.men.filter(m=>m.at===k).length
        to.y+=1.17*stack
        await animate(victim?360:190,u=>{
          o.position.lerpVectors(from,to,ease(u))
          o.position.y+=s(pi*u)*(.49+stack*.48)
        })
      }
    }}
}
