import test from 'node:test'
import assert from 'node:assert/strict'
import {setup,choices} from '../src/scene/oak/rules.js'
import {simulation,ready} from '../src/scene/oak/physics.js'

await ready

test('only the highest matching pair can move, one pull at a time',()=>{
  const game=setup(),sim=simulation(game)
  try{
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
  for(const count of [2,3,4]){
    const game=setup(count,rand),sim=simulation(game)
    let caught=0
    try{
      for(let j=0;j<30;j++){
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
        game.turn=(game.turn+1)%count
      }
      assert.equal(game.points.reduce((a,b)=>a+b),30)
      assert.ok(caught>=15)
    }finally{sim.free()}
  }
})

test('first pull leaves unrelated pieces still until a real impact',()=>{
  for(const index of [24,25,27]){
    const game=setup(2,()=>.1),sim=simulation(game)
    try{
      const poses=sim.actors.map(({body})=>[body.translation(),body.rotation()])
      const riders=game.pets.flatMap((p,i)=>p.rod===index?[i]:[])
      assert.equal(riders.length,index===24?0:index===25?1:2)
      sim.begin(index,1,game.rods[index].color)
      for(let t=0;t<100;t++){
        const done=sim.step()
        sim.actors.forEach(({body},i)=>{
          if(!riders.includes(i))assert.deepEqual([body.translation(),body.rotation()],poses[i])
        })
        if(done||riders.length&&t===10)break
      }
      for(const i of riders)assert.notDeepEqual(sim.actors[i].body.translation(),poses[i][0])
      assert.equal(sim.scored,0)
    }finally{sim.free()}
  }
})
