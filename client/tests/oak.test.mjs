import test from 'node:test'
import assert from 'node:assert/strict'
import {setup,pull,choices} from '../src/scene/oak/rules.js'

test('two rods per colour on each floor, highest first',()=>{
  const game=setup()
  for(let c=0;c<3;c++){
    const rods=choices(game,c)
    assert.equal(rods.length,2)
    assert.equal(rods[0].level,4)
    assert.throws(()=>pull(game,game.rods.findIndex(r=>r.color===c),c))
  }
})

test('complete games preserve all animals, including catches and skipped turns',()=>{
  let seed=437,skips=0,catches=0,doubles=0
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let n=0;n<300;n++){
    const game=setup(2+n%3,random)
    let turns=0
    while(game.pets.some(p=>p.rod>=0)){
      assert.ok(++turns<200)
      const c=Math.floor(random()*3),options=choices(game,c)
      if(!options.length)skips++
      else{
        const r=options[Math.floor(random()*options.length)]
        const drops=pull(game,game.rods.indexOf(r),c)
        if(drops.length>1)doubles++
        catches+=drops.filter(p=>p.rod>=0).length
        assert.ok(game.pets.every(p=>p.rod<0||game.rods[p.rod].live))
        assert.equal(game.points.reduce((a,b)=>a+b),game.pets.filter(p=>p.rod<0).length)
      }
      game.turn=(game.turn+1)%game.points.length
    }
    assert.equal(game.points.reduce((a,b)=>a+b),30)
  }
  assert.ok(catches&&skips&&doubles)
})
