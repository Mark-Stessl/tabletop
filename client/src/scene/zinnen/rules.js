export const nodes=[],edges=[]
function tile(x,z,zone='road'){
  return nodes.push({x,z,zone,links:[]})-1
}
function line(...ids){
  for(let i=1;i<ids.length;i++){
    const a=ids[i-1],b=ids[i]
    nodes[a].links.push(b);nodes[b].links.push(a);edges.push([a,b])
  }
}
export const courts=[-7.5,-2.5,2.5,7.5]
const low=Array.from({length:13},(_,i)=>tile((i-6)*1.25,4.2+.22*Math.sin(i*Math.PI/2),'low'))
line(...low)
export const entries=[0,4,8,12]
const south=[-6,0,6].map(x=>tile(x,1.52))
const north=Array.from({length:11},(_,i)=>tile((i-5)*1.2,-1.55-.29*Math.sin(i*Math.PI/5)**2))
line(...north)
const ford=[]
for(let j=0;j<3;j++){
  const x=(j-1)*6
  ford.push(tile(x,0))
  line(south[j],ford[j],north[j*5])
}
const forks=[]
for(let j=0;j<4;j++){
  const x=courts[j],s=Math.sign(x)
  const bend=tile(x+s*.36,2.83),fork=tile(x+s*.33,1.56)
  forks.push(fork)
  line(entries[j],bend,fork)
  if(j===0||j===3)line(fork,south[j===0?0:2])
  else{
    line(south[j===1?0:2],tile(s*4.43,1.95),fork,tile(s*1.41,1.94),south[1])
  }
}
export const grove=north[5],gate=tile(0,-4.83,'village'),goal=tile(0,-5.99,'goal')
line(gate,goal)
const passes=[],towers=[]
for(const s of [-1,1]){
  const junction=tile(s*3.48,-3.18,'village')
  const pass=tile(s*3.03,-4.78,'village')
  passes.push(pass)
  line(north[s<0?0:10],tile(s*6.38,-3.02),tile(s*5,-3.65),junction,pass,tile(s*1.54,-5.06,'village'),gate)
  line(north[s<0?2:8],junction)
  const tower=tile(s*1.47,-3.17,'village')
  towers.push(tower)
  line(junction,tower,grove)
}
export const refuges=new Set([north[1],north[9],south[1],...towers])
export function setup(count=4,fast=false){
  const houses=[[0,3],[0,1,3],[0,1,2,3]][count-2]
  const men=houses.flatMap(h=>Array.from({length:fast?4:5},(_,slot)=>({h,slot,at:-1})))
  const blocks=new Set(fast?[ford[0],ford[2],forks[1],forks[2],...passes]:[...forks,...ford,...passes,north[3],north[7]])
  return {men,houses,fast,blocks,turn:0,winner:null}
}
export function moves(g,p,roll){
  const found=new Map()
  function visit(k,path){
    if(path.includes(k)||k===p.at)return
    const next=[...path,k]
    if(next.length===roll){
      if(g.men.some(m=>m.at===k&&(m.h===p.h||g.fast&&refuges.has(k))))return
      if(!found.has(k))found.set(k,next)
    }else if(!g.blocks.has(k)&&k!==goal){
      for(const to of nodes[k].links)visit(to,next)
    }
  }
  for(const k of p.at<0?[entries[p.h]]:nodes[p.at].links)visit(k,[])
  return found
}
export function open(g,k){
  return nodes[k].zone!=='low'&&k!==goal&&!g.blocks.has(k)&&!g.men.some(m=>m.at===k)&&
    !(g.fast&&(refuges.has(k)||k===grove))
}
export function land(g,p,k){
  const victim=g.men.find(m=>m.at===k)
  if(victim)victim.at=g.fast&&nodes[k].zone==='village'?grove:-1
  p.at=k
  if(k===goal)g.winner=p.h
  return {victim,relocate:g.blocks.delete(k)}
}
