import test from 'node:test'
import assert from 'node:assert/strict'
import {setup,choices} from '../src/scene/oak/rules.js'
import {simulation,ready} from '../src/scene/oak/physics.js'

await ready

function fill(sim,game){
  assert.throws(()=>sim.begin(24,1,game.rods[24].color))
  let steps=0
  while(!sim.step())assert.ok(++steps<3000,'setup must settle')
  assert.ok(sim.actors.every(a=>a.body?.isSleeping()))
  assert.equal(game.points.reduce((a,b)=>a+b),0)
}

test('only the highest matching pair can move, one pull at a time',()=>{
  const game=setup(),sim=simulation(game)
  try{
    fill(sim,game)
    for(let c=0;c<3;c++){
      const rods=choices(game,c)
      assert.equal(rods.length,2)
      assert.equal(rods[0].level,4)
      assert.throws(()=>sim.begin(game.rods.findIndex(r=>r.color===c),1,c))
    }
    const i=24,color=game.rods[i].color
    sim.begin(i,-1,color)
    assert.throws(()=>sim.begin(25,1,game.rods[25].color))
    sim.step()
    assert.ok(sim.moving.distance<0)
    assert.equal(game.points[0],0)
  }finally{sim.free()}
})

test('rigid bodies land above the floor, then score exactly once on contact',()=>{
  let seed=55
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(const count of [2,3,4,5,6]){
    const impacts=[]
    const game=setup(count,rand),sim=simulation(game,speed=>impacts.push(speed))
    assert.equal(game.pets.length,[30,30,42,42,54][count-2])
    let caught=0
    try{
      fill(sim,game)
      for(let j=0;j<game.rods.length;j++){
        let color,opts
        do{color=Math.floor(rand()*3);opts=choices(game,color)}while(!opts.length)
        const i=game.rods.indexOf(opts[Math.floor(rand()*opts.length)])
        const y=sim.actors.map(p=>p.body?.translation().y)
        const before=game.points[game.turn]
        sim.begin(i,rand()<.5?1:-1,color)
        let steps=0
        while(!sim.step())assert.ok(++steps<900,'physics must settle')
        caught+=sim.actors.filter((p,k)=>p.body&&y[k]-p.body.translation().y>.55).length
        assert.equal(game.points[game.turn]-before,sim.scored)
        assert.equal(game.points.reduce((a,b)=>a+b),sim.actors.filter(a=>!a.body).length)
        assert.ok(sim.actors.every(a=>!a.body||a.body.translation().y>.5))
        game.points.forEach((score,player)=>{
          const slots=sim.actors.filter(a=>a.owner===player).map(a=>a.slot).sort((a,b)=>a-b)
          assert.deepEqual(slots,Array.from({length:score},(_,k)=>k))
        })
        game.turn=(game.turn+1)%count
      }
      assert.equal(game.points.reduce((a,b)=>a+b),game.pets.length)
      assert.ok(caught>=15)
      assert.ok(impacts.length>0&&impacts.every(speed=>speed>=1.6))
    }finally{sim.free()}
  }
})

test('different openings fall from above and leave the lower tiers at rest on first pull',()=>{
  const starts=[]
  for(const seed of [234,786]){
    let state=seed
    const game=setup(2,()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296))
    const sim=simulation(game)
    try{
      assert.ok(sim.actors.every(a=>!a.body))
      for(let t=0;t<10;t++)sim.step()
      assert.equal(sim.actors.filter(a=>a.body?.translation().y>10).length,6)
      fill(sim,game)
      const poses=sim.actors.map(({body})=>body.translation())
      starts.push(poses)
      sim.begin(24,1,game.rods[24].color)
      for(let t=0;t<8;t++)sim.step()
      poses.forEach((v,i)=>{
        // Allow solver jitter of less than one hundredth of a body width.
        const b=sim.actors[i].body.translation()
        if(v.y<5)assert.ok(Math.hypot(b.x-v.x,b.y-v.y,b.z-v.z)<.004)
      })
    }finally{sim.free()}
  }
  assert.notDeepEqual(starts[0],starts[1])
})

test('setup floor hits return the same animal above the highest tier without points',()=>{
  const game=setup(6,()=>.33),sim=simulation(game)
  try{
    for(let i=0;i<10;i++)sim.step()
    const animal=sim.actors[0]
    animal.body.setTranslation({x:0,y:.6,z:0},true)
    for(let i=0;i<20&&animal.body;i++)sim.step()
    assert.equal(animal.body,null)
    assert.ok(animal.last)
    for(let i=0;i<50&&!animal.body;i++)sim.step()
    assert.ok(animal.body.translation().y>game.rods.at(-1).y)
    assert.equal(sim.rethrows,1)
    assert.equal(sim.scored,0)
    assert.deepEqual(game.points,[0,0,0,0,0,0])
  }finally{sim.free()}
})
