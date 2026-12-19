export const colors=['Rot','Blau','Orange']
export function setup(count=2,random=Math.random){
  const levels=count<=3?5:count<=5?7:9
  const extra=(levels-5)*1.48
  const rods=[]
  for(let level=0;level<levels;level++){
    const bag=[0,0,1,1,2,2]
    for(let i=0;i<6;i++){
      const angle=Math.PI*i/3+level*.24
      const color=bag.splice(Math.floor(random()*bag.length),1)[0]
      rods.push({angle,offset:.46,level,color,y:1.62+level*1.48+(i%3)*.153,live:true})
    }
  }
  // Random release lanes, independent of which branches will catch the toys.
  const pets=[]
  for(let wave=0;wave<levels;wave++){
    const phase=random()*Math.PI*2
    for(let i=0;i<6;i++){
      const angle=phase+i*Math.PI/3+(random()-.5)*.24
      const radius=.91+random()*.55
      pets.push({x:Math.sin(angle)*radius,z:Math.cos(angle)*radius,
        yaw:angle+(random()-.5)*1.6,spin:random()*3-1.5,release:wave*37+Math.floor(random()*9)})
    }
  }
  return {rods,pets,levels,extra,turn:0,points:Array(count).fill(0)}
}
export function choices(game,color){
  const valid=game.rods.filter(r=>r.live&&r.color===color)
  return valid.filter(r=>r.level===valid.at(-1).level)
}
