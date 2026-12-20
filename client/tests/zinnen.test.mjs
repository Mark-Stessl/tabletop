import test from 'node:test'
import assert from 'node:assert/strict'
import {nodes,goal,entries,grove,refuges,setup,moves,open,land} from '../src/scene/zinnen/rules.js'

const distance=new Map([[goal,0]])
for(const [k,d] of distance)for(const j of nodes[k].links)if(!distance.has(j))distance.set(j,d+1)
test('connected board and equal shortest routes',()=>{
  assert.equal(distance.size,nodes.length)
  assert.equal(new Set(entries.map(k=>distance.get(k))).size,1)
  for(const n of nodes)assert.equal(new Set(n.links).size,n.links.length)
})
test('exact rolls, passing pieces, capture and relocation',()=>{
  const g=setup(),p=g.men[0],other=g.men[5]
  assert.deepEqual([...moves(g,p,1).keys()],[0])
  g.men[1].at=0
  assert.equal(moves(g,p,1).size,0)
  assert.ok(moves(g,p,2).has(1))
  other.at=1
  land(g,p,1)
  assert.equal(other.at,-1)
  const k=[...g.blocks][0]
  p.at=nodes[k].links[0]
  assert.ok(moves(g,p,1).has(k))
  assert.ok([...moves(g,p,2).values()].every(path=>!path.includes(k)))
  assert.ok(land(g,p,k).relocate)
  assert.ok(!open(g,k)&&!open(g,0)&&!open(g,goal))
  p.at=nodes[goal].links[0]
  assert.ok(!moves(g,p,2).has(goal))
  land(g,p,goal)
  assert.equal(g.winner,0)
})
test('refuge and woodland rally',()=>{
  const g=setup(2,true),p=g.men[0],v=g.men[4]
  v.at=[...refuges][0];p.at=nodes[v.at].links[0]
  assert.ok(!moves(g,p,1).has(v.at))
  v.at=nodes.findIndex(n=>n.zone==='village')
  land(g,p,v.at)
  assert.equal(v.at,grove)
  assert.ok(!open(g,grove))
})
test('full games for two, three and four houses in both modes',()=>{
  let seed=444
  for(const fast of [false,true])for(const count of [2,3,4]){
    const g=setup(count,fast)
    assert.equal(g.men.length,count*(fast?4:5))
    for(let i=0;i<600&&g.winner===null;i++){
      const roll=1+((seed=Math.imul(seed,1664525)+1013904223>>>0)%6)
      const candidates=[]
      for(const p of g.men.filter(m=>m.h===g.houses[g.turn])){
        for(const [k,path] of moves(g,p,roll)){
          assert.equal(new Set(path).size,roll)
          candidates.push({p,k})
        }
      }
      candidates.sort((a,b)=>distance.get(a.k)-distance.get(b.k))
      if(candidates.length){
        const {p,k}=candidates[0]
        if(land(g,p,k).relocate)g.blocks.add(nodes.findIndex((n,id)=>open(g,id)))
      }
      assert.equal(g.blocks.size,fast?6:11)
      g.turn=(g.turn+1)%count
    }
    assert.notEqual(g.winner,null)
  }
})
