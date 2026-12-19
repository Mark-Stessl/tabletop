// The oak as a building block: the app drives it (build, pull, highlight) and listens to its callbacks.
// Every table runs the same Rapier simulation from the room's seed; the host's table reports the result.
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
  let crown,frame,wide=false,disposed=false
  const scale=.62
  root.scale.setScalar(scale);root.position.y=.04
  const models=[0xdb6525,0xa44320,0xff943c].map(squirrel)
  const pets=Array.from({length:54},(_,i)=>{const o=models[i%3].clone();root.add(o);return o})
  let game,rods=[],legal=[],zoom=1,yaw=.22,tilt=.155,sim,names=[],finished=false,pan=0,limit=0
  let gen=0
  const render=()=>{if(!disposed)renderer.render(scene,camera)}
  const seatAngle=i=>(seating[game.points.length][i]+.5)*Math.PI/3
  const badges=Array.from({length:6},()=>{
    const c=document.createElement('canvas')
    c.width=512;c.height=128
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
    const badge=new T.Mesh(new T.PlaneGeometry(3.12,.78),new T.MeshBasicMaterial({map,transparent:true}))
    badge.rotation.x=-Math.PI/2
    scene.add(badge)
    return badge
  })
  function places(){
    badges.forEach((b,i)=>{
      b.visible=!!game&&i<game.points.length
      if(!b.visible)return
      const a=seatAngle(i),active=i===game.turn&&!finished
      b.rotation.set(-Math.PI/2,0,Math.abs(Math.cos(a))<.1?-Math.sign(Math.sin(a))*Math.PI/2:0)
      b.position.set(8.64*Math.sin(a),-.11,8.64*Math.cos(a))
      const map=b.material.map,p=map.image.getContext('2d')
      p.clearRect(0,0,512,128)
      p.beginPath();p.roundRect(5,5,502,118,55)
      p.fillStyle=active?'#ffda88':'#123c31';p.fill()
      p.lineWidth=5;p.strokeStyle='#e3b571';p.stroke()
      p.fillStyle=active?'#492713':'#fff4cd'
      p.font='bold 56px sans-serif';p.textAlign='center'
      const name=(names[i]||'Spieler '+(i+1)).slice(0,11)
      p.fillText(name+'  ·  '+game.points[i],256,82)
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
    const focus=wide?0:(5.45+extra*.51)*scale+(w<640?.43:0)
    const d=wide?43:19
    const span=Math.min(13.3,17.85/ratio,20/Math.hypot(1,ratio))
    limit=Math.max(0,10-span*ratio)
    pan=T.MathUtils.clamp(pan,-limit,limit)
    camera.aspect=ratio
    camera.fov=2*Math.atan((wide?span:half)/d)*180/Math.PI
    // Keep the play camera below the lowest ceiling beam on all three boards.
    const angle=wide?1.49:Math.min(tilt,Math.asin((11.42-focus)/d))
    const offset=wide?.95:0
    camera.position.set(wide?pan:0,focus+d*Math.sin(angle),offset+d*Math.cos(angle))
    camera.lookAt(wide?pan:0,focus,offset);camera.updateProjectionMatrix();render()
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
  function paintRods(){
    rods.forEach((o,i)=>{
      const valid=legal.includes(i)
      o.material.emissive.setHex(valid?paint[game.rods[i].color]:0);o.material.emissiveIntensity=.65
      o.material.color.setScalar(legal.length&&!valid?.42:1)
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
  function build(players,seed,playerNames,instant=false){
    gen++
    const mine=gen
    game=fromSeed(players,seed);legal=[];zoom=1;tilt=.155;finished=false;names=playerNames
    clearTree()
    frame=group(root)
    crown=oak(frame,game.levels,game.extra)
    rods=game.rods.map(r=>rod(root,r))
    sim?.free()
    sim=simulation(game)
    crown.position.y=5.65
    syncPets();places();count();resize()
    if(instant){
      let guard=0
      while(sim.filling&&guard++<6000)sim.step()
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
        while(!done&&guard++<4000)done=sim.step()
        stick.visible=false
        syncPets()
        if(sim.scored){
          for(const {o,target} of collect()){o.position.copy(target);o.quaternion.identity();o.scale.setScalar(size*scale)}
        }
        places();count();render();finish();return
      }
      let previous=performance.now(),carry=0,done=false
      function animate(now){
        if(disposed||mine!==gen){resolve(0);return}
        carry+=Math.min(.15,(now-previous)/1000)
        previous=now
        while(carry>=dt&&!done){done=sim.step();carry-=dt}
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
          else finish()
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
    highlight(list){legal=list;paintRods()},
    /** whose turn it is and the points, for the table's name plates */
    scores(turn,points,done){if(!game)return;game.turn=turn;finished=!!done;places();render()},
    /** squirrels still in the tree */
    get remaining(){return sim?sim.actors.filter(a=>a.body).length:0},
    legalRods:i=>game&&choices(game,i),
    setWide(v){wide=v;pan=0;showRoom(wide);resize()},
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
