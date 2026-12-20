import * as T from 'three'
import {DecalGeometry} from 'three/examples/jsm/geometries/DecalGeometry.js'
import {group,texture} from './model.js'

export function damage(sea,fleet,reduced){
  const marks=new Map(),bursts=[],sinking=new Map()
  function gradient(stops,rough=false){
    return texture(128,128,c=>{
      const g=c.createRadialGradient(64,64,0,64,64,64)
      stops.forEach(([p,color])=>g.addColorStop(p,color))
      c.fillStyle=g;c.fillRect(0,0,128,128)
      if(rough){
        c.globalCompositeOperation='destination-out'
        for(let i=0;i<620;i++){
          c.fillStyle='rgba(0,0,0,.34)'
          c.beginPath();c.arc(128*Math.random(),128*Math.random(),Math.random()*4,0,Math.PI*2);c.fill()
        }
      }
    }).map
  }
  const fire=gradient([[0,'#ffffe4'],[.21,'#ffec82'],[.44,'#ff9b18'],[.66,'#ff4206b0'],[1,'#e82d0000']],true)
  const smoke=gradient([[0,'#ffffff'],[.54,'#ffffffcf'],[1,'#ffffff00']],true)
  const soot=new T.MeshBasicMaterial({
    map:gradient([[0,'#ff9426'],[.15,'#c33b0e'],[.29,'#180f0b'],[.67,'#100e0cd9'],[1,'#0e0d0a00']],true),
    polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,transparent:true,depthWrite:false
  })
  const sparkGeo=new T.SphereGeometry(1,5,4)
  const sparks=new T.MeshBasicMaterial({color:0xffdd76})
  function puff(parent,map,color){
    const o=new T.Sprite(new T.SpriteMaterial({map,color,depthWrite:false}))
    parent.add(o)
    return o
  }
  function clear(g){
    g.removeFromParent()
    g.traverse(o=>{
      if(o.isSprite)o.material.dispose()
      if(o.material===soot)o.geometry.dispose()
    })
  }
  function scar(i,x,y){
    const g=group(sea,x,y)
    sea.updateWorldMatrix(true,true)
    const center=g.localToWorld(new T.Vector3(0,0,.52))
    const orientation=new T.Euler().setFromQuaternion(sea.getWorldQuaternion(new T.Quaternion()))
    const inv=g.matrixWorld.clone().invert()
    // Project onto the actual hull, turrets and deck, never the surrounding board.
    fleet[i].traverse(o=>{
      if(!o.isMesh)return
      const geo=new DecalGeometry(o,center,orientation,new T.Vector3(.97,.97,1.14))
      if(!geo.attributes.position.count){geo.dispose();return}
      g.add(new T.Mesh(geo.applyMatrix4(inv),soot))
    })
    const plume=Array.from({length:4},()=>puff(g,smoke,0x332f2c))
    const ember=puff(g,fire,0xffffff)
    return {g,plume,ember}
  }
  function blast(x,y,big,start,primary){
    const g=group(sea,x,y,.47)
    const pieces=[]
    if(big&&!primary)g.scale.setScalar(.68+Math.random()*.18)
    for(let i=0;i<(big?30:14);i++){
      const spark=i>=11,ash=i<5
      const o=spark?new T.Mesh(sparkGeo,sparks):puff(g,ash?smoke:fire,ash?0x393736:0xffffff)
      if(spark)g.add(o)
      const a=i*2.4+Math.random(),r=(.36+Math.random()*.77)*(big?1:.56)
      pieces.push({o,spark,ash,x:Math.cos(a)*r,y:Math.sin(a)*r,z:.6+Math.random(),size:.75+Math.random()*.55})
    }
    bursts.push({g,pieces,start,big})
  }
  function hit(i,n,peg,sunk){
    const {x,y}=peg.position
    const mark=scar(i,x,y)
    marks.set(n,{...mark,i,peg})
    peg.visible=false
    const now=performance.now()
    const active=[...marks.values()].filter(m=>m.i===i)
    if(sunk){
      if(reduced.matches)fleet[i].visible=false
      else sinking.set(i,now)
      for(const m of active){
        m.peg.visible=true
        clear(m.g)
      }
      for(const [key,m] of marks)if(m.i===i)marks.delete(key)
    }
    if(!reduced.matches){
      for(const m of sunk?active:[mark]){
        const p=m.g.position
        blast(p.x,p.y,sunk,now+Math.hypot(p.x-x,p.y-y)*143,m===mark)
      }
    }
    update(now)
  }
  function update(now){
    for(const [i,start] of sinking){
      const u=T.MathUtils.clamp((now-start-130)/560,0,1)
      fleet[i].scale.z=1-.97*u*u
      if(u===1){fleet[i].visible=false;sinking.delete(i)}
    }
    const t=reduced.matches?0:now*.001
    for(const [n,{plume,ember}] of marks){
      ember.position.set(0,0,.58)
      ember.scale.setScalar(.54+.074*Math.sin(13*t+n)+.045*Math.sin(24*t+n))
      plume.forEach((p,j)=>{
        const u=(t*.77+j*.25+n*.13)%1
        p.position.set(.32*u+.07*Math.sin(8*u+n),-.14*u,.61+1.05*u)
        p.scale.setScalar(.23+.53*u)
        p.material.opacity=.6*Math.sin(Math.PI*u)
      })
    }
    for(let k=bursts.length-1;k>=0;k--){
      const {g,pieces,start,big}=bursts[k]
      const u=(now-start)/(big?1340:650)
      if(u>=1){clear(g);bursts.splice(k,1);continue}
      g.visible=u>=0
      if(u<0)continue
      for(const {o,x,y,z,size,spark,ash} of pieces){
        const v=Math.min(1,u*(spark?1.55:ash?1:1.9))
        const dist=spark?1.52:ash?.77:.51
        o.position.set(x*v*dist,y*v*dist,z*v*(spark?2.45:ash?1.55:.81)-(spark?2.6*v*v:0))
        if(spark)o.scale.setScalar(.053*(1-v))
        else{
          o.scale.setScalar(size*(big?1.48:.74)*(ash?.4+v:Math.sin(Math.PI*Math.sqrt(v))+.23))
          o.material.opacity=ash?.84*Math.sin(Math.PI*v):1-v*v
        }
      }
    }
  }
  return {hit,update,get active(){return marks.size+bursts.length},reset(){
    for(const m of marks.values())clear(m.g)
    for(const b of bursts)clear(b.g)
    marks.clear();bursts.length=0
    sinking.clear()
    fleet.forEach(o=>{o.visible=true;o.scale.z=1})
  }}
}
