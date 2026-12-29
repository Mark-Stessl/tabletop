import {finishMaterials} from './finishes.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {charges} from './arms.js'

export function chamber(scene,{group,mesh,box,cyl,lump,batch,desk}){
  const {wash,finish}=finishMaterials()
  const room=group(scene),shell=group(room),furniture=group(scene)
  const wood=0x66341f,edge=0x925332,deep=0x391d17,gold=0xd39b48,iron=0x30292b
  const pi=Math.PI,stones=[0x74625a,0x79675d,0x806b62,0x75635d,0x776659]
  const lit=color=>new T.MeshBasicMaterial({color})
  function soft(p,color,x,y,z,w,h,d,r=.09){
    const geo=new RoundedBoxGeometry(w,h,d,1,r)
    geo.computeVertexNormals()
    return mesh(p,geo,color,x,y,z)
  }
  function beam(p,col,x,y,z,u,v,t,r){
    const a=new T.Vector3(x,y,z),b=new T.Vector3(u,v,t)
    const m=box(p,col,(x+u)/2,(y+v)/2,(z+t)/2,r,a.distanceTo(b),r)
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize())
  }
  // Oak table and woven carpet
  soft(furniture,edge,0,-1.47,0,35.8,1.24,19,.24)
  mesh(furniture,new T.PlaneGeometry(34.42,18.62),desk,0,-.844,0).rotation.x=-pi/2
  for(const k of [-1,1]){
    box(furniture,wood,0,-2.62,k*8.46,32.8,1.24,.58)
    box(furniture,gold,0,-2.32,k*8.77,32.8,.08,.08)
    for(const j of [-1,1]){
      const x=k*15.7,z=j*8
      soft(furniture,wood,x,-6,z,1.41,8,1.41)
      for(const y of [-3.6,-8.93])soft(furniture,edge,x,y,z,1.7,.45,1.7)
      for(let i=0;i<3;i++)lump(furniture,gold,k*(16.82-i*.34),-.827,j*9,.084,.042)
    }
  }
  box(furniture,0x412f29,0,-10.32,0,100, .45,100)
  for(let i=-6;i<=6;i++)for(let j=-5;j<=6;j++)
    soft(furniture,[0x564744,0x625250,0x504240][Math.abs(i*11+j*7)%3],i*5+(j%2)*2.5,-10.15,j*4,4.98,.3,3.98)
  for(const [i,col] of [0x58211f,0xaf773f,0x78282a,0xd1934c,0x65242a].entries())
    box(furniture,col,0,-9.96+.018*i,0,46-i*.73,.055,31-i*.73)
  for(const k of [-1,1])for(let i=-8;i<=8;i++)
    box(furniture,0xb47c42,i*2,-9.84,k*14.63,.43,.045,.43).rotation.y=pi/4
  for(let i=0;i<4;i++){
    const a=i*pi/2,g=group(furniture,20.6*Math.sin(a),-9.85,12.58*Math.cos(a))
    wash(furniture,g.position.x,-9.818,g.position.z,10,9,0x1d0806,.74).rotation.x=-pi/2
    g.rotation.y=a
    g.scale.y=i===2?1.39:1.12
    soft(g,edge,0,4.6,0,6,.58,5.4)
    soft(g,0x505227,0,5.14,0,5.65,.71,5,.3)
    for(const k of [-1,1]){
      for(const j of [-1,1])soft(g,wood,k*2.59,j===1?4.7:2.23,j*2.28,.6,j===1?9.4:4.46,.6)
      soft(g,edge,k*2.59,8.82,2.28,.81,.39,.81)
      lump(g,gold,k*2.59,9.54,2.28,.42,.49)
      box(g,wood,k*2.59,1.56,0,.32,.38,4.6)
    }
    for(const k of [-1,1]){
      for(const y of [5.4,8.48,9.19])soft(g,gold,k*2.59,y,2.28,.67,.085,.67)
      for(let j=-2;j<=2;j++)lump(g,0xb99354,j*.87,5.51,k*1.47,.078,.024)
      box(g,edge,k*2.91,4.36,0,.19,.29,5.27)
      for(let j=-3;j<=3;j++)lump(g,gold,k*3.017,4.36,j*.67,.061)
    }
    for(const x of [-1.72,-.86,0,.86,1.72])box(g,edge,x,6.14,2.3,.24,1.56,.31)
    soft(g,wood,0,7.71,2.3,4.65,2.25,.44)
    soft(g,edge,0,8.85,2.3,4.72,.38,.55)
    box(g,gold,0,7.82,2.05,.7,.7,.09).rotation.z=pi/4
  }
  for(const k of [-1,1]){
    for(let j=-7;j<=7;j++){
      const medallion=group(furniture,j*2.08,-1.47,k*9.51)
      medallion.rotation.y=k<0?pi:0
      box(medallion,deep,0,0,0,.54,.54,.05).rotation.z=pi/4
      box(medallion,gold,0,0,.04,.32,.32,.04).rotation.z=pi/4
      for(const q of [-1,1])lump(medallion,gold,q*.55,0,.04,.063)
    }
    for(const y of [-1.03,-1.91])soft(furniture,deep,0,y,9.49,34.25,.065,.08)
    for(const j of [-1,1]){
      const x=k*15.7,z=j*8
      wash(furniture,x,-9.84,z,5,5,0x1d0b08,.79).rotation.x=-pi/2
      beam(furniture,wood,x,-5.24,z,x-k*2.6,-2.62,z,.71)
      for(const y of [-4.18,-8.4])soft(furniture,gold,x,y,z,1.46,.14,1.46)
    }
  }
  wash(furniture,0,-9.83,0,46,30,0x18080b,.86).rotation.x=-pi/2
  // Interlocked diamond border on the deep red rug
  for(const side of [-1,1]){
    for(let i=-9;i<=9;i++){
      const x=side*21.84,z=i*1.45
      const ornament=group(furniture,x,-9.824,z)
      ornament.rotation.y=pi/4
      for(const j of [-1,1]){
        box(ornament,0xe3aa54,j*.47,0,0,.074,.022,1)
        box(ornament,0xe3aa54,0,0,j*.47,1,.022,.074)
      }
      box(ornament,0xb6753d,0,0,0,.34,.022,.34)
    }
  }
  // Faceted bay walls face the table.
  function wall(x,z,a,w,flue=false){
    const p=group(shell,x,0,z);p.rotation.y=a
    box(p,0x352924,0,4,-.78,w,28,.9)
    for(let i=0;i<14;i++){
      const n=Math.round(w/3.5),step=w/n
      for(let j=0;j<=n;j++){
        const l=Math.max(0,j-(i%2)*.5),r=Math.min(n,j+1-(i%2)*.5)
        if(l>=r)continue
        soft(p,stones[(i*13+j*3+i*j)%5],step*(l+r-n)/2,i*2-9,-.21,step*(r-l)-.048,1.96,.52+.07*Math.sin(i*18+j*7),.165)
      }
    }
    for(const k of [-1,1]){
      soft(p,wood,k*(w/2-.16),3, .46,1.04,26,1.14)
      beam(p,wood,k*(w/2-.2),10,.62,k*(w/2-(flue?3.38:4)),14.7,.62,.86)
      for(const y of [-8,10])soft(p,edge,k*(w/2-.16),y,.46,1.29,.58,1.4)
    }
    for(const k of [-1,1]){
      wash(p,k*(w/2-.16),3,.14,6,40,0x180b09,.76)
      for(const y of [9.56,10.43,-7.5]){
        soft(p,iron,k*(w/2-.16),y,.46,1.19,.25,1.29)
        for(const v of [-1,1])lump(p,gold,k*(w/2-.16)+v*.35,y,1.12,.071)
      }
    }
    wash(p,0,14,.14,w*1.6,6,0x1e0e08,.83)
    if(flue){
      // Leave a stone reveal on either side of the chimney.
      const end=4.23,length=w/2-end
      for(const k of [-1,1]){
        soft(p,wood,k*(end+length/2),14.8,.55,length,1.4,1.44)
        soft(p,iron,k*(end+.27),14.8,.55,.24,1.48,1.53)
        lump(p,gold,k*(end+.27),14.8,1.34,.075)
      }
    }else soft(p,wood,0,14.8,.55,w,1.4,1.44)
    box(p,deep,0,-9,.32,w,2,.75)
    return p
  }
  const back=wall(0,-21,0,26)
  const left=wall(-20,-16,.62,17.22,true),right=wall(20,-16,-.62,17.22)
  for(const k of [-1,1]){
    const side=wall(k*27,11,-k*pi/2,44)
    const shelf=group(side,-k*15.3,.46,0)
    wash(shelf,0,-.8,.14,13,5,0x170d0a,.84)
    soft(shelf,wood,0,0,1.4,8.48,.5,2.77)
    for(const j of [-1,1]){
      beam(shelf,wood,j*3,-2,.38,j*3,-.17,2.41,.4)
      box(shelf,iron,j*3,0,2.8,.52,.52,.12)
      lump(shelf,gold,j*3,0,2.88,.125)
    }
    for(let i=0;i<6;i++){
      const x=-3.41+i*.59,h=1.86+.44*Math.cos(4*i)
      soft(shelf,[0x723422,0x354539,0x55403a][i%3],x,h/2+.25,1.42,.575,h,1.47)
      for(const y of [.53,h-.03])box(shelf,gold,x,y,2.17,.54,.064,.035)
    }
    for(let i=0;i<3;i++){
      const x=1.14+i*.91,h=1.32+.54*Math.sin(i*2)
      cyl(shelf,0xe6b978,x,.25+h/2,1.7,.26,h)
      cyl(shelf,gold,x,.32,1.7,.38,.15)
      lump(shelf,lit(0xffe6a1),x,h+.49,1.7,.12,.32)
      wash(shelf,x,h+.49,1.96,3,3,0xff8824,.5,true)
    }
    wash(shelf,1.87,1.91,.16,10,9,0xff8e42,.41,true)
  }
  box(shell,0x48251a,0,18.42,2,56,1,48)
  for(let i=-3;i<=3;i++)soft(shell,wood,i*7,17.04,1,1.32,1.8,46)
  soft(back,wood,0,11.86,1.24,19.5,.36,.38)
  for(const k of [-1,1])lump(back,gold,k*9.76,11.86,1.24,.46)
  for(let i=0;i<4;i++){
    const x=(i-1.5)*4.46
    const cv=document.createElement('canvas');cv.width=384;cv.height=600
    const ctx=cv.getContext('2d')
    ctx.scale(6,6)
    for(const d of [0,2,3]){
      ctx.fillStyle=d===2?'#e1ac55':['#a92122','#144f88','#b87917','#105843'][i]
      ctx.fill(new Path2D('M'+d+' 0 H'+(64-d)+' V'+(100-d*1.6)+' L32 '+(86-d*1.25)+' L'+d+' '+(100-d*1.6)+'Z'))
    }
    ctx.fillStyle='#ffdc8c';ctx.fill(new Path2D(charges[i]))
    ctx.globalCompositeOperation='source-atop'
    for(let n=0;n<64;n+=.25){
      const v=.15+.13*Math.cos(n*.56)+.07*Math.sin(n*.27)
      ctx.fillStyle='rgba(35,5,0,'+v+')';ctx.fillRect(n,0,.26,100)
    }
    for(let n=0;n<100;n+=.53){
      ctx.fillStyle='#ffddab22';ctx.fillRect(0,n,64,.1)
    }
    wash(back,x+.23,8,.15,8,11,0x1b0d0a,.88)
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
    const geo=new T.PlaneGeometry(3.98,6.85,36,16),pos=geo.attributes.position
    for(let j=0;j<pos.count;j++)pos.setZ(j,.12*Math.sin(pos.getX(j)*5))
    geo.computeVertexNormals()
    mesh(back,geo,new T.MeshStandardMaterial({map,alphaTest:.5}),x,8.1,1.24)
    for(const k of [-1,1])soft(back,gold,x+k*1.34,11.6,1.28,.43,.96,.52)
  }
  // Arched recesses with individually cut voussoirs
  function arch(p,r,y,bottom,z,fill){
    const path=new T.Shape()
    path.moveTo(-r,bottom);path.lineTo(r,bottom);path.lineTo(r,y)
    path.absarc(0,y,r,0,pi,false);path.closePath()
    mesh(p,new T.ShapeGeometry(path),fill,0,0,z)
    const n=Math.ceil((y-bottom)/1.4),dy=(y-bottom)/n
    for(let i=0;i<n;i++)for(const k of [-1,1])
      soft(p,stones[(i+2)%5],k*(r+.55),bottom+dy*(i+.5),z+.34,1.13,dy-.02,1.16)
    for(let i=0;i<15;i++){
      // Radial joints keep the arch stones flush at both radii.
      const a=i*pi/15+.004,b=(i+1)*pi/15-.004
      const outer=r+(i===7?1.39:1.09)
      const block=new T.Shape()
      block.absarc(0,0,outer,a,b,false)
      block.absarc(0,0,r,b,a,true)
      block.closePath()
      const geo=new T.ExtrudeGeometry(block,{depth:i===7?1.31:1.15,curveSegments:2,bevelSegments:1,bevelSize:.014,bevelThickness:.045})
      mesh(p,geo,i===7?0xc2a077:stones[(i+2)%5],0,y,z-.23)
    }
  }
  const hearth=group(left,0,1.7,0)
  soft(left,0x776055,0,-9.11,2.38,12.55,1.78,4.92)
  // Lay staggered courses up the breast, stepping back into the flue.
  box(hearth,0x392b26,0,-3.65,.91,12.36,10.6,1.81)
  for(let row=0;row<17;row++){
    const y=-8.35+row*1.32
    const taper=Math.min(1,Math.max(0,(y-3.5)/4.3))
    const width=12.34-taper*4.65,depth=1.99-taper*.65
    const count=Math.round(width/2.35),step=width/count
    if(row>=8)box(hearth,0x43332a,0,y,.76,width-.08,1.33,1.27-taper*.6)
    for(let j=0;j<=count;j++){
      const l=Math.max(0,j-row%2*.5),r=Math.min(count,j+1-row%2*.5)
      if(l>=r)continue
      soft(hearth,stones[(row*7+j*3)%5],step*((l+r)/2-count/2),y,depth/2,
        step*(r-l)-.035,1.295,depth+.043*Math.sin(7*j+row),.087)
    }
  }
  // Stone shoulders meet the cut timber ends at x = ±4.23.
  for(const k of [-1,1]){
    box(hearth,0x43332a,k*4.0175,13.1,.69,.425,1.4,1.28)
    for(const y of [12.73,13.45])
      soft(hearth,0x85695a,k*4.0175,y,.78,.425,.70,1.46,.035)
  }
  soft(hearth,0x85695a,0,13.54,.81,7.61,.25,1.74)
  for(const y of [2.91,8.24])soft(hearth,0x85695a,0,y,1,y<4?12.75:8.28,.27,y<4?2.54:1.95)
  wash(hearth,0,2.77,2.09,17,2,0x241108,.65)
  for(const k of [-1,1]){
    for(let i=0;i<6;i++)soft(hearth,stones[(i+2)%5],k*5.61,-8.21+i*1.63,2.27,1.09,1.6,.59)
    soft(hearth,wood,k*5.42,1.04,2.67,.76,1.24,.75)
    soft(hearth,edge,k*5.42,1.32,2.67,1.07,.39,1.22)
    for(const x of [.4,1.35,2.3,3.25,4.2,5.15,6.1])lump(hearth,gold,x*k,2.1,3.42,.09)
  }
  // Open planter with a recessed soil surface and separate curling tendrils.
  const pot=group(hearth,-5.62,2.73,2.77)
  const profile=[[0,0],[.44,0],[.61,.64],[.65,.66],[.65,.81],[.55,.81],[.54,.59],[0,.59]]
  mesh(pot,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),24),0x935036,0,0,0)
  cyl(pot,deep,0,.62,0,.534,.055)
  for(const [y,r] of [[.13,.48],[.66,.645]])cyl(pot,gold,0,y,0,r,.051)
  const leafShape=new T.Shape()
  leafShape.moveTo(0,0)
  leafShape.bezierCurveTo(-.52,.32,-.57,-.39,0,-.94)
  leafShape.bezierCurveTo(.57,-.39,.52,.32,0,0)
  const leafGeo=new T.ExtrudeGeometry(leafShape,{depth:.027,bevelEnabled:false,curveSegments:6})
  for(let j=0;j<4;j++){
    const points=[new T.Vector3(0,.68,0),new T.Vector3(-.21*j,1.21,.39)]
    for(let i=0;i<10-j*2;i++){
      // Stagger adjacent vines and keep their leaf faces on separate planes.
      const x=-1.05+j*.46+.11*Math.sin(i*1.37+j)
      const y=.94-i*.48-.13*(j%2),z=1.06+j*.155+.025*Math.cos(i)
      points.push(new T.Vector3(x,y,z))
      const leaf=group(pot,x,y,z)
      leaf.rotation.set(-.105,.08*Math.sin(i+j),((i+j)%2?1:-1)*(.73+.24*Math.cos(i)))
      leaf.scale.setScalar(.9-i*.034)
      mesh(leaf,leafGeo,[0x316439,0x74912c,0x497027][(i+j)%3],0,0,0)
      beam(leaf,0x9ca74c,0,0,.041,0,-.67,.041,.019)
    }
    mesh(pot,new T.TubeGeometry(new T.CatmullRomCurve3(points),36,.034,5,false),0x496127,0,0,0)
  }
  arch(hearth,4,-4,-9,2.04,0x190f11)
  soft(hearth,0x85695a,0,-9.48,2.38,12.65,1,5.1)
  soft(hearth,wood,0,2.08,1.82,13.4,1,3.18)
  soft(hearth,edge,0,2.59,1.82,13.76,.26,3.34)
  for(let i=0;i<5;i++){
    const log=cyl(hearth,0x45231a,0,-8+i*.25,3.22,.47,5.6,.47,9)
    log.rotation.z=pi/2;log.rotation.y=(i-2)*.38
  }
  for(const k of [-1,1]){
    box(hearth,iron,0,-8+k*.49,4.52,6.6,.21,.23)
    box(hearth,iron,k*3.13,-8,4.52,.32,2.06,.32)
    lump(hearth,iron,k*3.13,-6.86,4.52,.29)
  }
  // Retaining hoops sit entirely on the side of the hearth slab.
  const rack=group(hearth,-5.02,-8.98,3.98)
  for(const z of [-.61,.61]){
    soft(rack,iron,0,.105,z,2.39,.21,.165)
    for(const k of [-1,1]){
      soft(rack,iron,k*1.12,1,z,.133,1.96,.144)
      lump(rack,gold,k*1.12,2,z,.113)
    }
  }
  for(let j=0;j<5;j++)for(let i=0;i<3-j%2;i++){
    const x=(i-1+j%2*.5)*.695,y=.555+j*.602,z=.05*Math.cos(4*j+i)
    const log=group(rack,x,y,z)
    log.rotation.z=.51*j+i*1.42
    cyl(log,j%2?0x49271a:wood,0,0,0,.346,1.65,.346,11).rotation.x=pi/2
    for(const [r,d,col] of [[.288,.831,0xc38953],[.196,.844,0x995329],[.169,.856,0xd39861]]){
      cyl(log,col,0,0,d,r,.014,r,11).rotation.x=pi/2
    }
    box(log,deep,.19,0,.868,.19,.021,.011)
  }
  for(const [x,h] of [[-4,.98],[-3.14,1.69],[3.56,1.42],[4.4,.86]]){
    cyl(hearth,0xffd597,x,2.72+h/2,2.3,.27,h)
    cyl(hearth,gold,x,2.8,2.3,.37,.14)
    wash(hearth,x,h+3,2.63,3.4,3.4,0xff9a32,.5,true)
    lump(hearth,lit(0xffde88),x,2.97+h,2.3,.14,.34)
  }
  // Pewter jug, handles and a half-open stack of bound books
  for(const [x,h] of [[.72,1.8],[2.12,1.12]]){
    cyl(hearth,0x737075,x,2.72+h*.35,2.37,.51,h*.7,.63)
    cyl(hearth,iron,x,2.72+h*.85,2.37,.34,h*.3,.51)
    cyl(hearth,gold,x,2.72+h,2.37,.38,.095)
    mesh(hearth,new T.TorusGeometry(.44,.082,6,12),iron,x+.51,2.72+h*.49,2.37)
  }
  for(let i=0;i<3;i++){
    const book=group(hearth,-1.47,2.94+i*.42,2.28)
    book.rotation.y=.23*i
    box(book,0xcfab77,0,0,0,1.87,.29,1.46)
    for(const k of [-1,1])box(book,i===1?0x3b5846:0x772720,0,k*.17,0,2,.079,1.52)
  }
  const fire=group(room,-20,1.7,-16);fire.rotation.y=.62
  const flames=[],sparks=[]
  const halo=wash(fire,0,-6,4.9,13,11,0xff590b,.46,true)
  for(let i=0;i<42;i++){
    const x=Math.sin(i*47)*2.82,z=3.66+.62*Math.cos(i*13)
    lump(fire,lit(i%3?0xff5d0c:0xffae33),x,-8.68+(i%4)*.09,z,.26,.14)
    if(i<19)sparks.push(lump(fire,lit(0xffc054),x,-6,4.11,.044,.089))
  }
  for(let i=-3;i<=3;i++)box(hearth,iron,i*.84,-8,4.54,.112,1.21,.13)
  for(let j=0;j<17;j++){
    const g=group(fire,(j%9-4)*.625,-7.16,3.45+Math.sin(j)*.41)
    const h=1.76+1.35*Math.cos(g.position.x*.63)+.69*Math.sin(j*13)
    for(let i=0;i<3;i++){
      const m=mesh(g,new T.CylinderGeometry(.012,.65-i*.12,h*(1-.23*i),7,6),lit([0xff6419,0xffac20,0xffe994][i]),0,h*(.45-.105*i),i*.25)
      const pos=m.geometry.attributes.position
      for(let v=0;v<pos.count;v++){
        const f=pos.getY(v)/(h*(1-.23*i))+.5
        const belly=.54+1.04*Math.sin(f*pi)
        pos.setXYZ(v,pos.getX(v)*belly+f*.42*Math.sin(j*4+f*6),pos.getY(v),pos.getZ(v)*belly)
      }
      m.rotation.z=.21*Math.sin(j)
    }
    flames.push(g)
  }
  const glow=new T.PointLight(0xff782b,145,34,1.55)
  glow.position.set(0,-4,6);fire.add(glow)
  const candles=new T.PointLight(0xffa245,48,20,1.6)
  candles.position.set(-4,5,4);fire.add(candles)
  const glass=document.createElement('canvas')
  glass.width=256;glass.height=384
  const ctx=glass.getContext('2d')
  const twilight=ctx.createLinearGradient(0,0,0,384)
  twilight.addColorStop(0,'#1b345f');twilight.addColorStop(1,'#93b7dd')
  ctx.fillStyle=twilight;ctx.fillRect(0,0,256,384)
  for(let i=0;i<3;i++){
    ctx.fillStyle=['#486793','#344c75','#233656'][i]
    ctx.beginPath();ctx.moveTo(0,384)
    for(let j=0;j<=9;j++)ctx.lineTo(j*32,242+i*48+Math.sin(j*2.7+i*4)*47)
    ctx.lineTo(256,384);ctx.fill()
  }
  const panes=new T.CanvasTexture(glass);panes.colorSpace=T.SRGBColorSpace
  panes.repeat.set(1/7.88,1/12.94);panes.offset.set(.5,4/12.94)
  arch(right,3.94,5,-4,.32,new T.MeshBasicMaterial({map:panes}))
  const amber=lit(0xe4a857)
  for(const k of [-1,1])box(right,amber,k*3.71,.5,.38,.32,9,.065)
  mesh(right,new T.RingGeometry(3.55,3.87,32,1,0,pi),amber,0,5,.38)
  for(const k of [-1,1])for(let j=-3;j<6;j++){
    const pts=[]
    for(let i=-98;i<=98;i++){
      const x=i*.04,y=k*x*1.52+j*2.56
      if(y>=-4&&y<=5+Math.sqrt(3.94**2-x*x))pts.push([x,y])
    }
    if(pts.length>1)beam(right,iron,...pts[0],.42,...pts.at(-1),.42,.116)
  }
  soft(right,wood,0,-7,.99,10,6,2.44)
  soft(right,0x546246,0,-3.69,1.3,9,.59,2.35,.24)
  // Two quilted panels meet at the piped seam. Pinched corners and a
  // shallow central tuft break up the silhouette of the stuffed linen.
  function pillow(x,col,trim,roll){
    const g=group(right,x,-2.48,1.46)
    g.rotation.y=x>0?-.19:.19
    wash(right,x,-3.39,1.61,3.04,1.56,0x101719,.76).rotation.x=-pi/2
    function stitch(u,v,side){
      const q=Math.max(0,(1-u*u)*(1-v*v))
      const depth=.052+.59*Math.pow(q,.55)-.19*Math.exp(-14*(u*u+v*v))
      // Compress the lower hem against the bench, keeping the top free to lean.
      const y=Math.max(-.889,v*(.98+.11*u*u)+roll*u*(1+v)*.6)
      return new T.Vector3(u*(1.09+.11*v*v)-roll*v,y,side*depth-.21*v)
    }
    for(const side of [-1,1]){
      const geo=new T.PlaneGeometry(2,2,26,26),pos=geo.attributes.position
      for(let i=0;i<pos.count;i++){
        const point=stitch(pos.getX(i)*side,pos.getY(i),side)
        pos.setXYZ(i,point.x,point.y,point.z)
      }
      geo.computeVertexNormals()
      mesh(g,geo,col,0,0,0)
    }
    const rim=[]
    for(let i=0;i<4;i++)for(let j=0;j<16;j++){
      const t=j/8-1
      rim.push(stitch([t,1,-t,-1][i],[-1,t,1,-t][i],0))
    }
    mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(rim,true),112,.061,7,true),trim,0,0,0)
    lump(g,trim,0,0,.459,.113,.11).scale.z=.046
    for(let j=0;j<4;j++){
      const line=[]
      for(let i=0;i<=24;i++){
        const a=(j+i/24)*pi/2
        const point=stitch(.39*Math.sin(a),.44*Math.cos(a),1)
        point.z+=.008;line.push(point)
      }
      mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(line),24,.018,5),trim,0,0,0)
    }
  }
  pillow(2.84,0x586e98,0xd6ac60,-.12)
  pillow(-2.78,0x276061,0xc69b58,.14)
  soft(right,edge,0,-4.24,1.28,10.4,.29,2.82)
  for(const k of [-1,1]){
    soft(right,wood,k*4.68,-3.84,1.42,.62,1.26,2.46)
    for(let j=0;j<5;j++)lump(right,gold,k*3.71,-3.3+j*1.76,.49,.109)
  }
  for(let i=-3;i<=3;i++)box(right,edge,i*1.32,-6.8,2.23,.14,4.63,.18)
  for(let i=0;i<15;i++){
    const a=pi*(i+.5)/15
    lump(right,gold,3.72*Math.cos(a),5+3.72*Math.sin(a),.48,.104)
  }
  wash(right,0,1,.54,14,20,0x4468ca,.23,true)
  const moon=new T.PointLight(0x689aff,237,34,1.65)
  moon.position.set(15,4,-12);room.add(moon)
  const chest=group(shell,24.49,-10,-6.76)
  chest.rotation.y=-pi/2
  chest.scale.set(1.04,1.16,1.05)
  wash(shell,24,-9.96,-6.76,6,10,0x190c06,.86).rotation.x=-pi/2
  soft(chest,wood,0,1.39,0,6,2.78,3.1)
  // A half-barrel lid sits on the box. Only the curved rim wraps the ends.
  function lidPart(x,length,outer,inner,col){
    const outline=new T.Shape()
    outline.absarc(0,0,outer,0,pi,false)
    if(inner)outline.absarc(0,0,inner,pi,0,true)
    outline.closePath()
    const geo=new T.ExtrudeGeometry(outline,{depth:length,curveSegments:12,bevelEnabled:false})
    mesh(chest,geo,col,x-length/2,2.78,0).rotation.y=pi/2
  }
  lidPart(0,6,1.54,0,edge)
  for(const k of [-1,1]){
    lidPart(k*3,.1,1.565,1.4,iron)
    for(const y of [.22,.88,1.54,2.2,2.77])box(chest,iron,k*3.012,y,0,.042,y===2.77?.18:.038,3.1)
    for(const j of [-1,1]){
      box(chest,iron,k*3.02,1.38,j*1.39,.09,2.76,.25)
      for(const y of [.31,1.35,2.55])lump(chest,gold,k*3.077,y,j*1.39,.066)
      box(chest,iron,k*3.06,1.81,j*.51,.16,.41,.25)
      lump(chest,gold,k*3.17,1.83,j*.51,.094)
    }
    const handle=new T.TorusGeometry(.51,.083,8,24,pi)
    mesh(chest,handle,iron,k*3.16,1.81,0).rotation.set(pi,pi/2,0)
    for(let i=1;i<8;i++){
      const a=i*pi/8
      lump(chest,gold,k*3.06,2.78+1.48*Math.sin(a),1.48*Math.cos(a),.059)
    }
  }
  for(const x of [-2.46,0,2.46]){
    lidPart(x,.36,1.59,1.536,iron)
    box(chest,iron,x,1.35,1.56,.37,2.7,.1)
    for(const y of [.34,2.31])lump(chest,gold,x,y,1.64,.09)
  }
  for(let i=0;i<5;i++)box(chest,iron,0,.19+i*.55,1.552,5.97,.047,.021)
  for(const x of [-2.46,0,2.46])for(let i=0;i<8;i++){
    const a=i*pi/8
    lump(chest,gold,x,2.78+1.58*Math.sin(a),1.58*Math.cos(a),.09)
  }
  box(chest,gold,0,2.31,1.68,.74,.94,.13)
  lump(chest,iron,0,2.35,1.77,.135)
  // Open leather map case with a dark lining and individual parchment coils.
  const caseGroup=group(right,-6.28,-10,2.66)
  const section=[[0,0],[.94,0],[1.08,.24],[1.12,2.81],[1.17,2.84],[1.17,3.03],[1,3.03],[.96,.21],[0,.21]]
  mesh(caseGroup,new T.LatheGeometry(section.map(([r,y])=>new T.Vector2(r,y)),24),0x743c26,0,0,0)
  for(const y of [.31,2.65,3]){
    const radius=y===3?1.18:1.13
    mesh(caseGroup,new T.CylinderGeometry(radius,radius,.094,24,1,true),y===3?gold:iron,0,y,0)
    if(y!==3)for(let j=0;j<12;j++)lump(caseGroup,gold,radius*Math.sin(j*pi/6),y,radius*Math.cos(j*pi/6),.055)
  }
  cyl(caseGroup,deep,0,.23,0,.944,.04)
  for(const [x,z,h,angle] of [[-.36,-.31,5.3,.063],[.37,-.31,4.52,-.074],[0,.44,3.92,.025]]){
    const scroll=group(caseGroup,x,.27,z)
    scroll.rotation.z=angle
    const paper=0xe6bf83
    mesh(scroll,new T.CylinderGeometry(.31,.31,h,28,1,true),paper,0,h/2,0)
    cyl(scroll,0x60351f,0,h-.19,0,.309,.035)
    const points=[]
    for(let i=0;i<=100;i++){
      const a=i*pi/16,r=.294-i*.00184
      points.push(new T.Vector3(r*Math.cos(a),h,r*Math.sin(a)))
    }
    mesh(scroll,new T.TubeGeometry(new T.CatmullRomCurve3(points),100,.025,5),0xffdda2,0,0,0)
    cyl(scroll,0x982e23,0,h-.74,0,.329,.21)
    lump(scroll,0xb03820,0,h-.74,.317,.15).scale.z=.062
    lump(scroll,gold,0,h-.74,.38,.065).scale.z=.019
  }
  // Keep the glass and candle material separate from the stone batch.
  finish(shell,batch);finish(furniture,batch)
  room.traverse(o=>{o.castShadow=false})
  furniture.traverse(o=>{o.castShadow=false})
  return {room,tick(t){
    halo.material.opacity=.46+.045*Math.sin(t*7)
    sparks.forEach((m,i)=>{
      const u=(i*.618+t*(.32+.048*(i%6)))%1
      m.position.y=-7.65+u*5.54
      m.position.x=2.26*Math.sin(i*47)+u*.54*Math.cos(i+t*3)
      m.scale.set(.044,.094,.044).multiplyScalar(Math.sin(pi*u))
    })
    glow.intensity=208+14*Math.sin(t*7)+9*Math.sin(t*13)
    flames.forEach((g,i)=>{
      g.scale.y=.98+.18*Math.sin(t*6+i)+.12*Math.cos(t*10+i*3)
      g.rotation.z=.12*Math.sin(t*4+i)
    })
  }}
}
