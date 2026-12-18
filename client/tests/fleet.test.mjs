import test from 'node:test'
import assert from 'node:assert/strict'
import {cells,down,fits,initial,label,left,shuffle,target} from '../src/scene/fleet/game.js'

test('Fleet placement rejects blocked and off-board coordinates',()=>{
  const fleet=initial()
  assert.equal(fits(fleet,0,[1,1,0]),true)
  assert.equal(fits(fleet,0,[4,2,1]),false)
  assert.equal(fits(fleet,1,[7,4,0]),false)
  assert.equal(fits(fleet,1,[0,7,1]),false)
  assert.equal(fits(fleet,4,[-1,0,0]),false)
  assert.equal(label(0),'A1')
  assert.equal(label(99),'J10')
})

test('All sections must be hit to sink a ship',()=>{
  const fleet=initial(), shots=new Set([18])
  assert.equal(down(fleet,shots,4),false)
  shots.add(28)
  assert.equal(left(fleet,shots),4)
})

test('Random fleets fit and the computer completes games without repeat shots',()=>{
  for(let round=0;round<100;round++){
    const fleet=shuffle(), shots=new Set()
    assert.equal(new Set(fleet.flatMap(cells)).size,17)
    assert.ok(fleet.every((pos,i)=>fits(fleet,i,pos)))
    while(left(fleet,shots)){
      const n=target(fleet,shots)
      assert.ok(n>=0&&n<100&&!shots.has(n))
      shots.add(n)
    }
  }
})
