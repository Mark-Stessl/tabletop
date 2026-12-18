import * as T from 'three'
import {group,plate,disc,slab,sphere,batch,decal,texture} from './model.js'
import {lengths} from './game.js'

const steel=0x7894a8,light=0xc9d7db,dark=0x203649,deck=0x516878,red=0xc4432e,glass=0x093649
export function ship(parent,i){
  const g=group(parent),h=lengths[i]/2-.108,w=[.396,.357,.319,.267,.291][i]
  function hull(size,z,color,depth){
    const a=w*size,b=h*size
    const s=new T.Shape()
    s.moveTo(0,b)
    s.quadraticCurveTo(a,b-.36,a,b*.34)
    s.lineTo(a,-b*.78);s.quadraticCurveTo(a,-b,0,-b)
    s.quadraticCurveTo(-a,-b,-a,-b*.78);s.lineTo(-a,b*.34)
    s.quadraticCurveTo(-a,b-.36,0,b)
    plate(g,color,s,0,0,z,depth)
  }
  hull(.96,.079,red,.139);hull(1,.175,steel,.155);hull(.96,.273,i===3?dark:deck,.063)
  function tower(x,y,z){
    for(const [dz,width,mat] of [[0,.31,steel],[.119,.35,light],[.184,.33,glass],[.236,.34,light]])
      slab(g,mat,x,y,z+dz,width,.337,dz===0?.194:.062,.032)
    disc(g,dark,x,y,z+.426,.024,.397)
    slab(g,light,x,y,z+.543,.291,.037,.036,0)
    sphere(g,red,x,y,z+.652,.039)
    slab(g,red,x+.068,y,z+.44,.136,.021,.081,0)
  }
  function turret(y,dir,r){
    disc(g,dark,0,y,.348,r,.078)
    slab(g,light,0,y,.422,r*1.72,r*1.54,.12,.044)
    for(const x of [-.052,.052])slab(g,steel,x,y+dir*r*1.35,.443,.045,r*2.39,.052,0)
  }
  if(i===0){
    slab(g,light,0,0,.331,.814,h*2,.087,.11)
    slab(g,dark,0,0,.394,.788,h*2-.034,.045,.089)
    decal(g,texture(192,1024,(c,W,H)=>{
      c.strokeStyle='#fef7cf';c.lineWidth=4;c.strokeRect(9,12,W-18,H-24)
      c.setLineDash([35,18]);c.beginPath();c.moveTo(70,0);c.lineTo(70,H);c.stroke()
      c.setLineDash([]);c.strokeStyle='#ffb940';c.beginPath();c.moveTo(14,H-30);c.lineTo(166,70);c.stroke()
      c.fillStyle='white';c.font='bold 56px Arial';c.fillText('07',94,79)
    }),0,0,.423,.765,2*h-.08)
    tower(.28,-.35,.51)
    for(const y of [-1.65,-1.03,.96,1.56]){
      const jet=group(g,-.12,y,.455)
      jet.rotation.z=-.29
      slab(jet,light,0,0,0,.066,.358,.053,.025)
      for(const sign of [-1,1]){
        slab(jet,steel,sign*.08,-.013,0,.19,.076,.034,0).rotation.z=-sign*.413
        slab(jet,light,sign*.046,-.139,0,.105,.041,.042,0)
      }
      sphere(jet,glass,0,.072,.022,.031)
    }
  }else if(i===3){
    const shell=sphere(g,0x324a5c,0,0,.273,1)
    shell.scale.set(.269,h,.232)
    slab(g,dark,0,.11,.558,.181,.496,.24,.079)
    slab(g,steel,0,.064,.594,.602,.119,.052,.025)
    disc(g,light,0,.185,.739,.025,.173)
    slab(g,red,0,.227,.827,.047,.119,.045,0)
    slab(g,steel,0,-.939,.32,.719,.158,.062,.032)
    for(const y of [-.53,.71])disc(g,steel,0,y,.488,.077,.034)
  }else{
    tower(0,i===4?-.076:.221,.414)
    turret(h*.594,1,i===1?.176:.135)
    if(i===1)turret(.667,1,.142)
    if(i!==4){
      turret(-h*.677,-1,.144)
      for(const y of i===1?[-.286,-.661]:[-.315]){
        disc(g,steel,0,y,.506,.139,.391)
        disc(g,red,0,y,.687,.145,.093)
        disc(g,dark,0,y,.747,.119,.041)
      }
    }
    for(const side of [-1,1]){
      slab(g,0xf09332,side*w*.67,-.29,.369,.073,.288,.069,.032)
      for(let j=0;j<5;j++)disc(g,light,side*w*.855,(j-2)*h*.217,.349,.021,.108,8)
      slab(g,light,side*w*.855,0,.407,.022,h*.887,.019,0)
    }
    if(i===2){
      slab(g,light,0,-.748,.387,.58,.366,.066,.04)
      for(let k=-1;k<=1;k++)slab(g,dark,k*.151,-.748,.454,.108,.29,.097,.012)
    }
  }
  return batch(g)
}
