import React,{useState,useRef,useMemo} from 'react'
import {createRoot} from 'react-dom/client'
import {Canvas,useFrame,useThree} from '@react-three/fiber'
import {Tavern} from '../src/scene/pecunia/Tavern'
import * as T from 'three'
import './theme.css'

import {action,initial,guests,cards,tasks,fulfilled,settle,offer,signed} from './game.mjs'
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
function Ring({r,y,t=.012,color='#f4bf57'}){
 return <mesh position-y={y} rotation-x={Math.PI/2}><torusGeometry args={[r,t,8,56]}/><meshStandardMaterial color={color} metalness={.3}/></mesh>
}
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
function Food({name}){
 if(name==='Wein')return <>
 <Disc r={.245} h={.055} y={.03} color="#c48633"/><Disc r={.069} h={.28} y={.17} color="#f0b448"/>
 <Ball p={[0,.42,0]} s={[.32,.24,.32]} col="#b2762a"/>
 <Disc r={.327} h={.21} y={.53} color="#b77932"/><Disc r={.306} h={.012} y={.638} color="#710b2c"/>
 <Ring r={.322} y={.644} t={.021}/><Ring r={.319} y={.474}/>
 <Ball p={[-.11,.646,.14]} s={[.097,.005,.022]} col="#eb9c83"/></>
 if(name==='Käse')return <group rotation-y={-.5}>
 {[0,1,2].map(j=><group key={j} position={[.08*j,.023+j*.093,.19-j*.16]} rotation-y={.22*j}>
 <mesh rotation-x={-Math.PI/2} castShadow><extrudeGeometry args={[new T.Shape([new T.Vector2(-.37,0),new T.Vector2(.29,-.29),new T.Vector2(.29,.29)]),{depth:.09,bevelSize:.014,bevelThickness:.012,bevelSegments:2}]} /><meshStandardMaterial color="#ffdc83"/></mesh>
 <mesh position={[.29,.045,0]}><boxGeometry args={[.044,.12,.59]}/><meshStandardMaterial color="#d4802d"/></mesh>
 {[-1,0,1].map(k=><Ball key={k} p={[.13-Math.abs(k)*.06,.104,k*.105]} s={[.036,.005,.028]} col="#d4993e"/>)}</group>)}</group>
 if(name==='Brot')return <group scale={.94}>
 <Ball p={[0,.135,0]} s={[.455,.151,.455]} col="#b45116"/>
 <Ring r={.443} t={.018} y={.142} color="#f0ad56"/>
 {many(8,j=><group key={j} rotation-y={j*Math.PI/4}>
 <mesh position={[0,.167,0]} scale={[.449,.214,.449]} castShadow>
 <sphereGeometry args={[1,10,12,.028,Math.PI/4-.056,0,Math.PI/2]}/>
 <meshStandardMaterial color={['#da802c','#c7691c','#d57424'][j%3]} side={T.DoubleSide}/></mesh>
 {many(6,k=><group key={k} rotation-y={.18+.41*((k*7+j)%5)/5}>
 <Ball p={[-.11-.046*k,.172+.214*Math.sqrt(1-((.11+.046*k)/.45)**2),0]} s={[.022,.008,.01]} col="#ffe3a3"/></group>)}</group>)}
 </group>
 if(name==='Oliven')return <>
 <Disc r={.394} h={.14} y={.08} color="#994021"/><Ring r={.39} y={.15} t={.026} color="#ffe4ab"/>
 {many(10,j=><group key={j} position={[Math.cos(j*2.4)*Math.sqrt(j)*.097,.199+(j<3?.12:0),Math.sin(j*2.4)*Math.sqrt(j)*.097]} rotation={[.35,j,.5]}>
 <Ball p={[0,0,0]} s={[.103,.14,.103]} col={['#39303c','#92a136','#626e19'][j%3]}/><Ball p={[0,.132,0]} s={[.038,.014,.038]} col="#491f15"/></group>)}</>
 if(name==='Feigen')return <>{many(3,j=><group key={j} position={[[.02,.08,.23],[-.18,.09,-.13],[.19,.18,-.087]][j]} rotation={[.27,j*2.1,.12]}>
 <Ball p={[0,0,0]} s={[.23,.155,.265]} col="#622047"/>
 <Ball p={[0,.08,0]} s={[.224,.09,.255]} col="#ffe3a2"/>
 <Ball p={[0,.114,0]} s={[.183,.068,.216]} col="#c03446"/>
 {many(16,k=><Ball key={k} p={[Math.cos(2.4*k)*.039*Math.sqrt(k),.182-k*.002,Math.sin(2.4*k)*.042*Math.sqrt(k)]} s={[.011,.009,.016]} col="#ffc279"/>)}</group>)}</>
 return <group rotation-y={-.28}>
 <Ball p={[0,.255,-.11]} s={[.508,.34,.52]} col="#a3410e"/>
 {[-1,1].map(d=><group key={d} position={[d*.38,.18,.18]} rotation-y={d*.33}>
 <Ball p={[0,0,.24]} s={[.065,.066,.24]} col="#ffe0a6"/>
 <Ball p={[0,0,0]} s={[.203,.19,.334]} col="#ce6117"/>
 <Ball p={[0,0,.454]} s={[.102,.08,.061]} col="#ffe6bf"/></group>)}
 {many(5,j=><Ball key={j} p={[0,.584-.018*(j-2)**2,-.33+j*.12]} s={[.134,.013,.018]} col="#652007"/>)}</group>
}
function Meal({dish}){
 const ref=useRef(),start=useRef(null)
 useFrame(({clock})=>{start.current??=clock.elapsedTime;const u=Math.min(1,(clock.elapsedTime-start.current)*2.5);ref.current.position.y=.158+(1-u)**3*1.4})
 const feast=dish==='Festmahl'
 return <group ref={ref} scale={1.13}>
 {(feast?['Braten','Feigen','Wein']:dish.split(' & ')).map((name,i)=><group key={name} position={feast?[[-.21,0,.04],[.454,0,.31],[.338,0,-.418]][i]:[[name==='Wein'?-.41:-.382,0,-.121],[.364,0,.121]][i]} scale={feast?.72:.87}><Food name={name}/></group>)}
 {[-1,1].map(d=><group key={d} position={[.19*d,.045,-.686*d]} rotation-y={d===1?0:3.14}>
 {many(7,j=><group key={j} rotation-y={j*.73}><Ball p={[0,0,.124]} s={[.068,.033,.165]} col={j%2?'#57841f':'#8fae28'}/></group>)}
 <Ball p={[0,.06,0]} s={[.084,.08,.084]} col="#98364a"/></group>)}
 </group>
}

function Room({g,watch,zoom}){
 const fit=useThree(s=>Math.min(1,s.size.width/s.size.height*1.04))
 const look=useMemo(()=>new T.Vector3(),[])
 useFrame(({camera},dt)=>{
  const t=1-Math.exp(-dt*7)
  const close=zoom!==null, x=close?(zoom-1)*3.35*fit:0
  camera.position.x+=(x-camera.position.x)*t
  look.x=camera.position.x
  look.z+=((watch?0:close?-1.47:.8)-look.z)*t
  camera.position.y+=((watch?2.45:close?2.95:8)-camera.position.y)*t
  camera.position.z+=((watch?7.4:close?.98:5.2)-camera.position.z)*t
  look.y+=((watch?1.25:close?.32:.2)-look.y)*t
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
 <Ring r={1.21} y={.123}/><Ring r={1.27} y={.123} t={.008}/>{g.served.includes(i)&&<Meal dish={guests[g.row[i]][1]}/>}
 </group>)}
 {[-1,1].map(s=><group key={s} position={[s*5.45,0,-1.65]}><Disc r={.41} h={.14} y={.08} color="#b77932"/><Disc r={.12} h={.62} y={.4} color="#d19647"/><Ball p={[0,.91,0]} s={[.48,.46,.48]} col="#ba772e"/><Disc r={.48} h={.2} y={1.01} color="#da9c48"/><Disc r={.419} h={.012} y={1.115} color="#711333"/></group>)}
 </>
}
function App(){
 const [g,set]=useState(initial),[watch,W]=useState(false),[modal,M]=useState(''),[zoom,Z]=useState(null)
 const act=(t,i)=>set(v=>action(v,t,i))
 const end=g.night===7, preview=!end&&settle(g)
 const scores=[['Du',g.rep],['Aurelia',g.bots[0]],['Cassius',g.bots[1]]]
 const board=[...scores].sort((a,b)=>b[1]-a[1])
 const finish=()=>{M('');act('end')}
 return <><div id="world"><Canvas dpr={[1,1.5]} shadows="percentage" camera={{fov:51,near:.04,far:65,position:[0,8,5.2]}}><Room g={g} watch={watch} zoom={zoom}/></Canvas></div>
 <header><div><small>ROMA  ✦  VII ABENDE</small><h1>TABERNA</h1></div>
 {!watch&&!end&&zoom===null&&<div className="scores">{scores.map(([n,v],i)=><span key={n}>{n} <b>{v}</b> <em>{signed(i?preview.bots[i-1]:preview.score)}</em></span>)}<small>RUF</small></div>}
 <div>{zoom!==null?<button className="gold" onClick={()=>Z(null)}>Zurück zum Tisch</button>:<><button onClick={()=>W(!watch)}>{watch?'Zum Spiel':'Raum'}</button> {!watch&&!end&&<button onClick={()=>M('rules')}>Regeln</button>}</>}</div></header>
 {zoom!==null&&<div className="caption">{guests[g.row[zoom]][1]}</div>}
 {!watch&&!end&&zoom===null&&<main>
 <div className="status"><span>Abend <b>{g.night+1} / 7</b></span><span>Noch <b>{g.moves}×</b> servieren</span><span className="cash">◉ {g.cash} Münzen</span></div>
 <div className={'task '+(fulfilled(g)?'ok':'')}>{fulfilled(g)?'✓ Erfüllt':'Auftrag'} · +4 Ruf　{tasks[g.night][0]}</div>
 <div className="cards">{g.row.map((id,i)=>{
 const [name,dish,,,base,hue,kind]=guests[id],done=g.served.includes(i)
 const {cost,pay,gain}=offer(g,i)
 return <button className={'card '+(done?'done':'')} key={g.night+'-'+i} style={{'--h':hue}} disabled={!done&&(!g.moves||g.cash<cost)} onClick={()=>done?Z(i):act('serve',i)}>
 <div className="face"><Emblem kind={kind}/><div><small>TISCH {['I','II','III'][i]}</small><h2>{name}</h2><div>{dish}</div></div></div>
 <div className="fee">{done?<strong>✓ Serviert</strong>:<><span>{cost} zahlen → {pay} zurück</span><strong>{signed(gain)} Ruf</strong></>}</div>
 <div className="serve">{done?'Gericht ansehen':!g.moves?'Kein Service':cost>g.cash?'Es fehlen '+(cost-g.cash)+' ◉':'Servieren · '+signed(pay-cost)+' ◉'}</div></button>})}</div>
 <div className="log" aria-live="polite">{g.log}</div>
 <div className="tools">{g.hands[g.night].map(j=><button key={j} className={g.played===j?'chosen':''} disabled={action(g,'special',j)===g} onClick={()=>act('special',j)}><b>{g.played===j?'✓ ':'✦ '}{cards[j][0]}　{cards[j][2]||'0'} ◉</b><span>{cards[j][1]}</span></button>)}
 <button className="gold" onClick={()=>M('end')}>{g.night===6?'Finale':'Abend beenden'} →<span>{g.played==null?'Max. 1 Karte':'Karte genutzt'}{g.bonus?' · Gilde +'+g.bonus:''}</span></button></div></main>}
 {(modal||end&&!watch)&&<div className="veil"><section><small>TABERNA　 /　 {end?'FINALE':'ABEND '+(g.night+1)}</small>
 {modal==='rules'?<><h2>So gewinnst du</h2>
 <p>Nach sieben Abenden zählt der höchste Ruf. Bei Gleichstand teilt ihr euch den Sieg. Die kleinen Zahlen oben zeigen, was bei sofortigem Abschluss dazukommt.</p>
 <p><b>1. Zwei Gäste bedienen.</b> Klicke nacheinander auf zwei verschiedene Gastkarten. Du zahlst die Zutaten vorab und bekommst sofort die Zahlung und den Ruf. Beim Gladiator zahlst du z. B. 1 und erhältst 4. Das sind 3 Münzen Gewinn.</p>
 <p><b>2. Eine Aktion, jederzeit.</b> Wähle höchstens eine der drei Karten pro Abend. Ihr Preis steht neben dem Namen. Sie kostet keinen Service. Ungenutzte Karten verfallen. Der Auftrag zählt beim Abschluss.</p>
 <p><b>3. Konkurrenz prüfen.</b> Aurelia bekommt 11 oder 12 Ruf plus den Grundruf aller übrigen Gäste. Cassius bekommt 13 bis 15 Ruf plus 1 je übrigem Gast. Beide sind simuliert. Die Spione streichen beide Gästeboni.</p>
 <button className="gold" onClick={()=>M('')}>Zurück</button></>:modal==='end'?<><h2>Abend abschließen?</h2>
 <p>{g.moves?'Noch '+g.moves+' Service verfügbar. Ungenutzter Service verfällt.':'Alle verfügbaren Serviceaktionen verbraucht.'}</p>
 <p>{fulfilled(g)?'✓ Auftrag erfüllt':'Auftrag verfehlt'} · {g.card===10?'Spione halten Gäste fern':g.row.filter((_,i)=>!g.served.includes(i)).map(id=>guests[id][0]).join(', ')||'Alle bedient'}</p>
 <p>Deine Abrechnung <b>{signed(preview.score)} Ruf</b>{g.card===2?' · Rückzahlung '+Math.min(g.cash,5)+' ◉':''}</p>
 <p>Aurelia +{preview.bots[0]}　 Cassius +{preview.bots[1]}</p>
 <button onClick={()=>M('')}>Zurück</button> <button className="gold" onClick={finish}>{g.night===6?'Ergebnis':'Nächster Abend'}</button></>:<><h2>{board.filter(x=>x[1]===board[0][1]).length>1?'Geteilter Sieg':board[0][0]==='Du'?'Deine Taverne gewinnt!':board[0][0]+' gewinnt!'}</h2>{board.map(([n,v])=><p key={n}>{n} · <b>{v} Ruf</b></p>)}<button className="gold" onClick={()=>set(initial())}>Neue Partie</button></>}</section></div>}
 </>
}
createRoot(document.getElementById('root')).render(<App/>)
