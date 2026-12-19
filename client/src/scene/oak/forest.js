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
function texture(draw,resolution=1024){
  const cv=document.createElement('canvas');cv.width=cv.height=resolution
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
  const linen=new T.MeshBasicMaterial({color:0xe9dbcf,map:texture(p=>{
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
  function stem(parent,points,r=.025,color=0x51672a){
    const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
    part(parent,new T.TubeGeometry(curve,points.length*3,r,6),color,0,0,0)
  }
  // Fold each leaf along its midrib. Give both faces their own normals.
  function blade(profile){
    const vertices=[],faces=[],uv=[]
    for(const side of [1,-1]){
      const base=vertices.length/3
      for(let j=0;j<profile.length;j++){
        const t=j/(profile.length-1)
        for(let k=-1;k<=1;k++){
          vertices.push(k*profile[j],-t,.19*t*t-.20*profile[j]*Math.abs(k))
          uv.push(.5+.5*k,t)
        }
        if(!j)continue
        for(let k=0;k<2;k++){
          const a=base+(j-1)*3+k
          const tri=[a,a+3,a+1,a+1,a+3,a+4]
          faces.push(...(side>0?tri:tri.reverse()))
        }
      }
    }
    const geo=new T.BufferGeometry()
    geo.setIndex(faces)
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.computeVertexNormals()
    return geo
  }
  const ivy=blade([.012,.29,.39,.395,.34,.28,.20,.12,.064,.002])
  const lance=blade([.008,.1,.152,.181,.186,.17,.138,.101,.06,.025,.002])
  function leaf(parent,shape,color,length){
    const tip=group(parent)
    tip.scale.setScalar(length)
    part(tip,shape,color,0,0,0)
    stem(tip,[[0,0,.005],[0,-.3,.022],[0,-.59,.072],[0,-.87,.15]],.009,0xb0be54)
    return tip
  }
  function planter(g,x,y,z,scale){
    const pot=group(g,x,y,z)
    pot.scale.setScalar(scale)
    const profile=[[0,0],[.49,0],[.54,.035],[.55,.14],[.74,.94],[.79,.98],
      [.81,1.04],[.81,1.18],[.78,1.23],[.69,1.23],[.655,1.18],[.655,1.06],[.44,.15],[0,.15]]
    part(pot,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),48),0xb55631,0,0,0)
    ring(pot,0xe29b59,1.16,.806,.022)
    ring(pot,cream,.86,.724,.015)
    ring(pot,0x743723,.115,.554,.027)
    drum(pot,0x351e15,0,.911,0,.641,.068)
    for(let i=0;i<38;i++){
      const a=i*2.4,r=.545*Math.sqrt((i+.5)/38)
      egg(pot,[0x533221,0x774a30,0x432619,0x5e3b2b][i%4],r*s(a),.943,r*c(a),.048,.025,.038)
    }
    return pot
  }
  function plant(g,x,y,z,scale,spread=1){
    const pot=planter(g,x,y,z,scale)
    for(let i=0;i<11;i++){
      const branch=group(pot)
      branch.rotation.y=i*2.4
      const outer=i<7
      const height=outer?1.54+.19*s(i*4):1.99+.22*c(i*5)
      const reach=(outer?.61:.24)*spread
      stem(branch,[[0,.93,.12],[0,1.21,.19],[0,height,reach]],.024)
      const node=group(branch,0,height,reach)
      const frond=leaf(node,lance,[0x2d683a,0x54863b,0x85a542,0x417337][i%4],outer?1.16:1.55)
      frond.rotation.x=-pi+(outer?.45:.17)*spread
      frond.rotation.y=.18*c(i)
    }
    return pot
  }
  function trailingPlant(shelf){
    const pot=planter(shelf,-3.87,12.285,.55,.92)
    for(let i=0;i<6;i++){
      const sprig=group(pot)
      sprig.rotation.y=i*1.04
      stem(sprig,[[0,.93,0],[0,1.24,.15],[0,1.55,.39]])
      const leafRoot=group(sprig,0,1.55,.39)
      leaf(leafRoot,ivy,i%2?0x789b38:0x427538,.74).rotation.x=-2.02
    }
    for(const sign of [-1,1]){
      const n=sign<0?10:6
      const path=[[0,.94,.18],[sign*.23,1.43,.54],[sign*.48,1.23,1.17],[sign*.55,.39,1.62]]
      for(let k=0;k<n;k++){
        const x=sign*(.55+.18*s(k*.79)),y=-k*.37,z=1.77+.08*c(k*.85)
        path.push([x,y,z])
        const side=k%2?1:-1
        const base=group(pot,x,y,z)
        const tip=leaf(base,ivy,[0x84a935,0x3c772e,0x619537,0x44692b][(k+(sign+1))%4],.74-.023*k)
        tip.rotation.set(-.19-.11*c(k),side*.27,side*(.66+.23*s(k)))
      }
      stem(pot,path,.033)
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
  // Quarter-sawn rim with a narrow double inlay.
  const veneer=texture(p=>{
    p.translate(512,512)
    for(let i=0;i<24;i++){
      p.rotate(pi/12)
      p.fillStyle=['#a45d34','#af683c','#99532e','#aa5e32'][i%4]
      p.beginPath();p.moveTo(0,0);p.lineTo(-72,540);p.lineTo(72,540);p.fill()
      for(let j=-64;j<65;j+=2){
        p.strokeStyle=j%6?'#50211147':'#ffce8450'
        p.lineWidth=.85
        p.beginPath();p.moveTo(j*.8,420);p.quadraticCurveTo(j+6*c(j),474,j,520);p.stroke()
      }
      p.strokeStyle='#572819';p.beginPath();p.moveTo(56,426);p.lineTo(68,516);p.stroke()
    }
    for(const r of [438,444,498,502]){
      p.beginPath();p.arc(0,0,r,0,2*pi);p.strokeStyle=r%4?'#efb66a':'#5f301e';p.lineWidth=2;p.stroke()
    }
  })
  ring(furniture,walnut,-.46,9.43,.074)
  ring(furniture,honey,-.92,9.29,.046)
  const top=drum(furniture,new T.MeshStandardMaterial({map:veneer,roughness:.48}),0,-.27,0,9.5,.28)
  top.receiveShadow=true
  ring(furniture,oak,-.27,9.47,.14)
  const felt=texture(p=>{
    p.translate(1024,1024)
    const green=p.createRadialGradient(0,0,300,0,0,1024)
    green.addColorStop(0,'#30695c');green.addColorStop(.82,'#255e51')
    green.addColorStop(.94,'#18483e');green.addColorStop(1,'#103b33')
    p.fillStyle=green;p.fillRect(-1024,-1024,2048,2048)
    p.save();p.rotate(pi/4)
    for(let j=-1030;j<1030;j+=3){
      p.fillStyle='#fffdcd12';p.fillRect(j,-1040,1,2080)
      p.fillStyle='#02171229';p.fillRect(-1040,j,2080,1)
    }
    p.restore()
    p.lineCap='round'
    for(const [r,w,d] of [[1004,4,0],[991,3,9],[947,3,0],[469,3,8],[452,5,0],[430,2,0]]){
      p.setLineDash(d?[d,7]:[])
      p.beginPath();p.arc(0,0,r,0,2*pi);p.lineWidth=w;p.strokeStyle='#e7bf74';p.stroke()
    }
    p.setLineDash([])
    for(let j=0;j<72;j++){
      p.rotate(pi/36)
      p.fillStyle=j%3?'#9eb078':'#f3ca7b'
      for(const k of [-1,1]){
        p.beginPath();p.ellipse(k*11,969,13,5,k*.48,0,2*pi);p.fill()
      }
    }
    // Six embroidered acorns with paired sprays of leaves.
    for(let i=0;i<6;i++){
      p.rotate(pi/3)
      p.save();p.translate(0,816)
      for(const side of [-1,1]){
        p.save();p.scale(side,1)
        p.strokeStyle='#d2aa62';p.lineWidth=4
        p.beginPath();p.moveTo(0,64);p.quadraticCurveTo(85,55,157,-7);p.stroke()
        for(let j=0;j<4;j++){
          const x=45+j*31,y=59-.0026*x*x
          for(const k of [-1,1]){
            p.save();p.translate(x,y);p.rotate(-.43+k*.86)
            p.fillStyle=k===1?'#b9bd75':'#e5bf74'
            p.beginPath();p.moveTo(0,0);p.bezierCurveTo(17,-18,36,-9,45,0)
            p.bezierCurveTo(28,10,16,14,0,0);p.fill()
            p.strokeStyle='#786337';p.lineWidth=1.5;p.beginPath();p.moveTo(0,0);p.lineTo(31,0);p.stroke()
            p.restore()
          }
        }
        p.restore()
      }
      p.fillStyle='#f0bd68';p.beginPath();p.moveTo(-26,-6)
      p.quadraticCurveTo(-26,25,0,38);p.quadraticCurveTo(26,25,26,-6);p.fill()
      p.strokeStyle='#ffe1a0';p.lineWidth=6;p.beginPath();p.moveTo(0,-24);p.lineTo(10,-40);p.stroke()
      p.fillStyle='#c08341';p.beginPath();p.arc(0,-4,31,pi,2*pi);p.fill()
      p.strokeStyle='#ffda8b';p.lineWidth=3;p.stroke()
      p.restore()
    }
  },2048)
  const cloth=new T.MeshStandardMaterial({map:felt,roughness:1})
  drum(furniture,cloth,0,-.108,0,7.99,.042).receiveShadow=true
  ring(furniture,0x153f36,-.103,7.99,.027)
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
    for(let j=-8;j<=8;j++)box(wall,walnut,j,2.6,.18,.091,3.5,.17)
    box(wall,honey,0,5.14,.51,19,.085,.09)
    box(wall,walnut,-9.31,9,.21,.65,18,.72)
    box(wall,walnut,9.21,9,.21,.48,18,.62)
    if(i%2===0){
      const win=group(wall,0,5.3,.55)
      part(win,pane,new T.MeshBasicMaterial({map:glass}),0,0,0)
      for(const x of [-4,4])box(win,walnut,x,2.5,0,.52,5.1,.46)
      part(win,new T.TorusGeometry(4,.26,10,52,pi),walnut,0,5,0)
      box(win,walnut,0,4.46,.11,.21,8.94,.26)
      box(win,walnut,0,5,.12,8,.23,.26)
      for(const k of [-1,1])box(win,walnut,k*1.414,6.414,.1,.17,4,.19).rotation.z=-k*pi/4
      box(win,oak,0,.04,.32,9,.33,1.28)
      box(wall,walnut,0,2.15,2.43,11,3.73,2.75)
      box(wall,0x442218,0,.16,2.43,10.76,.32,2.52)
      box(wall,oak,0,4.18,2.43,11.32,.32,3.12)
      box(wall,walnut,0,3.99,2.43,11.15,.095,2.91)
      for(let k=-1;k<=1;k++)for(let row=0;row<2;row++){
        box(wall,oak,k*3.55,1.22+row*1.7,3.875,3.35,1.49,.18)
        egg(wall,honey,k*3.55,1.22+row*1.7,4.07,.18,.18,.17)
      }
      plant(wall,-3.61,4.34,2.58,.95,1.02)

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
      const shelf=group(wall,0,0,2.23)
      box(shelf,walnut,0,6,-1.15,10,12,.34)
      for(const x of [-5,5])box(shelf,oak,x,6.27,0,.42,11.39,2.85)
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
      trailingPlant(shelf)
      for(const k of [-1,1]){
        box(shelf,walnut,k*4.7,.21,0,.66,.45,2.42)
        for(let j=0;j<4;j++)box(shelf,honey,k*5,2.06+j*2.86,1.433,.075,2.33,.038)
        for(let j=0;j<5;j++)egg(shelf,honey,k*5,.63+2.86*j,1.55,.088,.088,.053)
      }
      box(shelf,walnut,0,11.81,0,10.76,.13,2.97)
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
      plant(wall,7.37,0,2.19,1.37,1.13)
      shadow(wall,7.37,.025,2.19,3.54)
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
      const light=new T.PointLight(0xffaf50,70,14)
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
