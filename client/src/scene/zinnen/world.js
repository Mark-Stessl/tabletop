import {chamber} from './chamber.js'
import {paintShield} from './arms.js'
import * as T from 'three'
import {tableDie} from './die'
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
    if(!o.isMesh||o.material.map||o.material.isMeshBasicMaterial)return
    const a=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
    a.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
    const rgb=new Float32Array(3*a.attributes.position.count)
    for(let i=0;i<rgb.length;i+=3)o.material.color.toArray(rgb,i)
    if(!a.attributes.color)a.setAttribute('color',new T.BufferAttribute(rgb,3));geos.push(a);pieces.push(o)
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
function masonry(p,x,z,base,h,r,b){
  const rows=Math.round((h-base)/.165),step=(h-base)/rows
  cyl(p,0x897862,x,(base+h)/2,z,r-.018,h-base,b-.018,32)
  for(let i=0;i<rows;i++){
    const radius=b+(r-b)*i/rows
    for(let j=0;j<12;j++){
      const a=(j+.5*(i%2))*pi/6
      mesh(p,new T.CylinderGeometry(radius+(r-b)/rows,radius,step-.009,3,1,false,a,.51),
        ashlar[Math.floor(rand()*5)],x,base+(i+.5)*step,z)
    }
  }
  for(const [y,rad] of [[base+.044,b],[h-.065,r]]){
    cyl(p,0x98846a,x,y,z,rad+.033,.088)
    cyl(p,0xe3cd9f,x,y+.047,z,rad+.045,.035)
  }
  for(let i=0;i<8;i++){
    // Keep the wall junctions and the rear of the gatehouse blind.
    const clearSide=z===0?4:(x<0?1:7)
    if(i!==0 && (base || i!==clearSide))continue
    const a=pi*i/4,d=r+(b-r)*.4
    const frame=group(p,x+d*s(a),base+.59*(h-base),z+d*c(a))
    frame.rotation.y=a
    const t=Math.min(.32,(h-base)*.4)
    box(frame,0x272330,0,0,.009,.118,t,.035)
    box(frame,0xffbb55,0,.01,.03,.044,t*.68,.012)
    for(const k of [-1,1]){
      box(frame,0xdac296,k*.079,0,.02,.04,t,.052)
      box(frame,cream,0,k*t/2,.024,.22,.043,.073)
    }
  }
}
function tower(p,x,z,h){
  const base=z<0?1.595:0
  masonry(p,x,z,base,h,.49,base?.545:.58)
  cyl(p,cream,x,h,z,.56,.11)
  for(let i=0;i<12;i++){
    const a=i*pi/6
    box(p,stone,x+.48*s(a),h+.14,z+.48*c(a),.154,.18,.15).rotation.y=a
    box(p,0x927c61,x+.475*s(a),h-.148,z+.475*c(a),.092,.17,.126).rotation.y=a
  }
  for(let j=0;j<5;j++){
    const y=h+.222+j*.246,r=.61-j*.114
    cyl(p,0x182e4a,x,y,z,r,.042,r,12)
    cyl(p,[0x284970,0x30527a,0x305881,0x396088,0x406692][j],x,y+.143,z,r-.145,.25,r,12)
  }
  cyl(p,brass,x,h+1.43,z,.052,.09,.08)
  lump(p,brass,x,h+1.53,z,.083)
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
  // Paved walk behind a narrow, continuous parapet on the field side.
  const n=Math.round(w/.42),step=w/n
  box(g,0x806f60,0,h+.089,0,w,.038,.506)
  for(let j=0;j<n;j++){
    const u=step*(j+.5)-w/2
    box(g,0xa2947d,u,h+.114,-.065,step-.009,.024,.366)
    if(rows>4)continue // The gatehouse carries the three roofed keeps.
    box(g,ashlar[j%5],u,h+.18,.187,step-.004,.15,.137)
    box(g,0xdbc69e,u,h+.27,.187,step-.004,.03,.149)
    if(!j||j===n-1)continue
    for(let i=0;i<2;i++)box(g,ashlar[(j+i)%5],u,h+.336+i*.104,.187,step*.56,.102,.136)
    box(g,0xe2caa2,u,h+.509,.187,step*.59,.032,.151)
  }
}
// Curved, hollow parapet with a recessed standing platform.
function watchtower(p,x){
  const g=group(p,x,0,0)
  cyl(g,0x82715f,0,1.216,0,.435,.047,.406,32)
  cyl(g,0xdec399,0,1.256,0,.451,.034,.435,32)
  cyl(g,0x8c7965,0,1.278,0,.357,.017,.357,32)
  function course(a,span,y,height,inner,outer,color){
    const shape=new T.Shape()
    shape.absarc(0,0,outer,a,a+span,false)
    shape.absarc(0,0,inner,a+span,a,true)
    shape.closePath()
    const geo=new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,curveSegments:4})
    mesh(g,geo,color,0,y,0).rotation.x=-pi/2
  }
  for(let j=0;j<8;j++){
    const a=j*pi/4
    course(a-.392,.784,1.273,.126,.343,.447,ashlar[j%5])
    course(a-.392,.784,1.399,.027,.337,.451,0xdec399)
    course(a-.224,.448,1.426,.154,.343,.447,ashlar[(j+2)%5])
    course(a-.23,.46,1.58,.028,.335,.455,0xe6cfaa)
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
    masonry(wing,k*1.51,0,0,1.22,.354,.42)
    const banner=group(wing,k*.23,.524,.338)
    box(banner,0x972731,0,0,0,.274,.53,.034)
    box(banner,brass,0,.262,0,.37,.043,.055)
    box(banner,brass,0,.04,.021,.131,.131,.017).rotation.z=pi/4
    box(banner,brass,0,-.213,.021,.275,.023,.016)
    watchtower(wing,k*1.51)
  }
  for(let i=-5;i<=5;i++){
    const a=pi*i/11
    box(g,i?ashlar[(i+5)%5]:cream,.58*s(a),.89+.58*c(a),.274,.154,i?.195:.274,.17).rotation.z=-a
  }
  tower(g,0,-.07,2.74);flag(g,0,4.2,-.07,0xd03129)
}
// Each peak has a shared jagged snow line and asymmetric rock faces.
function crag(g,x,z,r,d,h){
  const rings=[],lean=(rand()-.5)*r*.93
  for(let i=0;i<10;i++){
    const a=i*pi/5,q=.68+rand()*.32
    rings.push([0,.36,.61,.8,1].map((level,j)=>{
      const v=j&&j<4?level+(rand()-.5)*.182:level
      const u=(1-v)**.76*q*(.78+rand()*.22)
      return [x+lean*v+r*u*s(a),h*v,z+d*u*c(a)]
    }))
  }
  const pos=[],rgb=[]
  for(let i=0;i<10;i++)for(let j=0;j<4;j++){
    const a=rings[i],b=rings[(i+1)%10]
    const tint=new T.Color(j===3&&h>1.43?0xf9f3e5:[0x636265,0x747579,0x868988,0x99978c][j])
    tint.multiplyScalar(.68+rand()*.43)
    for(const point of [a[j],b[j],a[j+1],...(j===3?[]:[a[j+1],b[j],b[j+1]])]){
      pos.push(...point);rgb.push(...tint.toArray())
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(pos.length/3*2),2))
  geo.computeVertexNormals()
  mesh(g,geo,stone,0,0,0)
}
function ridge(g,k){
  for(let i=0;i<10;i++){
    const x=3.48+i*.747
    crag(g,k*x,-7.12,Math.min(1.19,11-x),.59,[1.6,2.38,1.82,2.79,1.95,2.1,3.04,2.33,1.65,1.29][i]*(.87+rand()*.25))
    if(i<4)continue
    for(let j=0;j<3;j++){
      const u=Math.min(10.65,x+.24*j)
      crag(g,k*u,-6.59+rand()*.29,Math.min(.76,11-u),.52,.46+rand()*1.14)
      lump(g,0x77776b,k*u,.1,-5.98,.17+rand()*.17,.18)
    }
  }
}
function forestEdge(g,k){
  // Sample the groves with minimum spacing, reserving clearings for buildings and paths.
  const trees=[]
  for(const [x,z,w,d] of [[8.84,-4.34,4.14,3.06],[9.62,3.26,2.34,2.35],[4.42,-5.56,1.8,.43],[5.06,3.11,1.11,.7],[1.84,3.17,.71,.64],[10.23,-2.36,.62,.94]]){
    for(let i=0;i<330;i++){
      const a=x+(rand()-.5)*w,b=z+(rand()-.5)*d
      const q=(i<65?.63+rand()*.51:.31+rand()*.32)*Math.min(1,d*.94)
      if((b>0&&b-.64*q<1.46)||a+.7*q>10.98||b-.7*q< -5.95||b+.7*q>4.77)continue
      if(nodes.some(n=>Math.hypot(n.x-k*a,n.z-b)<.68+.72*q))continue
      if(trees.some(t=>Math.hypot(t.a-a,t.b-b)<.414*(q+t.q)))continue
      if([[10.22,5.08,.61],[8.14,-1.86,.86],[9.4,-1.59,.68],[4.27,-2.64,.52],[3.86,3.04,.52],[6.37,3.05,.72]].some(([u,v,r])=>Math.hypot(u-a,v-b)<r+.71*q))continue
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
  box(g,oak,.29,.49,.58,.027,.24,.021)
  box(g,oak,.29,.49,.58,.22,.024,.021)
  lump(g,brass,-.15,.31,.563,.034)
  for(const k of [-1,1]){
    box(g,oak,k*.29,1.07,.515,.69,.059,.055).rotation.z=-k*.67
    box(g,oak,k*.655,.404,0,.04,.09,1.015)
  }
  box(g,stone,.42,1.22,-.21,.2,.78,.22)
  box(g,oak,.42,1.6,-.21,.27,.11,.29)
}
function woods(p,x,z,q){
  const g=group(p,x,0,z)
  g.scale.setScalar(q)
  cyl(g,oak,0,.32,0,.079,.64,.115,6)
  lump(g,0x44622b,0,.048,0,.53,.11)
  if(rand()<.57){
    const dark=rand()<.52
    for(let i=0;i<4;i++){
      const col=(dark?[0x123d35,0x17553d,0x23704b,0x388353]:[0x25512f,0x316b39,0x508e41,0x72a445])[i]
      cyl(g,col,0,.56+i*.32,0,.01,.91,.611-i*.089,7).rotation.y=i
    }
  }else{
    const col=[0x658d26,0x378034,0x81a538,0xd78824,0xad4722][Math.floor(rand()*5)]
    for(let i=0;i<5;i++)lump(g,col,.31*s(i*2),.75+i*.095,.29*c(i*2),.435,.49)
    lump(g,new T.Color(col).multiplyScalar(1.24).getHex(),0,1.37,0,.47,.44)
  }
  if(rand()<.52)for(let i=0;i<3;i++)lump(g,i?0x61812b:0x9ca937,.35*s(i*2),.16,.41*c(i*2),.21,.23)
}
function landscape(scene){
  const g=group(scene)
  for(const [y,w,h,col] of [[-.58,22.94,.52,0x3c211a],[-.34,22.83,.08,brass],[-.22,22.72,.22,oak],[-.09,22.33,.08,brass],[-.04,22.2,.07,0x355328]]){
    mesh(g,new RoundedBoxGeometry(w,h,w-6.64,2,.13),col,0,y,0)
  }
  terrain(g);castle(g)
  for(const k of [-1,1]){
    ridge(g,k);forestEdge(g,k)
    // Split rail fences and wildflowers along the village banks.
    for(const [x,z] of [[9.89,-1.26],[9.81,1.34],[3.14,-1.24],[3.09,1.24]]){
      for(let j=0;j<4;j++)box(g,oak,k*(x+j*.32),.146,z,.065,.292,.064)
      for(const y of [.09,.216])box(g,0xaf713d,k*(x+.48),y,z+.034,1.028,.051,.041)
    }
    for(let i=0;i<88;i++){
      const x=.8+rand()*9.87,z=k*.27*s(pi*x/3)+(rand()<.5?1:-1)*1.074
      if(Math.abs(x-6)<.83||nodes.some(n=>Math.hypot(n.x-k*x,n.z-z)<.59))continue
      for(let j=0;j<3;j++){
        const a=k*x+.074*s(j*2),b=z+.084*c(j*2)
        lump(g,0x648430,a,.05,b,.052,.104)
        if(j)lump(g,i%2?0xffba24:0xfff1cc,a,.146,b,.04)
      }
    }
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
    ctx.fillStyle='#794124';ctx.fillRect(-12,-9,24,18)
    for(let i=0;i<7000;i++){
      const x=rand()*24-12,z=rand()*18-9
      ctx.fillStyle=i%2?'#10080b41':'#d783500e';ctx.fillRect(x,z,.1+rand()*6,.002+rand()*.012)
    }
    for(let j=-8;j<9;j++){ctx.fillStyle='#130d10';ctx.fillRect(-12,j,24,.024)}
  })
  return chamber(scene,{group,mesh,box,cyl,lump,batch,desk})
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
// A stone name plate leans in front of every court; the one whose turn it is shines.
function namePlates(parent){
  return courts.map((x,h)=>{
    const g=group(parent,x,.27,7.42);g.rotation.x=-.84;g.visible=false
    mesh(g,new RoundedBoxGeometry(4.1,.8,.15,2,.06),0x8a929a,0,0,-.02)
    const rim=mesh(g,new RoundedBoxGeometry(4.24,.94,.1,2,.05),new T.MeshBasicMaterial({color:0xffd75e}),0,0,-.04)
    rim.castShadow=false
    const cv=document.createElement('canvas');cv.width=1024;cv.height=180
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
    mesh(g,new T.PlaneGeometry(3.98,.7),new T.MeshBasicMaterial({map}),0,0,.058).castShadow=false
    let told
    return (name,on)=>{
      g.visible=!!name;rim.visible=!!on
      if(!name||told===name+on)return
      told=name+on
      const p=cv.getContext('2d'),fill=p.createLinearGradient(0,0,0,180)
      fill.addColorStop(0,on?'#f4f6f7':'#454c53');fill.addColorStop(1,on?'#b3b9bf':'#2c3135')
      p.fillStyle=fill;p.fillRect(0,0,1024,180)
      p.save();p.translate(26,8);p.scale(.53,.53);paintShield(p,h);p.restore()
      let size=104
      do p.font=`900 ${size}px Georgia,serif`;while(p.measureText(name).width>800&&(size-=4)>40)
      p.fillStyle=on?'#15181a':'#f4ecd6';p.textAlign='center';p.textBaseline='middle'
      p.fillText(name,582,94,810)
      map.needsUpdate=true
    }
  })
}
export function world(canvas,onPick,cue,onThrow){
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),ortho=new T.PerspectiveCamera(40,1,.1,150)
  const perspective=new T.PerspectiveCamera(49,1,.1,110)
  let camera=perspective
  scene.background=new T.Color(0x26181a)
  const sun=new T.DirectionalLight(0xffe4bd,2.38)
  sun.position.set(-8,18,8);sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:.1,far:55})
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.018;sun.shadow.bias=-.00013
  const sky=new T.HemisphereLight(0xfff9ee,0xc2bccb,1.71)
  scene.add(sun,sky)
  const land=group(scene),{room,tick}=landscape(land)
  const plates=namePlates(land)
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
  // the whole table is there to throw the die on
  const die=tableDie(renderer,scene,ortho,-.844,land,()=>[...men.flat(),...blocks],onThrow)
  const names=list=>{plates.forEach((put,h)=>{const p=list.find(q=>q.house===h);put(p?.name,p?.on)});draw()}
  let zoom=1,angle=0,tilt=.933,pan=new T.Vector3(),targets=[]
  let last=0,frame,dist=30,resting=false
  let before=0
  function burn(t){
    const moves=die.tick(Math.min(.05,Math.max(0,(t-before)/1000)));before=t
    if(!resting&&(moves||t-last>50)){
      if(t-last>50){tick(t/1000);last=t}
      draw()
    }
    frame=requestAnimationFrame(burn)
  }
  frame=requestAnimationFrame(burn)
  function view(inside){
    camera=inside?perspective:ortho
    angle=0;tilt=inside?.933:.72;zoom=1;pan.set(0,0,0)
    resize()
  }
  function resize(){
    const w=innerWidth,h=innerHeight,ratio=w/h
    renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(w,h,false)
    room.visible=true
    sun.intensity=1.67
    sky.intensity=.92
    if(camera===perspective){
      camera.aspect=ratio
      camera.fov=Math.max(51,Math.min(89,2*Math.atan(.61/ratio)*180/pi))
      camera.position.set(angle*15,14.1+(tilt-.933)*2.65,30)
      camera.lookAt(0,.84,-3)
      camera.updateProjectionMatrix();draw();return
    }
    // the board seen from above and in front, still inside the room
    const t=Math.tan(23*pi/180)
    dist=Math.max(17.2/(t*ratio),27)/zoom
    // stay inside the room: never behind the board, never up into the ceiling
    angle=T.MathUtils.clamp(angle,-.86,.86)
    tilt=T.MathUtils.clamp(tilt,.6,Math.asin(Math.min(1,15/dist)))
    camera.aspect=ratio;camera.fov=46
    camera.position.set(dist*s(angle)*c(tilt),dist*s(tilt),dist*c(angle)*c(tilt)).add(pan)
    camera.position.z-=1.9
    camera.lookAt(pan.x,0,pan.z-1.9);camera.updateProjectionMatrix();draw()
  }
  function position(g,p){
    if(p.at<0)return new T.Vector3(courts[p.h]+(p.slot-(g.fast?1.5:2))*.78,.15,6.32)
    const {x,z}=nodes[p.at],a=new T.Vector3(x,z===0?.27:.2,z)
    if(p.at===grove&&g.fast)a.y+=g.men.filter(m=>m.at===grove).indexOf(p)*1.17
    return a
  }
  const toy=p=>men[p.h][p.slot]
  // Reuse one chevron per die pip. Follow the exact path passed to walk().
  const gold=new T.MeshBasicMaterial({color:0xffdf57})
  const arrows=Array.from({length:6},()=>{
    const arrow=group(scene)
    for(const side of [-1,1]){
      const arm=box(arrow,gold,side*.098,0,0,.32,.052,.092)
      arm.rotation.y=side*.79
      arm.castShadow=false
    }
    arrow.visible=false
    return arrow
  })
  let routes,origin,shown,locked=false
  function preview(id){
    if(locked)return
    const path=routes?.get(id)??(routes?.size===1?routes.values().next().value:null)
    if(shown===path)return
    shown=path
    let from=origin
    arrows.forEach((arrow,i)=>{
      arrow.visible=!!from&&i<(path?.length??0)
      if(!arrow.visible)return
      const to=nodes[path[i]]
      arrow.position.set((from.x+to.x)/2,.33,(from.z+to.z)/2)
      arrow.rotation.y=Math.atan2(to.x-from.x,to.z-from.z)
      from=to
    })
    draw()
  }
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
      if(p.at<0)o.rotation.set(0,0,0)
      o.scale.setScalar(chosen===p?1.14:selectable.includes(p)?1.07:1)
      if(chosen===p)o.position.y+=.19
      else if(selectable.includes(p)&&chosen)o.position.y+=.08
      if(selectable.includes(p)||allowed.has(p.at))targets.push([o,allowed.has(p.at)?p.at:p])
    }
    let j=0
    for(const k of g.blocks){
      const b=blocks[j++];b.userData.key=k;b.scale.setScalar(1);b.rotation.set(0,0,0);b.visible=true;b.position.copy(tiles[k].base.position);b.position.y+=.2
      if(allowed.has(k))targets.push([b,k])
    }
    locked=false
    routes=chosen?allowed:null
    origin=chosen?toy(chosen).position.clone():null
    preview()
    draw()
  }
  const ray=new T.Raycaster()
  function aim(e){
    ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera)
    return ray
  }
  function pick(e){
    aim(e)
    let nearest=Infinity,result
    for(const [o,id] of targets){
      const d=ray.intersectObject(o,true)[0]?.distance
      if(d<nearest){nearest=d;result=id}
    }
    return result
  }
  let drag,panMode=false
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerleave=e=>{if(!drag&&e.pointerType!=='touch')preview()}
  canvas.onpointerdown=e=>{
    if(!e.isPrimary)return
    if(e.button===0&&die.over(aim(e))){
      canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing'
      die.take(ray.ray,e.x,e.y);return
    }
    drag={x:e.x,y:e.y,a:angle,b:tilt,p:pan.clone(),pan:camera===ortho&&(panMode||e.shiftKey||e.button===2)}
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(!e.isPrimary)return
    if(die.held)return die.move(aim(e).ray,e.x,e.y)
    if(!drag){
      if(die.over(aim(e))){canvas.style.cursor='grab';preview();return}
      const id=pick(e)
      canvas.style.cursor=id!==undefined?'pointer':''
      if(e.pointerType!=='touch')preview(id)
      return
    }
    const dx=e.x-drag.x,dy=e.y-drag.y
    if(!drag.moved&&Math.hypot(dx,dy)<5)return
    drag.moved=true
    if(drag.pan){
      const k=2*dist*Math.tan(23*pi/180)/innerHeight
      pan.set(drag.p.x-k*(dx*c(angle)+dy*s(angle)/s(tilt)),0,drag.p.z+k*(dx*s(angle)-dy*c(angle)/s(tilt)))
      pan.x=T.MathUtils.clamp(pan.x,-9,9);pan.z=T.MathUtils.clamp(pan.z,-6,6)
    }else{
      angle=T.MathUtils.clamp(drag.a-dx*(camera===perspective?.003:.006),-.86,.86);tilt=T.MathUtils.clamp(drag.b+dy*.005,.54,1.54)
    }
    resize()
  }
  canvas.onpointerup=e=>{
    if(!e.isPrimary)return
    if(die.held){canvas.style.cursor='';return die.drop(true)}
    if(drag&&!drag.moved&&e.button===0){
      const id=pick(e)
      if(e.pointerType==='touch'&&routes?.get(id)?.length&&shown!==routes.get(id))preview(id)
      else {preview(id);onPick(id)}
    }
    drag=null
  }
  canvas.onpointercancel=canvas.onlostpointercapture=()=>{die.drop(false);drag=null}
  function magnify(step){
    if(camera===perspective){if(step>0)view(false);return}
    zoom=T.MathUtils.clamp(zoom+step,1,3.8);resize()}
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
  // Evaluate thresholds on rendered frames so a dropped frame never loses a cue.
  function timeline(events){
    let next=0
    return t=>{
      let delay=0
      while(next<events.length&&events[next][0]<=t){
        const [,name,house]=events[next++]
        cue(name,house,delay)
        delay+=.115
      }
    }
  }
  // The visor points along local +Z. Turn by the shortest arc, even across ±π.
  function face(o,heading){
    const start=o.rotation.y,delta=heading-start
    const arc=Math.atan2(s(delta),c(delta))
    return t=>{o.rotation.y=start+arc*ease(clamp(t))}
  }
  async function strike(g,p,k,barrier,victim){
    const attacker=toy(p),other=barrier||toy(victim)
    const end=target(k),begin=attacker.position.clone()
    const dir=end.clone().sub(begin);dir.y=0;dir.normalize()
    const heading=Math.atan2(dir.x,dir.z)
    const turn=face(attacker,heading)
    const contact=end.clone().addScaledVector(dir,barrier?-.61:-.78)
    const hit=end.clone().addScaledVector(dir,-.27)
    const home=victim?position(g,{...victim,at:-1}):null
    if(victim&&g.fast&&nodes[k].zone==='village'){
      home.copy(target(grove))
      home.y+=g.men.filter(m=>m!==p&&m.at===grove).length*1.17
    }
    const sounds=timeline(barrier?[[.04,'charge'],[.4,'break']]:
      [[.17,'swing'],[.4,'clash'],[.51,'growl',victim.h]])
    await animate(barrier?790:1000,t=>{
      sounds(t)
      const approach=ease(clamp(t/.4)),after=clamp((t-.4)/.6)
      const advance=barrier?approach**2:approach
      attacker.position.lerpVectors(begin,contact,advance)
      attacker.position.y+=.16*s(pi*approach)
      turn(t/.15)
      if(barrier){
        attacker.rotation.set(.32*s(pi*approach)-.19*s(pi*after),attacker.rotation.y,0,'YXZ')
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
    attacker.rotation.set(0,heading,0);other.rotation.set(0,0,0)
    if(barrier)other.visible=false
  }
  return {destroy(){cancelAnimationFrame(frame);removeEventListener('resize',resize);canvas.onwheel=canvas.onpointerdown=canvas.onpointermove=canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=null;die.dispose();renderer.dispose()},die,sync,names,magnify,setPan(v){panMode=v;if(v&&camera===perspective)view(false)},home:()=>view(false),rest(on){resting=on},stube:()=>view(true),
    async place(k){
      const o=blocks.find(b=>!b.visible),end=target(k)
      o.visible=true;o.scale.setScalar(1);o.rotation.set(0,0,0)
      const sounds=timeline([[.1,'fall'],[.69,'land'],[1,'tap']])
      await animate(610,t=>{
        sounds(t)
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
      locked=true
      const o=toy(p)
      o.scale.setScalar(1)
      const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
      for(const [index,k] of path.entries()){
        arrows[index].visible=false
        const victim=g.men.find(m=>m.at===k)
        const barrier=blocks.find(b=>b.visible&&b.userData.key===k)
        if(k===path.at(-1)&&(barrier||victim)){
          await strike(g,p,k,barrier,victim)
          if(!reduced)cue('step')
          return
        }
        const from=o.position.clone(),to=target(k)
        const turn=face(o,Math.atan2(to.x-from.x,to.z-from.z))
        const stack=g.men.filter(m=>m.at===k).length
        to.y+=1.17*stack
        await animate(victim?360:190,u=>{
          turn(u/.45)
          o.position.lerpVectors(from,to,ease(u))
          o.position.y+=s(pi*u)*(.49+stack*.48)
        })
        if(!reduced||k===path.at(-1))cue('step')
      }
    }}
}
// used by podium.js
export {group,mesh,box,cyl,lump,batch,masonry,curtain,crag,woods,cottage,knight,ashlar}
