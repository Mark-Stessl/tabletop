// The oak as a building block: the app drives it (build, pull, highlight) and listens to its callbacks.
// Every table runs the same Rapier simulation from the room's seed; the host's table reports the result.
import {ecPlay} from './ecSound.js'
import * as T from 'three'
import {oak,squirrel,rod,group,paint} from './model.js'
import {ready,simulation,dt,size} from './physics.js'
import {choices} from './rules.js'
import {fromSeed} from './game.js'
import {forest} from './forest.js'

export {ready}

// Seat indices follow the six mushroom stools clockwise.
const seating={2:[0,3],3:[0,2,4],4:[0,2,3,5],5:[0,1,2,3,5],6:[0,1,2,3,4,5]}

/** cb: {onPick(rod,sign), onFilled(), onHint(text), onCount(remaining,total,filling)} */
export function createOak(canvas,cb){
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.1,140)
  const showRoom=forest(scene)
  scene.add(new T.HemisphereLight(0xe4ecff,0xe7be96,.89))
  const key=new T.DirectionalLight(0xffecce,1.12)
  key.position.set(6,14,9);key.castShadow=true
  Object.assign(key.shadow.camera,{left:-9,right:9,bottom:-9,top:9,near:.1,far:36})
  key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.023
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  scene.add(key)
  const rim=new T.DirectionalLight(0xffdd85,1.45);rim.position.set(-5,9,-7);scene.add(rim)
  const tableLight=new T.SpotLight(0xffefd7,1.05,0,.62,.75,0)
  tableLight.position.set(3,16,5)
  scene.add(tableLight)
  const root=group(scene)
  let quiet=false,crown,frame,wide=false,wk=0,mk=0,mySeat=-1,tween=0,disposed=false
  const mix=(a,b)=>a+(b-a)*wk
  const scale=.62
  root.scale.setScalar(scale);root.position.y=.04
  const models=[0xdb6525,0xa44320,0xff943c].map(squirrel)
  const pets=Array.from({length:54},(_,i)=>{const o=models[i%3].clone();root.add(o);return o})
  let game,rods=[],legal=[],zoom=1,yaw=.22,tilt=.155,sim,names=[],furs=[],finished=false,pan=0,limit=0
  let gen=0
  const render=()=>{if(!disposed)renderer.render(scene,camera)}
  const seatAngle=i=>(seating[game.points.length][i]+.5)*Math.PI/3
  const badges=Array.from({length:6},()=>{
    const c=document.createElement('canvas')
    c.width=1024;c.height=256
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
    const badge=new T.Mesh(new T.PlaneGeometry(3.9,.975),new T.MeshBasicMaterial({map,transparent:true}))
    const post=new T.Mesh(new T.BoxGeometry(.16,.42,.1),new T.MeshStandardMaterial({color:0x4a2a12,roughness:.8}))
    post.position.set(0,-.62,-.05);badge.add(post)
    scene.add(badge)
    return badge
  })
  const HEAD=['M11 33Q4 19 8 9L11 12 10 3Q21 7 26 18L32 16 28 11Q35 10 39 15L39 11 46 18Q52 7 62 3L61 12 64 9Q68 19 61 33C80 59 51 66 36 66S-8 59 11 33Z','M13 14 20 21 13 27ZM59 14 52 21 59 27Z','M6 48Q9 35 23 43Q29 47 33 34L36 24 39 34Q43 47 49 43Q63 35 66 48C65 68 7 68 6 48Z','M30 44Q36 40 42 44Q36 55 30 44Z','M32 53v5h8v-5l-4-3Z']
  /** a wooden name plate: squirrel head in its colour, name, points; the player on turn glows cream */
  function plate(p,{name,pts,fur,active}){
    const W=1024,H=256
    p.clearRect(0,0,W,H)
    p.save();p.beginPath();p.roundRect(26,22,W-52,H-56,64)
    const g=p.createLinearGradient(0,0,0,H)
    if(active){g.addColorStop(0,'#fff6e0');g.addColorStop(1,'#ecd1a3')}else{g.addColorStop(0,'#d39a5c');g.addColorStop(.5,'#b9783e');g.addColorStop(1,'#7d4a22')}
    p.shadowColor='#ffe29a';p.shadowBlur=active?18:0;p.fillStyle=g;p.fill();p.shadowBlur=0
    p.lineWidth=8;p.strokeStyle=active?'#c9985a':'#4a2a12';p.stroke();p.clip()
    p.strokeStyle=active?'rgba(138,90,50,.13)':'rgba(58,29,10,.2)';p.lineWidth=3
    for(let i=0;i<14;i++){p.beginPath();const y=30+i*15;p.moveTo(0,y);p.bezierCurveTo(300,y-10,600,y+12,W,y-4);p.stroke()}
    p.restore()
    p.beginPath();p.roundRect(38,34,W-76,H-80,52);p.lineWidth=3;p.strokeStyle=active?'#fffbe9aa':'#f3c88f66';p.stroke()
    const cx=118,cy=122,R=82
    p.beginPath();p.arc(cx,cy,R,0,7);p.fillStyle='#fff0cf';p.fill()
    p.beginPath();p.arc(cx,cy,R-9,0,7);p.fillStyle=fur;p.fill()
    p.beginPath();p.arc(cx,cy,R-9,.2,2.4);p.strokeStyle='#0003';p.lineWidth=6;p.stroke()
    p.save();p.translate(cx-52,cy-54);p.scale(1.44,1.44);p.lineJoin='round';p.lineWidth=3;p.strokeStyle='#492619'
    HEAD.forEach((d,i)=>{const q=new Path2D(d);p.fillStyle=[fur,'#ffc599','#fff0cb','#321e18','#fff'][i];p.fill(q);if(i===0||i===2||i===4)p.stroke(q)})
    ;[[23,36],[49,36]].forEach(([x,y])=>{p.fillStyle='#321e18';p.beginPath();p.ellipse(x,y,4.3,6.4,0,0,7);p.fill();p.fillStyle='#fff';p.beginPath();p.arc(x-1,y-2,1.7,0,7);p.fill()})
    p.restore()
    p.textBaseline='middle';p.textAlign='left'
    p.font='900 78px Georgia,serif';p.fillStyle=active?'#432617':'#fff0cf';p.shadowColor=active?'transparent':'#2e1a0c';p.shadowOffsetY=4
    let nm=name;while(p.measureText(nm).width>470&&nm.length>3)nm=nm.slice(0,-1)
    if(nm!==name)nm+='…'
    p.fillText(nm,232,active?104:124);p.shadowOffsetY=0
    if(active){p.font='800 34px system-ui';p.fillStyle='#8a5a32';p.fillText('A M  Z U G',234,168)}
    const tx=W-205,ty=48,tw=150,th=150
    p.beginPath();p.roundRect(tx,ty,tw,th,40)
    const tg=p.createLinearGradient(0,ty,0,ty+th);tg.addColorStop(0,active?'#7d4a22':'#173f33');tg.addColorStop(1,active?'#4a2a12':'#0b261e')
    p.fillStyle=tg;p.fill();p.lineWidth=5;p.strokeStyle=active?'#4a2a12':'#c9985a';p.stroke()
    p.textAlign='center';p.textBaseline='alphabetic';p.font='900 100px Georgia,serif';p.fillStyle='#fff0cf'
    const t=String(pts),m=p.measureText(t)
    p.fillText(t,tx+tw/2,ty+th/2+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2)
  }
  function places(){
    badges.forEach((b,i)=>{
      b.visible=!!game&&i<game.points.length
      if(!b.visible)return
      const a=seatAngle(i),active=i===game.turn&&!finished
      b.rotation.set(-.4,0,0)
      b.position.set(9.7*Math.sin(a),.62,9.7*Math.cos(a))
      const map=b.material.map
      plate(map.image.getContext('2d'),{name:names[i]||'Spieler '+(i+1),pts:game.points[i],fur:furs[i]||'#ee8537',active})
      map.needsUpdate=true
    })
  }
  function collect(){
    const moving=[]
    sim.actors.forEach(({owner,slot,last},i)=>{
      if(owner===undefined)return
      const o=pets[i],fresh=o.parent===root
      if(!fresh&&owner!==game.turn)return
      // Each seat spans 60 degrees. Even all 54 pieces fit at their original scale.
      let row=0,first=0
      const capacity=[11,10,10,9,8,7]
      while(slot>=first+capacity[row])first+=capacity[row++]
      const length=Math.min(capacity[row],game.points[owner]-first)
      const radius=7.16-.64*row
      const a=seatAngle(owner)+(slot-first-(length-1)/2)*.65/radius
      const target=new T.Vector3(radius*Math.sin(a),-.087,radius*Math.cos(a))
      if(fresh){
        o.position.copy(last.position);o.quaternion.copy(last.rotation)
        o.scale.setScalar(size);o.visible=true
        scene.attach(o)
      }
      moving.push({o,from:o.position.clone(),target,start:o.quaternion.clone(),fresh})
    })
    return moving
  }
  function resize(){
    const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight,ratio=w/h
    renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(w,h,false)
    const extra=game?.extra??0
    const half=Math.max(5.05+extra*scale*.54,3.2/ratio)*(w<640?1.13:1)/zoom
    const span=Math.min(13.3,17.85/ratio,20/Math.hypot(1,ratio))
    limit=Math.max(0,10-span*ratio)
    pan=T.MathUtils.clamp(pan,-limit,limit)
    camera.aspect=ratio
    // two complete camera poses (play, table) and a blend of them while the camera flies
    const pose=(isWide)=>{
      const focus=isWide?0:(5.45+extra*.51)*scale+(w<640?.43:0)
      const d=isWide?43:19
      const angle=isWide?1.49:Math.min(tilt,Math.asin(Math.min(1,Math.max(-1,(11.42-focus)/d))))
      const offset=isWide?.95:0,px=isWide?pan:0
      return{pos:new T.Vector3(px,focus+d*Math.sin(angle),offset+d*Math.cos(angle)),look:new T.Vector3(px,focus,offset),fov:2*Math.atan((isWide?span:half)/d)*180/Math.PI}
    }
    // a third pose: behind my own seat, looking over my squirrels at the tree
    const mine=()=>{
      const a=seatAngle(Math.max(0,mySeat)),s=Math.sin(a),c=Math.cos(a),R=ratio<1?17:14,H=ratio<1?9:7.4
      return{pos:new T.Vector3(R*s,H,R*c),look:new T.Vector3(6*s,1.2,6*c),fov:ratio<1?72:54}
    }
    const A=pose(false),B=pose(true),C=mine()
    const P=new T.Vector3().lerpVectors(A.pos,B.pos,wk).lerp(C.pos,mk)
    const L=new T.Vector3().lerpVectors(A.look,B.look,wk).lerp(C.look,mk)
    camera.position.copy(P)
    camera.fov=(A.fov+(B.fov-A.fov)*wk)*(1-mk)+C.fov*mk
    camera.lookAt(L);camera.updateProjectionMatrix();render()
  }
  function syncPets(){
    sim.actors.forEach(({body,last},i)=>{
      const o=pets[i]
      if(o.parent!==root)return
      o.visible=!!(body||last)
      if(!o.visible)return
      o.position.copy(body?body.translation():last.position)
      o.quaternion.copy(body?body.rotation():last.rotation)
      o.scale.setScalar(size)
    })
  }
  function count(){
    const remaining=sim.actors.filter(a=>a.body).length
    cb.onCount?.(remaining,game.pets.length,sim.filling)
  }
  let focused=-1
  const white=new T.Color(0xffffff),glow=new T.Color()
  // the branches you may pull glow in the rolled colour; the one under the mouse in the bar blazes white-hot, the other dims
  function paintRods(){
    rods.forEach((o,i)=>{
      const valid=legal.includes(i),on=i===focused
      glow.setHex(valid?paint[game.rods[i].color]:0)
      if(on)glow.lerp(white,.18)
      o.material.emissive.copy(glow)
      o.material.emissiveIntensity=on?1.35:valid&&focused>=0?.22:.65
      o.material.color.setScalar(legal.length&&!valid?.42:valid&&focused>=0&&!on?.7:1)
    })
    render()
  }
  function clearTree(){
    for(const o of rods){o.geometry.dispose();o.material.dispose();root.remove(o.parent.parent)}
    rods=[]
    if(frame){
      frame.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})
      root.remove(frame)
    }
    for(const o of pets){root.add(o);o.visible=false}
  }
  /** a new oak: the squirrels drop in. `instant`: no animation (joining a match in progress) */
  function build(players,seed,playerNames,instant=false,playerFurs=[]){
    gen++
    const mine=gen
    game=fromSeed(players,seed);legal=[];zoom=1;tilt=.155;finished=false;names=playerNames;furs=playerFurs
    clearTree()
    frame=group(root)
    crown=oak(frame,game.levels,game.extra)
    rods=game.rods.map(r=>rod(root,r))
    sim?.free()
    sim=simulation(game,(speed,soft)=>{if(!quiet)ecPlay(soft?'fur':'stick',speed)})
    crown.position.y=5.65
    syncPets();places();count();resize()
    if(instant){
      let guard=0
      quiet=true
      while(sim.filling&&guard++<6000)sim.step()
      quiet=false
      sim.actors.forEach(a=>{if(a.body)a.body.sleep()})
      crown.position.y=0
      syncPets();count();render();cb.onFilled?.()
      return
    }
    cb.onHint?.('Eichhörnchen fallen in die Eiche')
    let last=performance.now(),carry=0,settled=0,elapsedSetup=0,retries=0,noticeUntil=0
    function fill(now){
      if(disposed||mine!==gen)return
      const elapsed=Math.min(.16,(now-last)/1000)
      last=now
      elapsedSetup+=elapsed
      carry+=elapsed*(elapsedSetup>3.5?5:sim.released?2.45:1.16)
      while(carry>=dt&&sim.filling){sim.step();carry-=dt}
      syncPets();count()
      if(!sim.filling){
        settled+=elapsed
        const t=Math.min(1,settled/.52)
        crown.position.y=5.65*(1-t*t*(3-2*t))
        if(t>=1){render();cb.onFilled?.();return}
      }else if(sim.rethrows!==retries){
        retries=sim.rethrows;noticeUntil=now+1000
        cb.onHint?.('Wieder von oben · '+retries+'×')
      }else if(sim.released&&now>noticeUntil){
        cb.onHint?.('Die Tiere kommen zur Ruhe …')
      }
      render()
      requestAnimationFrame(fill)
    }
    requestAnimationFrame(fill)
  }
  /** one pull; resolves with the number of squirrels that hit the ground */
  function pull(i,sign,by,instant=false){
    return new Promise(resolve=>{
      const mine=gen
      game.turn=by;legal=[];paintRods()
      const color=game.rods[i].color
      sim.begin(i,sign,color)
      const stick=rods[i],motion=sim.moving
      const heights=sim.actors.map(p=>p.body?.translation().y)
      const finish=()=>{resolve(sim.scored)}
      if(instant){
        let guard=0,done=false
        quiet=true
        while(!done&&guard++<4000)done=sim.step()
        quiet=false
        stick.visible=false
        syncPets()
        if(sim.scored){
          for(const {o,target} of collect()){o.position.copy(target);o.quaternion.identity();o.scale.setScalar(size*scale)}
        }
        places();count();render();finish();return
      }
      ecPlay('pull')
      let previous=performance.now(),carry=0,done=false
      // a squirrel that lands is mine at once: it flies to my seat while the others are still falling
      const flights=[],up=new T.Quaternion();let launched=0
      function animate(now){
        if(disposed||mine!==gen){resolve(0);return}
        carry+=Math.min(.15,(now-previous)/1000)
        previous=now
        while(carry>=dt&&!done){const before=sim.scored;done=sim.step();if(sim.scored>before)ecPlay('drop');carry-=dt}
        if(sim.scored>launched){launched=sim.scored;places();for(const f of collect())if(f.fresh)flights.push({...f,t0:now})}
        for(const f of flights){
          const t=T.MathUtils.clamp((now-f.t0)/720,0,1),u=t*t*(3-2*t)
          f.o.position.lerpVectors(f.from,f.target,u);f.o.position.y+=4*t*(1-t)*1.3
          f.o.quaternion.slerpQuaternions(f.start,up,u);f.o.scale.setScalar(size*scale)
        }
        stick.position.x=motion.distance
        stick.scale.setScalar(Math.min(1,Math.max(0,(5.48-Math.abs(motion.distance))/.4)))
        stick.visible=stick.scale.x>.001
        syncPets();count()
        if(!stick.visible)cb.onHint?.(sim.scored?'Am Boden · '+sim.scored:'Die Tiere landen …')
        render()
        if(!done){requestAnimationFrame(animate);return}
        const caught=sim.actors.filter((p,k)=>p.body&&heights[k]-p.body.translation().y>.55).length
        cb.onCaught?.(caught,sim.scored)
        if(!sim.scored){finish();return}
        flights.length=0
        const batch=collect(),start=now
        places()
        const upright=new T.Quaternion()
        function land(time){
          if(disposed||mine!==gen){resolve(sim.scored);return}
          const t=T.MathUtils.clamp((time-start)/720,0,1),u=t*t*(3-2*t)
          for(const {o,from,target,start:q,fresh} of batch){
            o.position.lerpVectors(from,target,u)
            if(fresh)o.position.y+=4*t*(1-t)*1.3
            o.quaternion.slerpQuaternions(q,upright,u)
            o.scale.setScalar(size*scale)
          }
          render()
          if(t<1)requestAnimationFrame(land)
          else{ecPlay('seat');finish()}
        }
        requestAnimationFrame(land)
      }
      requestAnimationFrame(animate)
    })
  }
  const ray=new T.Raycaster(),pointers=new Map()
  function pick(e){
    const r=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera)
    return ray.intersectObjects(rods.filter((o,i)=>legal.includes(i)),false)[0]
  }
  let moved=false
  const distance=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);moved=pointers.size>1}
  canvas.onpointermove=e=>{
    const last=pointers.get(e.pointerId)
    if(!last){canvas.style.cursor=pick(e)?'pointer':'grab';return}
    const dx=e.x-last.x,dy=e.y-last.y
    if(!moved&&Math.hypot(dx,dy)<4)return
    moved=true
    if(wide&&limit){pan-=dx*20/innerHeight;pointers.set(e.pointerId,e);resize();return}
    if(pointers.size===2){
      const old=distance();pointers.set(e.pointerId,e);zoom=T.MathUtils.clamp(zoom*distance()/Math.max(1,old),.95,2);resize()
    }else{
      pointers.set(e.pointerId,e);root.rotation.y=yaw+=dx*.009
      tilt=T.MathUtils.clamp(tilt+dy*.004,.035,.56);resize()
    }
  }
  canvas.onpointercancel=e=>pointers.delete(e.pointerId)
  canvas.onpointerup=e=>{
    pointers.delete(e.pointerId)
    if(moved)return
    const hit=pick(e)
    if(hit)cb.onPick?.(rods.indexOf(hit.object),Math.sign(hit.object.worldToLocal(hit.point).x)||1)
  }
  canvas.onwheel=e=>{e.preventDefault();if(wide)return;zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.95,2);resize()}
  const onResize=()=>resize()
  window.addEventListener('resize',onResize)
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(onResize):null
  ro?.observe(canvas)
  root.rotation.y=yaw
  return {
    build,pull,
    /** which branches may be pulled now (indices); highlights them */
    highlight(list){legal=list;focused=-1;paintRods()},
    /** the branch under the mouse in the bar glows brighter (-1: none) */
    focus(i){focused=i;paintRods()},
    /** whose turn it is and the points, for the table's name plates */
    scores(turn,points,done){if(!game)return;game.turn=turn;finished=!!done;places();render()},
    /** squirrels still in the tree */
    get remaining(){return sim?sim.actors.filter(a=>a.body).length:0},
    legalRods:i=>game&&choices(game,i),
    /** which seat is mine (-1: I only watch), for the 'mine' view */
    setSeat(i){mySeat=i;if(mk>0)resize()},
    /** 0 play, 1 whole table, 2 behind my own seat */
    setView(n){
      const v=n===1
      wide=v;pan=0;if(v)showRoom(true)
      cancelAnimationFrame(tween);const f1=wk,t1=v?1:0,f2=mk,t2=n===2?1:0,t0=performance.now(),ms=900
      const ease=u=>u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2
      const step=now=>{const u=Math.min(1,(now-t0)/ms),e=ease(u);wk=f1+(t1-f1)*e;mk=f2+(t2-f2)*e;resize();if(!v&&camera.position.y<11)showRoom(false);if(u<1&&!disposed)tween=requestAnimationFrame(step)}
      tween=requestAnimationFrame(step)
    },
    setWide(v){this.setView(v?1:0)},
    get wide(){return wide},
    resize,
    dispose(){
      disposed=true;gen++
      window.removeEventListener('resize',onResize);ro?.disconnect()
      sim?.free()
      renderer.dispose()
    },
  }
}
