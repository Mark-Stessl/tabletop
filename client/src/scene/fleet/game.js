export const names=['Flugzeugträger','Schlachtschiff','Kreuzer','U-Boot','Zerstörer']
export const lengths=[5,4,3,3,2]
export const initial=()=>[[1,1,1],[4,2,0],[6,5,1],[2,8,0],[8,1,1]]
export const label=n=>'ABCDEFGHIJ'[Math.floor(n/10)]+(n%10+1)
export function cells([x,y,v],i){
  return Array.from({length:lengths[i]},(_,j)=>10*(y+v*j)+x+(1-v)*j)
}
export function fits(fleet,i,pos){
  const [x,y,v]=pos
  if(x<0||y<0||x+(v?1:lengths[i])>10||y+(v?lengths[i]:1)>10)return false
  const area=new Set(cells(pos,i))
  return !fleet.some((ship,j)=>j!==i&&cells(ship,j).some(n=>area.has(n)))
}
export function shuffle(){
  const fleet=[]
  for(let i=0;i<5;i++){
    const choices=[]
    for(let n=0;n<100;n++)for(const v of [0,1]){
      const pos=[n%10,Math.floor(n/10),v]
      if(fits(fleet,i,pos))choices.push(pos)
    }
    fleet.push(choices[Math.floor(Math.random()*choices.length)])
  }
  return fleet
}
export const shipAt=(fleet,n)=>fleet.findIndex((ship,i)=>cells(ship,i).includes(n))
export const down=(fleet,shots,i)=>cells(fleet[i],i).every(n=>shots.has(n))
export const left=(fleet,shots)=>fleet.filter((_,i)=>!down(fleet,shots,i)).length
export function target(fleet,shots){
  const next=[]
  for(const n of shots){
    const i=shipAt(fleet,n)
    if(i<0||down(fleet,shots,i))continue
    for(const k of [n-10,n+10,n-1,n+1])
      if(k>=0&&k<100&&!shots.has(k)&&Math.abs(n%10-k%10)<=1)next.push(k)
  }
  if(!next.length)for(let k=0;k<100;k++)if(!shots.has(k))next.push(k)
  return next[Math.floor(Math.random()*next.length)]
}
