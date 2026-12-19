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
