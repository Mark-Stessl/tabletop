import React,{useState,useRef,useMemo} from 'react'
import {createRoot} from 'react-dom/client'
import {Canvas,useFrame,useThree} from '@react-three/fiber'
import {Tavern} from '../src/scene/pecunia/Tavern'
import * as T from 'three'
import './theme.css'

// role, dish, cost, payment, reputation, hue, emblem
const guests=[
 ['Gladiator','Brot & Oliven',1,4,2,'#9e3725','helm'],
 ['Senator','Wein & Käse',4,3,5,'#543451','laurel'],
 ['Händlerin','Feigen & Brot',0,4,1,'#156058','jug'],
 ['Musiker','Wein & Feigen',2,3,3,'#275570','lyre'],
 ['Centurio','Oliven & Käse',2,5,2,'#9e3725','helm'],
 ['Kaiserin','Festmahl',7,2,8,'#543451','laurel'],
 ['Winzerin','Käse & Brot',1,3,2,'#156058','jug'],
 ['Dichter','Feigen & Käse',3,2,4,'#275570','lyre']
]
const nights=[[0,1,2],[3,5,4],[1,6,7],[5,4,0],[7,5,1]]
const specials=[
 ['Hausrezept','+2 Ruf für den nächsten Gast.'],
 ['Markttag','+4 Münzen für deine Kasse.'],
 ['Stammrunde','Ein zusätzlicher Service an diesem Abend.'],
 ['Abwerbung','Die stärkste Konkurrenz verliert 2 Ruf.']
]
const rivals=['Aurelia','Cassius']
const initial=()=>({night:0,cash:5,rep:0,bots:[0,0],served:[],moves:2,upgrade:false,recipe:false,hand:[0,1],played:false,log:'Wähle einen Gast, um sein Gericht zu servieren.'})
function action(g,type,i){
 const s={...g}
 if(type==='serve'&&g.moves>0&&!g.served.includes(i)){
  const [name,,cost,pay,rep]=guests[nights[g.night][i]]
  if(cost>g.cash)return g
  const gain=rep+Number(g.upgrade)+(g.recipe?2:0)
  s.cash+=pay-cost;s.rep+=gain;s.moves--;s.recipe=false;s.served=[...g.served,i]
  s.log=name+' bedient. +'+gain+' Ruf und '+pay+' Münzen erhalten.'
 }else if(type==='special'&&!g.played&&g.hand.includes(i)&&(g.moves||i===2)){
  s.played=true;s.hand=g.hand.filter(k=>k!==i);s.log=specials[i][0]+' gespielt. '+specials[i][1]
  if(i===0)s.recipe=true
  if(i===1)s.cash+=4
  if(i===2)s.moves++
  if(i===3){let j=g.bots[0]>=g.bots[1]?0:1;s.bots=[...g.bots];s.bots[j]=Math.max(0,s.bots[j]-2)}
 }else if(type==='buy'&&!g.upgrade&&g.cash>=6&&g.moves){
  s.upgrade=true;s.cash-=6;s.log='Steinofen gebaut. Ab jetzt +1 Ruf pro Gericht.'
 }else if(type==='end'){
  s.bots=g.bots.map((v,k)=>v+[[7,8,9,10,11],[6,10,8,11,9]][k][g.night])
  s.night++;s.served=[];s.played=false;s.recipe=false;s.moves=2
  if(s.night<5){
   const next=[0,2,3,0,1][s.night]
   s.hand=[...new Set([next,...g.hand,(next+1)%4])].slice(0,2)
   s.log='Neue Gäste sind da. Du hast zwei freie Serviceaktionen.'
  }
 }else return g
 return s
}
function Emblem({kind}){
 return <svg viewBox="0 0 100 100" aria-hidden="true" fill="#ffda91" stroke="#ffda91" strokeWidth="2">
 <circle cx="50" cy="50" r="47" fill="none" strokeDasharray="1 4"/>
 {kind==='helm'?<><path d="M20 45Q18 20 47 15Q77 12 86 43L77 46Q64 18 31 37L26 48Z"/><path d="M29 61Q25 32 52 33Q75 34 71 60L59 61V84L45 75V54L35 55L36 68H31Z"/><path d="M64 66L73 65L74 77Z"/></>:kind==='jug'?<><path d="M39 19H61L56 30Q56 37 66 40Q79 55 54 74L59 80H41L46 74Q21 55 34 40Q44 37 44 30Z"/><path d="M41 32Q8 23 34 55M59 32Q92 23 66 55" strokeWidth="5" fill="none"/></>:kind==='lyre'?<g fill="none" strokeWidth="5"><path d="M34 22Q14 71 50 71T66 22M30 33H70M38 78H62"/>{[40,50,60].map(x=><path key={x} strokeWidth="2" d={'M'+x+' 33V66'}/>)}</g>:<>{[-1,1].map(s=><g key={s} transform={'translate(50 50) scale('+s+' 1)'}>{[0,1,2,3,4,5].map(j=><ellipse key={j} rx="4" ry="9" cx="26" cy="0" transform={'rotate('+(64-j*25)+') rotate(-32 26 0)'}/>)}</g>)}<path d="M50 29L55 45L71 50L55 55L50 71L45 55L29 50L45 45Z"/></>}
 </svg>
}
function Disc({r,h,y,color,metal=0}){
 return <mesh position-y={y} castShadow receiveShadow><cylinderGeometry args={[r,r*.94,h,48]}/><meshStandardMaterial color={color} metalness={metal} roughness={.5}/></mesh>
}
function Ball({p,s,col}){
 return <mesh position={p} scale={s} castShadow><sphereGeometry args={[1,18,12]}/><meshStandardMaterial color={col}/></mesh>
}
function Meal({dish}){
 const ref=useRef(),start=useRef(null)
 useFrame(({clock})=>{start.current??=clock.elapsedTime;const u=Math.min(1,(clock.elapsedTime-start.current)*2.5);ref.current.position.y=.145+(1-u)**3*1.4})
 const has=n=>dish.includes(n)||dish==='Festmahl'
 return <group ref={ref}>
 {has('Brot')&&<group position-x={-.32}><Ball p={[0,.13,0]} s={[.51,.24,.37]} col="#da8330"/>{[-.19,0,.19].map(x=><Ball key={x} p={[x,.336-x*x,0]} s={[.042,.034,.17]} col="#ffcc72"/>)}</group>}
 {has('Käse')&&<mesh position={[.27,.14,.08]} rotation-y={-.4} castShadow><cylinderGeometry args={[.53,.54,.27,3,1,false,.2,1.42]}/><meshStandardMaterial color="#ffda73"/></mesh>}
 {(has('Feigen')||has('Oliven'))&&Array.from({length:8},(_,j)=><Ball key={j} p={[(has('Brot')?.42:-.42)+Math.sin(j*2.4)*.24,.12+(j%3)*.07,Math.cos(j*2.4)*.26]} s={[.126,.15,.13]} col={has('Feigen')?'#773562':'#819237'}/>)}
 {has('Wein')&&<group position={[-.19,0,-.52]}><Disc r={.23} h={.4} y={.2} color="#c28e43"/><Disc r={.192} h={.014} y={.404} color="#721e30"/></group>}
 </group>
}
function Room({g,watch}){
 const fit=useThree(s=>Math.min(1,s.size.width/s.size.height*1.04))
 const look=useMemo(()=>new T.Vector3(),[])
 useFrame(({camera},dt)=>{
  const t=1-Math.exp(-dt*5)
  camera.position.y+=((watch?2.45:5.7)-camera.position.y)*t
  camera.position.z+=((watch?7.4:9.1)-camera.position.z)*t
  look.y+=((watch?1.25:.2)-look.y)*t
  camera.lookAt(look)
 })
 return <><Tavern/><ambientLight intensity={.34} color="#ffe7ce"/>
 {[-1,0,1].map((x,i)=><group scale={fit} position={[x*3.35*fit,0,-1.47]} key={i}>
 <Disc r={1.44} h={.052} y={.034} color="#502419"/>
 <Disc r={1.37} h={.035} y={.07} color="#e1ae55" metal={.35}/>
 <Disc r={1.31} h={.039} y={.099} color="#244947"/>
 <Disc r={1.12} h={.04} y={.12} color="#f0d7a1"/>
 <Disc r={.94} h={.01} y={.144} color="#bc854d"/>
 <Disc r={.90} h={.01} y={.153} color="#ffe6aa"/>
 {g.served.includes(i)&&<Meal dish={guests[nights[g.night][i]][1]}/>}
 </group>)}
 {[-1,1].map(s=><group key={s} position={[s*5.45,0,-1.65]}><Disc r={.41} h={.14} y={.08} color="#b77932"/><Disc r={.12} h={.62} y={.4} color="#d19647"/><Ball p={[0,.91,0]} s={[.48,.46,.48]} col="#ba772e"/><Disc r={.48} h={.2} y={1.01} color="#da9c48"/><Disc r={.419} h={.012} y={1.115} color="#711333"/></group>)}
 </>
}
function App(){
 const [g,set]=useState(initial),[watch,W]=useState(false),[rules,R]=useState(false)
 const act=(t,i)=>set(v=>action(v,t,i))
 const end=g.night===5
 const board=[['Du',g.rep],...rivals.map((n,i)=>[n,g.bots[i]])].sort((a,b)=>b[1]-a[1])
 return <><div id="world"><Canvas dpr={[1,1.5]} shadows="percentage" camera={{fov:51,near:.04,far:65,position:[0,5.7,9.1]}}><Room g={g} watch={watch}/></Canvas></div>
 <header><div><small>ROMA　✦　V ABENDE</small><h1>TABERNA</h1></div>
 {!watch&&<div className="scores">{[['Du',g.rep],...rivals.map((n,i)=>[n,g.bots[i]])].map(([n,v])=><span key={n}>{n} <b>{v}</b></span>)}<small>RUF</small></div>}
 <div><button onClick={()=>W(!watch)}>{watch?'Zum Spiel':'Raum'}</button> {!watch&&<button onClick={()=>R(true)}>Regeln</button>}</div></header>
 {!watch&&!end&&<main>
 <div className="status"><span>Abend <b>{g.night+1} / 5</b></span><span>Service <b>{g.moves}</b></span><span className="cash">◉ {g.cash} Münzen</span></div>
 <div className="cards">{nights[g.night].map((id,i)=>{
 const [name,dish,cost,pay,rep,hue,kind]=guests[id],done=g.served.includes(i)
 return <button className={'card '+(done?'done':'')} key={g.night+'-'+i} style={{'--h':hue}} disabled={done||g.moves===0||g.cash<cost} onClick={()=>act('serve',i)}>
 <div className="face"><Emblem kind={kind}/><div><small>TISCH　{['I','II','III'][i]}</small><h2>{name}</h2><div>{dish}</div></div></div>
 <div className="fee"><span>+{pay} Münzen</span><strong>+{rep+Number(g.upgrade)+(g.recipe?2:0)} Ruf</strong></div>
 <div className="serve">{done?'✓ Serviert':!g.moves?'Küche geschlossen':cost>g.cash?'Es fehlen '+(cost-g.cash)+' ◉':'Servieren · '+(cost?cost+' ◉':'gratis')}</div></button>})}</div>
 <div className="log" aria-live="polite">{g.log}</div>
 <div className="tools">{g.hand.map(j=><button key={j} disabled={g.played||(!g.moves&&j!==2)} onClick={()=>act('special',j)}><b>✦ {specials[j][0]}</b><span>{specials[j][1]}</span></button>)}
 <button disabled={g.upgrade||g.cash<6||!g.moves} onClick={()=>act('buy')}><b>{g.upgrade?'✓ Steinofen':'Steinofen · 6 ◉'}</b><span>Dauerhaft +1 Ruf pro Gericht</span></button>
 <button className="gold" onClick={()=>act('end')}>{g.night===4?'Abrechnung':'Abend beenden'} →</button></div></main>}
 {(rules||end&&!watch)&&<div className="veil"><section><small>TABERNA　 /　 SPIELPROBE</small>{rules?<><h2>Fünf Abende in Rom</h2><p>Hol dir den besten Ruf im Viertel. Aurelia und Cassius sind simulierte Rivalen. Sie erhalten am Abendende vorgegebene Rufpunkte.</p><p><b>Servieren.</b> Wähle pro Abend zwei der drei Gäste. Der Knopf zeigt die Kosten. Münzen und Ruf vom Gast bekommst du sofort. Jeder Gast bestellt einmal.</p><p><b>Planen.</b> Spiele höchstens eine Aktionskarte pro Abend. Der Steinofen kostet einmalig sechs Münzen und verbessert alle folgenden Gerichte. Beides kostet keinen Service.</p><p><b>Abschluss.</b> Ungenutzter Service verfällt. Nach fünf Abenden gewinnt der höchste Ruf. Bei Gleichstand wird der Sieg geteilt.</p><button className="gold" onClick={()=>R(false)}>Zurück</button></>:<><h2>{board.filter(x=>x[1]===board[0][1]).length>1?'Geteilter Sieg':board[0][0]==='Du'?'Deine Taverne gewinnt!':board[0][0]+' gewinnt!'}</h2>{board.map(([n,v])=><p key={n}>{n} · <b>{v} Ruf</b></p>)}<button className="gold" onClick={()=>set(initial())}>Neue Partie</button></>}</section></div>}
 </>
}
createRoot(document.getElementById('root')).render(<App/>)
