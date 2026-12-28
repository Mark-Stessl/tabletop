// Donnerbalken online: the page around this frame holds the room, the rules run on the host
// (packages/shared/src/donnerbalken). This file turns what arrives into the globals game.js draws.
// In:  {db:'state', game: View, seats, hostId, playerId}
// Out: {db:'ready'} · {db:'action', action} · {db:'again'} · {db:'leave'}

const COURTS=['#b3202f','#2861a8','#2f8a5a','#a0741c']
let netView=null,netTable=null,netSent=0

const toRoom=m=>parent.postMessage(m,location.origin)
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
/** my own court is drawn first; everybody else follows in turn order */
const localSeat=seat=>(seat-Math.max(netView.me,0)+netView.players.length)%netView.players.length
const myTurn=()=>!!netView&&netView.phase==='play'&&netView.me===netView.current
const turnSeat=()=>netView?localSeat(netView.current):0
const lastOfRound=()=>{const n=netView.players.length;return (netView.current-netView.first+n)%n===n-1}
const turnTip=()=>myTurn()?'Wähle den ersten Gast oder verwalte deine Häuser.':all[turnSeat()].name+' ist am Zug.'
const isHost=()=>!!netTable&&netTable.playerId===netTable.hostId

/** one move at a time: the next one waits for the table to answer */
function send(action){
 if(!netView||netSent)return
 netSent=setTimeout(()=>netSent=0,4000)
 toRoom({db:'action',action:{...action,seq:netView.seq}})
}
function answered(){clearTimeout(netSent);netSent=0}
function again(){leave14();toRoom({db:'again'})}

function courts(v,seats){
 const n=v.players.length,base=Math.max(v.me,0)
 const list=v.players.map((p,i)=>{
  const s=seats.find(x=>x.id===p.id),mine=i===v.me
  return {id:p.id,seat:i,name:mine?'Du':esc(p.name),label:mine?'Du':p.name,color:p.color,crest:Math.max(0,COURTS.indexOf(p.color)),away:!!s&&!s.isBot&&!s.connected,cash:p.cash,
   h:p.h.map(h=>({g:h.g?{...h.g}:null,d:h.d,u:h.u,t:h.g?h.g.t:0,block:h.block,protected15:h.protected15}))}
 })
 return list.map((_,k)=>list[(base+k)%n])
}

const rectOf=(selector,i)=>document.querySelectorAll(selector)[i]?.getBoundingClientRect()

/** a rival lets a guest in: the card walks from the row to their court */
const rivalHut=(k,i)=>rectOf('.rivals .rival:nth-child('+k+') .rart',i)
function toCourt(id,k,house){
 // their gate is not on my table: the guest comes from the middle
 const from=rectOf('.bar',0),to=rivalHut(k,house)||rectOf('.chip',k)
 if(!from||!to||id==null||!faces.every(x=>x.complete&&x.naturalWidth)||matchMedia('(prefers-reduced-motion:reduce)').matches)return
 // the card in their hut shows once the walking one has arrived
 window.landing24=k+':'+house;setTimeout(()=>window.landing24=null,900)
 const el=document.createElement('canvas')
 el.width=510;el.height=780;el.getContext('2d').drawImage(paint(id,people[id][2],id===3?'1–3':people[id][1]),0,0)
 const w=Math.min(from.width,110),h=w*780/510
 el.style.cssText='position:fixed;left:0;top:0;z-index:30;pointer-events:none;border-radius:6px;box-shadow:0 10px 22px #0009;width:'+w+'px;height:'+h+'px'
 document.body.append(el)
 const at=(r,s,turn)=>'translate('+(r.left+r.width/2-w/2)+'px,'+(r.top+r.height/2-h/2)+'px) rotate('+turn+'deg) scale('+s+')'
 el.animate([{transform:at(from,1,0),opacity:1},{transform:at(from,1.12,-3),opacity:1,offset:.25},{transform:at(to,.3,6),opacity:.2}],{duration:820,easing:'cubic-bezier(.45,0,.2,1)',fill:'forwards'}).onfinish=()=>el.remove()
 fx('paper',.4)
}

/** turns the events of the last move into what the table animates; runs before the new state is in */
function stage(v){
 if(activeShow)activeShow()
 for(const e of v.events){
  const mine=e.seat===v.me
  if(e.type==='admit'){
   if(mine){window.carry9(e.j,e.house);moves7.push({kind:'enter'});if(!e.card)fx('in',.56)}
   else toCourt(e.guest,localSeat(e.seat),e.house)
  }else if(e.type==='card'){
   const k=localSeat(e.seat),from=(mine&&rectOf('.trick',hand.indexOf(e.card)))||rectOf('.chip',k)
   // a card against me is announced louder and stays up longer
   const hurt=!mine&&e.target===v.me?(e.card===1?'Haus '+['I','II','III','IV'][e.house]+' bleibt bis nach deinem nächsten Zug zu':'Du verlierst '+e.gold+' Gold'):''
   if(from)moves7.push({k:1,n:e.card,from,by:mine?'':all[k].name,hurt})
  }else if(e.type==='pay'&&mine){checkout();moves7.push({k:0,i:e.house,g:e.guest})}
  else if(e.type==='draw'&&mine)moves7.push({kind:'draw',n:e.card})
  else if(e.type==='mix')moves7.push({kind:'mix',k:e.deck})
 }
}

function receive(m){
 const v=m.game
 if(!v)return
 const before=netView
 netTable=m
 // the same move again: somebody left or came back
 if(before&&v.seq===before.seq&&v.phase===before.phase){
  const list=courts(netView,m.seats)
  if(list.some((p,i)=>p.away!==all[i].away||p.name!==all[i].name)){list.forEach((p,i)=>{all[i].away=p.away;all[i].name=p.name;all[i].label=p.label});render()}
  return
 }
 answered()
 const fresh=!before||v.seq<before.seq,step=!fresh&&v.seq===before.seq+1
 if(fresh){
  if(celebrate14)leave14()
  timeouts.forEach(clearTimeout);timeouts=[];moves7=[];shown16.length=0;seenRound19=0;hold21=null;finishAfter=false
  if($('modal').open){$('modal').className='';$('modal').close()}
 }
 if(step)stage(v)
 const oldRow=q?q.slice():null,turned=!before||before.current!==v.current
 if(turned){ghostGone22();sent22='null';queue22=[]}
 netView=v
 all=courts(v,m.seats);me=all[0];round=v.round;q=v.q.slice();hand=v.hand.slice()
 ap=myTurn()?v.ap:0;played=myTurn()&&v.played;finished=v.phase==='gameOver'
 pack=Array(v.stock[1]);guestStock=Array(v.stock[0]);guestUsed=v.guestUsed.slice();cardUsed=v.cardUsed.slice();cycles=v.cycles.slice()
 log=v.log.slice(0,-1).reverse().map(r=>({round:r.round,entries:r.entries.map(esc)}));turnLog=v.log[v.log.length-1].entries.map(esc)
 mode=selected=null
 const locked=me.h.filter(s=>!s.g&&s.d===2).length
 tip=myTurn()&&turned&&locked?'Gesperrt: '+locked+' von 4 Häusern. Knecht: 2 Gold + 1 Aktion. Selbst putzen: 2 Aktionen.':turnTip()
 const rang=!fresh&&v.round!==before.round,show=moves7.some(e=>e.k===0||e.k===1)
 // after a bell the new guests are dealt once the departures have been watched
 if(rang&&show&&!finished)hold21=oldRow
 render()
 if(finished){
  if(before&&before.phase!=='gameOver'){bell();if(activeShow)finishAfter=true;else result()}
  else if(!before)result()
  return
 }
 if(fresh&&v.round===1){
  // a new evening opens with the throw for who begins
  if(v.events.some(e=>e.type==='dice')){
   dice23(v.players.map((p,i)=>({name:i===v.me?'Du':esc(p.name),raw:p.name,color:p.color,v:v.dice[i],me:i===v.me,skin:m.dice?.[p.id]})),v.current)
   timeouts.push(setTimeout(herald16,3100))
  }else herald16()
 }
 else if(rang&&!hold21){herald16();bell()}
 else if(!rang&&turned&&myTurn()){yourTurn23();tone(245)}
 else if(step&&myTurn()&&before.ap>0&&!v.ap)timeouts.push(setTimeout(()=>myTurn()&&!netView.ap&&turn23('Keine Aktionen mehr',lastOfRound()?'Läute die Glocke':'Beende deinen Zug','spent'),900))
}
addEventListener('message',e=>{if(e.source===parent&&e.origin===location.origin&&e.data?.db==='coins'){window.earned23=e.data.coins;coins23()}})

addEventListener('message',e=>{if(e.source===parent&&e.origin===location.origin&&e.data?.db==='state')receive(e.data)})

/* ---------- the ghost hand: what the player on turn points at ---------- */
const pointing22=()=>netView&&!finished&&!activeShow&&myTurn()
/** the table's targets; hand cards stay nameless */
function of22(el){
 const hit=el?.closest?.('.pick9,.trick,.ringer16,.yard .hut')
 if(!hit)return null
 const nth=s=>[...document.querySelectorAll(s)].indexOf(hit)
 if(hit.matches('.pick9'))return{k:'guest',i:nth('.pick9')}
 if(hit.matches('.hut'))return{k:'house',i:nth('.yard .hut')}
 return{k:hit.matches('.trick')?'card':'bell',i:0}
}
function aim22(x,y){
 const el=document.elementFromPoint(x,y),on=of22(el)
 if(on||el?.closest('#modal,#bar18,.court18,.rivals,.turn18,.bar'))return on
 // the huts stand in the 3D tavern
 for(let i=0;i<4;i++){const[hx,hy,w]=window.locate8('house',i);if(Math.abs(x-hx)<w*1.15&&y>hy-w*1.9&&y<hy+w*1.25)return{k:'house',i}}
 return null
}
let sent22='null',queue22=[],pump22=0
function point22(on,click){
 const key=JSON.stringify(on)
 if(!click&&key===sent22)return
 sent22=key
 if(queue22.length&&!queue22[queue22.length-1].click)queue22.pop()
 queue22.push({db:'point',on,click:!!click})
 if(!pump22)drain22()
}
// a few messages a second are plenty
function drain22(){
 const m=queue22.shift()
 pump22=m?setTimeout(drain22,140):0
 if(m)toRoom(m)
}
addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&pointing22())point22(aim22(e.clientX,e.clientY))})
document.addEventListener('pointerout',e=>{if(!e.relatedTarget&&pointing22())point22(null)})
document.addEventListener('click',e=>{const on=pointing22()&&of22(e.target);if(on)point22(on,true)},true)

let rest22=0
const ghost22=id=>$(id)||document.body.appendChild(Object.assign(document.createElement('div'),{id}))
function ghostGone22(){
 clearTimeout(rest22)
 for(const id of ['ghost22','mark22','musing22'])$(id)?.classList.remove('on')
}
function ghostShow22(m){
 const k=all?all.findIndex(p=>p.id===m.from):-1
 if(k<1||k!==turnSeat()||finished)return
 clearTimeout(rest22)
 if(!m.on){rest22=setTimeout(ghostGone22,700);return}
 const {k:kind,i}=m.on,chip=document.querySelectorAll('.chip')[k],roman=['I','II','III','IV'][i]
 let box,say,mark=true
 const head=rectOf('.rivals .rhead',k-1)||chip?.getBoundingClientRect()
 const theirs=netView.rows[netView.current][i]
 if(kind==='guest'&&theirs!=null){box=head;say=(m.click?'nimmt ':'überlegt: ')+people[theirs][0];mark=false}
 else if(kind==='house'&&roman){
  // their house, not mine: the hand goes to their court on the right
  box=rivalHut(k,i)||head;say=(m.click?'wählt':'schaut auf')+' Haus '+roman
 }else if(kind==='bell'){box=rectOf('.ringer16',0);say=m.click?'läutet die Glocke':'greift zur Glocke'}
 else if(kind==='card'){box=head;say=m.click?'spielt eine Karte aus':'schaut auf die Karten';mark=false}
 if(!box)return
 const hand=ghost22('ghost22'),ring=ghost22('mark22'),note=ghost22('musing22'),p=all[k]
 if(!hand.firstChild)hand.innerHTML='<i></i><svg viewBox="0 0 24 24"><path d="M8.6 2.6c1 0 1.7.8 1.7 1.8v6l1-.2c.3-1.2 2.2-1.3 2.7-.1.6-.9 2.3-.7 2.5.5.9-.7 2.4-.2 2.4 1.200v3.400c0 3.600-2.400 6.300-6 6.300-2.400 0-3.900-.9-5.200-2.900L4.400 14c-.6-1 .1-2.100 1.200-2 .6.1 1 .5 1.3 1V4.400c0-1 .7-1.8 1.700-1.8z" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg><b></b>'
 for(const el of [hand,ring,note])el.style.setProperty('--c',p.color)
 hand.querySelector('b').textContent=p.label
 note.textContent=p.label+' '+say
 const bar=document.querySelector('.bar')?.getBoundingClientRect()
 note.style.top=(bar?bar.bottom+8:90)+'px'
 hand.style.transform='translate('+(box.left+box.width*.6)+'px,'+(box.top+box.height*(kind==='house'?.5:.6))+'px)'
 Object.assign(ring.style,{left:box.left-4+'px',top:box.top-4+'px',width:box.width+8+'px',height:box.height+8+'px'})
 hand.classList.add('on');note.classList.add('on');ring.classList.toggle('on',mark)
 if(m.click&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
  hand.querySelector('svg').animate([{scale:1},{scale:.78},{scale:1}],{duration:300,easing:'ease-out'})
  hand.querySelector('i').animate([{scale:.2,opacity:.9},{scale:1.6,opacity:0}],{duration:520,easing:'ease-out'})
 }
 rest22=setTimeout(ghostGone22,8000)
}
addEventListener('message',e=>{if(e.source===parent&&e.origin===location.origin&&e.data?.db==='point')ghostShow22(e.data)})

/* everybody's profile picture, for the podium */
const portraits=new Map()
addEventListener('message',e=>{
 if(e.source!==parent||e.origin!==location.origin||e.data?.db!=='portraits')return
 for(const [id,url] of Object.entries(e.data.pictures)){const im=new Image();im.src=url;portraits.set(id,im)}
})
/** on a card-sized sheet where the podium's medallion looks */
window.portrait14=id=>{
 const im=portraits.get(id)
 if(!im?.complete||!im.naturalWidth)return null
 const c=document.createElement('canvas');c.width=510;c.height=780
 c.getContext('2d').drawImage(im,73,98,364,364)
 return c
}

// the table asks for its first state once the card art is there
{
 // the rulebook alone needs no table
 const alone=document.documentElement.classList.contains('nur-buch'),inIt=()=>toRoom({db:'bookReady'})
 if(alone){if(faces.every(x=>x.complete&&x.naturalWidth))inIt();else faces.forEach(x=>x.addEventListener('load',()=>faces.every(y=>y.complete&&y.naturalWidth)&&inIt()))}
 const ready=()=>{if(!alone&&faces.every(x=>x.complete&&x.naturalWidth)){if(!netView)lobbyTable();toRoom({db:'ready'})}}
 if(faces.every(x=>x.complete&&x.naturalWidth))ready()
 else faces.forEach(x=>x.complete||x.addEventListener('load',ready))
}

/** behind the lobby the table is laid as in a game: new card art, empty courts */
function lobbyTable(){
 const row=[0,1,2,16,4,8]
 // no deal behind the lobby: the row lies there from the first picture
 window.noDeal22=true
 window.setBoard?.(Array.from({length:4},room),row,5,1)
 window.noDeal22=false
 window.boardCards?.(row.map(id=>paint(id,people[id][2],people[id][1])))
 window.sync7?.([null,null,null,null],[36,20],[null,null],[0,0],[false,false],[reverse11(0),reverse11(1)])
}

// in the lobby the tavern is only the backdrop; its rule book opens when the lobby asks for it
turnLog=[];log=[]
document.body.classList.add('waiting')
addEventListener('message',e=>{
 if(e.source!==parent||e.origin!==location.origin)return
 if(e.data?.db==='state')document.body.classList.remove('waiting')
 if(e.data?.db==='rules'){rules();$('modal').addEventListener('close',()=>toRoom({db:'rulesClosed'}),{once:true})}
})
