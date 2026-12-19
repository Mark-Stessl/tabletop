import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const pi=Math.PI,s=Math.sin,c=Math.cos
export const paint=[0xff4332,0x24adff,0xf0902e]
let seed=9017
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
export function group(g,x=0,y=0,z=0){
  const v=new T.Group();v.position.set(x,y,z);g.add(v);return v
}
const materials=new Map()
function mesh(g,geo,col,x=0,y=0,z=0){
  if(!materials.has(col))materials.set(col,new T.MeshStandardMaterial({color:col,roughness:.52}))
  const o=new T.Mesh(geo,materials.get(col));o.position.set(x,y,z);g.add(o);return o
}
const sphere=new T.SphereGeometry(1,16,12)
function oval(g,col,x,y,z,w,h,d){
  const o=mesh(g,sphere,col,x,y,z);o.scale.set(w,h,d);return o
}
function band(g,col,y,r,w){
  mesh(g,new T.TorusGeometry(r,w,10,72),col,0,y).rotation.x=pi/2
}
function limb(g,col,r,...coords){
  const path=new T.CatmullRomCurve3(coords.map(a=>new T.Vector3(...a)))
  const geo=new T.TubeGeometry(path,coords.length*5,r,10)
  mesh(g,geo,col)
}
// Bake the painted parts of each independently moving toy into one draw call.
function bake(g){
  g.updateWorldMatrix(true,true)
  const inv=g.matrixWorld.clone().invert(),parts=[]
  g.traverse(o=>{
    if(!o.isMesh)return
    const geo=o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
    const rgb=new Float32Array(geo.attributes.position.count*3)
    for(let i=0;i<rgb.length;i+=3)o.material.color.toArray(rgb,i)
    geo.setAttribute('color',new T.BufferAttribute(rgb,3))
    parts.push(geo)
  })
  g.clear()
  const o=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.49}))
  o.castShadow=o.receiveShadow=true;g.add(o);return o
}
const cream=0xffe6b2,ink=0x291517
export function squirrel(fur){
  const g=new T.Group()
  // Curled brush, articulated paws and a cream bib.
  limb(g,fur,.129,[.08,.14,-.11],[.31,.27,-.23],[.41,.63,-.25],[.28,.81,-.19],[.16,.71,-.18])
  oval(g,fur,.365,.54,-.22,.169,.287,.166).rotation.z=-.29
  oval(g,cream,.248,.793,-.204,.118,.106,.129)
  oval(g,fur,0,.33,0,.25,.31,.215)
  oval(g,cream,0,.32,.103,.188,.243,.15)
  oval(g,fur,0,.69,.045,.316,.274,.264)
  for(const k of [-1,1]){
    oval(g,fur,k*.203,.904,.008,.095,.173,.077).rotation.z=-k*.28
    oval(g,0xffaa87,k*.21,.922,.057,.058,.107,.041).rotation.z=-k*.28
    oval(g,cream,k*.142,.715,.247,.095,.136,.047).rotation.z=-k*.17
    oval(g,ink,k*.139,.718,.273,.069,.096,.04)
    oval(g,0xffffff,k*.139-.013,.758,.307,.022,.025,.014)
    oval(g,cream,k*.09,.6,.259,.126,.078,.073)
    oval(g,fur,k*.189,.193,.038,.115,.145,.154)
    oval(g,fur,k*.171,.102,.164,.099,.063,.125)
    oval(g,fur,k*.188,.381,.189,.073,.124,.08).rotation.z=-k*.51
  }
  oval(g,ink,0,.65,.329,.046,.032,.026)
  oval(g,0x65251d,0,.544,.264,.05,.034,.02)
  bake(g);return g
}
export function rod(root,r){
  const pivot=group(root,0,r.y);pivot.rotation.y=r.angle
  const g=group(pivot,0,0,r.offset)
  const col=paint[r.color]
  limb(g,col,.078,[-3.04,0,0],[-1.84,0,0],[1.84,0,0],[3.04,0,0])
  for(const k of [-1,1]){
    oval(g,col,k*3.04,0,0,.215,.142,.144)
    oval(g,0xffedb5,k*2.83,0,0,.042,.084,.085)
    for(const z of [-1,1]){
      const mark=group(g,k*3.04,0,z*.134)
      for(let j=0;j<=r.color;j++)oval(mark,ink,(j-r.color/2)*.07,0,0,.022,.028,.012)
    }
  }
  const toy=bake(g)
  toy.userData.rod=r
  return toy
}
function acorn(g,x,y,z,scale){
  const nut=group(g,x,y,z);nut.scale.setScalar(scale);nut.rotation.z=rand()-.5
  oval(nut,0xe68c36,0,0,0,.149,.206,.149)
  oval(nut,0x64321f,0,.115,0,.185,.102,.185)
  limb(nut,0x563220,.028,[0,.15,0],[.04,.28,0])
}
// Paired lobes either side of a folded midrib.
function leafGeometry(){
  const vertices=[],faces=[],width=[.01,.1,.17,.19,.16,.12,.19,.25,.26,.23,.154,.18,.22,.21,.17,.112,.13,.115,.08,.008]
  width.forEach((v,i)=>{
    const t=i/(width.length-1)
    for(const k of [-1,0,1])vertices.push(k*v,-t,.12*Math.sin(pi*t)+.18*t*t-.07*Math.abs(k))
    const b=i*3
    if(i)for(const j of [b,b+1])faces.push(j-3,j,j+1,j-3,j+1,j-2)
  })
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(width.length*6),2))
  geo.setIndex(faces);geo.computeVertexNormals()
  return geo
}
export function oak(root,levels,extra){
  const g=group(root),bark=0x93502a
  mesh(g,new T.CylinderGeometry(3.24,3.04,.43,80),0x6a381e,0,.065)
  band(g,0x402216,-.105,3.03,.099);band(g,0xf2bb5f,.116,3.17,.035)
  band(g,0xa96736,.239,3.185,.096)
  oval(g,0x76953b,0,.255,0,3.218,.277,3.218)
  oval(g,0x433322,0,.482,0,1.96,.066,1.96)
  for(let i=0;i<=levels;i++)band(g,i%2?0xa46231:0x874624,1.38+1.48*i,1.96,.073)
  for(let i=0;i<5;i++){
    const trunk=group(g);trunk.rotation.y=(i+.45)*pi*2/5
    for(let k=-1;k<=1;k++){
      const x=k*.13
      limb(trunk,k===0?bark:0x743c21,k===0?.18:.074,[k*.51,.42,2.85],[k*.28,.69,2.29],[x,1.47,1.98],[x-.06,4.7+extra/2,1.99],[x+.07,7.99+extra,1.97],[k*.38,8.94+extra,1.99],[k*.76,9.52+extra,2.7])
    }
    for(const k of [-1,1])limb(trunk,bark,.115,[0,8.01+extra,2],[k*.48,8.84+extra,2],[k*1.41,9.24+extra,2.54])
  }
  for(let i=0;i<68;i++){
    const a=2*pi*i/68,r=2.61+rand()*.41
    oval(g,[0x598636,0xa0bc45,0x779b2c][i%3],r*c(a),.413,r*s(a),.18+rand()*.18,.12+rand()*.13,.26)
    if(i%7===0)acorn(g,2.4*c(a),.64,2.4*s(a),.82)
    if(i%13===1){
      for(const k of [0,1]){
        const m=group(g,2.85*c(a+k*.122),.5,2.85*s(a+k*.122));m.scale.setScalar(k?.69:1)
        oval(m,cream,0,.162,0,.091,.215,.091)
        oval(m,0xde4631,0,.326,0,.228,.151,.228)
        for(let l=0;l<5;l++)oval(m,cream,.145*c(l*1.257),.433,.145*s(l*1.257),.033,.021,.033)
      }
    }
  }
  bake(g)
  const crown=group(root)
  const greens=[0x336d34,0x54862d,0x719f2d,0x849f30,0x97b534]
  for(let j=0;j<3;j++){
    const count=[15,10,4][j]
    for(let i=0;i<count;i++){
      const a=i*2*pi/count+j,r=[2.5,1.72,.63][j],y=9.57+extra+j*.689+rand()*.36
      const tuft=group(crown,c(a)*r,y,s(a)*r)
      oval(tuft,greens[j+i%2],0,0,0,1.247,.74,1.24)
      for(let k=0;k<13;k++){
        const u=rand()*6.28,h=rand()*1.76-.54
        oval(tuft,greens[j+k%3],c(u)*c(h),s(h)*.69,s(u)*c(h),.474,.365,.47)
      }
      if(!j&&i%2===0)acorn(crown,c(a)*3.1,y-.84,s(a)*3.1,1.42)
    }
  }
  const leaf=leafGeometry()
  for(let row=0;row<4;row++){
    const count=[66,61,51,32][row]
    for(let i=0;i<count;i++){
      const a=2*pi*(i+.33*row)/count
      const b=group(crown,0,9.81+extra+row*.53+.16*s(a*7)+rand()*.28,0)
      b.rotation.y=a
      const tip=group(b,0,0,[3.79,3.54,2.96,2.24][row]+rand()*.24)
      tip.rotation.z=.67*s(a*5)+rand()*.64-.32
      tip.rotation.x=-.19-row*.17
      tip.scale.setScalar(.62+rand()*.47)
      mesh(tip,leaf,[0x417328,0x679737,0x8dbb3b,0x54812c,0xadc642][Math.floor(rand()*4)+(row>1?1:0)],0,0,0)
      limb(tip,0xb5ca56,.011,[0,0,.012],[0,-.46,.17],[0,-.82,.198])
    }
  }
  bake(crown)
  return crown
}
