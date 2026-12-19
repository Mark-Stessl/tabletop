import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {group} from './model.js'

const pi=Math.PI,s=Math.sin,c=Math.cos
const walnut=0x5e3022,oak=0x9b5631,honey=0xda914c,cream=0xffdda1,red=0xc63c22
const ball=new T.SphereGeometry(1,20,14),cube=new T.BoxGeometry()
function part(parent,geometry,m,x,y,z){
  const obj=new T.Mesh(geometry,m.isMaterial?m:new T.MeshStandardMaterial({color:m}))
  obj.position.set(x,y,z);parent.add(obj);return obj
}
function box(g,m,x,y,z,w,h,d){
  const o=part(g,cube,m,x,y,z);o.scale.set(w,h,d);return o
}
function egg(g,m,x,y,z,w,h,d){
  const o=part(g,ball,m,x,y,z);o.scale.set(w,h,d);return o
}
function drum(g,m,x,y,z,r,h,bottom=r){
  return part(g,new T.CylinderGeometry(r,bottom,h,48),m,x,y,z)
}
function ring(g,m,y,r,t){
  part(g,new T.TorusGeometry(r,t,10,96),m,0,y,0).rotation.x=pi/2
}
function texture(draw){
  const cv=document.createElement('canvas');cv.width=cv.height=1024
  const p=cv.getContext('2d')
  draw(p)
  const map=new T.CanvasTexture(cv)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}
function pack(g){
  g.updateWorldMatrix(true,true)
  const inv=g.matrixWorld.clone().invert(),parts=[],drop=[]
  g.traverse(o=>{
    if(!o.isMesh||o.material.map||o.material.isMeshBasicMaterial)return
    const geo=o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
    const rgb=new Float32Array(geo.attributes.position.count*3)
    for(let i=0;i<rgb.length;i+=3)o.material.color.toArray(rgb,i)
    geo.setAttribute('color',new T.BufferAttribute(rgb,3));parts.push(geo);drop.push(o)
  })
  for(const o of drop)o.removeFromParent()
  part(g,mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.72}),0,0,0)
}

export function forest(scene){
  let seed=127
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const wood=texture(p=>{
    p.fillStyle='#a46138';p.fillRect(0,0,1024,1024)
    for(let k=0;k<16;k++){
      const y=k*64
      p.fillStyle='rgba(69,29,12,'+rand()*.16+')';p.fillRect(0,y,1024,64)
      p.fillStyle='#502b2388';p.fillRect(0,y,1024,1.8)
      for(let j=0;j<90;j++){
        const x=rand()*1250-260,v=y+rand()*64
        p.strokeStyle=j%3?'#3f190d20':'#ffce821f';p.lineWidth=.2+rand()*1.7
        p.beginPath();p.moveTo(x,v);p.bezierCurveTo(x+95,v+rand()*7,x+152,v-6,x+350,v);p.stroke()
      }
    }
  })
  const paper=texture(p=>{
    const f=p.createLinearGradient(0,0,0,1024)
    f.addColorStop(0,'#1c483c');f.addColorStop(.58,'#608742');f.addColorStop(1,'#163f37')
    p.fillStyle=f;p.fillRect(0,0,1024,1024)
    for(let k=0;k<12;k++){
      const x=k*86+42
      p.fillStyle='#b8ce6221';p.fillRect(x-39,0,78,1024)
      p.strokeStyle='#e2d99142';p.lineWidth=2;p.beginPath();p.moveTo(x,1024)
      for(let y=1024;y>=0;y-=8)p.lineTo(x+13*s(y*.017+k),y)
      p.stroke()
      for(let j=0;j<19;j++){
        const y=54*j+14,a=j%2?1:-1,u=x+13*s(y*.017+k)
        p.fillStyle=j%3?'#c3d76a68':'#153b31a6'
        p.beginPath();p.ellipse(u+a*13,y-12,9,21,a*.77,0,pi*2);p.fill()
        if((j+2*k)%7===0){
          p.fillStyle='#f9d782ab'
          for(let l=0;l<5;l++){p.beginPath();p.arc(u+7*c(l*1.257),y+7*s(l*1.257),4,0,pi*2);p.fill()}
        }
      }
    }
  })
  const glass=texture(p=>{
    const f=p.createLinearGradient(0,0,0,1024)
    f.addColorStop(0,'#ffd484');f.addColorStop(.5,'#ffb04e');f.addColorStop(1,'#285844')
    p.fillStyle=f;p.fillRect(0,0,1024,1024)
    for(let row=0;row<3;row++){
      p.fillStyle=['#a37f42','#516e3a','#163e32'][row]
      for(let j=0;j<8;j++){
        const x=rand()*1024,y=300+row*210+rand()*352
        p.fillRect(x,y,15,1024)
        for(let l=0;l<85;l++){p.beginPath();p.arc(x+rand()*300-150,y+rand()*210-105,12+rand()*42,0,pi*2);p.fill()}
      }
    }
    for(let i=0;i<150;i++){p.fillStyle='#fff5abac';p.beginPath();p.arc(rand()*1024,rand()*1024,rand()*6,0,pi*2);p.fill()}
  })
  const shade=texture(p=>{
    const f=p.createRadialGradient(512,512,0,512,512,512)
    f.addColorStop(0,'#261207e0');f.addColorStop(.58,'#25160e99');f.addColorStop(1,'#14080100')
    p.fillStyle=f;p.fillRect(0,0,1024,1024)
  })
  function shadow(g,x,y,z,r,d=r){
    part(g,new T.PlaneGeometry(r,d),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}),x,y,z).rotation.x=-pi/2
  }
  const linen=new T.MeshBasicMaterial({map:texture(p=>{
    const f=p.createLinearGradient(0,0,0,1024)
    for(const [a,b] of [[0,'#e28d40'],[.32,'#ffde8a'],[.63,'#fff3b7'],[1,'#efa559']])f.addColorStop(a,b)
    p.fillStyle=f;p.fillRect(0,0,1024,1024)
    for(let i=0;i<32;i++){
      const pleat=p.createLinearGradient(i*32,0,i*32+32,0)
      pleat.addColorStop(0,'#71330c42');pleat.addColorStop(1,'#fffce400')
      p.fillStyle=pleat;p.fillRect(i*32,0,32,1024)
      p.fillStyle='#9f4b184d';p.beginPath();p.ellipse(i*32+16,887,7,44,.12,0,pi*2);p.fill()
    }
    for(const y of [64,812,957])p.fillRect(0,y,1024,9)
  })})
  function vine(g,x,y,z,n){
    const points=[]
    for(let k=0;k<=n;k++){
      const u=x+.19*s(k*.95),v=y-k*.34
      points.push(new T.Vector3(u,v,z))
      const sign=k%2?-1:1
      egg(g,[0x346432,0x679143,0x92af45][k%3],u+.24*sign,v-.18,z+.08,.19,.38,.077).rotation.z=sign*.86
    }
    part(g,new T.TubeGeometry(new T.CatmullRomCurve3(points),n*2,.035,6),0x445923,0,0,0)
  }
  function plant(g,x,y,z,scale,spread=1){
    const pot=group(g,x,y,z);pot.scale.setScalar(scale)
    drum(pot,0xaa4827,0,.61,0,.82,1.22,.55);ring(pot,honey,1.09,.79,.095)
    drum(pot,walnut,0,1.22,0,.74,.08)
    ring(pot,cream,.86,.752,.024);ring(pot,honey,.23,.616,.047)
    const leaves=group(pot);leaves.scale.set(spread,1,spread)
    for(let i=0;i<13;i++){
      const frond=group(leaves,0,1.18,0);frond.rotation.y=i*2.4
      const blade=group(frond);blade.rotation.z=.17+rand()*1.16
      const h=.92+rand()*.54
      egg(blade,[0x417337,0x679439,0x225936][i%3],0,h,0,.37,h,.11)
      egg(blade,0x99a746,0,h*.95,.086,.023,h*.91,.025)
    }
  }
  function cap(g,y,r){
    egg(g,cream,0,y-.1*r,0,r*.95,r*.24,r*.95)
    egg(g,red,0,y,0,r,r*.44,r)
    for(let i=0;i<8;i++){
      const a=i*pi/4
      const mark=egg(g,0xffdb94,.69*r*c(a),y+.311*r,.69*r*s(a),.106*r,.028*r,.106*r)
      mark.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(.42*c(a),1,.42*s(a)).normalize())
    }
    egg(g,cream,0,y+.43*r,0,.17*r,.026*r,.17*r)
  }
  const furniture=group(scene)
  scene.background=new T.Color(0x182b26)
  const boards=new T.MeshStandardMaterial({map:wood})
  const floor=-5.65
  drum(furniture,boards,0,floor-.2,0,26,.4)
  drum(furniture,0x275048,0,floor+.045,0,15.2,.085)
  for(const r of [14.85,14.53,10.36,9.98])ring(furniture,honey,floor+.09,r,.065)
  for(let i=0;i<6;i++){
    const radial=group(furniture);radial.rotation.y=(i+.5)*pi/3
    const stool=group(radial,0,floor+.09,12.64)
    shadow(stool,0,.015,0,6.1)
    drum(stool,oak,0,.28,0,1.32,.56,1.57)
    drum(stool,cream,0,1.17,0,.86,1.52,1.21)
    ring(stool,honey,.69,1.14,.085)
    cap(stool,2.1,2.13)
    for(let j=0;j<5;j++){
      const petal=group(radial,0,floor+.1,14.18);petal.rotation.y=j*pi*.4
      egg(petal,0xd5a650,0,0,.26,.116,.024,.25)
    }
  }
  shadow(furniture,0,floor+.12,0,20)
  drum(furniture,walnut,0,-5,0,3.8,.92,4.52)
  drum(furniture,oak,0,-3.04,0,2.1,3.77,2.77)
  drum(furniture,walnut,0,-.7,0,9.5,1.02,9.17)
  ring(furniture,honey,-.63,9.38,.093)
  const top=drum(furniture,boards,0,-.27,0,9.5,.28)
  top.receiveShadow=true
  ring(furniture,oak,-.27,9.47,.14)
  drum(furniture,0x256056,0,-.108,0,7.99,.042).receiveShadow=true
  for(const r of [7.6,7.84,3.36,3.44])ring(furniture,0xe6b964,-.075,r,.023)
  for(let j=0;j<6;j++){
    const place=group(furniture);place.rotation.y=(j+.5)*pi/3
    for(const k of [-1,1])for(let q=0;q<5;q++){
      const leaf=egg(place,0xeabe79,k*(.17+.28*q),-.077,7.12-.13*q,.112,.018,.25)
      leaf.rotation.y=k*(q%2?.13:1.04)
    }
  }
  shadow(furniture,0,-.066,0,6.35)
  pack(furniture)
  const arched=new T.Shape()
  arched.moveTo(-4,0);arched.lineTo(4,0);arched.lineTo(4,5);arched.absarc(0,5,4,0,pi,false);arched.closePath()
  const pane=new T.ShapeGeometry(arched,36)
  const uv=pane.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/8+.5,uv.getY(i)/9)
  const ceiling=group(scene)
  drum(ceiling,boards,0,12.62,0,25.25,.62)
  for(let k=0;k<8;k++){
    const beam=group(ceiling);beam.rotation.y=(k+.5)*pi/4
    box(beam,walnut,0,12.16,12.34,.66,.63,24.68)
  }
  pack(ceiling)
  const walls=[]
  for(let i=0;i<8;i++){
    const panel=group(scene);walls.push(panel);panel.rotation.y=i*pi/4
    const wall=group(panel,0,floor,-23)
    box(wall,new T.MeshStandardMaterial({map:paper}),0,9,-.31,19.12,18,.62)
    for(const y of [.5,4.8,17.55])box(wall,walnut,0,y,.19,19.15,.88,.62)
    box(wall,oak,0,2.65,.06,18.98,3.8,.15)
    for(let j=-9;j<=9;j++)box(wall,walnut,j,2.6,.18,.091,3.5,.17)
    box(wall,honey,0,5.14,.51,19,.085,.09)
    box(wall,walnut,-9.31,9,.21,.65,18,.72)
    if(i%2===0){
      const win=group(wall,0,5.3,.55)
      part(win,pane,new T.MeshBasicMaterial({map:glass}),0,0,0)
      for(const x of [-4,4])box(win,walnut,x,2.5,0,.52,5.1,.46)
      part(win,new T.TorusGeometry(4,.26,10,52,pi),walnut,0,5,0)
      box(win,walnut,0,4.46,.11,.21,8.94,.26)
      box(win,walnut,0,5,.12,8,.23,.26)
      for(const k of [-1,1])box(win,walnut,k*1.414,6.414,.1,.17,4,.19).rotation.z=-k*pi/4
      box(win,oak,0,.04,.32,9,.33,1.28)
      box(wall,walnut,0,2.06,2,11,3.95,2.75)
      box(wall,oak,0,4.18,2,11.44,.32,3.25)
      for(let k=-1;k<=1;k++)for(let row=0;row<2;row++){
        box(wall,oak,k*3.55,1.22+row*1.7,3.42,3.35,1.49,.18)
        egg(wall,honey,k*3.55,1.22+row*1.7,3.59,.18,.18,.17)
      }
      plant(wall,-3.66,4.34,2.24,1.03,.61)
      for(const side of [-1,1]){
        vine(wall,side*4.86,16.98,.83,side<0?10:14)
        vine(wall,side*5.65,16.98,.81,7)
        box(wall,oak,side*4.86,17.1,.69,2.42,.26,.7)
      }
      for(let j=0;j<3;j++){
        const book=group(wall,-.65,4.47+j*.26,2.53)
        book.rotation.y=[-.15,.08,-.24][j]
        box(book,[0x284d40,0x903d26,0x3e6573][j],0,0,0,2.21,.26,1.43)
        box(book,cream,0,0,.72,2.08,.14,.025)
      }
      const mug=group(wall,1.49,4.34,2.49)
      drum(mug,0x487768,0,.435,0,.448,.87,.345)
      drum(mug,walnut,0,.875,0,.397,.021)
      ring(mug,cream,.87,.426,.04)
      part(mug,new T.TorusGeometry(.24,.065,8,24),0x487768,.471,.49,0)
      const mini=group(wall,3.55,4.34,2)
      drum(mini,cream,0,.56,0,.33,1.12,.54);cap(mini,1.32,1.13)
    }else{
      const shelf=group(wall,0,0,1.92)
      box(shelf,walnut,0,6,-1.15,10,12,.34)
      for(const x of [-5,5])box(shelf,oak,x,6,0,.42,12,2.85)
      for(let j=0;j<5;j++){
        box(shelf,oak,0,.63+2.86*j,0,10.97,.41,3.04)
        if(j===4)break
        for(let k=0;k<15;k++){
          const x=(k-7)*.616,y=.84+j*2.86,h=1.35+rand()*.97
          const color=[0x304d42,0x9b4228,0xc58237,0x6a3725,0x426466,0x8c7c40][Math.floor(rand()*6)]
          const depth=.18+.11*s(k*7+j*3)
          box(shelf,color,x,y+h/2,depth,.54,h,1.68)
          box(shelf,0xe3bc79,x,y+h+.003,depth,.422,.012,1.45)
          if((k+j)%3===0){
            box(shelf,walnut,x,y+h*.59,depth+.851,.412,.398,.02)
            box(shelf,honey,x,y+h*.59,depth+.868,.161,.161,.024).rotation.z=.785
          }else{
            for(let l=0;l<3;l++)box(shelf,honey,x,y+h*.66-l*.105,depth+.86,l===2?.18:.308,.032,.03)
          }
          for(const d of [.26,h-.24])box(shelf,cream,x,y+d,depth+.856,.53,.056,.03)
        }
      }
      plant(shelf,-3.48,12.28,.22,1.02,.58)
      for(const k of [-1,1]){
        box(shelf,walnut,k*4.7,.21,0,.66,.45,2.42)
        box(shelf,honey,k*5,6.34,1.46,.082,11.02,.076)
        for(let j=0;j<5;j++)egg(shelf,honey,k*5,.63+2.86*j,1.55,.088,.088,.053)
      }
      box(shelf,walnut,0,11.97,1.56,11.18,.167,.17)
      vine(shelf,-4.78,12.25,1.82,9)
      vine(shelf,-4.14,12.25,1.81,5)
      if(i===1){
        const clock=group(shelf,1,14.62,-1.61)
      for(const [m,r,z] of [[walnut,1.96,0],[cream,1.69,.2]])drum(clock,m,0,0,z,r,.32).rotation.x=pi/2
      part(clock,new T.TorusGeometry(1.76,.054,8,48),honey,0,0,.36)
      egg(clock,honey,0,0,.541,.145,.145,.091)
      for(let j=0;j<12;j++){
        const hand=group(clock);hand.rotation.z=j*pi/6
        box(hand,walnut,0,1.43,.39,.082,.246,.064)
        if(j===2||j===10)box(hand,walnut,0,j===2?.42:.62,.45,.087,j===2?.84:1.24,.062)
      }
      }else{
        const cluster=group(shelf,1.88,12.28,0)
        for(let k=0;k<3;k++){
          const mushroom=group(cluster,k*1.41-1.42,0,k%2?-.32:.64)
          mushroom.scale.setScalar([.78,1.37,.64][k])
          drum(mushroom,cream,0,.79,0,.36,1.58,.55)
          cap(mushroom,1.7,1.07)
        }
      }
      plant(wall,7.39,0,2.12,1.52,.40)
      shadow(wall,7.39,.025,2.12,3.54)
    }
    const lamp=group(wall,-7.18,0,5.08)
    drum(lamp,walnut,0,.28,0,1.4,.56)
    drum(lamp,honey,0,4.48,0,.135,8.8)
    drum(lamp,linen,0,9,0,1.06,2.68,1.87)
    ring(lamp,oak,7.68,1.87,.075);ring(lamp,honey,10.32,1.07,.062)
    ring(lamp,honey,.47,1.35,.055)
    drum(lamp,oak,0,.7,0,.31,.32,.72)
    for(const y of [1,6.98,7.41])egg(lamp,honey,0,y,0,.27,.25,.27)
    drum(lamp,walnut,.71,6.94,0,.027,1.54)
    egg(lamp,honey,.71,6.11,0,.105,.15,.105)
    if(i===0||i===1||i===7){
      const light=new T.PointLight(0xffaf50,104,15)
      light.position.set(.13,8.96,-.66);lamp.add(light)
    }
    shadow(wall,0,.02,2.1,16,6.3)
    shadow(wall,-7.18,.024,5.08,4.1)
    pack(panel)
  }
  return wide=>{
    ceiling.visible=!wide
    walls.forEach((g,i)=>{g.visible=!wide||i<3||i>5})
  }
}
