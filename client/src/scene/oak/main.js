import {soundboard} from './audio.js'
import * as T from 'three'
import {oak,squirrel,rod,group,paint} from './model.js'
import {ready,simulation,dt,size} from './physics.js'
import {setup,choices,colors} from './rules.js'
import {forest} from './forest.js'
import './style.css'

const $=id=>document.getElementById(id)
const btn='cursor-pointer min-h-11 px-4 font-extrabold rounded-2xl transition enabled:hover:brightness-110 active:translate-y-0.5 disabled:cursor-default focus-visible:outline-amber-300'
const gold=btn+' bg-linear-to-b from-[#ffdf79] to-[#f7a832] text-[#502711] border-2 border-[#693614] shadow-[inset_0_2px_0_#fff3b6,0_3px_0_#8f481b]'
const pine='bg-linear-to-b from-[#214e3d] to-[#0c3028] border-2 border-[#edbe73] shadow-[0_0_0_2px_#432617,0_5px_12px_#20130666]'
const icons={
 sound:'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6 M19 6q6 6 0 12',
 silent:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
 room:'M3 9 12 4l9 5-9 5z M3 13l9 5 9-5 M3 17l9 5 9-5',
 tree:'M12 2 5 10h3l-5 7h18l-5-7h3z M12 17v5',
 rules:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 reset:'M4 10a8 8 0 1 1 1 7 M4 4v6h6',
 crown:'M3 6l5 4 4-7 4 7 5-4-2 12H5z M6 21h12',
}
const icon=k=>`<svg aria-hidden="true" class="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`
const palette=['#ee8537','#60b6ce','#bb8bdc','#91ba48','#ee6770','#e8b144']
function mascot(i){
 return `<svg aria-hidden="true" class="size-full overflow-visible" viewBox="0 0 72 72">
 <g stroke="#492619" stroke-linejoin="round" stroke-width="3">
 <path fill="${palette[i]}" d="M11 33Q4 19 8 9L11 12 10 3Q21 7 26 18L32 16 28 11Q35 10 39 15L39 11 46 18Q52 7 62 3L61 12 64 9Q68 19 61 33C80 59 51 66 36 66S-8 59 11 33Z"/>
 <path fill="#ffc599" stroke="none" d="M13 14 20 21 13 27ZM59 14 52 21 59 27Z"/>
 <path fill="#fff0cb" stroke="none" d="M6 48Q9 35 23 43Q29 47 33 34L36 24 39 34Q43 47 49 43Q63 35 66 48C65 68 7 68 6 48Z"/>
 <g fill="#321e18" stroke="none">${[23,49].map(x=>`<ellipse cx="${x}" cy="36" rx="4.3" ry="6.4"/><circle fill="white" cx="${x-1}" cy="34" r="1.7"/>`).join('')}
 <path d="M30 44Q36 40 42 44Q36 55 30 44Z"/></g>
 <path fill="none" stroke-width="2" stroke-linecap="round" d="M29 51Q32 55 36 49Q40 55 43 51"/>
 <path fill="white" stroke-width="1.5" d="M32 53v5h8v-5l-4-3Z"/>
 <path stroke="#f59160" stroke-width="4" stroke-linecap="round" d="M14 48h5m34 0h5"/>
 </g></svg>`
}
function die(){
 const fill=['#ed493c','#188ad9','#ffba17'][color]||'#643119'
 return `<svg aria-hidden="true" viewBox="0 0 36 36" class="size-7 -rotate-12"><rect x="3" y="5" width="30" height="30" rx="7" fill="#995024"/><rect x="3" y="2" width="30" height="30" rx="7" fill="#fff9dc" stroke="#743a1b" stroke-width="2"/>${color<0?[[11,10],[25,10],[18,17],[11,24],[25,24]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.6" fill="${fill}"/>`).join(''):`<circle cx="18" cy="17" r="10" fill="${fill}"/>`}</svg>`
}
$('game').innerHTML=`
<canvas id="tree" class="fixed inset-0 size-full cursor-grab touch-none active:cursor-grabbing" aria-label="Eiche – Ziehen zum Drehen, Mausrad zum Zoomen"></canvas>
<header class="pointer-events-none fixed inset-x-0 top-0 flex items-start justify-between p-3 sm:p-6">
 <div>
 <div class="flex items-center gap-1 drop-shadow-[0_3px_1px_#36200d]">
 <div class="size-10 sm:size-16 -rotate-12">${mascot(0)}</div>
 <h1 class="font-serif font-black text-xl max-[380px]:text-base sm:text-[32px] leading-[.9] tracking-tight [paint-order:stroke_fill] [-webkit-text-stroke:5px_#422316]">Eichhörnchen<br><span class="text-[#ffcd56] italic text-[1.16em]">alarm!</span></h1></div>
 <section class="${pine} mt-5 w-46 rounded-[22px] p-2 max-sm:mt-3 max-sm:w-[calc(100vw-24px)] max-sm:flex max-sm:items-center max-sm:p-1 max-sm:rounded-full">
 <div id="remaining" class="flex items-center justify-between gap-1 px-2 py-1 text-[11px] font-black uppercase tracking-wide text-[#ffe3a3] max-sm:text-[10px]"></div>
 <div id="scores" class="flex flex-col gap-1 mt-1 max-sm:mt-0 max-sm:flex-row max-sm:grow"></div></section></div>
 <nav class="pointer-events-auto absolute right-3 top-3 sm:right-6 sm:top-6 flex gap-2 sm:gap-3">
 ${[['sound','Ton','sound'],['room','Tischansicht','room'],['rules','Spielregeln','rules'],['new','Neue Runde','reset']].map(([id,title,k])=>`<button id="${id}" title="${title}" aria-label="${title}" class="${pine} grid place-items-center size-10 max-[420px]:size-8 sm:size-12 rounded-full cursor-pointer transition hover:brightness-125 active:scale-95">${icon(k)}</button>`).join('')}
 </nav>
</header>
<section class="fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 flex flex-col gap-3 items-center w-[96%] pointer-events-none">
 <div id="options" class="pointer-events-auto flex gap-2"></div>
 <div class="pointer-events-auto flex items-center gap-2 sm:gap-6 rounded-[26px] border-[3px] border-[#56301c] bg-linear-to-b from-[#fff5d5] to-[#f2d798] text-[#492614] p-2 sm:px-3 shadow-[inset_0_0_0_2px_#fff7dd,0_4px_0_#915527,0_8px_15px_#27160766]">
 <div class="flex items-center gap-3"><div id="portrait" class="size-12 hidden sm:block"></div>
 <div aria-live="polite"><div id="who" class="font-serif font-black text-lg sm:text-2xl leading-tight"></div><div id="hint" class="font-bold text-xs sm:text-sm text-[#734427]"></div></div></div>
 <button id="roll" class="${gold} min-w-28 sm:min-w-36 flex gap-2 items-center justify-center sm:min-h-13 disabled:opacity-80"></button></div>
</section>
<dialog id="modal" aria-labelledby="modalTitle" class="${pine} m-auto w-96 max-w-[94%] max-h-[92dvh] overflow-y-auto p-6 rounded-[30px] text-[#fff5d8] backdrop:bg-[#0b170fc4] backdrop:backdrop-blur-sm">
 <h2 id="modalTitle" class="font-serif font-black text-3xl text-[#ffdb89] mb-4"></h2>
 <div id="instructions">
 <p>Wer am wenigsten Eichhörnchen sammelt, gewinnt. Die jüngste Person beginnt als Spieler 1. Beim Aufbau werden durchgefallene Tiere erneut eingeworfen.</p>
 <ol class="my-4 space-y-2 list-decimal pl-5"><li>Würfle und ziehe einen Ast der gewürfelten Farbe auf der höchsten noch passenden Ebene.</li><li>Ist die Farbe weg, setzt du aus. Jeder Absturz bis zum Boden zählt für dich.</li><li>Reihum weiterspielen, bis das letzte Tier fällt.</li></ol>
 <p class="text-sm text-lime-100">Baum durch Ziehen drehen. Mit Mausrad oder zwei Fingern zoomen. Leuchtende Enden oder die Ast-Tasten antippen.</p>
 </div><div id="players">
 <div id="roster" class="flex justify-center gap-1 my-5"></div>
 <label for="count" class="text-sm font-bold">Wie viele spielen mit?</label>
 <select id="count" class="hidden"><option>2</option><option>3</option><option>4</option><option>5</option><option>6</option></select>
 <div id="choices" class="flex justify-between gap-2 my-3"><button class="cursor-pointer rounded-full size-12 font-black border border-[#d6b37a66] bg-[#102e24] aria-pressed:bg-[#ffda86] aria-pressed:text-amber-950" data-n="2">2</button><button class="cursor-pointer rounded-full size-12 font-black border border-[#d6b37a66] bg-[#102e24] aria-pressed:bg-[#ffda86] aria-pressed:text-amber-950" data-n="3">3</button><button class="cursor-pointer rounded-full size-12 font-black border border-[#d6b37a66] bg-[#102e24] aria-pressed:bg-[#ffda86] aria-pressed:text-amber-950" data-n="4">4</button><button class="cursor-pointer rounded-full size-12 font-black border border-[#d6b37a66] bg-[#102e24] aria-pressed:bg-[#ffda86] aria-pressed:text-amber-950" data-n="5">5</button><button class="cursor-pointer rounded-full size-12 font-black border border-[#d6b37a66] bg-[#102e24] aria-pressed:bg-[#ffda86] aria-pressed:text-amber-950" data-n="6">6</button></div></div>
 <p id="capacity" class="text-sm text-[#ffd475] mt-2"></p>
 <div class="flex gap-2 mt-4"><button class="${btn}" id="close">Zurück</button><button class="${gold}" id="start">Spiel starten</button></div>
</dialog>`
const play=soundboard($('sound'),icon)
$('game').addEventListener('click',e=>{
  if(e.target.closest('#room,#rules,#new,#close,#choices button,#start'))play('tap')
})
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
let waiting=false
function reset(preview=false){
  if(busy)return
  waiting=preview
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
  sim=simulation(game,(speed,soft)=>play('stick',soft?speed*.55:speed))
  if(preview){
    hud('Eichhörnchen einwerfen')
    $('who').textContent='Bereit?'
    $('roll').textContent='Starten'
    resize()
    return
  }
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
    const inTree=sim.actors.filter(a=>a.body).length
    $('remaining').lastElementChild.textContent=inTree+' / '+game.pets.length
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
  $('remaining').innerHTML='<span class="max-sm:hidden">'+(sim.filling?'Aufbau':'Im Baum')+'</span><span>'+remaining+' / '+game.pets.length+'</span>'
  const min=Math.min(...game.points)
  $('scores').innerHTML=game.points.map((n,i)=>{
    const active=won?n===min:i===game.turn
    return '<div aria-label="Spieler '+(i+1)+', '+n+' Tiere" class="rounded-full px-1.5 py-1 text-sm font-bold flex items-center gap-2 max-sm:gap-0 max-sm:flex-1 max-sm:px-0 max-sm:justify-center '+(active?'bg-[#ffe29a] text-[#502815]':'bg-[#071e1966]')+'"><div class="size-8 max-sm:size-5">'+mascot(i)+'</div><span class="max-sm:hidden grow">Spieler '+(i+1)+'</span><span class="text-center min-w-5 tabular-nums">'+n+'</span></div>'
  }).join('')
  $('portrait').innerHTML=won?icon('crown'):mascot(game.turn)
  $('who').textContent=won?'Ergebnis':'Spieler '+(game.turn+1)+' am Zug'
  $('hint').textContent=text
  $('roll').disabled=busy||legal.length>0
  $('roll').innerHTML=won?'Neue Runde':die()+(color===-1?'Würfeln':colors[color])
  $('options').replaceChildren()
  rods.forEach((o,i)=>{
    const valid=legal.includes(game.rods[i])
    o.material.emissive.setHex(valid?paint[game.rods[i].color]:0);o.material.emissiveIntensity=.65
    o.material.color.setScalar(legal.length&&!valid?.42:1)
    if(!valid)return
    const b=document.createElement('button')
    b.className=btn+' '+pine+' flex gap-2 items-center'
    b.innerHTML=die()+'Ast '+(legal.indexOf(game.rods[i])+1)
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
    play('win')
    const min=Math.min(...game.points)
    const winners=game.points.flatMap((v,i)=>v===min?[i+1]:[])
    hud(winners.length>1?'Gleichstand · '+winners.join(' & '):'Spieler '+winners[0]+' gewinnt!')
  }else{
    game.turn=(game.turn+1)%game.points.length
    hud(n===null?'Würfle die Astfarbe':n===0?'Kein Absturz · Jetzt würfeln':'+'+n+' beim letzten Zug')
  }
}
$('roll').onclick=()=>{
  if(waiting||won){reset();return}
  if(!game||busy||legal.length)return
  color=Math.floor(Math.random()*3)
  legal=choices(game,color)
  if(legal.length)hud(colors[color]+' · Markierten Ast ziehen')
  else{busy=true;hud(colors[color]+' ist weg · Aussetzen');setTimeout(()=>next(null),1100)}
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    $('roll').firstElementChild.animate([{transform:'rotate(-120deg)'},{transform:'translateY(-9px) rotate(25deg)',offset:.6},{transform:'rotate(0)'}],{duration:380,easing:'ease-out'})
  }
}
function take(i,sign){
  if(busy||!legal.includes(game.rods[i]))return
  sim.begin(i,sign,color)
  play('pull')
  const stick=rods[i],motion=sim.moving
  const heights=sim.actors.map(p=>p.body?.translation().y)
  busy=true;legal=[];hud('Ast wird gezogen …')
  let previous=performance.now(),carry=0,done=false
  function animate(now){
    carry+=Math.min(.15,(now-previous)/1000)
    previous=now
    while(carry>=dt&&!done){
      const before=sim.scored
      done=sim.step()
      if(sim.scored>before)play('drop')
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
      for(const {o,from,target,start,fresh} of batch){
        o.position.lerpVectors(from,target,u)
        if(fresh)o.position.y+=4*t*(1-t)*1.3
        o.quaternion.slerpQuaternions(start, upright,u)
        o.scale.setScalar(size*scale)
      }
      render()
      if(t<1)requestAnimationFrame(land)
      else{play('seat');finish()}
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
  $('room').innerHTML=icon(wide?'tree':'room')
  $('room').title=wide?'Spielansicht':'Tischansicht'
  $('room').setAttribute('aria-label',$('room').title)
  resize()
}
$('choices').onclick=e=>{
  if(!e.target.dataset.n)return
  $('count').value=e.target.dataset.n
  $('count').onchange()
}
$('count').onchange=()=>{
  const n=+$('count').value,levels=n<=3?5:n<=5?7:9
  $('roster').innerHTML=Array.from({length:n},(_,i)=>'<div class="size-12">'+mascot(i)+'</div>').join('')
  for(const button of $('choices').children)button.setAttribute('aria-pressed',+button.dataset.n===n)
  $('capacity').textContent=levels+' Ebenen · '+levels*6+' Äste · '+levels*6+' Eichhörnchen'
}
$('count').onchange()
function showMenu(rules){
  $('instructions').hidden=!rules
  for(const id of ['players','capacity','start'])$(id).hidden=rules
  $('modalTitle').textContent=rules?'Spielregeln':'Neue Runde'
  if(!rules&&game){$('count').value=game.points.length;$('count').onchange()}
  $('modal').showModal()
}
$('rules').onclick=()=>showMenu(true)
$('new').onclick=()=>showMenu(false)
$('close').onclick=()=>$('modal').close()
$('start').onclick=()=>{if(!busy){$('modal').close();reset()}}
window.addEventListener('resize',resize)
root.rotation.y=yaw
$('roll').disabled=$('start').disabled=true
$('hint').textContent='Eiche wächst …'
ready.then(()=>{
  $('start').disabled=false
  reset(true)
}).catch(error=>{
  $('hint').textContent='Physik konnte nicht geladen werden'
  console.error(error)
})
