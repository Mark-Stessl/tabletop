import * as T from 'three'
import {oak,squirrel,rod,group,paint} from './model.js'
import {ready,simulation,dt,size} from './physics.js'
import {setup,choices,colors} from './rules.js'
import {forest} from './forest.js'
import './style.css'

const $=id=>document.getElementById(id)
const wood='rounded-3xl bg-[#163e32]/95 border border-[#fcecb1]/35 shadow-xl'
const btn='cursor-pointer min-h-11 px-4 font-bold rounded-2xl transition enabled:hover:brightness-110 active:scale-95 disabled:opacity-60 disabled:cursor-default focus-visible:outline-amber-300'
const gold=btn+' bg-[#ffc85c] text-[#472a17] shadow-[inset_0_-4px_0_#ce8532]'
$('game').innerHTML=`
<canvas id="tree" class="fixed inset-0 size-full cursor-grab touch-none active:cursor-grabbing" aria-label="Eiche · Ziehen zum Drehen, Mausrad zum Zoomen"></canvas>
<header class="pointer-events-none fixed inset-x-0 top-0 flex items-start justify-between p-3 sm:p-6">
 <div class="drop-shadow-[0_3px_4px_#10271199]">
 <div class="flex items-center gap-2">
 <svg class="size-10 sm:size-14 -rotate-25" viewBox="0 0 64 68"><path fill="#f3a043" stroke="#ffe8aa" stroke-width="3" d="M11 28Q10 55 31 64Q54 54 53 28Z"/><path fill="#884326" stroke="#ffe8aa" stroke-width="3" d="M6 30Q4 14 31 14Q58 14 58 30Q34 38 6 30"/><path d="M32 16Q31 5 41 3M17 41L20 48" stroke="#fff1bc" stroke-width="5" stroke-linecap="round"/><path fill="#a8d85c" d="M31 14Q13 16 11 2Q24 1 31 14"/></svg>
 <h1 class="font-serif font-black text-xl sm:text-3xl leading-[.94] tracking-tight">Eichhörnchen<br><span class="text-[#ffce62] italic">alarm!</span></h1></div>
 <div id="remaining" class="hidden sm:block text-xs font-bold mt-3 bg-[#133f32e6] rounded-lg px-2 py-1"></div>
 <div id="scores" class="mt-4 flex flex-wrap max-w-48 gap-1 max-sm:w-[93vw] max-sm:grid max-sm:grid-cols-3 max-sm:max-w-full max-sm:mt-2 sm:flex-col"></div></div>
 <div class="pointer-events-auto flex gap-1 ${wood}">
 <button id="room" class="${btn} text-sm" title="Raumansicht wechseln">Raum</button>
 <button id="rules" class="${btn}" aria-label="Regeln">?</button>
 <button id="new" class="${btn} text-xl" aria-label="Neue Runde" title="Neue Runde">↻</button></div>
</header>
<section class="fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 flex flex-col gap-2 items-center w-[96%] pointer-events-none">
 <div id="options" class="pointer-events-auto flex gap-2"></div>
 <div class="${wood} pointer-events-auto flex items-center gap-3 p-2 pl-4 sm:pl-6 sm:gap-8">
 <div aria-live="polite"><div id="who" class="uppercase text-xs tracking-widest font-bold text-[#ffd475]"></div><div id="hint" class="font-bold text-sm sm:text-lg"></div></div>
 <button id="roll" class="${gold} min-w-28 sm:min-w-36"></button></div>
</section>
<dialog id="modal" class="m-auto w-96 max-w-[94%] max-h-[92dvh] overflow-y-auto p-6 text-[#fff5d8] backdrop:bg-black/50 ${wood}">
 <h2 class="font-serif text-3xl font-bold mb-3">Eichhörnchenalarm</h2>
 <p>Wer am wenigsten Eichhörnchen sammelt, gewinnt. Die jüngste Person beginnt als Spieler 1. Beim Aufbau werden durchgefallene Tiere erneut eingeworfen.</p>
 <ol class="my-4 space-y-2 list-decimal pl-5"><li>Würfle und ziehe einen Ast der gewürfelten Farbe auf der höchsten noch passenden Ebene.</li><li>Ist die Farbe weg, setzt du aus. Jeder Absturz bis zum Boden zählt für dich.</li><li>Reihum weiterspielen, bis das letzte Tier fällt.</li></ol>
 <p class="text-sm text-lime-100">Baum durch Ziehen drehen. Mit Mausrad oder zwei Fingern zoomen. Leuchtende Enden oder die Ast-Tasten antippen.</p>
 <div id="players" class="mt-4 flex items-center justify-between"><label for="count">Personen</label> <select id="count" class="bg-teal-950 p-2 rounded-xl"><option>2</option><option>3</option><option>4</option><option>5</option><option>6</option></select></div>
 <p id="capacity" class="text-sm text-[#ffd475] mt-2"></p>
 <div class="flex gap-2 mt-4"><button class="${btn}" id="close">Zurück</button><button class="${gold}" id="start">Neu starten</button></div>
</dialog>`
const canvas=$('tree'),renderer=new T.WebGLRenderer({canvas,antialias:true})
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
let crown,frame,wide=false
const scale=.62
root.scale.setScalar(scale);root.position.y=.04
const models=[0xdb6525,0xa44320,0xff943c].map(squirrel)
const pets=Array.from({length:54},(_,i)=>{const o=models[i%3].clone();root.add(o);return o})
let game,rods=[],color=-1,legal=[],busy=false,won=false,zoom=1,yaw=.22,tilt=.155
const render=()=>renderer.render(scene,camera)
// Seat indices follow the six mushroom stools clockwise.
const seating={2:[0,3],3:[0,2,4],4:[0,2,3,5],5:[0,1,2,3,5],6:[0,1,2,3,4,5]}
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
    b.visible=i<game.points.length
    if(!b.visible)return
    const a=seatAngle(i),active=i===game.turn&&!won
    b.rotation.set(-Math.PI/2,0,Math.abs(Math.cos(a))<.1?-Math.sign(Math.sin(a))*Math.PI/2:0)
    b.position.set(8.64*Math.sin(a),-.11,8.64*Math.cos(a))
    const map=b.material.map,p=map.image.getContext('2d')
    p.clearRect(0,0,512,128)
    p.beginPath();p.roundRect(5,5,502,118,55)
    p.fillStyle=active?'#ffda88':'#123c31';p.fill()
    p.lineWidth=5;p.strokeStyle='#e3b571';p.stroke()
    p.fillStyle=active?'#492713':'#fff4cd'
    p.font='bold 62px sans-serif';p.textAlign='center'
    p.fillText('Spieler '+(i+1)+'   ·   '+game.points[i],256,85)
    map.needsUpdate=true
  })
}
function collect(){
  const moving=[]
  sim.actors.forEach(({owner,slot,last},i)=>{
    if(owner===undefined)return
    const o=pets[i],fresh=o.parent===root
    if(!fresh&&owner!==game.turn)return
    const n=game.points[owner]
    const columns=Math.max(5,Math.ceil(Math.sqrt(n*1.6)))
    const row=Math.floor(slot/columns),length=Math.min(columns,n-row*columns)
    const step=Math.min(.91,2.42/Math.max(1,Math.ceil(n/columns)-1))
    const radius=6.12-row*step
    const spacing=Math.min(.94,radius*.86/columns)
    const a=seatAngle(owner)+(slot%columns-(length-1)/2)*spacing/radius
    const target=new T.Vector3(radius*Math.sin(a),-.087,radius*Math.cos(a))
    if(fresh){
      o.position.copy(last.position);o.quaternion.copy(last.rotation)
      o.scale.setScalar(size);o.visible=true
      scene.attach(o)
    }
    moving.push({o,from:o.position.clone(),target,start:o.quaternion.clone(),initial:o.scale.x,
      end:Math.min(.83,spacing*.93,step),fresh})
  })
  return moving
}
let pan=0,limit=0
function resize(){
  const w=innerWidth,h=innerHeight,ratio=w/h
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
let sim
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
function reset(){
  if(busy)return
  game=setup(+$('count').value);color=-1;won=false;legal=[];zoom=1;tilt=.155
  for(const o of rods){o.geometry.dispose();o.material.dispose();root.remove(o.parent.parent)}
  if(frame){
    frame.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})
    root.remove(frame)
  }
  frame=group(root)
  crown=oak(frame,game.levels,game.extra)
  for(const o of pets){root.add(o);o.visible=false}
  rods=game.rods.map(r=>rod(root,r))
  sim?.free()
  sim=simulation(game)
  busy=true
  $('start').disabled=true
  crown.position.y=5.65
  syncPets()
  hud('Eichhörnchen fallen in die Eiche')
  $('who').textContent='Aufbau'
  resize()
  let last=performance.now(),carry=0,settled=0,elapsedSetup=0
  let retries=0,noticeUntil=0
  function fill(now){
    const elapsed=Math.min(.16,(now-last)/1000)
    last=now
    elapsedSetup+=elapsed
    carry+=elapsed*(elapsedSetup>3.5?5:sim.released?2.45:1.16)
    while(carry>=dt&&sim.filling){
      sim.step()
      carry-=dt
    }
    syncPets()
    if(!sim.filling){
      settled+=elapsed
      const t=Math.min(1,settled/.52)
      crown.position.y=5.65*(1-t*t*(3-2*t))
      if(t>=1){
        busy=false
        $('start').disabled=false
        hud('Würfle die Astfarbe')
        return
      }
    }else if(sim.rethrows!==retries){
      retries=sim.rethrows;noticeUntil=now+1000
      $('hint').textContent='Wieder von oben · '+retries+'×'
    }else if(sim.released&&now>noticeUntil){
      $('hint').textContent='Die Tiere kommen zur Ruhe …'
    }
    render()
    requestAnimationFrame(fill)
  }
  requestAnimationFrame(fill)
}
function hud(text){
  places()
  const remaining=sim.actors.filter(a=>a.body).length
  $('remaining').textContent=sim.filling?'Aufbau · '+game.pets.length+' Tiere':'Im Baum · '+remaining+' / '+game.pets.length
  $('scores').innerHTML=game.points.map((n,i)=>'<div class="rounded-xl px-2 py-1.5 text-xs sm:text-base font-bold flex justify-between gap-2 '+(i===game.turn&&!won?'bg-[#ffe3a1] text-amber-950':'bg-[#113729e8]')+'"><span>Spieler '+(i+1)+'</span><span>'+n+'</span></div>').join('')
  $('who').textContent=won?'Ergebnis':'Spieler '+(game.turn+1)+' am Zug'
  $('hint').textContent=text
  $('roll').disabled=busy||legal.length>0
  $('roll').textContent=won?'Neue Runde':color===-1?'⚄  Würfeln':colors[color]
  $('options').replaceChildren()
  rods.forEach((o,i)=>{
    const valid=legal.includes(game.rods[i])
    o.material.emissive.setHex(valid?paint[game.rods[i].color]:0);o.material.emissiveIntensity=.65
    o.material.color.setScalar(legal.length&&!valid?.42:1)
    if(!valid)return
    const b=document.createElement('button')
    b.className=btn+' bg-[#173b2e] text-white ring-2 ring-amber-200'
    b.textContent='Ast '+(legal.indexOf(game.rods[i])+1)
    b.onpointerenter=()=>{o.material.emissive.setHex(0xffecad);render()}
    b.onpointerleave=()=>{o.material.emissive.setHex(legal.includes(game.rods[i])?paint[game.rods[i].color]:0);render()}
    b.onclick=()=>take(i,1)
    $('options').append(b)
  })
  render()
}
function next(n){
  color=-1;busy=false;won=game.points.reduce((a,b)=>a+b)===game.pets.length
  if(won){
    const min=Math.min(...game.points)
    const winners=game.points.flatMap((v,i)=>v===min?[i+1]:[])
    hud(winners.length>1?'Gleichstand · '+winners.join(' & '):'Spieler '+winners[0]+' gewinnt!')
  }else{
    game.turn=(game.turn+1)%game.points.length
    hud(n===null?'Würfle die Astfarbe':n===0?'Kein Absturz · Jetzt würfeln':'+'+n+' für den Vorgänger · Würfle')
  }
}
$('roll').onclick=()=>{
  if(won){reset();return}
  if(!game||busy||legal.length)return
  color=Math.floor(Math.random()*3)
  legal=choices(game,color)
  if(legal.length)hud(colors[color]+' · Markierten Ast ziehen')
  else{busy=true;hud(colors[color]+' ist weg · Aussetzen');setTimeout(()=>next(null),1100)}
}
function take(i,sign){
  if(busy||!legal.includes(game.rods[i]))return
  sim.begin(i,sign,color)
  const stick=rods[i],motion=sim.moving
  const heights=sim.actors.map(p=>p.body?.translation().y)
  busy=true;legal=[];hud('Ast wird gezogen …')
  let previous=performance.now(),carry=0,done=false
  function animate(now){
    carry+=Math.min(.15,(now-previous)/1000)
    previous=now
    while(carry>=dt&&!done){
      done=sim.step()
      carry-=dt
    }
    stick.position.x=motion.distance
    stick.scale.setScalar(Math.min(1,Math.max(0,(5.48-Math.abs(motion.distance))/.4)))
    stick.visible=stick.scale.x>.001
    syncPets()
    if(!stick.visible)$('hint').textContent=sim.scored?'Am Boden · '+sim.scored:'Die Tiere landen …'
    render()
    if(!done){requestAnimationFrame(animate);return}
    const caught=sim.actors.filter((p,k)=>p.body&&heights[k]-p.body.translation().y>.55).length
    const finish=()=>{
      next(sim.scored)
      if(!won&&caught)$('hint').textContent=caught+' aufgefangen · '+sim.scored+' am Boden'
    }
    if(!sim.scored){finish();return}
    const batch=collect(),start=now
    places()
    $('hint').textContent='+'+sim.scored+' für Spieler '+(game.turn+1)
    function land(time){
      const t=T.MathUtils.clamp((time-start)/720,0,1),u=t*t*(3-2*t)
      for(const {o,from,target,start,initial,end,fresh} of batch){
        o.position.lerpVectors(from,target,u)
        if(fresh)o.position.y+=4*t*(1-t)*1.3
        o.quaternion.slerpQuaternions(start, upright,u)
        o.scale.setScalar(initial+(end-initial)*u)
      }
      render()
      if(t<1)requestAnimationFrame(land)
      else finish()
    }
    const upright=new T.Quaternion()
    requestAnimationFrame(land)
  }
  requestAnimationFrame(animate)
}
const ray=new T.Raycaster(),pointers=new Map()
function pick(e){
  ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera)
  return ray.intersectObjects(rods.filter(o=>legal.includes(o.userData.rod)),false)[0]
}
let moved=false
const distance=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);moved=pointers.size>1
}
canvas.onpointermove=e=>{
  const last=pointers.get(e.pointerId)
  if(!last){canvas.style.cursor=pick(e)?'pointer':'grab';return}
  const dx=e.x-last.x,dy=e.y-last.y
  if(!moved&&Math.hypot(dx,dy)<4)return
  moved=true
  if(wide&&limit){
    pan-=dx*20/innerHeight; pointers.set(e.pointerId,e);resize();return
  }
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
  if(hit)take(rods.indexOf(hit.object),Math.sign(hit.object.worldToLocal(hit.point).x)||1)
}
canvas.onwheel=e=>{e.preventDefault();if(wide)return;zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.95,2);resize()}
$('room').onclick=()=>{
  wide=!wide;pan=0;showRoom(wide)
  $('room').textContent=wide?'Spiel':'Raum'
  resize()
}
$('count').onchange=()=>{
  const n=+$('count').value,levels=n<=3?5:n<=5?7:9
  $('capacity').textContent=levels+' Ebenen · '+levels*6+' Äste · '+levels*6+' Eichhörnchen'
}
$('count').onchange()
$('rules').onclick=$('new').onclick=()=>$('modal').showModal()
$('close').onclick=()=>$('modal').close()
$('start').onclick=()=>{if(!busy){$('modal').close();reset()}}
window.addEventListener('resize',resize)
root.rotation.y=yaw
$('roll').disabled=$('start').disabled=true
$('hint').textContent='Eiche wächst …'
ready.then(()=>{
  $('start').disabled=false
  reset()
}).catch(error=>{
  $('hint').textContent='Physik konnte nicht geladen werden'
  console.error(error)
})
