import * as T from 'three'
import {group,disc,slab,sphere,batch,decal,texture,add} from './model.js'
import {ship} from './ships.js'
import {lengths} from './game.js'

const navy=0x12283a,edge=0x365065,mint=0x6aa8e2,jade=0x2f5f9e,white=0xf8f2d9,brass=0x9cc2e8
const screw=0x9caab0
const tau=Math.PI*2
function chart(target){
  return texture(1536,1536,(c,w,h)=>{
    c.scale(w/12,h/12)
    c.translate(6,6)
    c.fillStyle=target?'#19374c':'#4a86c4';c.fillRect(-6,-6,12,12)
    c.strokeStyle=target?'#3f6980':'#9cc7ee';c.lineWidth=.016
    for(let i=-5;i<=5;i++){
      c.beginPath();c.moveTo(i,-5);c.lineTo(i,5);c.moveTo(-5,i);c.lineTo(5,i);c.stroke()
    }
    c.textAlign='center';c.textBaseline='middle'
    c.font='bold .381px Arial';c.fillStyle=target?'#ebfaf7':'#052a52'
    for(let i=0;i<10;i++)for(const side of [-5.377,5.377]){
      c.fillText(i+1,i-4.5,side);c.fillText('ABCDEFGHIJ'[i],side,i-4.5)
    }
    for(let x=-4.5;x<5;x++)for(let y=-4.5;y<5;y++){
      const r=target?.216:.155
      const color=c.createLinearGradient(x,y-r,x,y+r)
      color.addColorStop(0,target?'#06111c':'#173f6a');color.addColorStop(1,target?'#527381':'#8cc4f0')
      c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
      c.fillStyle=target?'#020e19':'#102e38';c.beginPath();c.arc(x,y,r*.723,0,tau);c.fill()
    }
  })
}
function instrument(g,side){
  const panel=group(g,side*7.727,-.08,-.308)
  panel.rotation.y=-side*.177
  slab(panel,navy,0,0,0,2.973,8.48,.492,.341)
  slab(panel,edge,0,0,.24,2.792,8.213,.16,.297)
  decal(panel,texture(384,1176,(c,w,h)=>{
    const text=(s,y,size=23)=>{
      c.font='bold '+size+'px monospace';c.textAlign='center';c.fillStyle='#cee1da';c.fillText(s,w/2,y)
    }
    c.fillStyle='#223d50';c.fillRect(0,0,w,h)
    text(side<0?'SONAR / 01':'FUNK / 02',69,32)
    for(let j=0;j<2;j++){
      const y=j===0?294:861
      c.fillStyle='#091e2d';c.fillRect(18,y-173,348,346)
      c.strokeStyle='#345f8e';c.lineWidth=2
      if((side<0)===(j===0)){
        for(let r=38;r<170;r+=38){c.beginPath();c.arc(192,y,r,0,tau);c.stroke()}
        for(let k=0;k<12;k++){c.beginPath();c.moveTo(192,y);c.lineTo(192+152*Math.sin(k*tau/12),y+152*Math.cos(k*tau/12));c.stroke()}
        for(let i=0;i<81;i++){c.strokeStyle='rgba(75,170,247,'+i/130+')';c.beginPath();c.moveTo(192,y);c.lineTo(192+150*Math.sin(i/50-1),y-150*Math.cos(i/50-1));c.stroke()}
        c.fillStyle='#bfe0ff';for(const [x,a] of [[225,-55],[87,38],[166,80]]){c.beginPath();c.arc(x,y+a,7,0,tau);c.fill()}
      }else{
        for(let i=0;i<16;i++){
          const bars=2+Math.floor(10*Math.abs(Math.sin(i*.48+j)))
          for(let k=0;k<bars;k++){
            c.fillStyle=k>8?'#ff7a59':'#5eaaf0';c.fillRect(38+i*19,y+94-17*k,14,12)
          }
        }
        text('▴  16.8  MHz',y-114,25);text('▴  ▴  ▴  ▴  ▴',y+141)
      }
    }
    text(side<0?'ECHO':'SIGNAL',540,29);text('•  •  •  •  •  •  •',1112,26)
  }),0,0,.332,2.521,7.88)
  for(let k=-1;k<=1;k++){
    disc(panel,navy,k*.737,-.205,.374,.304,.12)
    disc(panel,k===side?brass:screw,k*.737,-.205,.462,.218,.153)
    slab(panel,navy,k*.737,-.205,.55,.051,.304,.025,0).rotation.z=k*.63
  }
}
function pegs(parent,side,tray){
  const g=group(parent,side*7.77,-1.7,-.31)
  slab(g,jade,0,0,0,3.012,7.72,.609,.228)
  slab(g,0x143f6e,0,0,.317,2.698,7.368,.07,.159)
  for(let j=-1;j<=1;j++)slab(g,mint,0,j*3.63,.466,2.89,.145,.372,.042)
  for(let j of [-1,1])slab(g,mint,j*1.398,0,.466,.145,7.273,.378,.037)
  // the original tray: 30 red pegs in the top half, 30 white ones below
  for(let j=0;j<60;j++){
    const slot=j%30
    const peg=group(g,(slot%5-2)*.49+.081*Math.sin(j*23),Math.floor(slot/5)*.51+.376+(j<30?0:-3.52),.565+.047*Math.sin(j))
    peg.rotation.set(1.13,.37,j*5.21,'ZXY')
    const m=j<30?0xff622b:white
    sphere(peg,m,0,0,.119,.162);disc(peg,m,0,0,-.077,.077,.338,10)
    peg.traverse(o=>{if(o.isMesh)o.userData.keep=true})
    tray.push({peg,hit:j<30,scale:peg.scale.x,side})
  }
}
export function board(scene){
  const tray=[] // the pegs in the two side trays of my board; every shot takes one out
  const stand=group(scene),sea=group(stand,0,0,.41),enemy=group(stand,0,6.53,-6.07)
  sea.rotation.x=-Math.PI/2
  for(const g of [sea,enemy]){
    const target=g===enemy
    slab(g,target?navy:jade,0,0,-.483,12.69,12.69,.776,.469)
    slab(g,target?edge:mint,0,0,-.144,12.465,12.465,.244,.382)
    slab(g,target?0x091927:0x1e4c82,0,0,-.035,12.125,12.125,.077,.223)
    const print=chart(target)
    const face=decal(g,new T.MeshStandardMaterial({map:print.map,roughness:.89}),0,0,.012,11.98,11.98)
    face.receiveShadow=true
    for(const s of [-1,1]){
      if(target)instrument(g,s)
      else pegs(g,s,tray)
      for(const b of [-1,1]){
        disc(g,screw,5.85*s,5.85*b,.032,.105,.046)
        slab(g,navy,5.85*s,5.85*b,.062,.141,.029,.012,0).rotation.z=b*.57
      }
    }
  }
  for(const s of [-1,1]){
    slab(sea,white,0,s*6.367,-.441,11.71,.033,.171,.011)
    for(let k=0;k<6;k++)slab(sea,0x17406e,s*5.683,5.44-k*.431,.028,.219,.236,.065,.028)
  }
  const hinge=group(stand)
  slab(hinge,navy,0,.019,-5.911,12.25,.422,.68,.069)
  for(let j=-7;j<=7;j++){
    const pin=disc(hinge,j%2?edge:navy,j*.811,.107,-5.912,.359,.79)
    pin.rotation.set(0,0,Math.PI/2)
  }
  for(const s of [-1,1]){
    const cap=disc(hinge,brass,s*6.105,.107,-5.912,.294,.117)
    cap.rotation.set(0,0,Math.PI/2)
  }
  slab(enemy,navy,0,6.416,-.227,5.32,.951,.45,.213)
  decal(enemy,texture(840,132,(c,w,h)=>{
    c.fillStyle='#8fd3ff';c.font='bold 68px monospace';c.textAlign='center';c.fillText('▸  ZIELRADAR  ◂',w/2,88)
  }),0,6.424,.019,4.981,.781)
  batch(sea);batch(enemy);batch(hinge)
  const fleet=lengths.map((_,i)=>ship(sea,i))
  // left and right trays take turns
  const left=tray.filter(t=>t.side<0),right=tray.filter(t=>t.side>0),mixed=[]
  for(let i=0;i<Math.max(left.length,right.length);i++){if(left[i])mixed.push(left[i]);if(right[i])mixed.push(right[i])}
  return {sea,enemy,fleet,hinge,tray:mixed}
}
export function ocean(scene){
  const g=group(scene,0,-.935,0)
  g.rotation.x=-Math.PI/2
  const m=texture(2048,2048,(c,w,h)=>{
    c.fillStyle='#0a2638';c.fillRect(0,0,w,h)
    for(let i=0;i<240000;i++){
      c.fillStyle=i%2?'#ffffff0d':'#0000001f';c.fillRect(Math.random()*w,Math.random()*h,2,2)
    }
    c.strokeStyle='#6894a420'
    for(let i=0;i<w;i+=80){c.beginPath();c.moveTo(i,0);c.lineTo(i,h);c.moveTo(0,i);c.lineTo(w,i);c.stroke()}
    for(const [x,y] of [[405,510],[1500,1240],[450,1520],[1730,390],[1230,450]]){
      for(let j=0;j<17;j++){
        c.beginPath()
        for(let k=0;k<=256;k++){
          const a=k*tau/256,r=(74+j*9)*(1+.23*Math.cos(a*3+x)+.091*Math.sin(7*a+j*.07)+.055*Math.cos(11*a+y))
          c.lineTo(x+r*Math.cos(a),y+1.39*r*Math.sin(a))
        }
        c.stroke()
      }
    }
    for(const [x,y] of [[544,1040],[1570,764]]){
      c.save();c.translate(x,y);c.strokeStyle='#b7d4cb33'
      for(const r of [112,139,145]){c.beginPath();c.arc(0,0,r,0,tau);c.stroke()}
      for(let i=0;i<72;i++){c.beginPath();c.moveTo(0,140);c.lineTo(0,i%9?132:0);c.stroke();c.rotate(tau/72)}
      c.restore()
    }
  })
  m.map.wrapS=m.map.wrapT=T.RepeatWrapping;m.map.repeat.set(3,3)
  const surface=add(g,new T.PlaneGeometry(185,185),new T.MeshStandardMaterial({map:m.map,roughness:.98}))
  surface.castShadow=false
  return g
}
