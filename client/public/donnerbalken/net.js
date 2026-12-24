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
function toCourt(j,k){
 const from=rectOf('.pick9',j),to=rectOf('.chip',k),id=q[j]
 if(!from||!to||id==null||!faces.every(x=>x.complete&&x.naturalWidth)||matchMedia('(prefers-reduced-motion:reduce)').matches)return
 const g=bid({h:[room()]},0,j),el=document.createElement('canvas')
 el.width=510;el.height=780;el.getContext('2d').drawImage(paint(id,g.v,id===3?'1–3':g.t),0,0)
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
   else toCourt(e.j,localSeat(e.seat))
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
 if(fresh&&v.round===1)herald16()
 else if(rang&&!hold21){herald16();bell()}
 else if(!rang&&turned&&myTurn()){flash('Du bist dran');tone(245)}
}

addEventListener('message',e=>{if(e.source===parent&&e.origin===location.origin&&e.data?.db==='state')receive(e.data)})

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
 const ready=()=>{if(faces.every(x=>x.complete&&x.naturalWidth)){if(!netView)lobbyTable();toRoom({db:'ready'})}}
 if(faces.every(x=>x.complete&&x.naturalWidth))ready()
 else faces.forEach(x=>x.complete||x.addEventListener('load',ready))
}

/** behind the lobby the table is laid as in a game: new card art, empty courts */
function lobbyTable(){
 const row=[0,1,2,16,4,8]
 const lay=()=>window.setBoard?.(Array.from({length:4},room),row,5,1)
 lay()
 window.boardCards?.(row.map(id=>paint(id,people[id][2],people[id][1])))
 // the deal leaves the row hidden until the board is laid once more, which in a game the next move does
 setTimeout(()=>netView||lay(),3000)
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
