// Seeschlacht table: the command room with the two boards (own sea lying flat, target radar standing up).
// Everything the player sees is here; the rules live in packages/shared. The camera is one pose that
// eases towards the pose of the current view, so every move glides: own board <-> radar <-> overview,
// a fly-in on the cell that is being shot at, and a short shake when a ship is hit.
import * as T from 'three'
import {commandRoom} from './room.js'
import {board,ocean} from './board.js'
import {group,slab,sphere,disc} from './model.js'
import {ship} from './ships.js'
import {damage} from './damage.js'

const lengths=[5,4,3,3,2]
const cellsOf=([x,y,v],i)=>Array.from({length:lengths[i]},(_,j)=>10*(y+v*j)+x+(1-v)*j)
const fitsAt=(fleet,i,pos)=>{
  const [x,y,v]=pos
  if(x<0||y<0||x+(v?1:lengths[i])>10||y+(v?lengths[i]:1)>10)return false
  const area=new Set(cellsOf(pos,i))
  return !fleet.some((s,j)=>j!==i&&cellsOf(s,j).some(n=>area.has(n)))
}
const shipAtOf=(fleet,n)=>fleet.findIndex((s,i)=>cellsOf(s,i).includes(n))

// camera poses: where to look, from which side, how far, and which width / height must stay visible
const POSES={
  overview:{f:[0,3.72,-.9],yaw:0,pitch:.358,dist:34.2,w:24,h:19},
  own:{f:[0,.2,.5],yaw:0,pitch:1.2,dist:34,w:20.5,h:19},
  radar:{f:[0,6.53,-6.07],yaw:0,pitch:.05,dist:32,w:18,h:17},
  room:{f:[0,5,-.9],yaw:0,pitch:.205,dist:39,w:30,h:22},
}
const KEYS=['fx','fy','fz','yaw','pitch','dist','w','h']
const toArr=p=>[p.f[0],p.f[1],p.f[2],p.yaw,p.pitch,p.dist,p.w,p.h]

export function createSea(container,hooks={}){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,170)
  const renderer=new T.WebGLRenderer({antialias:true})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false
  container.appendChild(renderer.domElement)
  const canvas=renderer.domElement
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;touch-action:none;outline:none'
  scene.background=new T.Color(0x0b2535)
  scene.add(new T.HemisphereLight(0xebf9ff,0xa5c7d0,1.66))
  const key=new T.DirectionalLight(0xfff0cc,2.12)
  key.position.set(-11,22,14);key.castShadow=true
  Object.assign(key.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:.1,far:65})
  key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.021;key.shadow.bias=-.00015
  scene.add(key)
  const rim=new T.DirectionalLight(0x85e2ff,1.4)
  rim.position.set(6,7,-12);scene.add(rim)
  const table=ocean(scene)
  const cabin=commandRoom(scene)
  scene.fog=new T.FogExp2(0x051520,.0086)
  const {sea,enemy,fleet,hinge,tray}=board(scene)
  const taken=[]
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
  const damageFx=damage(sea,fleet,reducedMotion)
  table.scale.set(23.91/185,15.96/185,1)
  table.children[0].material.map.repeat.setScalar(.44)
  table.children[0].material.map.offset.setScalar(.28)
  table.rotation.x=-Math.PI/2
  table.position.set(0,-.862,0)
  const aim=group(enemy),pick=group(sea),marker=group(sea)
  const highlight=new T.MeshBasicMaterial({color:0x7fd0ff})
  for(const g of [aim,pick,marker])for(const s of [-1,1]){
    slab(g,highlight,s*.458,0,.053,.054,.959,.026,0)
    slab(g,highlight,0,s*.458,.053,.958,.054,.026,0)
  }
  aim.visible=pick.visible=marker.visible=false
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')

  // ---------- state ----------
  let zoom=1 // wheel / pinch: 0.6 (far) .. 1.8 (close), every view starts at 1 again
  const fingers=new Map();let pinch=0
  let phase='wait'          // setup | aim | wait | over
  let own=[],selection=-1,cell=-1,canFire=false,home='own',orbit={yaw:0,pitch:0}
  const pegsMine=[],pegsFoe=[],foeShips=[],effects=[],fading=[]
  const shotsMine=new Set(),shotsFoe=new Set()
  let dirty=true,disposed=false,shake=0,raf=0,last=performance.now()
  const timers=new Set()
  const later=(fn,ms)=>{const id=setTimeout(()=>{timers.delete(id);if(!disposed)fn()},ms);timers.add(id)}
  const cur=toArr(POSES.own),goal=toArr(POSES.own),pose={}
  let flyCell=null // (no automatic camera moves any more)
  const render=()=>{dirty=true;renderer.shadowMap.needsUpdate=true}

  // ---------- camera ----------
  const cellWorld=(n,side)=>{
    const g=side==='foe'?sea:enemy
    return g.localToWorld(new T.Vector3(n%10-4.5,4.5-Math.floor(n/10),0))
  }
  const from=toArr(POSES.own);let tweenStart=0
  function setGoal(p,snap=false){
    const a=toArr(p)
    if(!snap&&a.some((v,i)=>Math.abs(v-goal[i])>1e-6)){for(let i=0;i<8;i++)from[i]=cur[i];tweenStart=performance.now()}
    for(let i=0;i<8;i++){goal[i]=a[i];if(snap)cur[i]=a[i]}
    render()
  }
  function baseGoal(){
    const p=POSES[home]
    const a=toArr(p)
    return a
  }
  function applyGoal(){
    if(flyCell)return
    setGoal(POSES[home])
  }
  function placeCamera(){
    const ratio=Math.max(.3,innerWidthOf()/innerHeightOf())
    const [fx,fy,fz,yaw,pitch,dist,w,h]=cur
    const y=yaw+orbit.yaw,p=Math.max(.04,Math.min(1.35,pitch+orbit.pitch))
    const halfH=Math.max(h/2,w/2/ratio)/zoom
    camera.fov=Math.min(70,2*Math.atan(halfH/dist)*180/Math.PI)
    camera.aspect=ratio
    const sx=shake?(Math.random()-.5)*shake:0,sy=shake?(Math.random()-.5)*shake:0
    camera.position.set(Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p)).multiplyScalar(dist).add(new T.Vector3(fx,fy,fz))
    // keep the eye inside the room's service pipes
    const radius=Math.hypot(camera.position.x,camera.position.y+6)
    if(radius>24){camera.position.x*=24/radius;camera.position.y=(camera.position.y+6)*24/radius-6}
    camera.lookAt(fx+sx,fy+sy,fz)
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
  }
  const innerWidthOf=()=>container.clientWidth||innerWidth
  const innerHeightOf=()=>container.clientHeight||innerHeight
  function resize(){
    renderer.setPixelRatio(Math.min(2,devicePixelRatio))
    renderer.setSize(innerWidthOf(),innerHeightOf(),false)
    render()
  }
  const ro=new ResizeObserver(resize);ro.observe(container);resize()

  // ---------- fleet on the own board ----------
  function arrange(){
    own.forEach(([x,y,v],i)=>{
      const l=(lengths[i]-1)/2
      fleet[i].position.set(x-4.5+(1-v)*l,4.5-y-v*l,.019)
      fleet[i].rotation.z=v?0:-Math.PI/2
      fleet[i].visible=!damageFx.wrecked(i)
    })
    for(let i=own.length;i<5;i++)fleet[i].visible=false
    pick.visible=phase==='setup'&&selection>=0&&!!own[selection]
    if(pick.visible){
      pick.position.copy(fleet[selection].position)
      pick.scale.set(own[selection][2]?1:lengths[selection],own[selection][2]?lengths[selection]:1,1)
    }
    render()
  }
  function note(m){hooks.onNote?.(m)}
  function changed(){arrange();hooks.onFleet?.(own.map(s=>[...s]),selection)}
  function place(i,pos){
    if(!fitsAt(own,i,pos)){note('Hier passt das Schiff nicht hin');return}
    own[i]=pos;selection=i;note('');changed()
  }

  // ---------- pegs, sunk ships ----------
  function addPeg(side,n,result,animate){
    const parent=side==='foe'?sea:enemy
    const peg=group(parent,n%10-4.5,4.5-Math.floor(n/10),0)
    peg.userData.cell=n
    ;(side==='foe'?pegsFoe:pegsMine).push(peg)
    const hit=result!=='miss'
    const z=side==='foe'&&hit?1.14:.255,color=hit?0xff5426:0xfffcdd
    disc(peg,color,0,0,z/2,.083,z)
    sphere(peg,color,0,0,z,.188)
    // one peg of the same colour leaves the tray at the side of the table
    const from=tray.find(t=>t.hit===hit&&!taken.includes(t))
    if(from){taken.push(from);if(animate&&!reduced.matches)fading.push({t:from,start:performance.now()});else from.peg.visible=false}
    if(animate&&!reduced.matches)effects.push({peg,start:performance.now()})
    render()
    return peg
  }
  function showEnemyShip(s){
    const g=ship(enemy,s.ship),[x,y,v]=s.at,l=(lengths[s.ship]-1)/2
    g.position.set(x-4.5+(1-v)*l,4.5-y-v*l,.019)
    g.rotation.z=v?0:-Math.PI/2
    foeShips.push({ship:s.ship,g})
    // the ship stands up from the board: its hit pegs must sit on top of it, not inside it
    const on=new Set(cellsOf(s.at,s.ship))
    for(const p of pegsMine)if(on.has(p.userData.cell)){p.userData.lift=.62;p.position.z=.62}
    render()
  }
  function clearPegs(){
    damageFx.reset()
    for(const p of [...pegsMine,...pegsFoe]){p.removeFromParent();p.traverse(o=>o.geometry?.dispose())}
    for(const t of taken){t.peg.visible=true;t.peg.scale.setScalar(t.scale)}
    taken.length=fading.length=0
    pegsMine.length=pegsFoe.length=0;shotsMine.clear();shotsFoe.clear()
    for(const f of foeShips)f.g.removeFromParent()
    foeShips.length=0;effects.length=0
  }

  // ---------- shots ----------
  // The camera stays where the player put it: a shot only drops its peg (and shakes the table when it hits).
  const queue=[];let running=false
  function next(){
    if(running||!queue.length)return
    running=true
    const q=queue.shift()
    const foe=q.side==='foe'
    hooks.onShotStart?.(q)
    later(()=>{
      const peg=addPeg(q.side,q.cell,q.result,true)
      ;(foe?shotsFoe:shotsMine).add(q.cell)
      later(()=>{
        hooks.onImpact?.(q.side,q.result,q.cell)
        // a hit on the own fleet: scorch marks, smoke and fire, and a sunk ship breaks in two
        if(foe&&q.result!=='miss'){const i=shipAtOf(own,q.cell);if(i>=0)damageFx.hit(i,q.cell,peg,q.result==='sunk')}
        if(q.result!=='miss'&&!reduced.matches)shake=q.result==='sunk'?.7:.35
        if(q.sunk&&!foe)showEnemyShip(q.sunk)
        render()
        later(()=>{running=false;q.done?.();hooks.onSettled?.();next()},q.result==='sunk'?1900:q.result==='hit'?1100:800)
      },340)
    },reduced.matches?0:450)
  }

  // ---------- pointer ----------
  const ray=new T.Raycaster(),pointer=new T.Vector2()
  let drag=null
  function at(e,planeOnly=false){
    const r=canvas.getBoundingClientRect()
    pointer.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2)
    ray.setFromCamera(pointer,camera)
    const setup=phase==='setup'
    if(!setup&&!canFire)return -1
    if(setup){
      const hits=ray.intersectObjects(fleet.filter(f=>f.visible),true)
      if(hits.length&&!planeOnly&&!drag?.moving){
        let part=hits[0].object
        while(part.parent!==sea)part=part.parent
        const i=fleet.indexOf(part)
        if(i>=0&&own[i])return cellsOf(own[i],i)[0]
      }
    }
    const g=setup?sea:enemy
    const local=ray.ray.clone().applyMatrix4(g.matrixWorld.clone().invert())
    const p=local.intersectPlane(new T.Plane(new T.Vector3(0,0,1),0),new T.Vector3())
    if(!p||Math.abs(p.x)>=5||Math.abs(p.y)>=5)return -1
    return Math.floor(p.x+5)+10*Math.floor(5-p.y)
  }
  function cursor(n){
    cell=n
    marker.visible=phase==='setup'&&n>=0
    if(marker.visible)marker.position.set(n%10-4.5,4.5-Math.floor(n/10),0)
    aim.visible=n>=0&&phase==='aim'&&canFire&&!shotsMine.has(n)
    if(aim.visible)aim.position.set(n%10-4.5,4.5-Math.floor(n/10),0)
    canvas.style.cursor=n<0?'grab':phase==='setup'||aim.visible?'pointer':'default'
    applyGoal();render()
  }
  function choose(n){
    if(n<0)return
    if(phase==='aim'){
      if(!canFire)return
      if(shotsMine.has(n)){note('Dort hast du schon hingeschossen');return}
      cursor(-1);hooks.onFire?.(n)
    }else if(phase==='setup'){
      const i=shipAtOf(own,n)
      if(i===selection&&i>=0)selection=-1
      else if(i>=0)selection=i
      else if(selection>=0){place(selection,[n%10,Math.floor(n/10),own[selection][2]]);return}
      note('');changed()
    }
  }
  const setZoom=z=>{zoom=T.MathUtils.clamp(z,.6,1.8);render()}
  canvas.onwheel=e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.0012))}
  const gap=()=>{const [a,b]=[...fingers.values()];return Math.hypot(a.x-b.x,a.y-b.y)||1}
  canvas.onpointerdown=e=>{
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(fingers.size===2){pinch=gap();drag=null;return}
    if(e.button!==0||!e.isPrimary)return
    const n=at(e)
    drag={x:e.clientX,y:e.clientY,yaw:orbit.yaw,pitch:orbit.pitch,n,i:n>=0&&phase==='setup'?shipAtOf(own,n):-1}
    const hit=at(e,true)
    drag.offset=drag.i>=0?Math.max(0,cellsOf(own[drag.i],drag.i).indexOf(hit)):0
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(fingers.has(e.pointerId))fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(fingers.size===2){const g=gap();setZoom(zoom*g/pinch);pinch=g;return}
    if(!e.isPrimary)return
    if(!drag){cursor(at(e));return}
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(Math.hypot(dx,dy)<5&&!drag.moving)return
    drag.moving=true
    if(drag.i>=0&&phase==='setup'){
      cursor(-1)
      const changed0=selection!==drag.i
      selection=drag.i
      const n=at(e),v=own[selection][2]
      if(n>=0){
        const pos=[n%10-drag.offset*(1-v),Math.floor(n/10)-drag.offset*v,v]
        if(fitsAt(own,selection,pos)&&cellsOf(own[selection],selection)[0]!==cellsOf(pos,selection)[0]){own[selection]=pos;note('');changed();return}
      }
      if(changed0)changed()
    }else{
      orbit.yaw=T.MathUtils.clamp(drag.yaw-dx*.004,-.5,.5)
      orbit.pitch=T.MathUtils.clamp(drag.pitch+dy*.003,-.3,.3)
      render()
    }
  }
  canvas.onpointerup=e=>{fingers.delete(e.pointerId);if(!e.isPrimary)return;if(drag&&!drag.moving)choose(drag.n);drag=null}
  canvas.onpointercancel=e=>{fingers.delete(e.pointerId);drag=null}
  canvas.onpointerleave=()=>{if(!drag)cursor(-1)}

  // ---------- frame loop ----------
  let lastScan=-100,lastDamage=-100
  function frame(now){
    if(disposed)return
    const dt=Math.min(.05,(now-last)/1000);last=now
    // ease the camera pose towards its goal
    // a timed move with a slow start and a slow stop (ease in-out), the same for every change of view
    let moving=false
    {
      const u=reduced.matches?1:Math.min(1,(now-tweenStart)/1300)
      const e=u<.5?4*u*u*u:1-(-2*u+2)**3/2
      for(let i=0;i<8;i++){
        const v=from[i]+(goal[i]-from[i])*e
        if(Math.abs(v-cur[i])>1e-5){cur[i]=v;moving=true}
      }
    }
    // easing back from an orbit drag
    if(!drag&&(orbit.yaw||orbit.pitch)&&phase!=='setup'){
      orbit.yaw*=1-Math.min(1,dt*.8);orbit.pitch*=1-Math.min(1,dt*.8)
      if(Math.abs(orbit.yaw)<.002)orbit.yaw=0
      if(Math.abs(orbit.pitch)<.002)orbit.pitch=0
      moving=true
    }
    if(shake>.01){shake*=Math.exp(-dt*5.5);moving=true}else shake=0
    if(cabin.room.visible&&!reduced.matches&&now-lastScan>65){cabin.update(now);lastScan=now;dirty=true}
    for(const fx of effects){
      const t=Math.min(1,(now-fx.start)/340)
      fx.peg.position.z=(fx.peg.userData.lift||0)+1.1*(1-t)**3+.11*Math.abs(Math.sin(t*7))*(1-t)
      dirty=true
    }
    if(damageFx.active&&!reduced.matches&&now-lastDamage>=(damageFx.bursting?15:33)){
      if(damageFx.update(now))renderer.shadowMap.needsUpdate=true
      lastDamage=now;dirty=true
    }
    for(const f of fading){
      const k=Math.min(1,(now-f.start)/300)
      f.t.peg.scale.setScalar(f.t.scale*(1-k*k))
      if(k>=1)f.t.peg.visible=false
      dirty=true
    }
    while(fading.length&&now-fading[0].start>=300)fading.shift()
    while(effects.length&&now-effects[0].start>=340)effects.shift()
    if(moving||dirty){placeCamera();renderer.render(scene,camera);dirty=false}
    raf=requestAnimationFrame(frame)
  }
  setGoal(POSES.own,true);arrange();raf=requestAnimationFrame(frame)

  const api={
    /** fire at a cell as if it had been clicked (keyboard, tests) */
    fire(n){choose(n)},
    /** setup: the fleet can be moved; aim: shots go out; wait / over: look only */
    setPhase(p){
      phase=p;selection=p==='setup'?selection:-1
      aim.visible=marker.visible=false;cell=-1
      arrange();applyGoal()
    },
    setCanFire(on){canFire=on;if(!on)cursor(-1)},
    /** own placements (placing) */
    setFleet(f){own=f.map(s=>[...s]);selection=-1;arrange()},
    getFleet(){return own.map(s=>[...s])},
    rotate(){
      if(phase!=='setup'||selection<0)return
      const [x,y,v]=own[selection],l=lengths[selection]
      place(selection,[Math.min(x,v?10-l:9),Math.min(y,v?9:10-l),1-v])
    },
    select(i){selection=i;changed()},
    /** put every peg back without animation (join in the middle of a game, play again) */
    sync({mine,theirs,enemyShips}){
      clearPegs()
      for(const s of mine){addPeg('me',s.cell,s.result,false);shotsMine.add(s.cell)}
      for(const s of theirs){
        const peg=addPeg('foe',s.cell,s.result,false);shotsFoe.add(s.cell)
        const i=s.result==='miss'?-1:shipAtOf(own,s.cell)
        if(i>=0)damageFx.hit(i,s.cell,peg,s.result==='sunk',true)
      }
      for(const s of enemyShips)showEnemyShip(s)
      render()
    },
    /** one shot, shown with the camera flying in; shots queue up behind each other */
    shot(q){queue.push(q);next()},
    revealEnemy(ships){for(const s of ships)if(!foeShips.some(f=>f.ship===s.ship))showEnemyShip(s);render()},
    /** 'own' | 'radar' | 'overview' | 'room' */
    look(v){home=v;orbit.yaw=orbit.pitch=0;zoom=1;if(!flyCell)applyGoal()},
    get view(){return home},
    busy(){return running||queue.length>0},
    reset(){queue.length=0;running=false;flyCell=null;clearPegs();own=[];selection=-1;arrange()},
    dispose(){
      disposed=true;cancelAnimationFrame(raf);ro.disconnect();damageFx.reset()
      for(const t of timers)clearTimeout(t)
      renderer.dispose();canvas.remove()
    },
  }
  if(import.meta.env?.DEV)window.__sea=api
  return api
}
