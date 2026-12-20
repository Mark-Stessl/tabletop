import {damage} from './damage.js'
import {bindMusic,endMusic,resetMusic,duckMusic} from './music.js'
import {cue,enableSound,silence} from './audio.js'
import {commandRoom} from './room.js'
import './tailwind.css'
import * as T from 'three'
import {board,ocean} from './board.js'
import {group,slab,sphere,disc} from './model.js'
import {initial,shuffle,cells,shipAt,left,down,target,names,lengths,label,fits} from './game.js'

const $=id=>document.getElementById(id)
const paths={
  room:'M2 7h20v12H2ZM6 7l2-3h8l2 3M12 9a4 4 0 1 0 .01 0',
  anchor:'M12 8v13M6 11h12M2 14q0 6 10 8 10-2 10-8M2 14l3 2M22 14l-3 2M9 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  view:'M2 10 12 4 22 10 12 16Z M3 15l9 5 9-5',
  help:'M9 9a3 3 0 1 1 4 3q-1 .4-1 2M12 17v.2M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0',
  shuffle:'M3 6h3c5 0 6 12 12 12h3M18 15l3 3-3 3M3 18h3q2 0 4-3M14 9q2-3 4-3h3M18 3l3 3-3 3',
  go:'M4 12h16M14 6l6 6-6 6',
  sound:'M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8M19 5q7 7 0 14',
  music:'M9 17V5l12-3v14M9 9l12-3M9 17a3.5 2.7 0 1 1-7 0 3.5 2.7 0 1 1 7 0M21 15a3.5 2.7 0 1 1-7 0 3.5 2.7 0 1 1 7 0',
  muted:'M3 9h4l5-4v14l-5-4H3ZM16 9l6 6M22 9l-6 6',
  close:'M5 5l14 14M5 19 19 5',

}
const icon=(name,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`
const panel='rounded-2xl border border-cyan-100/25 bg-[#081f31]/95 shadow-[0_6px_18px_#0005,inset_0_1px_#ffffff1a]'
const btn='inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 cursor-pointer text-sm font-bold transition duration-150 hover:bg-cyan-100/15 active:scale-95 disabled:opacity-40 disabled:cursor-default focus-visible:outline-2 focus-visible:outline-amber-300 motion-reduce:transition-none'
const primary='bg-[#ffbc57] text-[#122538] hover:!bg-[#ffd085] shadow-[inset_0_-3px_#b76821] sm:px-5'
const control=(id,title,symbol,word='')=>`<button id="${id}" title="${title}" aria-label="${title}" class="${btn}">${icon(symbol)}${word}</button>`
$('game').innerHTML=`
<canvas id="board" aria-label="Spielbrett. Mit Pfeiltasten Feld auswählen, mit Eingabe bestätigen." tabindex="0" class="fixed inset-0 size-full touch-none focus:outline-none"></canvas>
<header class="pointer-events-none fixed inset-x-0 top-0 flex justify-between p-2 sm:p-5">
  <div class="flex h-12 items-center gap-2 text-[#ffe4a3] drop-shadow-lg sm:gap-3">
    ${icon('anchor',34)}
    <h1 class="max-[394px]:hidden text-sm leading-[.99] font-black uppercase tracking-wide text-white sm:text-lg">Schiffe<br><span class="text-[#ffbe60]">versenken</span></h1>
  </div>
  <div class="pointer-events-auto flex h-fit items-center p-0.5 ${panel}">
    ${control('room','Zentrale ansehen (Z)','room')}${control('view','Ansicht wechseln (V)','view')}${control('music','Musik einschalten','music')}${control('sound','Ton einschalten','muted')}${control('help','Spielregeln','help')}
  </div>
</header>
<section class="pointer-events-none fixed top-16 left-1/2 w-fit max-w-[98vw] -translate-x-1/2 rounded-xl bg-[#071b2a]/90 px-4 py-2 text-center shadow-lg sm:top-18 lg:top-4 [@media(max-height:520px)]:top-1">
  <div class="flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-[.18em] text-teal-300"><span class="size-1.5 rounded-full bg-teal-300"></span><span id="phase"></span></div>
  <div id="status" role="status" class="mt-0.5 text-sm font-bold sm:text-base"></div>
</section>
<aside class="fixed top-1/2 left-4 hidden w-48 -translate-y-1/2 overflow-hidden xl:block [@media(max-aspect-ratio:7/5)]:hidden [@media(max-height:650px)]:hidden ${panel}">
  <div class="flex items-center justify-between border-b border-teal-100/15 px-4 py-3"><strong class="text-xs tracking-widest uppercase text-teal-200">Deine Flotte</strong><span id="count" class="font-mono text-xs text-white"></span></div>
  <div id="roster" class="divide-y divide-teal-100/10"></div>
  <div id="report" class="border-t border-teal-100/15 bg-slate-950/25 p-4 text-xs leading-5 text-slate-300"></div>
</aside>
<footer class="fixed bottom-3 left-1/2 flex w-max max-w-[98vw] -translate-x-1/2 flex-col items-center gap-2 sm:bottom-5 [@media(max-height:520px)]:bottom-1">
  <div id="tip" class="rounded-full bg-[#051929]/90 px-3 py-1 text-center text-xs font-medium text-cyan-50 [@media(max-height:520px)]:hidden"></div>
  <div class="flex items-center gap-1 p-1.5 ${panel}">
    ${control('rotate','Schiff drehen (R)','reset','<span class="hidden sm:inline">Drehen</span>')}
    ${control('random','Flotte mischen','shuffle','<span class="hidden sm:inline">Mischen</span>')}
    <div id="score" class="hidden px-2 text-xs font-semibold tabular-nums sm:px-4 sm:text-sm"></div>
    <button id="action" class="${btn} ${primary}"></button>
  </div>
</footer>
<dialog id="book" class="m-auto w-96 max-w-[92vw] p-5 text-white backdrop:bg-[#03131d]/75 ${panel}">
  <div class="flex items-center justify-between"><h2 id="heading" class="text-xl font-black text-amber-300">Spielregeln</h2>${control('close','Schließen','close')}</div>
  <div id="instructions" class="space-y-3 py-3 text-sm leading-6 text-slate-200"></div>
  <button id="confirm" class="${btn} ${primary} mt-2 w-full">Verstanden</button>
</dialog>`
const scene=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,.1,150)
const perspective=new T.PerspectiveCamera(42,1,.1,155)
let camera=perspective
const canvas=$('board'),renderer=new T.WebGLRenderer({canvas,antialias:true})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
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
const {sea,enemy,fleet,hinge}=board(scene)
const aim=group(enemy),pick=group(sea),marker=group(sea)
const highlight=new T.MeshBasicMaterial({color:0xffc054})
for(const g of [aim,pick,marker])for(const s of [-1,1]){
  slab(g,highlight,s*.458,0,.053,.054,.959,.026,0)
  slab(g,highlight,0,s*.458,.053,.958,.054,.026,0)
}
const ray=new T.Raycaster(),pointer=new T.Vector2()
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const damageFx=damage(sea,fleet,reduced)
let mode=0,yaw=-.235,pitch=.692,dirty=true
const zoomCenter=new T.Vector2()
renderer.shadowMap.autoUpdate=false
function render(){dirty=true;renderer.shadowMap.needsUpdate=true}
function layout(){
  const w=innerWidth,h=innerHeight,ratio=w/h
  const top=h<=520?62:w>=1024?89:124,bottom=h<=520?64:109
  if(camera===perspective){
    const distance=mode===3?39:34.2
    const focus=new T.Vector3(0,mode===3?5:3.72,-.9)
    camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(distance).add(focus)
    camera.aspect=ratio
    camera.fov=Math.max(mode===3?53:42,2*Math.atan((mode===3?.74:.46)/ratio)*180/Math.PI)
    // Keep the eye inside the service pipes even at combined yaw and tilt.
    // Zoom changes the lens only, never the physical eye position.
    const radius=Math.hypot(camera.position.x,camera.position.y+6)
    if(radius>24){
      camera.position.x*=24/radius
      camera.position.y=(camera.position.y+6)*24/radius-6
    }
    camera.lookAt(focus)
    camera.setViewOffset(w,h,zoomCenter.x*w*.5*camera.zoom,-zoomCenter.y*h*.5*camera.zoom,w,h)
    camera.updateProjectionMatrix();camera.updateMatrixWorld();render()
    return
  }
  const focus=mode===1?new T.Vector3(0,0,.41):mode===2?new T.Vector3(0,6.53,-6.07):new T.Vector3(0,3.68,-2.44)
  camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(44).add(focus)
  camera.lookAt(focus)
  const span=mode?14.1:20.95
  const height=Math.max(span*h/Math.max(120,h-top-bottom), (mode?13.4:21.9)/ratio)
  const shift=(top-bottom)*height/(2*h)
  Object.assign(camera,{top:height/2+shift,bottom:-height/2+shift,left:-height*ratio/2,right:height*ratio/2})
  camera.left+=zoomCenter.x;camera.right+=zoomCenter.x
  camera.top+=zoomCenter.y;camera.bottom+=zoomCenter.y
  camera.updateProjectionMatrix();camera.updateMatrixWorld();render()
}
function resize(){
  camera.zoom=1;zoomCenter.set(0,0)
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(innerWidth,innerHeight,false);layout()
}
function view(m){
  const showRoom=m===0||m===3
  camera=showRoom?perspective:flat
  cabin.room.visible=showRoom
  table.scale.set(showRoom?23.91/185:1,showRoom?15.96/185:1,1)
  table.children[0].material.map.repeat.setScalar(showRoom?.44:3)
  table.children[0].material.map.offset.setScalar(showRoom?.28:0)
  $('room').setAttribute('aria-pressed',String(m===3))
  $('room').title=m===3?'Zurück zum Brett (Z)':'Zentrale ansehen (Z)'
  $('room').setAttribute('aria-label',$('room').title)
  document.querySelector('aside').classList.toggle('hidden!',m===3)
  camera.zoom=1;zoomCenter.set(0,0)
  mode=m
  sea.visible=m!==2
  enemy.visible=m!==1
  hinge.visible=showRoom
  table.rotation.x=m===2?0:-Math.PI/2
  table.position.set(0,m===2?6.5:showRoom?-.862:-.935,m===2?-7.7:0)
  yaw=m===0?-.106:0
  pitch=[.358,1.57,.001,.205][m]
  cell=-1;aim.visible=false;marker.visible=false
  $('view').title=['Übersicht','Flotte','Zielradar','Zentrale'][m]+' · Ansicht wechseln (V)'
  layout()
}
window.addEventListener('resize',resize);resize()
let own,foe,mine,theirs,phase,selection,cell,message,reply,sound=false,drag,confirmReset
const pins=[],effects=[]
function arrange(){
  own.forEach(([x,y,v],i)=>{
    const l=(lengths[i]-1)/2
    fleet[i].position.set(x-4.5+(1-v)*l,4.5-y-v*l,.019)
    fleet[i].rotation.z=v?0:-Math.PI/2
  })
  render()
}
function roster(){
  $('count').textContent=left(own,theirs)+' / 5'
  $('roster').innerHTML=names.map((name,i)=>{
    const row=cells(own[i],i)
    const bars=row.map(n=>'<span class="h-1.5 w-4 rounded-sm '+(theirs.has(n)?'bg-orange-500':'bg-teal-300')+'"></span>').join('')
    return '<button data-ship="'+i+'" class="flex w-full items-center justify-between px-4 py-3 text-left text-sm enabled:cursor-pointer enabled:hover:bg-white/10 '+(i===selection?'bg-teal-300/15 text-amber-300':'')+'" '+(phase==='setup'?'':'disabled')+'><span>'+name+'<span class="mt-1.5 flex gap-1">'+bars+'</span></span><span class="font-mono text-xs text-slate-400">'+(down(own,theirs,i)?'×':label(row[0]))+'</span></button>'
  }).join('')
  $('report').textContent=phase==='setup'?'Wähle ein Schiff hier oder direkt auf dem Brett.':'Dein letzter Schuss · '+lastShot
}
$('roster').onclick=e=>{
  const button=e.target.closest('button')
  if(button&&phase==='setup'){
    const i=Number(button.dataset.ship)
    selection=i===selection?-1:i
    if(mode===2)view(1)
    message='';hud()
  }
}
let lastShot='–'
function hud(){
  roster()
  const setup=phase==='setup',finished=phase==='end'
  $('phase').textContent=setup?'Aufstellung':finished?'Spielende':phase==='bot'?'Gegner am Zug':'Du bist dran'
  $('status').textContent=message||(setup?'Platziere deine Flotte':'Wähle ein Ziel')
  $('tip').textContent=setup&&mode===2?'Über die Ansicht oben rechts zurück zum Brett':phase==='aim'&&mode===1?'Über die Ansicht oben rechts zurück zum Brett':setup?(selection<0?'Schiff wählen und ziehen oder neu platzieren':names[selection]+' · Startfeld wählen oder drehen'):finished?'Alle fünf Schiffe versenkt':phase==='bot'?'Gegenangriff …':'Zielfeld wählen · Rot trifft, Weiß verfehlt'
  for(const id of ['rotate','random'])$(id).classList.toggle('hidden!',!setup)
  $('rotate').disabled=selection<0
  $('score').classList.toggle('hidden',setup)
  $('score').textContent='Du '+left(own,theirs)+'   /   CPU '+left(foe,mine)
  $('action').innerHTML=setup?'Gefecht starten '+icon('go'):finished?'Noch mal '+icon('reset'):'Neustart'
  pick.visible=setup&&selection>=0
  marker.visible=setup&&cell>=0
  aim.visible=phase==='aim'&&cell>=0&&!mine.has(cell)
  if(pick.visible){
    pick.position.copy(fleet[selection].position)
    pick.scale.set(own[selection][2]?1:lengths[selection],own[selection][2]?lengths[selection]:1,1)
  }
  render()
}
function reset(){
  silence()
  resetMusic()
  clearTimeout(reply)
  damageFx.reset()
  for(const p of pins){p.removeFromParent();p.traverse(o=>o.geometry?.dispose())}
  effects.length=0;pins.length=0
  own=initial();foe=shuffle();mine=new Set();theirs=new Set()
  lastShot='–';phase='setup';cell=selection=-1;message='';drag=null
  view(innerWidth<680?1:0);arrange();hud()
}
function place(i,pos){
  if(!fits(own,i,pos)){message='Hier passt das Schiff nicht hin';hud();return}
  own[i]=pos;selection=i;message='';arrange();hud()
}
function rotate(){
  if(phase!=='setup'||selection<0)return
  const [x,y,v]=own[selection],l=lengths[selection]
  place(selection,[Math.min(x,v?10-l:9),Math.min(y,v?9:10-l),1-v])
}
function shot(n,cpu){
  const boats=cpu?own:foe,shots=cpu?theirs:mine,idx=shipAt(boats,n),hit=idx>=0
  shots.add(n)
  const peg=group(cpu?sea:enemy,n%10-4.5,4.5-Math.floor(n/10),0)
  pins.push(peg)
  const z=.255,color=hit?0xff5426:0xfffcdd
  disc(peg,color,0,0,z/2,.083,z)
  sphere(peg,color,0,0,z,.188)
  const sunk=hit&&down(boats,shots,idx)
  if(cpu&&hit)damageFx.hit(idx,n,peg,sunk)
  message=(cpu?'CPU · ':'')+label(n)+' · '+(sunk?names[idx]+' versenkt':hit?'Treffer':'Wasser')
  if(!cpu)lastShot=message
  if(!reduced.matches&&!(cpu&&hit))effects.push({peg,start:performance.now()})
  if(sound)duckMusic()
  cue(sunk?'sink':hit?'hit':'miss')
  if(left(boats,shots)===0){phase='end';endMusic();if(!cpu)cue('win',3.85);message=cpu?'Die CPU gewinnt':'Du hast gewonnen!';view(cpu?1:0)}
  else if(cpu){
    const radar=mode===2
    if(hit&&(radar||mode===3||camera.zoom!==1))view(1)
    function resume(){
      phase='aim';cue('turn')
      if(mode===1)view(2)
      hud()
    }
    if(hit)reply=setTimeout(resume,reduced.matches?750:sunk?1760:970)
    else resume()
  }
  else{
    phase='bot'
    reply=setTimeout(()=>shot(target(own,theirs),true),sunk?3400:hit?1550:1040)
  }
  hud()
}
function choose(n){
  if(n<0)return
  if(phase==='aim'){
    if(mine.has(n)){message=label(n)+' wurde schon beschossen';hud();return}
    cell=-1;shot(n,false)
  }else if(phase==='setup'){
    const i=shipAt(own,n)
    if(i===selection&&i>=0)selection=-1
    else if(i>=0)selection=i
    else if(selection>=0){place(selection,[n%10,Math.floor(n/10),own[selection][2]]);return}
    message='';hud()
  }
}
function at(e,planeOnly=false){
  pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)
  ray.setFromCamera(pointer,camera)
  const setup=phase==='setup'
  if(setup&&mode===2||!setup&&mode===1)return -1
  if(setup){
    const hits=ray.intersectObjects(fleet,true)
    if(hits.length&&!planeOnly&&!drag?.moving){
      let part=hits[0].object
      while(part.parent!==sea)part=part.parent
      const i=fleet.indexOf(part)
      if(i>=0)return cells(own[i],i)[0]
    }
  }
  const local=ray.ray.clone().applyMatrix4((setup?sea:enemy).matrixWorld.clone().invert())
  const p=local.intersectPlane(new T.Plane(new T.Vector3(0,0,1),0),new T.Vector3())
  if(!p||Math.abs(p.x)>=5||Math.abs(p.y)>=5)return -1
  return Math.floor(p.x+5)+10*Math.floor(5-p.y)
}
function cursor(n){
  marker.visible=phase==='setup'&&n>=0
  if(marker.visible)marker.position.set(n%10-4.5,4.5-Math.floor(n/10),0)
  cell=n;aim.visible=n>=0&&phase==='aim'&&!mine.has(n)
  if(aim.visible)aim.position.set(n%10-4.5,4.5-Math.floor(n/10),0)
  canvas.style.cursor=n<0?'grab':phase==='setup'||aim.visible?'pointer':'default'
  render()
}
canvas.addEventListener('wheel',e=>{
  if(e.ctrlKey||drag)return
  e.preventDefault()
  const old=camera.zoom, next=T.MathUtils.clamp(old*Math.exp(-e.deltaY*.0012),1,2.7)
  const half=camera===perspective?new T.Vector2(1,1):new T.Vector2(camera.right-camera.left,camera.top-camera.bottom).multiplyScalar(.5)
  const anchor=new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)
  zoomCenter.addScaledVector(anchor.multiply(half),1/old-1/next)
  const limit=half.multiplyScalar(1-1/next)
  zoomCenter.clamp(limit.clone().negate(),limit)
  camera.zoom=next
  layout()
  cursor(at(e))
},{passive:false})
canvas.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return
  if(phase==='bot')return
  const n=at(e)
  drag={x:e.clientX,y:e.clientY,yaw,pitch,n,i:n>=0&&phase==='setup'?shipAt(own,n):-1}
  const hit=at(e,true)
  drag.offset=drag.i>=0?Math.max(0,cells(own[drag.i],drag.i).indexOf(hit)):0
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
  if(!e.isPrimary)return
  if(!drag){cursor(at(e));return}
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(Math.hypot(dx,dy)<5&&!drag.moving)return
  drag.moving=true
  if(drag.i>=0&&phase==='setup'){
    cursor(-1)
    const changed=selection!==drag.i
    selection=drag.i
    const n=at(e),v=own[selection][2]
    if(n>=0){
      const pos=[n%10-drag.offset*(1-v),Math.floor(n/10)-drag.offset*v,v]
      if(fits(own,selection,pos)&&cells(own[selection],selection)[0]!==cells(pos,selection)[0]){
        own[selection]=pos;message='';arrange();hud();return
      }
    }
    if(changed)hud()
  }else if(camera===perspective){
    yaw=T.MathUtils.clamp(drag.yaw-dx*.004,-.455,.455)
    pitch=T.MathUtils.clamp(drag.pitch+dy*.003,.12,mode===3?.26:.395)
    layout()
  }
}
canvas.onpointerup=e=>{if(!e.isPrimary)return;finishDrag()}
function finishDrag(){
  if(drag&&!drag.moving)choose(drag.n)
  drag=null
}
canvas.onpointercancel=()=>{drag=null}
canvas.onpointerleave=()=>{if(!drag)cursor(-1)}
$('rotate').onclick=rotate
$('random').onclick=()=>{own=shuffle();selection=-1;message='';arrange();hud()}
$('room').onclick=()=>{view(mode===3?0:3);hud()}
$('view').onclick=()=>{view(mode===0?(phase==='setup'?1:2):mode===(phase==='setup'?1:2)?(phase==='setup'?2:1):0);hud()}
$('sound').onclick=()=>{
  sound=!sound
  $('sound').innerHTML=icon(sound?'sound':'muted')
  $('sound').title=sound?'Ton ausschalten':'Ton einschalten'
  $('sound').setAttribute('aria-label',$('sound').title);enableSound(sound)
}
function modal(restart){
  confirmReset=restart
  $('heading').textContent=restart?'Gefecht beenden?':'Schiffe versenken'
  $('instructions').innerHTML=restart?'Der aktuelle Spielstand geht verloren.':`<p><b>Aufstellen.</b> Wähle ein Schiff und dann sein Startfeld. Schiffe dürfen sich berühren. Mit R drehst du das ausgewählte Schiff.</p>
  <p><b>Feuern.</b> Du und die CPU schießen abwechselnd. Wähle ein Feld im senkrechten Raster. Rot bedeutet Treffer, Weiß bedeutet Wasser.</p>
  <p><b>Ziel.</b> Versenke alle fünf Schiffe, bevor die CPU deine Flotte zerstört.</p>
  <p class="text-teal-200">Z zeigt die Zentrale. V wechselt die Ansicht und setzt den Zoom zurück. Mit dem Mausrad zoomst du. Ziehe neben den Schiffen, um die Kamera zu drehen. Pfeiltasten und Eingabe wählen ein Feld.</p>`
  $('confirm').textContent=restart?'Neu starten':'Verstanden'
  $('book').showModal()
}
$('confirm').onclick=()=>{$('book').close();if(confirmReset)reset()}
$('close').onclick=()=>$('book').close()
$('help').onclick=()=>modal(false)
$('action').onclick=()=>{
  if(phase==='end'){reset();return}
  if(phase!=='setup'){modal(true);return}
  phase='aim';message='';selection=cell=-1;view(innerWidth<680||mode?2:0);cue('turn');hud()
}
window.addEventListener('keydown',e=>{
  if($('book').open||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.key==='Escape'&&phase==='setup'){selection=-1;message='';hud()}
  if(e.key.toLowerCase()==='z')$('room').click()
  if(e.key.toLowerCase()==='v')$('view').click()
  if(e.key.toLowerCase()==='r')rotate()
  if((phase==='aim'||phase==='setup')&&e.key.startsWith('Arrow')){
    e.preventDefault();canvas.focus()
    if(phase==='aim'&&mode===1)view(2)
    if(phase==='setup'&&mode===2)view(1)
    const n=Math.max(0,cell)
    const x=T.MathUtils.clamp(n%10+(e.key==='ArrowRight')-(e.key==='ArrowLeft'),0,9)
    const y=T.MathUtils.clamp(Math.floor(n/10)+(e.key==='ArrowDown')-(e.key==='ArrowUp'),0,9)
    cursor(x+10*y)
    message='Feld '+label(cell);hud()
  }
  if(e.key==='Enter'&&document.activeElement===canvas)choose(cell)
})
let lastDamage=-100,lastScan=-100
function frame(now){
  if(cabin.room.visible&&!reduced.matches&&now-lastScan>65){
    cabin.update(now);lastScan=now;dirty=true
  }
  if(sea.visible&&damageFx.active&&!reduced.matches&&now-lastDamage>=(damageFx.bursting?15:33)){
    if(damageFx.update(now))renderer.shadowMap.needsUpdate=true
    lastDamage=now;dirty=true
  }
  for(const fx of effects){
    const t=Math.min(1,(now-fx.start)/340)
    fx.peg.position.z=1.1*(1-t)**3+.11*Math.abs(Math.sin(t*7))*(1-t)
    render()
  }
  while(effects.length&&now-effects[0].start>=340)effects.shift()
  if(dirty){renderer.render(scene,camera);dirty=false}
  requestAnimationFrame(frame)
}
bindMusic($('music'))
reset();requestAnimationFrame(frame)
