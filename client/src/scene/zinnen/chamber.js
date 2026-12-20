import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {charges} from './arms.js'

export function chamber(scene,{group,mesh,box,cyl,lump,batch,desk}){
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
  soft(furniture,edge,0,-1.47,0,26,1.24,19,.24)
  mesh(furniture,new T.PlaneGeometry(25.62,18.62),desk,0,-.844,0).rotation.x=-pi/2
  for(const k of [-1,1]){
    box(furniture,wood,0,-2.62,k*8.46,24,1.24,.58)
    box(furniture,gold,0,-2.32,k*8.77,24,.08,.08)
    for(const j of [-1,1]){
      const x=k*11.3,z=j*8
      soft(furniture,wood,x,-6,z,1.41,8,1.41)
      for(const y of [-3.6,-8.93])soft(furniture,edge,x,y,z,1.7,.45,1.7)
      for(let i=0;i<3;i++)lump(furniture,gold,k*(12.42-i*.34),-.827,j*9,.084,.042)
    }
  }
  box(furniture,0x412f29,0,-10.32,0,100, .45,100)
  for(let i=-6;i<=6;i++)for(let j=-5;j<=6;j++)
    soft(furniture,[0x564744,0x625250,0x504240][Math.abs(i*11+j*7)%3],i*5+(j%2)*2.5,-10.15,j*4,4.98,.3,3.98)
  for(const [i,col] of [0x58211f,0xaf773f,0x78282a,0xd1934c,0x65242a].entries())
    box(furniture,col,0,-9.96+.018*i,0,38-i*.73,.055,31-i*.73)
  for(const k of [-1,1])for(let i=-8;i<=8;i++)
    box(furniture,0xb47c42,i*2,-9.84,k*14.63,.43,.045,.43).rotation.y=pi/4
  for(let i=0;i<4;i++){
    const a=i*pi/2,g=group(furniture,16*Math.sin(a),-9.85,12.58*Math.cos(a))
    g.rotation.y=a
    soft(g,edge,0,4.6,0,6,.58,5.4)
    soft(g,0x505227,0,5.14,0,5.65,.71,5,.3)
    for(const k of [-1,1]){
      for(const j of [-1,1])soft(g,wood,k*2.59,j===1?4.7:2.23,j*2.28,.6,j===1?9.4:4.46,.6)
      soft(g,edge,k*2.59,8.82,2.28,.81,.39,.81)
      lump(g,gold,k*2.59,9.54,2.28,.42,.49)
      box(g,wood,k*2.59,1.56,0,.32,.38,4.6)
    }
    soft(g,wood,0,7.71,2.3,4.65,2.25,.44)
    soft(g,edge,0,8.85,2.3,4.72,.38,.55)
    box(g,gold,0,7.82,2.05,.7,.7,.09).rotation.z=pi/4
  }
  // Faceted bay walls face the table.
  function wall(x,z,a,w){
    const p=group(shell,x,0,z);p.rotation.y=a
    box(p,0x433632,0,4,-.78,w,28,.9)
    for(let i=0;i<14;i++){
      const n=Math.round(w/3.5),step=w/n
      for(let j=0;j<=n;j++){
        const l=Math.max(0,j-(i%2)*.5),r=Math.min(n,j+1-(i%2)*.5)
        if(l>=r)continue
        soft(p,stones[(i*13+j*3+i*j)%5],step*(l+r-n)/2,i*2-9,-.21,step*(r-l)-.03,1.98,.48,.12)
      }
    }
    for(const k of [-1,1]){
      soft(p,wood,k*(w/2-.16),3, .46,1.04,26,1.14)
      beam(p,wood,k*(w/2-.2),10,.62,k*(w/2-4),14.7,.62,.86)
      for(const y of [-8,10])soft(p,edge,k*(w/2-.16),y,.46,1.29,.58,1.4)
    }
    soft(p,wood,0,14.8,.55,w,1.4,1.44)
    box(p,deep,0,-9,.32,w,2,.75)
    return p
  }
  const back=wall(0,-21,0,26)
  const left=wall(-20,-16,.62,17.22),right=wall(20,-16,-.62,17.22)
  for(const k of [-1,1])wall(k*27,11,-k*pi/2,44)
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
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
    const geo=new T.PlaneGeometry(3.84,6,24,8),pos=geo.attributes.position
    for(let j=0;j<pos.count;j++)pos.setZ(j,.12*Math.sin(pos.getX(j)*5))
    geo.computeVertexNormals()
    mesh(back,geo,new T.MeshStandardMaterial({map,alphaTest:.5}),x,8.51,1.24)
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
      const a=(i+.5)*pi/15
      soft(p,i===7?0xc2a077:stones[(i+2)%5],(r+.55)*Math.cos(a),y+(r+.55)*Math.sin(a),z+.34,i===7?1.46:1.16,(r+.55)*pi/15,1.21).rotation.z=a
    }
  }
  const hearth=group(left,0,1.7,0)
  soft(left,0x776055,0,-9.11,2.38,12.55,1.78,4.92)
  box(hearth,0x604c42,0,-2,.96,12.4,16,2)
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
  for(let j=0;j<3;j++)for(let i=0;i<3-j;i++){
    const x=-6.66+i*.9+j*.45,y=-9+j*.79
    cyl(hearth,wood,x,y,3.6,.47,2.7,.47,9).rotation.x=pi/2
    cyl(hearth,0xbe804b,x,y,4.97,.36,.06,.36,9).rotation.x=pi/2
  }
  for(const [x,h] of [[-4,.98],[-3.14,1.69],[3.56,1.42],[4.4,.86]]){
    cyl(hearth,0xffd597,x,2.72+h/2,2.3,.27,h)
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
  const flames=[]
  for(let j=0;j<17;j++){
    const g=group(fire,(j%9-4)*.625,-7.16,3.45+Math.sin(j)*.41)
    const h=1.76+1.35*Math.cos(g.position.x*.63)+.69*Math.sin(j*13)
    for(let i=0;i<3;i++){
      const m=cyl(g,lit([0xff6419,0xffac20,0xffe994][i]),0,h*(.45-.105*i),i*.25,.015,h*(1-.23*i),.66-.114*i,7)
      const pos=m.geometry.attributes.position
      for(let v=0;v<pos.count;v++)if(pos.getY(v)>0)pos.setX(v,pos.getX(v)+.23*Math.sin(j*4))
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
  soft(right,0x536076,3,-2.53,1.28,1.94,1.95,.89,.34).rotation.z=.22
  const moon=new T.PointLight(0x77aaff,156,34,1.65)
  moon.position.set(15,4,-12);room.add(moon)
  const chest=group(right,3.2,-10,6.6)
  soft(chest,wood,0,1.39,0,6,2.78,3.1)
  cyl(chest,edge,0,2.7,0,1.52,6,1.52,12).rotation.z=pi/2
  for(const x of [-2.46,0,2.46]){
    cyl(chest,iron,x,2.7,0,1.58,.36,1.58,12).rotation.z=pi/2
    box(chest,iron,x,1.35,1.56,.37,2.7,.1)
    for(const y of [.34,2.31])lump(chest,gold,x,y,1.64,.09)
  }
  box(chest,gold,0,2.31,1.68,.74,.94,.13)
  lump(chest,iron,0,2.35,1.77,.135)
  for(let i=0;i<4;i++)cyl(right,0xcaa477,-5+i*.48,-8,3,.32,4+i*.52).rotation.z=(2-i)*.14
  cyl(right,0x854d38,-4.26,-8.6,3,1.41,2.8,1.16)
  // Keep the glass and candle material separate from the stone batch.
  batch(shell);batch(furniture)
  room.traverse(o=>{o.castShadow=false})
  furniture.traverse(o=>{o.castShadow=false})
  return {room,tick(t){
    glow.intensity=160+14*Math.sin(t*7)+9*Math.sin(t*13)
    flames.forEach((g,i)=>{
      g.scale.y=.98+.18*Math.sin(t*6+i)+.12*Math.cos(t*10+i*3)
      g.rotation.z=.12*Math.sin(t*4+i)
    })
  }}
}
