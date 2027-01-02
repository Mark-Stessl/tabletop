import {useEffect,useRef} from 'react'
import * as T from 'three'
import {useGLTF} from '@react-three/drei'
import modelUrl from '../../scene/hoppel/models/waldlicht.glb?url'
import layout from '../../scene/hoppel/waldlicht.json'
import {HP_FUR} from '../../scene/hoppel/HpScene'
import {BUILD,EAR_PLAY,EARS,gearOf} from '../../scene/hoppel/gear'
import {RabbitIcon} from './HpIcons'
import {RabbitFace,WHOM} from './HpSkills'
import {CoinLine} from '../MatchCoins'
import './WaldlichtPodium.css'

type Place={/** the rabbit that made it (or got furthest) */hero:number;seat:number;name:string;color:string;left:number;total:number;me:boolean}
const pi=Math.PI, sin=Math.sin,cos=Math.cos,clamp=(n:number)=>Math.max(0,Math.min(1,n))
export function WaldlichtPodium({places,again,back}:{places:Place[],again?:()=>void,back:()=>void}){
 const ref=useRef<HTMLCanvasElement>(null)
 const {nodes}=useGLTF(modelUrl) as unknown as {nodes:Record<string,T.Mesh>}
 const roster=JSON.stringify(places.map(({seat,color,hero})=>({seat,color,hero})))
 useEffect(()=>{
 const players=JSON.parse(roster) as Place[]
 const canvas=ref.current!,renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-116,116,76,-68,.1,1000)
 camera.position.set(0,164,420);camera.lookAt(0,63,0)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 let seed=157
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const materials=new Map<string,T.Material>(),owned=new Set<T.BufferGeometry>(),maps:T.Texture[]=[]
 function group(p:T.Object3D,x=0,y=0,z=0){const o=new T.Group();p.add(o);o.position.set(x,y,z);return o}
 function put(p:T.Object3D,g:T.BufferGeometry,c:string,x=0,y=0,z=0,baked=false){
 const key=c+baked
 if(!materials.has(key))materials.set(key,baked?new T.MeshBasicMaterial({color:c,vertexColors:true,side:T.DoubleSide}):new T.MeshStandardMaterial({color:c,roughness:.89,flatShading:true,side:T.DoubleSide}))
 if(!baked)owned.add(g)
 const o=new T.Mesh(g,materials.get(key)!);p.add(o);o.position.set(x,y,z);return o
 }
 const sphere=new T.SphereGeometry(1,9,6)
 function oval(p:T.Object3D,x:number,y:number,z:number,r:number,h:number,w:number,color:string){const o=put(p,sphere,color,x,y,z);o.scale.set(r,h,w);return o}
 function disc(p:T.Object3D,y:number,r:number,h:number,c:string,b=r){return put(p,new T.CylinderGeometry(r,b,h,24),c,0,y,0)}
 const hemi=new T.HemisphereLight(0xfff6df,0xe8a669,1.63);scene.add(hemi)
 const sun=new T.DirectionalLight(0xffefcf,2.25);sun.position.set(-80,145,82);scene.add(sun)
 function medal(p:T.Object3D,rank:number,r:number,h:number){
 const cn=document.createElement('canvas');cn.width=cn.height=192
 const ctx=cn.getContext('2d')!
 for(const [i,c] of ['#502309','#ffe1a0',['#ffbd23','#bfd4d9','#e4843d'][rank]!].entries()){
 ctx.fillStyle=c;ctx.beginPath();ctx.arc(96,96,95-i*9,0,2*pi);ctx.fill()}
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 128px "Palatino Linotype", Palatino, Cambria, serif';ctx.fillStyle='#653217';const t=String(rank+1),b=ctx.measureText(t);ctx.fillText(t,96+(b.actualBoundingBoxLeft-b.actualBoundingBoxRight)/2,96+(b.actualBoundingBoxAscent-b.actualBoundingBoxDescent)/2)
 const map=new T.CanvasTexture(cn);map.colorSpace=T.SRGBColorSpace;maps.push(map)
 const mat=new T.MeshBasicMaterial({map,transparent:true});materials.set('medal'+rank,mat)
 const size=rank===0?22:17,geo=new T.PlaneGeometry(size,size);owned.add(geo)
 let o=new T.Mesh(geo,mat);p.add(o);o.position.set(0,h-(rank?11.5:14),r+3.8);o.rotation.x=-.14
 }
 function log(x:number,h:number,r:number,z:number,rank:number){
 const p=group(scene,x,0,z)
 disc(p,h/2,r,h,'#733116',r+2)
 const n=19
 for(let j=0;j<n;j++){
 let a=j*2*pi/n,strip=group(p);strip.rotation.y=a
 const w=2*pi*r/n,thick=2+rnd()*2.2
 const b=put(strip,new T.CylinderGeometry(w*.51,w*.65,h-1,6),['#99481c','#aa5521','#854019','#b86025','#90411c'][j%5]!,0,h/2,r-1)
 b.scale.z=thick/(w*.51);b.rotation.x=-.035
 if(j%3!==0){
 const t=put(strip,new T.ConeGeometry(1.05,h*.51,4),'#d67c34',-1,h*.67,r+thick-1.25)
 t.rotation.z=pi+.045
 }
 if(j%2===0)oval(strip,0,3,r,5,4,9,'#773c1a')
 }
 disc(p,h-1,r+1.6,3,'#c8742f',r+.6)
 disc(p,h+1,r-.8,1.7,'#ffcb71',r+1.6)
 for(let i=0;i<5;i++)disc(p,h+1.88+i*.07,r-3-i*4,.09,i%2?'#e09541':'#ffce73')
 medal(p,rank,r,h)
 return p
 }
 const leafColors=['#78ad39','#96be3b','#51882e','#326937']
 for(let j=0;j<90;j++){
 const x=(rnd()-.5)*231,z=20+rnd()*24,sz=rnd()*6+2
 oval(scene,x,-.2,z,sz*1.6,sz*.7,sz,leafColors[j%4]!)
 if(j%2===0){const a=oval(scene,x,3,z,2,sz+1,2.5,leafColors[(j+1)%4]!);a.rotation.z=(rnd()-.5)*2}
 }
 for(const [x,z,k] of [[-94,26,1],[-82,32,.58],[94,31,.85],[83,35,.54],[-34,41,.54],[37,40,.64]]){
 const p=group(scene,x,1,z);p.scale.setScalar(k)
 disc(p,6,2.5,12,'#ffdfa0',3.3)
 oval(p,0,11,0,8.5,2.8,8.5,'#ffdfa0');oval(p,0,13,0,8.6,6,8.6,'#eb431e')
 for(let j=0;j<6;j++)oval(p,6.1*cos(j*pi/3),16.6,6.1*sin(j*pi/3),1.2,1.1,1.2,'#fff6dc')
 }
 const animate:((t:number)=>void)[]=[]
 players.slice(0,3).forEach(({seat,color,hero},rank)=>{
 const build=BUILD[hero]!
 const x=players.length===2?(rank?-36:36):[0,-64,64][rank]!,h=[45,35,29][rank]!,z=rank?0:8,r=rank?28:33
 const stump=log(x,h,r,z,rank)
 const shadow=oval(scene,x,h+2.42,z,18,.4,16,'#9b5521')
 const body=group(scene,x,h+2.6,z),scale=rank?.86:1.00
 const rig=group(body);rig.scale.setScalar(1000*build.all)
 function part(p:T.Group,key:string,tint='#ffffff'){return put(p,nodes['hp_rb_'+key]!.geometry,tint,0,0,0,true)}
 let fur=HP_FUR[seat]!
 part(rig,'body',fur).scale.set(...build.body);part(rig,'bib').scale.set(...build.bib);part(rig,'scarf',color).scale.set(...build.scarf)
 const joints=layout.rabbitRig,head=group(rig);head.position.fromArray(joints.head);head.position.y+=build.lift;head.scale.setScalar(build.head)
 const gear=gearOf(hero,joints.eyes as [number,number,number],fur);head.add(gear.head);rig.add(gear.body)
 part(head,'head',fur);part(head,'face')
 const eyes=group(head);eyes.position.fromArray(joints.eyes);part(eyes,'eyes')
 const play=EAR_PLAY[hero]!
 const ears=['l','r'].map((side,i)=>{const base=group(head);base.position.fromArray(i?joints.earR:joints.earL);const [up,back,out]=EARS[hero]![i]!;base.position.y+=up;base.rotation.set(back,0,out);const ear=group(base);part(ear,'ear_'+side,fur);part(ear,'pink_'+side);return ear})
 const crown=group(body,0,66,2)
 if(rank===0){
 disc(crown,1,11,3,'#ffb517',10)
 for(let j=0;j<7;j++){
 let a=2*pi*j/7;const tooth=put(crown,new T.ConeGeometry(5,9,4),'#ffc125',9*sin(a),6,9*cos(a));tooth.rotation.y=a
 oval(crown,9*sin(a),10.4,9*cos(a),1.38,1.38,1.38,'#ffdf6b')
 }
 oval(crown,0,4,11,2.05,2.75,1.43,'#e63121')
 }
 animate.push(t=>{
 const age=t-(1.74-rank*.28),u=clamp(1+age/.49)
 const height=4*28*u*(1-u),bounce=age<0?0:sin(pi*clamp(age/.23))
 // the winner dances; later on they only sit there breathing, with a small hop now and then, each in turn
 const calm=clamp((t-13)/2)
 const dance=age<=.56?1:t<13?(rank===0?(age-.56)%2.24:1):(t-13+rank*2.3)%6.9
 const hop=dance<.52?sin(pi*dance/.52)*(1-.35*calm):0
 // breathing and looking about, at half the pace once the party is over
 const s=t<13?t:13+(t-13)*.45
 const breath=sin(s*3.1+rank)*.012
 body.visible=u>0
 body.position.set(x+(1-u)*(rank===1?-16:rank===2?16:0),h+2.6+height-35*(1-u)+hop*6,z-22*(1-u))
 body.scale.set(scale*(1+.09*bounce),scale*(1-.14*bounce+breath+.055*hop),scale)
 shadow.scale.set(17*(1-.34*hop),.42,14);shadow.visible=age>-.12
 head.rotation.x=.1*sin(s*4+rank)+.28*bounce-.12*hop
 head.rotation.z=.09*sin(s*2.7+rank)+.14*(rank===1?-1:rank===2?1:0)
 head.rotation.y=(rank===1?.23:rank===2?-.23:0)+(.075+.2*calm)*sin(s*2.8+rank*calm)
 eyes.scale.y=1-.93*Math.pow(Math.max(0,cos((t+rank*.71)*2.1)),150)
 ears.forEach((ear,i)=>{ear.rotation.z=(i?1:-1)*play*(.18*sin(5*s+i+rank)+.21*hop-.34*bounce);ear.rotation.x=play*(.22*sin(4*s+i*.8)+.3*bounce)})
 crown.visible=rank===0&&age>=0
 crown.position.y=(hero===1?75:hero===2?70:67)+7*(1-clamp(age/.33))**2+1.3*sin(4*t)
 crown.rotation.z=.08*sin(t*3)
 stump.position.y=0
 })
 })
 const bits=Array.from({length:45},(_,i)=>{
 const o=put(scene,new T.BoxGeometry(1.8,3.8,.26),['#ffc23c','#76c5aa','#fff2ab','#ff8554'][i%4]!)
 const v=(rnd()-.5)*185,s=100+100*rnd(),delay=rnd()*.24
 animate.push(t=>{const a=t-1.74-delay;o.visible=a>0&&a<2.1;o.position.set(v*a,80+s*a-145*a*a,54);o.rotation.set(a*8,i+a*7,a*5)})
 return o})
 const start=performance.now()
 let frame=0
 function render(){
 const t=reduced?4:(performance.now()-start)/1000
 animate.forEach(f=>f(t))
 if(reduced)bits.forEach(o=>o.visible=false)
 renderer.render(scene,camera)
 if(!reduced)frame=requestAnimationFrame(render)
 }
 const resize=()=>{renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);cancelAnimationFrame(frame);render()}
 const observer=new ResizeObserver(resize);observer.observe(canvas);resize()
 return ()=>{observer.disconnect();cancelAnimationFrame(frame);owned.forEach(g=>g.dispose());maps.forEach(m=>m.dispose());materials.forEach(m=>m.dispose());renderer.dispose()}
 },[nodes,roster])
 return <div className="hp-v6-grove" role="dialog" aria-label="Siegerehrung">
 <section className="hp-v6-ceremony"><div className="hp-v6-ribbon" aria-hidden />
 <div className="hp-v6-sky">
 <small>Spielende · Zieleinlauf</small>
 <h1>{places[0]!.me?'Du hast gewonnen!':`${places[0]!.name} gewinnt!`}</h1>
 <canvas ref={ref} aria-label="Siegerpodium" />
 </div>
 <ol className="hp-v6-rows">{places.map((p,i)=><li key={p.seat}>
 <b>{i+1}</b><span className="hp-v6-av" style={{background:p.color}}><RabbitFace skill={p.hero} size={i?33:43}/></span>
 <span className="hp-v6-name">{i===0?'♛ ':''}{p.name}{p.me&&<small>Du</small>}{i===0&&<span className="hp-v6-sub">mit dem {WHOM[p.hero]} · {p.left} von {p.total} Hasen überlebt</span>}</span>
 <span className="hp-v6-bun" aria-label={`${p.left} von ${p.total} Hasen übrig`}>{Array.from({length:p.total},(_,k)=><span key={k} style={{color:k<p.left?(i?p.color:'#e0a010'):'rgba(74,42,18,.2)'}}><RabbitIcon size={i?13:17}/></span>)}</span>
 </li>)}</ol>
 <CoinLine className="px-[18px] [color:#4a2611]" />
 <div className="hp-v6-actions">{again?<button onClick={again}>Noch einmal ↻</button>:<span className="self-center text-[13px] font-[700] opacity-70">Der Host kann noch eine Runde starten.</span>}<button onClick={back}>Verlassen</button></div></section></div>
}
