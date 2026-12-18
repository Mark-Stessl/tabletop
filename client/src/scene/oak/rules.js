export const colors=['Rot','Blau','Gelb']
export function setup(count=2,random=Math.random){
  const rods=[],pets=[]
  for(let level=0;level<5;level++){
    const bag=[0,0,1,1,2,2]
    for(let i=0;i<6;i++){
      const angle=Math.PI*i/3+level*.24
      const color=bag.splice(Math.floor(random()*bag.length),1)[0]
      rods.push({angle,offset:.46,level,color,y:1.62+level*1.48+(i%3)*.153,live:true})
      pets.push({rod:rods.length-1,side:1})
    }
  }
  // Vary the load while keeping six evenly spaced figures per floor.
  // Three slightly staggered diameters meet at the centre.
  for(let level=0;level<5;level++){
    const first=6*level,slot=Math.floor(random()*6)
    const partner=first+(slot+3)%6
    pets[first+slot]={rod:partner,side:-1}
    rods[partner].offset=.145
  }
  return {rods,pets,turn:0,points:Array(count).fill(0)}
}
export function choices(game,color){
  const valid=game.rods.filter(r=>r.live&&r.color===color)
  return valid.filter(r=>r.level===valid.at(-1).level)
}
export function pull(game,index,color){
  const r=game.rods[index]
  if(!choices(game,color).includes(r))throw Error('Ungültiger Ast')
  r.live=false
  const drops=[]
  for(const pet of game.pets.filter(p=>p.rod===index)){
    const a=r.angle-Math.atan2(r.offset,pet.side*1.36)
    // Only catch animals within reach of a free, lower perch.
    let landing=-1,side=1
    for(let j=index-1;j>=0;j--){
      const next=game.rods[j]
      if(!next.live||next.level===r.level)continue
      const dot=Math.cos(a-next.angle)
      const sign=Math.sign(dot)
      const target=next.angle-Math.atan2(next.offset,sign*1.36)
      if(Math.cos(a-target)<.86)continue
      const crowded=game.pets.some(p=>{
        const other=game.rods[p.rod]
        if(other?.level!==next.level)return false
        const occupied=other.angle-Math.atan2(other.offset,p.side*1.36)
        return Math.cos(target-occupied)>.825
      })
      if(crowded)continue
      landing=j;side=sign;break
    }
    pet.rod=landing;pet.side=side
    if(landing<0)game.points[game.turn]++
    drops.push(pet)
  }
  return drops
}
