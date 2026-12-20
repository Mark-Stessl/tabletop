import {wreck} from './wreck.js'
import * as T from 'three'
import {DecalGeometry} from 'three/examples/jsm/geometries/DecalGeometry.js'
import {group,texture} from './model.js'

export function damage(sea,fleet,reduced){
  const marks=new Map(),bursts=[],wrecks=new Map()
  function gradient(stops,rough=false){
    return texture(128,128,c=>{
      const g=c.createRadialGradient(64,64,0,64,64,64)
      stops.forEach(([p,color])=>g.addColorStop(p,color))
      c.fillStyle=g;c.fillRect(0,0,128,128)
      if(rough){
        // Disturb the silhouette at several scales, preserving a soft edge.
        const pixels=c.getImageData(0,0,128,128),data=pixels.data
        const src=data.slice()
        const noise=new Float32Array(128*128)
        for(const step of [32,16,8,4,2]){
          const size=128/step+1
          const grid=Float32Array.from({length:size*size},()=>Math.random()-.5)
          for(let y=0;y<128;y++)for(let x=0;x<128;x++){
            const k=Math.floor(y/step)*size+Math.floor(x/step)
            const a=x%step/step,b=y%step/step
            noise[y*128+x]+=Math.sqrt(step)*((1-b)*((1-a)*grid[k]+a*grid[k+1])+b*((1-a)*grid[k+size]+a*grid[k+size+1]))
          }
        }
        for(let i=0;i<noise.length;i++){
          const r=Math.hypot(i%128-64,Math.floor(i/128)-64)
          const u=Math.min(63,Math.max(0,Math.round(r+noise[i]*Math.min(3.9,r*.19))))
          const j=4*(64*128+64+u)
          for(let k=0;k<4;k++)data[4*i+k]=src[j+k]
          data[4*i+3]*=Math.min(1,Math.max(0,(63-r)/11))
        }
        c.putImageData(pixels,0,0)
      }
    }).map
  }
  const fire=gradient([[0,'#ffffe4'],[.21,'#ffec82'],[.44,'#ff9b18'],[.66,'#ff4206b0'],[1,'#e82d0000']],true)
  const flash=gradient([[0,'#ffffea'],[.18,'#ffec9fba'],[1,'#ff7b1300']])
  const smoke=gradient([[0,'#ffffff'],[.54,'#ffffffcf'],[1,'#ffffff00']],true)
  const soot=new T.MeshBasicMaterial({
    map:gradient([[0,'#0e0c0b'],[.16,'#251312'],[.23,'#bc481c'],[.28,'#44241a'],[.47,'#141619d0'],[.67,'#100e0c83'],[1,'#0e0d0a00']],true),
    polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,transparent:true,depthWrite:false
  })
  const sparkGeo=new T.SphereGeometry(1,6,4)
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
    const plume=Array.from({length:5},()=>puff(g,smoke,0x353639))
    const ember=puff(g,fire,0xffffff)
    return {g,plume,ember,born:performance.now()}
  }
  function blast(x,y,big,start,primary){
    const g=group(sea,x,y,.53)
    if(big&&!primary)g.scale.setScalar(.68+Math.random()*.16)
    const flare=puff(g,flash,0xffffff)
    flare.material.blending=T.AdditiveBlending
    const pieces=[]
    for(let i=0;i<(big?35:23);i++){
      const spark=i>=13,ash=i<6
      const o=spark?new T.Mesh(sparkGeo,sparks):puff(g,ash?smoke:fire,ash?0x36383c:0xffffff)
      if(spark)g.add(o)
      else o.material.rotation=Math.random()*6
      const a=i*2.4+Math.random(),r=(.41+Math.random()*.76)*(big?1:.71)
      const delay=Math.random()*(ash?.13:spark?.045:.08)
      const life=(.7+Math.random()*.3)*(ash?1.18:spark?.58:.48)*(big?1:.79)
      pieces.push({o,spark,ash,delay,life,x:Math.cos(a)*r,y:Math.sin(a)*r,z:.65+Math.random(),size:.6+Math.random()*.56})
    }
    bursts.push({g,pieces,start,big,flare})
  }
  function hit(i,n,peg,sunk,quiet=false){
    const {x,y}=peg.position
    const mark=scar(i,x,y)
    mark.i=i
    marks.set(n,mark)
    peg.visible=false
    const now=performance.now()
    const active=[...marks.values()].filter(m=>m.i===i)
    if(sunk){
      const broken=wreck(sea,fleet[i],i)
      broken.root.visible=false
      wrecks.set(i,{broken,start:quiet?now-5000:now,settled:false})
    }
    if(!reduced.matches&&!quiet){
      for(const m of sunk?active:[mark]){
        const p=m.g.position
        blast(p.x,p.y,sunk,now+Math.hypot(p.x-x,p.y-y)*119,m===mark)
      }
    }
    update(now)
  }
  function update(now){
    let changed=false
    for(const [i,state] of wrecks){
      if(state.settled)continue
      const age=now-state.start
      if(!reduced.matches&&age<165)continue
      const u=reduced.matches?1:T.MathUtils.smoothstep(age,165,1160)
      if(!state.broken.root.visible){
        fleet[i].visible=false
        state.broken.root.visible=true
        for(const m of marks.values())if(m.i===i){
          m.g.children.filter(o=>o.material===soot).forEach(o=>{o.removeFromParent();o.geometry.dispose()})
          m.ruined=true
        }
      }
      changed=true
      state.broken.settle(u)
      state.settled=u===1
    }
    for(const [n,{plume,ember,born,ruined}] of marks){
      const age=reduced.matches?4:Math.max(0,(now-born)*.001)
      const t=age+n*.39
      const heat=ruined?.48:1
      const height=ruined?.32:.54
      ember.position.set(.03*Math.sin(n),.04*Math.cos(n),height)
      ember.scale.set(.32*heat,.46*heat*(1+.19*Math.sin(13*t)+.07*Math.sin(24*t)),1)
      ember.material.opacity=heat*.94
      plume.forEach((p,j)=>{
        const u=(t*.68+j*.2)%1
        p.position.set(.51*u+.11*Math.sin(7*u+n)*u,-.18*u+.085*Math.cos(n+j)*u,height+1.03*u)
        p.scale.setScalar(.12+.59*u)
        p.material.rotation=t*.29+j
        p.material.opacity=heat*.51*Math.sin(Math.PI*u)*Math.min(1,age*2)
      })
    }
    for(let k=bursts.length-1;k>=0;k--){
      const {g,pieces,start,big,flare}=bursts[k]
      const age=(now-start)*.001
      if(age>=1.32){clear(g);bursts.splice(k,1);continue}
      g.visible=age>=0
      if(age<0)continue
      flare.scale.setScalar((big?2.45:1.55)*(1+age))
      flare.material.opacity=Math.exp(-age*17)
      for(const {o,x,y,z,size,spark,ash,delay,life} of pieces){
        const v=(age-delay)/life
        o.visible=v>0&&v<1
        if(!o.visible)continue
        const rise=1-(1-v)**3
        if(spark){
          o.position.set(x*v*1.35,y*v*1.35,z*v*1.97-2.53*v*v)
          o.quaternion.setFromUnitVectors(up,velocity.set(x*1.35,y*1.35,z*1.97-5.06*v).normalize())
          o.scale.set(.016,.016,.115).multiplyScalar((1-v)*size)
        }else{
          const d=rise*(ash?.52:.35)
          o.position.set(x*d+(ash?.42*v:0),y*d,z*(ash?v*1.39:rise*.56))
          o.scale.setScalar(size*(big?1.19:.93)*(ash?.38+v:.17+.92*rise))
          o.material.opacity=ash?.74*Math.sin(Math.PI*v):Math.min(1,v*7)*(1-v*v)
          if(!ash)o.material.color.setRGB(1,1-v*.85,1-v*.95)
        }
      }
    }
    return changed
  }
  const up=new T.Vector3(0,0,1),velocity=new T.Vector3()
  return {hit,update,wrecked:i=>wrecks.has(i),get bursting(){return bursts.length>0},get active(){return marks.size+bursts.length},reset(){
    for(const m of marks.values())clear(m.g)
    for(const b of bursts)clear(b.g)
    for(const w of wrecks.values())w.broken.dispose()
    marks.clear();bursts.length=0;wrecks.clear()
    fleet.forEach(o=>{o.visible=true})
  }}
}
