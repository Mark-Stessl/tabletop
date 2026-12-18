import * as T from 'three'
import {add,group,disc,slab,sphere,decal,texture,batch} from './model.js'

const steel=0x304853, rim=0x49616a, dark=0x101f2a, hull=0x172b3b, rubber=0x0b1620, brass=0x5a7fa8
const pi=Math.PI
const lit=color=>new T.MeshBasicMaterial({color})
const cyan=lit(0x9fd8ff), gold=lit(0x9fd4ff), red=lit(0xff5736), tubeLight=lit(0xe6f3ff)
function pipe(g,m,r,...points){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  return add(g,new T.TubeGeometry(curve,Math.max(3,points.length*5),r,10),m)
}
function ring(g,m,x,y,z,r,t){
  return add(g,new T.TorusGeometry(r,t,10,64),m,x,y,z)
}
function blob(g,m,x,y,z,w,h,d){
  const o=sphere(g,m,x,y,z,1)
  o.scale.set(w,h,d)
  return o
}
function stencil(g,text,x,y,z,w,h,color='#b5c5c6'){
  const material=texture(768,96,(ctx,W,H)=>{
    ctx.font='900 72px monospace';ctx.fillStyle=color
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillText(text,W/2,H/2,W-16)
  })
  decal(g,material,x,y,z,w,h)
}

function crt(kind){
  return texture(768,768,(c,w,h)=>{
    const green=kind===1?'#8bdbff':'#7ec8ff'
    c.fillStyle=kind===1?'#082539':'#06284a';c.fillRect(0,0,w,h)
    c.strokeStyle=green+'36';c.lineWidth=2
    for(let i=0;i<768;i+=48){
      c.beginPath();c.moveTo(i,0);c.lineTo(i,h);c.moveTo(0,i);c.lineTo(w,i);c.stroke()
    }
    c.fillStyle=green;c.font='bold 25px monospace'
    c.fillText(['PPI  •  12 NM','PASSIV   04','SONAR   02'][kind],24,41)
    c.fillText('029°     08.4 kn',482,739)
    if(kind===1){
      for(let j=0;j<4;j++){
        c.strokeStyle=j===1?'#bfe0ff':green;c.lineWidth=3;c.beginPath()
        for(let i=0;i<710;i++){
          const wave=Math.sin(i*.038+j*5)*Math.cos(i*.086)*Math.sin(i*.38+j)
          c.lineTo(30+i,131+161*j+61*wave)
        }
        c.stroke()
      }
    }else{
      c.translate(384,384)
      for(let i=1;i<6;i++){
        c.strokeStyle=green+'99';c.beginPath();c.arc(0,0,i*63,0,2*pi);c.stroke()
      }
      for(let i=0;i<120;i++){
        c.beginPath();c.moveTo(0,315);c.lineTo(0,i%10?303:0);c.stroke();c.rotate(pi/60)
      }
      for(const [x,y] of [[-101,-75],[162,85],[57,-204],[-183,128]]){
        c.fillStyle='#bfe0ff';c.fillRect(x-6,y-6,12,12);c.strokeRect(x-15,y-15,30,30)
      }
    }
    c.resetTransform();c.fillStyle='#00152533'
    for(let i=0;i<h;i+=5)c.fillRect(0,i,w,2)
  })
}

function crew(g,side){
  const chair=group(g,0,0,7.25)
  const suit=side<0?0x223d54:0x294654,skin=side<0?0xb87b51:0x8e573b
  disc(chair,dark,0,-9.6,0,2.1,.42).rotation.x=0
  disc(chair,steel,0,-8,0,.62,3.54).rotation.x=0
  slab(chair,rubber,0,-6.12,0,4.35,.76,4.32,.32)
  for(const s of [-1,1]){
    pipe(chair,suit,.745,[s*.97,-5.24,.24],[s*1.04,-5.14,-3],[s*1.03,-5.71,-3.69],[s*1.03,-9.21,-4.06])
    blob(chair,rubber,s,-9.41,-4.34,.76,.545,1.21)
    pipe(chair,steel,.14,[s*2.15,-6.28,1],[s*2.39,-4.25,.84],[s*2.39,-4.12,-1.47])
    slab(chair,rubber,s*2.39,-3.95,-.41,.63,.36,2.8,.15)
    const elbow=[s*2.71,-1.89,-1.12]
    pipe(chair,suit,.648,[s*1.79,.65,-.55],elbow,[s*2.14,-1.84,-3.85])
    blob(chair,suit,s*1.79,.52,-.56,.84,.93,.91)
    blob(chair,skin,s*2.06,-1.87,-4.23,.48,.42,.71)
    const tab=group(chair,s*1.72,1.45,-.56)
    tab.rotation.z=-s*.18
    slab(tab,suit,0,0,0,1.05,.24,.85,.1)
    for(const x of [-.26,0,.26])slab(tab,brass,x,.13,0,.135,.046,.83,.02)
  }
  blob(chair,suit,0,-2.16,-.28,2.16,3.68,1.52).rotation.x=-.14
  blob(chair,suit,0,.35,-.65,2.42,1.26,1.47)
  blob(chair,skin,0,1.94,-.66,.77,1.07,.75)
  const head=group(chair,0,3.28,-.83)
  head.rotation.y=side*.29
  blob(head,skin,0,0,0,1.29,1.65,1.35)
  // A continuous hairline and cap band follow the head contour.
  const hair=add(head,new T.SphereGeometry(1,40,24,0,2*pi,0,2.03),0x211c1a,0,.08,0)
  hair.scale.set(1.37,1.72,1.46)
  blob(head,suit,0,1.08,-.09,1.481,1.015,1.59)
  blob(head,dark,0,.91,-1.34,1.566,.124,1.143)
  const band=add(head,new T.CylinderGeometry(1.488,1.454,.26,48),dark,0,.84,-.09)
  band.scale.z=1.09
  for(const s of [-1,1]){
    disc(head,rubber,s*1.36,.1,-.04,.792,.409).rotation.z=pi/2
    disc(head,steel,s*1.59,.1,-.04,.558,.15).rotation.z=pi/2
  }
  pipe(head,rubber,.148,[-1.45,.15,0],[-1.46,1.35,0],[-.96,2,0],[0,2.16,0],[.96,2,0],[1.46,1.35,0],[1.45,.15,0])
  slab(chair,dark,0,-3.49,1.77,4.21,5.74,.81,.64)
  slab(chair,rubber,0,-3.45,2.19,3.91,5.31,.23,.53)
  for(let i=0;i<6;i++)slab(chair,steel,0,-2.67-i*.38,2.319,2.66,.071,.04,0)
  stencil(chair,side<0?'S – 01':'S – 02',0,-1.69,2.329,3.54,.48)
}

export function commandRoom(scene){
  const room=group(scene),sweeps=[]
  const glowMap=texture(128,128,c=>{
    const f=c.createRadialGradient(64,64,0,64,64,64)
    f.addColorStop(0,'#fff');f.addColorStop(.28,'#ffffff51');f.addColorStop(1,'#ffffff00')
    c.fillStyle=f;c.fillRect(0,0,128,128)
  }).map
  function glow(g,x,y,z,w,h,color,opacity=.39){
    const o=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}))
    g.add(o);o.position.set(x,y,z);o.scale.set(w,h,1)
  }
  const screen=[crt(0),crt(1),crt(2)]
  const sweep=texture(384,384,c=>{
    c.translate(192,192)
    for(let i=0;i<100;i++){
      c.rotate(.013);c.fillStyle='rgba(62,255,177,'+i*i*.000051+')'
      c.beginPath();c.moveTo(0,0);c.lineTo(158,0);c.lineTo(158,2.3);c.fill()
    }
    c.fillStyle='#aeffce';c.fillRect(0,0,158,1.5)
  })
  sweep.depthWrite=false
  sweep.alphaTest=.001
  const dial=texture(192,192,c=>{
    c.translate(96,96)
    c.fillStyle='#e3d7ab';c.beginPath();c.arc(0,0,93,0,2*pi);c.fill()
    for(let i=0;i<40;i++){c.fillStyle=i>27&&i<33?'#d34829':'#122331';c.fillRect(-2,64,4,20);c.rotate(pi/20)}
    c.fillStyle='#c13a24';c.rotate(.65);c.fillRect(-3,-74,6,92)
  })
  function consoleBay(parent,side,staffed){
    slab(parent,hull,0,.57,0,14.61,21.14,2.08,.54)
    slab(parent,steel,0,4.99,1,14.16,11.44,.505,.33)
    const x=-side*2.59
    slab(parent,rubber,x,5.64,1.33,8.35,8.35,.48,.61)
    decal(parent,screen[side<0?0:2],x,5.64,1.59,7.81,7.81)
    // Only the luminous sector may participate in depth testing.
    const scan=add(parent,new T.CircleGeometry(3.904,96),sweep,x,5.64,1.63)
    scan.castShadow=scan.receiveShadow=false
    sweeps.push(scan)
    glow(parent,x,5.64,1.9,13,13,0x15ffc1,.16)
    const right=side*4.08
    slab(parent,dark,right,7,1.31,4.68,5.68,.56,.27)
    decal(parent,screen[1],right,7,1.617,4.22,5.19)
    for(let i=-1;i<=1;i++){
      disc(parent,dark,right+i*1.46,2.94,1.33,.68,.39)
      decal(parent,dial,right+i*1.46,2.94,1.54,1.13,1.13).rotation.z=i*.78
    }
    stencil(parent,side<0?'SONAR   01':'RADAR   02',0,10.18,1.31,6.83,.56)
    if(staffed){
      // Recess the cabinet between the pedestals for knees and boots.
      slab(parent,dark,0,-6.17,1.18,6.6,7.52,.46,.12)
      for(const s of [-1,1])slab(parent,dark,s*5.12,-6.17,1.72,4.04,7.52,4.34,.29)
    }else slab(parent,dark,0,-6.17,1.72,14.28,7.52,4.34,.291)
    const panel=group(parent,0,-1.99,3)
    panel.rotation.x=-1.145
    slab(panel,rim,0,0,0,14.6,5.9,.61,.21)
    for(let j=0;j<4;j++){
      const module=group(panel,(j-1.5)*3.54,0,.29)
      slab(module,dark,0,0,0,3.34,5.5,.18,.13)
      for(let k=0;k<6;k++)for(let l=0;l<4;l++){
        const color=(k*7+l*3+j)%9
        slab(module,[cyan,gold,steel,red,rim,rim,steel,dark,steel][color],(l-1.5)*.695,k*.584-.675,.167,.482,.321,.112,0)
      }
      for(const dx of [-.85,0,.85])disc(module,steel,dx,-1.85,.29,.29,.51,12)
    }
    if(staffed)crew(parent,side)
  }
  slab(room,hull,0,4,-29,66,47,1,.1)
  // Pressure hull, with the cylinder axis along the length of the boat.
  const lining=new T.MeshStandardMaterial({color:0x1b3242,side:T.BackSide,roughness:.72})
  add(room,new T.CylinderGeometry(29,29,78,64,1,true),lining,0,-6,9).rotation.x=pi/2
  for(let z=-27;z<33;z+=9){
    ring(room,steel,0,-6,z,28.32,.7)
    ring(room,dark,0,-6,z+.74,28.59,.204)
    for(const s of [-1,1])for(let a=.14;a<1.53;a+=.144)
      disc(room,rim,s*28.29*Math.sin(a),28.29*Math.cos(a)-6,z+.66,.136,.128,10)
  }
  slab(room,dark,0,-10.41,2,60,.8,64,0)
  for(let x=-28;x<=28;x+=2)slab(room,hull,x,-10,2,1.953,.083,62,0)
  for(const s of [-1,1]){
    const bay=group(room,s*15.1,0,-21.7)
    bay.rotation.y=-s*.32
    consoleBay(bay,s,true)
    const side=group(room,s*22.48,-1.37,-6.5)
    side.rotation.y=-s*pi/2;side.scale.setScalar(.86)
    consoleBay(side,s,false)
    // Fit service racks between the hull frames on each side of the aisle.
    for(const z of [4.5,13.5,22.5]){
      const rack=group(room,s*26.32,-3,z)
      rack.rotation.y=-s*pi/2
      slab(rack,hull,0,0,0,7.63,13.94,1.92,.32)
      slab(rack,steel,0,0,1,7.22,13.36,.24,.22)
      for(const y of [-5,0,5]){
        slab(rack,dark,0,y,-1.8,5.6,.47,1.98,.08)
      }
      const valves=(z===13.5)===(s>0)
      slab(rack,dark,0,5.48,1.16,6.51,1.45,.12,.17)
      stencil(rack,valves?'BALLAST':'NOTFALL',0,5.48,1.24,5.38,.83,'#ffdb98')
      if(valves){
        for(const j of [-1,1]){
          const x=j*1.66
          slab(rack,dark,x,-.84,1.16,3.19,10.96,.14,.12)
          pipe(rack,rim,.35,[x,-6.18,1.77],[x,2.1,1.77])
          for(const y of [-5.39,-2.61,.64])disc(rack,brass,x,y,1.77,.5,.34).rotation.x=0
          disc(rack,steel,x,2.87,1.65,1.29,.89)
          decal(rack,dial,x,2.87,2.12,2.2,2.2).rotation.z=j*.83
          disc(rack,rim,x,-1,2.13,.53,1.26)
          ring(rack,j<0?0xc85532:brass,x,-1,2.81,1.14,.157)
          for(let k=0;k<3;k++){
            const spoke=group(rack,x,-1,2.81)
            spoke.rotation.z=k*pi/3
            slab(spoke,steel,0,0,0,2.2,.15,.15)
          }
          disc(rack,brass,x,-1,2.9,.27,.25)
        }
      }else{
        slab(rack,0x923f30,0,2.28,1.34,6.19,4.1,.38,.28)
        for(const w of [2.26,.69])slab(rack,0xffeed9,0,2.28,1.56,w,2.95-w,.06,0)
        for(const j of [-1,1]){
          slab(rack,rim,j*1.64,-3.15,1.23,3.09,6.21,.36,.15)
          for(let k=0;k<5;k++)slab(rack,dark,j*1.64,-.83-k*.28,1.43,2.05,.112,.08)
          slab(rack,brass,j*.68,-3.48,1.49,.21,1.15,.22)
          slab(rack,0xe29d49,j*1.64,-5.56,1.43,2.54,.19,.06)
        }
      }
    }
    for(let i=0;i<3;i++){
      const a=.623+i*.057
      const x=s*26.87*Math.sin(a),y=26.87*Math.cos(a)-6
      pipe(room,i===1?brass:rim,.408,[x,y,-28],[x,y,34])
      for(let z=-25;z<=29;z+=9)disc(room,dark,x,y,z,.508,.38)
    }
    for(let i=0;i<3;i++){
      const x=s*(6.88+i*.868)
      pipe(room,i===1?0x994937:steel,.282,[x,-9,-26.44],[x,11,-26.44],[x,13,-26],[x,14,-25],[x,15,-26],[x,15,-29])
      for(let y=-7;y<12;y+=3)disc(room,rim,x,y,-26.44,.357,.22).rotation.x=0
    }
    for(let z=-22.5;z<26;z+=9){
      const lamp=group(room,s*19.54,12.25,z)
      lamp.rotation.z=-s*.82
      for(const dz of [-2.42,2.42]){
        slab(lamp,steel,0,1.29,dz,.65,2.07,.62,.08)
        slab(lamp,rim,0,.42,dz,1.4,.29,.97,.06)
      }
      slab(lamp,dark,0,0,0,1.58,.65,7,.2)
      slab(lamp,tubeLight,0,-.365,0,.81,.183,6.15,.087)
      glow(lamp,0,-.73,0,10,6,0xffad59)
    }
    for(const z of [-13.5,4.5,22.5]){
      const x=s*10.4
      for(const dz of [-2.46,2.46]){
        slab(room,steel,x,20.23,z+dz,.84,2.18,.79,.07)
        slab(room,rim,x,19.36,z+dz,2.38,.28,1.08,.06)
        slab(room,dark,x,20.94,z+dz,1.56,.54,1.41,.09)
      }
      slab(room,dark,x,18.994,z,2.74,.601,7,.15)
      slab(room,cyan,x,18.607,z,1.97,.2,6.7,.07)
      glow(room,x,18.26,z,9,7,0x6ddfff,.29)
    }
    const l=new T.PointLight(0x39e8d0,67,16)
    l.position.set(s*13.4,5,-17);room.add(l)
    for(const y of [11.84,12.79]){
      slab(room,steel,s*14,y,-25.9,11.3,.79,1,.18)
      for(let i=0;i<10;i++)slab(room,i%3===0?red:gold,s*(9.44+i),y,-25.37,.64,.176,.09,0)
    }
  }
  // Dogged watertight hatch and a lit station identifier.
  for(const [m,w,h,z] of [[steel,12,20,-27.9],[rubber,10.9,19,-27.45],[rim,10,18.41,-27.19],[hull,9.24,17.74,-26.88]]){
    slab(room,m,0,.45,z,w,h,.62,3)
  }
  ring(room,rim,0,4.28,-26.44,2.16,.27)
  disc(room,dark,0,4.28,-26.43,1.98,.11)
  ring(room,brass,0,.091,-25.5,2.09,.179)
  for(let k=0;k<6;k++){
    const spoke=group(room,0,.091,-25.5)
    spoke.rotation.z=k*pi/3
    slab(spoke,brass,0,1,0,.21,2.13,.205,.05)
  }
  disc(room,steel,0,.091,-25.51,.59,.79)
  for(const s of [-1,1])for(const y of [-5,0,6]){
    slab(room,steel,s*4.88,y,-26.21,1.6,.59,.51,.189)
    disc(room,brass,s*4.97,y,-25.918,.21,.172)
  }
  slab(room,rubber,0,12.42,-27,11.39,2.55,1,.36)
  stencil(room,'ZENTRALE',0,12.42,-26.47,11.06,1.82,'#ffc980')
  slab(room,red,0,14.6,-26.789,3,.48,.64,.17)
  glow(room,0,14.6,-26,9,5,0xff4418)
  const alarm=new T.PointLight(0xff5122,39,12)
  room.add(alarm);alarm.position.set(0,14.6,-24)
  const desk=group(room)
  desk.rotation.x=-pi/2
  slab(desk,dark,0,0,-5.9,20.6,13,8.43,.93)
  slab(desk,steel,0,0,-1.76,25,17,1.39,1)
  slab(desk,brass,0,0,-1.34,25.09,17.09,.142,1)
  slab(desk,rubber,0,0,-1.055,24.94,16.94,.37,.94)
  for(const s of [-1,1]){
    slab(desk,rim,0,s*8.15,-.84,22.94,.309,.19,.082)
    slab(desk,rim,s*12.104,0,-.84,.311,15.58,.19,.07)
    for(let j=-5;j<=5;j++)disc(desk,0x8d9f9e,j*2.14,s*8.14,-.739,.087,.07,12)
    for(let j=-3;j<=3;j++)disc(desk,brass,s*12.1,j*2.31,-.731,.094,.069,12)
  }

  batch(room)
  room.traverse(o=>{if(o.isMesh)o.castShadow=false})
  return {room,update:t=>sweeps.forEach((s,i)=>s.rotation.z=t*.00078+i*1.87)}
}
